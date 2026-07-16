import {
  BG, BORDER, CARD, EMPTY_FATURA_FILTERS, MUTED, PRIMARY, TEXT,
} from '@/components/fatura-esleme/constants';
import { EslemeSheet } from '@/components/fatura-esleme/EslemeSheet';
import { FaturaCard } from '@/components/fatura-esleme/FaturaCard';
import { FaturaFilterSheet } from '@/components/fatura-esleme/FaturaFilterSheet';
import { FaturaFormSheet } from '@/components/fatura-esleme/FaturaFormSheet';
import { useFaturaEsleme } from '@/components/fatura-esleme/useFaturaEsleme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator, FlatList, Pressable,
  SafeAreaView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function FaturaEsleme() {
  const insets = useSafeAreaInsets();
  const {
    rows, loading, refreshing, loadingMore, error,
    onRefresh, onEndReached,
    filterOpen, setFilterOpen,
    filters, filterDraft, setFilterDraft,
    activeFilterCount, applyFilters,
    filterDateDraft, setFilterDateDraft,
    sheetOpen, selectedFatura,
    eslemeler, loadingEslemeler,
    openSheet, closeSheet,
    hastaneResults, hastanePrefetching,
    formOpen, formMode, form, setForm,
    saving, saveFatura, deletingFatura, deleteFatura,
    openFormCreate, openFormEdit, closeForm,
    savingNewEsleme, savingEslemeDetail, deletingEsleme,
    saveNewEsleme, updateEslemeRow, deleteEslemeRow,
  } = useFaturaEsleme();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.titleLeft}>
              <View style={styles.titleIconWrap}>
                <MaterialIcons name="receipt-long" size={18} color={PRIMARY} />
              </View>
              <Text style={styles.title}>Fatura Eşleme</Text>
            </View>
            <View style={styles.titleActions}>
              {activeFilterCount > 0 ? (
                <Pressable
                  onPress={() => {
                    setFilterDraft(EMPTY_FATURA_FILTERS);
                    applyFilters(EMPTY_FATURA_FILTERS);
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
                style={[
                  styles.filterButton,
                  activeFilterCount > 0 ? styles.filterButtonCompact : styles.filterButtonWide,
                ]}
                accessibilityRole="button">
                <MaterialIcons name="tune" size={18} color={PRIMARY} />
                <Text style={styles.filterButtonText}>
                  Filtrele{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Active filter badges */}
          {(filters.status !== 'Tümü' || filters.docDateFrom || filters.docDateTo) ? (
            <View style={styles.activeBadgeRow}>
              {filters.status !== 'Tümü' ? (
                <View style={styles.activeBadge}>
                  <MaterialIcons name="filter-list" size={12} color={PRIMARY} />
                  <Text style={styles.activeBadgeText}>{filters.status}</Text>
                </View>
              ) : null}
              {filters.docDateFrom ? (
                <View style={styles.activeBadge}>
                  <MaterialIcons name="event" size={12} color={PRIMARY} />
                  <Text style={styles.activeBadgeText}>
                    {filters.docDateFrom.toLocaleDateString('tr-TR')}
                  </Text>
                </View>
              ) : null}
              {filters.docDateTo ? (
                <View style={styles.activeBadge}>
                  <MaterialIcons name="event" size={12} color={PRIMARY} />
                  <Text style={styles.activeBadgeText}>
                    {filters.docDateTo.toLocaleDateString('tr-TR')}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* List */}
        <FlatList
          data={rows}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[styles.listContent, { paddingBottom: 96 + insets.bottom }]}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onEndReachedThreshold={0.4}
          onEndReached={onEndReached}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          renderItem={({ item }) => (
            <FaturaCard
              item={item}
              onPress={openSheet}
              onPressEsleme={openSheet}
            />
          )}
          ListEmptyComponent={
            loading ? (
              <View style={styles.empty}>
                <ActivityIndicator color={PRIMARY} />
                <Text style={styles.emptySub}>Yükleniyor...</Text>
              </View>
            ) : (
              <View style={styles.empty}>
                <MaterialIcons
                  name={error ? 'error-outline' : 'inbox'}
                  size={40}
                  color={BORDER}
                />
                <Text style={styles.emptyTitle}>{error ? 'Hata' : 'Kayıt yok'}</Text>
                <Text style={styles.emptySub}>
                  {error ?? 'Filtreleri değiştirip tekrar deneyin.'}
                </Text>
              </View>
            )
          }
          ListFooterComponent={
            loadingMore && !loading ? (
              <View style={styles.footerLoading}>
                <ActivityIndicator color={PRIMARY} />
                <Text style={styles.footerLoadingText}>Daha fazla yükleniyor...</Text>
              </View>
            ) : null
          }
        />

        {/* FAB */}
        <Pressable
          onPress={openFormCreate}
          style={[styles.fab, { bottom: 28 + insets.bottom }]}
          accessibilityRole="button"
          accessibilityLabel="Yeni fatura oluştur">
          <MaterialIcons name="add" size={28} color="#FFFFFF" />
        </Pressable>

        {/* Filter Sheet */}
        <FaturaFilterSheet
          visible={filterOpen}
          onClose={() => setFilterOpen(false)}
          filterDraft={filterDraft}
          setFilterDraft={setFilterDraft}
          onApply={applyFilters}
          onClear={() => setFilterDraft(EMPTY_FATURA_FILTERS)}
          filterDateDraft={filterDateDraft}
          setFilterDateDraft={setFilterDateDraft}
        />

        {/* Esleme Sheet */}
        <EslemeSheet
          visible={sheetOpen}
          onClose={closeSheet}
          fatura={selectedFatura}
          eslemeler={eslemeler}
          loadingEslemeler={loadingEslemeler}
          savingNewEsleme={savingNewEsleme}
          savingEslemeDetail={savingEslemeDetail}
          deletingEsleme={deletingEsleme}
          onSaveNew={saveNewEsleme}
          onUpdate={updateEslemeRow}
          onDelete={deleteEslemeRow}
          onEditFatura={(fatura) => {
            closeSheet();
            setTimeout(() => openFormEdit(fatura), 120);
          }}
        />

        {/* Fatura Form (Create / Edit) */}
        <FaturaFormSheet
          visible={formOpen}
          mode={formMode}
          form={form}
          setForm={setForm}
          onClose={closeForm}
          onSave={saveFatura}
          onDelete={deleteFatura}
          saving={saving}
          deleting={deletingFatura}
          hastaneResults={hastaneResults}
          hastanePrefetching={hastanePrefetching}
        />
      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  container: { flex: 1, backgroundColor: BG },
  header: {
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10,
    backgroundColor: BG, gap: 8,
  },
  titleRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', gap: 12,
  },
  titleLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleIconWrap: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center',
  },
  title: { color: TEXT, fontSize: 20, fontWeight: '900' },
  titleActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  clearFiltersBtn: {
    height: 36, width: 36, borderRadius: 18,
    backgroundColor: CARD, borderWidth: 1, borderColor: BORDER,
    alignItems: 'center', justifyContent: 'center',
  },
  filterButton: {
    height: 36, paddingHorizontal: 12, borderRadius: 999,
    backgroundColor: CARD, borderWidth: 1, borderColor: BORDER,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  filterButtonWide: { minWidth: 132, paddingHorizontal: 16, justifyContent: 'center' },
  filterButtonCompact: { minWidth: 0 },
  filterButtonText: { color: PRIMARY, fontSize: 13, fontWeight: '900' },
  activeBadgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  activeBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
    backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE',
  },
  activeBadgeText: { color: PRIMARY, fontSize: 12, fontWeight: '700' },
  listContent: { padding: 16, paddingBottom: 40 },
  sep: { height: 10 },
  empty: { paddingTop: 48, alignItems: 'center', gap: 8 },
  emptyTitle: { color: TEXT, fontSize: 16, fontWeight: '900' },
  emptySub: { color: MUTED, fontSize: 13, marginTop: 2, textAlign: 'center' },
  footerLoading: { paddingVertical: 16, alignItems: 'center', gap: 8 },
  footerLoadingText: { color: MUTED, fontSize: 12, fontWeight: '800' },
  fab: {
    position: 'absolute', right: 20,
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: PRIMARY,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 8,
  },
});
