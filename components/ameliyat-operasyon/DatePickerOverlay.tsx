import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BORDER, CARD, MUTED, PRIMARY } from './constants';
import type { FormPickerKey } from './types';
import { formatIsoDateInput, formatTimeHHmm, mergeDatePart, mergeTimePart, parseIsoDateInput } from './utils';

type Props = {
  formPicker: { key: FormPickerKey; value: Date } | null;
  setFormPicker: React.Dispatch<React.SetStateAction<{ key: FormPickerKey; value: Date } | null>>;
  onConfirm: (key: FormPickerKey, value: Date) => void;
};

export function DatePickerOverlay({ formPicker, setFormPicker, onConfirm }: Props) {
  const insets = useSafeAreaInsets();
  if (!formPicker || Platform.OS === 'android') return null;

  const isTime = formPicker.key.endsWith('Time');

  return (
    <View style={[styles.overlayPicker, { paddingBottom: 8 + insets.bottom }]}>
      <View style={styles.overlayHeader}>
        <Pressable onPress={() => setFormPicker(null)} style={styles.overlayBackBtn} accessibilityRole="button">
          <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
        </Pressable>
        <Text style={styles.overlayTitle}>{isTime ? 'Saat Seç' : 'Tarih Seç'}</Text>
        <Pressable
          onPress={() => {
            onConfirm(formPicker.key, formPicker.value);
            setFormPicker(null);
          }}
          style={styles.iosPickerBtn}>
          <Text style={[styles.iosPickerBtnText, styles.iosPickerBtnTextPrimary]}>Seç</Text>
        </Pressable>
      </View>

      {Platform.OS === 'web' ? (
        <View style={styles.webDateWrap}>
          {isTime ? (
            <>
              <TextInput
                value={formatTimeHHmm(formPicker.value)}
                onChangeText={(v) => {
                  const m = v.trim().match(/^(\d{1,2}):(\d{2})$/);
                  if (!m) return;
                  const hh = Number(m[1]);
                  const mm = Number(m[2]);
                  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return;
                  const next = new Date(formPicker.value);
                  next.setHours(hh, mm, 0, 0);
                  setFormPicker((p) => (p ? { ...p, value: next } : p));
                }}
                placeholder="HH:mm"
                placeholderTextColor={MUTED}
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.webDateHint}>Format: HH:mm</Text>
            </>
          ) : (
            <>
              <TextInput
                value={formatIsoDateInput(formPicker.value)}
                onChangeText={(v) => {
                  const next = parseIsoDateInput(v);
                  if (next) setFormPicker((p) => (p ? { ...p, value: next } : p));
                }}
                placeholder="GG-AA-YYYY"
                placeholderTextColor={MUTED}
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.webDateHint}>Format: GG-AA-YYYY</Text>
            </>
          )}
        </View>
      ) : (
        <View style={{ alignItems: 'center', width: '100%' }}>
          <DateTimePicker
            value={formPicker.value}
            mode={isTime ? 'time' : 'date'}
            display="spinner"
            style={{ width: 320 }}
            onChange={(_e, selected) => {
              if (selected) setFormPicker((p) => (p ? { ...p, value: selected } : p));
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlayPicker: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    zIndex: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: BORDER,
    paddingBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 10,
  },
  overlayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: CARD,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  overlayBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayTitle: { color: '#0F172A', fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  iosPickerBtn: { paddingVertical: 4, paddingHorizontal: 6 },
  iosPickerBtnText: { color: MUTED, fontSize: 14, fontWeight: '900' },
  iosPickerBtnTextPrimary: { color: PRIMARY },
  webDateWrap: { padding: 12, gap: 8 },
  webDateHint: { color: MUTED, fontSize: 12, fontWeight: '800' },
  input: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#0F172A',
    fontSize: 14,
  },
});
