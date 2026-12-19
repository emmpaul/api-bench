import paymentConfig from '#config/payment'
import { type DriverDecimal, exactDecimal, formatMoney } from '#services/money'
import { chargeValidator } from '#validators/charge'

type SettledCharge =
  { state: 'approved'; chargeId: string | null; amount: string } | { state: 'declined' }

export type ChargeResult = SettledCharge | { state: 'not_found' } | { state: 'unreachable' }

const NOTHING_TO_CHARGE: ChargeResult = { state: 'approved', chargeId: null, amount: '0.00' }

const UNREACHABLE: ChargeResult = { state: 'unreachable' }

const isFree = (amount: DriverDecimal) => exactDecimal(amount).eq(0)

export class PaymentClient {
  async charge(
    orderNumber: string,
    creditAmount: DriverDecimal,
    paymentToken: string
  ): Promise<ChargeResult> {
    if (isFree(creditAmount)) {
      return NOTHING_TO_CHARGE
    }
    const charge = await this.#request('/charges', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        orderNumber,
        amount: formatMoney(exactDecimal(creditAmount)),
        paymentToken,
      }),
    })
    return charge.state === 'approved' || charge.state === 'declined'
      ? charge
      : this.findCharge(orderNumber, creditAmount)
  }

  async findCharge(orderNumber: string, creditAmount: DriverDecimal): Promise<ChargeResult> {
    return isFree(creditAmount)
      ? NOTHING_TO_CHARGE
      : this.#request(`/charges/${encodeURIComponent(orderNumber)}`)
  }

  async #request(path: string, init?: RequestInit): Promise<ChargeResult> {
    let status: number
    let body: unknown
    try {
      const response = await fetch(`${paymentConfig.url}${path}`, {
        ...init,
        signal: AbortSignal.timeout(paymentConfig.timeoutMilliseconds),
      })
      status = response.status
      body = await response.json()
    } catch {
      return UNREACHABLE
    }
    if (status === 404) {
      return { state: 'not_found' }
    }
    const [invalid, charge] = await chargeValidator.tryValidate(body)
    if (invalid) {
      return UNREACHABLE
    }
    return charge.status === 'approved'
      ? { state: 'approved', chargeId: charge.chargeId ?? null, amount: charge.amount }
      : { state: 'declined' }
  }
}
