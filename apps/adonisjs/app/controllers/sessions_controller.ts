import { ApiException } from '#exceptions/api_exception'
import { CoreProcedures } from '#services/core_procedures'
import { exactDecimal, formatMoney } from '#services/money'
import { sessionValidator } from '#validators/session'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

const ATTEMPT_WINDOW_SECONDS = 60

@inject()
export default class SessionsController {
  constructor(private procedures: CoreProcedures) {}

  async store({ request, response }: HttpContext) {
    const { clientKey, body } = await request.validateUsing(sessionValidator, {
      data: { clientKey: request.header('x-client-key'), body: request.body() },
    })
    const session = await this.procedures.enterCode(body.code, clientKey, body.date ?? null)
    if (session.outcome === 'limited') {
      response.header('Retry-After', ATTEMPT_WINDOW_SECONDS)
      throw new ApiException('too_many_attempts')
    }
    if (session.outcome !== 'ok') {
      throw new ApiException('code_refused')
    }
    return response.created({
      token: session.token,
      kind: session.kind,
      balance: session.balance === null ? null : formatMoney(exactDecimal(session.balance)),
      expiresAt: session.expires_at.toISOString(),
    })
  }
}
