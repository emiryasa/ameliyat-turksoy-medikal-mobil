import { BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { doctorTitleLabel } from './constants';
import type { MedDoctorRow } from './types';

type Props = {
  item: MedDoctorRow;
  onPress: () => void;
};

export function MedDoctorCard({ item, onPress }: Props) {
  const fullName = `${item.firstName} ${item.lastName}`.trim() || '—';
  const code = item.code.trim() || '—';
  const hospital = item.hospitalName.trim() || '—';
  const titleStr = doctorTitleLabel(item.title);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${fullName}, düzenle`}>
      <View style={styles.cardTop}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {fullName}
          </Text>
          <Text style={styles.cardSub} numberOfLines={1}>
            {code}
          </Text>
        </View>
        <View
          style={[
            styles.badge,
            item.isActive ? styles.badgeOn : styles.badgeOff,
          ]}>
          <Text
            style={[
              styles.badgeText,
              item.isActive ? styles.badgeTextOn : styles.badgeTextOff,
            ]}>
            {item.isActive ? 'Aktif' : 'Pasif'}
          </Text>
        </View>
      </View>

      <View style={styles.grid}>
        <View style={styles.kv}>
          <Text style={styles.k}>Ünvan</Text>
          <Text style={styles.v} numberOfLines={1}>
            {titleStr}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Hastane</Text>
          <Text style={styles.v} numberOfLines={2}>
            {hospital}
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
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleWrap: { flex: 1, minWidth: 0 },
  cardTitle: { color: TEXT, fontSize: 15, fontWeight: '900' },
  cardSub: { color: MUTED, fontSize: 12, marginTop: 3, fontWeight: '600' },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    flexShrink: 0,
  },
  badgeOn: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  badgeOff: { backgroundColor: '#F8FAFC', borderColor: BORDER },
  badgeText: { fontSize: 10, fontWeight: '900' },
  badgeTextOn: { color: '#15803D' },
  badgeTextOff: { color: MUTED },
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
