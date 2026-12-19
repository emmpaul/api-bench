import { id, integer } from '#validators/rules'
import vine from '@vinejs/vine'
import type { Infer } from '@vinejs/vine/types'

export const cartValidator = vine.create({
  lines: vine
    .array(vine.object({ productId: id(), quantity: integer(1, 99) }))
    .maxLength(50)
    .distinct('productId'),
})

export type RequestedLine = Infer<typeof cartValidator>['lines'][number]
