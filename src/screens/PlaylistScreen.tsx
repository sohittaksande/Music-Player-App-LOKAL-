import React, { useCallback, useMemo } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getSongArtist, getSongArtwork, getSongTitle, SaavnSong, usePlayerStore } from '../store/playerStore';
import { useFocusEffect } from '@react-navigation/native';

export default function PlaylistScreen({ navigation, route }: any) {
  const { playlistId } = route.params;
  const hydrate = usePlayerStore(s => s.hydrate);
  const playlists = usePlayerStore(s => s.playlists);
  const queue = usePlayerStore(s => s.queue);
  const getSongById = usePlayerStore(s => s.getSongById);
  const playSongFromList = usePlayerStore(s => s.playSongFromList);
  const toggleSongInPlaylist = usePlayerStore(s => s.toggleSongInPlaylist);
  const switching = usePlayerStore(s => s.switching);
  const renamePlaylist = usePlayerStore(s => s.renamePlaylist);
  const deletePlaylist = usePlayerStore(s => s.deletePlaylist);

  const [renaming, setRenaming] = React.useState(false);
  const [newName, setNewName] = React.useState('');

  useFocusEffect(
    useCallback(() => {
      void hydrate();
      return () => {};
    }, [hydrate])
  );

  const playlist = useMemo(() => playlists.find(p => p.id === playlistId) ?? null, [playlistId, playlists]);

  React.useEffect(() => {
    if (playlist?.name) setNewName(playlist.name);
  }, [playlist?.name]);

  const songs = useMemo(() => {
    if (!playlist) return [] as SaavnSong[];

    
    const byId = new Map(queue.map(s => [s.id, s] as const));
    return (playlist.songIds ?? [])
      .map(id => getSongById(id) ?? byId.get(id))
      .filter(Boolean) as SaavnSong[];
  }, [playlist, queue, getSongById]);

  const onPlaySong = async (songId: string) => {
    if (switching) return;
    await playSongFromList(songs, songId);
    navigation.navigate('Player', { songId });
  };

  if (!playlist) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <Text style={styles.title}>Playlist not found</Text>
          <Text style={styles.muted}>It may have been deleted.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={{ flex: 1 }}>
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={styles.title}>{playlist.name}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => setRenaming(true)}
                style={({ pressed }) => [styles.headerBtn, pressed && { opacity: 0.85 }]}>
                <Text style={styles.headerBtnText}>Rename</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  Alert.alert('Delete playlist?', 'This will remove the playlist.', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: () => {
                        void deletePlaylist(playlistId);
                        navigation.goBack();
                      },
                    },
                  ]);
                }}
                style={({ pressed }) => [styles.headerBtn, pressed && { opacity: 0.85 }]}>
                <Text style={[styles.headerBtnText, { color: '#FCA5A5' }]}>Delete</Text>
              </Pressable>
            </View>
          </View>
          <Text style={styles.muted}>
            {(playlist.songIds?.length ?? songs.length)} song{(playlist.songIds?.length ?? songs.length) === 1 ? '' : 's'}
          </Text>
        </View>

        {renaming ? (
          <View style={styles.renameCard}>
            <Text style={styles.renameTitle}>Rename playlist</Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Playlist name"
              placeholderTextColor="#6B7280"
              style={styles.renameInput}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <Pressable
                onPress={() => setRenaming(false)}
                style={({ pressed }) => [styles.renameBtn, pressed && { opacity: 0.85 }]}>
                <Text style={styles.renameBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const trimmed = newName.trim();
                  if (!trimmed) return;
                  void renamePlaylist(playlistId, trimmed);
                  setRenaming(false);
                }}
                style={({ pressed }) => [styles.renameBtnPrimary, pressed && { opacity: 0.85 }]}>
                <Text style={styles.renameBtnPrimaryText}>Save</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <FlatList
          data={songs}
          keyExtractor={(item, index) => `${item.id}:${index}`}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.muted}>This playlist is empty.</Text>
              <Text style={styles.muted}>Add songs from the Player screen.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const img = getSongArtwork(item);
            return (
              <Pressable
                onPress={() => onPlaySong(item.id)}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
                <View style={styles.cardRow}>
                  <View style={styles.artWrap}>
                    {img ? (
                      <Image source={{ uri: img }} style={styles.art} />
                    ) : (
                      <View style={[styles.art, styles.artPlaceholder]} />
                    )}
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
                      void toggleSongInPlaylist(playlistId, item.id);
                    }}
                    style={({ pressed }) => [styles.removeBtn, pressed && { opacity: 0.85 }]}>
                    <Text style={styles.removeBtnText}>Remove</Text>
                  </Pressable>
                  <Text style={styles.chev}>›</Text>
                </View>
              </Pressable>
            );
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0B0F1A' },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  title: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  muted: { color: '#B8C0CC', marginTop: 4 },
  headerBtn: {
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 999,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnText: { color: '#93C5FD', fontWeight: '800', fontSize: 12 },
  renameCard: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  renameTitle: { color: '#FFFFFF', fontWeight: '800', marginBottom: 8 },
  renameInput: {
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: '#0B1224',
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  renameBtn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  renameBtnText: { color: '#E5E7EB', fontWeight: '800' },
  renameBtnPrimary: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    borderWidth: 1,
    borderColor: '#1D4ED8',
  },
  renameBtnPrimaryText: { color: '#FFFFFF', fontWeight: '900' },
  list: { paddingHorizontal: 16, paddingBottom: 140, paddingTop: 8 },
  center: { paddingTop: 40, alignItems: 'center', paddingHorizontal: 16 },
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
  meta: { flex: 1 },
  songTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  songArtist: { color: '#B8C0CC', marginTop: 4 },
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
