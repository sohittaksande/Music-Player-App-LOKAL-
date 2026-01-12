import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  InteractionManager,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePlayerStore } from '../store/playerStore';

type SaavnSong = {
  id: string;
  name?: string;
  primaryArtists?: string;
  image?: Array<{ link?: string } | { url?: string }>;
};

type SaavnArtist = {
  id: string;
  name?: string;
  role?: string;
  image?: Array<{ link?: string } | { url?: string }>;
  url?: string;
};

type SaavnAlbum = {
  id: string;
  name?: string;
  year?: number;
  language?: string;
  image?: Array<{ link?: string } | { url?: string }>;
  artists?: any;
  url?: string;
};

type Rail = {
  id: string;
  title: string;
  query: string;
};

type ArtistRail = {
  id: string;
  name: string;
  query: string;
};

function pickImageUrl(song: SaavnSong | null | undefined): string | undefined {
  const img = song?.image;
  if (!img || img.length === 0) return undefined;
  const last = img[img.length - 1] as any;
  return last?.link ?? last?.url;
}

function decodeHtml(input: string): string {
  // API sometimes returns HTML entities; keep it lightweight.
  return input
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#039;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');
}

function normalizeQuery(q: string): string {
  return q
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export default function HomeScreen({ navigation }: any) {
  const [query, setQuery] = useState('arijit');
  const [input, setInput] = useState('arijit');
  const [page, setPage] = useState(1);
  const [songs, setSongs] = useState<SaavnSong[]>([]);
  const [artists, setArtists] = useState<SaavnArtist[]>([]);
  const [albums, setAlbums] = useState<SaavnAlbum[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const [mode, setMode] = useState<'discover' | 'search'>('discover');
  const [searchTab, setSearchTab] = useState<'songs' | 'artists' | 'albums'>('songs');

  const searchTokenRef = React.useRef(0);
  const searchAbortRef = React.useRef<AbortController | null>(null);

  const [resultsAnchorY, setResultsAnchorY] = useState(0);
  const listRef = React.useRef<FlatList<SaavnSong> | null>(null);

  const categoryRails: Rail[] = useMemo(
    () => [
      { id: 'trending', title: 'Trending', query: 'trending hindi' },
      { id: 'romantic', title: 'Romantic', query: 'romantic songs' },
      { id: 'party', title: 'Party', query: 'party hits' },
      { id: 'workout', title: 'Workout', query: 'workout music' },
      { id: 'chill', title: 'Chill', query: 'lofi chill' },
    ],
    []
  );

  const artistRails: ArtistRail[] = useMemo(
    () => [
      { id: 'arijit', name: 'Arijit Singh', query: 'arijit singh' },
      { id: 'atif', name: 'Atif Aslam', query: 'atif aslam' },
      { id: 'shreya', name: 'Shreya Ghoshal', query: 'shreya ghoshal' },
      // Keep a few very reliable queries that almost always return playable songs.
      { id: 'kk', name: 'KK', query: 'kk songs' },
      { id: 'rahat', name: 'Rahat Fateh Ali Khan', query: 'rahat fateh ali khan' },
    ],
    []
  );

  const [railLoading, setRailLoading] = useState<Record<string, boolean>>({});
  const [railError, setRailError] = useState<Record<string, string | null>>({});
  const [railSongs, setRailSongs] = useState<Record<string, SaavnSong[]>>({});

  const fetchSongs = useCallback(
    async ({
      q,
      nextPage,
      append,
      token,
    }: {
      q: string;
      nextPage: number;
      append: boolean;
      token: number;
    }) => {
      
      if (!append && nextPage === 1) {
        try {
          searchAbortRef.current?.abort();
        } catch {
          // ignore
        }
        searchAbortRef.current = new AbortController();
      }

      const controller = searchAbortRef.current ?? new AbortController();
     
      if (!searchAbortRef.current) searchAbortRef.current = controller;

      try {
        append ? setLoadingMore(true) : setLoading(true);
        setError(null);

        const url = `https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(q)}&page=${nextPage}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          throw new Error(`Request failed (${res.status})`);
        }
        const json = await res.json();

        const resultsRaw = json?.data?.results;
        const results = (Array.isArray(resultsRaw) ? resultsRaw : []) as SaavnSong[];

        
        if (token !== searchTokenRef.current) return;

        setSongs(prev => (append ? [...prev, ...results] : results));
        setHasMore(results.length > 0);
      } catch (e: any) {
      
        if (e?.name === 'AbortError') {
          // Still fall through to finally to clear loading flags.
          return;
        }
        setError(e?.message ?? 'Failed to load songs');
      } finally {
        append ? setLoadingMore(false) : setLoading(false);
      }
    },
    []
  );

  const fetchArtists = useCallback(
    async ({ q, token }: { q: string; token: number }) => {
     
      try {
        setLoading(true);
        setError(null);

        const url = `https://saavn.sumit.co/api/search/artists?query=${encodeURIComponent(q)}&page=1`;
        const res = await fetch(url, { signal: searchAbortRef.current?.signal });
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const json = await res.json();
        const resultsRaw = json?.data?.results;
        const results = (Array.isArray(resultsRaw) ? resultsRaw : []) as SaavnArtist[];

        if (token !== searchTokenRef.current) return;
        setArtists(results);
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
        setError(e?.message ?? 'Failed to load artists');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const fetchAlbums = useCallback(
    async ({ q, token }: { q: string; token: number }) => {
      try {
        setLoading(true);
        setError(null);

        const url = `https://saavn.sumit.co/api/search/albums?query=${encodeURIComponent(q)}&page=1`;
        const res = await fetch(url, { signal: searchAbortRef.current?.signal });
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const json = await res.json();
        const resultsRaw = json?.data?.results;
        const results = (Array.isArray(resultsRaw) ? resultsRaw : []) as SaavnAlbum[];

        if (token !== searchTokenRef.current) return;
        setAlbums(results);
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
        setError(e?.message ?? 'Failed to load albums');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const fetchRailSongs = useCallback(async (railId: string, q: string) => {
    try {
      setRailLoading(prev => ({ ...prev, [railId]: true }));
      setRailError(prev => ({ ...prev, [railId]: null }));

      const url = `https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(q)}&page=1`;
      const res = await fetch(url);
      const json = await res.json();
      const results = (json?.data?.results ?? []) as SaavnSong[];
      setRailSongs(prev => ({ ...prev, [railId]: results }));
    } catch (e: any) {
      setRailError(prev => ({ ...prev, [railId]: e?.message ?? 'Failed to load' }));
      setRailSongs(prev => ({ ...prev, [railId]: [] }));
    } finally {
      setRailLoading(prev => ({ ...prev, [railId]: false }));
    }
  }, []);

  useEffect(() => {
    
    if (!query) return;
    const t = Date.now();
    searchTokenRef.current = t;
    setPage(1);
    void fetchSongs({ q: query, nextPage: 1, append: false, token: t });
   
  }, []);

  const runSearch = useCallback(
    (q: string) => {
      const trimmed = normalizeQuery(q);
      if (!trimmed) return;

     
      setMode('search');

      
      const nextToken = Date.now();
      searchTokenRef.current = nextToken;

      
      setPage(1);
      setHasMore(true);
      setSongs([]);
  setArtists([]);
  setAlbums([]);

  
    setQuery(trimmed);

    
      void fetchSongs({ q: trimmed, nextPage: 1, append: false, token: nextToken });
 
      InteractionManager.runAfterInteractions(() => {
        if (resultsAnchorY > 0) {
          listRef.current?.scrollToOffset({ offset: Math.max(0, resultsAnchorY - 12), animated: true });
        }
      });
    },
    [fetchSongs, resultsAnchorY]
  );

  
  useEffect(() => {
    if (mode !== 'search') return;
    if (!query) return;
    const token = searchTokenRef.current;

    if (searchTab === 'artists' && artists.length === 0 && !loading) {
      void fetchArtists({ q: query, token });
    }
    if (searchTab === 'albums' && albums.length === 0 && !loading) {
      void fetchAlbums({ q: query, token });
    }
  }, [albums.length, artists.length, fetchAlbums, fetchArtists, loading, mode, query, searchTab]);

  const runCategorySearch = useCallback(
    (railTitle: string, railQuery: string) => {
     
      const base = normalizeQuery(railQuery || railTitle);
      const variants = Array.from(
        new Set([
          base,
          normalizeQuery(railTitle),
          normalizeQuery(`${railTitle} songs`),
          normalizeQuery(`${base} songs`),
        ].filter(Boolean))
      );

      
      runSearch(variants[0]);

      
      if (variants.length > 1) {
        setTimeout(() => {
         
          if (songs.length === 0) {
            runSearch(variants[1]);
          }
        }, 800);
      }

      if (variants.length > 2) {
        setTimeout(() => {
          if (songs.length === 0) {
            runSearch(variants[2]);
          }
        }, 1600);
      }
    },
    [runSearch, songs.length]
  );

  const onSubmitSearch = useCallback(() => {
    
    runSearch(input);
  }, [input, runSearch]);

  const onClearSearch = useCallback(() => {
    setInput('');
    setQuery('');
    setSongs([]);
    setArtists([]);
    setAlbums([]);
    setPage(1);
    setHasMore(true);
    setError(null);
  }, []);

  
  useEffect(() => {
    setInput(query);
  }, [query]);

  const hydrate = usePlayerStore(s => s.hydrate);
  const setQueue = usePlayerStore(s => s.setQueue);
  const playSongFromList = usePlayerStore(s => s.playSongFromList);
  const recentSongIds = usePlayerStore(s => s.recentSongIds);
  const getSongById = usePlayerStore(s => s.getSongById);
  const removeRecent = usePlayerStore(s => s.removeRecent);
  const clearRecents = usePlayerStore(s => s.clearRecents);
  const downloads = usePlayerStore(s => s.downloads);
  const downloadSong = usePlayerStore(s => s.downloadSong);
  const removeDownloadedSong = usePlayerStore(s => s.removeDownloadedSong);
  const downloadingSongIds = usePlayerStore(s => s.downloadingSongIds);
  const lastDownloadError = usePlayerStore(s => s.lastDownloadError);
  const clearLastDownloadError = usePlayerStore(s => s.clearLastDownloadError);
  const lastPlaybackError = usePlayerStore(s => s.lastPlaybackError);
  const clearLastPlaybackError = usePlayerStore(s => s.clearLastPlaybackError);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
   
    const all = [...categoryRails.map(r => ({ id: r.id, q: r.query })), ...artistRails.map(a => ({ id: a.id, q: a.query }))];
    all.forEach(({ id, q }) => {
      void fetchRailSongs(id, q);
    });
  }, [artistRails, categoryRails, fetchRailSongs]);

  const onEndReached = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    const next = page + 1;
    setPage(next);
    fetchSongs({ q: query, nextPage: next, append: true, token: searchTokenRef.current });
  }, [fetchSongs, hasMore, loading, loadingMore, page, query]);

  const header = useMemo(() => {
    return (
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Discover</Text>
            <Text style={styles.subtitle}>Search and play your favorites</Text>
          </View>

          <Pressable
            onPress={() => navigation.navigate('Library')}
            style={({ pressed }) => [styles.libraryBtn, pressed && { opacity: 0.85 }]}>
            <Text style={styles.libraryBtnText}>Library</Text>
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Search songs, artists…"
            placeholderTextColor="#98A2B3"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={onSubmitSearch}
            style={styles.searchInput}
          />
          {input.length > 0 ? (
            <Pressable
              onPress={onClearSearch}
              style={({ pressed }) => [styles.clearBtn, pressed && { opacity: 0.85 }]}>
              <Text style={styles.clearBtnText}>×</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={onSubmitSearch} style={styles.searchButton}>
            <Text style={styles.searchButtonText}>Search</Text>
          </Pressable>
        </View>

        <View style={styles.modeRow}>
          {([
            { id: 'discover', label: 'Discover' },
            { id: 'search', label: 'Search' },
          ] as const).map(t => {
            const active = mode === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => {
                  setMode(t.id);
                  if (t.id === 'search') {
                   
                    setSearchTab('songs');
                  } else {
                   
                    setSearchTab('songs');
                  }
                }}
                style={({ pressed }) => [styles.modePill, active && styles.modePillActive, pressed && { opacity: 0.9 }]}
              >
                <Text style={[styles.modePillText, active && styles.modePillTextActive]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {mode === 'search' ? (
          <View style={styles.searchTabsRow}>
            {([
              { id: 'songs', label: 'Songs' },
              { id: 'artists', label: 'Artists' },
              { id: 'albums', label: 'Albums' },
            ] as const).map(t => {
              const active = searchTab === t.id;
              const disabled = false;
              return (
                <Pressable
                  key={t.id}
                  disabled={disabled}
                  onPress={() => setSearchTab(t.id)}
                  style={({ pressed }) => [
                    styles.searchTab,
                    active && styles.searchTabActive,
                    disabled && styles.searchTabDisabled,
                    pressed && !disabled && { opacity: 0.9 },
                  ]}
                >
                  <Text
                    style={[
                      styles.searchTabText,
                      active && styles.searchTabTextActive,
                      disabled && styles.searchTabTextDisabled,
                    ]}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

      </View>
    );
  }, [error, input, loading, loadingMore, mode, navigation, onClearSearch, onSubmitSearch, page, query, runCategorySearch, runSearch, searchTab]);

  const searchResultsSection = useMemo(() => {
    if (mode !== 'search') return null;

    const isQueryEmpty = normalizeQuery(input).length === 0;

    const openRecent = (s: SaavnSong) => {
      (async () => {
        try {
          await playSongFromList([s] as any, s.id);
        } catch {
          // ignore
        }
        navigation.navigate('Player', { songId: s.id });
      })();
    };

    const resultsCount =
      searchTab === 'songs' ? songs.length : searchTab === 'artists' ? artists.length : albums.length;

    return (
      <View
        onLayout={(e) => {
          setResultsAnchorY(e.nativeEvent.layout.y);
        }}
        style={styles.searchSection}>
        <View style={styles.searchSectionHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.searchSectionTitle}>Search results</Text>
            {searchTab === 'songs' && songs.length > 0 ? (
              <Text style={styles.searchSectionHint}>Scroll below for all songs</Text>
            ) : resultsCount > 0 ? (
              <Text style={styles.searchSectionHint}>Results: {resultsCount}</Text>
            ) : null}
          </View>
          {loading ? <ActivityIndicator /> : null}
        </View>

        {lastPlaybackError ? (
          <View style={styles.downloadError}>
            <Text style={styles.downloadErrorText}>{lastPlaybackError}</Text>
            <Pressable onPress={() => clearLastPlaybackError()} hitSlop={10} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}>
              <Ionicons name="close" size={16} color="#FCA5A5" />
            </Pressable>
          </View>
        ) : null}

        {lastDownloadError ? (
          <View style={styles.downloadError}>
            <Text style={styles.downloadErrorText}>{lastDownloadError}</Text>
            <Pressable onPress={() => clearLastDownloadError()} hitSlop={10} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}>
              <Ionicons name="close" size={16} color="#FCA5A5" />
            </Pressable>
          </View>
        ) : null}

        {resultsCount === 0 ? (
          loading ? null : (
            isQueryEmpty ? null : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyTitle}>No results</Text>
                <Text style={styles.emptySub}>Try another keyword (artist / song name).</Text>
              </View>
            )
          )
        ) : null}

        {isQueryEmpty ? (
          <View style={styles.recentSection}>
            <View style={styles.recentHeader}>
              <Text style={styles.recentTitle}>Recently played</Text>
              {recentSongIds.length > 0 ? (
                <Pressable
                  onPress={() => void clearRecents()}
                  hitSlop={10}
                  style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="trash-outline" size={18} color="#CBD5E1" />
                </Pressable>
              ) : null}
            </View>
            {recentSongIds.length === 0 ? (
              <Text style={styles.muted}>Play something and it will show here.</Text>
            ) : (
              <View style={{ gap: 10, marginTop: 10 }}>
                {recentSongIds.slice(0, 10).map((id) => {
                  const s = getSongById(id) as any;
                  if (!s?.id) return null;
                  const img = pickImageUrl(s);
                  const title = decodeHtml(s?.name ?? 'Unknown');
                  const artistsText = decodeHtml(s?.primaryArtists ?? '');
                  return (
                    <View key={id} style={styles.recentRowWrap}>
                      <Pressable
                        onPress={() => openRecent(s)}
                        style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }, { flex: 1 }]}
                      >
                        <View style={styles.cardRow}>
                          <View style={styles.artWrap}>
                            {img ? <Image source={{ uri: img }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
                          </View>
                          <View style={styles.meta}>
                            <Text numberOfLines={1} style={styles.songTitle}>
                              {title}
                            </Text>
                            <Text numberOfLines={1} style={styles.songArtist}>
                              {artistsText}
                            </Text>
                          </View>
                          <Text style={styles.chev}>›</Text>
                        </View>
                      </Pressable>
                      <Pressable
                        onPress={() => void removeRecent(id)}
                        hitSlop={10}
                        style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
                      >
                        <Ionicons name="close-circle" size={20} color="#94A3B8" />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}
      </View>
    );
  }, [albums.length, artists.length, getSongById, input, loading, mode, navigation, playSongFromList, recentSongIds, searchTab, songs.length]);

  const renderArtistRow = useCallback(
    ({ item, index }: { item: SaavnArtist; index: number }) => {
      const img = pickImageUrl(item as any);
      const name = decodeHtml(item?.name ?? 'Unknown');
      const role = decodeHtml(item?.role ?? 'Artist');
      return (
        <Pressable
          onPress={() => navigation.navigate('Artist', { artistId: item.id, artistName: name })}
          style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
          key={`${item.id}:${index}`}>
          <View style={styles.cardRow}>
            <View style={styles.artWrap}>
              {img ? <Image source={{ uri: img }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
            </View>
            <View style={styles.meta}>
              <Text numberOfLines={1} style={styles.songTitle}>
                {name}
              </Text>
              <Text numberOfLines={1} style={styles.songArtist}>
                {role}
              </Text>
            </View>
            <Text style={styles.chev}>›</Text>
          </View>
        </Pressable>
      );
    },
    [navigation]
  );

  const openAlbum = useCallback(
    (album: SaavnAlbum) => {
      navigation.navigate('Album', {
        albumId: album.id,
        albumName: decodeHtml(album?.name ?? 'Album'),
      });
    },
    [navigation]
  );

  const renderAlbumRow = useCallback(
    ({ item, index }: { item: SaavnAlbum; index: number }) => {
      const img = pickImageUrl(item as any);
      const name = decodeHtml(item?.name ?? 'Unknown');
      const sub = [item?.language, item?.year ? String(item.year) : null].filter(Boolean).join(' • ');
      return (
        <Pressable
          onPress={() => openAlbum(item)}
          style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
          key={`${item.id}:${index}`}>
          <View style={styles.cardRow}>
            <View style={styles.artWrap}>
              {img ? <Image source={{ uri: img }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
            </View>
            <View style={styles.meta}>
              <Text numberOfLines={1} style={styles.songTitle}>
                {name}
              </Text>
              <Text numberOfLines={1} style={styles.songArtist}>
                {decodeHtml(sub)}
              </Text>
            </View>
            <Text style={styles.chev}>›</Text>
          </View>
        </Pressable>
      );
    },
    [openAlbum]
  );

  const openFromList = useCallback(
    (list: SaavnSong[], songId: string) => {
      (async () => {
        try {
          await playSongFromList(list as any, songId);
        } catch {
          // ignore
        }
        navigation.navigate('Player', { songId });
      })();
    },
    [navigation, playSongFromList]
  );

  const renderSongCard = useCallback(
    ({ item, index, list }: { item: SaavnSong; index: number; list: SaavnSong[] }) => {
      const img = pickImageUrl(item);
      const title = decodeHtml(item?.name ?? 'Unknown');
      const artists = decodeHtml(item?.primaryArtists ?? '');
      const isDownloaded = Boolean(item?.id && downloads[item.id]);
  const isDownloading = Boolean(item?.id && downloadingSongIds[item.id]);

      return (
        <Pressable
          onPress={() => openFromList(list, item.id)}
          style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
          key={`${item.id}:${index}`}>
          <View style={styles.cardRow}>
            <View style={styles.artWrap}>
              {img ? <Image source={{ uri: img }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
            </View>
            <View style={styles.meta}>
              <Text numberOfLines={1} style={styles.songTitle}>
                {title}
              </Text>
              <Text numberOfLines={1} style={styles.songArtist}>
                {artists}
              </Text>
            </View>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                if (!item?.id) return;
                if (isDownloaded) {
                  void removeDownloadedSong(item.id);
                } else {
                  void downloadSong(item as any);
                }
              }}
              hitSlop={10}
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.75 }]}
            >
              {isDownloading ? (
                <ActivityIndicator size="small" />
              ) : (
                <Ionicons
                  name={isDownloaded ? 'checkmark-circle' : 'download-outline'}
                  size={20}
                  color={isDownloaded ? '#34D399' : '#CBD5E1'}
                />
              )}
            </Pressable>
            <Text style={styles.chev}>›</Text>
          </View>
        </Pressable>
      );
    },
    [downloadSong, downloadingSongIds, downloads, openFromList, removeDownloadedSong]
  );

  const railsSection = useMemo(() => {
    const all = [
      ...categoryRails.map(r => ({ id: r.id, title: r.title, kind: 'category' as const })),
      ...artistRails.map(a => ({ id: a.id, title: a.name, kind: 'artist' as const })),
    ];
    return (
      <View style={styles.railsWrap}>
        {all.map(r => {
          const list = railSongs[r.id] ?? [];
          const isLoading = Boolean(railLoading[r.id]);
          const err = railError[r.id];

          const q = (categoryRails.find(x => x.id === r.id)?.query ??
            artistRails.find(x => x.id === r.id)?.query ??
            r.title).trim();

          return (
            <View key={r.id} style={styles.railBlock}>
              <View style={styles.railHeaderRow}>
                <Text style={styles.railTitle}>{r.title}</Text>
                <Pressable
                  onPress={() => {
                    navigation.navigate('SeeAll', { title: r.title, query: q });
                  }}
                  style={({ pressed }) => [styles.seeAllBtn, pressed && { opacity: 0.85 }]}>
                  <Text style={styles.seeAllText}>See all</Text>
                </Pressable>
              </View>

              {isLoading ? (
                <View style={styles.railLoadingRow}>
                  <ActivityIndicator />
                  <Text style={styles.muted}>Loading…</Text>
                </View>
              ) : err ? (
                <Text style={styles.railErrorText}>{err}</Text>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railList}>
                  {list.slice(0, 12).map(s => {
                    const img = pickImageUrl(s);
                    const title = decodeHtml(s?.name ?? 'Unknown');
                    const artists = decodeHtml(s?.primaryArtists ?? '');
                    const isDownloaded = Boolean(s?.id && downloads[s.id]);
                    return (
                      <Pressable key={s.id} onPress={() => openFromList(list, s.id)} style={({ pressed }) => [styles.hCard, pressed && { opacity: 0.85 }]}>
                        <View style={styles.hArtWrap}>
                          {img ? <Image source={{ uri: img }} style={styles.hArt} /> : <View style={[styles.hArt, styles.artPlaceholder]} />}
                        </View>
                        <Text numberOfLines={2} style={styles.hTitle}>
                          {title}
                        </Text>
                        <View style={styles.hSubRow}>
                          <Text numberOfLines={1} style={[styles.hSub, { flex: 1 }]}>
                            {artists}
                          </Text>
                          <Pressable
                            onPress={(e) => {
                              e.stopPropagation();
                              if (!s?.id) return;
                              if (isDownloaded) {
                                void removeDownloadedSong(s.id);
                              } else {
                                void downloadSong(s as any);
                              }
                            }}
                            hitSlop={10}
                            style={({ pressed }) => [styles.hDlBtn, pressed && { opacity: 0.75 }]}
                          >
                            <Ionicons
                              name={isDownloaded ? 'checkmark-circle' : 'download-outline'}
                              size={18}
                              color={isDownloaded ? '#34D399' : '#CBD5E1'}
                            />
                          </Pressable>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          );
        })}
      </View>
    );
  }, [artistRails, categoryRails, downloadSong, downloads, navigation, openFromList, railError, railLoading, railSongs, removeDownloadedSong]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={{ flex: 1 }}>
        <FlatList
          ref={listRef}
          data={
            mode === 'search'
              ? searchTab === 'songs'
                ? songs
                : searchTab === 'artists'
                  ? (artists as any)
                  : (albums as any)
              : []
          }
          keyExtractor={(item, index) => `${item.id}:${index}`}
          ListHeaderComponent={
            <View>
              {header}
              {searchResultsSection}

              {mode === 'discover' ? (
                <>
                  <View style={styles.browseHeader}>
                    <Text style={styles.browseTitle}>Browse</Text>
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                    style={{ marginTop: 8 }}>
                    {categoryRails.map(r => (
                      <Pressable
                        key={r.id}
                        onPress={() => runCategorySearch(r.title, r.query)}
                        style={({ pressed }) => [styles.chip, pressed && { opacity: 0.85 }]}>
                        <Text style={styles.chipText}>{r.title}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  <View style={styles.browseHeaderSmall}>
                    <Text style={styles.browseTitleSmall}>Top artists</Text>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                    style={{ marginTop: 8 }}>
                    {artistRails.map(a => (
                      <Pressable
                        key={a.id}
                        onPress={() => runSearch(a.query)}
                        style={({ pressed }) => [styles.chip, pressed && { opacity: 0.85 }]}>
                        <Text style={styles.chipText}>{a.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  {railsSection}
                </>
              ) : null}
            </View>
          }
          contentContainerStyle={styles.list}
          onEndReachedThreshold={0.5}
          onEndReached={onEndReached}
          ListEmptyComponent={
            loading ? (
              <View style={styles.center}>
                <ActivityIndicator />
                <Text style={styles.muted}>Loading songs…</Text>
              </View>
            ) : (
              <View style={styles.center}>
                <Text style={styles.muted}>No songs found.</Text>
              </View>
            )
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footer}>
                <ActivityIndicator />
                <Text style={styles.muted}>Loading more…</Text>
              </View>
            ) : null
          }
          renderItem={({ item, index }) => {
            if (mode === 'search' && searchTab === 'artists') {
              return renderArtistRow({ item: item as any, index });
            }
            if (mode === 'search' && searchTab === 'albums') {
              return renderAlbumRow({ item: item as any, index });
            }
            return renderSongCard({ item: item as any, index, list: songs });
          }}
        />

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#0B0F1A',
  },
  list: {
    paddingBottom: 120,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
  },
  subtitle: {
    color: '#B8C0CC',
    marginTop: 4,
  },
  libraryBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  libraryBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  chipRow: {
    paddingHorizontal: 16,
    gap: 10,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 999,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    color: '#E5E7EB',
    fontWeight: '700',
  },
  clearBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    color: '#CBD5E1',
    fontSize: 20,
    fontWeight: '900',
    marginTop: -2,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  modePill: {
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillActive: {
    backgroundColor: '#2563EB',
    borderColor: '#3B82F6',
  },
  modePillText: {
    color: '#E5E7EB',
    fontWeight: '900',
  },
  modePillTextActive: {
    color: '#FFFFFF',
  },
  searchTabsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  searchTab: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchTabActive: {
    backgroundColor: '#F97316',
    borderColor: '#FB923C',
  },
  searchTabDisabled: {
    opacity: 0.55,
  },
  searchTabText: {
    color: '#E5E7EB',
    fontWeight: '800',
    fontSize: 12,
  },
  searchTabTextActive: {
    color: '#0B0F1A',
  },
  searchTabTextDisabled: {
    color: '#94A3B8',
  },
  errorBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#2A0F14',
    borderWidth: 1,
    borderColor: '#7F1D1D',
  },
  errorText: {
    color: '#FCA5A5',
    fontWeight: '800',
  },
  searchSection: {
    marginTop: 14,
    marginHorizontal: 16,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  searchSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  searchSectionTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  searchSectionHint: {
    color: '#94A3B8',
    fontSize: 12,
  },
  emptyState: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: '#E5E7EB',
    fontWeight: '900',
    fontSize: 14,
  },
  emptySub: {
    color: '#94A3B8',
    marginTop: 6,
    fontSize: 12,
  },
  browseHeader: {
    marginTop: 10,
    paddingHorizontal: 16,
  },
  browseTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  browseHeaderSmall: {
    marginTop: 12,
    paddingHorizontal: 16,
  },
  browseTitleSmall: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '900',
  },
  railsWrap: {
    paddingTop: 6,
  },
  railBlock: {
    marginTop: 14,
  },
  railHeaderRow: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  railTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  seeAllBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  seeAllText: {
    color: '#93C5FD',
    fontWeight: '800',
  },
  railList: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 2,
    gap: 12,
  },
  railLoadingRow: {
    paddingHorizontal: 16,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  railErrorText: {
    paddingHorizontal: 16,
    paddingTop: 10,
    color: '#FCA5A5',
  },
  hCard: {
    width: 140,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 16,
    padding: 10,
  },
  recentSection: {
    marginTop: 8,
    paddingHorizontal: 16,
  },
  recentTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  recentRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0B1220',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  downloadError: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1F2937',
    borderWidth: 1,
    borderColor: '#7F1D1D',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  downloadErrorText: {
    flex: 1,
    color: '#FCA5A5',
    fontWeight: '700',
  },
  hArtWrap: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#111827',
  },
  hArt: {
    width: '100%',
    height: '100%',
  },
  hTitle: {
    marginTop: 8,
    color: '#FFFFFF',
    fontWeight: '800',
  },
  hSub: {
    marginTop: 2,
    color: '#B8C0CC',
  },
  hSubRow: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hDlBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#0B1220',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  searchInput: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    color: '#FFFFFF',
  },
  searchButton: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
  },
  searchButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  card: {
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 16,
    padding: 12,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  artWrap: {
    width: 56,
    height: 56,
    borderRadius: 14,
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
  meta: {
    flex: 1,
  },
  songTitle: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  songArtist: {
    color: '#B8C0CC',
    marginTop: 2,
  },
  chev: {
    color: '#94A3B8',
    fontSize: 24,
    marginLeft: 4,
  },
  center: {
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  footer: {
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
  },
  muted: {
    color: '#B8C0CC',
  },
});
