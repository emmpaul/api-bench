import { z } from 'zod';
import { id } from '../http/validation.js';

export const cartRequestSchema = z.object({
  lines: z
    .array(z.object({ productId: id, quantity: z.int().min(1).max(99) }))
    .max(50)
    .refine(
      (lines) =>
        new Set(lines.map(({ productId }) => productId)).size === lines.length,
    ),
});

export type CartRequest = z.infer<typeof cartRequestSchema>;
export type CartRequestLine = CartRequest['lines'][number];
