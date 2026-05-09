import { BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { EmployeeRow } from './types';

type Props = {
  item: EmployeeRow;
  onPress: () => void;
};

export function EmployeeCard({ item, onPress }: Props) {
  const code = item.code.trim() || '—';
  const fullName = `${item.firstName.trim()} ${item.lastName.trim()}`.trim() || '—';
  const userName = item.userName.trim() || '—';
  const email = item.userEmail.trim() || '—';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${fullName}, düzenle`}>
      <View style={styles.grid}>
        <View style={styles.kv}>
          <Text style={styles.k}>Kod</Text>
          <Text style={styles.v} numberOfLines={2}>
            {code}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Ad Soyad</Text>
          <Text style={styles.v} numberOfLines={2}>
            {fullName}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Kullanıcı adı</Text>
          <Text style={styles.v} numberOfLines={2}>
            {userName}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>E-posta</Text>
          <Text style={styles.v} numberOfLines={2}>
            {email}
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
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
