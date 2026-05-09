import { useCallback, useEffect, useState } from 'react';

import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';

import type { MedParameterApiRow, MedParameterResponse } from './types';

const NULL = '[[NULL]]';

export function parseEmailList(raw: string | undefined | null): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function useGenelParametreler() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [row, setRow] = useState<MedParameterApiRow | null>(null);
  /** Sunucudan gelen / kaydedilmiş e-postalar */
  const [emails, setEmails] = useState<string[]>([]);
  /** Düzenleme modunda anlık liste */
  const [draftEmails, setDraftEmails] = useState<string[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [newEmail, setNewEmail] = useState('');

  const applyRow = useCallback((r: MedParameterApiRow | null) => {
    setRow(r);
    const list = parseEmailList(r?.EmailRecepient);
    setEmails(list);
    setDraftEmails(list);
  }, []);

  async function fetchParam(opts?: { silent?: boolean }) {
    if (!opts?.silent) setLoading(true);
    setError(null);
    try {
      const resp = await apiPostJson<MedParameterResponse>('/api/Data/MedParameter', {
        Format: null,
        Filter: [],
        Sort: null,
        Page: { Size: 1, TotalCount: -1, PageCount: 1, Number: 1 },
      });
      const data = resp?.Result?.Data ?? [];
      applyRow(data[0] ?? null);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      setError(e instanceof Error ? e.message : 'Veri alınamadı.');
      applyRow(null);
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }

  async function onRefresh() {
    setRefreshing(true);
    try {
      await fetchParam({ silent: true });
    } finally {
      setRefreshing(false);
    }
  }

  function enterEdit() {
    if (!row?.Id) {
      showErrorToast({
        title: 'Kayıt yok',
        message: 'Sunucudan genel parametre satırı alınamadı. Yenileyip tekrar deneyin.',
      });
      return;
    }
    setDraftEmails([...emails]);
    setNewEmail('');
    setEditMode(true);
  }

  function cancelEdit() {
    setDraftEmails([...emails]);
    setNewEmail('');
    setEditMode(false);
  }

  function addDraftEmail() {
    const v = newEmail.trim();
    if (!v) {
      showErrorToast({ title: 'Eksik', message: 'E-posta adresi girin.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      showErrorToast({ title: 'Geçersiz', message: 'Geçerli bir e-posta girin.' });
      return;
    }
    const lower = v.toLowerCase();
    if (draftEmails.some((x) => x.toLowerCase() === lower)) {
      showErrorToast({ title: 'Var', message: 'Bu adres zaten listede.' });
      return;
    }
    setDraftEmails((p) => [...p, v]);
    setNewEmail('');
  }

  function removeDraftAt(index: number) {
    setDraftEmails((p) => p.filter((_, i) => i !== index));
  }

  useEffect(() => {
    fetchParam();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save() {
    if (!row?.Id) {
      showErrorToast({ title: 'Kayıt yok', message: 'Sunucudan parametre alınamadı.' });
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const joined = draftEmails.join(';');
      const body = {
        EmailRecepient: joined || NULL,
        RowGuid: row.RowGuid ?? NULL,
        UpdatedBy: NULL,
        UpdatedAt: NULL,
        Id: row.Id,
      };
      const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/MedParameter/${row.Id}`,
        { Body: body, Format: null }
      );
      assertSucceded(resp);
      setEmails([...draftEmails]);
      setRow((prev) =>
        prev ? { ...prev, EmailRecepient: joined, UpdatedAt: new Date().toISOString() } : prev
      );
      setEditMode(false);
      setNewEmail('');
      showSuccessToast({ title: 'Kaydedildi', message: 'E-posta listesi güncellendi.' });
      await fetchParam({ silent: true });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Kaydedilemedi.' });
    } finally {
      setSaving(false);
    }
  }

  return {
    loading,
    refreshing,
    saving,
    error,
    row,
    emails,
    draftEmails,
    editMode,
    newEmail,
    setNewEmail,
    fetchParam,
    onRefresh,
    enterEdit,
    cancelEdit,
    addDraftEmail,
    removeDraftAt,
    save,
  };
}
