import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BlurView } from 'expo-blur';
import React from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BORDER, CARD, MUTED, PRIMARY, TEXT } from './constants';
import { fetchImageAsDataUri } from './imageUtils';
import type { DetailItem } from './types';

type DetailDraft = {
  itemTypeId: number | null;
  itemTypeName: string;
  itemDefinition: string;
  qty: string;
  images: string[];
  localImages: string[];
};

type Props = {
  detailEdit: DetailItem | null | 'new';
  detailDraft: DetailDraft | null;
  setDetailDraft: React.Dispatch<React.SetStateAction<DetailDraft | null>>;
  onSave: () => void;
  onClose: () => void;
  onDelete: (localId: string) => void;
  onPickImages: (onPicked: (uris: string[]) => void) => void;
  onOpenItemTypeSelect: () => void;
};

export function DetailEditOverlay({
  detailEdit,
  detailDraft,
  setDetailDraft,
  onSave,
  onClose,
  onDelete,
  onPickImages,
  onOpenItemTypeSelect,
}: Props) {
  const insets = useSafeAreaInsets();
  const [imageCache, setImageCache] = React.useState<Record<string, string>>({});
  const [previewUri, setPreviewUri] = React.useState<string | null>(null);
  const detailImages = detailDraft?.images ?? [];

  React.useEffect(() => {
    if (!detailDraft) return;
    const targets = detailImages.filter((guid) => !Object.prototype.hasOwnProperty.call(imageCache, guid));
    if (targets.length === 0) return;

    let cancelled = false;
    (async () => {
      const loaded = await Promise.all(
        targets.map(async (guid) => {
          try {
            const dataUri = await fetchImageAsDataUri(guid);
            return [guid, dataUri] as const;
          } catch {
            return [guid, ''] as const;
          }
        })
      );

      if (cancelled) return;
      setImageCache((prev) => {
        const next = { ...prev };
        for (const [guid, dataUri] of loaded) next[guid] = dataUri;
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [detailDraft, detailImages, imageCache]);

  if (detailEdit === null || !detailDraft) return null;

  return (
    <KeyboardAvoidingView
      style={styles.overlayPanel}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}>
      <View style={styles.overlayHeader}>
        <Pressable onPress={onClose} style={styles.overlayBackBtn} accessibilityRole="button" accessibilityLabel="Geri">
          <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
        </Pressable>
        <Text style={styles.overlayTitle} numberOfLines={1}>
          Detay Düzenleme
        </Text>
        <Pressable onPress={onSave} style={styles.headerSaveBtn} accessibilityRole="button" accessibilityLabel="Kaydet">
          <Text style={styles.headerSaveBtnText}>Kaydet</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.form}
        contentContainerStyle={[styles.detailFormContent, { paddingBottom: 24 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
        <Text style={styles.sectionHeader}>Ürün Tipi</Text>
        <Pressable style={styles.selectChipRow} onPress={onOpenItemTypeSelect} accessibilityRole="button">
          {detailDraft.itemTypeId ? (
            <View style={styles.chip}>
              <Text style={styles.chipText}>{detailDraft.itemTypeName}</Text>
              <Pressable onPress={() => setDetailDraft((p) => p ? { ...p, itemTypeId: null, itemTypeName: '' } : p)}>
                <MaterialIcons name="remove" size={14} color={PRIMARY} />
              </Pressable>
            </View>
          ) : (
            <Text style={styles.selectPlaceholder}>Ürün Tipi seçiniz</Text>
          )}
          <MaterialIcons name="keyboard-arrow-down" size={20} color={MUTED} />
        </Pressable>

        <Text style={styles.sectionHeader}>Ürün</Text>
        <TextInput
          value={detailDraft.itemDefinition}
          onChangeText={(v) => setDetailDraft((p) => p ? { ...p, itemDefinition: v } : p)}
          placeholder="Ürün"
          placeholderTextColor={MUTED}
          style={styles.input}
        />

        <Text style={styles.sectionHeader}>Miktar</Text>
        <TextInput
          value={detailDraft.qty}
          onChangeText={(v) => setDetailDraft((p) => p ? { ...p, qty: v } : p)}
          placeholder="1"
          placeholderTextColor={MUTED}
          style={styles.input}
          keyboardType="numeric"
        />

        <Text style={styles.sectionHeader}>Fotoğraflar</Text>
        <View style={styles.photoGrid}>
          {detailDraft.localImages.map((uri, idx) => (
            <View key={uri + idx} style={styles.photoThumb}>
              <Pressable onPress={() => setPreviewUri(uri)} style={styles.photoTouchArea}>
                <Image source={{ uri }} style={styles.photoImg} />
              </Pressable>
              <Pressable
                onPress={() => setDetailDraft((p) => p ? { ...p, localImages: p.localImages.filter((_, i) => i !== idx) } : p)}
                style={styles.photoRemoveBtn}>
                <MaterialIcons name="remove" size={14} color="#fff" />
              </Pressable>
            </View>
          ))}
          {detailDraft.images.map((guid, idx) => (
            <View key={guid + idx} style={styles.photoThumb}>
              {imageCache[guid] ? (
                <Pressable onPress={() => setPreviewUri(imageCache[guid])} style={styles.photoTouchArea}>
                  <Image source={{ uri: imageCache[guid] }} style={styles.photoImg} />
                </Pressable>
              ) : (
                <View style={styles.photoImgPlaceholder}>
                  {imageCache[guid] === '' ? (
                    <MaterialIcons name="broken-image" size={26} color={MUTED} />
                  ) : (
                    <ActivityIndicator color={PRIMARY} size="small" />
                  )}
                </View>
              )}
              <Pressable
                onPress={() => setDetailDraft((p) => p ? { ...p, images: p.images.filter((_, i) => i !== idx) } : p)}
                style={styles.photoRemoveBtn}>
                <MaterialIcons name="remove" size={14} color="#fff" />
              </Pressable>
            </View>
          ))}
          <Pressable
            onPress={() => onPickImages((uris) => setDetailDraft((p) => p ? { ...p, localImages: [...p.localImages, ...uris] } : p))}
            style={styles.photoAddBtn}
            accessibilityRole="button">
            <MaterialIcons name="add" size={32} color="#fff" />
          </Pressable>
        </View>

        {detailEdit !== 'new' ? (
          <Pressable
            onPress={() => onDelete((detailEdit as DetailItem).localId)}
            style={styles.detailDeleteBtn}
            accessibilityRole="button"
            accessibilityLabel="Kaydı sil">
            <MaterialIcons name="delete-outline" size={18} color="#FFFFFF" />
            <Text style={styles.detailDeleteBtnText}>Kaydı sil</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <Modal transparent visible={!!previewUri} animationType="fade"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'} onRequestClose={() => setPreviewUri(null)}>
        <View style={styles.previewRoot}>
          <BlurView intensity={36} tint="dark" style={StyleSheet.absoluteFill} />
          <Pressable style={styles.previewBackdrop} onPress={() => setPreviewUri(null)}>
            <View style={styles.previewCard}>
              {previewUri ? <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" /> : null}
            </View>
          </Pressable>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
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
    gap: 8,
    paddingHorizontal: 12,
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
  overlayTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center', minWidth: 0 },
  headerSaveBtn: {
    minWidth: 72,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSaveBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  form: { flexGrow: 0 },
  detailFormContent: { gap: 10, paddingBottom: 24, paddingHorizontal: 16 },
  sectionHeader: { marginTop: 6, color: TEXT, fontSize: 13, fontWeight: '900' },
  input: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: TEXT,
    fontSize: 14,
  },
  selectChipRow: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectPlaceholder: { color: MUTED, fontSize: 14, flex: 1 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  chipText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  photoThumb: { width: 72, height: 72, borderRadius: 10, overflow: 'hidden' },
  photoTouchArea: { width: '100%', height: '100%' },
  photoImg: { width: '100%', height: '100%' },
  photoImgPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoRemoveBtn: {
    position: 'absolute',
    top: 3,
    right: 3,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 12,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAddBtn: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewRoot: { flex: 1 },
  previewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  previewCard: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '80%',
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: { width: '100%', height: '100%' },
  detailDeleteBtn: {
    marginTop: 12,
    minHeight: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#DC2626',
  },
  detailDeleteBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
