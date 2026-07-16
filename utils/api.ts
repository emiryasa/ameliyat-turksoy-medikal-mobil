export const API_BASE_URL = 'http://ameliyat.turksoymedikal.com';

type ApiConfig = {
  getToken?: () => string | null | undefined;
  getCompanyId?: () => number | null | undefined;
  /** Called once per session-expiry burst; `message` is from the API when available. */
  onUnauthorized?: (message: string) => void | Promise<void>;
};

export class UnauthorizedError extends Error {
  name = 'UnauthorizedError';
}

let apiConfig: ApiConfig = {};
let unauthorizedTriggered = false;

export function getApiToken() {
  return apiConfig.getToken?.() ?? null;
}

export function getApiCompanyId() {
  return apiConfig.getCompanyId?.() ?? null;
}

export function configureApi(next: ApiConfig) {
  apiConfig = next;
  unauthorizedTriggered = false;
}

/** Call after a successful login so the next HTTP 401 / session-expired body can trigger logout again. */
export function resetApiUnauthorizedLatch() {
  unauthorizedTriggered = false;
}

function isApiSessionExpiredBody(json: unknown): boolean {
  if (typeof json !== 'object' || json === null) return false;
  const o = json as { ErrorId?: unknown; Succeded?: unknown };
  return o.ErrorId === 401 && o.Succeded === false;
}

function apiErrorMessage(json: unknown, fallback: string): string {
  if (typeof json === 'object' && json !== null) {
    const body = json as {
      Message?: unknown;
      message?: unknown;
      Error?: unknown;
      error?: unknown;
    };
    for (const value of [body.Message, body.message, body.Error, body.error]) {
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
  }
  return fallback;
}

async function rejectAsUnauthorized(message: string) {
  if (!unauthorizedTriggered) {
    unauthorizedTriggered = true;
    await apiConfig.onUnauthorized?.(message);
  }
  throw new UnauthorizedError(message);
}

function withRand(url: URL) {
  const rand = Math.floor(Date.now() + Math.random() * 1_000_000_000);
  url.searchParams.set('rand', String(rand));
  return url;
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function usesCompanyContext(path: string): boolean {
  const normalized = path.toLowerCase();
  return !normalized.startsWith('/api/account/') && !normalized.startsWith('/api/web/');
}

/**
 * Şirket kapsamlı JSON isteklerine CompanyId'yi doğru seviyede ekler.
 * Liste/arama payload'larında üst seviye, kayıt payload'larında Body içi kullanılır.
 */
function withCompanyId(path: string, body: unknown): unknown {
  const companyId = apiConfig.getCompanyId?.();
  if (!companyId || !usesCompanyContext(path) || !isJsonObject(body)) return body;

  if (isJsonObject(body.Body)) {
    return {
      ...body,
      Body: {
        ...body.Body,
        CompanyId: companyId,
      },
    };
  }

  return {
    ...body,
    CompanyId: companyId,
  };
}

export async function apiPostJson<TResponse>(
  path: string,
  body: unknown,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<TResponse> {
  return apiJson<TResponse>('POST', path, body, init);
}

export async function apiPutJson<TResponse>(
  path: string,
  body: unknown,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<TResponse> {
  return apiJson<TResponse>('PUT', path, body, init);
}

export async function apiGetJson<TResponse>(
  path: string,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<TResponse> {
  return apiJson<TResponse>('GET', path, undefined, init);
}

export async function apiDeleteJson<TResponse>(
  path: string,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<TResponse> {
  return apiJson<TResponse>('DELETE', path, undefined, init);
}

async function apiJson<TResponse>(
  method: 'POST' | 'PUT' | 'GET' | 'DELETE',
  path: string,
  body: unknown | undefined,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<TResponse> {
  const url = withRand(new URL(path, API_BASE_URL));
  const token = apiConfig.getToken?.();
  const companyId = apiConfig.getCompanyId?.();
  if (
    companyId &&
    usesCompanyContext(path) &&
    (method === 'GET' || method === 'DELETE' || !isJsonObject(body))
  ) {
    url.searchParams.set('CompanyId', String(companyId));
  }
  const requestBody = withCompanyId(path, body);

  const res = await fetch(url.toString(), {
    ...init,
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : null),
      ...(init?.headers ?? {}),
    },
    ...(method === 'GET' ? {} : { body: JSON.stringify(requestBody) }),
  });

  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // ignore json parse error; handled below
  }

  if (!res.ok) {
    if (res.status === 401) {
      const fromBody =
        typeof json === 'object' && json && 'Message' in json
          ? String((json as { Message?: unknown }).Message).trim()
          : '';
      await rejectAsUnauthorized(fromBody || 'Oturum süresi doldu. Lütfen tekrar giriş yapın.');
    }
    const fallback = res.statusText?.trim() || `İstek başarısız (${res.status}).`;
    throw new Error(apiErrorMessage(json, fallback));
  }

  if (isApiSessionExpiredBody(json)) {
    const fromBody =
      typeof json === 'object' && json && 'Message' in json
        ? String((json as { Message?: unknown }).Message).trim()
        : '';
    await rejectAsUnauthorized(fromBody || 'Oturum süresi doldu. Lütfen tekrar giriş yapın.');
  }

  return json as TResponse;
}

/**
 * Throws an Error using the API's own Message field when Succeded is false.
 * Use after any apiPostJson/apiPutJson call whose response contains { Succeded, Message }.
 */
export function assertSucceded(
  resp: { Succeded?: boolean; Message?: string } | null | undefined
): void {
  if (resp && resp.Succeded === false) {
    throw new Error(resp.Message?.trim() || 'İşlem başarısız.');
  }
}
