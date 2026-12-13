import { describe, expect, it } from 'vitest';
import {
  CHECK_IN_RESULTS,
  EVENT_STATUSES,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  TICKET_STATUSES,
  createOrderSchema,
  ticketHolderSchema,
} from '@gofest/shared';
import {
  getWebOnlyRole,
  getWebOnlyRoleLabel,
  getWebPortalPathForRole,
  resolveMobileAccountMode,
} from '@/auth/role-policy';
import {
  extractQrToken,
  formatCountdown,
  formatIdr,
  isHolderUnderage,
  mapCheckInResult,
  mapEventStatus,
  mapOrderStatus,
  mapPaymentStatus,
  mapTicketStatus,
  safeTimeZone,
  slugifyText,
} from '@/utils/format';
import { parseDeepLinkDestination } from '@/utils/deep-link';
import { extractDevHostFromUri, resolveApiBaseUrlFromEnv } from '@/api/base-url';
import { TRANSLATIONS } from '@/i18n/translations';

describe('formatters and status mappings', () => {
  it('maps every OrderStatus, PaymentStatus, TicketStatus, EventStatus, and CheckInResult cleanly', () => {
    for (const status of ORDER_STATUSES) {
      expect(mapOrderStatus(status).label).not.toBe(status);
    }
    for (const status of PAYMENT_STATUSES) {
      expect(mapPaymentStatus(status).label).not.toBe(status);
    }
    for (const status of TICKET_STATUSES) {
      expect(mapTicketStatus(status).label).not.toBe(status);
    }
    for (const status of EVENT_STATUSES) {
      expect(mapEventStatus(status).label).not.toBe(status);
    }
    for (const result of CHECK_IN_RESULTS) {
      expect(mapCheckInResult(result).label).not.toBe(result);
    }
    expect(mapOrderStatus('FUTURE_ENUM').tone).toBe('neutral');
  });

  it('formats IDR currency and countdown accurately', () => {
    expect(formatIdr(0)).toBe('Gratis');
    expect(formatIdr(150000)).toContain('150.000');
    expect(formatCountdown(90_000)).toBe('01:30');
    expect(formatCountdown(3_661_000)).toBe('01:01:01');
    expect(formatCountdown(-5000)).toBe('00:00');
  });

  it('handles timezone fallbacks and slugification', () => {
    expect(safeTimeZone('Asia/Makassar')).toBe('Asia/Makassar');
    expect(safeTimeZone('Invalid/Zone')).toBe('Asia/Jakarta');
    expect(slugifyText('Festival Musik Jakarta 2026!')).toBe('festival-musik-jakarta-2026');
  });

  it('extracts QR tokens from raw payloads and URLs', () => {
    expect(extractQrToken('abc123token456789012345')).toBe('abc123token456789012345');
    expect(extractQrToken('https://gofest.id/ticket/TKT123?token=secretTokenValue999')).toBe(
      'secretTokenValue999',
    );
    expect(extractQrToken('   ')).toBe('');
  });
});

describe('checkout 17-year-old identity boundary (Asia/Jakarta)', () => {
  it('detects underage boundary accurately on exact birthday', () => {
    expect(isHolderUnderage('2009-12-07', '2026-12-06')).toBe(true);
    expect(isHolderUnderage('2009-12-06', '2026-12-06')).toBe(false);
  });

  it('enforces shared schema rejecting KTP/SIM for underage holders', () => {
    const base = {
      ticketTypeId: 'tt-1',
      position: 0,
      name: 'Rani Putri',
      email: 'rani@example.com',
      phone: '+6281234567890',
      gender: 'FEMALE' as const,
      birthDate: '2012-05-10',
      identityNumber: 'STU-2026-01',
    };

    const withKtp = ticketHolderSchema.safeParse({ ...base, identityType: 'KTP' });
    expect(withKtp.success).toBe(false);

    const withStudentCard = ticketHolderSchema.safeParse({
      ...base,
      identityType: 'STUDENT_CARD',
    });
    expect(withStudentCard.success).toBe(true);
  });
});

describe('deep links', () => {
  it('parses custom scheme and universal links cleanly', () => {
    expect(parseDeepLinkDestination('gofest://events/konser-senja')).toEqual({
      pathname: '/events/[slug]',
      params: { slug: 'konser-senja' },
    });

    expect(
      parseDeepLinkDestination('https://gofest.id/order/GF-1001?token=tok1234567890'),
    ).toEqual({
      pathname: '/orders/[orderCode]',
      params: { orderCode: 'GF-1001' },
      orderToken: { code: 'GF-1001', token: 'tok1234567890' },
    });

    expect(
      parseDeepLinkDestination('https://gofest.id/reset-password?token=resetTok999999999999'),
    ).toEqual({
      pathname: '/auth/reset-password',
      params: { token: 'resetTok999999999999' },
    });

    expect(parseDeepLinkDestination('gofest://events/city/bandung')).toEqual({
      pathname: '/cities/[slug]',
      params: { slug: 'bandung' },
    });
  });
});

describe('mobile role access policy', () => {
  const baseUser = {
    id: 'u1',
    name: 'Uji',
    email: 'uji@example.com',
    phone: null,
    avatarKey: null,
    organizerStatus: null,
    organizerSlug: null,
  };

  it('routes SUPERADMIN, ADMIN, and ORGANIZER strictly to web_only mode', () => {
    expect(resolveMobileAccountMode({ ...baseUser, roles: ['USER', 'SUPERADMIN'] })).toBe('web_only');
    expect(getWebOnlyRole({ ...baseUser, roles: ['USER', 'SUPERADMIN'] })).toBe('SUPERADMIN');
    expect(getWebPortalPathForRole('SUPERADMIN')).toBe('/admin');

    expect(resolveMobileAccountMode({ ...baseUser, roles: ['USER', 'ADMIN'] })).toBe('web_only');
    expect(getWebOnlyRole({ ...baseUser, roles: ['USER', 'ADMIN'] })).toBe('ADMIN');
    expect(getWebOnlyRoleLabel('ADMIN', 'id')).toBe('Admin');

    expect(resolveMobileAccountMode({ ...baseUser, roles: ['USER', 'ORGANIZER', 'CREATOR'] })).toBe('web_only');
    expect(resolveMobileAccountMode({ ...baseUser, roles: ['USER'], organizerStatus: 'ACTIVE' })).toBe('web_only');
    expect(getWebPortalPathForRole('ORGANIZER')).toBe('/creator');
  });

  it('locks check-in officers (STAFF) to staff_only mode and allows regular buyers', () => {
    expect(resolveMobileAccountMode({ ...baseUser, roles: ['USER', 'STAFF'] })).toBe('staff_only');
    expect(resolveMobileAccountMode({ ...baseUser, roles: ['USER'] })).toBe('buyer');
    expect(resolveMobileAccountMode(null)).toBe('guest');
  });
});

describe('checkout terms validation copy', () => {
  it('returns clear Indonesian error message when acceptTerms is not checked', () => {
    const parsed = createOrderSchema.safeParse({
      eventId: 'evt-1',
      buyerName: 'Budi Santoso',
      buyerEmail: 'budi@example.com',
      buyerPhone: '+6281234567890',
      buyerIdentityType: 'KTP',
      buyerIdentityNumber: '3171000000000001',
      attendees: [
        {
          ticketTypeId: 'tt-1',
          position: 0,
          name: 'Budi Santoso',
          email: 'budi@example.com',
          phone: '+6281234567890',
          identityType: 'KTP',
          identityNumber: '3171000000000001',
          gender: 'MALE',
          birthDate: '1998-05-10',
        },
      ],
      items: [{ ticketTypeId: 'tt-1', quantity: 1 }],
      acceptTerms: false,
      idempotencyKey: 'idem-12345678',
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const termsIssue = parsed.error.issues.find((i) => i.path.join('.') === 'acceptTerms');
      expect(termsIssue?.message).toContain('Syarat & Ketentuan');
    }
  });
});

describe('API base URL resolution for Expo Go, simulators, and web', () => {
  it('auto-detects LAN host from Expo Go Metro hostUri on iOS and Android devices', () => {
    expect(extractDevHostFromUri('192.168.0.102:8081')).toBe('192.168.0.102');
    expect(extractDevHostFromUri('exp://192.168.0.102:8081/--/')).toBe('192.168.0.102');
    expect(extractDevHostFromUri('abc123.exp.direct')).toBeNull();

    expect(
      resolveApiBaseUrlFromEnv({
        platformOs: 'ios',
        metroHostCandidates: ['192.168.0.102:8081'],
      }),
    ).toBe('http://192.168.0.102:4000/api/v1');

    expect(
      resolveApiBaseUrlFromEnv({
        platformOs: 'android',
        metroHostCandidates: ['192.168.0.102:8081'],
      }),
    ).toBe('http://192.168.0.102:4000/api/v1');
  });

  it('normalizes localhost to 10.0.2.2 on Android emulator and honors explicit EXPO_PUBLIC_API_URL', () => {
    expect(
      resolveApiBaseUrlFromEnv({
        platformOs: 'android',
        metroHostCandidates: ['localhost:8081'],
      }),
    ).toBe('http://10.0.2.2:4000/api/v1');

    expect(
      resolveApiBaseUrlFromEnv({
        platformOs: 'ios',
        configuredApiUrl: 'https://api.gofest.id/api/v1/',
        metroHostCandidates: ['192.168.0.102:8081'],
      }),
    ).toBe('https://api.gofest.id/api/v1');

    expect(
      resolveApiBaseUrlFromEnv({
        platformOs: 'web',
        webLocation: { hostname: '192.168.0.102', port: '8081', origin: 'http://192.168.0.102:8081' },
      }),
    ).toBe('http://192.168.0.102:4000/api/v1');
  });
});

describe('copywriting guardrails', () => {
  it('contains no em dashes anywhere in UI translations', () => {
    const serialized = JSON.stringify(TRANSLATIONS);
    expect(serialized).not.toContain('—');
  });
});
