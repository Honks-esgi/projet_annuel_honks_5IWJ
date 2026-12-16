interface UmamiConfig {
  umamiUrl?: string;
  websiteId?: string;
}

function sanitizeAnalyticsPath(url: string): string {
  const normalized = url.startsWith('/') ? url : `/${url}`;
  return normalized.replace(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
    ':id',
  );
}

async function sendUmamiPayload(
  url: string,
  extra: { name?: string; data?: Record<string, string | number | boolean> } = {},
  config: UmamiConfig = {
    umamiUrl: process.env.EXPO_PUBLIC_UMAMI_URL,
    websiteId: process.env.EXPO_PUBLIC_UMAMI_WEBSITE_ID,
  },
): Promise<boolean> {
  const base = config.umamiUrl?.trim();
  const website = config.websiteId?.trim();
  if (!base || !website) return false;

  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/api/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'event',
        payload: {
          website,
          hostname: 'mobile.honks.fr',
          url: sanitizeAnalyticsPath(url),
          ...extra,
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function trackMobilePageView(
  url: string,
  config?: UmamiConfig,
): Promise<boolean> {
  return sendUmamiPayload(url, {}, config);
}

export function trackMobileEvent(
  name: string,
  url: string,
  data?: Record<string, string | number | boolean>,
  config?: UmamiConfig,
): Promise<boolean> {
  return sendUmamiPayload(url, { name, data }, config);
}
