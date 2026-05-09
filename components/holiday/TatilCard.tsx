import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/ameliyat-operasyon/constants';

import type { TatilHolidayRow } from './types';

type Props = {
  item: TatilHolidayRow;
  onPress: (item: TatilHolidayRow) => void;
};

function fmtNum(n: number | null, empty = '—'): string {
  return n == null ? empty : String(n);
}

export function TatilCard({ item, onPress }: Props) {
  const badge = item.isActive
    ? { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46' }
    : { bg: '#F3F4F6', border: BORDER, text: MUTED };
  const titleText = item.name.trim() ? item.name : item.holidayCode || '—';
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
            {[item.countryCode, item.countryName].filter(Boolean).join(' · ') || '—'}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
          <Text style={[styles.badgeText, { color: badge.text }]}>{item.isActive ? 'Aktif' : 'Pasif'}</Text>
        </View>
      </View>

      <View style={styles.grid}>
        <View style={styles.kv}>
          <Text style={styles.k}>Tatil kodu</Text>
          <Text style={styles.v} numberOfLines={1}>{item.holidayCode || '—'}</Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Ülke kodu</Text>
          <Text style={styles.v} numberOfLines={1}>{item.countryCode || '—'}</Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Haftanın günü</Text>
          <Text style={styles.v} numberOfLines={1}>{fmtNum(item.dayOfWeek)}</Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Ayın günü</Text>
          <Text style={styles.v} numberOfLines={1}>{fmtNum(item.dayOfMonth)}</Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Ay</Text>
          <Text style={styles.v} numberOfLines={1}>{fmtNum(item.month)}</Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Yıl</Text>
          <Text style={styles.v} numberOfLines={1}>{fmtNum(item.year)}</Text>
        </View>
        <View style={styles.kvWide}>
          <Text style={styles.k}>Bayraklar</Text>
          <Text style={styles.v} numberOfLines={2}>
            {[item.isHalfDay ? 'Yarım gün' : null, item.isSpecialDay ? 'Özel gün' : null]
              .filter(Boolean)
              .join(' · ') || '—'}
          </Text>
        </View>
        {item.description ? (
          <View style={styles.kvWide}>
            <Text style={styles.k}>Açıklama</Text>
            <Text style={styles.v} numberOfLines={3}>{item.description}</Text>
          </View>
        ) : null}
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
