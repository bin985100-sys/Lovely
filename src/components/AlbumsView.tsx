/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Plus, FolderHeart, Image as ImageIcon, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Album } from '../types';
import { addAlbum } from '../utils/db';

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.05,
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 25, scale: 0.96 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 110,
      damping: 15,
    }
  }
};

interface AlbumsViewProps {
  albums: Album[];
  onAlbumClick: (albumId: number) => void;
  onRefresh: () => void;
}

export default function AlbumsView({
  albums,
  onAlbumClick,
  onRefresh,
}: AlbumsViewProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumCoverBase64, setAlbumCoverBase64] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleOpenModal = () => {
    setAlbumTitle('');
    setAlbumCoverBase64(null);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert("Пожалуйста, выберите файл изображения в качестве обложки");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setAlbumCoverBase64(event.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateAlbum = async () => {
    const trimmedTitle = albumTitle.trim() || 'Новый альбом';
    try {
      await addAlbum({
        title: trimmedTitle,
        coverBase64: albumCoverBase64,
        trackIds: []
      });
      setIsModalOpen(false);
      onRefresh();
    } catch (err) {
      console.error("Failed to create album: ", err);
    }
  };

  return (
    <div id="view-albums" className="w-full flex-1 flex flex-col pt-10 px-4 pb-6 scrollbar-hide overflow-y-auto">
      <div className="max-w-2xl mx-auto w-full flex-1 flex flex-col">
        
        {/* Header section */}
        <motion.div 
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="flex justify-between items-center mb-8 px-2 shrink-0"
        >
          <h2 className="text-3xl font-semibold text-white tracking-tight">Альбомы</h2>
          <button 
            id="btn-create-album-trigger"
            onClick={handleOpenModal}
            className="glass px-4 py-2 rounded-2xl flex items-center gap-2 hover:bg-white/10 active:scale-95 transition cursor-pointer text-sm font-medium text-white border border-white/5"
          >
            <Plus className="w-4 h-4 text-white" />
            <span>Создать</span>
          </button>
        </motion.div>

        {/* Albums grid */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-2 sm:grid-cols-3 gap-6 pb-8"
        >
          {albums.length === 0 ? (
            <motion.div 
              variants={itemVariants}
              className="col-span-full text-center text-zinc-500 mt-16 p-4 flex flex-col items-center justify-center gap-3"
            >
              <FolderHeart className="w-12 h-12 text-zinc-700 animate-pulse" />
              <div>
                <p className="font-semibold text-zinc-400">Нет созданных альбомов</p>
                <p className="text-xs text-zinc-500 mt-1 max-w-[280px] mx-auto">
                  Нажмите &laquo;Создать&raquo; вверху, чтобы собрать свои любимые треки в единый плейлист.
                </p>
              </div>
            </motion.div>
          ) : (
            albums.map((album) => (
              <motion.div 
                key={album.id}
                variants={itemVariants}
                id={`album-grid-item-${album.id}`}
                onClick={() => onAlbumClick(album.id!)}
                whileHover={{ y: -6, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="cursor-pointer group flex flex-col"
              >
                <div className="relative overflow-hidden rounded-[1.8rem] aspect-square mb-3 bg-neutral-900 border border-white/5 shadow-lg">
                  {album.coverBase64 ? (
                    <img 
                      src={album.coverBase64} 
                      alt={album.title} 
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-neutral-900 to-neutral-950 flex items-center justify-center text-zinc-600 transition-transform duration-500 group-hover:scale-110">
                      <FolderHeart className="w-12 h-12 text-white/15" />
                    </div>
                  )}
                  {/* Clean gradient overlay edge */}
                  <div className="absolute inset-0 rounded-[1.8rem] border border-white/5 pointer-events-none" />
                </div>
                <h3 className="font-semibold text-[15px] truncate px-1 text-zinc-200 group-hover:text-white transition-colors">
                  {album.title}
                </h3>
                <p className="text-[13px] text-zinc-500 px-1 mt-0.5 font-medium">
                  {album.trackIds.length} треков
                </p>
              </motion.div>
            ))
          )}
        </motion.div>

      </div>

      {/* Album Creator Modal Overlay */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4"
          >
            <motion.div 
              id="create-album-modal-box"
              initial={{ opacity: 0, scale: 0.94, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ type: "spring", stiffness: 320, damping: 25 }}
              className="bg-neutral-950 border border-white/10 rounded-[2rem] p-6 w-full max-w-sm flex flex-col shadow-2xl relative"
            >
              {/* Close button */}
              <button 
                id="btn-close-create-album"
                onClick={handleCloseModal}
                className="absolute top-4 right-4 p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded-full transition"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-bold text-white mb-6 tracking-tight">Новый альбом</h3>
              
              {/* Title Input */}
              <div className="mb-5 flex flex-col">
                <label htmlFor="new-album-title" className="block text-xs uppercase font-semibold text-zinc-500 mb-2 tracking-wider">
                  Название альбома
                </label>
                <input 
                  id="new-album-title"
                  type="text" 
                  value={albumTitle}
                  onChange={(e) => setAlbumTitle(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-white/30 transition placeholder-zinc-600" 
                  placeholder="Мой плейлист"
                  maxLength={40}
                />
              </div>

              {/* Custom Cover Selector */}
              <div className="mb-8">
                <label className="block text-xs uppercase font-semibold text-zinc-500 mb-3 tracking-wider">
                  Обложка альбома
                </label>
                <div id="creator-cover-field" className="flex items-center gap-5">
                  {albumCoverBase64 ? (
                    <img 
                      src={albumCoverBase64} 
                      alt="Album preview" 
                      className="w-20 h-20 rounded-2xl object-cover shadow-lg border border-white/10 bg-neutral-900 shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-white/5 border border-white/10 border-dashed flex items-center justify-center text-zinc-500 shrink-0">
                      <ImageIcon className="w-6 h-6 text-white/30" />
                    </div>
                  )}
                  
                  <div className="flex flex-col gap-1.5">
                    <button 
                      id="btn-trigger-cover-upload"
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="glass px-3.5 py-2 rounded-xl text-xs font-semibold hover:bg-white/10 text-white border border-white/5 cursor-pointer max-w-fit"
                    >
                      Выбрать из галереи
                    </button>
                    <p className="text-[10px] text-zinc-600 font-medium">JPEG, PNG или GIF форматы</p>
                  </div>

                  <input 
                    type="file" 
                    ref={fileInputRef}
                    onChange={handleCoverSelect}
                    accept="image/*" 
                    className="hidden" 
                  />
                </div>
              </div>

              {/* Modal actions */}
              <div className="flex justify-end gap-3 font-medium text-sm">
                <button 
                  id="btn-cancel-create-album"
                  onClick={handleCloseModal}
                  className="px-4 py-2.5 text-zinc-400 hover:text-white transition"
                >
                  Отмена
                </button>
                <button 
                  id="btn-submit-create-album"
                  onClick={handleCreateAlbum}
                  className="px-5 py-2.5 glass rounded-xl hover:bg-white/10 text-white font-semibold transition hover:border-white/20 active:scale-95 text-sm"
                >
                  Создать
                </button>
              </div>
              
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
