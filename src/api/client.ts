import Constants from 'expo-constants';
import { NativeModules, Platform } from 'react-native';
import { resolveApiBaseUrlFromEnv } from './base-url';
import type { ApiErrorDetail, PaginationMeta } from './types';

function collectMetroHostCandidates(): (string | null | undefined)[] {
  const manifest2Extra = Constants.manifest2?.extra as
    | { expoGo?: { debuggerHost?: string }; expoClient?: { hostUri?: string } }
    | undefined;
  const sourceCode = NativeModules?.SourceCode as { scriptURL?: string } | undefined;

  return [
    Constants.expoConfig?.hostUri,
    Constants.expoGoConfig?.debuggerHost,
    manifest2Extra?.expoGo?.debuggerHost,
    manifest2Extra?.expoClient?.hostUri,
    Constants.linkingUri,
    sourceCode?.scriptURL,
  ];
}

function resolveApiBaseUrl(): string {
  const webLocation =
    Platform.OS === 'web' && typeof window !== 'undefined' && window.location
      ? {
          hostname: window.location.hostname,
          port: window.location.port,
          origin: window.location.origin,
        }
      : null;

  return resolveApiBaseUrlFromEnv({
    platformOs: Platform.OS,
    configuredApiUrl: process.env.EXPO_PUBLIC_API_URL,
    webLocation,
    metroHostCandidates: Platform.OS === 'web' ? [] : collectMetroHostCandidates(),
  });
}

function safeOrigin(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    const match = url.match(/^(https?:\/\/[^/?#]+)/i);
    return match?.[1] ?? url;
  }
}

export const API_BASE_URL = resolveApiBaseUrl().replace(/\/+$/, '');
export const API_ORIGIN = safeOrigin(API_BASE_URL);
export const IS_NATIVE = Platform.OS !== 'web';

export function resolveWebPortalUrl(path = '/login'): string | null {
  const configured = process.env.EXPO_PUBLIC_WEB_URL?.trim();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (configured) {
    try {
      const base = new URL(configured);
      if (base.protocol === 'http:' || base.protocol === 'https:') {
        return new URL(normalizedPath, base).href;
      }
    } catch {
      return null;
    }
    return null;
  }

  try {
    const { hostname, port } = new URL(API_ORIGIN);
    if (port === '4000' && hostname) {
      return `https://${hostname}:5443${normalizedPath}`;
    }
  } catch {
    return null;
  }
  return null;
}

const NATIVE_USER_AGENT =
  Platform.OS === 'ios'
    ? 'GoFestMobile/1.0 (iOS; Mobile)'
    : 'GoFestMobile/1.0 (Android; Mobile)';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];
  readonly requestId: string | null;
  readonly retryAfter: number | null;

  constructor(params: {
    message: string;
    status: number;
    code?: string;
    details?: ApiErrorDetail[];
    requestId?: string | null;
    retryAfter?: number | null;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.code = params.code ?? 'UNKNOWN_ERROR';
    this.details = params.details ?? [];
    this.requestId = params.requestId ?? null;
    this.retryAfter = params.retryAfter ?? null;
  }

  get fieldErrors(): Record<string, string> {
    const map: Record<string, string> = {};
    for (const item of this.details) {
      if (item.path && !map[item.path]) {
        map[item.path] = item.message;
      }
    }
    return map;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  orderToken?: string | null;
  reauthToken?: string | null;
  skipAuth?: boolean;
  skipRefresh?: boolean;
  timeoutMs?: number;
}

interface TokenBridge {
  getAccessToken: () => string | null;
  refreshSession: () => Promise<string | null>;
}

let tokenBridge: TokenBridge = {
  getAccessToken: () => null,
  refreshSession: async () => null,
};

export function registerTokenBridge(bridge: TokenBridge): void {
  tokenBridge = bridge;
}

export function buildQueryString(
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

export function resolveAssetUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  const trimmed = key.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${API_ORIGIN}${trimmed}`;
  return `${API_ORIGIN}/uploads/${trimmed}`;
}

async function rawFetch(
  path: string,
  options: RequestOptions,
  accessToken: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (IS_NATIVE) {
    headers['X-GoFest-Client'] = 'native';
    headers['User-Agent'] = NATIVE_USER_AGENT;
  }
  if (accessToken && !options.skipAuth) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  if (options.orderToken) {
    headers['x-order-token'] = options.orderToken;
  }
  if (options.reauthToken) {
    headers['x-reauth-token'] = options.reauthToken;
  }

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (options.body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, options.timeoutMs ?? 20_000);
  options.signal?.addEventListener('abort', abort, { once: true });
  if (options.signal?.aborted) abort();

  const url = `${API_BASE_URL}${path}${buildQueryString(options.query)}`;

  try {
    return await fetch(url, {
      method: options.method ?? 'GET',
      body: isFormData
        ? (options.body as FormData)
        : options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
      credentials: IS_NATIVE ? 'omit' : 'include',
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if (options.signal?.aborted) {
      throw new ApiError({
        message: 'Permintaan dibatalkan.',
        status: 0,
        code: 'ABORTED',
      });
    }
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const devHint =
      typeof __DEV__ !== 'undefined' && __DEV__
        ? ` (Target API: ${API_BASE_URL})`
        : '';
    throw new ApiError({
      message: isTimeout
        ? `Koneksi ke server habis waktu. Periksa jaringan lalu coba lagi.${devHint}`
        : `Tidak dapat terhubung ke server Gofest. Periksa koneksi internet dan pastikan backend aktif.${devHint}`,
      status: 0,
      code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
    });
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abort);
  }
}

function shouldAttemptRefresh(path: string, options: RequestOptions, status: number): boolean {
  if (status !== 401 || options.skipRefresh || options.skipAuth) return false;
  if (
    path.startsWith('/auth/login') ||
    path.startsWith('/auth/register') ||
    path.startsWith('/auth/refresh')
  ) {
    return false;
  }
  return true;
}

interface EnvelopeSuccess<T> {
  success: true;
  data: T;
  meta: PaginationMeta | null;
}

interface EnvelopeFailure {
  success: false;
  error: {
    code?: string;
    message?: string;
    details?: ApiErrorDetail[];
    requestId?: string;
  };
}

export async function apiRequestWithMeta<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta: PaginationMeta | null }> {
  let response = await rawFetch(path, options, tokenBridge.getAccessToken());

  if (shouldAttemptRefresh(path, options, response.status)) {
    const newAccessToken = await tokenBridge.refreshSession();
    if (newAccessToken) {
      response = await rawFetch(path, { ...options, skipRefresh: true }, newAccessToken);
    }
  }

  const parsed = (await response.json().catch(() => null)) as
    | EnvelopeSuccess<T>
    | EnvelopeFailure
    | null;

  if (!response.ok || !parsed || !parsed.success) {
    const errBody = parsed && !parsed.success ? parsed.error : undefined;
    const retryAfterHeader = response.headers.get('retry-after');
    const retryAfter = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : null;
    throw new ApiError({
      message:
        errBody?.details?.[0]?.message ||
        errBody?.message ||
        `Permintaan gagal dengan status ${response.status}.`,
      status: response.status,
      code: errBody?.code ?? `HTTP_${response.status}`,
      details: errBody?.details ?? [],
      requestId: errBody?.requestId ?? response.headers.get('x-request-id'),
      retryAfter: Number.isFinite(retryAfter) ? retryAfter : null,
    });
  }

  return { data: parsed.data, meta: parsed.meta };
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const result = await apiRequestWithMeta<T>(path, options);
  return result.data;
}

export async function fetchPrivateImageDataUri(
  path: string,
  options: { orderToken?: string | null; signal?: AbortSignal } = {},
): Promise<string> {
  let response = await rawFetch(
    path,
    { method: 'GET', orderToken: options.orderToken, signal: options.signal },
    tokenBridge.getAccessToken(),
  );

  if (response.status === 401) {
    const refreshed = await tokenBridge.refreshSession();
    if (refreshed) {
      response = await rawFetch(
        path,
        { method: 'GET', orderToken: options.orderToken, signal: options.signal, skipRefresh: true },
        refreshed,
      );
    }
  }

  if (!response.ok) {
    const parsed = (await response.json().catch(() => null)) as EnvelopeFailure | null;
    throw new ApiError({
      message: parsed?.error?.message || 'Gagal memuat kode QR tiket.',
      status: response.status,
      code: parsed?.error?.code ?? `HTTP_${response.status}`,
      requestId: parsed?.error?.requestId ?? response.headers.get('x-request-id'),
    });
  }

  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Format gambar QR tidak valid.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca gambar QR.'));
    reader.readAsDataURL(blob);
  });
}

export async function fetchCsvText(path: string, signal?: AbortSignal): Promise<string> {
  let response = await rawFetch(path, { method: 'GET', signal }, tokenBridge.getAccessToken());
  if (response.status === 401) {
    const refreshed = await tokenBridge.refreshSession();
    if (refreshed) {
      response = await rawFetch(path, { method: 'GET', signal, skipRefresh: true }, refreshed);
    }
  }
  if (!response.ok) {
    throw new ApiError({
      message: 'Gagal mengunduh file CSV peserta.',
      status: response.status,
      code: `HTTP_${response.status}`,
    });
  }
  return response.text();
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Terjadi kesalahan. Silakan coba lagi.';
}
