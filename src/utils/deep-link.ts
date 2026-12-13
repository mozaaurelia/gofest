export interface ParsedDeepLink {
  pathname: string;
  params?: Record<string, string>;
  orderToken?: { code: string; token: string };
}

export function parseDeepLinkDestination(rawUrl: string): ParsedDeepLink | null {
  try {
    const url = new URL(rawUrl);
    const segments = url.pathname.split('/').filter(Boolean);
    const host = url.hostname.toLowerCase();
    const parts = url.protocol === 'gofest:' && host ? [host, ...segments] : segments;
    if (parts.length === 0) return null;

    if (parts[0] === 'events' && parts[1] === 'city' && parts[2]) {
      return { pathname: '/cities/[slug]', params: { slug: parts[2] } };
    }
    if (parts[0] === 'events' && parts[1]) {
      return { pathname: '/events/[slug]', params: { slug: parts[1] } };
    }
    if (parts[0] === 'organizers' && parts[1]) {
      return { pathname: '/organizers/[slug]', params: { slug: parts[1] } };
    }
    if ((parts[0] === 'order' || parts[0] === 'orders') && parts[1]) {
      const token = url.searchParams.get('token')?.trim();
      return {
        pathname: '/orders/[orderCode]',
        params: { orderCode: parts[1] },
        orderToken: token ? { code: parts[1], token } : undefined,
      };
    }
    if ((parts[0] === 'ticket' || parts[0] === 'tickets') && parts[1]) {
      const token = url.searchParams.get('token')?.trim();
      return {
        pathname: '/tickets/[ticketCode]',
        params: token ? { ticketCode: parts[1], token } : { ticketCode: parts[1] },
      };
    }
    if (parts[0] === 'reset-password') {
      const token = url.searchParams.get('token')?.trim();
      return {
        pathname: '/auth/reset-password',
        params: token ? { token } : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}
