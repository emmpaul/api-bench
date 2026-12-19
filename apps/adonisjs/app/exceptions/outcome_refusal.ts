import { type ApiErrorCode, ApiException } from '#exceptions/api_exception'

const ERROR_BY_OUTCOME = new Map<string, ApiErrorCode>([
  ['unknown_session', 'invalid_session'],
  ['wrong_kind', 'wrong_session_kind'],
  ['cart_empty', 'cart_empty'],
  ['product_unavailable', 'product_unavailable'],
  ['refused', 'voucher_already_booked'],
  ['already_booked', 'voucher_already_booked'],
  ['no_code', 'no_code_available'],
])

export class UnexpectedOutcomeError extends Error {
  constructor(outcome: string) {
    super(`Résultat inattendu de la porte SQL : ${outcome}.`)
  }
}

export function refusalFor(outcome: string) {
  const error = ERROR_BY_OUTCOME.get(outcome)
  return error ? new ApiException(error) : new UnexpectedOutcomeError(outcome)
}
