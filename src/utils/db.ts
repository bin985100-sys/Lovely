/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Track, Album } from '../types';

// Let's create an in-memory fallback store in case IndexedDB is blocked or throws security errors
class InMemoryFallbackStore {
  private tracks: Track[] = [];
  private albums: Album[] = [];
  private trackIdCounter = 1;
  private albumIdCounter = 1;

  constructor() {
    // Attempt to load metadata from localStorage
    try {
      const savedTracksMeta = localStorage.getItem('bg_music_tracks_meta');
      if (savedTracksMeta) {
        const meta = JSON.parse(savedTracksMeta);
        // We restore metadata, but files themselves will be empty Blobs unless re-uploaded,
        // which prevents crashes upon soft reloads.
        this.tracks = meta.map((t: any) => ({
          ...t,
          fileBlob: new Blob([], { type: 'audio/mpeg' })
        }));
        this.trackIdCounter = Math.max(...this.tracks.map(t => t.id || 0), 0) + 1;
      }

      const savedAlbums = localStorage.getItem('bg_music_albums');
      if (savedAlbums) {
        this.albums = JSON.parse(savedAlbums);
        this.albumIdCounter = Math.max(...this.albums.map(a => a.id || 0), 0) + 1;
      }
    } catch (e) {
      console.warn("localStorage fallback initialization failed", e);
    }
  }

  private saveToLocalStorage() {
    try {
      // Save track metadata only (not the large file Blobs to avoid exceeding localStorage quota)
      const tracksMeta = this.tracks.map(({ id, title, artist, coverBase64, fileName }) => ({
        id, title, artist, coverBase64, fileName
      }));
      localStorage.setItem('bg_music_tracks_meta', JSON.stringify(tracksMeta));
      localStorage.setItem('bg_music_albums', JSON.stringify(this.albums));
    } catch (e) {
      console.error("Failed to sync InMemoryStore to localStorage", e);
    }
  }

  async getAllTracks(): Promise<Track[]> {
    return [...this.tracks];
  }

  async addTrack(track: Omit<Track, 'id'>): Promise<number> {
    const id = this.trackIdCounter++;
    const newTrack: Track = { ...track, id };
    this.tracks.push(newTrack);
    this.saveToLocalStorage();
    return id;
  }

  async deleteTrack(id: number): Promise<void> {
    this.tracks = this.tracks.filter(t => t.id !== id);
    this.albums = this.albums.map(album => ({
      ...album,
      trackIds: album.trackIds.filter(tid => tid !== id)
    }));
    this.saveToLocalStorage();
  }

  async getAllAlbums(): Promise<Album[]> {
    return [...this.albums];
  }

  async addAlbum(album: Omit<Album, 'id'>): Promise<number> {
    const id = this.albumIdCounter++;
    const newAlbum: Album = { ...album, id };
    this.albums.push(newAlbum);
    this.saveToLocalStorage();
    return id;
  }

  async updateAlbum(album: Album): Promise<void> {
    const idx = this.albums.findIndex(a => a.id === album.id);
    if (idx !== -1) {
      this.albums[idx] = { ...album };
      this.saveToLocalStorage();
    }
  }

  async deleteAlbum(id: number): Promise<void> {
    this.albums = this.albums.filter(a => a.id !== id);
    this.saveToLocalStorage();
  }
}

// Global instances
let dbInstance: IDBDatabase | null = null;
const fallbackStore = new InMemoryFallbackStore();
let useFallback = false;

/**
 * Initializes IndexedDB
 */
export function initDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      if (typeof window === 'undefined' || !window.indexedDB) {
        useFallback = true;
        resolve(null as any);
        return;
      }

      const request = window.indexedDB.open('BlackGlassMusicDB_v4', 4);

      request.onupgradeneeded = (e: any) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('tracks')) {
          db.createObjectStore('tracks', { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('albums')) {
          db.createObjectStore('albums', { keyPath: 'id', autoIncrement: true });
        }
      };

      request.onsuccess = (e: any) => {
        dbInstance = e.target.result;
        resolve(dbInstance!);
      };

      request.onerror = (e) => {
        console.warn("IndexedDB access failed or blocked, falling back to memory & localStorage.", e);
        useFallback = true;
        resolve(null as any);
      };
    } catch (err) {
      console.warn("IndexedDB exception caught, falling back to memory & localStorage.", err);
      useFallback = true;
      resolve(null as any);
    }
  });
}

// Helper wrappers
export async function getAllTracks(): Promise<Track[]> {
  if (useFallback || !dbInstance) return fallbackStore.getAllTracks();

  return new Promise((resolve) => {
    try {
      const transaction = dbInstance!.transaction(['tracks'], 'readonly');
      const store = transaction.objectStore('tracks');
      const request = store.getAll();

      request.onsuccess = (e: any) => {
        resolve(e.target.result || []);
      };

      request.onerror = () => {
        resolve([]);
      };
    } catch (e) {
      resolve([]);
    }
  });
}

export async function addTrack(track: Omit<Track, 'id'>): Promise<number> {
  // Convert File or source Blob to structured-cloned Blob safely
  const safeBlob = new Blob([track.fileBlob], { type: track.fileBlob.type });
  const safeTrack = {
    title: track.title,
    artist: track.artist,
    coverBase64: track.coverBase64,
    fileBlob: safeBlob, // Stores standard Blob instead of File
    fileName: track.fileName,
  };

  if (useFallback || !dbInstance) {
    return fallbackStore.addTrack(safeTrack);
  }

  return new Promise((resolve, reject) => {
    try {
      const transaction = dbInstance!.transaction(['tracks'], 'readwrite');
      const store = transaction.objectStore('tracks');
      const request = store.add(safeTrack);

      request.onsuccess = (e: any) => {
        resolve(e.target.result);
      };

      request.onerror = (e) => {
        reject(e);
      };
    } catch (e) {
      reject(e);
    }
  });
}

export async function deleteTrack(id: number): Promise<void> {
  if (useFallback || !dbInstance) {
    return fallbackStore.deleteTrack(id);
  }

  return new Promise((resolve, reject) => {
    try {
      const transaction = dbInstance!.transaction(['tracks', 'albums'], 'readwrite');
      
      // Delete from tracks store
      transaction.objectStore('tracks').delete(id);

      // Clean up of deleted track reference in albums
      const albumsStore = transaction.objectStore('albums');
      const req = albumsStore.getAll();

      req.onsuccess = (e: any) => {
        const allAlbums: Album[] = e.target.result || [];
        allAlbums.forEach(album => {
          if (album.trackIds.includes(id)) {
            album.trackIds = album.trackIds.filter(tid => tid !== id);
            albumsStore.put(album);
          }
        });
      };

      transaction.oncomplete = () => {
        resolve();
      };

      transaction.onerror = (e) => {
        reject(e);
      };
    } catch (e) {
      reject(e);
    }
  });
}

export async function getAllAlbums(): Promise<Album[]> {
  if (useFallback || !dbInstance) return fallbackStore.getAllAlbums();

  return new Promise((resolve) => {
    try {
      const transaction = dbInstance!.transaction(['albums'], 'readonly');
      const store = transaction.objectStore('albums');
      const request = store.getAll();

      request.onsuccess = (e: any) => {
        resolve(e.target.result || []);
      };

      request.onerror = () => {
        resolve([]);
      };
    } catch (e) {
      resolve([]);
    }
  });
}

export async function addAlbum(album: Omit<Album, 'id'>): Promise<number> {
  if (useFallback || !dbInstance) {
    return fallbackStore.addAlbum(album);
  }

  return new Promise((resolve, reject) => {
    try {
      const transaction = dbInstance!.transaction(['albums'], 'readwrite');
      const store = transaction.objectStore('albums');
      const request = store.add(album);

      request.onsuccess = (e: any) => {
        resolve(e.target.result);
      };

      request.onerror = (e) => {
        reject(e);
      };
    } catch (e) {
      reject(e);
    }
  });
}

export async function updateAlbum(album: Album): Promise<void> {
  if (useFallback || !dbInstance) {
    return fallbackStore.updateAlbum(album);
  }

  return new Promise((resolve, reject) => {
    try {
      const transaction = dbInstance!.transaction(['albums'], 'readwrite');
      const store = transaction.objectStore('albums');
      const request = store.put(album);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = (e) => {
        reject(e);
      };
    } catch (e) {
      reject(e);
    }
  });
}

export async function deleteAlbum(id: number): Promise<void> {
  if (useFallback || !dbInstance) {
    return fallbackStore.deleteAlbum(id);
  }

  return new Promise((resolve, reject) => {
    try {
      const transaction = dbInstance!.transaction(['albums'], 'readwrite');
      const store = transaction.objectStore('albums');
      const request = store.delete(id);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = (e) => {
        reject(e);
      };
    } catch (e) {
      reject(e);
    }
  });
}
