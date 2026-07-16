import {
  BG,
  BORDER,
  CARD,
  MUTED,
  PRIMARY,
  TEXT,
} from '@/components/fatura-esleme/constants';
import { MED_ACTIVE_STATUS_CHIP_GROUP } from '@/components/medikal-common/medikalActiveStatusFilter';
import { MedikalMultiFilterSheet } from '@/components/medikal-common/MedikalMultiFilterSheet';
import {
  EMPTY_ITEM_GROUP_FILTERS,
  MED_ITEM_GROUP_FILTER_FIELDS,
} from '@/components/medikal-common/medikalItemGroupFilters';
import { MedItemGroupCard } from '@/components/medikal-urun-grubu/MedItemGroupCard';
import { MedItemGroupDetailSheet } from '@/components/medikal-urun-grubu/MedItemGroupDetailSheet';
import type { MedItemGroupRow } from '@/components/medikal-urun-grubu/types';
import { useMedikalUrunGrubu } from '@/components/medikal-urun-grubu/useMedikalUrunGrubu';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export default function MedikalUrunGrubu() {
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<MedItemGroupRow | null>(null);
  const [creating, setCreating] = useState(false);
  const {
    rows,
    loading,
    refreshing,
    loadingMore,
    error,
    filterOpen,
    setFilterOpen,
    filters,
    filterDraft,
    setFilterDraft,
    applyFilters,
    activeFilterCount,
    onRefresh,
    onEndReached,
    patchRow,
    addRow,
    removeRow,
  } = useMedikalUrunGrubu();

  function closeSheet() {
    setCreating(false);
    setSelected(null);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.titleLeft}>
              <View style={styles.titleIconWrap}>
                <MaterialIcons name="folder" size={18} color={PRIMARY} />
              </View>
              <Text style={styles.title}>Medikal Ürün Grubu</Text>
            </View>
            <View style={styles.titleActions}>
              {activeFilterCount > 0 ? (
                <Pressable
                  onPress={() => {
                    setFilterDraft(EMPTY_ITEM_GROUP_FILTERS);
                    applyFilters(EMPTY_ITEM_GROUP_FILTERS);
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
        </View>

        {loading && !refreshing ? (
          <View style={styles.center}>
            <ActivityIndicator color={PRIMARY} />
            <Text style={styles.hint}>Yükleniyor…</Text>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: 120 + insets.bottom },
            ]}
            refreshing={refreshing}
            onRefresh={onRefresh}
            onEndReachedThreshold={0.45}
            onEndReached={onEndReached}
            ItemSeparatorComponent={() => <View style={styles.sep} />}
            ListEmptyComponent={
              error ? (
                <View style={styles.errorBox}>
                  <MaterialIcons name="error-outline" size={22} color="#B91C1C" />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : (
                <View style={styles.empty}>
                  <MaterialIcons name="folder-open" size={40} color={MUTED} />
                  <Text style={styles.emptyTitle}>Kayıt bulunamadı</Text>
                  <Text style={styles.emptySub}>Filtreleri temizleyip tekrar deneyin.</Text>
                </View>
              )
            }
            ListFooterComponent={
              loadingMore ? (
                <View style={styles.footerLoad}>
                  <ActivityIndicator color={PRIMARY} />
                </View>
              ) : null
            }
            renderItem={({ item }) => (
              <MedItemGroupCard item={item} onPress={() => setSelected(item)} />
            )}
          />
        )}
      </View>

      <Pressable
        onPress={() => setCreating(true)}
        style={[styles.fab, { bottom: 18 + insets.bottom }]}
        accessibilityRole="button"
        accessibilityLabel="Yeni ürün grubu">
        <MaterialIcons name="add" size={28} color="#FFFFFF" />
      </Pressable>

      <MedikalMultiFilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        filterDraft={filterDraft}
        setFilterDraft={setFilterDraft}
        fields={MED_ITEM_GROUP_FILTER_FIELDS}
        chipGroups={[MED_ACTIVE_STATUS_CHIP_GROUP]}
        onApply={applyFilters}
        onClear={() => setFilterDraft(EMPTY_ITEM_GROUP_FILTERS)}
      />

      <MedItemGroupDetailSheet
        visible={creating || selected != null}
        mode={creating ? 'create' : 'edit'}
        row={selected}
        onClose={closeSheet}
        onSaved={(row) => {
          if (creating) addRow(row);
          else patchRow(row);
        }}
        onDeleted={removeRow}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: BG,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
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
  titleLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  titleIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: '900', color: TEXT, flexShrink: 1 },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    flexGrow: 1,
  },
  sep: { height: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  hint: { color: MUTED, fontSize: 13, fontWeight: '600' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    marginTop: 24,
  },
  errorText: { flex: 1, color: '#B91C1C', fontSize: 14, fontWeight: '600', lineHeight: 20 },
  empty: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 24 },
  emptyTitle: { marginTop: 12, fontSize: 16, fontWeight: '800', color: TEXT },
  emptySub: { marginTop: 6, fontSize: 13, color: MUTED, textAlign: 'center', fontWeight: '600' },
  footerLoad: { paddingVertical: 16, alignItems: 'center' },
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
