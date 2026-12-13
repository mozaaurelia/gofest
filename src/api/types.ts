import type {
  CheckInResult,
  DiscountType,
  EventStaffRole,
  EventStatus,
  EventType,
  IDENTITY_TYPES,
  OrderStatus,
  OrganizerStatus,
  PaymentStatus,
  TicketStatus,
} from '@gofest/shared';

export type IdentityType = (typeof IDENTITY_TYPES)[number];

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiErrorDetail {
  path: string;
  message: string;
}

export interface AuthUser {
  id: string;
  name: string;
  username?: string | null;
  email: string;
  phone: string | null;
  avatarKey: string | null;
  roles: string[];
  organizerStatus: OrganizerStatus | null;
  organizerSlug: string | null;
}

export interface SessionPayload {
  user: AuthUser;
  accessToken: string;
  refreshToken?: string;
}

export interface ActiveSessionItem {
  id: string;
  ip: string | null;
  userAgent: string | null;
  deviceInfo: string | null;
  createdAt: string;
  lastActivity: string | null;
  expiresAt: string;
  isCurrent: boolean;
}

export interface PlatformSettingsPublic {
  platformFeeType: string;
  platformFeeValue: number;
  orderReservationMinutes: number;
  platformName: string;
  platformLogo: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  eventCount?: number;
}

export interface PublicOrganizerBrief {
  id?: string;
  organizationName: string;
  slug: string;
  logoKey?: string | null;
  bannerKey?: string | null;
  location?: string | null;
}

export interface EventSummaryItem {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  coverKey?: string | null;
  coverImageKey?: string | null;
  type: EventType;
  status: EventStatus;
  startsAt: string;
  endsAt: string;
  timezone: string;
  venueName: string | null;
  address?: string | null;
  city: string | null;
  priceFrom: number | null;
  priceTo?: number | null;
  isSoldOut?: boolean;
  isOnSale?: boolean;
  category?: { id: string; name: string; slug: string } | null;
  organizer?: PublicOrganizerBrief | null;
}

export interface TicketTypeItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency?: string;
  quotaTotal: number;
  quotaSold?: number;
  quotaReserved?: number;
  available?: number;
  minPerOrder: number;
  maxPerOrder: number;
  salesStartAt: string | null;
  salesEndAt: string | null;
  isActive: boolean;
  isOnSale?: boolean;
}

export interface PublicEventDetail extends EventSummaryItem {
  description: string | null;
  rules: string | null;
  refundPolicy: string | null;
  onlineAccessUrl?: string | null;
  onlineAccessNote?: string | null;
  ticketTypes: TicketTypeItem[];
}

export interface CmsBannerItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  imageKey: string;
  mobileImageKey: string;
  ctaText: string;
  ctaUrl: string;
  startsAt?: string;
  endsAt?: string;
  visible: boolean;
  sortOrder: number;
}

export interface CmsSectionItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  kind: 'hero' | 'events' | 'categories' | 'cities' | 'promotion';
  source: 'manual' | 'upcoming' | 'popular' | 'latest';
  limit: number;
  layout: 'grid' | 'shelf';
  visible: boolean;
  sortOrder: number;
  events?: EventSummaryItem[];
}

export interface CmsCityItem {
  id?: string;
  name: string;
  slug: string;
  imageKey?: string;
  accent?: 'coral' | 'blue' | 'gold' | 'green' | 'cyan';
  builtInIllustration?: 'jakarta' | 'bandung' | 'yogyakarta' | 'surabaya' | 'denpasar';
  visible?: boolean;
  sortOrder?: number;
}

export interface CmsWebsiteSettings {
  websiteName: string;
  description: string;
  logoKey: string;
  primaryColor: string;
  secondaryColor: string;
  email: string;
  phone: string;
  whatsapp: string;
  instagram: string;
  tiktok: string;
  otherSocialUrl: string;
  footerDescription: string;
  copyright: string;
  maintenance: boolean;
  maintenanceMessage: string;
  announcement: string;
  defaultLanguage: 'id' | 'en';
  timezone: string;
}

export interface CmsSitePayload {
  settings: Partial<CmsWebsiteSettings>;
  sections: CmsSectionItem[];
  banners: CmsBannerItem[];
  navigation: {
    id?: string;
    label: string;
    href: string;
    placement: 'HEADER' | 'FOOTER';
    external: boolean;
    visible: boolean;
  }[];
  cities: CmsCityItem[];
  updatedAt?: string;
}

export interface CmsPageDocument {
  title: string;
  slug: string;
  content: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface PublicOrganizerProfile {
  id: string;
  organizationName: string;
  slug: string;
  description: string | null;
  logoKey: string | null;
  bannerKey: string | null;
  fallbackBannerKey?: string | null;
  location: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  websiteUrl?: string | null;
  instagramUrl?: string | null;
  tiktokUrl?: string | null;
  createdAt: string;
  eventCounts: { active: number; past: number; total: number };
  eventsPagination: PaginationMeta;
  events: EventSummaryItem[];
}

export interface QuoteLineItem {
  ticketTypeId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderQuoteResult {
  subtotal: number;
  discount: number;
  platformFee: number;
  total: number;
  currency: string;
  coupon: string | null;
  couponCode: string | null;
  reservationMinutes: number;
  expiresAt: string;
  lines: QuoteLineItem[];
}

export interface OrderItemSummary {
  id: string;
  ticketTypeId: string;
  ticketNameSnapshot: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export type DirectPaymentChannel =
  | 'QRIS'
  | 'BCA_VIRTUAL_ACCOUNT'
  | 'BNI_VIRTUAL_ACCOUNT'
  | 'BRI_VIRTUAL_ACCOUNT'
  | 'MANDIRI_VIRTUAL_ACCOUNT'
  | 'PERMATA_VIRTUAL_ACCOUNT';

export interface PaymentInstructions {
  channelCode: DirectPaymentChannel;
  type: 'QRIS' | 'VIRTUAL_ACCOUNT';
  qrString: string | null;
  qrImageDataUri: string | null;
  virtualAccountNumber: string | null;
  accountHolderName: string | null;
  expiresAt: string;
}

export interface OrderPaymentSummary {
  id: string;
  provider: string;
  providerReference: string;
  method: string | null;
  amount: number;
  currency?: string;
  status: PaymentStatus;
  paidAt: string | null;
  expiresAt: string | null;
}

export interface OrderTicketBrief {
  id: string;
  ticketCode: string;
  ticketTypeId: string;
  holderName: string;
  status: TicketStatus;
  issuedAt: string;
  checkedInAt: string | null;
  qrUrl?: string;
}

export interface SerializedOrder {
  id: string;
  orderCode: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  platformFee: number;
  total: number;
  currency: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  createdAt: string;
  expiresAt: string;
  paidAt: string | null;
  event: {
    id: string;
    title: string;
    slug: string;
    coverKey?: string | null;
    coverImageKey?: string | null;
    startsAt: string;
    endsAt: string;
    timezone: string;
    type: EventType;
    status?: EventStatus;
    venueName: string | null;
    address: string | null;
    city: string | null;
    onlineAccessUrl: string | null;
    onlineAccessNote: string | null;
    organizer: { organizationName: string; slug: string };
  };
  items: OrderItemSummary[];
  payment: OrderPaymentSummary | null;
  paymentInstructions?: PaymentInstructions | null;
  tickets: OrderTicketBrief[];
  ticketCount: number;
}

export interface OrderStatusPayload {
  order: SerializedOrder;
  paymentProvider: 'mock' | 'xendit' | string;
  paymentPageUrl: string | null;
  serverTime: string;
}

export interface CreateOrderPayload {
  order: SerializedOrder;
  accessToken: string;
  reused: boolean;
  paymentRequired: boolean;
}

export interface AccountTicketItem {
  id: string;
  ticketCode: string;
  holderName: string;
  holderEmail: string;
  status: TicketStatus;
  issuedAt: string;
  checkedInAt: string | null;
  ticketType: { id?: string; name: string; price: number };
  order?: { id: string; orderCode: string; status: OrderStatus };
  orderCode?: string;
  qrAvailable?: boolean;
  qrUrl?: string;
  event: {
    id: string;
    title: string;
    slug: string;
    status: EventStatus;
    startsAt: string;
    endsAt: string;
    timezone: string;
    type: EventType;
    venueName: string | null;
    address: string | null;
    city: string | null;
    coverKey?: string | null;
    coverImageKey?: string | null;
    onlineAccessUrl: string | null;
    onlineAccessNote: string | null;
    organizer: { organizationName: string; slug: string };
  };
}

export interface AccountDashboardPayload {
  summary: {
    totalTickets: number;
    upcomingEvents: number;
    totalOrders: number;
  };
  upcoming: {
    event: AccountTicketItem['event'];
    tickets: { id: string; ticketCode: string; holderName: string; ticketTypeName: string }[];
  }[];
}

export interface StaffEventItem {
  id: string;
  title: string;
  slug: string;
  coverKey?: string | null;
  coverImageKey?: string | null;
  status: EventStatus;
  startsAt: string;
  endsAt: string;
  timezone: string;
  venueName: string | null;
  city: string | null;
  organizer: { organizationName: string };
  accessRole: 'OWNER' | EventStaffRole;
  ticketCounts: {
    valid: number;
    checkedIn: number;
    cancelled: number;
    refunded: number;
  };
}

export interface CheckInScanResponse {
  result: CheckInResult;
  accepted: boolean;
  message: string;
  scannedAt: string;
  replayed: boolean;
  ticket: {
    id: string;
    ticketCode: string;
    holderName: string;
    status: TicketStatus;
    checkedInAt: string | null;
    ticketTypeName: string;
    orderCode: string;
  } | null;
}

export interface CheckInSummaryPayload {
  event: {
    id: string;
    title: string;
    slug: string;
    status: EventStatus;
    startsAt: string;
    endsAt: string;
    timezone: string;
    venueName: string | null;
    city: string | null;
  };
  counts: {
    valid: number;
    checkedIn: number;
    cancelled: number;
    refunded: number;
  };
  issued: number;
  attendanceRate: number;
  lastScanAt: string | null;
  recentScans: {
    id: string;
    result: CheckInResult;
    gate: string | null;
    scannedAt: string;
    staffName: string;
    ticketCode: string | null;
    holderName: string | null;
  }[];
}

export interface OrganizerProfileDetail {
  id: string;
  organizationName: string;
  slug: string;
  description: string | null;
  logoKey: string | null;
  bannerKey: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  location: string | null;
  websiteUrl: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  status: OrganizerStatus;
  reviewNote: string | null;
  _count?: { events: number };
}

export interface CreatorDashboardPayload {
  summary: {
    activeEvents: number;
    draftEvents: number;
    totalOrders: number;
    ticketsSold: number;
    grossRevenue: number;
    ticketsCheckedIn?: number;
    checkedInAttendees?: number;
  };
  events: (CreatorEventItem & { quotaTotal?: number; sold?: number; reserved?: number })[];
  recentOrders: CreatorOrderSummary[];
}

export interface CreatorEventItem {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  description: string | null;
  rules: string | null;
  refundPolicy: string | null;
  coverKey?: string | null;
  coverImageKey?: string | null;
  categoryId: string;
  category?: { id: string; name: string; slug: string } | null;
  type: EventType;
  status: EventStatus;
  reviewNote?: string | null;
  startsAt: string;
  endsAt: string;
  timezone: string;
  venueName: string | null;
  address: string | null;
  city: string | null;
  onlineAccessUrl: string | null;
  onlineAccessNote: string | null;
  totalQuota?: number;
  totalSold?: number;
  totalReserved?: number;
  ticketTypes?: TicketTypeItem[];
  staff?: EventStaffAssignment[];
}

export interface CouponItem {
  id: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  maxDiscount: number | null;
  minimumPurchase: number | null;
  maxRedemptions: number | null;
  redeemedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  _count?: { orders: number };
}

export interface EventStaffAssignment {
  id: string;
  role: EventStaffRole;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

export interface CreatorOrderSummary {
  id: string;
  orderCode: string;
  status: OrderStatus;
  buyerName: string;
  buyerEmail: string;
  total: number;
  subtotal?: number;
  discount?: number;
  platformFee?: number;
  ticketCount?: number;
  createdAt: string;
  paidAt?: string | null;
  event?: { id: string; title: string; slug: string };
  payment?: { status: PaymentStatus; method: string | null; provider: string } | null;
}

export interface CreatorAttendeeItem {
  id: string;
  ticketCode: string;
  holderName: string;
  holderEmail: string;
  status: TicketStatus;
  checkedInAt: string | null;
  ticketType?: { name: string };
  order?: { orderCode: string; buyerName: string };
  event?: { id: string; title: string };
}

export interface FinancialOverviewPayload {
  grossTicketSales: number;
  serviceFeeRevenue: number;
  ticketRefunds: number;
  feeRefunds: number;
  totalRefunds: number;
  organizerProceeds: number;
  availableBalance: number;
  reservedBalance: number;
  pendingBalance: number;
  totalWithdrawn: number;
  outstandingOrganizerFunds: number;
  pendingPayouts: number;
  settlementPolicy?: string;
}

export interface LedgerEntryItem {
  id: string;
  transactionType: string;
  debitAccount: string;
  creditAccount: string;
  amount: number;
  referenceId: string;
  description: string | null;
  createdAt: string;
}

export interface EventFinancialReportItem {
  eventId: string;
  title: string;
  status: EventStatus;
  ticketsSold: number;
  grossSales: number;
  discount: number;
  serviceFee: number;
  refunds: number;
  organizerProceeds: number;
  paidOut: number;
  outstandingBalance: number;
}

export interface BankAccountItem {
  id: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  createdAt: string;
}

export interface PayoutItem {
  id: string;
  amount: number;
  status: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  rejectionReason?: string | null;
  providerReference?: string | null;
  createdAt: string;
  processedAt?: string | null;
}

export interface SupportTicketItem {
  id: string;
  subject: string;
  message: string;
  status: string;
  adminReply?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceNotificationItem {
  id: string;
  category: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface CheckoutAttendeePayload {
  ticketTypeId: string;
  position: number;
  name: string;
  email: string;
  phone: string;
  identityType: IdentityType;
  identityNumber: string;
  gender: 'MALE' | 'FEMALE';
  birthDate: string;
}
