import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSongArtist, getSongArtwork, getSongTitle, usePlayerStore } from '../store/playerStore';

export default function MiniPlayer({ onOpenPlayer }: { onOpenPlayer: () => void }) {
  const insets = useSafeAreaInsets();
  const queue = usePlayerStore(s => s.queue);
  const queueOrder = usePlayerStore(s => s.queueOrder);
  const currentIndex = usePlayerStore(s => s.currentIndex);
  const isPlaying = usePlayerStore(s => s.isPlaying);
  const isBuffering = usePlayerStore(s => s.isBuffering);
  const positionMs = usePlayerStore(s => s.positionMs);
  const durationMs = usePlayerStore(s => s.durationMs);
  const togglePlay = usePlayerStore(s => s.togglePlay);
  const next = usePlayerStore(s => s.next);
  const favorites = usePlayerStore(s => s.favorites);
  const toggleFavorite = usePlayerStore(s => s.toggleFavorite);

  const currentSong = useMemo(() => {
    if (queue.length === 0 || queueOrder.length === 0) return null;
    const rawIndex = queueOrder[currentIndex] ?? 0;
    return queue[rawIndex] ?? null;
  }, [currentIndex, queue, queueOrder]);

  const title = useMemo(() => getSongTitle(currentSong), [currentSong]);
  const artist = useMemo(() => getSongArtist(currentSong), [currentSong]);
  const artwork = useMemo(() => getSongArtwork(currentSong), [currentSong]);
  const isFav = Boolean(currentSong?.id && favorites[currentSong.id]);
  const progress = useMemo(() => {
    const d = Math.max(1, durationMs || 1);
    const p = Math.max(0, Math.min(positionMs || 0, d));
    return p / d;
  }, [durationMs, positionMs]);

  if (!currentSong) return null;

  return (
    <View style={[styles.wrap, { bottom: 12 + Math.max(0, insets.bottom) }]}>
      <Pressable onPress={onOpenPlayer} style={({ pressed }) => [styles.row, pressed && { opacity: 0.92 }]}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>

        <View style={styles.artWrap}>
          {artwork ? <Image source={{ uri: artwork }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
        </View>

        <View style={styles.meta}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          <Text numberOfLines={1} style={styles.sub}>
            {isBuffering ? 'Buffering…' : artist}
          </Text>
        </View>

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            if (!currentSong?.id) return;
            void toggleFavorite(currentSong.id);
          }}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.85 }]}>
          <Ionicons
            name={isFav ? 'heart' : 'heart-outline'}
            size={18}
            color={isFav ? '#FB7185' : '#CBD5E1'}
          />
        </Pressable>

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
          style={({ pressed }) => [styles.playBtn, pressed && { opacity: 0.85 }]}>
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={18} color="#FFFFFF" />
        </Pressable>

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            next();
          }}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.85 }]}>
          <Ionicons name="play-skip-forward" size={18} color="#CBD5E1" />
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    zIndex: 999,
    elevation: 20,
  },
  row: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  progressTrack: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 8,
    height: 3,
    borderRadius: 999,
    backgroundColor: '#111827',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#60A5FA',
  },
  artWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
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
  title: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  sub: {
    color: '#B8C0CC',
    marginTop: 2,
  },
  iconBtn: {
    height: 36,
    width: 36,
    borderRadius: 12,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    height: 36,
    width: 44,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
