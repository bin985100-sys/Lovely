/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Music, ListMusic, Disc } from 'lucide-react';
import { Track, Album } from './types';
import { initDB, getAllTracks, getAllAlbums } from './utils/db';
import PlayerView from './components/PlayerView';
import LibraryView from './components/LibraryView';
import AlbumsView from './components/AlbumsView';
import AlbumDetailView from './components/AlbumDetailView';

export default function App() {
  const [activeTab, setActiveTab] = useState<'player' | 'library' | 'albums'>('player');
  const [tracks, setTracks] = useState<Track[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  
  const [activeAlbumId, setActiveAlbumId] = useState<number | null>(null);
  const [playlistQueue, setPlaylistQueue] = useState<Track[]>([]);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  // Initialize unified database on boot
  useEffect(() => {
    async function boot() {
      await initDB();
      refreshData();
    }
    boot();
  }, []);

  const refreshData = async () => {
    try {
      const allT = await getAllTracks();
      const allA = await getAllAlbums();
      setTracks(allT);
      setAlbums(allA);

      // Pre-load first track if player is empty
      if (!currentTrack && allT.length > 0) {
        setCurrentTrack(allT[0]);
        setPlaylistQueue(allT);
      }
    } catch (e) {
      console.error("Failed to load db state: ", e);
    }
  };

  // Synchronize active track selection with standard HTML Audio src
  useEffect(() => {
    if (!audioRef.current) return;

    if (currentTrack) {
      // Clean up previous Object URL to prevent browser memory leaks
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }

      try {
        // Safe deserialization into active audio source URL
        const url = URL.createObjectURL(currentTrack.fileBlob);
        objectUrlRef.current = url;
        audioRef.current.src = url;
        audioRef.current.load();

        if (isPlaying) {
          audioRef.current.play().catch((e) => {
            console.warn("Autoplay blocked or halted: ", e);
            setIsPlaying(false);
          });
        }
      } catch (err) {
        console.error("Failed to create object URL for audio blob", err);
      }
    } else {
      audioRef.current.src = "";
      setCurrentTime(0);
      setDuration(0);
    }
  }, [currentTrack]);

  // Sync Pause/Play triggers
  useEffect(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      if (audioRef.current.src) {
        audioRef.current.play().catch(() => setIsPlaying(false));
      }
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration || 0);
    }
  };

  const handleAudioEnded = () => {
    handleNext();
  };

  const handlePlayPause = () => {
    if (!currentTrack) {
      if (tracks.length > 0) {
        setCurrentTrack(tracks[0]);
        setPlaylistQueue(tracks);
        setIsPlaying(true);
      }
      return;
    }
    setIsPlaying(!isPlaying);
  };

  const handleNext = () => {
    const activeQueue = playlistQueue.length > 0 ? playlistQueue : tracks;
    if (activeQueue.length === 0) return;

    let index = activeQueue.findIndex(t => t.id === currentTrack?.id);
    if (index === -1) {
      // Fallback
      setCurrentTrack(activeQueue[0]);
    } else {
      const nextIndex = (index + 1) % activeQueue.length;
      setCurrentTrack(activeQueue[nextIndex]);
    }
    setIsPlaying(true);
  };

  const handlePrev = () => {
    if (currentTime > 3) {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        setCurrentTime(0);
      }
      return;
    }

    const activeQueue = playlistQueue.length > 0 ? playlistQueue : tracks;
    if (activeQueue.length === 0) return;

    let index = activeQueue.findIndex(t => t.id === currentTrack?.id);
    if (index === -1) {
      setCurrentTrack(activeQueue[0]);
    } else {
      const prevIndex = index === 0 ? activeQueue.length - 1 : index - 1;
      setCurrentTrack(activeQueue[prevIndex]);
    }
    setIsPlaying(true);
  };

  const handleSeek = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const handleTrackSelect = (track: Track, customQueue?: Track[]) => {
    if (customQueue) {
      setPlaylistQueue(customQueue);
    } else {
      setPlaylistQueue(tracks);
    }
    setCurrentTrack(track);
    setIsPlaying(true);
  };

  const handlePlayAlbum = (albumTracks: Track[]) => {
    if (albumTracks.length === 0) return;
    setPlaylistQueue(albumTracks);
    setCurrentTrack(albumTracks[0]);
    setIsPlaying(true);
    setActiveTab('player');
  };

  return (
    <div className="w-full h-screen bg-black text-white selection:bg-white/20 select-none overflow-hidden relative flex flex-col font-sans">
      
      {/* Background Decorative Element */}
      <div className="absolute top-[-10%] left-[5%] w-[40vw] h-[40vw] max-w-[500px] rounded-full bg-white/[0.015] blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[5%] w-[40vw] h-[40vw] max-w-[500px] rounded-full bg-zinc-700/[0.02] blur-3xl pointer-events-none" />

      {/* Hidden Audio Element */}
      <audio 
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onDurationChange={handleLoadedMetadata}
        onEnded={handleAudioEnded}
        id="audio-player"
        className="hidden"
      />

      {/* Tabs / Sheets router */}
      <div className="flex-1 w-full relative flex flex-col overflow-hidden min-h-0 pb-[92px]">
        <AnimatePresence mode="wait">
          {activeTab === 'player' && (
            <motion.div 
              key="player"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.02 }}
              transition={{ duration: 0.35, ease: "easeInOut" }}
              className="absolute inset-x-0 top-0 bottom-[92px] flex flex-col"
            >
              <PlayerView 
                currentTrack={currentTrack}
                isPlaying={isPlaying}
                currentTime={currentTime}
                duration={duration}
                onPlayPause={handlePlayPause}
                onNext={handleNext}
                onPrev={handlePrev}
                onSeek={handleSeek}
              />
            </motion.div>
          )}

          {activeTab === 'library' && (
            <motion.div 
              key="library"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="absolute inset-x-0 top-0 bottom-[92px] flex flex-col"
            >
              <LibraryView 
                tracks={tracks}
                currentTrackId={currentTrack?.id || null}
                isPlaying={isPlaying}
                onTrackSelect={(track) => handleTrackSelect(track)}
                onRefresh={refreshData}
              />
            </motion.div>
          )}

          {activeTab === 'albums' && (
            <motion.div 
              key="albums"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="absolute inset-x-0 top-0 bottom-[92px] flex flex-col"
            >
              <AlbumsView 
                albums={albums}
                onAlbumClick={(id) => setActiveAlbumId(id)}
                onRefresh={refreshData}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Global Album Detail Sheet (Opens above album grid) */}
        <AnimatePresence>
          {activeAlbumId !== null && (
            <AlbumDetailView 
              albumId={activeAlbumId}
              albums={albums}
              allTracks={tracks}
              currentTrackId={currentTrack?.id || null}
              onBack={() => setActiveAlbumId(null)}
              onRefresh={refreshData}
              onPlayAlbum={handlePlayAlbum}
              onTrackSelect={(track, albumT) => handleTrackSelect(track, albumT)}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Floating Bottom Nav Rail */}
      <div className="fixed bottom-0 left-0 w-full p-4 z-50 pointer-events-none">
        <div className="glass max-w-[340px] sm:max-w-sm mx-auto h-[72px] rounded-[1.8rem] flex justify-between items-center px-8 border border-white/5 shadow-2xl pointer-events-auto">
          
          {/* Tab Button 1: Player */}
          <button 
            id="tab-btn-player"
            onClick={() => {
              setActiveAlbumId(null);
              setActiveTab('player');
            }}
            className={`flex flex-col items-center p-3 relative transition-all duration-300 ${
              activeTab === 'player' && activeAlbumId === null ? 'opacity-100 scale-110' : 'opacity-40 hover:opacity-75'
            }`}
            title="Плеер"
          >
            <Music className="w-7 h-7 text-white stroke-[2.25]" />
          </button>
          
          {/* Tab Button 2: Library */}
          <button 
            id="tab-btn-library"
            onClick={() => {
              setActiveAlbumId(null);
              setActiveTab('library');
            }}
            className={`flex flex-col items-center p-3 relative transition-all duration-300 ${
              activeTab === 'library' ? 'opacity-100 scale-110' : 'opacity-40 hover:opacity-75'
            }`}
            title="Коллекция"
          >
            <ListMusic className="w-7 h-7 text-white stroke-[2.25]" />
          </button>

          {/* Tab Button 3: Albums */}
          <button 
            id="tab-btn-albums"
            onClick={() => {
              setActiveAlbumId(null);
              setActiveTab('albums');
            }}
            className={`flex flex-col items-center p-3 relative transition-all duration-300 ${
              activeTab === 'albums' || activeAlbumId !== null ? 'opacity-100 scale-110' : 'opacity-40 hover:opacity-75'
            }`}
            title="Альбомы"
          >
            <Disc className="w-7 h-7 text-white stroke-[2.25]" />
          </button>

        </div>
      </div>

    </div>
  );
}
