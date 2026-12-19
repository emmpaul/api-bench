import { text } from '#validators/rules'
import vine from '@vinejs/vine'

export const checkoutValidator = vine.create({
  attemptKey: vine.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  paymentToken: text(64),
})
