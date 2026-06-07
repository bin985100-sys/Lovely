/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ArrowLeft, Play, Plus, Trash2, FolderHeart, MinusCircle, X, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Album, Track } from '../types';
import { updateAlbum, deleteAlbum } from '../utils/db';

interface AlbumDetailViewProps {
  albumId: number;
  albums: Album[];
  allTracks: Track[];
  currentTrackId: number | null;
  onBack: () => void;
  onRefresh: () => void;
  onPlayAlbum: (tracks: Track[]) => void;
  onTrackSelect: (track: Track, albumTracks: Track[]) => void;
}

export default function AlbumDetailView({
  albumId,
  albums,
  allTracks,
  currentTrackId,
  onBack,
  onRefresh,
  onPlayAlbum,
  onTrackSelect,
}: AlbumDetailViewProps) {
  const album = albums.find(a => a.id === albumId);
  const [isTrackSelectorOpen, setIsTrackSelectorOpen] = useState(false);
  const [tempCheckedIds, setTempCheckedIds] = useState<number[]>([]);

  if (!album) {
    return (
      <div className="w-full flex-1 flex items-center justify-center text-zinc-500">
        Альбом не найден
      </div>
    );
  }

  // Get only tracks that belong to this album and are currently available in library
  const albumTracks = album.trackIds
    .map(tid => allTracks.find(t => t.id === tid))
    .filter((t): t is Track => !!t);

  const handleDeleteAlbum = async () => {
    if (!confirm("Удалить этот альбом? Все треки останутся в вашей медиатеке.")) return;
    try {
      await deleteAlbum(albumId);
      onRefresh();
      onBack();
    } catch (err) {
      console.error("Failed to delete album: ", err);
    }
  };

  const handleRemoveTrack = async (trackId: number) => {
    try {
      const updatedTrackIds = album.trackIds.filter(id => id !== trackId);
      await updateAlbum({
        ...album,
        trackIds: updatedTrackIds,
      });
      onRefresh();
    } catch (err) {
      console.error("Failed to remove track from album: ", err);
    }
  };

  const handleOpenSelector = () => {
    // Populate checklist with currently stored track IDs
    setTempCheckedIds([...album.trackIds]);
    setIsTrackSelectorOpen(true);
  };

  const handleToggleCheck = (trackId: number) => {
    if (tempCheckedIds.includes(trackId)) {
      setTempCheckedIds(tempCheckedIds.filter(id => id !== trackId));
    } else {
      setTempCheckedIds([...tempCheckedIds, trackId]);
    }
  };

  const handleSaveTracks = async () => {
    try {
      // Save selected trackIds safely to DB
      await updateAlbum({
        ...album,
        trackIds: tempCheckedIds,
      });
      setIsTrackSelectorOpen(false);
      onRefresh();
    } catch (err) {
      console.error("Failed to update tracks in album: ", err);
    }
  };

  const handlePlayAll = () => {
    if (albumTracks.length === 0) return;
    onPlayAlbum(albumTracks);
  };

  return (
    <motion.div 
      id="view-album-detail" 
      initial={{ x: "100%", opacity: 0.9 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: "100%", opacity: 0.9 }}
      transition={{ type: "spring", stiffness: 350, damping: 30 }}
      className="fixed inset-0 top-0 left-0 w-full h-full bg-black/95 z-40 pt-6 px-4 pb-[112px] overflow-y-auto scrollbar-hide flex flex-col"
    >
      <div className="max-w-2xl mx-auto w-full flex-1 flex flex-col">
        
        {/* Header Metadata */}
        <div className="flex items-center gap-4 mb-6 px-2 shrink-0">
          <button 
            id="btn-back-to-albums-grid"
            onClick={onBack}
            className="p-2.5 glass rounded-full hover:bg-white/15 active:scale-90 transition text-white"
            title="Назад к альбомам"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          
          <div className="flex-1 flex items-center gap-4 min-w-0">
            {album.coverBase64 ? (
              <img 
                src={album.coverBase64} 
                alt={album.title}
                className="w-20 h-20 rounded-2xl object-cover shadow-lg border border-white/5 bg-neutral-900 shrink-0"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/5 flex items-center justify-center text-zinc-600 shrink-0 shadow-lg">
                <FolderHeart className="w-10 h-10 text-white/20" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-2xl font-bold text-white truncate tracking-tight">{album.title}</h2>
              <p className="text-xs sm:text-sm text-zinc-400 font-medium mt-1">
                {albumTracks.length} {albumTracks.length === 1 ? 'трек' : (albumTracks.length >= 2 && albumTracks.length <= 4 ? 'трека' : 'треков')}
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex gap-3 mb-6 px-2 shrink-0 text-sm font-semibold">
          <button 
            id="btn-album-play-all"
            disabled={albumTracks.length === 0}
            onClick={handlePlayAll}
            className="flex-1 glass py-3 rounded-2xl flex justify-center items-center gap-2 hover:bg-white/10 active:scale-95 transition text-white disabled:opacity-40 disabled:pointer-events-none cursor-pointer border border-white/5 leading-none"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Играть все</span>
          </button>
          
          <button 
            id="btn-album-add-tracks"
            onClick={handleOpenSelector}
            className="flex-1 glass py-3 rounded-2xl flex justify-center items-center gap-2 hover:bg-white/10 active:scale-95 transition text-white cursor-pointer border border-white/5 leading-none"
          >
            <Plus className="w-4 h-4" />
            <span>Добавить треки</span>
          </button>
          
          <button 
            id="btn-album-delete"
            onClick={handleDeleteAlbum}
            className="px-4 glass py-3 rounded-2xl hover:bg-red-500/10 hover:border-red-500/20 text-red-400 font-normal transition active:scale-95 cursor-pointer border border-white/5 leading-none"
            title="Удалить альбом"
          >
            <Trash2 className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* List of tracks */}
        <div className="flex-1 flex flex-col gap-2.5 pb-8">
          {albumTracks.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center text-zinc-500 mt-16 p-4 flex flex-col items-center justify-center gap-2"
            >
              <p className="font-semibold text-zinc-400 text-sm">В этом альбоме пока нет треков</p>
              <p className="text-xs text-zinc-500 max-w-[280px] mx-auto mt-0.5">
                Нажмите клавишу &laquo;Добавить треки&raquo; выше, чтобы привязать имеющуюся у вас музыку к этому плейлисту.
              </p>
            </motion.div>
          ) : (
            <motion.div 
              initial="hidden" 
              animate="show" 
              variants={{
                hidden: { opacity: 0 },
                show: {
                  opacity: 1,
                  transition: {
                    staggerChildren: 0.04
                  }
                }
              }}
              className="flex-grow flex flex-col gap-2.5"
            >
              {albumTracks.map((track, idx) => {
                const isCurrent = track.id === currentTrackId;
                
                return (
                  <motion.div 
                    key={track.id}
                    variants={{
                      hidden: { opacity: 0, x: -12 },
                      show: { opacity: 1, x: 0 }
                    }}
                    id={`album-track-item-${track.id}`}
                    onClick={() => onTrackSelect(track, albumTracks)}
                    whileHover={{ scale: 1.01, x: 4, backgroundColor: "rgba(255, 255, 255, 0.08)" }}
                    whileTap={{ scale: 0.99 }}
                    className={`flex items-center gap-3 p-2.5 rounded-2xl transition-all duration-200 cursor-pointer border ${
                      isCurrent 
                        ? 'bg-white/10 border-white/10 shadow-lg text-white' 
                        : 'border-transparent text-zinc-300'
                    }`}
                  >
                    <div className="text-zinc-500 w-5 text-center text-xs font-semibold mr-1 shrink-0">
                      {idx + 1}
                    </div>
                    
                    <div className="flex-1 min-w-0 pr-2">
                      <h3 className={`text-sm font-semibold truncate ${
                        isCurrent ? 'text-white' : 'text-zinc-200'
                      }`}>
                        {track.title}
                      </h3>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        {track.artist}
                      </p>
                    </div>
                    
                    <button 
                      id={`btn-remove-track-from-album-${track.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveTrack(track.id!);
                      }}
                      className="p-2.5 rounded-xl text-zinc-500 hover:text-white hover:bg-white/5 transition shrink-0"
                      title="Убрать из альбома"
                    >
                      <MinusCircle className="w-4.5 h-4.5" />
                    </button>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </div>

      </div>

      {/* Multi-Select Track Checklist Modal */}
      <AnimatePresence>
        {isTrackSelectorOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/85 backdrop-blur-md z-[100] flex items-center justify-center p-4"
          >
            <motion.div 
              id="track-selector-modal-box"
              initial={{ opacity: 0, scale: 0.94, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ type: "spring", stiffness: 320, damping: 25 }}
              className="bg-neutral-950 border border-white/10 rounded-[2.2rem] p-6 w-full max-w-sm flex flex-col shadow-2xl h-[80dvh] relative"
            >
              {/* Close button */}
              <button 
                id="btn-close-track-selector"
                onClick={() => setIsTrackSelectorOpen(false)}
                className="absolute top-4 right-4 p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded-full transition"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-bold text-white mb-4 tracking-tight">Добавить треки</h3>
              
              {/* Checklist selection container */}
              <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-2 mb-5 scrollbar-hide py-1">
                {allTracks.length === 0 ? (
                  <div className="text-center text-zinc-500 py-12 text-sm">
                    Медиатека пуста. Сначала добавьте треки во вкладке &laquo;Все треки&raquo;.
                  </div>
                ) : (
                  allTracks.map((track) => {
                    const isChecked = tempCheckedIds.includes(track.id!);
                    
                    return (
                      <label 
                        key={track.id}
                        onClick={() => handleToggleCheck(track.id!)}
                        className={`flex items-center gap-3 p-2.5 rounded-xl transition cursor-pointer border ${
                          isChecked 
                            ? 'bg-white/5 border-white/10' 
                            : 'border-transparent hover:bg-white/5'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded flex items-center justify-center border transition ${
                          isChecked 
                            ? 'bg-white border-white text-black' 
                            : 'border-zinc-500 bg-transparent'
                        }`}>
                          {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>

                        <div className="flex-1 min-w-0 pr-1">
                          <h4 className="text-sm font-semibold text-zinc-200 truncate">
                            {track.title}
                          </h4>
                          <p className="text-xs text-zinc-400 truncate mt-0.5">
                            {track.artist}
                          </p>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>

              {/* Actions panel */}
              <div className="flex justify-end gap-3 pt-3 border-t border-white/10 font-medium text-sm shrink-0">
                <button 
                  id="btn-cancel-track-selector"
                  onClick={() => setIsTrackSelectorOpen(false)}
                  className="px-4 py-2.5 text-zinc-400 hover:text-white transition"
                >
                  Отмена
                </button>
                <button 
                  id="btn-submit-track-selector"
                  onClick={handleSaveTracks}
                  className="px-5 py-2.5 glass rounded-xl hover:bg-white/10 text-white font-semibold transition hover:border-white/20 active:scale-95"
                >
                  Сохранить
                </button>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
