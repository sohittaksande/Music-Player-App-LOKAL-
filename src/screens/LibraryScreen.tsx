import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Alert,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  getSongArtist,
  getSongArtwork,
  getSongTitle,
  Playlist,
  SaavnSong,
  usePlayerStore,
} from '../store/playerStore';

import { useFocusEffect } from '@react-navigation/native';

type Tab = 'favorites' | 'playlists';

export default function LibraryScreen({ navigation }: any) {
  const [tab, setTab] = useState<Tab>('favorites');

  const hydrate = usePlayerStore(s => s.hydrate);
  const favorites = usePlayerStore(s => s.favorites);
  const playlists = usePlayerStore(s => s.playlists);
  const libraryHydrated = usePlayerStore(s => s.libraryHydrated);
  const getSongById = usePlayerStore(s => s.getSongById);
  const playSongFromList = usePlayerStore(s => s.playSongFromList);
  const toggleFavorite = usePlayerStore(s => s.toggleFavorite);
  const switching = usePlayerStore(s => s.switching);
  const renamePlaylist = usePlayerStore(s => s.renamePlaylist);
  const deletePlaylist = usePlayerStore(s => s.deletePlaylist);

  useFocusEffect(
    useCallback(() => {
      void hydrate();
      return () => {};
    }, [hydrate])
  );

  const favoriteSongs = useMemo(() => {
    const ids = Object.keys(favorites ?? {}).filter(k => favorites[k]);
    return ids.map(id => getSongById(id)).filter(Boolean) as SaavnSong[];
  }, [favorites, getSongById]);

  const favoritesCount = useMemo(() => {
    if (!libraryHydrated) return 0;
   
    return favoriteSongs.length;
  }, [favoriteSongs, libraryHydrated]);

  const onOpenSong = async (songs: SaavnSong[], songId: string) => {
    if (switching) return;
    await playSongFromList(songs, songId);
    navigation.navigate('Player', { songId });
  };

  const renderSong = ({ item }: { item: SaavnSong }) => {
    const img = getSongArtwork(item);
    return (
      <Pressable
        onPress={() => onOpenSong(favoriteSongs, item.id)}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
        <View style={styles.cardRow}>
          <View style={styles.artWrap}>
            {img ? <Image source={{ uri: img }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
          </View>
          <View style={styles.meta}>
            <Text numberOfLines={1} style={styles.songTitle}>
              {getSongTitle(item)}
            </Text>
            <Text numberOfLines={1} style={styles.songArtist}>
              {getSongArtist(item)}
            </Text>
          </View>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              void toggleFavorite(item.id);
            }}
            style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.85 }]}>
            <Ionicons name="heart" size={18} color="#FB7185" />
          </Pressable>
          <Text style={styles.chev}>›</Text>
        </View>
      </Pressable>
    );
  };

  const renderPlaylist = ({ item }: { item: Playlist }) => {
    const songCount = item.songIds?.length ?? 0;
    return (
      <Pressable
        onPress={() => navigation.navigate('Playlist', { playlistId: item.id })}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
        <View style={styles.cardRow}>
          <View style={[styles.art, styles.playlistArt]}>
            <Text style={styles.playlistArtText}>♪</Text>
          </View>
          <View style={styles.meta}>
            <Text numberOfLines={1} style={styles.songTitle}>
              {item.name}
            </Text>
            <Text numberOfLines={1} style={styles.songArtist}>
              {songCount} song{songCount === 1 ? '' : 's'}
            </Text>
          </View>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
             
              Alert.alert('Rename', 'Open the playlist to rename it.');
            }}
            style={({ pressed }) => [styles.removeBtn, pressed && { opacity: 0.85 }]}>
            <Text style={[styles.removeBtnText, { color: '#93C5FD' }]}>Rename</Text>
          </Pressable>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              Alert.alert('Delete playlist?', 'This will remove the playlist.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => void deletePlaylist(item.id) },
              ]);
            }}
            style={({ pressed }) => [styles.removeBtn, pressed && { opacity: 0.85 }]}>
            <Text style={styles.removeBtnText}>Delete</Text>
          </Pressable>
          <Text style={styles.chev}>›</Text>
        </View>
      </Pressable>
    );
  };

  const empty = tab === 'favorites'
    ? 'No liked songs yet. Tap ♥ in the player.'
    : 'No playlists yet. Create one from the Player screen.';

  const data = tab === 'favorites' ? favoriteSongs : playlists;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={{ flex: 1 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Library</Text>
          <Text style={styles.subtitle}>Your liked songs and playlists</Text>

          <View style={styles.tabRow}>
            <Pressable
              onPress={() => setTab('favorites')}
              style={[styles.tab, tab === 'favorites' && styles.tabOn]}>
              <Text style={[styles.tabText, tab === 'favorites' && styles.tabTextOn]}>
                Liked ({favoritesCount})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTab('playlists')}
              style={[styles.tab, tab === 'playlists' && styles.tabOn]}>
              <Text style={[styles.tabText, tab === 'playlists' && styles.tabTextOn]}>
                Playlists ({libraryHydrated ? playlists.length : 0})
              </Text>
            </Pressable>
          </View>
        </View>

        <FlatList
          data={data as any}
          keyExtractor={(item: any, index: number) => `${item.id}:${index}`}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.muted}>{empty}</Text>
            </View>
          }
          renderItem={tab === 'favorites' ? (renderSong as any) : (renderPlaylist as any)}
        />

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0B0F1A' },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },
  title: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  subtitle: { color: '#B8C0CC', marginTop: 4 },
  tabRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  tab: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  tabOn: { backgroundColor: '#2563EB', borderColor: '#1D4ED8' },
  tabText: { color: '#C7D2FE', fontWeight: '700' },
  tabTextOn: { color: '#FFFFFF' },
  list: { paddingHorizontal: 16, paddingBottom: 140 },
  center: { paddingTop: 40, alignItems: 'center' },
  muted: { color: '#B8C0CC' },
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
    padding: 12,
    marginBottom: 10,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  artWrap: { marginRight: 12 },
  art: { width: 52, height: 52, borderRadius: 12, backgroundColor: '#111827' },
  artPlaceholder: { borderWidth: 1, borderColor: '#1F2937' },
  playlistArt: { alignItems: 'center', justifyContent: 'center' },
  playlistArtText: { color: '#93C5FD', fontSize: 20, fontWeight: '800' },
  meta: { flex: 1 },
  songTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  songArtist: { color: '#B8C0CC', marginTop: 4 },
  iconBtn: {
    height: 36,
    width: 36,
    borderRadius: 12,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  removeBtn: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 999,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  removeBtnText: { color: '#FCA5A5', fontWeight: '800', fontSize: 12 },
  chev: { color: '#6B7280', fontSize: 22, marginLeft: 8 },
});
