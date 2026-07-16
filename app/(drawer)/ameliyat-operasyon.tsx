import { BG, BORDER, CARD, EMPTY_FILTERS, MUTED, PRIMARY, TEXT } from '@/components/ameliyat-operasyon/constants';
import { FilterSheet } from '@/components/ameliyat-operasyon/FilterSheet';
import { OperasyonCard } from '@/components/ameliyat-operasyon/OperasyonCard';
import { OperasyonFormSheet } from '@/components/ameliyat-operasyon/OperasyonFormSheet';
import type { FormPickerKey } from '@/components/ameliyat-operasyon/types';
import { useAmeliyatOperasyon } from '@/components/ameliyat-operasyon/useAmeliyatOperasyon';
import { mergeDatePart, mergeTimePart } from '@/components/ameliyat-operasyon/utils';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function AmeliyatOperasyon() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ editOpId?: string }>();
  const handledEditIdRef = React.useRef<string | null>(null);
  const {
    rows,
    loading,
    refreshing,
    loadingMore,
    error,
    onRefresh,
    onEndReached,
    filterOpen,
    setFilterOpen,
    filters,
    filterDraft,
    setFilterDraft,
    activeFilterCount,
    statusOptions,
    applyFilters,
    filterDateDraft,
    setFilterDateDraft,
    sheetOpen,
    editing,
    form,
    setForm,
    formPicker,
    setFormPicker,
    openCreate,
    openEdit,
    closeSheet,
    openFormPicker,
    saving,
    onSave,
    approveFromForm,
    deletingOp,
    deleteOperation,
    approvalOpId,
    toggleApproval,
    selectOpen,
    setSelectOpen,
    selectQuery,
    setSelectQuery,
    selectResults,
    selectError,
    prefetching,
    openSelect,
    retrySelect,
    handleSelectItem,
    isItemSelected,
    detailEdit,
    detailDraft,
    setDetailDraft,
    openDetailNew,
    openDetailEdit,
    closeDetailEdit,
    saveDetail,
    deleteDetail,
    pickImages,
  } = useAmeliyatOperasyon();

  React.useEffect(() => {
    const editOpIdRaw = params.editOpId;
    if (!editOpIdRaw || handledEditIdRef.current === editOpIdRaw) return;
    const editOpId = Number(editOpIdRaw);
    if (!Number.isFinite(editOpId)) return;
    const target = rows.find((r) => r.opId === editOpId);
    if (!target) return;
    handledEditIdRef.current = editOpIdRaw;
    openEdit(target);
    router.replace('/(drawer)/ameliyat-operasyon');
  }, [params.editOpId, rows, openEdit, router]);

  function onFormPickerConfirm(key: FormPickerKey, value: Date) {
    setForm((p) => {
      switch (key) {
        case 'planDate':  return { ...p, planDateTime: mergeDatePart(p.planDateTime, value) };
        case 'planTime':  return { ...p, planDateTime: mergeTimePart(p.planDateTime, value) };
        case 'startDate': return { ...p, startDateTime: mergeDatePart(p.startDateTime, value) };
        case 'startTime': return { ...p, startDateTime: mergeTimePart(p.startDateTime, value) };
        case 'endDate':   return { ...p, endDateTime: mergeDatePart(p.endDateTime, value) };
        case 'endTime':   return { ...p, endDateTime: mergeTimePart(p.endDateTime, value) };
        default: return p;
      }
    });
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Ameliyat Operasyon</Text>
            <View style={styles.titleActions}>
              {activeFilterCount ? (
                <Pressable
                  onPress={() => {
                    setFilterDraft(EMPTY_FILTERS);
                    applyFilters(EMPTY_FILTERS);
                  }}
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
                style={[styles.filterButton, activeFilterCount ? styles.filterButtonCompact : styles.filterButtonWide]}
                accessibilityRole="button">
                <MaterialIcons name="tune" size={18} color={PRIMARY} />
                <Text style={styles.filterButtonText}>Filtrele{activeFilterCount ? ` (${activeFilterCount})` : ''}</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: 120 + insets.bottom }]}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onEndReachedThreshold={0.4}
          onEndReached={onEndReached}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          renderItem={({ item }) => (
            <OperasyonCard
              item={item}
              onPress={openEdit}
              onToggleApproval={toggleApproval}
              approvalBusy={approvalOpId === item.opId}
            />
          )}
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
          ListFooterComponent={
            loadingMore && !loading ? (
              <View style={styles.footerLoading}>
                <ActivityIndicator />
                <Text style={styles.footerLoadingText}>Daha fazla yükleniyor...</Text>
              </View>
            ) : null
          }
        />

        <FilterSheet
          visible={filterOpen}
          onClose={() => setFilterOpen(false)}
          filterDraft={filterDraft}
          setFilterDraft={setFilterDraft}
          onApply={applyFilters}
          onClear={() => setFilterDraft(EMPTY_FILTERS)}
          statusOptions={statusOptions}
          filterDateDraft={filterDateDraft}
          setFilterDateDraft={setFilterDateDraft}
        />

        <Pressable onPress={openCreate} style={[styles.fab, { bottom: 18 + insets.bottom }]} accessibilityRole="button" accessibilityLabel="Yeni">
          <MaterialIcons name="add" size={28} color="#FFFFFF" />
        </Pressable>

        <OperasyonFormSheet
          visible={sheetOpen}
          onClose={closeSheet}
          editing={editing}
          form={form}
          setForm={setForm}
          formPicker={formPicker}
          setFormPicker={setFormPicker}
          onFormPickerConfirm={onFormPickerConfirm}
          openFormPicker={openFormPicker}
          saving={saving}
          onSave={onSave}
          deletingOp={deletingOp}
          onDeleteOperation={deleteOperation}
          approvalBusy={approvalOpId === editing?.opId}
          onApprove={approveFromForm}
          onToggleApproval={toggleApproval}
          selectOpen={selectOpen}
          setSelectOpen={setSelectOpen}
          selectQuery={selectQuery}
          setSelectQuery={setSelectQuery}
          selectResults={selectResults}
          selectError={selectError}
          prefetching={prefetching}
          openSelect={openSelect}
          retrySelect={retrySelect}
          handleSelectItem={handleSelectItem}
          isItemSelected={isItemSelected}
          detailEdit={detailEdit}
          detailDraft={detailDraft}
          setDetailDraft={setDetailDraft}
          openDetailNew={openDetailNew}
          openDetailEdit={openDetailEdit}
          closeDetailEdit={closeDetailEdit}
          saveDetail={saveDetail}
          deleteDetail={deleteDetail}
          pickImages={pickImages}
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
    paddingBottom: 10,
    backgroundColor: BG,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: TEXT, fontSize: 20, fontWeight: '900' },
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
  listContent: { padding: 16, paddingBottom: 120 },
  sep: { height: 10 },
  empty: { paddingTop: 24, alignItems: 'center' },
  emptyTitle: { color: TEXT, fontSize: 16, fontWeight: '900' },
  emptySub: { color: MUTED, fontSize: 13, marginTop: 6, textAlign: 'center' },
  footerLoading: { paddingVertical: 16, alignItems: 'center', gap: 8 },
  footerLoadingText: { color: MUTED, fontSize: 12, fontWeight: '800' },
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
