import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/ameliyat-operasyon/constants';
import { buildAndDynamicFilter } from '@/components/medikal-common/dynamicFilter';
import { UserCard } from '@/components/users/UserCard';
import { UserFilterSheet } from '@/components/users/UserFilterSheet';
import { UserFormSheet } from '@/components/users/UserFormSheet';
import {
  EMPTY_USER_FILTERS,
  EMPTY_USER_FORM,
  type RoleOption,
  type UserFilters,
  type UserFormDraft,
  type UserRow,
} from '@/components/users/types';
import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const API_NULL_STR = '[[NULL]]';

function str(v: unknown): string {
  if (v == null) return '';
  return String(v).trim();
}

function fromApiNullableString(v: unknown): string {
  const t = str(v);
  return t === API_NULL_STR || t === '' ? '' : t;
}

function rowGuidFromApi(v: unknown): string | null {
  const t = str(v);
  if (!t || t === API_NULL_STR) return null;
  return t;
}

function toApiNullableString(formValue: string): string {
  const t = formValue.trim();
  return t === '' ? API_NULL_STR : t;
}

function parseOptionalInt(form: string): number | null {
  const t = form.trim();
  if (t === '') return null;
  const n = parseInt(t, 10);
  return Number.isFinite(n) ? n : null;
}

type RoleApiRow = {
  Id?: number;
  Code?: string;
  Name?: string;
  ModuleName?: string;
};

type UserRoleRef = { Id?: number; RoleId?: number; Code?: string; Name?: string };

type UserApiExtended = {
  Id?: number;
  RoleCode?: string | null;
  UserName?: string;
  FirstName?: string;
  LastName?: string;
  Email?: string;
  Enabled?: boolean;
  IsDeleted?: boolean;
  FullName?: string;
  Title?: string;
  DefaultLanguage?: string;
  Phone?: string;
  Country?: string;
  Company?: string;
  About?: string;
  AboutMe?: string;
  Bio?: string;
  DefaultFirmId?: number | null;
  IsIntegrationUser?: boolean;
  IntegrationUser?: boolean;
  CommercialCommunicationPermission?: boolean;
  AllowCommercialCommunication?: boolean;
  ForcePasswordChange?: boolean;
  EmailVerified?: boolean;
  PhoneVerified?: boolean;
  PasswordVerified?: boolean;
  RoleId?: number | null;
  RoleIds?: number[] | number | null;
  Roles?: UserRoleRef[] | null;
  UserRoles?: { RoleId?: number; Id?: number; Role?: { Id?: number } }[] | null;
  RoleNames?: string | null;
  RowGuid?: string | null;
};

type LookupResponse<T> = {
  Result?: { Data?: T[] | null } | null;
  Succeded?: boolean;
  Message?: string;
};

type UpsertResponse<T> = {
  Result?: T | T[] | null;
  Succeded?: boolean;
  Message?: string;
};

const USER_LIST_PAYLOAD = {
  Format: null as null,
  Filter: [{ Operator: 'dynamic', Property: 'x', Value: 'x.RoleCode== "Admin"' }],
  Sort: null as null,
  Page: {
    Size: 100,
    TotalCount: -1,
    PageCount: 1,
    Number: 1,
  },
};

const ROLE_LIST_PAYLOAD = {
  Format: null,
  Filter: [] as unknown[],
  Sort: null as null,
  Page: {
    Size: 200,
    TotalCount: -1,
    PageCount: 1,
    Number: 1,
  },
};

function mapRoleOptions(data: RoleApiRow[]): RoleOption[] {
  const byNormCode = new Map<string, RoleOption>();
  for (const r of data) {
    if (typeof r.Id !== 'number') continue;
    const code = String(r.Code ?? '').trim();
    const key = code.length ? code.toLowerCase() : `__id_${r.Id}`;
    if (byNormCode.has(key)) continue;
    const label = String(r.Name ?? r.Code ?? 'Rol').trim() || 'Rol';
    byNormCode.set(key, {
      id: r.Id,
      code,
      moduleName: '',
      label,
    });
  }
  return [...byNormCode.values()].sort((a, b) => a.label.localeCompare(b.label, 'tr'));
}

function extractRoleIds(u: UserApiExtended): number[] {
  const out: number[] = [];
  const rawIds = u.RoleIds;
  if (Array.isArray(rawIds)) {
    for (const x of rawIds) {
      if (typeof x === 'number' && Number.isFinite(x)) out.push(x);
    }
  } else if (typeof rawIds === 'number' && Number.isFinite(rawIds)) {
    out.push(rawIds);
  }
  if (typeof u.RoleId === 'number' && Number.isFinite(u.RoleId)) out.push(u.RoleId);
  if (Array.isArray(u.Roles)) {
    for (const r of u.Roles) {
      const id = r.Id;
      if (typeof id === 'number' && Number.isFinite(id)) out.push(id);
    }
  }
  if (Array.isArray(u.UserRoles)) {
    for (const ur of u.UserRoles) {
      const id = ur.RoleId ?? ur.Role?.Id ?? ur.Id;
      if (typeof id === 'number' && Number.isFinite(id)) out.push(id);
    }
  }
  return [...new Set(out)];
}

function dedupePreserveOrder(parts: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    const k = p.toLocaleLowerCase('tr-TR');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }
  return out;
}

function rolesLabelFrom(u: UserApiExtended): string {
  const names = typeof u.RoleNames === 'string' ? u.RoleNames.trim() : '';
  if (names) {
    const parts = names.split(',').map((s) => s.trim()).filter(Boolean);
    return dedupePreserveOrder(parts).join(', ') || '—';
  }
  if (Array.isArray(u.Roles) && u.Roles.length) {
    const parts = u.Roles.map((r) => String(r.Name ?? r.Code ?? '').trim()).filter(Boolean);
    return dedupePreserveOrder(parts).join(', ') || '—';
  }
  const ids = extractRoleIds(u);
  if (ids.length) return ids.map(String).join(', ');
  return '—';
}

function extractRoleCodes(u: UserApiExtended): string[] {
  const parts: string[] = [];
  const rc = typeof u.RoleCode === 'string' ? u.RoleCode.trim() : '';
  if (rc) parts.push(rc);
  if (Array.isArray(u.Roles)) {
    for (const r of u.Roles) {
      const c = String(r.Code ?? '').trim();
      if (c) parts.push(c);
    }
  }
  return dedupePreserveOrder(parts);
}

function roleCodesFromSelectedIds(roleIds: number[], roleOptions: RoleOption[]): string[] {
  const parts = roleIds
    .map((id) => roleOptions.find((r) => r.id === id)?.code?.trim())
    .filter((c): c is string => !!c);
  return dedupePreserveOrder(parts);
}

function mapUserRow(it: UserApiExtended): UserRow | null {
  if (typeof it.Id !== 'number') return null;
  if (it.IsDeleted === true) return null;
  return {
    id: it.Id,
    userName: fromApiNullableString(it.UserName),
    firstName: fromApiNullableString(it.FirstName),
    lastName: fromApiNullableString(it.LastName),
    email: fromApiNullableString(it.Email),
    enabled: it.Enabled !== false,
    rolesLabel: rolesLabelFrom(it),
    roleIds: extractRoleIds(it),
    roleCodes: extractRoleCodes(it),
    rowGuid: rowGuidFromApi(it.RowGuid),
  };
}

function firstApiResult<T>(raw: T | T[] | null | undefined): T | null {
  if (raw == null) return null;
  return Array.isArray(raw) ? (raw[0] ?? null) : raw;
}

function rowToPartialForm(r: UserRow): UserFormDraft {
  return {
    ...EMPTY_USER_FORM,
    userName: r.userName,
    firstName: r.firstName,
    lastName: r.lastName,
    email: r.email,
    enabled: r.enabled,
    roleIds: [...r.roleIds],
  };
}

function mergeFormFromRaw(prev: UserFormDraft, u: UserApiExtended): UserFormDraft {
  return {
    ...prev,
    firstName: fromApiNullableString(u.FirstName),
    lastName: fromApiNullableString(u.LastName),
    email: fromApiNullableString(u.Email),
    title: fromApiNullableString(u.Title),
    defaultLanguage: fromApiNullableString(u.DefaultLanguage),
    phone: fromApiNullableString(u.Phone),
    country: fromApiNullableString(u.Country),
    company: fromApiNullableString(u.Company),
    about: fromApiNullableString(u.About ?? u.AboutMe ?? u.Bio),
    defaultFirmId:
      u.DefaultFirmId != null && typeof u.DefaultFirmId === 'number' ? String(u.DefaultFirmId) : '',
    enabled: u.Enabled !== false,
    integrationUser: u.IsIntegrationUser === true || u.IntegrationUser === true,
    commercialComm:
      u.CommercialCommunicationPermission === true || u.AllowCommercialCommunication === true,
    forcePasswordChange: u.ForcePasswordChange === true,
    emailVerified: u.EmailVerified === true,
    phoneVerified: u.PhoneVerified === true,
    passwordVerified: u.PasswordVerified === true,
    roleIds: extractRoleIds(u),
  };
}

function countActiveFilters(f: UserFilters, roleTypeId: number | null): number {
  let n = 0;
  if (roleTypeId !== null) n += 1;
  if (f.enabledOnly !== 'all') n += 1;
  if (f.userName.trim()) n += 1;
  if (f.firstName.trim()) n += 1;
  if (f.lastName.trim()) n += 1;
  if (f.email.trim()) n += 1;
  return n;
}

function filterVisible(
  rows: UserRow[],
  f: UserFilters,
  roleTypeId: number | null,
  roleOptions: RoleOption[]
): UserRow[] {
  const un = f.userName.trim().toLocaleLowerCase('tr-TR');
  const fn = f.firstName.trim().toLocaleLowerCase('tr-TR');
  const ln = f.lastName.trim().toLocaleLowerCase('tr-TR');
  const em = f.email.trim().toLocaleLowerCase('tr-TR');
  const act = f.enabledOnly;
  return rows.filter((x) => {
    if (roleTypeId !== null) {
      const opt = roleOptions.find((r) => r.id === roleTypeId);
      if (opt?.code) {
        if (!x.roleCodes.some((c) => c.toLowerCase() === opt.code.toLowerCase())) return false;
      } else if (!x.roleIds.includes(roleTypeId)) {
        return false;
      }
    }
    if (un && !x.userName.toLocaleLowerCase('tr-TR').includes(un)) return false;
    if (fn && !x.firstName.toLocaleLowerCase('tr-TR').includes(fn)) return false;
    if (ln && !x.lastName.toLocaleLowerCase('tr-TR').includes(ln)) return false;
    if (em && !x.email.toLocaleLowerCase('tr-TR').includes(em)) return false;
    if (act === 'yes' && !x.enabled) return false;
    if (act === 'no' && x.enabled) return false;
    return true;
  });
}

function userOnePayload(id: number) {
  return {
    Format: null,
    Filter: buildAndDynamicFilter([`(x.Id == ${id})`]),
    Sort: [{ Property: 'UserName', Descending: false }],
    Page: { Size: 1, Number: 1 },
  };
}

export default function SistemKullanicilar() {
  const insets = useSafeAreaInsets();
  const [users, setUsers] = React.useState<UserRow[]>([]);
  const [roles, setRoles] = React.useState<RoleOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [roleTypeFilterId, setRoleTypeFilterId] = React.useState<number | null>(null);
  const [roleTypeMenuOpen, setRoleTypeMenuOpen] = React.useState(false);

  const [filters, setFilters] = React.useState<UserFilters>(EMPTY_USER_FILTERS);
  const [filterDraft, setFilterDraft] = React.useState<UserFilters>(EMPTY_USER_FILTERS);
  const [filterOpen, setFilterOpen] = React.useState(false);

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<UserRow | null>(null);
  const [form, setForm] = React.useState<UserFormDraft>(EMPTY_USER_FORM);
  const [saving, setSaving] = React.useState(false);

  const activeFilterCount = React.useMemo(
    () => countActiveFilters(filters, roleTypeFilterId),
    [filters, roleTypeFilterId]
  );
  const visible = React.useMemo(
    () => filterVisible(users, filters, roleTypeFilterId, roles),
    [users, filters, roleTypeFilterId, roles]
  );

  const roleTypeFilterLabel =
    roleTypeFilterId === null ? 'Tümü' : roles.find((r) => r.id === roleTypeFilterId)?.label ?? 'Tümü';

  const fetchAll = React.useCallback(async () => {
    setError(null);
    const [usersResp, rolesResp] = await Promise.all([
      apiPostJson<LookupResponse<UserApiExtended>>('/api/Data/User', USER_LIST_PAYLOAD),
      apiPostJson<LookupResponse<RoleApiRow>>('/api/Data/Role', ROLE_LIST_PAYLOAD),
    ]);
    assertSucceded(usersResp);
    assertSucceded(rolesResp);
    const roleData = rolesResp?.Result?.Data ?? [];
    setRoles(mapRoleOptions(roleData));
    const userData = usersResp?.Result?.Data ?? [];
    setUsers(userData.map(mapUserRow).filter((r): r is UserRow => r != null));
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        await fetchAll();
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Veriler alınamadı.');
          setUsers([]);
          setRoles([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  function applyFilters(next: UserFilters) {
    setFilters(next);
  }

  async function fetchUserRawById(id: number): Promise<UserApiExtended | null> {
    const resp = await apiPostJson<LookupResponse<UserApiExtended>>('/api/Data/User', userOnePayload(id));
    assertSucceded(resp);
    return resp?.Result?.Data?.[0] ?? null;
  }

  async function onRefresh() {
    setRefreshing(true);
    try {
      await fetchAll();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Liste yenilenemedi.';
      setError(msg);
      showErrorToast({ title: 'Hata', message: msg });
    } finally {
      setRefreshing(false);
    }
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_USER_FORM);
    setSheetOpen(true);
  }

  function openEdit(item: UserRow) {
    setEditing(item);
    setForm(rowToPartialForm(item));
    setSheetOpen(true);
    void (async () => {
      try {
        const raw = await fetchUserRawById(item.id);
        if (raw) setForm((prev) => mergeFormFromRaw(prev, raw));
      } catch {
        // Liste satırından devam — detay çekilemediyse kısmi form yeterli
      }
    })();
  }

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setForm(EMPTY_USER_FORM);
  }

  function clearRoleAndFilters() {
    setRoleTypeFilterId(null);
    setRoleTypeMenuOpen(false);
    setFilters(EMPTY_USER_FILTERS);
    setFilterDraft(EMPTY_USER_FILTERS);
  }

  async function saveUser() {
    const userName = form.userName.trim();
    if (!userName) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Kullanıcı adı zorunludur.' });
      return;
    }
    const bodyCommon = {
      UserName: userName,
      FirstName: toApiNullableString(form.firstName),
      LastName: toApiNullableString(form.lastName),
      Email: toApiNullableString(form.email),
      Title: toApiNullableString(form.title),
      DefaultLanguage: toApiNullableString(form.defaultLanguage),
      Phone: toApiNullableString(form.phone),
      Country: toApiNullableString(form.country),
      Company: toApiNullableString(form.company),
      About: toApiNullableString(form.about),
      DefaultFirmId: parseOptionalInt(form.defaultFirmId),
      Enabled: form.enabled,
      IsIntegrationUser: form.integrationUser,
      CommercialCommunicationPermission: form.commercialComm,
      ForcePasswordChange: form.forcePasswordChange,
      EmailVerified: form.emailVerified,
      PhoneVerified: form.phoneVerified,
      PasswordVerified: form.passwordVerified,
      RoleIds: form.roleIds,
      LicenseId: API_NULL_STR,
    };
    const auditNulls = {
      CreatedBy: API_NULL_STR,
      CreatedAt: API_NULL_STR,
      UpdatedBy: API_NULL_STR,
      UpdatedAt: API_NULL_STR,
    };
    setSaving(true);
    try {
      if (editing == null) {
        const body = {
          ...bodyCommon,
          ...auditNulls,
          RowGuid: API_NULL_STR,
          Id: -1,
        };
        const resp = await apiPostJson<UpsertResponse<UserApiExtended>>('/api/Data/User/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const apiRow = firstApiResult(resp?.Result);
        const mapped = apiRow ? mapUserRow(apiRow) : null;
        if (!mapped) throw new Error('Sunucu yanıt vermedi.');
        setUsers((prev) => {
          const rest = prev.filter((x) => x.id !== mapped.id);
          return [mapped, ...rest];
        });
        showSuccessToast({ title: 'Oluşturuldu', message: 'Kullanıcı kaydedildi.' });
      } else {
        const body = {
          ...bodyCommon,
          ...auditNulls,
          RowGuid: editing.rowGuid ? editing.rowGuid : API_NULL_STR,
          Id: editing.id,
        };
        const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
          `/api/Data/User/${editing.id}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        const nextRoleCodes = roleCodesFromSelectedIds(form.roleIds, roles);
        const nextRow: UserRow = {
          ...editing,
          userName,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          enabled: form.enabled,
          roleIds: [...form.roleIds],
          roleCodes: nextRoleCodes.length > 0 ? nextRoleCodes : editing.roleCodes,
          rolesLabel:
            form.roleIds.length > 0
              ? dedupePreserveOrder(
                  form.roleIds.map((id) => roles.find((r) => r.id === id)?.label ?? String(id))
                ).join(', ')
              : '—',
        };
        setUsers((prev) => prev.map((x) => (x.id === nextRow.id ? nextRow : x)));
        showSuccessToast({ title: 'Kaydedildi', message: 'Kullanıcı güncellendi.' });
      }
      closeSheet();
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Kayıt başarısız.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.titleBlock}>
              <Text style={styles.title}>Kullanıcı Tanımları</Text>
              <Text style={styles.subCount}>({visible.length} kayıt)</Text>
            </View>
            <View style={styles.titleActions}>
              {activeFilterCount ? (
                <Pressable
                  onPress={clearRoleAndFilters}
                  style={styles.clearFiltersBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Filtreleri temizle">
                  <MaterialIcons name="replay" size={18} color={PRIMARY} />
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => {
                  setFilterDraft(filters);
                  setFilterOpen(true);
                }}
                style={[
                  styles.filterButton,
                  activeFilterCount ? styles.filterButtonCompact : styles.filterButtonWide,
                ]}
                accessibilityRole="button">
                <MaterialIcons name="tune" size={18} color={PRIMARY} />
                <Text style={styles.filterButtonText}>Filtrele{activeFilterCount ? ` (${activeFilterCount})` : ''}</Text>
              </Pressable>
            </View>
          </View>

          <Text style={styles.fieldLbl}>Kullanıcı Tipleri</Text>
          <View style={[styles.roleDropdownWrap, roleTypeMenuOpen ? styles.roleDropdownWrapOpen : null]}>
            <Pressable
              onPress={() => setRoleTypeMenuOpen((o) => !o)}
              style={[styles.roleDropdown, roleTypeMenuOpen ? styles.roleDropdownOpen : null]}
              accessibilityRole="button"
              accessibilityState={{ expanded: roleTypeMenuOpen }}>
              <Text style={styles.roleDropdownText} numberOfLines={1}>
                {roleTypeFilterLabel}
              </Text>
              <MaterialIcons
                name={roleTypeMenuOpen ? 'expand-less' : 'expand-more'}
                size={22}
                color={PRIMARY}
              />
            </Pressable>
            {roleTypeMenuOpen ? (
              <ScrollView
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                style={styles.roleMenuScroll}
                contentContainerStyle={styles.roleMenuScrollContent}>
                <Pressable
                  style={[
                    styles.roleMenuRow,
                    roleTypeFilterId === null ? styles.roleMenuRowOn : null,
                  ]}
                  onPress={() => {
                    setRoleTypeFilterId(null);
                    setRoleTypeMenuOpen(false);
                  }}>
                  <Text style={styles.roleMenuRowText}>Tümü</Text>
                  {roleTypeFilterId === null ? (
                    <MaterialIcons name="check" size={20} color={PRIMARY} />
                  ) : null}
                </Pressable>
                {roles.map((r) => {
                  const sel = roleTypeFilterId === r.id;
                  return (
                    <Pressable
                      key={r.id}
                      style={[styles.roleMenuRow, sel ? styles.roleMenuRowOn : null]}
                      onPress={() => {
                        setRoleTypeFilterId(r.id);
                        setRoleTypeMenuOpen(false);
                      }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.roleMenuRowText}>{r.label}</Text>
                        <Text style={styles.roleMenuMeta} numberOfLines={1}>
                          {r.code} · #{r.id}
                        </Text>
                      </View>
                      {sel ? <MaterialIcons name="check" size={20} color={PRIMARY} /> : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>
        </View>

        <FlatList
          data={visible}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[styles.listContent, { paddingBottom: 120 + insets.bottom }]}
          refreshing={refreshing}
          onScrollBeginDrag={() => setRoleTypeMenuOpen(false)}
          onRefresh={() => void onRefresh()}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          renderItem={({ item }) => <UserCard item={item} onPress={openEdit} />}
          ListEmptyComponent={
            loading ? (
              <View style={styles.empty}>
                <ActivityIndicator />
                <Text style={styles.emptySub}>Yükleniyor...</Text>
              </View>
            ) : (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>{error ? 'Hata' : 'Kayıt yok'}</Text>
                <Text style={styles.emptySub}>
                  {error ? error : 'Filtreleri temizleyip tekrar deneyin.'}
                </Text>
              </View>
            )
          }
        />

        <UserFilterSheet
          visible={filterOpen}
          onClose={() => setFilterOpen(false)}
          filterDraft={filterDraft}
          setFilterDraft={setFilterDraft}
          onApply={(f) => applyFilters({ ...f })}
          onClear={() => setFilterDraft(EMPTY_USER_FILTERS)}
        />

        <Pressable
          onPress={openCreate}
          style={[styles.fab, { bottom: 18 + insets.bottom }]}
          accessibilityRole="button"
          accessibilityLabel="Yeni kullanıcı">
          <MaterialIcons name="add" size={28} color="#FFFFFF" />
        </Pressable>

        <UserFormSheet
          visible={sheetOpen}
          editing={editing != null}
          onClose={() => {
            if (!saving) closeSheet();
          }}
          form={form}
          setForm={setForm}
          saving={saving}
          onSave={() => void saveUser()}
          roles={roles}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  container: { flex: 1, backgroundColor: BG },
  header: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: BG,
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  titleBlock: { flex: 1 },
  title: { color: TEXT, fontSize: 20, fontWeight: '900' },
  subCount: { color: MUTED, fontSize: 13, fontWeight: '700', marginTop: 4 },
  titleActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  clearFiltersBtn: {
    height: 36,
    width: 36,
    borderRadius: 18,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButton: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterButtonWide: { minWidth: 132, paddingHorizontal: 16, justifyContent: 'center' },
  filterButtonCompact: { minWidth: 0 },
  filterButtonText: { color: PRIMARY, fontSize: 13, fontWeight: '900' },
  fieldLbl: {
    marginTop: 12,
    color: MUTED,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 6,
  },
  roleDropdownWrap: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    overflow: 'hidden',
  },
  roleDropdownWrapOpen: {
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    zIndex: 2,
  },
  roleDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 12,
    gap: 8,
  },
  roleDropdownOpen: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
    backgroundColor: '#FAFBFD',
  },
  roleDropdownText: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '700' },
  roleMenuScroll: { maxHeight: 280 },
  roleMenuScrollContent: { paddingBottom: 6 },
  roleMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 8,
  },
  roleMenuRowOn: { backgroundColor: '#F8FAFF' },
  roleMenuRowText: { color: TEXT, fontSize: 14, fontWeight: '800' },
  roleMenuMeta: { color: MUTED, fontSize: 11, marginTop: 2, fontWeight: '600' },
  listContent: { padding: 16 },
  sep: { height: 10 },
  empty: { paddingTop: 24, alignItems: 'center' },
  emptyTitle: { color: TEXT, fontSize: 16, fontWeight: '900' },
  emptySub: { color: MUTED, fontSize: 13, marginTop: 6, textAlign: 'center' },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: PRIMARY,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
