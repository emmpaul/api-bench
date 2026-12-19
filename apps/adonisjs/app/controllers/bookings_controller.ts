import { refusalFor } from '#exceptions/outcome_refusal'
import { CoreProcedures } from '#services/core_procedures'
import { bookingValidator } from '#validators/booking'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

const toIsoDate = (date: Date) => date.toISOString().slice(0, 'AAAA-MM-JJ'.length)

@inject()
export default class BookingsController {
  constructor(private procedures: CoreProcedures) {}

  async store({ request, response, customerSession: { token } }: HttpContext) {
    const { date } = await request.validateUsing(bookingValidator, { data: request.body() })
    const booking = await this.procedures.bookVoucher(token, date ?? null)
    if (booking.outcome !== 'booked' && booking.outcome !== 'replay') {
      throw refusalFor(booking.outcome)
    }
    return response.status(booking.outcome === 'replay' ? 200 : 201).send({
      number: booking.booking_number,
      supplierCode: booking.supplier_code,
      date: booking.on_date && toIsoDate(booking.on_date),
    })
  }
}
