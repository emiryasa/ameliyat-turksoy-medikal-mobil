import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { useThemeColor } from '@/hooks/use-theme-color';
import { useAuth } from '@/providers/auth';
import { useColorScheme } from '@/hooks/use-color-scheme';

export default function ExploreScreen() {
  const { logout } = useAuth();
  const colorScheme = useColorScheme() ?? 'light';
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');

  const [busy, setBusy] = useState(false);

  async function onLogout() {
    if (busy) return;
    setBusy(true);
    try {
      await logout();
      router.replace('/login');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor }]}>
      <Text style={[styles.title, { color: textColor }]}>Explore</Text>
      <Text style={[styles.subtitle, { color: textColor, opacity: 0.7 }]}>
        Buraya daha sonra içerik ekleyebiliriz.
      </Text>

      <Pressable onPress={onLogout} style={({ pressed }) => [styles.button, { opacity: pressed ? 0.9 : 1 }]}>
        {busy ? (
          <ActivityIndicator color={colorScheme === 'dark' ? '#000' : '#fff'} />
        ) : (
          <Text style={styles.buttonText}>Çıkış Yap</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    gap: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginTop: 12,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 18,
  },
  button: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#0a7ea4',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

