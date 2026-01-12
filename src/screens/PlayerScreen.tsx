import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import {
  getSongArtist,
  getSongArtwork,
  getSongTitle,
  SaavnSong,
  usePlayerStore,
} from '../store/playerStore';

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function PlayerScreen({ route, navigation }: any) {
  const { songId } = route.params;
  const [song, setSong] = useState<SaavnSong | null>(null);
  const [loadingSong, setLoadingSong] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSeeking, setIsSeeking] = useState(false);
  const seekingValueRef = useRef<number>(0);

  const hydrate = usePlayerStore(s => s.hydrate);
  const queue = usePlayerStore(s => s.queue);
  const queueOrder = usePlayerStore(s => s.queueOrder);
  const currentIndex = usePlayerStore(s => s.currentIndex);
  const isPlaying = usePlayerStore(s => s.isPlaying);
  const isBuffering = usePlayerStore(s => s.isBuffering);
  const positionMs = usePlayerStore(s => s.positionMs);
  const durationMs = usePlayerStore(s => s.durationMs);
  const togglePlay = usePlayerStore(s => s.togglePlay);
  const next = usePlayerStore(s => s.next);
  const prev = usePlayerStore(s => s.prev);
  const seekTo = usePlayerStore(s => s.seekTo);
  const setUserSeekActive = usePlayerStore(s => s.setUserSeekActive);
  const setQueue = usePlayerStore(s => s.setQueue);
  const openSongById = usePlayerStore(s => s.openSongById);
  const unload = usePlayerStore(s => s.unload);
  const getCurrentSong = usePlayerStore(s => s.getCurrentSong);
  const playSongFromList = usePlayerStore(s => s.playSongFromList);
  const shuffle = usePlayerStore(s => s.shuffle);
  const repeat = usePlayerStore(s => s.repeat);
  const toggleShuffle = usePlayerStore(s => s.toggleShuffle);
  const cycleRepeat = usePlayerStore(s => s.cycleRepeat);
  const favorites = usePlayerStore(s => s.favorites);
  const toggleFavorite = usePlayerStore(s => s.toggleFavorite);
  const downloads = usePlayerStore(s => s.downloads);
  const downloadSong = usePlayerStore(s => s.downloadSong);
  const removeDownloadedSong = usePlayerStore(s => s.removeDownloadedSong);
  const lastPlaybackError = usePlayerStore(s => s.lastPlaybackError);
  const clearLastPlaybackError = usePlayerStore(s => s.clearLastPlaybackError);
  const playlists = usePlayerStore(s => s.playlists);
  const createPlaylist = usePlayerStore(s => s.createPlaylist);
  const toggleSongInPlaylist = usePlayerStore(s => s.toggleSongInPlaylist);

  const [showPlaylists, setShowPlaylists] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  const [albumMore, setAlbumMore] = useState<SaavnSong[]>([]);
  const [artistMore, setArtistMore] = useState<SaavnSong[]>([]);
  const [loadingSimilar, setLoadingSimilar] = useState(false);
  const [similarError, setSimilarError] = useState<string | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    let cancelled = false;
    async function loadSong() {
      try {
        setLoadingSong(true);
        setError(null);

       
        const normalized = songId === 'current' ? undefined : (songId as string);
        if (!normalized) {
          const cur = getCurrentSong();
          if (!cancelled) setSong(cur);
          return;
        }

        
        if (normalized && queue.length > 0) {
          const idx = queue.findIndex(s => s.id === normalized);
          if (idx >= 0) {
            await playSongFromList(queue, normalized);
            if (!cancelled) setSong(queue[idx]);
            return;
          }
        }

        
        const id = normalized ?? queue?.[queueOrder[currentIndex] ?? 0]?.id;
        if (!id) throw new Error('No song selected');

        const res = await fetch(`https://saavn.sumit.co/api/songs/${id}`);
        const json = await res.json();
        const s = (json?.data?.[0] ?? null) as SaavnSong | null;
        if (!s) throw new Error('Song not found');
        if (!cancelled) {
          setSong(s);
          
          setQueue([s], s.id);
          void usePlayerStore.getState().upsertSongCache([s]);
          await playSongFromList([s], s.id);
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? 'Failed to load song');
      } finally {
        if (!cancelled) setLoadingSong(false);
      }
    }

    loadSong();
    return () => {
      cancelled = true;
    };
  }, [currentIndex, getCurrentSong, playSongFromList, queue, queueOrder, setQueue, songId]);

  
  useEffect(() => {
    setSong(getCurrentSong());
  }, [currentIndex, getCurrentSong, queue, queueOrder]);

  const artworkUrl = useMemo(() => getSongArtwork(song), [song]);
  const title = useMemo(() => getSongTitle(song), [song]);
  const artist = useMemo(() => getSongArtist(song), [song]);
  const isDownloaded = useMemo(() => Boolean(song?.id && downloads[song.id]), [downloads, song?.id]);

  
  useEffect(() => {
    let cancelled = false;
    async function loadSimilar() {
      const current = song;
      const currentId = current?.id;
      if (!currentId) return;

      try {
        setLoadingSimilar(true);
        setSimilarError(null);

        const albumId = (current as any)?.album?.id ? String((current as any).album.id) : undefined;
        const artistId = (current as any)?.artists?.primary?.[0]?.id ? String((current as any).artists.primary[0].id) : undefined;

  let albumSongs: SaavnSong[] = [];
  let artistSongs: SaavnSong[] = [];

        if (albumId) {
          const res = await fetch(`https://saavn.sumit.co/api/albums?id=${encodeURIComponent(albumId)}`);
          if (res.ok) {
            const json = await res.json();
            const data = json?.data;
            const raw = (Array.isArray(data?.songs) ? data.songs : []) as any[];
            const mapped: SaavnSong[] = raw.map(s => ({
              ...(s as any),
              id: String(s?.id),
              primaryArtists:
                s?.primaryArtists ??
                (Array.isArray(s?.artists?.primary)
                  ? s.artists.primary.map((p: any) => p?.name).filter(Boolean).join(', ')
                  : undefined),
            })) as any;
            albumSongs = mapped;
          }
        }

        if (artistId) {
          const res = await fetch(`https://saavn.sumit.co/api/artists?id=${encodeURIComponent(artistId)}`);
          if (res.ok) {
            const json = await res.json();
            const data = json?.data;
            const raw = (Array.isArray(data?.topSongs) ? data.topSongs : []) as any[];
            const mapped: SaavnSong[] = raw.map(s => ({
              ...(s as any),
              id: String(s?.id),
              primaryArtists:
                s?.primaryArtists ??
                (Array.isArray(s?.artists?.primary)
                  ? s.artists.primary.map((p: any) => p?.name).filter(Boolean).join(', ')
                  : undefined),
            })) as any;
            artistSongs = mapped;
          }
        }

        const clean = (list: SaavnSong[]) => {
          const out: SaavnSong[] = [];
          const seen = new Set<string>();
          for (const s of list) {
            if (!s?.id) continue;
            if (s.id === currentId) continue;
            if (seen.has(s.id)) continue;
            seen.add(s.id);
            out.push(s);
          }
          return out;
        };

        const albumOut = clean(albumSongs).slice(0, 20);
        const artistOut = clean(artistSongs).slice(0, 20);

        if (!cancelled) {
          setAlbumMore(albumOut);
          setArtistMore(artistOut);
        }
      } catch (e: any) {
        if (!cancelled) {
          setAlbumMore([]);
          setArtistMore([]);
          setSimilarError(e?.message ?? 'Failed to load similar songs');
        }
      } finally {
        if (!cancelled) setLoadingSimilar(false);
      }
    }

    void loadSimilar();
    return () => {
      cancelled = true;
    };
  }, [song?.id]);

  const renderRail = useCallback(
    (label: string, data: SaavnSong[]) => {
      if (data.length === 0) return null;
      return (
        <View style={styles.similarSection}>
          <View style={styles.similarHeader}>
            <Text style={styles.similarTitle}>{label}</Text>
          </View>
          <FlatList
            data={data}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item, index) => `${item.id}:${index}`}
            contentContainerStyle={styles.similarList}
            renderItem={({ item }) => {
              const img = getSongArtwork(item);
              const t = getSongTitle(item);
              const a = getSongArtist(item);
              return (
                <Pressable
                  onPress={() => navigation.replace('Player', { songId: item.id })}
                  style={({ pressed }) => [styles.similarCard, pressed && { opacity: 0.9 }]}>
                  <View style={styles.similarArtWrap}>
                    {img ? (
                      <Image source={{ uri: img }} style={styles.similarArt} />
                    ) : (
                      <View style={[styles.similarArt, styles.artPlaceholder]} />
                    )}
                    <View pointerEvents="none" style={styles.similarPlayOverlay}>
                      <Ionicons name="play" size={14} color="#FFFFFF" />
                    </View>
                  </View>
                  <Text numberOfLines={1} style={styles.similarSongTitle}>
                    {t}
                  </Text>
                  <Text numberOfLines={1} style={styles.similarSongSub}>
                    {a}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
      );
    },
    [navigation]
  );

  const onSeekStart = useCallback(() => {
    setUserSeekActive(true);
    setIsSeeking(true);
  }, [setUserSeekActive]);

  const onSeekValueChange = useCallback((value: number) => {
    seekingValueRef.current = value;
    
  }, []);

  const onSeekComplete = useCallback(async (value: number) => {
    try {
      seekingValueRef.current = value;
      await seekTo(value);
    } catch (e: any) {
      setError(e?.message ?? 'Seek failed');
    } finally {
      setUserSeekActive(false);
      setIsSeeking(false);
    }
  }, [seekTo, setUserSeekActive]);

  const canPlay = !loadingSong;
  const isFavorite = Boolean(song?.id && favorites[song.id]);

  if (loadingSong) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator />
          <Text style={styles.muted}>Loading song…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!song) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <Text style={styles.muted}>Song not found.</Text>
          {lastPlaybackError ? (
            <View style={styles.playbackErrorRow}>
              <Text style={styles.errorText}>{lastPlaybackError}</Text>
              <Pressable onPress={() => clearLastPlaybackError()} hitSlop={10} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}>
                <Ionicons name="close" size={16} color="#FCA5A5" />
              </Pressable>
            </View>
          ) : null}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>
      </SafeAreaView>
    );
  }

  const displayPosition = isSeeking ? seekingValueRef.current : positionMs;
  const displayDuration = Math.max(1, durationMs);
  const displayRemaining = Math.max(0, displayDuration - displayPosition);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.bg}>
        <View style={styles.bgTopGlow} />
        <View style={styles.bgBottomGlow} />
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.containerContent}>
        <View style={styles.card}>
          <View style={styles.artWrap}>
            {artworkUrl ? (
              <Image source={{ uri: artworkUrl }} style={styles.art} />
            ) : (
              <View style={[styles.art, styles.artPlaceholder]} />
            )}
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {artist}
          </Text>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.sliderRow}>
            <Text style={styles.time}>{formatTime(displayPosition)}</Text>
            <Text style={styles.time}>{formatTime(displayRemaining)}</Text>
          </View>

          <Slider
            minimumValue={0}
            maximumValue={displayDuration}
            value={Math.min(displayPosition, displayDuration)}
            onSlidingStart={onSeekStart}
            onValueChange={onSeekValueChange}
            onSlidingComplete={onSeekComplete}
            minimumTrackTintColor="#60A5FA"
            maximumTrackTintColor="#1F2937"
            thumbTintColor="#FFFFFF"
          />

          <View style={styles.controls}>
            <View style={styles.rowControls}>
              <Pressable onPress={prev} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.85 }]}>
                <Ionicons name="play-skip-back" size={22} color="#FFFFFF" />
              </Pressable>

              <Pressable
                disabled={!canPlay}
                onPress={togglePlay}
                style={({ pressed }) => [styles.playButton, pressed && { opacity: 0.85 }, !canPlay && styles.playDisabled]}>
                {isBuffering ? (
                  <Text style={styles.playText}>Buffering…</Text>
                ) : (
                  <Ionicons name={isPlaying ? 'pause' : 'play'} size={24} color="#FFFFFF" />
                )}
              </Pressable>

              <Pressable onPress={next} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.85 }]}>
                <Ionicons name="play-skip-forward" size={22} color="#FFFFFF" />
              </Pressable>
            </View>

            <View style={styles.rowControls2}>
              <Pressable
                onPress={toggleShuffle}
                style={({ pressed }) => [styles.smallIconBtn, pressed && { opacity: 0.85 }, shuffle && styles.smallIconBtnOn]}
              >
                <Ionicons name="shuffle" size={18} color={shuffle ? '#0B0F1A' : '#E5E7EB'} />
              </Pressable>

              <Pressable
                onPress={cycleRepeat}
                style={({ pressed }) => [styles.smallIconBtn, pressed && { opacity: 0.85 }, repeat !== 'off' && styles.smallIconBtnOn]}
              >
                <Ionicons
                  name={repeat === 'one' ? 'repeat' : 'repeat'}
                  size={18}
                  color={repeat !== 'off' ? '#0B0F1A' : '#E5E7EB'}
                />
                {repeat === 'one' ? (
                  <View style={styles.repeatBadge}>
                    <Text style={styles.repeatBadgeText}>1</Text>
                  </View>
                ) : null}
              </Pressable>

              {song?.id ? (
                <Pressable
                  onPress={() => toggleFavorite(song.id)}
                  style={({ pressed }) => [styles.smallIconBtn, pressed && { opacity: 0.85 }, isFavorite && styles.smallIconBtnHeartOn]}
                >
                  <Ionicons name={isFavorite ? 'heart' : 'heart-outline'} size={18} color={isFavorite ? '#FFFFFF' : '#E5E7EB'} />
                </Pressable>
              ) : null}

              {song?.id ? (
                <Pressable
                  onPress={() => {
                    if (!song?.id) return;
                    if (isDownloaded) {
                      void removeDownloadedSong(song.id);
                    } else {
                      void downloadSong(song);
                    }
                  }}
                  style={({ pressed }) => [styles.smallIconBtn, pressed && { opacity: 0.85 }, isDownloaded && styles.smallIconBtnOn]}
                >
                  <Ionicons
                    name={isDownloaded ? 'checkmark-circle' : 'download-outline'}
                    size={18}
                    color={isDownloaded ? '#0B0F1A' : '#E5E7EB'}
                  />
                </Pressable>
              ) : null}
            </View>

            <Pressable onPress={() => setShowPlaylists(true)} style={({ pressed }) => [styles.playlistBtn, pressed && { opacity: 0.85 }]}>
              <Text style={styles.playlistBtnText}>Add to Playlist</Text>
            </Pressable>

            <View style={styles.similarSection}>
              <View style={styles.similarHeader}>
                <Text style={styles.similarTitle}>For you</Text>
                {loadingSimilar ? <ActivityIndicator size="small" /> : null}
              </View>
              {similarError ? <Text style={styles.muted}>{similarError}</Text> : null}
            </View>

            {renderRail('More from this album', albumMore)}
            {renderRail('More from this artist', artistMore)}

            <Modal
              visible={showPlaylists}
              transparent
              animationType="fade"
              onRequestClose={() => setShowPlaylists(false)}>
              <Pressable style={styles.modalBackdrop} onPress={() => setShowPlaylists(false)}>
                <Pressable style={styles.modalCard} onPress={() => {}}>
                  <Text style={styles.playlistsTitle}>Playlists</Text>

                  <View style={styles.createRow}>
                    <TextInput
                      value={newPlaylistName}
                      onChangeText={setNewPlaylistName}
                      placeholder="New playlist name"
                      placeholderTextColor="#98A2B3"
                      style={styles.createInput}
                    />
                    <Pressable
                      onPress={async () => {
                        const name = newPlaylistName.trim();
                        if (!name) return;
                        await createPlaylist(name);
                        setNewPlaylistName('');
                      }}
                      style={({ pressed }) => [styles.smallBtn, pressed && { opacity: 0.85 }]}>
                      <Text style={styles.smallBtnText}>Create</Text>
                    </Pressable>
                  </View>

                  {playlists.length === 0 ? (
                    <Text style={styles.muted}>No playlists yet.</Text>
                  ) : (
                    <View style={{ gap: 10 }}>
                      {playlists.map(p => {
                        const inList = song?.id ? p.songIds.includes(song.id) : false;
                        return (
                          <Pressable
                            key={p.id}
                            onPress={async () => {
                              if (!song?.id) return;
                              await toggleSongInPlaylist(p.id, song.id);
                            }}
                            style={({ pressed }) => [styles.playlistItem, pressed && { opacity: 0.85 }]}>
                            <Text style={styles.playlistItemText}>{p.name}</Text>
                            <Text style={styles.playlistItemSub}>{inList ? 'Remove' : 'Add'}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}

                  <Pressable onPress={() => setShowPlaylists(false)} style={({ pressed }) => [styles.modalClose, pressed && { opacity: 0.85 }]}>
                    <Text style={styles.modalCloseText}>Done</Text>
                  </Pressable>
                </Pressable>
              </Pressable>
            </Modal>
          </View>
        </View>

        <Text style={styles.hint}>Tip: search on Home and scroll to load more.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#0B0F1A',
  },
  bg: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0B0F1A',
  },
  bgTopGlow: {
    position: 'absolute',
    top: -120,
    left: -80,
    right: -80,
    height: 240,
    backgroundColor: '#1D4ED8',
    opacity: 0.18,
    borderRadius: 240,
    transform: [{ scaleX: 1.2 }],
  },
  bgBottomGlow: {
    position: 'absolute',
    bottom: -160,
    left: -100,
    right: -100,
    height: 320,
    backgroundColor: '#F97316',
    opacity: 0.12,
    borderRadius: 320,
    transform: [{ scaleX: 1.1 }],
  },
  container: {
    flex: 1,
    padding: 16,
  },
  containerContent: {
    paddingBottom: 120,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  muted: {
    color: '#B8C0CC',
  },
  card: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 20,
    padding: 16,
  },
  artWrap: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#111827',
  },
  art: {
    width: '100%',
    height: '100%',
  },
  artPlaceholder: {
    backgroundColor: '#1F2937',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 12,
  },
  artist: {
    color: '#B8C0CC',
    marginTop: 4,
  },
  errorText: {
    color: '#FCA5A5',
    marginTop: 10,
  },
  sliderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  time: {
    color: '#94A3B8',
    fontVariant: ['tabular-nums'],
  },
  controls: {
    marginTop: 14,
    alignItems: 'center',
    gap: 10,
  },
  playbackErrorRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  rowControls: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowControls2: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  playButton: {
    minWidth: 160,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
  },
  iconBtn: {
    width: 52,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  smallBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  smallBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  smallIconBtn: {
    height: 44,
    width: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  smallIconBtnOn: {
    backgroundColor: '#F97316',
    borderColor: '#FB923C',
  },
  smallIconBtnHeartOn: {
    backgroundColor: '#FB7185',
    borderColor: '#FB7185',
  },
  repeatBadge: {
    position: 'absolute',
    right: 10,
    top: 8,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#0B0F1A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#111827',
  },
  repeatBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    marginTop: -1,
  },
  pill: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  pillOn: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  pillText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  playlistBtn: {
    width: '100%',
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  playlistBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  playlistsBox: {
    width: '100%',
    marginTop: 8,
    backgroundColor: '#0B1224',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  playlistsTitle: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  playlistsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fakeInput: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 14,
    padding: 10,
  },
  fakeInputLabel: {
    color: '#B8C0CC',
  },
  fakeInputHint: {
    color: '#64748B',
    marginTop: 4,
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 16,
    justifyContent: 'center',
  },
  modalCard: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 18,
    padding: 14,
    gap: 12,
  },
  createRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  createInput: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    color: '#FFFFFF',
  },
  modalClose: {
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
  },
  modalCloseText: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  playlistItem: {
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1F2937',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  playlistItemText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  playlistItemSub: {
    color: '#93C5FD',
    fontWeight: '800',
  },
  playDisabled: {
    opacity: 0.6,
  },
  playText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  hint: {
    textAlign: 'center',
    marginTop: 14,
    color: '#64748B',
  },

  similarSection: {
    marginTop: 14,
  },
  similarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  similarTitle: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  similarList: {
    paddingVertical: 4,
    gap: 12,
  },
  similarCard: {
    width: 132,
    height: 188,
    backgroundColor: '#0B1224',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 16,
    padding: 9,
  },
  similarArtWrap: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#111827',
    marginBottom: 8,
  },
  similarPlayOverlay: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    height: 26,
    width: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  similarArt: {
    width: '100%',
    height: '100%',
  },
  similarSongTitle: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },
  similarSongSub: {
    color: '#B8C0CC',
    marginTop: 1,
    fontSize: 12,
  },
});
