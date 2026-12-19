import { CheckoutFlow } from '#services/checkout_flow'
import { CoreProcedures } from '#services/core_procedures'
import { HoldCheckout } from '#services/hold_checkout'
import { LockCheckout } from '#services/lock_checkout'
import env from '#start/env'
import type { ApplicationService } from '@adonisjs/core/types'
import { Database } from '@adonisjs/lucid/database'

const CHECKOUT_FLOWS = { hold: HoldCheckout, lock: LockCheckout }

export default class AppProvider {
  constructor(protected app: ApplicationService) {}

  register() {
    this.app.container.singleton(
      CoreProcedures,
      async (resolver) => new CoreProcedures(await resolver.make(Database))
    )
    this.app.container.singleton(CheckoutFlow, (resolver) =>
      resolver.make(CHECKOUT_FLOWS[env.get('CHECKOUT_MODE')])
    )
  }
}
