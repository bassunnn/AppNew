import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RouteProvider } from '../src/state/RouteContext';
import { PALETTE } from '../src/theme/palette';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: PALETTE.bg }}>
      <SafeAreaProvider>
        <RouteProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: PALETTE.bg },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="route" />
          </Stack>
        </RouteProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
