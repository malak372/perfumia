/**
 * Parses a common environment boolean representation.
 *
 * @author Malak
 */
function booleanValue(
  value: unknown,
  fallback: boolean,
  name: string,
): boolean {
  if (
    value === undefined ||
    value === null ||
    value === ''
  ) {
    return fallback;
  }

  const normalized =
    String(value)
      .trim()
      .toLowerCase();

  if (
    normalized === 'true' ||
    normalized === '1' ||
    normalized === 'yes'
  ) {
    return true;
  }

  if (
    normalized === 'false' ||
    normalized === '0' ||
    normalized === 'no'
  ) {
    return false;
  }

  throw new Error(
    `${name} must be true or false`,
  );
}

/**
 * Parses a configuration value as a positive integer or returns the supplied fallback.
 *
 * @author Malak
 */
function positiveInteger(
  value: unknown,
  fallback: number,
  name: string,
): number {
  if (
    value === undefined ||
    value === null ||
    value === ''
  ) {
    return fallback;
  }

  const parsed = Number(value);

  if (
    !Number.isFinite(parsed) ||
    parsed <= 0 ||
    !Number.isInteger(parsed)
  ) {
    throw new Error(
      `${name} must be a positive integer`,
    );
  }

  return parsed;
}

/**
 * Validates required PERFUMIA environment variables and normalizes optional runtime configuration before the application starts.
 *
 * @author Malak
 */
export function validateEnv(
  config: Record<string, unknown>,
) {
  const required = [
    'DATABASE_URL',
    'SUPABASE_URL',
    'SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_SECRET_KEY',
  ];

  for (const key of required) {
    if (!config[key]) {
      throw new Error(
        `Missing environment variable: ${key}`,
      );
    }
  }

  const port = Number(config['PORT'] ?? 3000);

  if (Number.isNaN(port)) {
    throw new Error(
      'PORT must be a valid number',
    );
  }

  const hardwareApiKey =
    config['HARDWARE_API_KEY'];

  if (
    hardwareApiKey &&
    String(hardwareApiKey).length < 32
  ) {
    throw new Error(
      'HARDWARE_API_KEY must be at least 32 characters',
    );
  }

  const firebasePushEnabled =
    booleanValue(
      config['FIREBASE_PUSH_ENABLED'],
      false,
      'FIREBASE_PUSH_ENABLED',
    );

  const transactionalEmailEnabled =
    booleanValue(
      config['TRANSACTIONAL_EMAIL_ENABLED'],
      false,
      'TRANSACTIONAL_EMAIL_ENABLED',
    );

  const smtpSecure =
    booleanValue(
      config['SMTP_SECURE'],
      true,
      'SMTP_SECURE',
    );

  const smtpPort =
    positiveInteger(
      config['SMTP_PORT'],
      465,
      'SMTP_PORT',
    );

  const emailProvider = String(config['EMAIL_PROVIDER'] ?? 'smtp')
    .trim()
    .toLowerCase();
  if (emailProvider !== 'smtp' && emailProvider !== 'gmail_api') {
    throw new Error('EMAIL_PROVIDER must be smtp or gmail_api');
  }

  if (transactionalEmailEnabled) {
    const emailRequired = emailProvider === 'gmail_api'
      ? ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN', 'GMAIL_SENDER_EMAIL', 'EMAIL_FROM_ADDRESS']
      : ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'EMAIL_FROM_ADDRESS'];

    for (const key of emailRequired) {
      if (!config[key]) {
        throw new Error(
          `${key} is required when TRANSACTIONAL_EMAIL_ENABLED=true and EMAIL_PROVIDER=${emailProvider}`,
        );
      }
    }
    if (emailProvider === 'gmail_api' && String(config['GMAIL_SENDER_EMAIL']).trim().toLowerCase() !== String(config['EMAIL_FROM_ADDRESS']).trim().toLowerCase()) {
      throw new Error('GMAIL_SENDER_EMAIL must match EMAIL_FROM_ADDRESS');
    }
  }

  if (firebasePushEnabled) {
    if (!config['FIREBASE_PROJECT_ID']) {
      throw new Error(
        'FIREBASE_PROJECT_ID is required when FIREBASE_PUSH_ENABLED=true',
      );
    }

    if (!config['GOOGLE_APPLICATION_CREDENTIALS']) {
      throw new Error(
        'GOOGLE_APPLICATION_CREDENTIALS is required when FIREBASE_PUSH_ENABLED=true',
      );
    }
  }

  return {
    ...config,

    PORT: port,

    FIREBASE_PUSH_ENABLED:
      firebasePushEnabled,

    FIREBASE_PROJECT_ID:
      config['FIREBASE_PROJECT_ID'] ?? '',

    GOOGLE_APPLICATION_CREDENTIALS:
      config['GOOGLE_APPLICATION_CREDENTIALS'] ?? '',

    TRANSACTIONAL_EMAIL_ENABLED:
      transactionalEmailEnabled,

    EMAIL_PROVIDER: emailProvider,

    GMAIL_CLIENT_ID: config['GMAIL_CLIENT_ID'] ?? '',
    GMAIL_CLIENT_SECRET: config['GMAIL_CLIENT_SECRET'] ?? '',
    GMAIL_REFRESH_TOKEN: config['GMAIL_REFRESH_TOKEN'] ?? '',
    GMAIL_SENDER_EMAIL: config['GMAIL_SENDER_EMAIL'] ?? '',

    SMTP_HOST:
      config['SMTP_HOST'] ?? '',

    SMTP_PORT:
      smtpPort,

    SMTP_SECURE:
      smtpSecure,

    SMTP_USER:
      config['SMTP_USER'] ?? '',

    SMTP_PASSWORD:
      config['SMTP_PASSWORD'] ?? '',

    EMAIL_FROM_NAME:
      config['EMAIL_FROM_NAME'] ??
      'PERFUMIA',

    EMAIL_FROM_ADDRESS:
      config['EMAIL_FROM_ADDRESS'] ?? '',

    CORS_ORIGINS:
      config['CORS_ORIGINS'] ??
      'http://localhost:5173',

    // Parallel AI model race (max six concurrent requests per operation).
    AI_RACE_MAX_MODELS: positiveInteger(
      config['AI_RACE_MAX_MODELS'],
      4,
      'AI_RACE_MAX_MODELS',
    ),

    AI_RECOMMENDATION_RACE_TIMEOUT_MS: positiveInteger(
      config['AI_RECOMMENDATION_RACE_TIMEOUT_MS'],
      16_000,
      'AI_RECOMMENDATION_RACE_TIMEOUT_MS',
    ),

    AI_TEXT_RACE_TIMEOUT_MS: positiveInteger(
      config['AI_TEXT_RACE_TIMEOUT_MS'],
      14_000,
      'AI_TEXT_RACE_TIMEOUT_MS',
    ),

    AI_TEXT_REQUEST_TIMEOUT_MS: positiveInteger(
      config['AI_TEXT_REQUEST_TIMEOUT_MS'],
      12_000,
      'AI_TEXT_REQUEST_TIMEOUT_MS',
    ),

    AI_REQUEST_TIMEOUT_MS: positiveInteger(
      config['AI_REQUEST_TIMEOUT_MS'],
      12_000,
      'AI_REQUEST_TIMEOUT_MS',
    ),

    AI_MAX_CANDIDATES: positiveInteger(
      config['AI_MAX_CANDIDATES'],
      50,
      'AI_MAX_CANDIDATES',
    ),

    OPENROUTER_API_KEY:
      config['OPENROUTER_API_KEY'] ?? '',

    OPENROUTER_SITE_URL:
      config['OPENROUTER_SITE_URL'] ?? '',

    OPENROUTER_APP_NAME:
      config['OPENROUTER_APP_NAME'] ??
      'PERFUMIA',

    GOOGLE_AI_API_KEY:
      config['GOOGLE_AI_API_KEY'] ?? '',

    GEMINI_API_KEY:
      config['GEMINI_API_KEY'] ?? '',

    GIFT_PUBLIC_BASE_URL:
      config['GIFT_PUBLIC_BASE_URL'] ??
      'http://localhost:5173/q',

    GIFT_VOICE_BUCKET:
      config['GIFT_VOICE_BUCKET'] ??
      'gift-voice-messages',

    SUPPORT_ATTACHMENTS_BUCKET:
      config['SUPPORT_ATTACHMENTS_BUCKET'] ??
      'support-attachments',

    HARDWARE_MAX_RETRIES: positiveInteger(
      config['HARDWARE_MAX_RETRIES'],
      3,
      'HARDWARE_MAX_RETRIES',
    ),
  };
}
