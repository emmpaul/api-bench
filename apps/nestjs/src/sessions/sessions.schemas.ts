import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { NodeRequest } from '@nestjs/platform-node';
import { z } from 'zod';
import { optionalDate } from '../http/validation.js';

export const clientKeySchema = z.string().min(1).max(64);

export const sessionRequestSchema = z.object({
  code: z.string().min(1).max(40),
  date: optionalDate,
});

export type SessionRequestBody = z.infer<typeof sessionRequestSchema>;

export const ClientKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<NodeRequest>().headers['x-client-key'],
);
