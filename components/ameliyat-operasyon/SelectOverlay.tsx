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
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BORDER, CARD, MUTED, PRIMARY, TEXT } from './constants';
import type { SearchItem, SearchTable } from './types';
import { resolveItemName } from './utils';

type Props = {
  selectOpen: {
    table?: SearchTable;
    field?: string;
    title: string;
    multi: boolean;
  } | null;
  onClose: () => void;
  selectQuery: string;
  setSelectQuery: (v: string) => void;
  selectResults: SearchItem[];
  selectError: string | null;
  prefetching: boolean;
  onRetry: () => void;
  isItemSelected: (it: SearchItem) => boolean;
  onSelectItem: (it: SearchItem) => void;
  selectedCount: number;
};

export function SelectOverlay({
  selectOpen,
  onClose,
  selectQuery,
  setSelectQuery,
  selectResults,
  selectError,
  prefetching,
  onRetry,
  isItemSelected,
  onSelectItem,
  selectedCount,
}: Props) {
  const insets = useSafeAreaInsets();

  // iOS/Web: overlay panel inside the sheet modal
  if (Platform.OS !== 'android') {
    if (!selectOpen) return null;
    return (
      <View style={styles.overlayPanel}>
        <View style={styles.overlayHeader}>
          <Pressable onPress={onClose} style={styles.overlayBackBtn} accessibilityRole="button">
            <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
          </Pressable>
          <Text style={styles.overlayTitle}>{selectOpen.title}</Text>
          {selectOpen.multi ? (
            <Pressable onPress={onClose} style={styles.overlayDoneBtn} accessibilityRole="button">
              <Text style={styles.overlayDoneBtnText}>Bitti</Text>
            </Pressable>
          ) : (
            <View style={{ width: 52 }} />
          )}
        </View>

        {selectOpen.multi && selectedCount > 0 ? (
          <View style={styles.overlaySelectedBadge}>
            <MaterialIcons name="check-circle" size={14} color={PRIMARY} />
            <Text style={styles.overlaySelectedBadgeText}>{selectedCount} seçildi</Text>
          </View>
        ) : null}

        <View style={styles.overlaySearch}>
          <MaterialIcons name="search" size={18} color={MUTED} />
          <TextInput
            value={selectQuery}
            onChangeText={setSelectQuery}
            placeholder="Ara..."
            placeholderTextColor={MUTED}
            style={styles.overlaySearchInput}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
          />
          {selectQuery.length > 0 && (
            <Pressable onPress={() => setSelectQuery('')} accessibilityRole="button">
              <MaterialIcons name="backspace" size={16} color={MUTED} />
            </Pressable>
          )}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.overlayList, { paddingBottom: 24 + insets.bottom }]}
          keyboardShouldPersistTaps="handled">
          {prefetching ? (
            <View style={styles.footerLoading}>
              <ActivityIndicator color={PRIMARY} />
              <Text style={styles.footerLoadingText}>Yükleniyor...</Text>
            </View>
          ) : selectError ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Hata</Text>
              <Text style={styles.emptySub}>{selectError}</Text>
              <Pressable onPress={onRetry} style={styles.retryButton} accessibilityRole="button">
                <MaterialIcons name="refresh" size={17} color="#FFFFFF" />
                <Text style={styles.retryButtonText}>Tekrar Dene</Text>
              </Pressable>
            </View>
          ) : selectResults.length === 0 ? (
            <View style={styles.empty}>
              <MaterialIcons name="search-off" size={32} color={BORDER} />
              <Text style={styles.emptySub}>Sonuç bulunamadı</Text>
            </View>
          ) : (
            selectResults.map((it) => {
              const selected = isItemSelected(it);
              const displayName = resolveItemName(it);
              const sub = it.Code ?? it.ShortName;
              return (
                <Pressable
                  key={it.Id}
                  onPress={() => onSelectItem(it)}
                  style={[styles.overlayRow, selected && styles.overlayRowSelected]}>
                  <View style={[styles.overlayRowAvatar, selected && styles.overlayRowAvatarSelected]}>
                    <Text style={[styles.overlayRowAvatarText, selected && styles.overlayRowAvatarTextSelected]}>
                      {displayName.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.overlayRowTitle, selected && styles.overlayRowTitleSelected]}>{displayName}</Text>
                    {sub ? <Text style={styles.overlayRowSub}>{sub}</Text> : null}
                  </View>
                  <View style={[styles.overlayRowCheck, selected && styles.overlayRowCheckSelected]}>
                    {selected && <MaterialIcons name="check" size={14} color="#FFFFFF" />}
                  </View>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </View>
    );
  }

  // Android: bottom sheet modal
  return (
    <Modal
      transparent
      visible={!!selectOpen}
      animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'}
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior="height"
        keyboardVerticalOffset={0}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Pressable onPress={onClose} style={styles.sheetBackBtn} accessibilityRole="button">
              <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
            </Pressable>
            <Text style={styles.sheetTitle}>{selectOpen?.title ?? 'Seç'}</Text>
            {selectOpen?.multi ? (
              <Pressable onPress={onClose} style={styles.overlayDoneBtn} accessibilityRole="button">
                <Text style={styles.overlayDoneBtnText}>Bitti</Text>
              </Pressable>
            ) : (
              <View style={styles.sheetHeaderSide} />
            )}
          </View>
          <View style={styles.searchRow}>
            <MaterialIcons name="search" size={18} color={MUTED} />
            <TextInput
              value={selectQuery}
              onChangeText={setSelectQuery}
              placeholder="Ara..."
              placeholderTextColor={MUTED}
              style={styles.searchInput}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <ScrollView
            style={styles.form}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag">
            {prefetching ? (
              <View style={styles.footerLoading}>
                <ActivityIndicator />
                <Text style={styles.footerLoadingText}>Yükleniyor...</Text>
              </View>
            ) : selectError ? (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>Hata</Text>
                <Text style={styles.emptySub}>{selectError}</Text>
                <Pressable onPress={onRetry} style={styles.retryButton} accessibilityRole="button">
                  <MaterialIcons name="refresh" size={17} color="#FFFFFF" />
                  <Text style={styles.retryButtonText}>Tekrar Dene</Text>
                </Pressable>
              </View>
            ) : selectResults.length === 0 ? (
              <View style={styles.empty}>
                <MaterialIcons name="search-off" size={32} color={BORDER} />
                <Text style={styles.emptySub}>Sonuç bulunamadı</Text>
              </View>
            ) : (
              selectResults.map((it) => {
                if (!selectOpen) return null;
                const selected = isItemSelected(it);
                return (
                  <Pressable
                    key={it.Id}
                    onPress={() => onSelectItem(it)}
                    style={[styles.selectRow, selected && styles.selectRowSelected]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.selectRowTitle, selected && styles.selectRowTitleSelected]}>{resolveItemName(it)}</Text>
                      {(it.Code ?? it.ShortName) ? (
                        <Text style={styles.selectRowSub}>{it.Code ?? it.ShortName}</Text>
                      ) : null}
                    </View>
                    {selected ? (
                      <MaterialIcons name="check-circle" size={20} color={PRIMARY} />
                    ) : (
                      <MaterialIcons name="radio-button-unchecked" size={20} color={BORDER} />
                    )}
                  </Pressable>
                );
              })
            )}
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
    paddingBottom: 16,
    maxHeight: '85%',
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
  sheetHeaderSide: { width: 62 },
  sheetTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  form: { flexGrow: 0 },
  formContent: { gap: 10, paddingBottom: 6 },
  searchRow: {
    marginTop: 10,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, color: TEXT, fontSize: 14 },
  selectRow: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  selectRowSelected: { borderColor: PRIMARY, backgroundColor: '#EEF2FF' },
  selectRowTitle: { color: TEXT, fontSize: 14, fontWeight: '700' },
  selectRowTitleSelected: { color: PRIMARY, fontWeight: '900' },
  selectRowSub: { color: MUTED, fontSize: 12, marginTop: 2, fontWeight: '600' },
  footerLoading: { paddingVertical: 16, alignItems: 'center', gap: 8 },
  footerLoadingText: { color: MUTED, fontSize: 12, fontWeight: '800' },
  empty: { paddingTop: 24, alignItems: 'center' },
  emptyTitle: { color: TEXT, fontSize: 16, fontWeight: '900' },
  emptySub: { color: MUTED, fontSize: 13, marginTop: 6, textAlign: 'center' },
  retryButton: {
    marginTop: 12,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  retryButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  // Overlay panel (iOS/web)
  overlayPanel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F5F7FB',
    zIndex: 20,
    borderRadius: 20,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },
  overlayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: CARD,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  overlayBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayTitle: { color: TEXT, fontSize: 17, fontWeight: '900', flex: 1, textAlign: 'center' },
  overlayDoneBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: PRIMARY },
  overlayDoneBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  overlaySelectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 2,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#EEF2FF',
    alignSelf: 'flex-start',
  },
  overlaySelectedBadgeText: { color: PRIMARY, fontSize: 12, fontWeight: '700' },
  overlaySearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 10,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
  },
  overlaySearchInput: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '600', paddingVertical: 0 },
  overlayList: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  overlayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
  },
  overlayRowSelected: { backgroundColor: '#EEF2FF', borderColor: PRIMARY },
  overlayRowAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayRowAvatarSelected: { backgroundColor: '#C7D2FE' },
  overlayRowAvatarText: { color: MUTED, fontSize: 15, fontWeight: '900' },
  overlayRowAvatarTextSelected: { color: PRIMARY },
  overlayRowTitle: { color: TEXT, fontSize: 14, fontWeight: '700' },
  overlayRowTitleSelected: { color: PRIMARY, fontWeight: '900' },
  overlayRowSub: { color: MUTED, fontSize: 12, marginTop: 2, fontWeight: '600' },
  overlayRowCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayRowCheckSelected: { backgroundColor: PRIMARY, borderColor: PRIMARY },
});
