import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { fetchImageAsDataUri } from '@/components/ameliyat-operasyon/imageUtils';
import { formatTrShortDate } from '@/components/ameliyat-operasyon/utils';
import { BORDER, CARD, MUTED, PRIMARY, TEXT } from './constants';
import type { OpFullDetail } from './types';

type Props = {
  visible: boolean;
  detail: OpFullDetail | null;
  loading: boolean;
  onClose: () => void;
};

function InfoRow({ icon, label, value }: { icon: React.ComponentProps<typeof MaterialIcons>['name']; label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <MaterialIcons name={icon} size={15} color={MUTED} />
      <View style={styles.infoRowText}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

function ChipRow({ items, icon }: { items: { id: number; name: string }[]; icon: React.ComponentProps<typeof MaterialIcons>['name'] }) {
  if (!items.length) return <Text style={styles.emptyChip}>—</Text>;
  return (
    <View style={styles.chipRow}>
      {items.map((it) => (
        <View key={it.id} style={styles.chip}>
          <MaterialIcons name={icon} size={13} color={PRIMARY} />
          <Text style={styles.chipText}>{it.name}</Text>
        </View>
      ))}
    </View>
  );
}

function ImageGrid({ guids }: { guids: string[] }) {
  const [cache, setCache] = useState<Record<string, string>>({});
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  useEffect(() => {
    if (!guids.length) return;
    let cancelled = false;
    const missing = guids.filter((g) => !Object.prototype.hasOwnProperty.call(cache, g));
    if (!missing.length) return;
    (async () => {
      const loaded = await Promise.all(
        missing.map(async (g) => {
          try { return [g, await fetchImageAsDataUri(g)] as const; }
          catch { return [g, ''] as const; }
        })
      );
      if (cancelled) return;
      setCache((prev) => {
        const next = { ...prev };
        for (const [g, uri] of loaded) next[g] = uri;
        return next;
      });
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guids]);

  if (!guids.length) return <Text style={styles.emptyChip}>Fotoğraf yok</Text>;

  return (
    <>
      <View style={styles.photoGrid}>
        {guids.map((guid) => (
          <Pressable
            key={guid}
            style={styles.photoThumb}
            onPress={() => cache[guid] ? setPreviewUri(cache[guid]) : undefined}
            accessibilityRole="button">
            {cache[guid] ? (
              <Image source={{ uri: cache[guid] }} style={styles.photoImg} />
            ) : cache[guid] === '' ? (
              <View style={styles.photoPlaceholder}>
                <MaterialIcons name="broken-image" size={22} color={MUTED} />
              </View>
            ) : (
              <View style={styles.photoPlaceholder}>
                <ActivityIndicator size="small" color={PRIMARY} />
              </View>
            )}
          </Pressable>
        ))}
      </View>

      <Modal transparent visible={!!previewUri} animationType="fade"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'} onRequestClose={() => setPreviewUri(null)}>
        <Pressable style={styles.previewBackdrop} onPress={() => setPreviewUri(null)}>
          <View style={styles.previewCard}>
            {previewUri ? (
              <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" />
            ) : null}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

function DetailItemRow({ item }: { item: OpFullDetail['details'][number] }) {
  return (
    <View style={styles.detailItem}>
      <View style={styles.detailItemHeader}>
        <MaterialIcons name="inventory-2" size={14} color={PRIMARY} />
        <Text style={styles.detailItemName}>{item.itemTypeName || '—'}</Text>
        <View style={styles.detailItemQtyBadge}>
          <Text style={styles.detailItemQtyText}>x{item.qty}</Text>
        </View>
      </View>
      {item.itemDefinition ? (
        <Text style={styles.detailItemDef}>{item.itemDefinition}</Text>
      ) : null}
      {item.images.length > 0 ? (
        <View style={styles.detailItemImages}>
          <ImageGrid guids={item.images} />
        </View>
      ) : null}
    </View>
  );
}

export function AmeliyatDetailOverlay({ visible, detail, loading, onClose }: Props) {
  if (!visible) return null;

  return (
    <View style={styles.overlay}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={onClose} style={styles.backBtn} accessibilityRole="button">
          <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
        </Pressable>
        <Text style={styles.title}>Ameliyat Detayı</Text>
        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={styles.loadingText}>Yükleniyor...</Text>
        </View>
      ) : !detail ? (
        <View style={styles.loadingWrap}>
          <MaterialIcons name="error-outline" size={40} color={MUTED} />
          <Text style={styles.loadingText}>Detay yüklenemedi.</Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">

          {/* Hastane */}
          <View style={styles.hospitalCard}>
            <MaterialIcons name="local-hospital" size={16} color="#991B1B" />
            <Text style={styles.hospitalName} numberOfLines={2}>{detail.hastane || '—'}</Text>
          </View>

          {/* Temel Bilgiler */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Operasyon Bilgileri</Text>
            <InfoRow icon="description" label="Belge No" value={detail.belgeNo} />
            <InfoRow icon="badge" label="Durum" value={detail.durum} />
            {detail.planlananTarih ? (
              <InfoRow icon="event" label="Planlanan Tarih" value={formatTrShortDate(detail.planlananTarih)} />
            ) : null}
            {detail.baslangicTarihi ? (
              <InfoRow icon="play-arrow" label="Başlangıç" value={
                `${formatTrShortDate(detail.baslangicTarihi)} ${detail.baslangicTarihi.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`
              } />
            ) : null}
            {detail.bitisTarihi ? (
              <InfoRow icon="stop" label="Bitiş" value={
                `${formatTrShortDate(detail.bitisTarihi)} ${detail.bitisTarihi.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`
              } />
            ) : null}
          </View>

          {/* Hasta */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Hasta Bilgileri</Text>
            <InfoRow icon="person" label="Ad Soyad" value={`${detail.hastaAdi} ${detail.hastaSoyad}`.trim() || '—'} />
            {detail.hastaTckn ? <InfoRow icon="fingerprint" label="TCKN" value={detail.hastaTckn} /> : null}
          </View>

          {/* Doktorlar */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Doktorlar</Text>
            <ChipRow items={detail.doctors} icon="medical-services" />
          </View>

          {/* Teknisyenler */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Teknisyenler</Text>
            <ChipRow items={detail.employees} icon="handyman" />
          </View>

          {/* Ürün Tipleri */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ürün Tipleri</Text>
            <ChipRow items={detail.itemTypes} icon="category" />
          </View>

          {/* Op Öncesi Not */}
          {detail.opOncesiNot ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Operasyon Not</Text>
              <Text style={styles.noteText}>{detail.opOncesiNot}</Text>
            </View>
          ) : null}

          {/* Fotoğraflar */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Fotoğraflar</Text>
            <ImageGrid guids={detail.images} />
          </View>

          {/* Kullanılan Ürünler */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Kullanılan Ürünler</Text>
            {detail.details.length === 0 ? (
              <Text style={styles.emptyChip}>Ürün kaydı yok</Text>
            ) : (
              detail.details.map((d, i) => <DetailItemRow key={d.id || i} item={d} />)
            )}
          </View>

        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: '#F5F7FB',
    zIndex: 10,
    elevation: 10,
    borderRadius: 20,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  header: {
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
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center', justifyContent: 'center',
  },
  title: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: MUTED, fontSize: 14, fontWeight: '700' },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  // Hastane card
  hospitalCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#FEF2F2', borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: '#FECACA',
  },
  hospitalName: { color: '#7F1D1D', fontSize: 15, fontWeight: '900', flex: 1 },
  // Section
  section: {
    backgroundColor: CARD, borderRadius: 14,
    borderWidth: 1, borderColor: BORDER,
    padding: 14, gap: 10,
  },
  sectionTitle: { color: TEXT, fontSize: 13, fontWeight: '900' },
  // Info rows
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  infoRowText: { flex: 1, gap: 2 },
  infoLabel: { color: MUTED, fontSize: 11, fontWeight: '800' },
  infoValue: { color: TEXT, fontSize: 13, fontWeight: '700' },
  // Chips
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#EEF2FF', borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 5,
    borderWidth: 1, borderColor: '#C7D2FE',
  },
  chipText: { color: PRIMARY, fontSize: 12, fontWeight: '700' },
  emptyChip: { color: MUTED, fontSize: 13, fontWeight: '600' },
  // Note
  noteText: {
    color: TEXT, fontSize: 13, fontWeight: '600',
    lineHeight: 20, backgroundColor: '#FAFBFC',
    borderRadius: 10, padding: 10,
    borderWidth: 1, borderColor: BORDER,
  },
  // Photo grid
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoThumb: {
    width: 72, height: 72, borderRadius: 10,
    overflow: 'hidden', backgroundColor: '#F1F5F9',
    borderWidth: 1, borderColor: BORDER,
  },
  photoImg: { width: '100%', height: '100%' },
  photoPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Image preview
  previewBackdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.85)',
    alignItems: 'center', justifyContent: 'center',
  },
  previewCard: { width: '90%', aspectRatio: 1, borderRadius: 16, overflow: 'hidden' },
  previewImage: { width: '100%', height: '100%' },
  // Detail items
  detailItem: {
    backgroundColor: '#FAFBFC', borderRadius: 12,
    borderWidth: 1, borderColor: BORDER,
    padding: 12, gap: 8,
  },
  detailItemHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailItemName: { color: TEXT, fontSize: 13, fontWeight: '800', flex: 1 },
  detailItemQtyBadge: {
    backgroundColor: PRIMARY, borderRadius: 999,
    paddingHorizontal: 8, paddingVertical: 2,
  },
  detailItemQtyText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  detailItemDef: { color: MUTED, fontSize: 12, fontWeight: '600', paddingLeft: 22 },
  detailItemImages: { paddingLeft: 22 },
});
