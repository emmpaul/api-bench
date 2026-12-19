import { calendarDate } from '#validators/rules'
import vine from '@vinejs/vine'

export const bookingValidator = vine.create({ date: calendarDate() })
