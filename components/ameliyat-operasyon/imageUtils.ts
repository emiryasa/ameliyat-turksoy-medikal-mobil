import { API_BASE_URL, getApiToken } from '@/utils/api';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;

  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  if (typeof globalThis.btoa !== 'function') {
    throw new Error('Base64 encoder bulunamadi.');
  }

  return globalThis.btoa(binary);
}

export function buildImageUrl(imageGuid: string) {
  return `${API_BASE_URL}/api/data/img/${encodeURIComponent(imageGuid)}`;
}

export async function fetchImageAsDataUri(imageGuid: string): Promise<string> {
  const token = getApiToken();
  const response = await fetch(buildImageUrl(imageGuid), {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (!response.ok) {
    throw new Error('Gorsel alinamadi.');
  }

  const contentType = response.headers.get('content-type')?.split(';')[0] || 'image/jpeg';
  const bytes = new Uint8Array(await response.arrayBuffer());
  const base64 = bytesToBase64(bytes);

  return `data:${contentType};base64,${base64}`;
}
