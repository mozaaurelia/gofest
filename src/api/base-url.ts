const TUNNEL_HOST_PATTERN =
  /\.(exp\.direct|ngrok(?:-free)?\.app|ngrok\.io|trycloudflare\.com|loca\.lt)$/i;

export function extractDevHostFromUri(uri: string | null | undefined): string | null {
  if (!uri) return null;
  const trimmed = uri.trim();
  if (!trimmed) return null;

  let hostCandidate: string | null = null;
  const schemeMatch = trimmed.match(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/([^/?#]+)/);
  if (schemeMatch?.[1]) {
    hostCandidate = schemeMatch[1];
  } else {
    const bareMatch = trimmed.match(/^([^/?#]+)/);
    hostCandidate = bareMatch?.[1] ?? null;
  }

  if (!hostCandidate) return null;

  const withoutAuth = hostCandidate.includes('@')
    ? hostCandidate.slice(hostCandidate.lastIndexOf('@') + 1)
    : hostCandidate;

  const hostname = withoutAuth.startsWith('[')
    ? withoutAuth.slice(0, withoutAuth.indexOf(']') + 1)
    : (withoutAuth.split(':')[0] ?? '');

  if (!hostname || TUNNEL_HOST_PATTERN.test(hostname)) {
    return null;
  }

  return hostname;
}

export function resolveApiBaseUrlFromEnv(input: {
  platformOs: string;
  configuredApiUrl?: string | null;
  webLocation?: { hostname?: string; port?: string; origin?: string } | null;
  metroHostCandidates?: (string | null | undefined)[];
}): string {
  const configured = input.configuredApiUrl?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  if (input.platformOs === 'web' && input.webLocation?.origin) {
    const { hostname, port, origin } = input.webLocation;
    if (port === '8081' && hostname) {
      return `http://${hostname}:4000/api/v1`;
    }
    return `${origin.replace(/\/+$/, '')}/api/v1`;
  }

  for (const candidate of input.metroHostCandidates ?? []) {
    const host = extractDevHostFromUri(candidate);
    if (!host) continue;
    if (host === 'localhost' || host === '127.0.0.1') {
      const normalized = input.platformOs === 'android' ? '10.0.2.2' : 'localhost';
      return `http://${normalized}:4000/api/v1`;
    }
    return `http://${host}:4000/api/v1`;
  }

  const fallbackHost = input.platformOs === 'android' ? '10.0.2.2' : 'localhost';
  return `http://${fallbackHost}:4000/api/v1`;
}
