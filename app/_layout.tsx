import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import 'react-native-reanimated';
import Toast from 'react-native-toast-message';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { AuthProvider, useAuth } from '@/providers/auth';
import { toastConfig, toastTopOffset } from '@/utils/toast';

function AuthGate() {
  const segments = useSegments();
  const { isLoggedIn, isReady } = useAuth();

  useEffect(() => {
    if (!isReady) return;

    const top = segments[0];
    const inAuth = top === '(auth)';
    const inDrawer = top === '(drawer)';

    if (isLoggedIn) {
      if (!inDrawer) router.replace('/(drawer)/ameliyat-operasyon');
    } else {
      if (!inAuth) router.replace('/(auth)');
    }
  }, [isLoggedIn, isReady, segments]);

  return null;
}

function RootStack() {
  const colorScheme = useColorScheme();
  const { isReady } = useAuth();

  if (!isReady) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthGate />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(drawer)" options={{ headerShown: false }} />
      </Stack>
      <StatusBar style="auto" />
      <Toast config={toastConfig} topOffset={toastTopOffset} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootStack />
    </AuthProvider>
  );
}
