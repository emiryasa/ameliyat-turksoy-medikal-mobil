import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/providers/auth';

export default function RegisterScreen() {
  const { register } = useAuth();
  const colorScheme = useColorScheme() ?? 'light';
  const theme = Colors[colorScheme];
  const insets = useSafeAreaInsets();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasInputs = username.trim().length > 0 && password.trim().length > 0;

  async function onSubmit() {
    if (submitting) return;
    if (!hasInputs) return;
    setError(null);
    setSubmitting(true);
    try {
      await register({ username, password });
      router.replace('/login');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kayıt olunamadı.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Geri"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/login'))}
        style={[
          styles.backButton,
          {
            top: insets.top + 10,
            backgroundColor: theme.background,
            borderColor: theme.tabIconDefault,
          },
        ]}>
        <Text style={[styles.backButtonText, { color: theme.text }]}>{'<'}</Text>
      </Pressable>
      <KeyboardAvoidingView
        style={styles.centerWrap}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 8 : 0}>
        <ScrollView
          style={styles.authScroll}
          contentContainerStyle={[styles.authScrollContent, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
          <View style={styles.content}>
            <Image source={require('@/assets/images/turksoy-medikal-logo.png')} style={styles.logo} />
            <View style={[styles.card, { borderColor: theme.tabIconDefault, backgroundColor: theme.background }]}>
              <Text style={[styles.title, { color: theme.text }]}>Kayıt Ol</Text>
              {/* <Text style={[styles.subtitle, { color: theme.icon }]}>
                Devam etmek için e‑posta ve şifreni giriniz.
              </Text> */}

              <TextInput
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Kullanıcı adı"
                placeholderTextColor={theme.icon}
                style={[
                  styles.input,
                  { color: theme.text, borderColor: theme.tabIconDefault, backgroundColor: theme.background },
                ]}
                returnKeyType="next"
              />

              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="Şifre"
                placeholderTextColor={theme.icon}
                style={[
                  styles.input,
                  { color: theme.text, borderColor: theme.tabIconDefault, backgroundColor: theme.background },
                ]}
                returnKeyType="done"
                onSubmitEditing={onSubmit}
              />

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <Pressable
                accessibilityRole="button"
                onPress={onSubmit}
                disabled={!hasInputs || submitting}
                style={({ pressed }) => [
                  styles.button,
                  {
                    backgroundColor: theme.tint,
                    opacity: !hasInputs || submitting ? 0.6 : pressed ? 0.9 : 1,
                  },
                ]}>
                {submitting ? (
                  <ActivityIndicator color={colorScheme === 'dark' ? '#000' : '#fff'} />
                ) : (
                  <Text style={styles.buttonText}>Giriş</Text>
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
  },
  centerWrap: {
    flex: 1,
  },
  authScroll: {
    flex: 1,
    width: '100%',
  },
  authScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    position: 'relative',
    width: '100%',
    maxWidth: 420,
  },
  card: {
    gap: 12,
    width: '100%',
    borderRadius: 18,
    padding: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 8,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  logo: {
    width: '100%',
    height: 72,
    alignSelf: 'center',
    marginBottom: 14,
    resizeMode: 'contain',
  },
  backButton: {
    position: 'absolute',
    left: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    zIndex: 20,
  },
  backButtonText: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22,
    marginLeft: -1,
  },
  button: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  errorText: {
    color: '#D92D20',
    fontSize: 13,
  },
});

