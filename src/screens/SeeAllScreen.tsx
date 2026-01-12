import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { usePlayerStore } from '../store/playerStore';

type SaavnSong = {
  id: string;
  name?: string;
  primaryArtists?: string;
  image?: Array<{ link?: string } | { url?: string }>;
};

function pickImageUrl(song: SaavnSong | null | undefined): string | undefined {
  const img = song?.image;
  if (!img || img.length === 0) return undefined;
  const last = img[img.length - 1] as any;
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

export default function SeeAllScreen({ route, navigation }: any) {
  const title: string = route?.params?.title ?? 'See all';
  const q: string = route?.params?.query ?? '';

  const [page, setPage] = useState(1);
  const [songs, setSongs] = useState<SaavnSong[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const playSongFromList = usePlayerStore(s => s.playSongFromList);

  const fetchSongs = useCallback(async (nextPage: number, append: boolean) => {
    if (!q) return;
    try {
      append ? setLoadingMore(true) : setLoading(true);
      setError(null);

      const url = `https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(q)}&page=${nextPage}`;
      const res = await fetch(url);
      const json = await res.json();
      const results = (json?.data?.results ?? []) as SaavnSong[];

      setSongs(prev => (append ? [...prev, ...results] : results));
      setHasMore(results.length > 0);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load songs');
    } finally {
      append ? setLoadingMore(false) : setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    navigation.setOptions?.({ title });
  }, [navigation, title]);

  useEffect(() => {
    setPage(1);
    void fetchSongs(1, false);
  }, [fetchSongs]);

  const onEndReached = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    const next = page + 1;
    setPage(next);
    void fetchSongs(next, true);
  }, [fetchSongs, hasMore, loading, loadingMore, page]);

  const openFromList = useCallback((list: SaavnSong[], songId: string) => {
    (async () => {
      try {
        await playSongFromList(list as any, songId);
      } catch {
        // ignore
      }
      navigation.navigate('Player', { songId });
    })();
  }, [navigation, playSongFromList]);

  const header = useMemo(() => {
    return (
      <View style={styles.header}>
        <Text style={styles.subtitle}>{q}</Text>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    );
  }, [error, q]);

  return (
    <SafeAreaView style={styles.safe}>
      <FlatList
        data={songs}
        keyExtractor={(item, index) => `${item.id}:${index}`}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        onEndReachedThreshold={0.5}
        onEndReached={onEndReached}
        ListEmptyComponent={
          loading ? (
            <View style={styles.center}>
              <ActivityIndicator />
              <Text style={styles.muted}>Loading…</Text>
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
          const img = pickImageUrl(item);
          const songTitle = decodeHtml(item?.name ?? 'Unknown');
          const artists = decodeHtml(item?.primaryArtists ?? '');

          return (
            <Pressable
              onPress={() => openFromList(songs, item.id)}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
              key={`${item.id}:${index}`}>
              <View style={styles.cardRow}>
                <View style={styles.artWrap}>
                  {img ? <Image source={{ uri: img }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
                </View>
                <View style={styles.meta}>
                  <Text numberOfLines={1} style={styles.songTitle}>
                    {songTitle}
                  </Text>
                  <Text numberOfLines={1} style={styles.songArtist}>
                    {artists}
                  </Text>
                </View>
                <Text style={styles.chev}>›</Text>
              </View>
            </Pressable>
          );
        }}
      />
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
    paddingBottom: 8,
  },
  subtitle: {
    color: '#B8C0CC',
  },
  errorText: {
    marginTop: 8,
    color: '#FCA5A5',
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
