import { z } from 'zod';
import { id, idInUrl, integerInUrl } from '../http/validation.js';

const price = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/);

export const langQuerySchema = z.object({
  lang: z.enum(['fr', 'en']).default('fr'),
});

export const productQuerySchema = langQuerySchema.extend({
  category: idInUrl.optional(),
  region: idInUrl.optional(),
  minPrice: price.optional(),
  maxPrice: price.optional(),
  q: z.string().min(1).max(50).optional(),
  sort: z.enum(['name', 'price', '-price']).default('name'),
  page: integerInUrl.pipe(id).default(1),
  pageSize: integerInUrl.pipe(z.int().min(1).max(100)).default(24),
});

export type LangQuery = z.infer<typeof langQuerySchema>;
export type ProductQuery = z.infer<typeof productQuerySchema>;
