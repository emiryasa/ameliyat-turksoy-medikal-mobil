import {
  BG,
  BORDER,
  CARD,
  EMPTY_TESLIM_FILTERS,
  MUTED,
  PRIMARY,
  TEXT,
} from '@/components/teslim-formlari/constants';
import { TeslimFilterSheet } from '@/components/teslim-formlari/TeslimFilterSheet';
import { TeslimFormCard } from '@/components/teslim-formlari/TeslimFormCard';
import { TeslimFormSheet } from '@/components/teslim-formlari/TeslimFormSheet';
import { useTeslimFormlari } from '@/components/teslim-formlari/useTeslimFormlari';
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

export default function TeslimFormlari() {
  const insets = useSafeAreaInsets();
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
    selectedTeslim,
    masterForm,
    setMasterForm,
    openSheet,
    closeSheet,
    saveMaster,
    savingMaster,
    deleteMaster,
    deletingMaster,
    deliveryLines,
    loadingLines,
    invoices,
    loadingInvoices,
    invoiceError,
    faturaBelgeNo,
    setFaturaBelgeNo,
    linkInvoice,
    linking,
    detailLine,
    detailBelgeNo,
    setDetailBelgeNo,
    openLineDetail,
    closeLineDetail,
    saveLineDetail,
    deleteLine,
    savingLine,
    deletingLine,
    applyInvoiceToDetail,
    applyInvoiceToLinkForm,
  } = useTeslimFormlari();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.titleLeft}>
              <View style={styles.titleIconWrap}>
                <MaterialIcons name="local-shipping" size={18} color={PRIMARY} />
              </View>
              <Text style={styles.title}>Teslim Formları</Text>
            </View>
            <View style={styles.titleActions}>
              {activeFilterCount > 0 ? (
                <Pressable
                  onPress={() => {
                    setFilterDraft(EMPTY_TESLIM_FILTERS);
                    applyFilters(EMPTY_TESLIM_FILTERS);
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

          {(filters.approved !== 'Tümü' || filters.docDateFrom || filters.docDateTo) ? (
            <View style={styles.activeBadgeRow}>
              {filters.approved !== 'Tümü' ? (
                <View style={styles.activeBadge}>
                  <MaterialIcons name="verified" size={12} color={PRIMARY} />
                  <Text style={styles.activeBadgeText}>{filters.approved}</Text>
                </View>
              ) : null}
              {filters.docDateFrom ? (
                <View style={styles.activeBadge}>
                  <MaterialIcons name="event" size={12} color={PRIMARY} />
                  <Text style={styles.activeBadgeText}>{filters.docDateFrom.toLocaleDateString('tr-TR')}</Text>
                </View>
              ) : null}
              {filters.docDateTo ? (
                <View style={styles.activeBadge}>
                  <MaterialIcons name="event" size={12} color={PRIMARY} />
                  <Text style={styles.activeBadgeText}>{filters.docDateTo.toLocaleDateString('tr-TR')}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        <FlatList
          data={rows}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[styles.listContent, { paddingBottom: 40 + insets.bottom }]}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onEndReachedThreshold={0.4}
          onEndReached={onEndReached}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          renderItem={({ item }) => <TeslimFormCard item={item} onPress={openSheet} />}
          ListEmptyComponent={
            loading ? (
              <View style={styles.empty}>
                <ActivityIndicator color={PRIMARY} />
                <Text style={styles.emptySub}>Yükleniyor...</Text>
              </View>
            ) : (
              <View style={styles.empty}>
                <MaterialIcons name={error ? 'error-outline' : 'inbox'} size={40} color={BORDER} />
                <Text style={styles.emptyTitle}>{error ? 'Hata' : 'Kayıt yok'}</Text>
                <Text style={styles.emptySub}>{error ?? 'Filtreleri değiştirip tekrar deneyin.'}</Text>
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

        <TeslimFilterSheet
          visible={filterOpen}
          onClose={() => setFilterOpen(false)}
          filterDraft={filterDraft}
          setFilterDraft={setFilterDraft}
          onApply={applyFilters}
          onClear={() => setFilterDraft(EMPTY_TESLIM_FILTERS)}
          filterDateDraft={filterDateDraft}
          setFilterDateDraft={setFilterDateDraft}
        />

        <TeslimFormSheet
          visible={sheetOpen}
          onClose={closeSheet}
          selected={selectedTeslim}
          masterForm={masterForm}
          setMasterForm={setMasterForm}
          onSaveMaster={saveMaster}
          savingMaster={savingMaster}
          deletingMaster={deletingMaster}
          onDeleteMaster={deleteMaster}
          deliveryLines={deliveryLines}
          loadingLines={loadingLines}
          invoices={invoices}
          loadingInvoices={loadingInvoices}
          invoiceError={invoiceError}
          faturaBelgeNo={faturaBelgeNo}
          setFaturaBelgeNo={setFaturaBelgeNo}
          onLinkInvoice={linkInvoice}
          linking={linking}
          onOpenLine={openLineDetail}
          detailLine={detailLine}
          detailBelgeNo={detailBelgeNo}
          setDetailBelgeNo={setDetailBelgeNo}
          onCloseLineDetail={closeLineDetail}
          onSaveLineDetail={saveLineDetail}
          onDeleteLine={deleteLine}
          savingLine={savingLine}
          deletingLine={deletingLine}
          applyInvoiceToDetail={applyInvoiceToDetail}
          applyInvoiceToLinkForm={applyInvoiceToLinkForm}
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
  activeBadgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  activeBadgeText: { color: PRIMARY, fontSize: 12, fontWeight: '700' },
  listContent: { padding: 16, paddingBottom: 40 },
  sep: { height: 10 },
  empty: { paddingTop: 48, alignItems: 'center', gap: 8 },
  emptyTitle: { color: TEXT, fontSize: 16, fontWeight: '900' },
  emptySub: { color: MUTED, fontSize: 13, marginTop: 2, textAlign: 'center' },
  footerLoading: { paddingVertical: 16, alignItems: 'center', gap: 8 },
  footerLoadingText: { color: MUTED, fontSize: 12, fontWeight: '800' },
});
