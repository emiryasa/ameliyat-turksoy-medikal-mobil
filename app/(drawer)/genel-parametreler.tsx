import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import { useGenelParametreler } from '@/components/genel-parametreler/useGenelParametreler';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const EMAIL_BAR_BG = '#E3F2FD';

export default function GenelParametreler() {
  const {
    loading,
    refreshing,
    saving,
    error,
    emails,
    draftEmails,
    editMode,
    newEmail,
    setNewEmail,
    onRefresh,
    enterEdit,
    cancelEdit,
    addDraftEmail,
    removeDraftAt,
    save,
  } = useGenelParametreler();

  const displayString = emails.join(';');

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
          <Text style={styles.hint}>Yükleniyor...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />
          }
          keyboardShouldPersistTaps="handled">
          <Text style={styles.fieldLabel}>EmailRecepient</Text>

          {error ? (
            <View style={styles.errorBox}>
              <MaterialIcons name="error-outline" size={20} color="#B91C1C" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {!editMode ? (
            <>
              <View style={styles.emailBar}>
                <Text style={styles.emailBarText}>
                  {displayString.length > 0 ? displayString : '—'}
                </Text>
              </View>
              <Pressable
                onPress={enterEdit}
                disabled={loading}
                style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.88 }]}
                accessibilityRole="button"
                accessibilityLabel="Düzenle">
                <MaterialIcons name="edit" size={20} color={PRIMARY} />
                <Text style={styles.editBtnText}>Düzenle</Text>
              </Pressable>
            </>
          ) : (
            <View style={styles.editBlock}>
              {draftEmails.length === 0 ? (
                <Text style={styles.emptyHint}>Henüz e-posta yok. Aşağıdan ekleyin.</Text>
              ) : (
                draftEmails.map((em, index) => (
                  <View key={`${em}-${index}`} style={styles.emailRow}>
                    <Text style={styles.emailRowText} numberOfLines={2}>
                      {em}
                    </Text>
                    <Pressable
                      onPress={() => removeDraftAt(index)}
                      style={styles.removeBtn}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Kaldır">
                      <MaterialIcons name="remove-circle-outline" size={20} color={MUTED} />
                    </Pressable>
                  </View>
                ))
              )}

              <View style={styles.addRow}>
                <TextInput
                  value={newEmail}
                  onChangeText={setNewEmail}
                  placeholder="ornek@firma.com"
                  placeholderTextColor={MUTED}
                  style={styles.addInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  onSubmitEditing={addDraftEmail}
                />
                <Pressable
                  onPress={addDraftEmail}
                  style={styles.addBtn}
                  accessibilityRole="button"
                  accessibilityLabel="E-posta ekle">
                  <MaterialIcons name="add" size={22} color="#FFFFFF" />
                </Pressable>
              </View>

              <View style={styles.editActions}>
                <Pressable
                  onPress={cancelEdit}
                  disabled={saving}
                  style={[styles.actionBtn, styles.actionBtnGhost]}
                  accessibilityRole="button"
                  accessibilityLabel="İptal">
                  <Text style={styles.actionBtnGhostText}>İptal</Text>
                </Pressable>
                <Pressable
                  onPress={save}
                  disabled={saving}
                  style={[styles.actionBtn, styles.actionBtnPrimary]}
                  accessibilityRole="button"
                  accessibilityLabel="Kaydet">
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.actionBtnPrimaryText}>Kaydet</Text>
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 32 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: MUTED,
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  emailBar: {
    backgroundColor: EMAIL_BAR_BG,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#BBDEFB',
    paddingVertical: 14,
    paddingHorizontal: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  emailBarText: {
    color: TEXT,
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  editBtnText: { color: PRIMARY, fontSize: 15, fontWeight: '800' },
  editBlock: { gap: 10 },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: EMAIL_BAR_BG,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#BBDEFB',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  emailRowText: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '500' },
  removeBtn: { padding: 4 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  addInput: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    fontSize: 14,
    color: TEXT,
    fontWeight: '600',
  },
  addBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnGhost: { borderWidth: 1, borderColor: BORDER, backgroundColor: 'transparent' },
  actionBtnGhostText: { color: MUTED, fontSize: 15, fontWeight: '800' },
  actionBtnPrimary: { backgroundColor: PRIMARY },
  actionBtnPrimaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  emptyHint: { color: MUTED, fontSize: 13, fontStyle: 'italic' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  hint: { color: MUTED, fontSize: 13, fontWeight: '600' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    marginBottom: 12,
  },
  errorText: { flex: 1, color: '#B91C1C', fontSize: 13, fontWeight: '600' },
});
