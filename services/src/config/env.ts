import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().positive().default(3001),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    PUBLIC_BASE_URL: z.string().url().default('http://localhost:3001'),
    SERVICE_KEY: z.string().min(16),
    LARAVEL_BASE_URL: z.string().url(),
    LARAVEL_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
    UPLOAD_DIR: z.string().default('./storage/uploads'),
    MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
    WHATSAPP_PROVIDER: z.enum(['mock', 'meta']).default('mock'),
    WHATSAPP_VERIFY_TOKEN: z.string().optional().default(''),
    WHATSAPP_ACCESS_TOKEN: z.string().optional().default(''),
    WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(''),
    WHATSAPP_APP_SECRET: z.string().optional().default(''),
    WHATSAPP_API_VERSION: z.string().default('v21.0'),
    SESSION_TTL_MS: z.coerce.number().int().positive().default(10 * 60 * 1000),
    FCM_PROVIDER: z.enum(['mock', 'firebase']).default('mock'),
    FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional().default(''),
  })
  .superRefine((value, ctx) => {
    if (value.WHATSAPP_PROVIDER === 'meta') {
      for (const key of [
        'WHATSAPP_VERIFY_TOKEN',
        'WHATSAPP_ACCESS_TOKEN',
        'WHATSAPP_PHONE_NUMBER_ID',
        'WHATSAPP_APP_SECRET',
      ] as const) {
        if (!value[key]) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: `${key} is required when WHATSAPP_PROVIDER=meta`,
          });
        }
      }
    }

    if (value.FCM_PROVIDER === 'firebase' && !value.FIREBASE_SERVICE_ACCOUNT_JSON) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['FIREBASE_SERVICE_ACCOUNT_JSON'],
        message: 'FIREBASE_SERVICE_ACCOUNT_JSON is required when FCM_PROVIDER=firebase',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

const testDefaults: Partial<Record<keyof Env, string>> = {
  SERVICE_KEY: 'test-service-key-16',
  LARAVEL_BASE_URL: 'http://127.0.0.1:8000',
  PUBLIC_BASE_URL: 'http://127.0.0.1:3001',
};

export function loadEnv(overrides: Record<string, string | undefined> = {}): Env {
  const source: Record<string, string | undefined> = {
    ...process.env,
    ...(process.env['NODE_ENV'] === 'test' ? testDefaults : {}),
    ...overrides,
  };

  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    throw new Error(`Invalid environment: ${details}`);
  }

  return parsed.data;
}
