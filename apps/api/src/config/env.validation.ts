import Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  PORT: Joi.number().port().default(4000),

  WEB_URL: Joi.string().uri().default('http://localhost:3000'),

  DATABASE_URL: Joi.string().allow('').default(''),

  SUPABASE_URL: Joi.string().allow('').default(''),
  SUPABASE_ANON_KEY: Joi.string().allow('').default(''),
  SUPABASE_SERVICE_ROLE_KEY: Joi.string().allow('').default(''),
  SUPABASE_JWKS_URL: Joi.string().allow('').default(''),
  SUPABASE_JWT_ISSUER: Joi.string().allow('').default(''),
  SUPABASE_JWT_AUDIENCE: Joi.string().allow('').default('authenticated'),

  OPENAI_API_KEY: Joi.string().allow('').default(''),

  REDIS_URL: Joi.string().allow('').default(''),
});

