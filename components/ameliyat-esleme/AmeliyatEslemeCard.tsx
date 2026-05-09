import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { badgePalette, formatTrShortDate } from '@/components/ameliyat-operasyon/utils';
import { BORDER, CARD, MUTED, PRIMARY, SUCCESS, SUCCESS_BG, SUCCESS_BORDER, TEXT } from './constants';
import type { EslemeAmeliyatRow } from './types';

type Props = {
  item: EslemeAmeliyatRow;
  onPress: (item: EslemeAmeliyatRow) => void;
};

export function AmeliyatEslemeCard({ item, onPress }: Props) {
  const p = badgePalette(item.statusCode);
  const hasEsleme = (item.eslemeSayisi ?? 0) > 0;

  return (
    <Pressable onPress={() => onPress(item)} style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.hastane}
          </Text>
          <Text style={styles.cardSub} numberOfLines={1}>
            {item.hastaAdi} {item.hastaSoyad}
            {item.hastaTckn ? ` · ${item.hastaTckn}` : ''}
          </Text>
        </View>
        <View style={styles.badges}>
          {hasEsleme ? (
            <View style={[styles.badge, { backgroundColor: SUCCESS_BG, borderColor: SUCCESS_BORDER }]}>
              <MaterialIcons name="link" size={12} color={SUCCESS} />
              <Text style={[styles.badgeText, { color: SUCCESS }]}>{item.eslemeSayisi}</Text>
            </View>
          ) : null}
          <View style={[styles.badge, { backgroundColor: p.bg, borderColor: p.border }]}>
            <Text style={[styles.badgeText, { color: p.text }]}>{item.durum}</Text>
          </View>
        </View>
      </View>

      <View style={styles.grid}>
        <View style={styles.kv}>
          <Text style={styles.k}>Belge No</Text>
          <Text style={styles.v} numberOfLines={1}>{item.belgeNo || '-'}</Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Planlanan</Text>
          <Text style={styles.v} numberOfLines={1}>
            {item.planlananTarih ? formatTrShortDate(item.planlananTarih) : '-'}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Başlangıç</Text>
          <Text style={styles.v} numberOfLines={1}>
            {item.baslangicTarihi ? formatTrShortDate(item.baslangicTarihi) : '-'}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Bitiş</Text>
          <Text style={styles.v} numberOfLines={1}>
            {item.bitisTarihi ? formatTrShortDate(item.bitisTarihi) : '-'}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.footerAction}>
          <MaterialIcons name="receipt-long" size={14} color={PRIMARY} />
          <Text style={styles.footerActionText}>Fatura Eşle</Text>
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
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  cardTitleWrap: { flex: 1 },
  cardTitle: { color: TEXT, fontSize: 15, fontWeight: '900' },
  cardSub: { color: MUTED, fontSize: 12, marginTop: 3, fontWeight: '600' },
  badges: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', flexShrink: 0 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  badgeText: { color: '#1F2F55', fontSize: 10, fontWeight: '900' },
  grid: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kv: { width: '47%' },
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
