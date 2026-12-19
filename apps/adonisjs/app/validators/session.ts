import { calendarDate, text } from '#validators/rules'
import vine from '@vinejs/vine'

export const sessionValidator = vine.create({
  clientKey: text(64),
  body: vine.object({ code: text(40), date: calendarDate() }),
})
