import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function str(v: unknown): string {
  if (v == null) return '';
  return String(v).trim();
}

/** Sunucunun boş/string-null alanlar için beklediği gönderim değeri. */
const API_NULL_STR = '[[NULL]]';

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

type DashboardApiRow = {
  Id?: number | null;
  Code?: string | null;
  Name?: string | null;
  CanSite?: string | boolean | number | null;
  CanDo?: string | null;
  IsDefault?: boolean | null;
  IsActive?: boolean | null;
  LicenseId?: string | number | null;
  RowGuid?: string | null;
};

type DashboardWidgetApiRow = {
  Id?: number | null;
  AutoLoad?: boolean | null;
  DataSource?: string | null;
  DataSourceType?: string | number | null;
  TimeValue?: string | number | null;
  CanDo?: string | null;
  RowGuid?: string | null;
};

type LookupResponse<T> = {
  Result?: { Data?: T[] | null } | null;
  Succeded?: boolean;
  Message?: string;
};

type DashboardRow = {
  id: number;
  code: string;
  name: string;
  canSite: string;
  canDo: string;
  isDefault: boolean;
  isActive: boolean;
  rowGuid: string | null;
};

type DashboardWidgetRow = {
  id: number;
  autoLoad: boolean;
  dataSource: string;
  dataSourceType: string;
  timeValue: string;
  canDo: string;
  rowGuid: string | null;
};

const PAGE_SIZE = 20;
const LIST_PAYLOAD = {
  Format: null,
  Filter: [] as unknown[],
  Sort: null,
  Page: {
    Size: PAGE_SIZE,
    TotalCount: -1,
    PageCount: 1,
    Number: 1,
  },
};

function mapDashboardRow(it: DashboardApiRow): DashboardRow | null {
  if (typeof it.Id !== 'number') return null;
  return {
    id: it.Id,
    code: str(it.Code),
    name: str(it.Name),
    canSite: fromApiNullableString(it.CanSite),
    canDo: fromApiNullableString(it.CanDo),
    isDefault: it.IsDefault === true,
    isActive: it.IsActive !== false,
    rowGuid: rowGuidFromApi(it.RowGuid),
  };
}

function mapWidgetRow(it: DashboardWidgetApiRow): DashboardWidgetRow | null {
  if (typeof it.Id !== 'number') return null;
  const dst = it.DataSourceType;
  const tv = it.TimeValue;
  return {
    id: it.Id,
    autoLoad: it.AutoLoad === true,
    dataSource: str(it.DataSource),
    dataSourceType: dst == null || dst === '' ? '' : String(dst),
    timeValue: tv == null || tv === '' ? '' : String(tv),
    canDo: str(it.CanDo),
    rowGuid: typeof it.RowGuid === 'string' && it.RowGuid.trim() ? it.RowGuid.trim() : null,
  };
}

function firstApiResult<T>(raw: T | T[] | null | undefined): T | null {
  if (raw == null) return null;
  return Array.isArray(raw) ? (raw[0] ?? null) : raw;
}

type UpsertResponse<T> = {
  Result?: T | T[] | null;
  Succeded?: boolean;
  Message?: string;
};

function boolLabel(v: boolean) {
  return v ? 'Evet' : 'Hayır';
}

export default function GostergePanelleri() {
  const insets = useSafeAreaInsets();
  const [dashboards, setDashboards] = React.useState<DashboardRow[]>([]);
  const [widgets, setWidgets] = React.useState<DashboardWidgetRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshingDash, setRefreshingDash] = React.useState(false);
  const [refreshingWidget, setRefreshingWidget] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [filterSheet, setFilterSheet] = React.useState<'dash' | 'widget' | null>(null);

  const [dashFilterCode, setDashFilterCode] = React.useState('');
  const [dashFilterName, setDashFilterName] = React.useState('');
  const [dashFilterActive, setDashFilterActive] = React.useState<'all' | 'yes' | 'no'>('all');

  const [widgetFilterSource, setWidgetFilterSource] = React.useState('');
  const [widgetFilterType, setWidgetFilterType] = React.useState('');

  const [dashEditorOpen, setDashEditorOpen] = React.useState(false);
  const [widgetEditorOpen, setWidgetEditorOpen] = React.useState(false);
  const [dashMode, setDashMode] = React.useState<'create' | 'edit'>('edit');
  const [widgetMode, setWidgetMode] = React.useState<'create' | 'edit'>('edit');
  const [editingDash, setEditingDash] = React.useState<DashboardRow | null>(null);
  const [editingWidget, setEditingWidget] = React.useState<DashboardWidgetRow | null>(null);

  const [dashCode, setDashCode] = React.useState('');
  const [dashName, setDashName] = React.useState('');
  const [dashCanSite, setDashCanSite] = React.useState('');
  const [dashCanDo, setDashCanDo] = React.useState('');
  const [dashIsDefault, setDashIsDefault] = React.useState(false);
  const [dashIsActive, setDashIsActive] = React.useState(true);
  const [dashSaving, setDashSaving] = React.useState(false);

  const [wAutoLoad, setWAutoLoad] = React.useState(false);
  const [wDataSource, setWDataSource] = React.useState('');
  const [wDataSourceType, setWDataSourceType] = React.useState('');
  const [wTimeValue, setWTimeValue] = React.useState('');
  const [wCanDo, setWCanDo] = React.useState('');
  const [widgetSaving, setWidgetSaving] = React.useState(false);

  const fetchAll = React.useCallback(async () => {
    setError(null);
    const [dResp, wResp] = await Promise.all([
      apiPostJson<LookupResponse<DashboardApiRow>>('/api/Data/Dashboard', LIST_PAYLOAD),
      apiPostJson<LookupResponse<DashboardWidgetApiRow>>('/api/Data/DashboardWidget', LIST_PAYLOAD),
    ]);
    assertSucceded(dResp);
    assertSucceded(wResp);
    setDashboards(
      (dResp?.Result?.Data ?? []).map(mapDashboardRow).filter((r): r is DashboardRow => r != null)
    );
    setWidgets(
      (wResp?.Result?.Data ?? []).map(mapWidgetRow).filter((r): r is DashboardWidgetRow => r != null)
    );
  }, []);

  const refreshDashOnly = React.useCallback(async () => {
    setError(null);
    const dResp = await apiPostJson<LookupResponse<DashboardApiRow>>('/api/Data/Dashboard', LIST_PAYLOAD);
    assertSucceded(dResp);
    setDashboards(
      (dResp?.Result?.Data ?? []).map(mapDashboardRow).filter((r): r is DashboardRow => r != null)
    );
  }, []);

  const refreshWidgetOnly = React.useCallback(async () => {
    setError(null);
    const wResp = await apiPostJson<LookupResponse<DashboardWidgetApiRow>>(
      '/api/Data/DashboardWidget',
      LIST_PAYLOAD
    );
    assertSucceded(wResp);
    setWidgets(
      (wResp?.Result?.Data ?? []).map(mapWidgetRow).filter((r): r is DashboardWidgetRow => r != null)
    );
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
          setDashboards([]);
          setWidgets([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  async function onRefreshDash() {
    setRefreshingDash(true);
    try {
      await refreshDashOnly();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Liste yenilenemedi.';
      setError(msg);
      showErrorToast({ title: 'Hata', message: msg });
    } finally {
      setRefreshingDash(false);
    }
  }

  async function onRefreshWidget() {
    setRefreshingWidget(true);
    try {
      await refreshWidgetOnly();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Liste yenilenemedi.';
      setError(msg);
      showErrorToast({ title: 'Hata', message: msg });
    } finally {
      setRefreshingWidget(false);
    }
  }

  const visibleDash = React.useMemo(() => {
    const cq = dashFilterCode.trim().toLocaleLowerCase('tr-TR');
    const nq = dashFilterName.trim().toLocaleLowerCase('tr-TR');
    const act = dashFilterActive;
    return dashboards.filter((x) => {
      if (cq && !x.code.toLocaleLowerCase('tr-TR').includes(cq)) return false;
      if (nq && !x.name.toLocaleLowerCase('tr-TR').includes(nq)) return false;
      if (act === 'yes' && !x.isActive) return false;
      if (act === 'no' && x.isActive) return false;
      return true;
    });
  }, [dashboards, dashFilterActive, dashFilterCode, dashFilterName]);

  const visibleWidgets = React.useMemo(() => {
    const sq = widgetFilterSource.trim().toLocaleLowerCase('tr-TR');
    const tq = widgetFilterType.trim().toLocaleLowerCase('tr-TR');
    return widgets.filter((x) => {
      if (sq && !x.dataSource.toLocaleLowerCase('tr-TR').includes(sq)) return false;
      if (tq && !x.dataSourceType.toLocaleLowerCase('tr-TR').includes(tq)) return false;
      return true;
    });
  }, [widgetFilterSource, widgetFilterType, widgets]);

  function openDashCreate() {
    setDashMode('create');
    setEditingDash(null);
    setDashCode('');
    setDashName('');
    setDashCanSite('');
    setDashCanDo('');
    setDashIsDefault(false);
    setDashIsActive(true);
    setDashEditorOpen(true);
  }

  function openDashEdit(item: DashboardRow) {
    setDashMode('edit');
    setEditingDash(item);
    setDashCode(item.code);
    setDashName(item.name);
    setDashCanSite(item.canSite);
    setDashCanDo(item.canDo);
    setDashIsDefault(item.isDefault);
    setDashIsActive(item.isActive);
    setDashEditorOpen(true);
  }

  async function saveDashboard() {
    const code = dashCode.trim();
    if (!code) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Kod zorunludur.' });
      return;
    }
    const nameText = dashName.trim() || code;
    const bodyCommon = {
      Code: code,
      Name: nameText,
      CanSite: toApiNullableString(dashCanSite),
      CanDo: toApiNullableString(dashCanDo),
      IsDefault: dashIsDefault,
      IsActive: dashIsActive,
      LicenseId: API_NULL_STR,
    };
    const auditNulls = {
      CreatedBy: API_NULL_STR,
      CreatedAt: API_NULL_STR,
      UpdatedBy: API_NULL_STR,
      UpdatedAt: API_NULL_STR,
    };
    setDashSaving(true);
    try {
      if (dashMode === 'create') {
        const body = {
          ...bodyCommon,
          ...auditNulls,
          RowGuid: API_NULL_STR,
          Id: -1,
        };
        const resp = await apiPostJson<UpsertResponse<DashboardApiRow>>('/api/Data/Dashboard/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const apiRow = firstApiResult(resp?.Result);
        const mapped = apiRow ? mapDashboardRow(apiRow) : null;
        if (!mapped) throw new Error('Sunucu yanıt vermedi.');
        setDashboards((prev) => {
          const rest = prev.filter((x) => x.id !== mapped.id);
          return [mapped, ...rest];
        });
        showSuccessToast({ title: 'Oluşturuldu', message: 'Gösterge paneli kaydedildi.' });
      } else {
        if (!editingDash) return;
        const body = {
          ...bodyCommon,
          ...auditNulls,
          RowGuid: editingDash.rowGuid ? editingDash.rowGuid : API_NULL_STR,
          Id: editingDash.id,
        };
        const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
          `/api/Data/Dashboard/${editingDash.id}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        const next: DashboardRow = {
          ...editingDash,
          code,
          name: nameText,
          canSite: dashCanSite.trim(),
          canDo: dashCanDo.trim(),
          isDefault: dashIsDefault,
          isActive: dashIsActive,
        };
        setDashboards((prev) => prev.map((x) => (x.id === next.id ? next : x)));
        showSuccessToast({ title: 'Kaydedildi', message: 'Gösterge paneli güncellendi.' });
      }
      setDashEditorOpen(false);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Kayıt başarısız.' });
    } finally {
      setDashSaving(false);
    }
  }

  function openWidgetCreate() {
    setWidgetMode('create');
    setEditingWidget(null);
    setWAutoLoad(false);
    setWDataSource('');
    setWDataSourceType('');
    setWTimeValue('');
    setWCanDo('');
    setWidgetEditorOpen(true);
  }

  function openWidgetEdit(item: DashboardWidgetRow) {
    setWidgetMode('edit');
    setEditingWidget(item);
    setWAutoLoad(item.autoLoad);
    setWDataSource(item.dataSource);
    setWDataSourceType(item.dataSourceType);
    setWTimeValue(item.timeValue);
    setWCanDo(item.canDo);
    setWidgetEditorOpen(true);
  }

  async function saveWidget() {
    setWidgetSaving(true);
    try {
      if (widgetMode === 'create') {
        const body = {
          AutoLoad: wAutoLoad,
          DataSource: wDataSource.trim(),
          DataSourceType: wDataSourceType.trim() || null,
          TimeValue: wTimeValue.trim() || null,
          CanDo: wCanDo.trim() || '',
          RowGuid: '',
          Id: -1,
        };
        const resp = await apiPostJson<UpsertResponse<DashboardWidgetApiRow>>(
          '/api/Data/DashboardWidget/0',
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        const apiRow = firstApiResult(resp?.Result);
        const mapped = apiRow ? mapWidgetRow(apiRow) : null;
        if (!mapped) throw new Error('Sunucu yanıt vermedi.');
        setWidgets((prev) => {
          const rest = prev.filter((x) => x.id !== mapped.id);
          return [mapped, ...rest];
        });
        showSuccessToast({ title: 'Oluşturuldu', message: 'Araç kutusu kaydedildi.' });
      } else {
        if (!editingWidget) return;
        const body = {
          AutoLoad: wAutoLoad,
          DataSource: wDataSource.trim(),
          DataSourceType: wDataSourceType.trim() || null,
          TimeValue: wTimeValue.trim() || null,
          CanDo: wCanDo.trim() || '',
          RowGuid: editingWidget.rowGuid ?? '',
          Id: editingWidget.id,
        };
        const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
          `/api/Data/DashboardWidget/${editingWidget.id}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        const next: DashboardWidgetRow = {
          ...editingWidget,
          autoLoad: wAutoLoad,
          dataSource: wDataSource.trim(),
          dataSourceType: wDataSourceType.trim(),
          timeValue: wTimeValue.trim(),
          canDo: wCanDo.trim(),
        };
        setWidgets((prev) => prev.map((x) => (x.id === next.id ? next : x)));
        showSuccessToast({ title: 'Kaydedildi', message: 'Araç kutusu güncellendi.' });
      }
      setWidgetEditorOpen(false);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Kayıt başarısız.' });
    } finally {
      setWidgetSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.container, { paddingBottom: insets.bottom + 10 }]}>
        <View style={styles.header}>
          <View style={styles.titleWrap}>
            <View style={styles.titleIconWrap}>
              <MaterialIcons name="layers" size={18} color={PRIMARY} />
            </View>
            <Text style={styles.title}>Gösterge Panelleri</Text>
          </View>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={16} color="#B91C1C" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.cardsWrap}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleWrap}>
                <MaterialIcons name="dashboard" size={17} color={PRIMARY} />
                <Text style={styles.cardTitle}>Gösterge Panelleri</Text>
              </View>
              <View style={styles.cardHeaderRight}>
                <Pressable
                  onPress={() => setFilterSheet('dash')}
                  style={styles.cardFilterButton}
                  accessibilityRole="button"
                  accessibilityLabel="Gösterge panellerini filtrele">
                  <MaterialIcons name="tune" size={16} color={PRIMARY} />
                  <Text style={styles.cardFilterButtonText}>Filtrele</Text>
                </Pressable>
                <Text style={styles.countText}>{dashboards.length}</Text>
              </View>
            </View>
            <FlatList
              data={visibleDash}
              keyExtractor={(item) => String(item.id)}
              refreshing={refreshingDash}
              onRefresh={() => void onRefreshDash()}
              contentContainerStyle={styles.listContentWithFab}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              renderItem={({ item }) => (
                <Pressable
                  style={({ pressed }) => [styles.listRowCard, pressed && styles.listRowCardPressed]}
                  onPress={() => openDashEdit(item)}
                  accessibilityRole="button">
                  <View style={styles.rowBody}>
                    <View style={styles.rowLeft}>
                      <Text style={styles.code}>{item.code || '-'}</Text>
                      <Text style={styles.name}>{item.name || '-'}</Text>
                      <Text style={styles.unitTip} numberOfLines={2}>
                        CanSite: {item.canSite || '—'} · Varsayılan: {boolLabel(item.isDefault)}
                        {item.canDo ? ` · ${item.canDo}` : ''}
                      </Text>
                    </View>
                    <Text style={[styles.badge, !item.isActive ? styles.badgeMuted : null]} numberOfLines={1}>
                      {item.isActive ? 'Aktif' : 'Pasif'}
                    </Text>
                  </View>
                  <View style={styles.rowFooter}>
                    <View style={styles.footerAction}>
                      <MaterialIcons name="edit" size={14} color={PRIMARY} />
                      <Text style={styles.footerActionText}>Düzenle</Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={18} color={MUTED} />
                  </View>
                </Pressable>
              )}
              ListEmptyComponent={
                loading ? (
                  <View style={styles.empty}>
                    <ActivityIndicator color={PRIMARY} />
                    <Text style={styles.emptyText}>Yükleniyor...</Text>
                  </View>
                ) : (
                  <View style={styles.empty}>
                    <MaterialIcons name="inbox" size={28} color={BORDER} />
                    <Text style={styles.emptyText}>Gösterge paneli bulunamadı.</Text>
                  </View>
                )
              }
            />
            <Pressable
              onPress={openDashCreate}
              style={styles.cardFab}
              accessibilityRole="button"
              accessibilityLabel="Yeni gösterge paneli">
              <MaterialIcons name="add" size={24} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleWrap}>
                <MaterialIcons name="widgets" size={17} color={PRIMARY} />
                <Text style={styles.cardTitle}>Araç Kutuları</Text>
              </View>
              <View style={styles.cardHeaderRight}>
                <Pressable
                  onPress={() => setFilterSheet('widget')}
                  style={styles.cardFilterButton}
                  accessibilityRole="button"
                  accessibilityLabel="Araç kutularını filtrele">
                  <MaterialIcons name="tune" size={16} color={PRIMARY} />
                  <Text style={styles.cardFilterButtonText}>Filtrele</Text>
                </Pressable>
                <Text style={styles.countText}>{widgets.length}</Text>
              </View>
            </View>
            <FlatList
              data={visibleWidgets}
              keyExtractor={(item) => String(item.id)}
              refreshing={refreshingWidget}
              onRefresh={() => void onRefreshWidget()}
              contentContainerStyle={styles.listContentWithFab}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              renderItem={({ item }) => (
                <Pressable
                  style={({ pressed }) => [styles.listRowCard, pressed && styles.listRowCardPressed]}
                  onPress={() => openWidgetEdit(item)}
                  accessibilityRole="button">
                  <View style={styles.rowBody}>
                    <View style={styles.rowLeft}>
                      <Text style={styles.code}>{item.dataSource || '—'}</Text>
                      <Text style={styles.name}>
                        Kaynak tipi: {item.dataSourceType || '—'}
                        {item.timeValue ? ` · Zaman: ${item.timeValue}` : ''}
                      </Text>
                      {item.canDo ? (
                        <Text style={styles.unitTip} numberOfLines={2}>
                          {item.canDo}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.rate} numberOfLines={1}>
                      {item.autoLoad ? 'Otomatik' : 'Manuel'}
                    </Text>
                  </View>
                  <View style={styles.rowFooter}>
                    <View style={styles.footerAction}>
                      <MaterialIcons name="edit" size={14} color={PRIMARY} />
                      <Text style={styles.footerActionText}>Düzenle</Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={18} color={MUTED} />
                  </View>
                </Pressable>
              )}
              ListEmptyComponent={
                loading ? (
                  <View style={styles.empty}>
                    <ActivityIndicator color={PRIMARY} />
                    <Text style={styles.emptyText}>Yükleniyor...</Text>
                  </View>
                ) : (
                  <View style={styles.empty}>
                    <MaterialIcons name="inbox" size={28} color={BORDER} />
                    <Text style={styles.emptyText}>Araç kutusu bulunamadı.</Text>
                  </View>
                )
              }
            />
            <Pressable
              onPress={openWidgetCreate}
              style={styles.cardFab}
              accessibilityRole="button"
              accessibilityLabel="Yeni araç kutusu">
              <MaterialIcons name="add" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>

      <Modal
        transparent
        visible={filterSheet != null}
        animationType="slide"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        onRequestClose={() => setFilterSheet(null)}>
        <KeyboardAvoidingView
          style={styles.filterKav}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.filterBackdrop} onPress={() => setFilterSheet(null)} />
          <View style={[styles.filterPanel, { paddingBottom: 20 + insets.bottom }]}>
            <View style={styles.filterPanelHandle} />
            <View style={styles.filterPanelHeader}>
              <Pressable
                onPress={() => setFilterSheet(null)}
                style={styles.filterPanelBackBtn}
                accessibilityRole="button"
                accessibilityLabel="Geri">
                <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
              </Pressable>
              <Text style={styles.filterPanelHeaderTitle} numberOfLines={1}>
                {filterSheet === 'dash' ? 'Gösterge filtresi' : 'Araç kutusu filtresi'}
              </Text>
              <View style={styles.filterPanelHeaderSide} />
            </View>

            <ScrollView
              style={styles.filterPanelBody}
              contentContainerStyle={styles.filterPanelBodyContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {filterSheet === 'dash' ? (
                <>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>Durum</Text>
                    <View style={styles.filterChipRow}>
                      {(
                        [
                          { k: 'all' as const, t: 'Tümü' },
                          { k: 'yes' as const, t: 'Aktif' },
                          { k: 'no' as const, t: 'Pasif' },
                        ] as const
                      ).map(({ k, t }) => {
                        const selected = dashFilterActive === k;
                        return (
                          <Pressable
                            key={k}
                            onPress={() => setDashFilterActive(k)}
                            style={[styles.filterChip, selected ? styles.filterChipActive : null]}
                            accessibilityRole="button">
                            <Text
                              style={[styles.filterChipText, selected ? styles.filterChipTextActive : null]}>
                              {t}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>Kod</Text>
                    <TextInput
                      value={dashFilterCode}
                      onChangeText={setDashFilterCode}
                      placeholder="Kod ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                      autoCapitalize="none"
                    />
                  </View>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>Ad</Text>
                    <TextInput
                      value={dashFilterName}
                      onChangeText={setDashFilterName}
                      placeholder="Ad ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                    />
                  </View>
                </>
              ) : filterSheet === 'widget' ? (
                <>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>DataSource</Text>
                    <TextInput
                      value={widgetFilterSource}
                      onChangeText={setWidgetFilterSource}
                      placeholder="Kaynak ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                      autoCapitalize="none"
                    />
                  </View>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>DataSourceType</Text>
                    <TextInput
                      value={widgetFilterType}
                      onChangeText={setWidgetFilterType}
                      placeholder="Tip ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                      autoCapitalize="none"
                    />
                  </View>
                </>
              ) : null}

              <View style={styles.filterPanelSheetActions}>
                <Pressable
                  onPress={() => {
                    if (filterSheet === 'dash') {
                      setDashFilterCode('');
                      setDashFilterName('');
                      setDashFilterActive('all');
                    } else if (filterSheet === 'widget') {
                      setWidgetFilterSource('');
                      setWidgetFilterType('');
                    }
                  }}
                  style={[styles.filterPanelSheetBtn, styles.filterPanelSheetBtnGhost]}>
                  <Text style={styles.filterPanelSheetBtnGhostText}>Temizle</Text>
                </Pressable>
                <Pressable
                  onPress={() => setFilterSheet(null)}
                  style={[styles.filterPanelSheetBtn, styles.filterPanelSheetBtnPrimary]}>
                  <Text style={styles.filterPanelSheetBtnPrimaryText}>Uygula</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={dashEditorOpen}
        animationType="slide"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (!dashSaving) setDashEditorOpen(false);
        }}>
        <View style={styles.formSheetWrap}>
          <KeyboardAvoidingView
            style={styles.formSheetRoot}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
            <View style={styles.formSheetHeader}>
              <Pressable
                onPress={() => {
                  if (!dashSaving) setDashEditorOpen(false);
                }}
                style={styles.formSheetBackBtn}
                accessibilityRole="button"
                accessibilityLabel="Geri">
                <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
              </Pressable>
              <Text style={styles.formSheetHeaderTitle} numberOfLines={1}>
                {dashMode === 'create' ? 'Yeni Gösterge Paneli' : 'Gösterge Paneli Düzenle'}
              </Text>
              <Pressable
                onPress={() => void saveDashboard()}
                disabled={dashSaving}
                style={[styles.formSheetHeaderBtn, dashSaving ? styles.formSheetHeaderBtnDisabled : null]}
                accessibilityRole="button">
                {dashSaving ? (
                  <ActivityIndicator color={PRIMARY} size="small" />
                ) : (
                  <Text style={styles.formSheetHeaderBtnPrimary}>Kaydet</Text>
                )}
              </Pressable>
            </View>
            <ScrollView
              style={styles.formSheetScroll}
              contentContainerStyle={styles.formSheetScrollContent}
              keyboardShouldPersistTaps="handled">
              <Text style={[styles.formFieldLabel, styles.formFieldLabelFirst]}>Kod *</Text>
              <TextInput
                value={dashCode}
                onChangeText={setDashCode}
                style={styles.formFieldInput}
                autoCapitalize="none"
                placeholder="Kod"
                placeholderTextColor={MUTED}
              />
              <Text style={styles.formFieldLabel}>Ad</Text>
              <TextInput
                value={dashName}
                onChangeText={setDashName}
                style={styles.formFieldInput}
                placeholder="Ad"
                placeholderTextColor={MUTED}
              />
              <Text style={styles.formFieldLabel}>CanSite</Text>
              <TextInput
                value={dashCanSite}
                onChangeText={setDashCanSite}
                style={styles.formFieldInput}
                placeholder="CanSite"
                placeholderTextColor={MUTED}
                autoCapitalize="none"
              />
              <Text style={styles.formFieldLabel}>CanDo</Text>
              <TextInput
                value={dashCanDo}
                onChangeText={setDashCanDo}
                style={styles.formFieldInput}
                placeholder="CanDo"
                placeholderTextColor={MUTED}
              />
              <View style={styles.formSwitchRow}>
                <Text style={styles.formSwitchLabel}>Varsayılan (IsDefault)</Text>
                <Switch value={dashIsDefault} onValueChange={setDashIsDefault} />
              </View>
              <View style={styles.formSwitchRow}>
                <Text style={styles.formSwitchLabel}>Aktif</Text>
                <Switch value={dashIsActive} onValueChange={setDashIsActive} />
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      <Modal
        visible={widgetEditorOpen}
        animationType="slide"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (!widgetSaving) setWidgetEditorOpen(false);
        }}>
        <View style={styles.formSheetWrap}>
          <KeyboardAvoidingView
            style={styles.formSheetRoot}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
            <View style={styles.formSheetHeader}>
              <Pressable
                onPress={() => {
                  if (!widgetSaving) setWidgetEditorOpen(false);
                }}
                style={styles.formSheetBackBtn}
                accessibilityRole="button"
                accessibilityLabel="Geri">
                <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
              </Pressable>
              <Text style={styles.formSheetHeaderTitle} numberOfLines={1}>
                {widgetMode === 'create' ? 'Yeni Araç Kutusu' : 'Araç Kutusu Düzenle'}
              </Text>
              <Pressable
                onPress={() => void saveWidget()}
                disabled={widgetSaving}
                style={[styles.formSheetHeaderBtn, widgetSaving ? styles.formSheetHeaderBtnDisabled : null]}
                accessibilityRole="button">
                {widgetSaving ? (
                  <ActivityIndicator color={PRIMARY} size="small" />
                ) : (
                  <Text style={styles.formSheetHeaderBtnPrimary}>Kaydet</Text>
                )}
              </Pressable>
            </View>
            <ScrollView
              style={styles.formSheetScroll}
              contentContainerStyle={styles.formSheetScrollContent}
              keyboardShouldPersistTaps="handled">
              <View style={[styles.formSwitchRow, styles.formSwitchRowFirst]}>
                <Text style={styles.formSwitchLabel}>AutoLoad</Text>
                <Switch value={wAutoLoad} onValueChange={setWAutoLoad} />
              </View>
              <Text style={styles.formFieldLabel}>DataSource</Text>
              <TextInput
                value={wDataSource}
                onChangeText={setWDataSource}
                style={styles.formFieldInput}
                placeholder="DataSource"
                placeholderTextColor={MUTED}
                autoCapitalize="none"
              />
              <Text style={styles.formFieldLabel}>DataSourceType</Text>
              <TextInput
                value={wDataSourceType}
                onChangeText={setWDataSourceType}
                style={styles.formFieldInput}
                placeholder="DataSourceType"
                placeholderTextColor={MUTED}
                autoCapitalize="none"
              />
              <Text style={styles.formFieldLabel}>TimeValue</Text>
              <TextInput
                value={wTimeValue}
                onChangeText={setWTimeValue}
                style={styles.formFieldInput}
                placeholder="TimeValue"
                placeholderTextColor={MUTED}
              />
              <Text style={styles.formFieldLabel}>CanDo</Text>
              <TextInput
                value={wCanDo}
                onChangeText={setWCanDo}
                style={styles.formFieldInput}
                placeholder="CanDo"
                placeholderTextColor={MUTED}
              />
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  container: { flex: 1, backgroundColor: BG, paddingHorizontal: 16, paddingTop: 14 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: TEXT, fontSize: 20, fontWeight: '900' },
  filterKav: { flex: 1, justifyContent: 'flex-end' },
  filterBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  filterPanel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: CARD,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 10,
    maxHeight: '92%',
  },
  filterPanelHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: BORDER,
    marginBottom: 12,
  },
  filterPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 8,
    paddingRight: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  filterPanelBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPanelHeaderTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  filterPanelHeaderSide: { width: 36 },
  filterPanelBody: { flexGrow: 0 },
  filterPanelBodyContent: { paddingTop: 16, gap: 14, paddingBottom: 8, paddingHorizontal: 16 },
  filterFieldBlock: { gap: 6 },
  filterFieldLabel: { color: MUTED, fontSize: 12, fontWeight: '800' },
  filterPanelInput: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: TEXT,
    fontSize: 14,
    fontWeight: '600',
  },
  filterPanelSheetActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  filterPanelSheetBtn: { flex: 1, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  filterPanelSheetBtnGhost: { borderWidth: 1, borderColor: BORDER, backgroundColor: 'transparent' },
  filterPanelSheetBtnGhostText: { color: MUTED, fontSize: 14, fontWeight: '800' },
  filterPanelSheetBtnPrimary: { backgroundColor: PRIMARY },
  filterPanelSheetBtnPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  filterChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: BORDER,
  },
  filterChipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  filterChipText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  filterChipTextActive: { color: '#FFFFFF' },
  formSheetWrap: { flex: 1 },
  formSheetRoot: { flex: 1, backgroundColor: BG },
  formSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 8,
    paddingRight: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    backgroundColor: CARD,
  },
  formSheetBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formSheetHeaderBtn: { minWidth: 72, paddingVertical: 8, paddingHorizontal: 4 },
  formSheetHeaderBtnDisabled: { opacity: 0.5 },
  formSheetHeaderTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: TEXT,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 4,
  },
  formSheetHeaderBtnPrimary: { fontSize: 16, fontWeight: '900', color: PRIMARY, textAlign: 'right' },
  formSheetScroll: { flex: 1 },
  formSheetScrollContent: { padding: 16, paddingBottom: 40 },
  formFieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: MUTED,
    marginBottom: 6,
    marginTop: 12,
  },
  formFieldLabelFirst: { marginTop: 0 },
  formFieldInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontSize: 15,
    fontWeight: '600',
    color: TEXT,
    backgroundColor: CARD,
  },
  formSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    gap: 12,
  },
  formSwitchRowFirst: { marginTop: 0 },
  formSwitchLabel: { flex: 1, color: MUTED, fontSize: 13, fontWeight: '700', paddingRight: 8 },
  errorBox: {
    marginBottom: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: { flex: 1, color: '#B91C1C', fontSize: 12, fontWeight: '600' },
  cardsWrap: { flex: 1, gap: 10 },
  card: {
    flex: 1,
    minHeight: 0,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    overflow: 'hidden',
    position: 'relative',
  },
  cardHeader: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { color: TEXT, fontSize: 14, fontWeight: '900' },
  cardHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardFilterButton: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardFilterButtonText: { color: PRIMARY, fontSize: 12, fontWeight: '900' },
  countText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  listContentWithFab: { padding: 10, paddingBottom: 68, flexGrow: 1 },
  cardFab: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 48,
    height: 48,
    borderRadius: 24,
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
  sep: { height: 8 },
  listRowCard: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    backgroundColor: '#FCFDFF',
    overflow: 'hidden',
  },
  listRowCardPressed: { opacity: 0.92 },
  rowBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 10,
  },
  rowFooter: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerActionText: { color: PRIMARY, fontSize: 13, fontWeight: '800' },
  rowLeft: { flex: 1, minWidth: 0 },
  code: { color: PRIMARY, fontSize: 12, fontWeight: '900' },
  name: { color: TEXT, fontSize: 13, fontWeight: '600', marginTop: 2 },
  unitTip: { color: MUTED, fontSize: 11, fontWeight: '600', marginTop: 4 },
  badge: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    overflow: 'hidden',
  },
  badgeMuted: {
    opacity: 0.75,
    borderColor: BORDER,
    backgroundColor: '#F1F5F9',
  },
  rate: {
    color: '#065F46',
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    backgroundColor: '#ECFDF5',
    overflow: 'hidden',
  },
  empty: {
    flex: 1,
    minHeight: 90,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyText: { color: MUTED, fontSize: 12, fontWeight: '600', textAlign: 'center' },
});
