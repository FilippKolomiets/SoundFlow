import {API_BASE_URL, USE_MOCK_API} from '@/src/shared/api/config';
import {ApiError} from '@/src/shared/api/errors';
import type {ApiErrorBody, CsrfResponse} from '@/src/shared/types/api';

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  skipAuthRefresh?: boolean;
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

let memoryCsrfToken: string | null = null;
let csrfPromise: Promise<string | null> | null = null;
let refreshPromise: Promise<boolean> | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: () => void): void {
  onUnauthorizedCallback = handler;
}

export function setCsrfToken(token: string | null): void {
  memoryCsrfToken = token;
}

export function getCsrfToken(): string | null {
  return memoryCsrfToken;
}

async function executeRawRequest(
  path: string,
  method: string,
  body: unknown,
  headers: Record<string, string>,
  signal?: AbortSignal,
): Promise<{status: number; data: unknown}> {
  if (USE_MOCK_API) {
    const {handleMockRequest} = await import('@/src/mocks/mockRouter');
    const res = await handleMockRequest(method, path, body, headers, signal);
    return {status: res.status, data: res.body};
  }

  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const response = await fetch(url, {
    method,
    credentials: 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (response.status === 204) {
    return {status: 204, data: null};
  }

  const contentType = response.headers.get('content-type') ?? '';
  let data: unknown = null;
  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = text ? {error: {code: 'HTTP_ERROR', message: text, details: null}, request_id: ''} : null;
  }

  return {status: response.status, data};
}

export async function fetchCsrfToken(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh && memoryCsrfToken) {
    return memoryCsrfToken;
  }
  if (csrfPromise) {
    return csrfPromise;
  }

  csrfPromise = (async () => {
    try {
      const res = await executeRawRequest('/auth/csrf', 'GET', undefined, {
        Accept: 'application/json',
      });
      if (res.status >= 200 && res.status < 300 && res.data) {
        const parsed = res.data as Partial<CsrfResponse>;
        if (parsed.csrf_token) {
          memoryCsrfToken = parsed.csrf_token;
          return memoryCsrfToken;
        }
      }
      return memoryCsrfToken;
    } catch {
      return memoryCsrfToken;
    } finally {
      csrfPromise = null;
    }
  })();

  return csrfPromise;
}

async function attemptTokenRefresh(): Promise<boolean> {
  if (refreshPromise) {
    return refreshPromise;
  }

  const refresh = async (probe: boolean): Promise<boolean> => {
    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (probe) {
        const profile = await executeRawRequest('/users/me', 'GET', undefined, headers);
        if (profile.status === 200) {
          await fetchCsrfToken(true);
          return true;
        }
      }
      const csrf = await fetchCsrfToken(true);
      if (csrf) {
        headers['X-CSRF-Token'] = csrf;
      }

      const res = await executeRawRequest('/auth/refresh', 'POST', undefined, headers);
      if (res.status >= 200 && res.status < 300) {
        await fetchCsrfToken(true);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };
  // Tabs share cookies. Serialize refresh and probe for a session rotated by another tab.
  const locks = !USE_MOCK_API && typeof navigator !== 'undefined' ? navigator.locks : undefined;
  const pending = (async () => {
    if (locks) return await locks.request('soundflow-session-refresh', () => refresh(true));
    return await refresh(false);
  })().finally(() => {
    refreshPromise = null;
  });
  refreshPromise = pending;
  return pending;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
  retries: {csrf?: boolean; auth?: boolean} = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (MUTATING_METHODS.has(method)) {
    const csrf = await fetchCsrfToken();
    if (csrf) {
      headers['X-CSRF-Token'] = csrf;
    }
  }

  const {status, data} = await executeRawRequest(
    path,
    method,
    options.body,
    headers,
    options.signal,
  );

  const isAuthBypassPath =
    path.startsWith('/auth/login') ||
    path.startsWith('/auth/register') ||
    path.startsWith('/auth/refresh') ||
    path.startsWith('/auth/csrf');

  const errorBody = data as Partial<ApiErrorBody> | null;
  if (status === 403 && !retries.csrf && errorBody?.error?.code === 'CSRF_INVALID') {
    await fetchCsrfToken(true);
    return apiRequest<T>(path, options, {...retries, csrf: true});
  }

  if (status === 401 && !retries.auth && !options.skipAuthRefresh && !isAuthBypassPath) {
    const refreshed = await attemptTokenRefresh();
    if (refreshed) {
      return apiRequest<T>(path, options, {...retries, auth: true});
    }
    onUnauthorizedCallback?.();
  }

  if (status === 204) {
    return undefined as T;
  }

  if (status >= 200 && status < 300) {
    return data as T;
  }

  const errPayload = (data ?? {}) as Partial<ApiErrorBody>;
  throw ApiError.fromResponse(
    status,
    errPayload,
    `Ошибка запроса (${status})`,
  );
}
