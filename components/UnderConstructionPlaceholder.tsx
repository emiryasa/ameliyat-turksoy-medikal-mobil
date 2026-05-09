import { BG, MUTED, TEXT } from '@/components/fatura-esleme/constants';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  /** Opsiyonel kısa başlık (ör. ekran adı) */
  title?: string;
};

export function UnderConstructionPlaceholder({ title }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.container}>
        <View style={styles.iconWrap}>
          <MaterialIcons name="construction" size={80} color={MUTED} />
        </View>
        {title ? <Text style={styles.title}>{title}</Text> : null}
        <Text style={styles.message}>Bu sayfa yapım aşamasındadır.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  container: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconWrap: {
    marginBottom: 20,
    opacity: 0.9,
  },
  title: {
    color: TEXT,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  message: {
    color: MUTED,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 22,
  },
});
