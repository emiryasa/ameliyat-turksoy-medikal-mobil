import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/ameliyat-operasyon/constants';

import type { UserRow } from './types';

type Props = {
  item: UserRow;
  onPress: (item: UserRow) => void;
};

export function UserCard({ item, onPress }: Props) {
  const badge = item.enabled
    ? { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46' }
    : { bg: '#F3F4F6', border: BORDER, text: MUTED };
  const titleText = item.userName.trim() || item.email || '—';
  const subName = [item.firstName, item.lastName].filter(Boolean).join(' ').trim();
  return (
    <Pressable
      onPress={() => onPress(item)}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${titleText}, düzenle`}>
      <View style={styles.cardTop}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {titleText}
          </Text>
          <Text style={styles.cardSub} numberOfLines={1}>
            {subName || item.email || '—'}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
          <Text style={[styles.badgeText, { color: badge.text }]}>
            {item.enabled ? 'Evet' : 'Hayır'}
          </Text>
        </View>
      </View>

      <View style={styles.grid}>
        <View style={styles.kv}>
          <Text style={styles.k}>İlk ad</Text>
          <Text style={styles.v} numberOfLines={1}>
            {item.firstName || '—'}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Soyad</Text>
          <Text style={styles.v} numberOfLines={1}>
            {item.lastName ? item.lastName.toLocaleUpperCase('tr-TR') : '—'}
          </Text>
        </View>
        <View style={styles.kvWide}>
          <Text style={styles.k}>E-posta</Text>
          <Text style={styles.v} numberOfLines={2}>
            {item.email || '—'}
          </Text>
        </View>
        <View style={styles.kvWide}>
          <Text style={styles.k}>Roller</Text>
          <Text style={styles.v} numberOfLines={2}>
            {item.rolesLabel}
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
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  cardTitleWrap: { flex: 1 },
  cardTitle: { color: TEXT, fontSize: 16, fontWeight: '900' },
  cardSub: { color: MUTED, fontSize: 12, marginTop: 3 },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: { fontSize: 11, fontWeight: '900' },
  grid: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kv: { width: '47%' },
  kvWide: { width: '100%' },
  k: { color: MUTED, fontSize: 11, fontWeight: '800' },
  v: { color: TEXT, fontSize: 13, marginTop: 2, fontWeight: '700' },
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
