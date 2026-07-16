import {
  BG,
  BORDER,
  CARD,
  MUTED,
  PRIMARY,
  TEXT,
} from '@/components/fatura-esleme/constants';
import { EditableSheetHeaderTrailing } from '@/components/common/EditableSheetHeaderTrailing';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { apiDeleteDataRow } from '@/utils/dataEntityDelete';
import { showErrorToast, showSuccessToast } from '@/utils/toast';

import {
  emptyEmployeeRow,
  type EmployeeRow,
  type EmployeeUpsertResponse,
  type UserListResponse,
} from './types';
import { mapEmployeeApiRow } from './usePersonel';

const NULL = '[[NULL]]';

type UserPickItem = {
  id: number;
  userName: string;
  fullName: string;
  firstName: string;
  lastName: string;
};

const USER_LIST_PAYLOAD = {
  Format: null as null,
  Filter: null as null,
  Sort: [{ Property: 'UserName', Descending: false }],
  Page: { Size: 100, Number: 1 },
};

type Props = {
  visible: boolean;
  mode: 'create' | 'edit';
  row: EmployeeRow | null;
  onClose: () => void;
  onSaved: (row: EmployeeRow) => void;
  onDeleted: (id: number) => void;
};

export function EmployeeDetailSheet({ visible, mode, row, onClose, onSaved, onDeleted }: Props) {
  const insets = useSafeAreaInsets();
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draft, setDraft] = useState<EmployeeRow | null>(null);

  const [userPickVisible, setUserPickVisible] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [userList, setUserList] = useState<UserPickItem[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const resp = await apiPostJson<UserListResponse>('/api/Data/User', USER_LIST_PAYLOAD);
      const data = resp?.Result?.Data ?? [];
      const next: UserPickItem[] = data
        .filter(
          (u) =>
            typeof u.Id === 'number' &&
            u.IsDeleted !== true &&
            u.Enabled !== false &&
            (u.UserName?.trim() ?? '') !== ''
        )
        .map((u) => ({
          id: u.Id as number,
          userName: u.UserName ?? '',
          fullName: (u.FullName ?? `${u.FirstName ?? ''} ${u.LastName ?? ''}`).trim() || '—',
          firstName: u.FirstName ?? '',
          lastName: u.LastName ?? '',
        }));
      setUserList(next);
    } catch {
      setUserList([]);
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      setUserPickVisible(false);
      setUserQuery('');
      return;
    }
    void loadUsers();
  }, [visible, loadUsers]);

  useEffect(() => {
    if (!visible) return;
    if (mode === 'create') {
      setDraft(emptyEmployeeRow());
      return;
    }
    if (row) setDraft({ ...row });
  }, [visible, mode, row]);

  function rowMerge(prev: EmployeeRow | null): EmployeeRow {
    if (prev) return prev;
    if (mode === 'create') return emptyEmployeeRow();
    return row!;
  }

  function applyUser(u: UserPickItem) {
    setDraft((p) => ({
      ...rowMerge(p),
      userId: u.id,
      userName: u.userName,
      firstName: u.firstName || rowMerge(p).firstName,
      lastName: u.lastName || rowMerge(p).lastName,
    }));
    setUserPickVisible(false);
    setUserQuery('');
  }

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase().replace(/ı/g, 'i').replace(/İ/g, 'i');
    if (!q) return userList;
    return userList.filter(
      (u) =>
        u.userName.toLowerCase().replace(/ı/g, 'i').includes(q) ||
        u.fullName.toLowerCase().replace(/ı/g, 'i').includes(q) ||
        u.firstName.toLowerCase().replace(/ı/g, 'i').includes(q) ||
        u.lastName.toLowerCase().replace(/ı/g, 'i').includes(q)
    );
  }, [userList, userQuery]);

  function closeUserPick() {
    setUserPickVisible(false);
    setUserQuery('');
  }

  function requestCloseMain() {
    if (userPickVisible) {
      closeUserPick();
      return;
    }
    onClose();
  }

  async function executeDelete(recordId: number) {
    if (deleting || saving) return;
    setDeleting(true);
    try {
      await apiDeleteDataRow('Employee', recordId);
      onDeleted(recordId);
      showSuccessToast({ title: 'Silindi', message: 'Personel kaydı silindi.' });
      onClose();
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: 'Hata',
        message: e instanceof Error ? e.message : 'Silinemedi.',
      });
    } finally {
      setDeleting(false);
    }
  }

  function promptDelete() {
    if (mode !== 'edit' || !row) return;
    const label =
      `${row.code} ${row.firstName} ${row.lastName}`.trim() || `#${row.id}`;
    Alert.alert('Kaydı sil', `"${label}" kaydı kalıcı olarak silinecek. Emin misiniz?`, [
      { text: 'İptal', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => void executeDelete(row.id) },
    ]);
  }

  async function save() {
    const current = draft ?? (mode === 'create' ? emptyEmployeeRow() : row);
    if (!current || saving || deleting) return;

    if (current.userId == null || current.userId <= 0) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Kullanıcı seçin.' });
      return;
    }
    if (!current.code.trim() || !current.firstName.trim() || !current.lastName.trim()) {
      showErrorToast({
        title: 'Eksik bilgi',
        message: 'Kod, ad ve soyad zorunludur.',
      });
      return;
    }

    setSaving(true);
    try {
      if (mode === 'create') {
        const body = {
          Id: -1,
          UserId: current.userId,
          UserName: current.userName.trim() || NULL,
          Code: current.code.trim() || NULL,
          FirstName: current.firstName.trim() || NULL,
          LastName: current.lastName.trim() || NULL,
          UserEmail: NULL,
          SearchString: NULL,
          RowGuid: NULL,
          CreatedBy: NULL,
          CreatedAt: NULL,
          UpdatedBy: NULL,
          UpdatedAt: NULL,
        };
        const resp = await apiPostJson<EmployeeUpsertResponse>('/api/Data/Employee/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const raw = resp?.Result;
        const apiRow = Array.isArray(raw) ? raw[0] : raw;
        if (!apiRow || typeof apiRow.Id !== 'number') {
          throw new Error('Sunucu yanıt vermedi.');
        }
        const mapped = mapEmployeeApiRow(apiRow);
        if (!mapped) throw new Error('Kayıt oluşturulamadı.');
        onSaved(mapped);
        showSuccessToast({ title: 'Oluşturuldu', message: 'Yeni personel kaydı eklendi.' });
      } else {
        const uid = current.userId != null && current.userId > 0 ? current.userId : -1;
        const body = {
          Id: current.id,
          UserId: uid,
          UserName: current.userName.trim() || NULL,
          Code: current.code.trim() || NULL,
          FirstName: current.firstName.trim() || NULL,
          LastName: current.lastName.trim() || NULL,
          UserEmail: current.userEmail.trim() || NULL,
          SearchString: current.searchString.trim() || NULL,
          RowGuid: current.rowGuid ?? NULL,
          CreatedBy: current.createdBy ?? NULL,
          CreatedAt: current.createdAt ?? NULL,
          UpdatedBy: current.updatedBy ?? NULL,
          UpdatedAt: current.updatedAt ?? NULL,
        };
        const resp = await apiPutJson<EmployeeUpsertResponse>(
          `/api/Data/Employee/${current.id}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        const raw = resp?.Result;
        const apiRow = Array.isArray(raw) ? raw[0] : raw;
        if (apiRow && typeof apiRow.Id === 'number') {
          const mapped = mapEmployeeApiRow(apiRow);
          if (mapped) {
            onSaved(mapped);
            showSuccessToast({ title: 'Kaydedildi', message: 'Personel güncellendi.' });
            onClose();
            return;
          }
        }
        onSaved({
          ...current,
          code: current.code.trim(),
          userName: current.userName.trim(),
          firstName: current.firstName.trim(),
          lastName: current.lastName.trim(),
          userEmail: current.userEmail.trim(),
        });
        showSuccessToast({ title: 'Kaydedildi', message: 'Personel güncellendi.' });
      }
      onClose();
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: 'Hata',
        message: e instanceof Error ? e.message : 'Kaydedilemedi.',
      });
    } finally {
      setSaving(false);
    }
  }

  const d = draft ?? (mode === 'create' ? emptyEmployeeRow() : row);
  if (!visible || !d) return null;

  const userPickLabel =
    d.userId != null && d.userId > 0 && d.userName.trim()
      ? `${d.userName.trim()}${
          `${d.firstName} ${d.lastName}`.trim()
            ? ` (${`${d.firstName} ${d.lastName}`.trim()})`
            : ''
        }`
      : null;

  return (
    <Modal transparent visible={visible} animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'} onRequestClose={requestCloseMain}>
      <View style={styles.modalRoot}>
        <KeyboardAvoidingView
          style={styles.keyboardAvoid}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.backdrop} onPress={requestCloseMain} />

          <View style={[styles.sheet, { paddingBottom: 12 + insets.bottom }]}>
            <View style={styles.handle} />

            <View style={styles.header}>
              <Pressable
                onPress={requestCloseMain}
                style={styles.headerBackBtn}
                accessibilityRole="button"
                accessibilityLabel="Geri">
                <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
              </Pressable>
              <Text style={styles.headerTitleCenter} numberOfLines={1}>
                {mode === 'create' ? 'Yeni personel' : 'Personel düzenle'}
              </Text>
              <EditableSheetHeaderTrailing
                showDelete={mode === 'edit'}
                saving={saving}
                deleting={deleting}
                onPressDelete={promptDelete}
                onPressSave={save}
              />
            </View>

            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.bodyContent}
              keyboardShouldPersistTaps="handled">
              <Text style={styles.metaLine}>
                {mode === 'create'
                  ? 'Yeni kayıt'
                  : `Kayıt no: ${d.id}${d.userId != null ? ` · Kullanıcı Id: ${d.userId}` : ''}`}
              </Text>

              <View style={styles.section}>
                <Text style={styles.label}>Kod</Text>
                <TextInput
                  value={d.code}
                  onChangeText={(code) => setDraft((p) => ({ ...rowMerge(p), code }))}
                  placeholder="ör. kullanici.adi"
                  placeholderTextColor={MUTED}
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={[styles.label, styles.labelSecond]}>Kullanıcı</Text>
                <Pressable
                  onPress={() => setUserPickVisible(true)}
                  style={[styles.selectBtn, userPickLabel ? styles.selectBtnFilled : null]}
                  accessibilityRole="button"
                  accessibilityLabel="Kullanıcı seç">
                  <MaterialIcons name="person" size={18} color={userPickLabel ? PRIMARY : MUTED} />
                  <Text
                    style={[styles.selectBtnText, !userPickLabel && styles.selectBtnPlaceholder]}
                    numberOfLines={2}>
                    {userPickLabel ?? 'Kullanıcı seçin'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={20} color={MUTED} />
                </Pressable>

                <Text style={[styles.label, styles.labelSecond]}>Ad</Text>
                <TextInput
                  value={d.firstName}
                  onChangeText={(firstName) => setDraft((p) => ({ ...rowMerge(p), firstName }))}
                  placeholderTextColor={MUTED}
                  style={styles.input}
                />
                <Text style={[styles.label, styles.labelSecond]}>Soyad</Text>
                <TextInput
                  value={d.lastName}
                  onChangeText={(lastName) => setDraft((p) => ({ ...rowMerge(p), lastName }))}
                  placeholderTextColor={MUTED}
                  style={styles.input}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>

        {userPickVisible ? (
          <View style={styles.pickOverlay}>
            <Pressable style={styles.pickDim} onPress={closeUserPick} />
            <View style={[styles.pickSheet, { paddingBottom: 16 + insets.bottom }]}>
              <View style={styles.pickSheetHeader}>
                <Pressable
                  onPress={closeUserPick}
                  style={styles.headerBackBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Geri">
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.pickSheetTitleCenter} numberOfLines={1}>
                  Kullanıcı seç
                </Text>
                <View style={styles.headerBalanceSpacer} />
              </View>
              <View style={styles.pickSearch}>
                <MaterialIcons name="search" size={18} color={MUTED} />
                <TextInput
                  value={userQuery}
                  onChangeText={setUserQuery}
                  placeholder="Kullanıcı adı veya ad soyad…"
                  placeholderTextColor={MUTED}
                  style={styles.pickSearchInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {loadingUsers ? (
                <View style={styles.pickLoading}>
                  <ActivityIndicator color={PRIMARY} />
                  <Text style={styles.pickLoadingText}>Kullanıcılar yükleniyor…</Text>
                </View>
              ) : (
                <FlatList
                  data={filteredUsers}
                  keyExtractor={(it) => String(it.id)}
                  style={styles.pickList}
                  keyboardShouldPersistTaps="handled"
                  ListEmptyComponent={<Text style={styles.pickEmpty}>Sonuç yok</Text>}
                  renderItem={({ item }) => {
                    const selected = d.userId === item.id;
                    return (
                      <Pressable
                        onPress={() => applyUser(item)}
                        style={[styles.pickRow, selected && styles.pickRowSelected]}
                        accessibilityRole="button">
                        <MaterialIcons name="person" size={18} color={selected ? PRIMARY : MUTED} />
                        <View style={styles.pickRowText}>
                          <Text
                            style={[styles.pickName, selected && styles.pickNameSelected]}
                            numberOfLines={1}>
                            {item.userName}
                          </Text>
                          <Text style={styles.pickSub} numberOfLines={2}>
                            {item.fullName}
                          </Text>
                        </View>
                        {selected ? (
                          <MaterialIcons name="check-circle" size={20} color={PRIMARY} />
                        ) : null}
                      </Pressable>
                    );
                  }}
                />
              )}
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1 },
  keyboardAvoid: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: CARD,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 10,
    maxHeight: '88%',
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: BORDER,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 14,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  headerBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCenter: {
    flex: 1,
    color: TEXT,
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
    minWidth: 0,
  },
  headerBalanceSpacer: { width: 36, height: 36 },
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
  metaLine: { color: MUTED, fontSize: 12, fontWeight: '700', marginBottom: 12 },
  section: {
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BG,
    padding: 14,
  },
  label: { color: MUTED, fontSize: 12, fontWeight: '800' },
  labelSecond: { marginTop: 6 },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
    color: TEXT,
  },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
  },
  selectBtnFilled: { borderColor: '#93C5FD' },
  selectBtnText: { flex: 1, fontSize: 14, fontWeight: '700', color: TEXT },
  selectBtnPlaceholder: { color: MUTED, fontWeight: '600' },
  pickOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    elevation: 100,
    flexDirection: 'column',
  },
  pickDim: {
    flex: 1,
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  pickSheet: {
    width: '100%',
    backgroundColor: CARD,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '78%',
    minHeight: 280,
    paddingTop: 12,
    elevation: 8,
  },
  pickSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  pickSheetTitleCenter: {
    flex: 1,
    fontSize: 16,
    fontWeight: '900',
    color: TEXT,
    textAlign: 'center',
    minWidth: 0,
  },
  pickSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BG,
  },
  pickSearchInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: TEXT,
    paddingVertical: 8,
  },
  pickList: { flexGrow: 0, maxHeight: 420 },
  pickLoading: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 10,
  },
  pickLoadingText: { color: MUTED, fontSize: 13, fontWeight: '600' },
  pickEmpty: {
    textAlign: 'center',
    color: MUTED,
    paddingVertical: 24,
    fontWeight: '600',
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  pickRowSelected: { backgroundColor: 'rgba(31,47,85,0.06)' },
  pickRowText: { flex: 1, minWidth: 0 },
  pickName: { fontSize: 15, fontWeight: '800', color: TEXT },
  pickNameSelected: { color: PRIMARY },
  pickSub: { fontSize: 12, fontWeight: '600', color: MUTED, marginTop: 2 },
});
