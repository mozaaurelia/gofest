import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const NATIVE_REFRESH_KEY = 'gofest.native.refresh.v1';
const GUEST_ORDER_INDEX_KEY = 'gofest.guest.orders.index.v1';
const GUEST_ORDER_TOKEN_PREFIX = 'gofest.guest.order.token.';

export interface GuestOrderRecord {
  orderCode: string;
  eventTitle: string;
  createdAt: string;
}

const isWeb = Platform.OS === 'web';

// Native stores refresh token in OS Keychain/Keystore; web uses HttpOnly cookies only.
export async function getStoredRefreshToken(): Promise<string | null> {
  if (isWeb) return null;
  try {
    return await SecureStore.getItemAsync(NATIVE_REFRESH_KEY);
  } catch {
    return null;
  }
}

export async function setStoredRefreshToken(token: string | null): Promise<void> {
  if (isWeb) return;
  try {
    if (token) {
      await SecureStore.setItemAsync(NATIVE_REFRESH_KEY, token, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    } else {
      await SecureStore.deleteItemAsync(NATIVE_REFRESH_KEY);
    }
  } catch {
    // Ignore secure store errors on unsupported environments.
  }
}

function sanitizeKeySegment(orderCode: string): string {
  return orderCode.toUpperCase().replace(/[^A-Z0-9._-]/g, '_');
}

export async function saveGuestOrderAccess(
  orderCode: string,
  accessToken: string,
  eventTitle: string,
): Promise<void> {
  const normalized = orderCode.trim().toUpperCase();
  const key = `${GUEST_ORDER_TOKEN_PREFIX}${sanitizeKeySegment(normalized)}`;

  try {
    if (isWeb) {
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(key, accessToken);
      }
    } else {
      await SecureStore.setItemAsync(key, accessToken, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    }

    const existing = await listGuestOrderRecords();
    const updated: GuestOrderRecord[] = [
      { orderCode: normalized, eventTitle, createdAt: new Date().toISOString() },
      ...existing.filter((item) => item.orderCode !== normalized),
    ].slice(0, 15);

    const payload = JSON.stringify(updated);
    if (isWeb) {
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(GUEST_ORDER_INDEX_KEY, payload);
      }
    } else {
      await SecureStore.setItemAsync(GUEST_ORDER_INDEX_KEY, payload);
    }
  } catch {
    // Do not block checkout navigation if device storage is restricted.
  }
}

export async function getGuestOrderToken(orderCode: string): Promise<string | null> {
  const normalized = orderCode.trim().toUpperCase();
  const key = `${GUEST_ORDER_TOKEN_PREFIX}${sanitizeKeySegment(normalized)}`;
  try {
    if (isWeb) {
      return typeof window !== 'undefined' ? window.sessionStorage.getItem(key) : null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

export async function listGuestOrderRecords(): Promise<GuestOrderRecord[]> {
  try {
    const raw = isWeb
      ? typeof window !== 'undefined'
        ? window.sessionStorage.getItem(GUEST_ORDER_INDEX_KEY)
        : null
      : await SecureStore.getItemAsync(GUEST_ORDER_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is GuestOrderRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as GuestOrderRecord).orderCode === 'string',
    );
  } catch {
    return [];
  }
}
