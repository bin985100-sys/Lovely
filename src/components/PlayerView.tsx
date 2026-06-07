/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Pause, SkipBack, SkipForward, Music } from 'lucide-react';
import { Track } from '../types';

interface PlayerViewProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onPlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (time: number) => void;
}

export default function PlayerView({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  onPlayPause,
  onNext,
  onPrev,
  onSeek,
}: PlayerViewProps) {
  const isDragging = useRef(false);
  const [sliderVal, setSliderVal] = React.useState(0);

  // Synchronize slider value with player currentTime unless dragging
  React.useEffect(() => {
    if (!isDragging.current && duration > 0) {
      setSliderVal((currentTime / duration) * 100);
    }
  }, [currentTime, duration]);

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds === Infinity) return "0:00";
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${min}:${sec < 10 ? '0' + sec : sec}`;
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setSliderVal(val);
    if (!isDragging.current) {
      isDragging.current = true;
    }
  };

  const handleSliderRelease = (e: React.ChangeEvent<HTMLInputElement>) => {
    isDragging.current = false;
    const val = parseFloat(e.target.value);
    if (duration > 0) {
      const targetTime = (val / 100) * duration;
      onSeek(targetTime);
    }
  };

  // Calculate dynamic linear gradient for track progression
  const percentage = duration > 0 ? (currentTime / duration) * 100 : 0;
  const progressStyle = {
    background: `linear-gradient(to right, #ffffff ${sliderVal}%, rgba(255, 255, 255, 0.15) ${sliderVal}%)`
  };

  return (
    <div id="view-player" className="w-full h-full flex-1 flex flex-col items-center justify-between px-4 pt-6 pb-6 sm:pb-8 overflow-hidden">
      
      {/* Album Cover Section */}
      <div className="w-full flex-1 flex flex-col items-center justify-center min-h-0 my-4 px-2 max-h-[35vh] sm:max-h-[40vh]">
        <motion.div 
          className="relative h-full max-h-[280px] sm:max-h-[340px] aspect-square rounded-[2.5rem] overflow-hidden shadow-2xl bg-neutral-900 border border-white/5 flex items-center justify-center max-w-full"
          animate={{
            scale: isPlaying ? 1.03 : 1.0,
            boxShadow: isPlaying 
              ? "0 25px 60px rgba(0,0,0,0.95), 0 0 35px rgba(255,255,255,0.08)"
              : "0 20px 40px rgba(0,0,0,0.85), 0 0 0px rgba(255,255,255,0)"
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          <AnimatePresence mode="wait">
            {currentTrack?.coverBase64 ? (
              <motion.img 
                key={currentTrack.id}
                src={currentTrack.coverBase64} 
                alt={currentTrack.title} 
                className="absolute inset-0 w-full h-full object-cover rounded-[2.5rem]"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                transition={{ duration: 0.4 }}
              />
            ) : (
              <motion.div 
                key="placeholder"
                className="absolute inset-0 w-full h-full rounded-[2.5rem] bg-gradient-to-br from-neutral-950 to-neutral-900 flex flex-col items-center justify-center gap-2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <Music className="w-20 h-20 text-white/10" strokeWidth={1} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Clean glassy overlay edge */}
          <div className="absolute inset-0 rounded-[2.5rem] border border-white/10 pointer-events-none" />
        </motion.div>
      </div>

      {/* Metadata & Controls Panel */}
      <div className="w-full max-w-md flex flex-col shrink-0 px-2 mt-2">
        
        {/* Track Title / Artist */}
        <div id="meta-container" className="text-center w-full mb-6">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white line-clamp-1">
            {currentTrack ? currentTrack.title : "Плеер пуст"}
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 font-medium mt-1.5 min-h-[20px] line-clamp-1">
            {currentTrack ? currentTrack.artist : "Загрузите музыку в медиатеке"}
          </p>
        </div>

        {/* Custom Progress Slider */}
        <div className="w-full mb-6">
          <input 
            id="track-progress"
            type="range" 
            min="0" 
            max="100" 
            step="0.05"
            value={sliderVal} 
            onChange={handleSliderChange}
            onMouseUp={handleSliderRelease}
            onTouchEnd={handleSliderRelease}
            style={progressStyle}
            className="w-full h-1 bg-white/15 rounded-lg appearance-none cursor-pointer outline-none transition-opacity hover:opacity-100"
          />
          <div className="flex justify-between text-xs sm:text-[13px] text-zinc-400 mt-2.5 font-medium tracking-wide">
            <span>{formatTime(isDragging.current && duration > 0 ? (sliderVal / 100) * duration : currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Player Action Buttons */}
        <div className="flex items-center justify-center gap-10 sm:gap-12 mb-2">
          <button 
            id="btn-prev-track"
            onClick={onPrev}
            title="Предыдущий трек" 
            className="text-zinc-400 hover:text-white transition-colors p-2"
          >
            <SkipBack className="w-9 h-9 fill-current" />
          </button>
          
          <button 
            id="btn-play-pause-toggle"
            onClick={onPlayPause}
            className="p-3 text-white hover:text-zinc-200 active:scale-95 transition-all duration-200 relative"
            title={isPlaying ? "Пауза" : "Играть"}
          >
            <div>
              {isPlaying ? (
                <Pause className="w-12 h-12 text-white fill-current" />
              ) : (
                <Play className="w-12 h-12 text-white fill-current translate-x-0.5" />
              )}
            </div>
          </button>
          
          <button 
            id="btn-next-track"
            onClick={onNext}
            title="Следующий трек" 
            className="text-zinc-400 hover:text-white transition-colors p-2"
          >
            <SkipForward className="w-9 h-9 fill-current" />
          </button>
        </div>

      </div>
    </div>
  );
}
