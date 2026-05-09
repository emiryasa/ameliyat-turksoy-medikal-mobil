import { BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { MedItemDefRow } from './types';

type Props = {
  item: MedItemDefRow;
  onPress: () => void;
};

export function MedItemDefCard({ item, onPress }: Props) {
  const name = item.name.trim() || '—';
  const groupName = item.groupName.trim() || '—';
  const groupCode = item.groupCode.trim() || '—';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${name}, düzenle`}>
      <View style={styles.row}>
        <View style={styles.kv}>
          <Text style={styles.k}>Ürün adı</Text>
          <Text style={styles.v} numberOfLines={3}>
            {name}
          </Text>
        </View>
        <View style={[styles.badge, item.isActive ? styles.badgeOn : styles.badgeOff]}>
          <Text style={[styles.badgeText, item.isActive ? styles.badgeTextOn : styles.badgeTextOff]}>
            {item.isActive ? 'Aktif' : 'Pasif'}
          </Text>
        </View>
      </View>
      <View style={styles.groupRow}>
        <View style={styles.kvHalf}>
          <Text style={styles.k}>Grup adı</Text>
          <Text style={styles.vSub} numberOfLines={2}>
            {groupName}
          </Text>
        </View>
        <View style={styles.kvHalf}>
          <Text style={styles.k}>Grup kodu</Text>
          <Text style={styles.vSub} numberOfLines={2}>
            {groupCode}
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
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  groupRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  kvHalf: { width: '47%', minWidth: 0 },
  kv: { flex: 1, minWidth: 0 },
  k: { color: MUTED, fontSize: 11, fontWeight: '800' },
  v: { color: TEXT, fontSize: 14, marginTop: 2, fontWeight: '800' },
  vSub: { color: TEXT, fontSize: 13, marginTop: 2, fontWeight: '600' },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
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
