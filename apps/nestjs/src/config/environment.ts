import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);

export const environmentSchema = z.object({
  PORT: port.default(5003),
  CORE_DB_HOST: z.string().min(1),
  CORE_DB_PORT: port.default(1433),
  CORE_DB_USER: z.string().min(1),
  CORE_DB_PASSWORD: z.string().min(1),
  CORE_DB_DATABASE: z.string().min(1),
  CORE_DB_POOL: z.coerce.number().int().min(1).default(20),
  PAYMENT_URL: z.url(),
  CHECKOUT_MODE: z.enum(['hold', 'lock']).default('hold'),
  CATALOG_CACHE_SECONDS: z.coerce.number().int().min(0).default(0),
  ORDER_RECOVERY: z.enum(['on', 'off']).default('on'),
});

export type Environment = z.infer<typeof environmentSchema>;
