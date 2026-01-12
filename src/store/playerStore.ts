import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/src/legacy';
import * as Network from 'expo-network';
import { create } from 'zustand';

export type SaavnSong = {
  id: string;
  name?: string;
  primaryArtists?: string;
  image?: Array<{ link?: string } | { url?: string }>;
  artists?: { primary?: Array<{ name?: string }> };
  downloadUrl?: Array<{ link?: string } | { url?: string }>;
};

export type RepeatMode = 'off' | 'one' | 'all';

function pickLastUrl(list: any[] | undefined): string | undefined {
  if (!list || list.length === 0) return undefined;
  const last = list[list.length - 1];
  return last?.link ?? last?.url;
}

function decodeHtml(input: string): string {
  return input
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#039;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');
}

export function getSongTitle(song: SaavnSong | null | undefined): string {
  return decodeHtml(song?.name ?? 'Unknown');
}

export function getSongArtist(song: SaavnSong | null | undefined): string {
  const a = song?.artists?.primary?.[0]?.name ?? song?.primaryArtists ?? '';
  return decodeHtml(a);
}

export function getSongArtwork(song: SaavnSong | null | undefined): string | undefined {
  return pickLastUrl(song?.image as any);
}

export function getSongAudioUrl(song: SaavnSong | null | undefined): string | undefined {
  return pickLastUrl(song?.downloadUrl as any);
}

function shuffleArray<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const STORAGE_KEYS = {
  favorites: 'music-player:favorites:v1',
  playlists: 'music-player:playlists:v1',
  songCache: 'music-player:songCache:v1',
  recent: 'music-player:recent:v1',
  downloads: 'music-player:downloads:v1',
};

type SongCache = Record<string, SaavnSong>;
type DownloadIndex = Record<string, string>; // songId -> local file uri

function getDownloadDir(): string {
  const base = (FileSystem as any)?.documentDirectory ?? (FileSystem as any)?.cacheDirectory ?? '';
  // Fallback to cacheDirectory if documentDirectory isn't present.
  return `${String(base).replace(/\/$/, '')}/downloads`;
}

function getDownloadPathForSong(songId: string): string {
  const safeId = String(songId).replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${getDownloadDir()}/${safeId}.mp3`;
}

function getPreferredAudioUri(song: SaavnSong | null | undefined, downloads: DownloadIndex): string | undefined {
  if (!song?.id) return getSongAudioUrl(song);
  return downloads[song.id] ?? getSongAudioUrl(song);
}

export type Playlist = {
  id: string;
  name: string;
  songIds: string[];
};

type PlayerState = {

  queue: SaavnSong[];
  queueOrder: number[]; 
  currentIndex: number; 

  
  isPlaying: boolean;
  isBuffering: boolean;
  positionMs: number;
  durationMs: number;
  lastStatusUpdateMs: number;
  activeToken: number;
  userSeekActive: boolean;
  lastDidJustFinishAtMs: number;

  // modes
  shuffle: boolean;
  repeat: RepeatMode;

  // library
  favorites: Record<string, boolean>;
  playlists: Playlist[];
  songCache: SongCache;
  downloads: DownloadIndex;
  downloadingSongIds: Record<string, boolean>;
  lastDownloadError: string | null;
  lastPlaybackError: string | null;
  libraryHydrated: boolean;

  // history
  recentSongIds: string[];

  // audio object
  sound: Audio.Sound | null;
  switching: boolean;

  // actions
  hydrate: () => Promise<void>;
  setQueue: (songs: SaavnSong[], startSongId?: string) => void;
  openSongById: (songId: string) => void;
  togglePlay: () => Promise<void>;
  pause: () => Promise<void>;
  play: () => Promise<void>;
  next: () => Promise<void>;
  prev: () => Promise<void>;
  seekTo: (ms: number) => Promise<void>;
  setUserSeekActive: (active: boolean) => void;
  setPlaybackStatus: (status: any) => void;
  loadCurrent: () => Promise<void>;
  playIndex: (orderIndex: number, autoPlay?: boolean) => Promise<void>;
  playSongFromList: (songs: SaavnSong[], songId: string) => Promise<void>;
  getCurrentSong: () => SaavnSong | null;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  toggleFavorite: (songId: string) => Promise<void>;
  createPlaylist: (name: string) => Promise<void>;
  toggleSongInPlaylist: (playlistId: string, songId: string) => Promise<void>;
  renamePlaylist: (playlistId: string, name: string) => Promise<void>;
  deletePlaylist: (playlistId: string) => Promise<void>;

  upsertSongCache: (songs: SaavnSong[]) => Promise<void>;
  getSongById: (songId: string) => SaavnSong | undefined;
  downloadSong: (song: SaavnSong) => Promise<void>;
  removeDownloadedSong: (songId: string) => Promise<void>;
  isSongDownloaded: (songId: string) => boolean;
  clearLastDownloadError: () => void;
  clearLastPlaybackError: () => void;
  pushRecent: (songId: string) => Promise<void>;
  removeRecent: (songId: string) => Promise<void>;
  clearRecents: () => Promise<void>;
  unload: () => Promise<void>;
};

async function getIsOnline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    // Expo returns isInternetReachable on newer platforms; fall back to isConnected.
    if (typeof state?.isInternetReachable === 'boolean') return state.isInternetReachable;
    return Boolean(state?.isConnected);
  } catch {
    // If we can't determine, assume online to avoid blocking playback unexpectedly.
    return true;
  }
}

function mapPlaybackError(e: any): string {
  const msg = String(e?.message ?? e ?? '').toLowerCase();
  if (
    msg.includes('unable to resolve host') ||
    msg.includes('network request failed') ||
    msg.includes('failed to connect') ||
    msg.includes('timed out')
  ) {
    return "You're offline. Download this song to play it without internet.";
  }
  return e?.message ?? 'Playback failed';
}

async function ensureAudioMode() {
  await Audio.setAudioModeAsync({
    playsInSilentModeIOS: true,
    staysActiveInBackground: false,
  });
}

async function createSoundForSong(song: SaavnSong, onStatus: (s: any) => void): Promise<Audio.Sound> {
  const uri = getPreferredAudioUri(song, usePlayerStore.getState().downloads);
  if (!uri) throw new Error('No audio URL available for this song');
  await ensureAudioMode();
  const { sound } = await Audio.Sound.createAsync(
    { uri },
    {
      shouldPlay: false,
      progressUpdateIntervalMillis: 500,
    },
    onStatus
  );
  return sound;
}

function buildOrder(length: number, shuffle: boolean): number[] {
  const base = Array.from({ length }, (_, i) => i);
  return shuffle ? shuffleArray(base) : base;
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  queue: [],
  queueOrder: [],
  currentIndex: 0,

  isPlaying: false,
  isBuffering: false,
  positionMs: 0,
  durationMs: 1,
  lastStatusUpdateMs: 0,
  activeToken: 0,
  userSeekActive: false,
  lastDidJustFinishAtMs: 0,

  shuffle: false,
  repeat: 'off',

  favorites: {},
  playlists: [],
  songCache: {},
  downloads: {},
  downloadingSongIds: {},
  lastDownloadError: null,
  lastPlaybackError: null,
  libraryHydrated: false,

  recentSongIds: [],

  sound: null,
  switching: false,

  unload: async () => {
    const sound = get().sound;
    if (sound) {
      try {
        const st = await sound.getStatusAsync();
        if (st.isLoaded && st.isPlaying) {
          await sound.stopAsync();
        }
      } catch {
        // ignore
      }
      await sound.unloadAsync();
    }
    set({ sound: null, isPlaying: false, isBuffering: false, positionMs: 0, durationMs: 1 });
  },

  hydrate: async () => {
    
    set({ libraryHydrated: false, favorites: {}, playlists: [], recentSongIds: [] });
    const [favRaw, plRaw, cacheRaw, downloadsRaw] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.favorites),
      AsyncStorage.getItem(STORAGE_KEYS.playlists),
      AsyncStorage.getItem(STORAGE_KEYS.songCache),
      AsyncStorage.getItem(STORAGE_KEYS.downloads),
    ]);

    const favorites = favRaw ? (JSON.parse(favRaw) as Record<string, boolean>) : {};
    const playlists = plRaw ? (JSON.parse(plRaw) as Playlist[]) : [];

    const songCache = cacheRaw ? (JSON.parse(cacheRaw) as SongCache) : {};

  const downloads = downloadsRaw ? (JSON.parse(downloadsRaw) as DownloadIndex) : {};

    // recent history (non-critical)
    let recentSongIds: string[] = [];
    try {
      const recentRaw = await AsyncStorage.getItem(STORAGE_KEYS.recent);
      recentSongIds = recentRaw ? (JSON.parse(recentRaw) as string[]) : [];
    } catch {
      recentSongIds = [];
    }

    set({ favorites, playlists, songCache, downloads, recentSongIds, libraryHydrated: true });
  },

  isSongDownloaded: (songId) => {
    const id = String(songId || '').trim();
    if (!id) return false;
    return Boolean(get().downloads[id]);
  },

  clearLastDownloadError: () => {
    set({ lastDownloadError: null });
  },

  clearLastPlaybackError: () => {
    set({ lastPlaybackError: null });
  },

  downloadSong: async (song) => {
    const id = String(song?.id || '').trim();
    if (!id) return;

    set({ downloadingSongIds: { ...get().downloadingSongIds, [id]: true }, lastDownloadError: null });

    try {
      const remote = getSongAudioUrl(song);
      if (!remote) throw new Error('No audio URL available for this song');

      const dir = getDownloadDir();
      const dirInfo = await FileSystem.getInfoAsync(dir);
      if (!dirInfo.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });

      const localPath = getDownloadPathForSong(id);
      const result = await FileSystem.downloadAsync(remote, localPath);
      const uri = result?.uri;
      if (!uri) throw new Error('Download failed');

      const next = { ...get().downloads, [id]: uri };
      set({ downloads: next });
      try {
        await AsyncStorage.setItem(STORAGE_KEYS.downloads, JSON.stringify(next));
      } catch {
        // ignore
      }

      void get().upsertSongCache([song]);
    } catch (e: any) {
      set({ lastDownloadError: e?.message ?? 'Download failed' });
    } finally {
      const cur = get().downloadingSongIds;
      const { [id]: _, ...rest } = cur;
      set({ downloadingSongIds: rest });
    }
  },

  removeDownloadedSong: async (songId) => {
    const id = String(songId || '').trim();
    if (!id) return;
    const current = get().downloads;
    const uri = current[id];

    if (uri) {
      try {
        const info = await FileSystem.getInfoAsync(uri);
        if (info.exists) await FileSystem.deleteAsync(uri, { idempotent: true });
      } catch {
        // ignore
      }
    }

    const { [id]: _, ...rest } = current;
    set({ downloads: rest });
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.downloads, JSON.stringify(rest));
    } catch {
      // ignore
    }
  },

  pushRecent: async (songId) => {
    const id = String(songId || '').trim();
    if (!id) return;

    const current = get().recentSongIds;
    const next = [id, ...current.filter(x => x !== id)].slice(0, 20);
    set({ recentSongIds: next });
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.recent, JSON.stringify(next));
    } catch {
      // ignore
    }
  },

  removeRecent: async (songId) => {
    const id = String(songId || '').trim();
    if (!id) return;
    const next = get().recentSongIds.filter(x => x !== id);
    set({ recentSongIds: next });
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.recent, JSON.stringify(next));
    } catch {
      // ignore
    }
  },

  clearRecents: async () => {
    set({ recentSongIds: [] });
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.recent, JSON.stringify([]));
    } catch {
      // ignore
    }
  },

  upsertSongCache: async (songs) => {
    if (!songs?.length) return;
    const current = get().songCache;
    const next: SongCache = { ...current };
    for (const s of songs) {
      if (s?.id) next[s.id] = s;
    }
    set({ songCache: next });
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.songCache, JSON.stringify(next));
    } catch {
      // ignore
    }
  },

  getSongById: (songId) => {
    const { songCache, queue } = get();
    return songCache[songId] ?? queue.find(s => s.id === songId);
  },

  getCurrentSong: () => {
    const state = get();
    if (state.queue.length === 0 || state.queueOrder.length === 0) return null;
    const raw = state.queueOrder[state.currentIndex] ?? 0;
    return state.queue[raw] ?? null;
  },

  loadCurrent: async () => {
    const state = get();
   
    if (state.sound) return;
    const song = get().getCurrentSong();
    if (!song) return;

    // Offline guard: if we don't have a local file and there's no internet, don't even try streaming.
    const downloads = get().downloads;
    const hasLocal = Boolean(song?.id && downloads[song.id]);
    if (!hasLocal) {
      const online = await getIsOnline();
      if (!online) {
        set({ lastPlaybackError: "You're offline. Download this song to play it without internet." });
        return;
      }
    }

    const token = get().activeToken;
    const sound = await createSoundForSong(song, (st) => get().setPlaybackStatus({ __token: token, st }));
    set({ sound });
  },

  playIndex: async (orderIndex, autoPlay = true) => {
    const state = get();
    if (state.queue.length === 0 || state.queueOrder.length === 0) return;

    if (state.switching) return;
    set({ switching: true, activeToken: state.activeToken + 1 });

    const idx = Math.max(0, Math.min(orderIndex, state.queueOrder.length - 1));
    const wasPlaying = state.isPlaying;

    
    try {
      set({ lastPlaybackError: null });
      const prevSound = get().sound;
      if (prevSound) {
        try {
          const st = await prevSound.getStatusAsync();
          if (st.isLoaded) {
            await prevSound.stopAsync();
          }
        } catch {
          // ignore
        }
      }
      await state.unload();
      set({ currentIndex: idx, positionMs: 0 });
      await get().loadCurrent();
      if (autoPlay || wasPlaying) {
        await get().play();
      }
    } finally {
      set({ switching: false });
    }
  },

  playSongFromList: async (songs, songId) => {
    const state = get();
    if (state.switching) return;

  set({ switching: true, activeToken: state.activeToken + 1, lastPlaybackError: null });
    try {
     
      get().setQueue(songs, songId);
      
      const prevSound = get().sound;
      if (prevSound) {
        try {
          const st = await prevSound.getStatusAsync();
          if (st.isLoaded) {
            await prevSound.stopAsync();
          }
        } catch {
          // ignore
        }
      }
      await get().unload();
      
      get().openSongById(songId);
      await get().loadCurrent();
      await get().play();
    } finally {
      set({ switching: false });
    }
  },

  setQueue: (songs, startSongId) => {
    const shuffle = get().shuffle;
    const order = buildOrder(songs.length, shuffle);
    let currentIndex = 0;

    if (startSongId) {
      const rawIndex = songs.findIndex(s => s.id === startSongId);
      if (rawIndex >= 0) {
        const orderIndex = order.findIndex(i => i === rawIndex);
        currentIndex = Math.max(0, orderIndex);
      }
    }

    set({ queue: songs, queueOrder: order, currentIndex });

   
    void get().upsertSongCache(songs);
  },

  openSongById: (songId) => {
    const { queue, queueOrder } = get();
    const rawIndex = queue.findIndex(s => s.id === songId);
    if (rawIndex < 0) return;
    const orderIndex = queueOrder.findIndex(i => i === rawIndex);
    if (orderIndex < 0) return;
    set({ currentIndex: orderIndex, positionMs: 0 });
    void get().pushRecent(songId);
  },

  

  setUserSeekActive: (active) => {
    set({ userSeekActive: active });
  },

  setPlaybackStatus: (payload) => {
    const token = payload?.__token;
    const status = payload?.st ?? payload;
    if (typeof token === 'number' && token !== get().activeToken) {
      return;
    }
    if (!status?.isLoaded) {
      set({ isBuffering: false, isPlaying: false });
      return;
    }

    
    const now = Date.now();
    const last = get().lastStatusUpdateMs;
    if (now - last < 120) {
    
      set({
        isBuffering: Boolean(status.isBuffering),
        isPlaying: Boolean(status.isPlaying),
      });
      return;
    }

    const currentDuration = get().durationMs;
    const incomingDuration = status.durationMillis ?? currentDuration ?? 1;

   
    const nextDuration = Math.max(1, incomingDuration || currentDuration || 1);
    const incomingPosition = status.positionMillis ?? get().positionMs;
    let nextPosition = Math.max(0, Math.min(incomingPosition ?? 0, nextDuration));

    
    const prevPos = get().positionMs;
    const justFinished = Boolean(status.didJustFinish);
    if (!justFinished && !get().userSeekActive && nextPosition + 1500 < prevPos) {
      nextPosition = prevPos;
    }

   
    const repeat = get().repeat;
    if (justFinished) {
     
      const nowFinish = Date.now();
      const lastFinish = get().lastDidJustFinishAtMs;
      if (nowFinish - lastFinish < 1200) {
        
      } else {
        set({ lastDidJustFinishAtMs: nowFinish });

      if (repeat === 'one') {
        // restart same track
        void (async () => {
          try {
            await get().seekTo(0);
            await get().play();
          } catch {
            // ignore
          }
        })();
      } else {
      
        set({ activeToken: get().activeToken + 1 });
        void (async () => {
          try {
            await get().next();
          } catch {
            // ignore
          }
        })();
      }
      }
    }

    set({
      lastStatusUpdateMs: now,
      isBuffering: Boolean(status.isBuffering),
      isPlaying: Boolean(status.isPlaying),
      durationMs: nextDuration,
      positionMs: nextPosition,
    });
  },

  play: async () => {
    const sound = get().sound;
    if (!sound) return;
    try {
      await sound.playAsync();
    } catch (e: any) {
      set({ lastPlaybackError: mapPlaybackError(e) });
    }
  },

  pause: async () => {
    const sound = get().sound;
    if (!sound) return;
    await sound.pauseAsync();
  },

  togglePlay: async () => {
    const state = get();
    if (state.switching) return;
    const { queue, queueOrder, currentIndex } = state;

    if (queue.length === 0 || queueOrder.length === 0) return;

 
    if (!state.sound) {
      set({ switching: true, activeToken: state.activeToken + 1, lastPlaybackError: null });
      try {
        await get().loadCurrent();
        const sound = get().sound;
        if (sound) {
          try {
            await sound.playAsync();
          } catch (e: any) {
            set({ lastPlaybackError: mapPlaybackError(e) });
          }
        }
      } finally {
        set({ switching: false });
      }
      return;
    }

    try {
      const status = await state.sound.getStatusAsync();
      if (status.isLoaded && status.isPlaying) {
        await state.sound.pauseAsync();
      } else {
        await state.sound.playAsync();
      }
    } catch (e: any) {
      set({ lastPlaybackError: mapPlaybackError(e) });
    }
  },

  seekTo: async (ms) => {
    const sound = get().sound;
    if (!sound) return;
    await sound.setPositionAsync(ms);
  },

  next: async () => {
    const state = get();
    if (state.switching) return;
    if (state.queue.length === 0) return;

    
    set({ activeToken: state.activeToken + 1 });

    const isLast = state.currentIndex >= state.queueOrder.length - 1;
    let nextIndex = state.currentIndex + 1;

    if (isLast) {
      if (state.repeat === 'all') {
        nextIndex = 0;
      } else {
        // stop at end
        await state.pause();
        return;
      }
    }

    await get().playIndex(nextIndex, true);
  },

  prev: async () => {
    const state = get();
    if (state.switching) return;
    if (state.queue.length === 0) return;

   
    set({ activeToken: state.activeToken + 1 });

    
    if (state.positionMs > 3000) {
      await state.seekTo(0);
      return;
    }

    let prevIndex = state.currentIndex - 1;
    if (prevIndex < 0) {
      if (state.repeat === 'all') {
        prevIndex = state.queueOrder.length - 1;
      } else {
        prevIndex = 0;
      }
    }

    await get().playIndex(prevIndex, true);
  },

  toggleShuffle: () => {
    const state = get();
    const shuffle = !state.shuffle;
    const order = buildOrder(state.queue.length, shuffle);

   
    const curRaw = state.queueOrder[state.currentIndex] ?? 0;
    const newCurIdx = Math.max(0, order.findIndex(i => i === curRaw));

    set({ shuffle, queueOrder: order, currentIndex: newCurIdx });
  },

  cycleRepeat: () => {
    const state = get();
    const next: RepeatMode = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
    set({ repeat: next });
  },

  toggleFavorite: async (songId) => {
  
    const meta = get().queue.find(s => s.id === songId) ?? get().songCache[songId];
    if (meta) {
      void get().upsertSongCache([meta]);
    }

    const favorites = { ...get().favorites };
    favorites[songId] = !favorites[songId];
    if (!favorites[songId]) delete favorites[songId];
    set({ favorites });
    await AsyncStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites));
  },

  createPlaylist: async (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;

    const playlists = [...get().playlists];
    const id = `pl_${Date.now()}`;
    playlists.unshift({ id, name: trimmed, songIds: [] });
    set({ playlists });
    await AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists));
  },

  renamePlaylist: async (playlistId, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;

    const playlists = get().playlists.map(p => (p.id === playlistId ? { ...p, name: trimmed } : p));
    set({ playlists });
    await AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists));
  },

  deletePlaylist: async (playlistId) => {
    const playlists = get().playlists.filter(p => p.id !== playlistId);
    set({ playlists });
    await AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists));
  },

  toggleSongInPlaylist: async (playlistId, songId) => {
    const playlists = get().playlists.map(p => {
      if (p.id !== playlistId) return p;
      const exists = p.songIds.includes(songId);
      const songIds = exists ? p.songIds.filter(id => id !== songId) : [songId, ...p.songIds];
      return { ...p, songIds };
    });

    set({ playlists });
    await AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists));
  },
}));
