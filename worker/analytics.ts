const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REPORTS_URL = 'https://analyticsdata.googleapis.com/v1beta';
const SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';
const REPORT_DAYS = 30;
const SECTION_IDS = new Set([
  'home', 'stack', 'work', 'skills', 'engineering', 'analytics', 'design', 'experience', 'contact',
]);

const PAGE_VIEW = 'page_view';
const SECTION_ACCESS = 'portfolio_section_access';
const CLICK_SUMMARY = 'portfolio_click_summary';
const RESUME_DOWNLOAD = 'portfolio_resume_download';
const EMAIL_COMPOSE = 'portfolio_email_compose';

export interface AnalyticsEnv {
  GA4_PROPERTY_ID?: string;
  GA4_REPORT_HOSTNAMES?: string;
  GA4_SERVICE_ACCOUNT_JSON?: string;
}

interface ServiceAccount {
  client_email: string;
  private_key: string;
}

interface Report {
  rows?: {
    dimensionValues?: { value: string }[];
    metricValues: { value: string }[];
  }[];
}

export interface AnalyticsSummary {
  pageViews: number;
  totalClicks: number;
  resumeDownloadClicks: number;
  emailComposeClicks: number;
  sectionAccessCount: number;
  sectionAccesses: Record<string, number>;
  days: number;
  updatedAt: string;
}

const encoder = new TextEncoder();

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function readJson<T>(response: Response, source: string): Promise<T> {
  if (!response.ok) throw new Error(`${source} returned HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

async function getAccessToken(account: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(encoder.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claims = base64url(encoder.encode(JSON.stringify({
    iss: account.client_email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  })));
  const message = `${header}.${claims}`;
  const pem = account.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '');
  const key = await crypto.subtle.importKey(
    'pkcs8',
    Uint8Array.from(atob(pem), (char) => char.charCodeAt(0)),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(message));
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${message}.${base64url(new Uint8Array(signature))}`,
    }),
    // Workers rejects `redirect: 'error'`; manual surfaces a 3xx as a failed response.
    redirect: 'manual',
    signal: AbortSignal.timeout(8000),
  });
  const { access_token } = await readJson<{ access_token?: string }>(response, 'Google OAuth');
  if (!access_token) throw new Error('Google OAuth did not return an access token');
  return access_token;
}

function reportRequest(hostnames: string[], events: string[], metric: string, dimension?: string) {
  return {
    dateRanges: [{ startDate: `${REPORT_DAYS - 1}daysAgo`, endDate: 'today' }],
    metrics: [{ name: metric }],
    ...(dimension ? { dimensions: [{ name: dimension }] } : {}),
    dimensionFilter: {
      andGroup: {
        expressions: [
          { filter: { fieldName: 'hostName', inListFilter: { values: hostnames } } },
          { filter: { fieldName: 'eventName', inListFilter: { values: events, caseSensitive: true } } },
        ],
      },
    },
  };
}

function count(row?: NonNullable<Report['rows']>[number]): number {
  if (!row) return 0; // GA4 omits rows for events that have no data.
  const value = row.metricValues[0]?.value;
  const number = Number(value);
  if (!value || !Number.isSafeInteger(number) || number < 0) {
    throw new Error('GA4 returned an invalid count');
  }
  return number;
}

export async function loadAnalytics(env: AnalyticsEnv): Promise<AnalyticsSummary> {
  const property = env.GA4_PROPERTY_ID?.trim();
  const hostnames = env.GA4_REPORT_HOSTNAMES?.split(',').map((host) => host.trim()).filter(Boolean);
  if (!property || !/^\d+$/.test(property) || !hostnames?.length || !env.GA4_SERVICE_ACCOUNT_JSON) {
    throw new Error('GA4 reporting is not configured');
  }
  // Do not expose credential parse errors, which may contain part of the secret.
  let account: ServiceAccount;
  try {
    account = JSON.parse(env.GA4_SERVICE_ACCOUNT_JSON);
    if (typeof account?.client_email !== 'string' || typeof account.private_key !== 'string') {
      throw new Error();
    }
  } catch {
    throw new Error('Invalid GA4 service account credentials');
  }

  const token = await getAccessToken(account);
  const response = await fetch(`${REPORTS_URL}/properties/${property}:batchRunReports`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ requests: [
      reportRequest(
        hostnames,
        [PAGE_VIEW, SECTION_ACCESS, RESUME_DOWNLOAD, EMAIL_COMPOSE],
        'eventCount',
        'eventName',
      ),
      reportRequest(hostnames, [CLICK_SUMMARY], 'customEvent:click_count'),
      reportRequest(hostnames, [SECTION_ACCESS], 'eventCount', 'customEvent:section_id'),
    ] }),
    redirect: 'manual',
    signal: AbortSignal.timeout(8000),
  });
  const { reports } = await readJson<{ reports: Report[] }>(response, 'Google Analytics Data API');
  if (!Array.isArray(reports) || reports.length !== 3) {
    throw new Error('GA4 did not return all three reports');
  }
  const [events, clicks, sections] = reports;
  const totals = new Map(events.rows?.map((row) => [row.dimensionValues?.[0]?.value, count(row)]));
  const sectionAccesses: Record<string, number> = {};
  for (const row of sections.rows ?? []) {
    const section = row.dimensionValues?.[0]?.value;
    if (section && SECTION_IDS.has(section)) sectionAccesses[section] = count(row);
  }

  return {
    pageViews: totals.get(PAGE_VIEW) ?? 0,
    totalClicks: count(clicks.rows?.[0]),
    resumeDownloadClicks: totals.get(RESUME_DOWNLOAD) ?? 0,
    emailComposeClicks: totals.get(EMAIL_COMPOSE) ?? 0,
    sectionAccessCount: totals.get(SECTION_ACCESS) ?? 0,
    sectionAccesses,
    days: REPORT_DAYS,
    updatedAt: new Date().toISOString(),
  };
}
