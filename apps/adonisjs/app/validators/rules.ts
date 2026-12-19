import vine from '@vinejs/vine'
import type { DateTime } from 'luxon'

const LARGEST_SQL_INT = 2_147_483_647
const DIGITS_ONLY = /^\d+$/

const digitsToNumber = (value: unknown) =>
  typeof value === 'string' && DIGITS_ONLY.test(value) ? Number(value) : value

export const integer = (min: number, max: number) =>
  vine.number({ strict: true }).withoutDecimals().range([min, max])

export const id = () => integer(1, LARGEST_SQL_INT)

export const idInUrl = () => id().parse(digitsToNumber)

export const integerInUrl = (min: number, max: number, fallback: number) =>
  integer(min, max).parse((value) => (value === undefined ? fallback : digitsToNumber(value)))

export const pageInUrl = () => integerInUrl(1, LARGEST_SQL_INT, 1)

export const choiceInUrl = <const Choices extends readonly string[]>(
  choices: Choices,
  fallback: Choices[number]
) => vine.enum(choices).parse((value) => value ?? fallback)

export const text = (maxLength: number) => vine.string().minLength(1).maxLength(maxLength)

export const calendarDate = () =>
  vine
    .date({ formats: ['YYYY-MM-DD'] })
    .transform((date: DateTime) => date.toISODate())
    .optional()
