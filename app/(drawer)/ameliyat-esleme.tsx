import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmeliyatEslemeCard } from '@/components/ameliyat-esleme/AmeliyatEslemeCard';
import { BG, BORDER, CARD, EMPTY_ESLEME_FILTERS, MUTED, PRIMARY, TEXT } from '@/components/ameliyat-esleme/constants';
import { EslemeFilterSheet } from '@/components/ameliyat-esleme/EslemeFilterSheet';
import { FaturaEslemeSheet } from '@/components/ameliyat-esleme/FaturaEslemeSheet';
import { useAmeliyatEsleme } from '@/components/ameliyat-esleme/useAmeliyatEsleme';
import { useRouter } from 'expo-router';

export default function AmeliyatEsleme() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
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
    applyFilters,
    filterDateDraft,
    setFilterDateDraft,
    sheetOpen,
    selectedAmeliyat,
    faturaBelgeNo,
    setFaturaBelgeNo,
    eslesenTutar,
    setEslesenTutar,
    faturaForm,
    setFaturaForm,
    newFaturaExpanded,
    setNewFaturaExpanded,
    saving,
    onSave,
    openEsleme,
    closeSheet,
    hastaneResults,
    hastanePrefetching,
    hastaneError,
    existingEslemeler,
    loadingEslemeler,
    onSaveEslemeDetail,
    onDeleteEsleme,
    savingDetail,
    deletingEsleme,
    invoices,
    loadingInvoices,
    invoiceError,
    createNewFatura,
    savingNewFatura,
    opDetail,
    loadingOpDetail,
    fetchOpDetail,
    closeOpDetail,
  } = useAmeliyatEsleme();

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
              <Text style={styles.title}>Ameliyat Eşleme</Text>
            </View>
            <View style={styles.titleActions}>
              {activeFilterCount > 0 ? (
                <Pressable
                  onPress={() => {
                    setFilterDraft(EMPTY_ESLEME_FILTERS);
                    applyFilters(EMPTY_ESLEME_FILTERS);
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

          {/* Status indicator */}
          {filters.status !== 'Tümü' ? (
            <View style={styles.activeFilterBadge}>
              <MaterialIcons name="filter-list" size={13} color={PRIMARY} />
              <Text style={styles.activeFilterBadgeText}>{filters.status}</Text>
            </View>
          ) : null}
        </View>

        {/* List */}
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: 40 + insets.bottom }]}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onEndReachedThreshold={0.4}
          onEndReached={onEndReached}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          renderItem={({ item }) => (
            <AmeliyatEslemeCard item={item} onPress={openEsleme} />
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

        {/* Filter Sheet */}
        <EslemeFilterSheet
          visible={filterOpen}
          onClose={() => setFilterOpen(false)}
          filterDraft={filterDraft}
          setFilterDraft={setFilterDraft}
          onApply={applyFilters}
          onClear={() => setFilterDraft(EMPTY_ESLEME_FILTERS)}
          filterDateDraft={filterDateDraft}
          setFilterDateDraft={setFilterDateDraft}
        />

        {/* Fatura Eşleme Sheet */}
        <FaturaEslemeSheet
          visible={sheetOpen}
          onClose={closeSheet}
          ameliyat={selectedAmeliyat}
          faturaForm={faturaForm}
          setFaturaForm={setFaturaForm}
          faturaBelgeNo={faturaBelgeNo}
          setFaturaBelgeNo={setFaturaBelgeNo}
          eslesenTutar={eslesenTutar}
          setEslesenTutar={setEslesenTutar}
          saving={saving}
          onSave={onSave}
          hastaneResults={hastaneResults}
          hastanePrefetching={hastanePrefetching}
          hastaneError={hastaneError}
          newFaturaExpanded={newFaturaExpanded}
          setNewFaturaExpanded={setNewFaturaExpanded}
          existingEslemeler={existingEslemeler}
          loadingEslemeler={loadingEslemeler}
          onSaveEslemeDetail={onSaveEslemeDetail}
          onDeleteEsleme={onDeleteEsleme}
          savingDetail={savingDetail}
          deletingEsleme={deletingEsleme}
          invoices={invoices}
          loadingInvoices={loadingInvoices}
          invoiceError={invoiceError}
          onCreateNewFatura={createNewFatura}
          savingNewFatura={savingNewFatura}
          opDetail={opDetail}
          loadingOpDetail={loadingOpDetail}
          onOpenOpDetail={() => selectedAmeliyat && fetchOpDetail(selectedAmeliyat.opId)}
          onEditAmeliyat={(opId) => {
            closeSheet();
            setTimeout(() => {
              router.push(`/(drawer)/ameliyat-operasyon?editOpId=${opId}`);
            }, 120);
          }}
          onCloseOpDetail={closeOpDetail}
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
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  activeFilterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  activeFilterBadgeText: { color: PRIMARY, fontSize: 12, fontWeight: '700' },
  listContent: { padding: 16, paddingBottom: 40 },
  sep: { height: 10 },
  empty: { paddingTop: 48, alignItems: 'center', gap: 8 },
  emptyTitle: { color: TEXT, fontSize: 16, fontWeight: '900' },
  emptySub: { color: MUTED, fontSize: 13, marginTop: 2, textAlign: 'center' },
  footerLoading: { paddingVertical: 16, alignItems: 'center', gap: 8 },
  footerLoadingText: { color: MUTED, fontSize: 12, fontWeight: '800' },
});
