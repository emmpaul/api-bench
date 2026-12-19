import { StandardSchemaValidationPipe } from '@nestjs/common';
import { z } from 'zod';
import { ApiException } from './api-exception.js';

const FIRST_SQL_DATE = '0001-01-01';
const DIGITS_ONLY = /^\d+$/;

export const validationPipe = new StandardSchemaValidationPipe({
  validateCustomDecorators: true,
  exceptionFactory: (issues) => {
    const fields = issues.flatMap(({ path }) =>
      path?.length ? [z.core.toDotPath(path)] : [],
    );
    return new ApiException(
      'invalid_request',
      fields.length
        ? `Entrée invalide : ${[...new Set(fields)].join(', ')}.`
        : undefined,
    );
  },
});

export const id = z.int32().positive();

export const integerInUrl = z.string().regex(DIGITS_ONLY).transform(Number);

export const idInUrl = integerInUrl.pipe(id);

export const optionalDate = z.iso
  .date()
  .refine((date) => date >= FIRST_SQL_DATE)
  .nullish()
  .transform((date) => date ?? null);
