import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'] as const),
  APP_KEY: Env.schema.secret(),

  CORE_DB_HOST: Env.schema.string({ format: 'host' }),
  CORE_DB_PORT: Env.schema.number(),
  CORE_DB_USER: Env.schema.string(),
  CORE_DB_PASSWORD: Env.schema.string(),
  CORE_DB_DATABASE: Env.schema.string(),
  CORE_DB_POOL: Env.schema.number(),

  PAYMENT_URL: Env.schema.string({ format: 'url', tld: false }),
  CHECKOUT_MODE: Env.schema.enum(['hold', 'lock'] as const),
  ORDER_RECOVERY: Env.schema.enum.optional(['on', 'off'] as const),
  CATALOG_CACHE_SECONDS: Env.schema.number(),
})
