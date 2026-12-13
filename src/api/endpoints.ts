import { apiRequest, apiRequestWithMeta, fetchCsvText, fetchPrivateImageDataUri } from './client';
import type {
  AccountDashboardPayload,
  AccountTicketItem,
  ActiveSessionItem,
  AuthUser,
  BankAccountItem,
  CategoryItem,
  CheckInScanResponse,
  CheckInSummaryPayload,
  CheckoutAttendeePayload,
  CmsPageDocument,
  CmsSitePayload,
  CouponItem,
  CreateOrderPayload,
  CreatorAttendeeItem,
  CreatorDashboardPayload,
  CreatorEventItem,
  CreatorOrderSummary,
  DirectPaymentChannel,
  EventFinancialReportItem,
  EventStaffAssignment,
  EventSummaryItem,
  FinancialOverviewPayload,
  LedgerEntryItem,
  OrderQuoteResult,
  OrderStatusPayload,
  OrganizerProfileDetail,
  PaginationMeta,
  PaymentInstructions,
  PayoutItem,
  PlatformSettingsPublic,
  PublicEventDetail,
  PublicOrganizerProfile,
  SerializedOrder,
  SessionPayload,
  StaffEventItem,
  SupportTicketItem,
  TicketTypeItem,
  WorkspaceNotificationItem,
} from './types';

export const publicApi = {
  getSettings: () => apiRequest<{ settings: PlatformSettingsPublic }>('/settings', { skipAuth: true }),
  getCmsSite: () => apiRequest<CmsSitePayload>('/cms/site', { skipAuth: true }),
  getCmsPage: (slug: string) =>
    apiRequest<{ page: CmsPageDocument }>(`/cms/pages/${encodeURIComponent(slug)}`, { skipAuth: true }),
  getCategories: () => apiRequest<{ categories: CategoryItem[] }>('/categories', { skipAuth: true }),
  listEvents: (
    query: {
      page?: number;
      limit?: number;
      q?: string;
      category?: string;
      city?: string;
      citySlug?: string;
      dateFrom?: string;
      dateTo?: string;
      price?: 'all' | 'free' | 'paid';
      availability?: 'all' | 'available' | 'sold_out';
      sort?: 'starts_soon' | 'published_newest';
    } = {},
    signal?: AbortSignal,
  ) =>
    apiRequestWithMeta<EventSummaryItem[]>('/events', {
      query,
      signal,
      skipAuth: true,
    }),
  getEvent: (slug: string, signal?: AbortSignal) =>
    apiRequest<{ event: PublicEventDetail }>(`/events/${encodeURIComponent(slug)}`, {
      signal,
      skipAuth: true,
    }),
  getOrganizer: (
    slug: string,
    query: { page?: number; limit?: number; period?: 'active' | 'past' } = {},
  ) =>
    apiRequest<{ organizer: PublicOrganizerProfile }>(`/organizers/${encodeURIComponent(slug)}`, {
      query,
      skipAuth: true,
    }),
};

export const authApi = {
  login: (body: { email: string; password: string }) =>
    apiRequest<SessionPayload>('/auth/login', { method: 'POST', body, skipAuth: true }),
  requestRegisterOtp: (email: string) =>
    apiRequest<{ challengeId: string; expiresAt: string; resendAt: string; testMode: boolean }>(
      '/auth/register/request-otp',
      { method: 'POST', body: { email }, skipAuth: true },
    ),
  verifyRegisterOtp: (body: { challengeId: string; code: string }) =>
    apiRequest<{ email: string; verificationToken: string; expiresAt: string }>(
      '/auth/register/verify-otp',
      { method: 'POST', body, skipAuth: true },
    ),
  register: (body: {
    name: string;
    username: string;
    email: string;
    phone: string;
    password: string;
    verificationToken: string;
  }) => apiRequest<SessionPayload>('/auth/register', { method: 'POST', body, skipAuth: true }),
  refresh: (refreshToken?: string | null) =>
    apiRequest<SessionPayload>('/auth/refresh', {
      method: 'POST',
      body: refreshToken ? { refreshToken } : {},
      skipAuth: true,
      skipRefresh: true,
    }),
  logout: (refreshToken?: string | null) =>
    apiRequest<{ loggedOut: boolean }>('/auth/logout', {
      method: 'POST',
      body: refreshToken ? { refreshToken } : {},
      skipRefresh: true,
    }),
  logoutAll: () => apiRequest<{ loggedOutAll: boolean }>('/auth/logout-all', { method: 'POST' }),
  getMe: () => apiRequest<{ user: AuthUser }>('/auth/me'),
  updateProfile: (body: {
    name: string;
    username?: string;
    phone?: string;
    avatarKey?: string | null;
  }) => apiRequest<{ user: AuthUser }>('/auth/profile', { method: 'PATCH', body }),
  listSessions: () => apiRequest<{ sessions: ActiveSessionItem[] }>('/auth/sessions'),
  revokeSession: (sessionId: string) =>
    apiRequest<{ revoked: boolean }>(`/auth/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    }),
  reauth: (password: string) =>
    apiRequest<{ success: boolean; reauthToken: string; expiresAt: string }>('/auth/reauth', {
      method: 'POST',
      body: { password },
    }),
  forgotPassword: (email: string) =>
    apiRequest<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      skipAuth: true,
    }),
  resetPassword: (body: { token: string; password: string }) =>
    apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body,
      skipAuth: true,
    }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    apiRequest<{ changed: boolean; revokedOtherSessions: number }>('/auth/change-password', {
      method: 'POST',
      body,
    }),
};

export const orderApi = {
  quote: (
    body: {
      eventId: string;
      items: { ticketTypeId: string; quantity: number }[];
      couponCode?: string;
      buyerEmail?: string;
    },
    signal?: AbortSignal,
  ) => apiRequest<OrderQuoteResult>('/orders/quote', { method: 'POST', body, signal }),
  create: (body: {
    eventId: string;
    buyerName: string;
    buyerEmail: string;
    buyerPhone: string;
    buyerIdentityType: 'KTP' | 'SIM' | 'PASSPORT' | 'STUDENT_CARD';
    buyerIdentityNumber: string;
    attendees: CheckoutAttendeePayload[];
    couponCode?: string;
    items: { ticketTypeId: string; quantity: number }[];
    acceptTerms: true;
    idempotencyKey: string;
  }) => apiRequest<CreateOrderPayload>('/account/orders', { method: 'POST', body }),
  getStatus: (orderCode: string, orderToken?: string | null) =>
    apiRequest<OrderStatusPayload>(`/orders/${encodeURIComponent(orderCode)}/status`, {
      orderToken,
    }),
  createPaymentSession: (
    orderCode: string,
    orderToken?: string | null,
    channelCode?: DirectPaymentChannel,
  ) =>
    apiRequest<{
      alreadyPaid: boolean;
      order: SerializedOrder;
      payment: SerializedOrder['payment'];
      paymentInstructions?: PaymentInstructions | null;
      redirectUrl: string | null;
      componentsSdkKey?: string;
    }>(`/orders/${encodeURIComponent(orderCode)}/payment`, {
      method: 'POST',
      orderToken,
      body: channelCode ? { channelCode } : undefined,
    }),
  syncPayment: (orderCode: string, orderToken?: string | null) =>
    apiRequest<{ order: SerializedOrder }>(`/orders/${encodeURIComponent(orderCode)}/payment/sync`, {
      method: 'POST',
      orderToken,
    }),
  mockPay: (orderCode: string, orderToken?: string | null) =>
    apiRequest<{ alreadyPaid: boolean; order: SerializedOrder }>(
      `/orders/${encodeURIComponent(orderCode)}/mock-pay`,
      { method: 'POST', orderToken },
    ),
  getTicket: (ticketCode: string, orderToken?: string | null) =>
    apiRequest<{ ticket: AccountTicketItem }>(`/tickets/${encodeURIComponent(ticketCode)}`, {
      orderToken,
    }),
  getTicketQrDataUri: (ticketCode: string, orderToken?: string | null, signal?: AbortSignal) =>
    fetchPrivateImageDataUri(`/tickets/${encodeURIComponent(ticketCode)}/qr`, {
      orderToken,
      signal,
    }),
  regenerateTicketQr: (orderCode: string, ticketId: string, orderToken?: string | null) =>
    apiRequest<{ ticketId: string; qrUrl: string }>(
      `/orders/${encodeURIComponent(orderCode)}/tickets/${encodeURIComponent(ticketId)}/qr/regenerate`,
      { method: 'POST', orderToken },
    ),
};

export const accountApi = {
  getDashboard: () => apiRequest<AccountDashboardPayload>('/account/dashboard'),
  getRecommendations: () => apiRequest<{ events: EventSummaryItem[] }>('/account/recommendations'),
  listTickets: (query: {
    page?: number;
    limit?: number;
    q?: string;
    period?: 'upcoming' | 'past' | 'invalid';
  }) => apiRequestWithMeta<AccountTicketItem[]>('/account/tickets', { query }),
  getTicket: (ticketCode: string) =>
    apiRequest<{ ticket: AccountTicketItem }>(`/account/tickets/${encodeURIComponent(ticketCode)}`),
  listHistory: (query: { page?: number; limit?: number; q?: string; status?: string }) =>
    apiRequestWithMeta<SerializedOrder[]>('/account/history', { query }),
  listOrders: (query: { page?: number; limit?: number; status?: string; q?: string }) =>
    apiRequestWithMeta<SerializedOrder[]>('/account/orders', { query }),
  getOrder: (idOrCode: string) =>
    apiRequest<{ order: SerializedOrder }>(`/account/orders/${encodeURIComponent(idOrCode)}`),
  requestRefund: (body: {
    orderId: string;
    ticketAmount: number;
    feeAmount: number;
    reason: string;
    idempotencyKey: string;
  }) => apiRequest<{ refund: { id: string; status: string } }>('/account/refunds', { method: 'POST', body }),
};

export const uploadApi = {
  uploadImage: async (
    file: { uri: string; name: string; type: string },
    folder: 'avatars' | 'events' | 'organizers',
  ) => {
    const form = new FormData();
    form.append('folder', folder);
    form.append('file', file as unknown as Blob);
    return apiRequest<{ id: string; key: string; url: string }>('/uploads', {
      method: 'POST',
      body: form,
      timeoutMs: 30_000,
    });
  },
};

export const staffApi = {
  listEvents: () => apiRequest<{ events: StaffEventItem[] }>('/staff/events'),
  getSummary: (eventId: string) =>
    apiRequest<CheckInSummaryPayload>(`/check-in/events/${encodeURIComponent(eventId)}/summary`),
  scan: (body: {
    eventId: string;
    token?: string;
    ticketCode?: string;
    gate?: string;
    idempotencyKey: string;
  }) =>
    apiRequest<CheckInScanResponse>('/check-in/scan', {
      method: 'POST',
      body,
      timeoutMs: 12_000,
    }),
};

export const creatorApi = {
  applyOrganizer: (body: { organizationName: string; slug: string; description?: string }) =>
    apiRequest<{ organizer: OrganizerProfileDetail }>('/organizer/account/apply', {
      method: 'POST',
      body,
    }),
  getOrganizerProfile: () =>
    apiRequest<{ organizer: OrganizerProfileDetail }>('/organizer/account/profile'),
  updateOrganizerProfile: (body: Partial<OrganizerProfileDetail>) =>
    apiRequest<{ organizer: OrganizerProfileDetail }>('/organizer/account/profile', {
      method: 'PATCH',
      body,
    }),
  getDashboard: () => apiRequest<CreatorDashboardPayload>('/creator/dashboard'),
  getSalesReport: (eventId: string) =>
    apiRequest<{
      grossSales: number;
      paymentMethods: { method: string; gross: number; transactions: number }[];
      ticketTypes: { id: string; name: string; quotaTotal: number; quantitySold: number }[];
    }>(`/creator/sales-report/${encodeURIComponent(eventId)}`),
  listEvents: (query: { page?: number; limit?: number; status?: string; active?: string; period?: string; q?: string }) =>
    apiRequestWithMeta<CreatorEventItem[]>('/creator/events', { query }),
  getEvent: (id: string) =>
    apiRequest<{ event: CreatorEventItem }>(`/creator/events/${encodeURIComponent(id)}`),
  createEvent: (body: Record<string, unknown>) =>
    apiRequest<{ event: CreatorEventItem }>('/creator/events', { method: 'POST', body }),
  updateEvent: (id: string, body: Record<string, unknown>) =>
    apiRequest<{ event: CreatorEventItem }>(`/creator/events/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    }),
  deleteEvent: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/creator/events/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  submitEvent: (id: string) =>
    apiRequest<{ event: CreatorEventItem }>(`/creator/events/${encodeURIComponent(id)}/submit`, {
      method: 'POST',
    }),
  cancelEvent: (id: string, reason: string) =>
    apiRequest<{ cancelled: boolean }>(`/creator/events/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: { reason },
    }),
  getEventHistory: (id: string) =>
    apiRequest<{ history: { id: string; action: string; createdAt: string; note?: string | null }[] }>(
      `/creator/events/${encodeURIComponent(id)}/history`,
    ),
  listTicketTypes: (eventId: string) =>
    apiRequest<{ ticketTypes: TicketTypeItem[] }>(
      `/creator/events/${encodeURIComponent(eventId)}/ticket-types`,
    ),
  createTicketType: (eventId: string, body: Record<string, unknown>) =>
    apiRequest<{ ticketType: TicketTypeItem }>(
      `/creator/events/${encodeURIComponent(eventId)}/ticket-types`,
      { method: 'POST', body },
    ),
  updateTicketType: (id: string, body: Record<string, unknown>) =>
    apiRequest<{ ticketType: TicketTypeItem }>(`/creator/ticket-types/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    }),
  deactivateTicketType: (id: string) =>
    apiRequest<{ ticketType: TicketTypeItem }>(`/creator/ticket-types/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  listCoupons: (eventId: string) =>
    apiRequest<{ coupons: CouponItem[] }>(`/creator/events/${encodeURIComponent(eventId)}/coupons`),
  createCoupon: (eventId: string, body: Record<string, unknown>) =>
    apiRequest<{ coupon: CouponItem }>(`/creator/events/${encodeURIComponent(eventId)}/coupons`, {
      method: 'POST',
      body,
    }),
  updateCoupon: (id: string, body: Record<string, unknown>) =>
    apiRequest<{ coupon: CouponItem }>(`/creator/coupons/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    }),
  deactivateCoupon: (id: string) =>
    apiRequest<{ coupon: CouponItem }>(`/creator/coupons/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  listEventOrders: (eventId: string, query: { page?: number; limit?: number; q?: string; status?: string }) =>
    apiRequestWithMeta<CreatorOrderSummary[]>('/creator/orders', {
      query: { ...query, eventId },
    }),
  listAttendees: (eventId: string, query: { page?: number; limit?: number; q?: string }) =>
    apiRequestWithMeta<CreatorAttendeeItem[]>('/creator/attendees', {
      query: { ...query, eventId },
    }),
  exportAttendeesCsv: (eventId: string) =>
    fetchCsvText(`/creator/events/${encodeURIComponent(eventId)}/attendees/export`),
  listStaff: (eventId: string) =>
    apiRequest<{ staff: EventStaffAssignment[] }>(
      `/creator/events/${encodeURIComponent(eventId)}/staff`,
    ),
  addStaff: (eventId: string, body: { email: string; role: 'CHECK_IN' | 'MANAGER' }) =>
    apiRequest<{ staff: EventStaffAssignment }>(
      `/creator/events/${encodeURIComponent(eventId)}/staff`,
      { method: 'POST', body },
    ),
  removeStaff: (eventId: string, staffId: string) =>
    apiRequest<{ removed: boolean }>(
      `/creator/events/${encodeURIComponent(eventId)}/staff/${encodeURIComponent(staffId)}`,
      { method: 'DELETE' },
    ),
  getEventCheckInSummary: (eventId: string) =>
    apiRequest<CheckInSummaryPayload>(
      `/creator/events/${encodeURIComponent(eventId)}/check-in/summary`,
    ),
  getFinancialOverview: (period: 'today' | '7d' | '30d' | '90d' | 'all' = 'all') =>
    apiRequest<FinancialOverviewPayload>('/creator/financial-overview', { query: { period } }),
  listLedger: (query: { page?: number; limit?: number; q?: string }) =>
    apiRequestWithMeta<LedgerEntryItem[]>('/creator/ledger', { query }),
  listEventReports: (query: { page?: number; limit?: number; q?: string }) =>
    apiRequestWithMeta<EventFinancialReportItem[]>('/creator/event-reports', { query }),
  listBankAccounts: () => apiRequest<{ accounts: BankAccountItem[] }>('/creator/bank-accounts'),
  addBankAccount: (
    body: { bankName: string; accountHolder: string; accountNumber: string },
    reauthToken?: string | null,
  ) =>
    apiRequest<{ account: BankAccountItem }>('/creator/bank-accounts', {
      method: 'POST',
      body,
      reauthToken,
    }),
  deleteBankAccount: (id: string, reauthToken?: string | null) =>
    apiRequest<{ removed: boolean }>(`/creator/bank-accounts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      reauthToken,
    }),
  listPayouts: (query: { page?: number; limit?: number; status?: string }) =>
    apiRequestWithMeta<PayoutItem[]>('/creator/payouts', { query }),
  requestPayout: (body: { bankAccountId: string; amount: number; idempotencyKey: string }) =>
    apiRequest<{ payout: PayoutItem }>('/creator/payouts', { method: 'POST', body }),
  listSupport: (query: { page?: number; limit?: number }) =>
    apiRequestWithMeta<SupportTicketItem[]>('/creator/support', { query }),
  createSupport: (body: { subject: string; message: string }) =>
    apiRequest<{ ticket: SupportTicketItem }>('/creator/support', { method: 'POST', body }),
  listNotifications: (query: { page?: number; limit?: number }) =>
    apiRequest<{
      notifications: WorkspaceNotificationItem[];
      unread: number;
      unreadByCategory: Record<string, number>;
      meta: PaginationMeta;
    }>('/creator/notifications', { query }),
  markNotificationRead: (id: string) =>
    apiRequest<{ read: boolean }>(`/creator/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    }),
  markAllNotificationsRead: () =>
    apiRequest<{ success: boolean }>('/creator/notifications/read-all', { method: 'POST' }),
};
