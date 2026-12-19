import { ApiException } from '#exceptions/api_exception'
import { CoreProcedures } from '#services/core_procedures'
import { exactDecimal } from '#services/money'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import Big from 'big.js'

export interface CustomerSession {
  token: string
  catalogId: number
  balance: Big
}

declare module '@adonisjs/core/http' {
  interface HttpContext {
    customerSession: CustomerSession
  }
}

const BEARER_TOKEN = /^Bearer +(\S+)$/i

@inject()
export default class CustomerSessionMiddleware {
  constructor(private procedures: CoreProcedures) {}

  async handle(ctx: HttpContext, next: NextFn) {
    const token = BEARER_TOKEN.exec(ctx.request.header('authorization') ?? '')?.[1]
    if (!token) {
      throw new ApiException('invalid_session')
    }
    const session = await this.procedures.getBalance(token)
    if (session.outcome !== 'ok') {
      throw new ApiException('invalid_session')
    }
    ctx.customerSession = {
      token,
      catalogId: session.catalog_id,
      balance: session.balance === null ? new Big(0) : exactDecimal(session.balance),
    }
    return next()
  }
}
