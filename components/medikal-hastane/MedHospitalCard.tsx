import { BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { hospitalTypeLabel } from './constants';
import type { MedHospitalRow } from './types';

type Props = {
  item: MedHospitalRow;
  onPress: () => void;
};

export function MedHospitalCard({ item, onPress }: Props) {
  const loc =
    [item.city, item.district].filter(Boolean).join(' / ') || '—';
  const title = item.name.trim() || item.shortName || `Kayıt #${item.id}`;
  const typeLabel = hospitalTypeLabel(item.type);
  const typeDisplay = typeLabel !== '—' ? typeLabel : '-';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${title}, düzenlemek için aç`}>
      <View style={styles.cardTop}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.cardSub} numberOfLines={1}>
            {[item.code, item.shortName].filter(Boolean).join(' · ') || '—'}
          </Text>
        </View>
        <View style={styles.badges}>
          <View
            style={[
              styles.badge,
              item.isActive ? styles.badgeActive : styles.badgeInactive,
            ]}>
            <Text
              style={[
                styles.badgeText,
                item.isActive ? styles.badgeTextActive : styles.badgeTextInactive,
              ]}>
              {item.isActive ? 'Aktif' : 'Pasif'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.grid}>
        <View style={styles.kv}>
          <Text style={styles.k}>Konum</Text>
          <Text style={styles.v} numberOfLines={2}>
            {loc}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Tip</Text>
          <Text style={styles.v} numberOfLines={1}>
            {typeDisplay}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Firma</Text>
          <Text style={styles.v} numberOfLines={1}>
            {item.firmName.trim() || '—'}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Bölge</Text>
          <Text style={styles.v} numberOfLines={1}>
            {item.zoneName.trim() || '—'}
          </Text>
        </View>
      </View>

      {item.address.trim() ? (
        <Text style={styles.addressNote} numberOfLines={2}>
          {item.address.trim()}
        </Text>
      ) : null}

      {item.email.trim() ? (
        <Text style={styles.emailNote} numberOfLines={1}>
          {item.email.trim()}
        </Text>
      ) : null}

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
  badges: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', flexShrink: 0 },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeActive: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  badgeInactive: { backgroundColor: '#F8FAFC', borderColor: BORDER },
  badgeText: { fontSize: 10, fontWeight: '900' },
  badgeTextActive: { color: '#15803D' },
  badgeTextInactive: { color: MUTED },
  grid: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kv: { width: '47%' },
  k: { color: MUTED, fontSize: 11, fontWeight: '800' },
  v: { color: TEXT, fontSize: 13, marginTop: 2, fontWeight: '700' },
  addressNote: {
    marginTop: 8,
    color: MUTED,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  emailNote: {
    marginTop: 6,
    color: MUTED,
    fontSize: 12,
    fontWeight: '600',
  },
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
