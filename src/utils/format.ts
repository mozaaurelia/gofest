import {
  DEFAULT_TIMEZONE,
  ageOnDate,
  checkoutToday,
  type CheckInResult,
  type EventStatus,
  type OrderStatus,
  type OrganizerStatus,
  type PaymentStatus,
  type TicketStatus,
} from '@gofest/shared';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

export interface StatusDisplay {
  label: string;
  tone: BadgeTone;
}

export function formatIdr(amount: number | null | undefined, freeLabel = 'Gratis'): string {
  if (amount == null || Number.isNaN(amount)) return 'Rp0';
  if (amount === 0) return freeLabel;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatIdrNumeric(amount: number | null | undefined): string {
  const value = amount == null || Number.isNaN(amount) ? 0 : Math.round(amount);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function safeTimeZone(tz?: string | null): string {
  const candidate = tz?.trim() || DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('id-ID', { timeZone: candidate });
    return candidate;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function formatEventDateRange(
  startsAt: string,
  endsAt: string,
  timezone?: string | null,
  locale: 'id' | 'en' = 'id',
): string {
  const tz = safeTimeZone(timezone);
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime())) return '';

  const tag = locale === 'en' ? 'en-US' : 'id-ID';
  const dateFmt = new Intl.DateTimeFormat(tag, {
    timeZone: tz,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const startDay = dateFmt.format(start);
  if (Number.isNaN(end.getTime())) return startDay;
  const endDay = dateFmt.format(end);
  return startDay === endDay ? startDay : `${startDay} - ${endDay}`;
}

export function formatEventDateTime(
  iso: string,
  timezone?: string | null,
  locale: 'id' | 'en' = 'id',
): string {
  const tz = safeTimeZone(timezone);
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const tag = locale === 'en' ? 'en-US' : 'id-ID';
  const formatted = new Intl.DateTimeFormat(tag, {
    timeZone: tz,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${formatted} ${shortZoneLabel(tz)}`;
}

export function formatShortDateTime(
  iso: string | null | undefined,
  timezone?: string | null,
): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  const tz = safeTimeZone(timezone);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: tz,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function shortZoneLabel(timezone: string): string {
  if (timezone === 'Asia/Jakarta' || timezone === 'Asia/Pontianak') return 'WIB';
  if (timezone === 'Asia/Makassar') return 'WITA';
  if (timezone === 'Asia/Jayapura') return 'WIT';
  return timezone;
}

export function formatCountdown(remainingMs: number): string {
  const clamped = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function mapOrderStatus(status: string): StatusDisplay {
  switch (status as OrderStatus) {
    case 'PENDING_PAYMENT':
      return { label: 'Menunggu Pembayaran', tone: 'warning' };
    case 'PAID':
      return { label: 'Terbayar', tone: 'success' };
    case 'PAYMENT_REVIEW':
      return { label: 'Menunggu Review', tone: 'warning' };
    case 'EXPIRED':
      return { label: 'Kedaluwarsa', tone: 'neutral' };
    case 'CANCELLED':
      return { label: 'Dibatalkan', tone: 'danger' };
    case 'REFUND_PENDING':
      return { label: 'Refund Diproses', tone: 'warning' };
    case 'REFUNDED':
      return { label: 'Dana Dikembalikan', tone: 'neutral' };
    case 'PARTIALLY_REFUNDED':
      return { label: 'Refund Sebagian', tone: 'warning' };
    default:
      return { label: status || 'Tidak Diketahui', tone: 'neutral' };
  }
}

export function mapPaymentStatus(status: string): StatusDisplay {
  switch (status as PaymentStatus) {
    case 'PENDING':
      return { label: 'Menunggu', tone: 'warning' };
    case 'PAID':
      return { label: 'Berhasil', tone: 'success' };
    case 'FAILED':
      return { label: 'Gagal', tone: 'danger' };
    case 'EXPIRED':
      return { label: 'Kedaluwarsa', tone: 'neutral' };
    case 'REFUND_PENDING':
      return { label: 'Refund Diproses', tone: 'warning' };
    case 'REFUNDED':
      return { label: 'Dikembalikan', tone: 'neutral' };
    case 'UNKNOWN':
      return { label: 'Belum Terkonfirmasi', tone: 'warning' };
    default:
      return { label: status || 'Tidak Diketahui', tone: 'neutral' };
  }
}

export function mapTicketStatus(status: string): StatusDisplay {
  switch (status as TicketStatus) {
    case 'VALID':
      return { label: 'Berlaku', tone: 'success' };
    case 'CHECKED_IN':
      return { label: 'Sudah Check-in', tone: 'brand' };
    case 'CANCELLED':
      return { label: 'Dibatalkan', tone: 'danger' };
    case 'REFUNDED':
      return { label: 'Dana Dikembalikan', tone: 'neutral' };
    default:
      return { label: status || 'Tidak Diketahui', tone: 'neutral' };
  }
}

export function mapEventStatus(status: string): StatusDisplay {
  switch (status as EventStatus) {
    case 'DRAFT':
      return { label: 'Draft', tone: 'neutral' };
    case 'PENDING_REVIEW':
      return { label: 'Menunggu Review', tone: 'warning' };
    case 'NEEDS_REVISION':
      return { label: 'Perlu Revisi', tone: 'warning' };
    case 'APPROVED':
      return { label: 'Disetujui', tone: 'brand' };
    case 'PUBLISHED':
      return { label: 'Tayang', tone: 'success' };
    case 'REJECTED':
      return { label: 'Ditolak', tone: 'danger' };
    case 'CANCELLED':
      return { label: 'Dibatalkan', tone: 'danger' };
    case 'COMPLETED':
      return { label: 'Selesai', tone: 'neutral' };
    default:
      return { label: status || 'Tidak Diketahui', tone: 'neutral' };
  }
}

export function mapOrganizerStatus(status: string | null | undefined): StatusDisplay {
  switch (status as OrganizerStatus) {
    case 'PENDING':
      return { label: 'Menunggu Verifikasi', tone: 'warning' };
    case 'ACTIVE':
      return { label: 'Aktif', tone: 'success' };
    case 'REJECTED':
      return { label: 'Ditolak', tone: 'danger' };
    case 'SUSPENDED':
      return { label: 'Ditangguhkan', tone: 'danger' };
    default:
      return { label: 'Belum Terdaftar', tone: 'neutral' };
  }
}

export function mapCheckInResult(result: string): StatusDisplay {
  switch (result as CheckInResult) {
    case 'VALID':
      return { label: 'Check-in Berhasil', tone: 'success' };
    case 'ALREADY_USED':
      return { label: 'Sudah Digunakan', tone: 'warning' };
    case 'INVALID':
      return { label: 'Tiket Tidak Valid', tone: 'danger' };
    case 'CANCELLED':
      return { label: 'Tiket Dibatalkan', tone: 'danger' };
    case 'WRONG_EVENT':
      return { label: 'Salah Acara', tone: 'danger' };
    default:
      return { label: result || 'Tidak Dikenal', tone: 'neutral' };
  }
}

export function extractQrToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.includes('token=')) {
    try {
      const parsed = new URL(trimmed);
      const token = parsed.searchParams.get('token')?.trim();
      if (token) return token;
    } catch {
      const match = /[?&]token=([^&]+)/.exec(trimmed);
      if (match?.[1]) return decodeURIComponent(match[1]).trim();
    }
  }
  return trimmed;
}

export function isHolderUnderage(birthDate: string, today = checkoutToday()): boolean {
  const age = ageOnDate(birthDate, today);
  return age !== null && age < 17;
}

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
