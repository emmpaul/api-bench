import { OrderRecovery } from '#services/order_recovery'
import env from '#start/env'
import logger from '@adonisjs/core/services/logger'
import type { ApplicationService } from '@adonisjs/core/types'
import { setTimeout as sleep } from 'node:timers/promises'

const INTERVAL_MILLISECONDS = 5_000

export default class OrderRecoveryProvider {
  #stopping = new AbortController()
  #rounds: Promise<void> | undefined

  constructor(protected app: ApplicationService) {}

  async ready() {
    if (env.get('CHECKOUT_MODE') === 'hold' && env.get('ORDER_RECOVERY') !== 'off') {
      this.#rounds = this.#run(await this.app.container.make(OrderRecovery))
    }
  }

  async shutdown() {
    this.#stopping.abort()
    await this.#rounds
  }

  async #run(recovery: OrderRecovery) {
    const { signal } = this.#stopping
    while (!signal.aborted) {
      try {
        await recovery.settleOpenOrders()
      } catch (error) {
        logger.error({ err: error }, 'Tour de reprise interrompu.')
      }
      await sleep(INTERVAL_MILLISECONDS, undefined, { signal }).catch(() => {})
    }
  }
}
