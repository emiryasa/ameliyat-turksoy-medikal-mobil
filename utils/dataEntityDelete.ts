import { apiDeleteJson, assertSucceded } from '@/utils/api';

export async function apiDeleteDataRow(entitySegment: string, id: number): Promise<void> {
  const resp = await apiDeleteJson<{ Succeded?: boolean; Message?: string }>(
    `/api/Data/${entitySegment}/${id}`,
    {}
  );
  assertSucceded(resp);
}
