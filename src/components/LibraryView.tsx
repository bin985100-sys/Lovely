/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Plus, Music, Trash2, Loader2, Disc } from 'lucide-react';
import { Track } from '../types';
import { parseAudioMetadata } from '../utils/id3Parser';
import { addTrack, deleteTrack } from '../utils/db';

interface LibraryViewProps {
  tracks: Track[];
  currentTrackId: number | null;
  isPlaying: boolean;
  onTrackSelect: (track: Track) => void;
  onRefresh: () => void;
}

export default function LibraryView({
  tracks,
  currentTrackId,
  isPlaying,
  onTrackSelect,
  onRefresh,
}: LibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Checks both MIME-type and file extension to prevent OS-level identification failures
  const isAudioFile = (file: File): boolean => {
    if (file.type && file.type.startsWith('audio/')) return true;
    const extension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    const audioExtensions = ['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac', '.wma', '.mp4', '.m4r'];
    return audioExtensions.includes(extension);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles: File[] = e.target.files ? Array.from(e.target.files) as File[] : [];
    const files: File[] = rawFiles.filter(isAudioFile);
    
    if (files.length === 0) {
      if (rawFiles.length > 0) {
        alert("Пожалуйста, выберите корректные аудиофайлы (mp3, wav, m4a, ogg, etc.)");
      }
      return;
    }

    setIsUploading(true);

    for (const file of files) {
      try {
        // Safe metadata extraction
        const parsed = await parseAudioMetadata(file);
        
        // Save to store as standardized Blob to prevent DataCloneErrors
        await addTrack({
          title: parsed.title || file.name.replace(/\.[^/.]+$/, ""),
          artist: parsed.artist || "Неизвестный исполнитель",
          coverBase64: parsed.coverBase64,
          fileBlob: file as Blob, // Converts safely into serializable Blob block in addTrack
          fileName: file.name
        });
      } catch (err) {
        console.error("Error importing track: ", err);
      }
    }

    setIsUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    // Refresh parent state from DB
    onRefresh();
  };

  const handleDelete = async (e: React.MouseEvent, trackId: number) => {
    e.stopPropagation();
    if (!confirm("Удалить этот трек навсегда? Он также будет убран из всех ваших альбомов.")) return;
    
    try {
      await deleteTrack(trackId);
      onRefresh();
    } catch (err) {
      console.error("Failed to delete track", err);
    }
  };

  return (
    <div id="view-library" className="w-full flex-1 flex flex-col pt-10 px-4 pb-6 scrollbar-hide overflow-y-auto">
      <div className="max-w-2xl mx-auto w-full flex-1 flex flex-col">
        
        {/* Header Options */}
        <div className="flex justify-between items-center mb-8 px-2 shrink-0">
          <h2 className="text-3xl font-semibold text-white tracking-tight">Все треки</h2>
          
          <button 
            id="btn-upload-trigger"
            onClick={() => fileInputRef.current?.click()}
            className="glass px-4 py-2 rounded-2xl flex items-center gap-2 hover:bg-white/10 active:scale-95 transition cursor-pointer text-sm font-medium text-white border border-white/5"
            disabled={isUploading}
          >
            {isUploading ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <Plus className="w-4 h-4 text-white" />
            )}
            <span>Добавить</span>
          </button>
          
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="audio/*"
            multiple 
            className="hidden" 
          />
        </div>

        {/* Sync / Save Loading Overlay */}
        {isUploading && (
          <div className="flex flex-col items-center justify-center py-6 px-4 bg-white/5 border border-white/5 rounded-2xl mb-4 text-center shrink-0">
            <Loader2 className="w-7 h-7 animate-spin text-white/70 mb-2" />
            <p className="text-sm font-medium text-zinc-300">Парсинг тегов и сохранение...</p>
            <p className="text-xs text-zinc-500 mt-1">Пожалуйста, не закрывайте вкладку</p>
          </div>
        )}

        {/* Track List Container */}
        <div className="flex-1 flex flex-col gap-3 pb-8">
          {tracks.length === 0 ? (
            <div className="text-center text-zinc-500 mt-16 p-4 flex flex-col items-center justify-center gap-3">
              <Disc className="w-12 h-12 text-zinc-700 animate-pulse" />
              <div>
                <p className="font-semibold text-zinc-400">В вашей медиатеке пока пусто</p>
                <p className="text-xs text-zinc-500 mt-1 max-w-[280px] mx-auto">
                  Нажмите кнопку &laquo;Добавить&raquo; вверху и выберите несколько аудиофайлов, чтобы начать играть.
                </p>
              </div>
            </div>
          ) : (
            tracks.map((track) => {
              const isCurrent = track.id === currentTrackId;
              
              return (
                <div 
                  key={track.id}
                  id={`track-item-${track.id}`}
                  onClick={() => onTrackSelect(track)}
                  className={`flex items-center gap-3 p-2.5 rounded-[1.25rem] transition duration-300 group cursor-pointer border ${
                    isCurrent 
                      ? 'bg-white/10 border-white/10 shadow-lg' 
                      : 'border-transparent hover:bg-white/5'
                  }`}
                >
                  {/* Miniature Cover Art */}
                  {track.coverBase64 ? (
                    <img 
                      src={track.coverBase64} 
                      alt={track.title} 
                      className="w-14 h-14 rounded-xl object-cover shadow-sm bg-neutral-900 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-neutral-900 to-neutral-950 flex items-center justify-center text-zinc-600 border border-white/5 shrink-0 shadow-sm">
                      <Music className="w-6 h-6 text-white/20" />
                    </div>
                  )}

                  {/* Title & Artist names */}
                  <div className="flex-1 min-w-0 pr-2">
                    <h3 className={`text-[15px] font-semibold truncate ${
                      isCurrent ? 'text-white' : 'text-zinc-200'
                    }`}>
                      {track.title}
                    </h3>
                    <p className="text-[13px] text-zinc-400 truncate mt-0.5">
                      {track.artist}
                    </p>
                  </div>

                  {/* Active Speaker Playing Effect */}
                  {isCurrent && isPlaying ? (
                    <div className="flex items-end gap-0.5 h-4.5 px-2 shrink-0">
                      <div className="w-0.5 bg-white animate-[bounce_0.8s_infinite_100ms] h-full" />
                      <div className="w-0.5 bg-white animate-[bounce_0.5s_infinite_300ms] h-2/3" />
                      <div className="w-0.5 bg-white animate-[bounce_0.9s_infinite_reset] h-4/5" />
                    </div>
                  ) : (
                    isCurrent && (
                      <div className="w-2 h-2 rounded-full bg-white mr-2" />
                    )
                  )}

                  {/* Delete Button */}
                  <button 
                    id={`btn-delete-track-${track.id}`}
                    onClick={(e) => handleDelete(e, track.id!)}
                    className="p-2.5 rounded-xl text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition ml-1 shrink-0"
                    title="Удалить трек"
                  >
                    <Trash2 className="w-4.5 h-4.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

      </div>
    </div>
  );
}
