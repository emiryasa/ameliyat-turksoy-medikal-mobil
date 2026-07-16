import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BORDER, CARD, MUTED, PRIMARY, TEXT } from './constants';
import type { TeslimFormRow } from './types';

type Props = {
  item: TeslimFormRow;
  onPress: (item: TeslimFormRow) => void;
};

function formatDocDate(d: Date | null) {
  if (!d) return '—';
  return format(d, 'd MMM yyyy EEE', { locale: tr });
}

export function TeslimFormCard({ item, onPress }: Props) {
  return (
    <Pressable
      onPress={() => onPress(item)}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.88 }]}>
      <View style={styles.top}>
        <View style={styles.titleBlock}>
          <Text style={styles.docDate}>{formatDocDate(item.docDate)}</Text>
          <Text style={styles.idLine}>Belge No · {item.id}</Text>
        </View>
        <View
          style={[
            styles.approvedPill,
            item.isApproved ? styles.approvedYes : styles.approvedNo,
          ]}>
          <MaterialIcons
            name={item.isApproved ? 'check-circle' : 'cancel'}
            size={14}
            color={item.isApproved ? '#15803D' : '#64748B'}
          />
          <Text style={[styles.approvedText, item.isApproved ? styles.approvedTextYes : styles.approvedTextNo]}>
            {item.isApproved ? 'Teslim edildi' : 'Teslim edilmedi'}
          </Text>
        </View>
      </View>

      <View style={styles.grid}>
        <View style={styles.kv}>
          <Text style={styles.k}>Teslim alan</Text>
          <Text style={styles.v} numberOfLines={2}>
            {item.consignee || '—'}
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.k}>Teslim eden</Text>
          <Text style={styles.v} numberOfLines={2}>
            {item.consigner || '—'}
          </Text>
        </View>
        {item.tenderNo ? (
          <View style={styles.kv}>
            <Text style={styles.k}>İhale no</Text>
            <Text style={styles.v} numberOfLines={1}>
              {item.tenderNo}
            </Text>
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
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 14,
    gap: 12,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleBlock: { flex: 1, gap: 4 },
  docDate: { color: TEXT, fontSize: 15, fontWeight: '900' },
  idLine: { color: MUTED, fontSize: 12, fontWeight: '700' },
  approvedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  approvedYes: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  approvedNo: { backgroundColor: '#F8FAFC', borderColor: BORDER },
  approvedText: { fontSize: 12, fontWeight: '800' },
  approvedTextYes: { color: '#15803D' },
  approvedTextNo: { color: MUTED },
  grid: { gap: 10 },
  kv: { gap: 3 },
  k: { color: MUTED, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.3 },
  v: { color: TEXT, fontSize: 14, fontWeight: '700' },
  footer: {
    marginTop: 2,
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
