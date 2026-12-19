import { choiceInUrl, idInUrl, integerInUrl, pageInUrl, text } from '#validators/rules'
import vine from '@vinejs/vine'
import type { Infer } from '@vinejs/vine/types'

const lang = () => choiceInUrl(['fr', 'en'], 'fr')
const price = () => vine.string().regex(/^\d{1,10}(\.\d{1,2})?$/)

export const langValidator = vine.create({ lang: lang() })

export const productValidator = vine.create({ id: idInUrl(), lang: lang() })

export const productFiltersValidator = vine.create({
  lang: lang(),
  category: idInUrl().optional(),
  region: idInUrl().optional(),
  minPrice: price().optional(),
  maxPrice: price().optional(),
  q: text(50).optional(),
  sort: choiceInUrl(['name', 'price', '-price'], 'name'),
  page: pageInUrl(),
  pageSize: integerInUrl(1, 100, 24),
})

export type ProductFilters = Infer<typeof productFiltersValidator>
