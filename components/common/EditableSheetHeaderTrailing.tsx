import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { PRIMARY } from '@/components/fatura-esleme/constants';

type Props = {
  showDelete: boolean;
  saving: boolean;
  deleting: boolean;
  saveDisabled?: boolean;
  onPressDelete: () => void;
  onPressSave: () => void;
};

/** Düzenleme sheet başlığında: sol çöp, sağ Kaydet — kaydet hep sağda. */
export function EditableSheetHeaderTrailing({
  showDelete,
  saving,
  deleting,
  saveDisabled,
  onPressDelete,
  onPressSave,
}: Props) {
  const busy = saving || deleting;

  return (
    <View style={styles.trailing}>
      {showDelete ? (
        <Pressable
          onPress={onPressDelete}
          disabled={busy}
          style={[styles.deleteBtn, busy && styles.btnDimmed]}
          accessibilityRole="button"
          accessibilityLabel="Sil">
          {deleting && !saving ? (
            <ActivityIndicator size="small" color="#DC2626" />
          ) : (
            <MaterialIcons name="delete-outline" size={20} color="#DC2626" />
          )}
        </Pressable>
      ) : null}
      <Pressable
        onPress={onPressSave}
        disabled={busy || saveDisabled}
        style={[styles.saveBtn, (busy || saveDisabled) && styles.btnDimmed]}
        accessibilityRole="button"
        accessibilityLabel="Kaydet">
        {saving ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Text style={styles.saveBtnText}>Kaydet</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    minWidth: 72,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  btnDimmed: { opacity: 0.5 },
});
