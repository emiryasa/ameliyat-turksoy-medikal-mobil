import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/ameliyat-operasyon/constants';

import type { RoleOption, UserFormDraft } from './types';

type Props = {
  visible: boolean;
  onClose: () => void;
  editing: boolean;
  form: UserFormDraft;
  setForm: React.Dispatch<React.SetStateAction<UserFormDraft>>;
  saving: boolean;
  onSave: () => void;
  roles: RoleOption[];
};

function toggleRoleId(roleIds: number[], id: number): number[] {
  if (roleIds.includes(id)) return roleIds.filter((x) => x !== id);
  return [...roleIds, id];
}

export function UserFormSheet({
  visible,
  onClose,
  editing,
  form,
  setForm,
  saving,
  onSave,
  roles,
}: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'}
      onRequestClose={() => {
        if (!saving) onClose();
      }}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}>
        <Pressable style={styles.backdrop} disabled={saving} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Pressable
              onPress={onClose}
              disabled={saving}
              style={styles.sheetBackBtn}
              accessibilityRole="button">
              <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
            </Pressable>
            <Text style={styles.sheetTitle}>{editing ? 'Kullanıcı düzenle' : 'Yeni kullanıcı'}</Text>
            <View style={styles.sheetHeaderSide} />
          </View>

          <ScrollView
            style={styles.form}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
            <Text style={styles.sectionHeader}>Profil</Text>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="badge" size={18} color={MUTED} />
              <TextInput
                value={form.userName}
                editable={!editing}
                onChangeText={(v) => setForm((p) => ({ ...p, userName: v }))}
                placeholder="Kullanıcı adı *"
                placeholderTextColor={MUTED}
                style={styles.inputFlex}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
            <View style={styles.formRow}>
              <View style={[styles.inputWithIcon, styles.inputHalf]}>
                <MaterialIcons name="person-outline" size={18} color={MUTED} />
                <TextInput
                  value={form.firstName}
                  onChangeText={(v) => setForm((p) => ({ ...p, firstName: v }))}
                  placeholder="İlk ad"
                  placeholderTextColor={MUTED}
                  style={styles.inputFlex}
                />
              </View>
              <View style={[styles.inputWithIcon, styles.inputHalf]}>
                <MaterialIcons name="person-outline" size={18} color={MUTED} />
                <TextInput
                  value={form.lastName}
                  onChangeText={(v) => setForm((p) => ({ ...p, lastName: v }))}
                  placeholder="Soyad"
                  placeholderTextColor={MUTED}
                  style={styles.inputFlex}
                />
              </View>
            </View>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="mail-outline" size={18} color={MUTED} />
              <TextInput
                value={form.email}
                onChangeText={(v) => setForm((p) => ({ ...p, email: v }))}
                placeholder="E-posta"
                placeholderTextColor={MUTED}
                style={styles.inputFlex}
                autoCapitalize="none"
                keyboardType="email-address"
                autoCorrect={false}
              />
            </View>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="work-outline" size={18} color={MUTED} />
              <TextInput
                value={form.title}
                onChangeText={(v) => setForm((p) => ({ ...p, title: v }))}
                placeholder="Ünvan"
                placeholderTextColor={MUTED}
                style={styles.inputFlex}
              />
            </View>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="translate" size={18} color={MUTED} />
              <TextInput
                value={form.defaultLanguage}
                onChangeText={(v) => setForm((p) => ({ ...p, defaultLanguage: v }))}
                placeholder="Varsayılan dil"
                placeholderTextColor={MUTED}
                style={styles.inputFlex}
              />
            </View>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="phone-android" size={18} color={MUTED} />
              <TextInput
                value={form.phone}
                onChangeText={(v) => setForm((p) => ({ ...p, phone: v }))}
                placeholder="Telefon"
                placeholderTextColor={MUTED}
                style={styles.inputFlex}
                keyboardType="phone-pad"
              />
            </View>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="public" size={18} color={MUTED} />
              <TextInput
                value={form.country}
                onChangeText={(v) => setForm((p) => ({ ...p, country: v }))}
                placeholder="Ülke"
                placeholderTextColor={MUTED}
                style={styles.inputFlex}
              />
            </View>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="apartment" size={18} color={MUTED} />
              <TextInput
                value={form.company}
                onChangeText={(v) => setForm((p) => ({ ...p, company: v }))}
                placeholder="Şirket"
                placeholderTextColor={MUTED}
                style={styles.inputFlex}
              />
            </View>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="storefront" size={18} color={MUTED} />
              <TextInput
                value={form.defaultFirmId}
                onChangeText={(v) => setForm((p) => ({ ...p, defaultFirmId: v }))}
                placeholder="Varsayılan firma (kimlik)"
                placeholderTextColor={MUTED}
                style={styles.inputFlex}
                keyboardType="number-pad"
              />
            </View>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="notes" size={18} color={MUTED} />
              <TextInput
                value={form.about}
                onChangeText={(v) => setForm((p) => ({ ...p, about: v }))}
                placeholder="Hakkımda"
                placeholderTextColor={MUTED}
                style={[styles.inputFlex, styles.inputMultiline]}
                multiline
              />
            </View>

            <Text style={styles.sectionHeader}>Roller</Text>
            {roles.map((r) => {
              const checked = form.roleIds.includes(r.id);
              return (
                <Pressable
                  key={r.id}
                  onPress={() => setForm((p) => ({ ...p, roleIds: toggleRoleId(p.roleIds, r.id) }))}
                  style={[styles.roleRow, checked ? styles.roleRowOn : null]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}>
                  <MaterialIcons
                    name={checked ? 'check-box' : 'check-box-outline-blank'}
                    size={22}
                    color={checked ? PRIMARY : MUTED}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.roleLabel}>{r.label}</Text>
                    <Text style={styles.roleMeta} numberOfLines={1}>
                      {r.code} · #{r.id}
                    </Text>
                  </View>
                </Pressable>
              );
            })}

            <Text style={styles.sectionHeader}>Seçenekler</Text>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Etkinleştirilmiş</Text>
              <Switch
                value={form.enabled}
                onValueChange={(v) => setForm((p) => ({ ...p, enabled: v }))}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Entegrasyon kullanıcısı</Text>
              <Switch
                value={form.integrationUser}
                onValueChange={(v) => setForm((p) => ({ ...p, integrationUser: v }))}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Ticari iletişim izni</Text>
              <Switch
                value={form.commercialComm}
                onValueChange={(v) => setForm((p) => ({ ...p, commercialComm: v }))}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Parola değiştirmeye zorla</Text>
              <Switch
                value={form.forcePasswordChange}
                onValueChange={(v) => setForm((p) => ({ ...p, forcePasswordChange: v }))}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>E-posta doğrulandı</Text>
              <Switch
                value={form.emailVerified}
                onValueChange={(v) => setForm((p) => ({ ...p, emailVerified: v }))}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Telefon doğrulandı</Text>
              <Switch
                value={form.phoneVerified}
                onValueChange={(v) => setForm((p) => ({ ...p, phoneVerified: v }))}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Parola doğrulandı</Text>
              <Switch
                value={form.passwordVerified}
                onValueChange={(v) => setForm((p) => ({ ...p, passwordVerified: v }))}
              />
            </View>

            <View style={styles.sheetActions}>
              <Pressable
                onPress={onClose}
                disabled={saving}
                style={[styles.sheetBtn, styles.sheetBtnGhost]}
                accessibilityRole="button">
                <Text style={styles.sheetBtnGhostText}>İptal</Text>
              </Pressable>
              <Pressable
                onPress={onSave}
                disabled={saving}
                style={[styles.sheetBtn, styles.sheetBtnPrimary, saving ? styles.sheetBtnDisabled : null]}>
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.sheetBtnPrimaryText}>Kaydet</Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  keyboardAvoid: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: CARD,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: '92%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: BORDER,
    marginBottom: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sheetBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetHeaderSide: { width: 36 },
  sheetTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  form: { flexGrow: 0 },
  formContent: { gap: 10, paddingBottom: 8 },
  formRow: { flexDirection: 'row', gap: 10 },
  inputHalf: { flex: 1 },
  sectionHeader: { marginTop: 6, color: TEXT, fontSize: 13, fontWeight: '900' },
  inputWithIcon: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputFlex: {
    flex: 1,
    color: TEXT,
    fontSize: 14,
    paddingVertical: 10,
    fontWeight: '700',
  },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  roleRowOn: { borderColor: PRIMARY, backgroundColor: '#F8FAFF' },
  roleLabel: { color: TEXT, fontSize: 14, fontWeight: '800' },
  roleMeta: { color: MUTED, fontSize: 11, marginTop: 2, fontWeight: '600' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingVertical: 6,
    gap: 12,
  },
  switchLabel: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '700' },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  sheetBtn: { flex: 1, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sheetBtnGhost: { borderWidth: 1, borderColor: BORDER, backgroundColor: 'transparent' },
  sheetBtnGhostText: { color: MUTED, fontSize: 14, fontWeight: '800' },
  sheetBtnPrimary: { backgroundColor: PRIMARY },
  sheetBtnPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  sheetBtnDisabled: { opacity: 0.7 },
});
