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

type SaavnAlbum = {
  id: string;
  name?: string;
  year?: number;
  language?: string;
  image?: Array<{ link?: string } | { url?: string }>;
  artists?: any;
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

function artistsFromAlbum(album: SaavnAlbum | null | undefined): string {
  const primary = album?.artists?.primary;
  if (Array.isArray(primary) && primary.length > 0) {
    return primary.map((a: any) => a?.name).filter(Boolean).join(', ');
  }
  return '';
}

export default function AlbumScreen({ route, navigation }: any) {
  const albumId: string | undefined = route?.params?.albumId;
  const albumNameParam: string | undefined = route?.params?.albumName;

  const [album, setAlbum] = useState<SaavnAlbum | null>(null);
  const [songs, setSongs] = useState<SaavnSong[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const playSongFromList = usePlayerStore(s => s.playSongFromList);

  const fetchAlbum = useCallback(async () => {
    if (!albumId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`https://saavn.sumit.co/api/albums?id=${encodeURIComponent(albumId)}`);
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const json = await res.json();
      const data = json?.data;

      const a: SaavnAlbum = {
        id: String(data?.id ?? albumId),
        name: data?.name,
        year: typeof data?.year === 'number' ? data.year : undefined,
        language: data?.language,
        image: data?.image ?? [],
        artists: data?.artists,
        url: data?.url,
      };

      const list = (Array.isArray(data?.songs) ? data.songs : []) as any[];
      const mapped: SaavnSong[] = list.map(s => {
        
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

      setAlbum(a);
      setSongs(mapped.filter(x => Boolean(x.id)));

      const headerTitle = decodeHtml(a.name ?? albumNameParam ?? 'Album');
      navigation.setOptions({ title: headerTitle });
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load album');
    } finally {
      setLoading(false);
    }
  }, [albumId, albumNameParam, navigation]);

  useEffect(() => {
    void fetchAlbum();
  }, [fetchAlbum]);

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

  const shufflePlay = useCallback(() => {
    if (songs.length === 0) return;
    const idx = Math.floor(Math.random() * songs.length);
    openFromList(songs, songs[idx].id);
  }, [openFromList, songs]);

  const playAll = useCallback(() => {
    if (songs.length === 0) return;
    openFromList(songs, songs[0].id);
  }, [openFromList, songs]);

  const renderSong = useCallback(
    ({ item, index }: { item: SaavnSong; index: number }) => {
      const titleText = decodeHtml(item?.name ?? 'Unknown');
      const artistText = decodeHtml(item?.primaryArtists ?? '');
      const img = pickImageUrl(item);

      return (
        <Pressable
          onPress={() => openFromList(songs, item.id)}
          style={({ pressed }) => [styles.trackRow, pressed && { opacity: 0.85 }]}
          key={`${item.id}:${index}`}>
          <Text style={styles.trackIndex}>{index + 1}</Text>
          <View style={styles.trackArtWrap}>
            {img ? <Image source={{ uri: img }} style={styles.trackArt} /> : <View style={[styles.trackArt, styles.artPlaceholder]} />}
          </View>
          <View style={styles.trackMeta}>
            <Text numberOfLines={1} style={styles.trackTitle}>
              {titleText}
            </Text>
            <Text numberOfLines={1} style={styles.trackSub}>
              {artistText}
            </Text>
          </View>
          <Text style={styles.chev}>›</Text>
        </Pressable>
      );
    },
    [openFromList, songs]
  );

  const header = useMemo(() => {
    const img = pickImageUrl(album);
    const title = decodeHtml(album?.name ?? albumNameParam ?? 'Album');
    const artistLine = decodeHtml(artistsFromAlbum(album));
    const meta = [album?.language, album?.year ? String(album.year) : null].filter(Boolean).join(' • ');

    return (
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.coverWrap}>
            {img ? <Image source={{ uri: img }} style={styles.cover} /> : <View style={[styles.cover, styles.artPlaceholder]} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.albumTitle} numberOfLines={2}>
              {title}
            </Text>
            {artistLine ? <Text style={styles.albumSubtitle}>{artistLine}</Text> : null}
            {meta ? <Text style={styles.albumMeta}>{meta}</Text> : null}
            <Text style={styles.albumMeta}>{songs.length} tracks</Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <Pressable onPress={playAll} style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }]}>
            <Text style={styles.primaryBtnText}>Play</Text>
          </Pressable>
          <Pressable onPress={shufflePlay} style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.9 }]}>
            <Text style={styles.secondaryBtnText}>Shuffle</Text>
          </Pressable>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </View>
    );
  }, [album, albumNameParam, error, playAll, shufflePlay, songs.length]);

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
              <Text style={styles.muted}>No tracks found.</Text>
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
    paddingBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  coverWrap: {
    width: 120,
    height: 120,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#111827',
  },
  cover: {
    width: '100%',
    height: '100%',
  },
  artPlaceholder: {
    backgroundColor: '#1F2937',
  },
  albumTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
  },
  albumSubtitle: {
    marginTop: 6,
    color: '#CBD5E1',
    fontWeight: '700',
  },
  albumMeta: {
    marginTop: 4,
    color: '#B8C0CC',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  primaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#0B0F1A',
    fontWeight: '900',
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#E5E7EB',
    fontWeight: '900',
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  trackIndex: {
    width: 22,
    textAlign: 'right',
    color: '#94A3B8',
    fontWeight: '900',
  },
  trackArtWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#111827',
  },
  trackArt: {
    width: '100%',
    height: '100%',
  },
  trackMeta: {
    flex: 1,
  },
  trackTitle: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  trackSub: {
    marginTop: 2,
    color: '#B8C0CC',
  },
  chev: {
    color: '#94A3B8',
    fontSize: 22,
  },
  center: {
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  muted: {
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
});
