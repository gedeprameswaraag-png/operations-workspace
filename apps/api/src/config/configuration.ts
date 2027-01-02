export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  webUrl: process.env.WEB_URL ?? 'http://localhost:3000',

  database: {
    url: process.env.DATABASE_URL ?? '',
  },

  supabase: {
    url: process.env.SUPABASE_URL ?? '',
    anonKey: process.env.SUPABASE_ANON_KEY ?? '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    jwksUrl: process.env.SUPABASE_JWKS_URL ?? '',
    jwtIssuer: process.env.SUPABASE_JWT_ISSUER ?? '',
    jwtAudience: process.env.SUPABASE_JWT_AUDIENCE ?? 'authenticated',
  },

  openai: {
    apiKey: process.env.OPENAI_API_KEY ?? '',
  },

  redis: {
    url: process.env.REDIS_URL ?? '',
  },
});
