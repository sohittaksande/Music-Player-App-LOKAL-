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
  artists?: { primary?: Array<{ name?: string }> };
  downloadUrl?: Array<{ link?: string } | { url?: string }>;
};

type SaavnArtist = {
  id: string;
  name?: string;
  role?: string;
  image?: Array<{ link?: string } | { url?: string }>;
  url?: string;
};

function pickImageUrl(entity: { image?: any[] } | null | undefined): string | undefined {
  const img = entity?.image;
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

export default function ArtistScreen({ route, navigation }: any) {
  const artistId: string | undefined = route?.params?.artistId;
  const artistNameParam: string | undefined = route?.params?.artistName;

  const [artist, setArtist] = useState<SaavnArtist | null>(null);
  const [songs, setSongs] = useState<SaavnSong[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const playSongFromList = usePlayerStore(s => s.playSongFromList);

  const fetchArtist = useCallback(async () => {
    if (!artistId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`https://saavn.sumit.co/api/artists?id=${encodeURIComponent(artistId)}`);
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const json = await res.json();
      const data = json?.data;

      const a: SaavnArtist = {
        id: String(data?.id ?? artistId),
        name: data?.name,
        role: data?.dominantType ?? 'Artist',
        image: data?.image ?? [],
        url: data?.url,
      };

      const topSongs = (Array.isArray(data?.topSongs) ? data.topSongs : []) as any[];
      const mappedSongs: SaavnSong[] = topSongs.map(s => {
       
        return {
          ...(s as any),
          id: String(s?.id),
          primaryArtists:
            s?.primaryArtists ??
            (Array.isArray(s?.artists?.primary)
              ? s.artists.primary.map((p: any) => p?.name).filter(Boolean).join(', ')
              : undefined),
        } as SaavnSong;
      });

      setArtist(a);
      setSongs(mappedSongs.filter(x => Boolean(x.id)));

      
      const headerTitle = decodeHtml(a.name ?? artistNameParam ?? 'Artist');
      navigation.setOptions({ title: headerTitle });
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load artist');
    } finally {
      setLoading(false);
    }
  }, [artistId, artistNameParam, navigation]);

  useEffect(() => {
    void fetchArtist();
  }, [fetchArtist]);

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

  const renderSong = useCallback(
    ({ item, index }: { item: SaavnSong; index: number }) => {
      const img = pickImageUrl(item);
      const titleText = decodeHtml(item?.name ?? 'Unknown');
      const artistText = decodeHtml(item?.primaryArtists ?? '');

      return (
        <Pressable
          onPress={() => openFromList(songs, item.id)}
          style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
          key={`${item.id}:${index}`}>
          <View style={styles.cardRow}>
            <View style={styles.artWrap}>
              {img ? <Image source={{ uri: img }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
            </View>
            <View style={styles.meta}>
              <Text numberOfLines={1} style={styles.songTitle}>
                {titleText}
              </Text>
              <Text numberOfLines={1} style={styles.songArtist}>
                {artistText}
              </Text>
            </View>
            <Text style={styles.chev}>›</Text>
          </View>
        </Pressable>
      );
    },
    [openFromList, songs]
  );

  const header = useMemo(() => {
    const img = pickImageUrl(artist);
    const name = decodeHtml(artist?.name ?? artistNameParam ?? 'Artist');
    return (
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.headerArtWrap}>
            {img ? <Image source={{ uri: img }} style={styles.headerArt} /> : <View style={[styles.headerArt, styles.artPlaceholder]} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={2}>
              {name}
            </Text>
            <Text style={styles.headerSub}>{songs.length} songs</Text>
          </View>
        </View>
      </View>
    );
  }, [artist, artistNameParam, songs.length]);

  return (
    <SafeAreaView style={styles.safe}>
      <FlatList
        data={songs}
        keyExtractor={(item, index) => `${item.id}:${index}`}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          loading ? (
            <View style={styles.center}>
              <ActivityIndicator />
              <Text style={styles.muted}>Loading…</Text>
            </View>
          ) : error ? (
            <View style={styles.center}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : (
            <View style={styles.center}>
              <Text style={styles.muted}>No songs found.</Text>
            </View>
          )
        }
        renderItem={renderSong}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerArtWrap: {
    width: 72,
    height: 72,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#111827',
  },
  headerArt: {
    width: '100%',
    height: '100%',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
  },
  headerSub: {
    marginTop: 6,
    color: '#B8C0CC',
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
  muted: {
    color: '#94A3B8',
  },
  errorText: {
    color: '#FCA5A5',
    fontWeight: '800',
  },
});
