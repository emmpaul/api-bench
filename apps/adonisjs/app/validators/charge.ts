import vine from '@vinejs/vine'

export const chargeValidator = vine.create({
  chargeId: vine.string().optional(),
  amount: vine.string().regex(/^\d+\.\d{2}$/),
  status: vine.enum(['approved', 'declined'] as const),
})
