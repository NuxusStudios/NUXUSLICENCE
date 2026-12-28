import { randomBytes } from 'node:crypto';

function env(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

const isProduction = process.env.NODE_ENV === 'production';
/**
 * A public test server that only holds made-up data: production hosting, but with
 * the simulated identity check, payments and registries. Must be asked for, so a
 * real deployment can never fall back to an identity check that approves anyone.
 */
const isPilot = env('PILOT_MODE', 'false') === 'true';
/** Real services and required secrets. */
const isLive = isProduction && !isPilot;

/** An authorized automated-enforcement partner (processing centre / municipal vendor). */
export interface CameraPartner {
  /** Stable partner id, sent in the `x-polispass-partner` header. */
  id: string;
  /** Shared HMAC-SHA256 secret used to sign pushed events. Never logged. */
  secret: string;
  /** Municipalities this partner is authorized to submit tickets for ('*' = any). */
  municipalities: string[];
}

function parseCameraPartners(raw?: string): CameraPartner[] {
  if (!raw) return [];
  let arr: unknown;
  try {
    arr = JSON.parse(raw);
  } catch {
    throw new Error('CAMERA_PARTNERS must be valid JSON (an array of { id, secret, municipalities }).');
  }
  if (!Array.isArray(arr)) throw new Error('CAMERA_PARTNERS must be a JSON array.');
  return arr.map((p) => {
    const partner = p as Partial<CameraPartner>;
    if (!partner.id || !partner.secret) throw new Error('Each CAMERA_PARTNERS entry needs an id and a secret.');
    return {
      id: String(partner.id),
      secret: String(partner.secret),
      municipalities: (partner.municipalities ?? ['*']).map(String),
    };
  });
}

/** Names of secrets that were not set, so server.ts can say so at startup. */
export const missingSecrets: string[] = [];

/**
 * A secret from the environment. There is deliberately no default value in the
 * code: anything written here is public. When unset, a random value is made up
 * for this run, which keeps the server safe but signs everyone out on restart
 * and rejects every partner push. In production it must be set, unless PILOT_MODE is on.
 */
function secret(name: string): string {
  const value = process.env[name];
  if (value) {
    if (value.length < 24 && isProduction) throw new Error(`${name} is too short: use at least 24 random characters`);
    return value;
  }
  if (isLive) throw new Error(`${name} must be set in production (or set PILOT_MODE=true for a test server with made-up data)`);
  missingSecrets.push(name);
  return randomBytes(32).toString('base64url');
}

/** PEM keys often lose their line breaks in hosting dashboards; accept "\\n" too. */
const pem = (name: string) => process.env[name]?.replace(/\\n/g, '\n');

export const config = {
  pilot: isPilot,
  port: Number(env('PORT', '4000')),
  host: env('HOST', '0.0.0.0'),
  issuer: env('ISSUER', 'https://api.polispass.com'),
  sessionSecret: secret('SESSION_SECRET'),
  accessTokenTtl: env('ACCESS_TOKEN_TTL', '30m'),
  /** Shared key presented by upstream enforcement systems (camera processing centre). */
  integrationApiKey: secret('INTEGRATION_API_KEY'),
  /** PEM-encoded ES256 keys; when absent an ephemeral key pair is generated (dev only). */
  signingKeyPem: pem('SIGNING_PRIVATE_KEY_PEM'),
  signingPublicKeyPem: pem('SIGNING_PUBLIC_KEY_PEM'),
  presentationTtlSeconds: Number(env('PRESENTATION_TTL_SECONDS', '90')),
  /** Days a ticket holder has to respond before the notice goes overdue. */
  fineResponseDays: Number(env('FINE_RESPONSE_DAYS', '15')),
  /** Fill the server with made-up people and the public demo password. Off unless asked for: `npm run dev` turns it on. */
  seedDemoData: env('SEED_DEMO_DATA', 'false') === 'true',
  homeJurisdiction: env('HOME_JURISDICTION', 'ON'),
  /** Return one-time codes in API responses (no SMS gateway in dev). Anyone could reset any password, so never on a public server. */
  exposeDevCodes: !isProduction && env('EXPOSE_DEV_CODES', 'false') === 'true',

  /** One Apple key for two jobs: sending notifications, and cancelling Sign in with Apple when an account is deleted. */
  apple: {
    teamId: process.env.APPLE_TEAM_ID,
    keyId: process.env.APPLE_KEY_ID,
    privateKeyPem: pem('APPLE_PRIVATE_KEY_PEM'),
    clientId: env('APPLE_CLIENT_ID', 'com.polispass.app'),
    pushUrl: env('APPLE_PUSH_URL', 'https://api.push.apple.com'),
  },

  /** Websites allowed to call the API from a browser. The phone app is not affected. '*' allows any (local development). */
  corsOrigins: env('CORS_ORIGINS', 'https://polispass.com,https://www.polispass.com,https://app.polispass.com').split(',').map((o) => o.trim()),
  /**
   * How many proxies sit in front of the server. Decides which address in
   * X-Forwarded-For is the caller: too low and everyone shares one rate limit,
   * too high and callers can fake their address.
   */
  trustProxyHops: Number(env('TRUST_PROXY_HOPS', '0')),
  rateLimit: {
    /** Requests a minute from one address, overall and for sign-in, codes and password resets. */
    perMinute: Number(env('RATE_LIMIT_PER_MINUTE', '300')),
    authPerMinute: Number(env('RATE_LIMIT_AUTH_PER_MINUTE', '20')),
  },

  /** Automatic licence-status checking (MTO driver record). */
  licenceStatus: {
    /**
     * Which adapter answers status checks. 'demo' returns deterministic
     * statuses from seed data; 'mto_batch' calls the real MTO account-based
     * feed (needs the endpoint + key below and a data-sharing agreement).
     */
    provider: env('LICENCE_STATUS_PROVIDER', isLive ? 'mto_batch' : 'demo') as 'demo' | 'mto_batch',
    /** MTO batch/API feed base URL and account key (production). */
    mtoEndpoint: process.env.MTO_DLC_ENDPOINT,
    mtoApiKey: process.env.MTO_DLC_API_KEY,
    /**
     * Refresh happens on app open, but a status re-checked within this many
     * seconds is reused, so one screen-open doesn't fan out into many calls to
     * a metered feed. 0 = always re-check (fine for the demo provider).
     */
    minRecheckSeconds: Number(env('LICENCE_RECHECK_MIN_SECONDS', isProduction ? '300' : '0')),
    /** Scheduled full sweep: how far ahead the next automatic check is set. */
    recheckSeconds: Number(env('LICENCE_RECHECK_SECONDS', '86400')),
    /** Max licence numbers per MTO batch order (the live service caps at 100). */
    batchSize: Number(env('LICENCE_BATCH_SIZE', '100')),
  },

  /** POA court case status (justice services POA Online Services integration). */
  poa: {
    provider: env('POA_PROVIDER', isLive ? 'poa_online' : 'demo') as 'demo' | 'poa_online',
    endpoint: process.env.POA_ENDPOINT,
    apiKey: process.env.POA_API_KEY,
    /** Reuse-a-recent-check floor so one app open doesn't fan out to the court feed. */
    minRecheckSeconds: Number(env('POA_RECHECK_MIN_SECONDS', isProduction ? '300' : '0')),
    recheckSeconds: Number(env('POA_RECHECK_SECONDS', '86400')),
  },

  /** Parking tickets (municipal APS; vendor gtechna). */
  parking: {
    /** 'demo' resolves notice numbers locally; 'gtechna' calls the municipal integration. */
    provider: env('PARKING_PROVIDER', isLive ? 'gtechna' : 'demo') as 'demo' | 'gtechna',
    endpoint: process.env.PARKING_ENDPOINT,
    apiKey: process.env.PARKING_API_KEY,
  },

  /**
   * Automated-enforcement camera ingestion (red-light cameras; speed cameras
   * where lawful). The pipeline is production-ready; going live only needs the
   * data-sharing agreement, then CAMERA_INTEGRATION_MODE=live plus the signed
   * partner registry below. In 'demo' mode the coarse x-api-key alone is
   * accepted (dev/tests); in 'live' mode every push must carry a valid
   * per-partner HMAC signature and a fresh timestamp.
   */
  camera: {
    mode: env('CAMERA_INTEGRATION_MODE', isProduction ? 'live' : 'demo') as 'demo' | 'live',
    /** Authorized enforcement partners, from CAMERA_PARTNERS (JSON). Empty until an agreement lands. */
    partners: parseCameraPartners(process.env.CAMERA_PARTNERS),
    /** Max seconds a signed request's timestamp may deviate from server time (replay window). */
    maxClockSkewSeconds: Number(env('CAMERA_MAX_CLOCK_SKEW_SECONDS', '300')),
    /** How long unmatched/queued events are retained before they are purged (data minimization). */
    unmatchedRetentionDays: Number(env('CAMERA_UNMATCHED_RETENTION_DAYS', '90')),
  },

  /** Identity proofing (IAL2 document scan + liveness) used at registration. */
  identity: {
    /** 'demo' approves any idv_ session (except idv_decline/idv_fail); 'vendor' calls the IDV vendor's API. */
    provider: env('IDENTITY_PROVIDER', isLive ? 'vendor' : 'demo') as 'demo' | 'vendor',
    endpoint: process.env.IDENTITY_ENDPOINT,
    apiKey: process.env.IDENTITY_API_KEY,
  },

  /** Payment processing. 'demo' approves every token except tok_decline. */
  payments: {
    provider: env('PAYMENTS_PROVIDER', isLive ? 'stripe' : 'demo') as 'demo' | 'stripe',
    stripeSecretKey: process.env.STRIPE_SECRET_KEY,
  },

  /** Durable persistence. When DATA_DIR is set the store snapshots to disk and restores on boot. */
  dataDir: process.env.DATA_DIR,

  /**
   * Postgres (Supabase) connection string. When set, everything is loaded from
   * and saved to the database, and residents sign in with an email code only.
   * Use the session pooler URL (IPv4) for a long-running server.
   */
  databaseUrl: process.env.DATABASE_URL,

  /**
   * Supabase Auth. When SUPABASE_JWKS_URL is set the API also accepts access
   * tokens issued by Supabase (residents who sign in with an email code),
   * verified against the project's published JWKS. The API's own password
   * tokens keep working alongside.
   */
  supabase: {
    enabled: !!process.env.SUPABASE_JWKS_URL,
    url: process.env.SUPABASE_URL,
    jwksUrl: process.env.SUPABASE_JWKS_URL,
  },
};
