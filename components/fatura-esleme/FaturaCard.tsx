import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatTrShortDate } from '@/components/ameliyat-operasyon/utils';
import {
  BORDER, CARD, invoiceBadgePalette, MUTED, PRIMARY,
  SUCCESS, SUCCESS_BG, SUCCESS_BORDER, TEXT,
} from './constants';
import type { FaturaRow } from './types';

type Props = {
  item: FaturaRow;
  onPress: (item: FaturaRow) => void;
  onPressEsleme: (item: FaturaRow) => void;
};

function formatAmount(v: number | null | undefined) {
  if (v == null) return '-';
  return v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
}

function formatRemaining(v: number) {
  return v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
}

export function FaturaCard({ item, onPress, onPressEsleme }: Props) {
  const p = invoiceBadgePalette(item.status);
  const hasEsleme = (item.eslemeSayisi ?? 0) > 0;

  const total = item.totalAmount ?? 0;
  const matched = item.expenseAmount ?? 0;
  const remaining = total - matched;
  const hasRemaining = total > 0 && remaining > 0.001;

  return (
    <Pressable onPress={() => onPress(item)} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <View style={styles.cardTop}>
        <View style={styles.cardTitleWrap}>
          <View style={styles.titleRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>{item.docNo || '—'}</Text>
            {hasRemaining ? (
              <View style={styles.remainingBadge}>
                <MaterialIcons name="schedule" size={10} color="#92400E" />
                <Text style={styles.remainingBadgeText}>
                  {formatRemaining(remaining)} eksik
                </Text>
              </View>
            ) : null}
          </View>
          {item.patientName ? (
            <Text style={styles.cardSub} numberOfLines={1}>{item.patientName}</Text>
          ) : null}
        </View>
        <View style={styles.badges}>
          {hasEsleme ? (
            <View style={[styles.badge, { backgroundColor: SUCCESS_BG, borderColor: SUCCESS_BORDER }]}>
              <MaterialIcons name="link" size={12} color={SUCCESS} />
              <Text style={[styles.badgeText, { color: SUCCESS }]}>{item.eslemeSayisi}</Text>
            </View>
          ) : null}
          <View style={[styles.badge, { backgroundColor: p.bg, borderColor: p.border }]}>
            <Text style={[styles.badgeText, { color: p.text }]}>{item.statusLabel}</Text>
          </View>
        </View>
      </View>

      <View style={styles.grid}>
        <View style={styles.kv}>
          <Text style={styles.k}>Belge Tarihi</Text>
          <Text style={styles.v} numberOfLines={1}>
            {item.docDate ? formatTrShortDate(item.docDate) : '—'}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Hastane</Text>
          <Text style={styles.v} numberOfLines={1}>{item.hospitalName || '—'}</Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Tutar</Text>
          <Text style={styles.v} numberOfLines={1}>{formatAmount(item.totalAmount)}</Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Eşleşen</Text>
          <Text style={[styles.v, hasEsleme && { color: SUCCESS }]} numberOfLines={1}>
            {formatAmount(item.expenseAmount)}
          </Text>
        </View>
        {item.tenderNo ? (
          <View style={styles.kv}>
            <Text style={styles.k}>İhale No</Text>
            <Text style={styles.v} numberOfLines={1}>{item.tenderNo}</Text>
          </View>
        ) : null}
        {item.note ? (
          <View style={styles.kv}>
            <Text style={styles.k}>Açıklama</Text>
            <Text style={styles.v} numberOfLines={1}>{item.note}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Pressable
          onPress={(e) => { e.stopPropagation?.(); onPressEsleme(item); }}
          style={({ pressed }) => [styles.footerAction, pressed && { opacity: 0.7 }]}
          hitSlop={8}>
          <MaterialIcons name="medical-services" size={14} color={PRIMARY} />
          <Text style={styles.footerActionText}>Ameliyat Eşle</Text>
          <MaterialIcons name="chevron-right" size={18} color={MUTED} />
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16, borderWidth: 1, borderColor: BORDER,
    backgroundColor: CARD, padding: 14,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  cardTitleWrap: { flex: 1, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardTitle: { color: TEXT, fontSize: 15, fontWeight: '900' },
  cardSub: { color: MUTED, fontSize: 12, fontWeight: '600' },
  remainingBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 7, paddingVertical: 3,
    borderRadius: 999, borderWidth: 1,
    backgroundColor: '#FFFBEB', borderColor: '#FDE68A',
  },
  remainingBadgeText: { color: '#92400E', fontSize: 10, fontWeight: '900' },
  badges: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', flexShrink: 0 },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 9, paddingVertical: 5,
    borderRadius: 999, borderWidth: 1,
  },
  badgeText: { fontSize: 10, fontWeight: '900' },
  grid: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kv: { width: '47%' },
  k: { color: MUTED, fontSize: 11, fontWeight: '800' },
  v: { color: TEXT, fontSize: 13, marginTop: 2, fontWeight: '700' },
  footer: {
    marginTop: 12, paddingTop: 10,
    borderTopWidth: 1, borderTopColor: BORDER,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 10,
  },
  footerFlags: { flexDirection: 'row', gap: 8 },
  flag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flagText: { fontSize: 11, fontWeight: '700' },
  footerAction: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  footerActionText: { color: PRIMARY, fontSize: 12, fontWeight: '800' },
});
