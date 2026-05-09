import { BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { MedItemGroupRow } from './types';

type Props = {
  item: MedItemGroupRow;
  onPress: () => void;
};

export function MedItemGroupCard({ item, onPress }: Props) {
  const name = item.name.trim() || '—';
  const code = item.code.trim() || '—';
  const active = item.isActive;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${active ? 'aktif' : 'pasif'}, düzenle`}>
      <View style={styles.topRow}>
        <View style={styles.grid}>
          <View style={styles.kv}>
            <Text style={styles.k}>Kod</Text>
            <Text style={styles.v} numberOfLines={2}>
              {code}
            </Text>
          </View>
          <View style={styles.kv}>
            <Text style={styles.k}>Ad</Text>
            <Text style={styles.v} numberOfLines={2}>
              {name}
            </Text>
          </View>
        </View>
        <View style={[styles.badge, active ? styles.badgeOn : styles.badgeOff]}>
          <Text style={[styles.badgeText, active ? styles.badgeTextOn : styles.badgeTextOff]}>
            {active ? 'Aktif' : 'Pasif'}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.footerAction}>
          <MaterialIcons name="edit" size={14} color={PRIMARY} />
          <Text style={styles.footerActionText}>Düzenle</Text>
        </View>
        <MaterialIcons name="chevron-right" size={18} color={MUTED} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    padding: 14,
  },
  cardPressed: { opacity: 0.92 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  grid: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kv: { width: '47%' },
  k: { color: MUTED, fontSize: 11, fontWeight: '800' },
  v: { color: TEXT, fontSize: 13, marginTop: 2, fontWeight: '700' },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeOn: { backgroundColor: 'rgba(34,197,94,0.12)', borderColor: 'rgba(34,197,94,0.35)' },
  badgeOff: { backgroundColor: '#F4F4F5', borderColor: BORDER },
  badgeText: { fontSize: 11, fontWeight: '800' },
  badgeTextOn: { color: '#15803D' },
  badgeTextOff: { color: MUTED },
  footer: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerActionText: { color: PRIMARY, fontSize: 13, fontWeight: '800' },
});
