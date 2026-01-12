import React, { useCallback, useState } from 'react';
import { StatusBar, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import HomeScreen from './src/screens/HomeScreen';
import PlayerScreen from './src/screens/PlayerScreen';
import LibraryScreen from './src/screens/LibraryScreen';
import PlaylistScreen from './src/screens/PlaylistScreen';
import SeeAllScreen from './src/screens/SeeAllScreen';
import ArtistScreen from './src/screens/ArtistScreen';
import AlbumScreen from './src/screens/AlbumScreen';
import MiniPlayer from './src/components/MiniPlayer';

const navRef = createNavigationContainerRef<any>();

const Stack = createNativeStackNavigator();

export default function App() {
  const [routeName, setRouteName] = useState<string | undefined>(undefined);

  const handleNavStateChange = useCallback(() => {
    if (!navRef.isReady()) return;
    const current = navRef.getCurrentRoute()?.name;
    setRouteName(current);
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer ref={navRef} onReady={handleNavStateChange} onStateChange={handleNavStateChange}>
        <View style={{ flex: 1 }}>
          <StatusBar barStyle="light-content" />
          <Stack.Navigator>
          <Stack.Screen
            name="Home"
            component={HomeScreen}
            options={{
              title: 'Music Player',
              headerStyle: { backgroundColor: '#0B0F1A' },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: { fontWeight: '700' },
            }}
          />
          <Stack.Screen
            name="Library"
            component={LibraryScreen}
            options={{
              title: 'Library',
              headerStyle: { backgroundColor: '#0B0F1A' },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: { fontWeight: '700' },
            }}
          />
          <Stack.Screen
            name="Playlist"
            component={PlaylistScreen}
            options={{
              title: 'Playlist',
              headerStyle: { backgroundColor: '#0B0F1A' },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: { fontWeight: '700' },
            }}
          />
          <Stack.Screen
            name="Player"
            component={PlayerScreen}
            options={{
              title: 'Now Playing',
              headerStyle: { backgroundColor: '#0B0F1A' },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: { fontWeight: '700' },
            }}
          />

          <Stack.Screen
            name="SeeAll"
            component={SeeAllScreen}
            options={{
              title: 'See all',
              headerStyle: { backgroundColor: '#0B0F1A' },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: { fontWeight: '700' },
            }}
          />

          <Stack.Screen
            name="Artist"
            component={ArtistScreen}
            options={{
              title: 'Artist',
              headerStyle: { backgroundColor: '#0B0F1A' },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: { fontWeight: '700' },
            }}
          />

          <Stack.Screen
            name="Album"
            component={AlbumScreen}
            options={{
              title: 'Album',
              headerStyle: { backgroundColor: '#0B0F1A' },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: { fontWeight: '700' },
            }}
          />
          </Stack.Navigator>

          {routeName !== 'Player' ? (
            <MiniPlayer
              onOpenPlayer={() => {
                if (!navRef.isReady()) return;
                navRef.navigate('Player', { songId: 'current' });
              }}
            />
          ) : null}
        </View>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
