import { Exception } from '@adonisjs/core/exceptions'
import type { HttpContext } from '@adonisjs/core/http'

const API_ERRORS = {
  invalid_request: [400, 'Requête invalide.'],
  invalid_session: [401, 'Session absente, inconnue ou expirée.'],
  payment_declined: [402, 'Paiement refusé.'],
  code_refused: [403, 'Code refusé.'],
  not_found: [404, 'Route inconnue.'],
  product_not_found: [404, 'Produit inconnu.'],
  order_not_found: [404, 'Commande inconnue.'],
  wrong_session_kind: [409, 'Cette session ne permet pas cette opération.'],
  cart_empty: [409, 'Le panier est vide.'],
  voucher_already_booked: [409, 'Ce bon ne peut plus être réservé.'],
  no_code_available: [409, 'Plus aucun code chez le fournisseur.'],
  product_unavailable: [422, "Un produit n'est pas disponible."],
  too_many_attempts: [429, "Trop d'essais ; réessayer plus tard."],
  internal_error: [500, 'Erreur interne.'],
} as const satisfies Record<string, readonly [number, string]>

export type ApiErrorCode = keyof typeof API_ERRORS

export class ApiException extends Exception {
  declare status: number
  readonly body: { error: ApiErrorCode; message: string }

  constructor(error: ApiErrorCode, message: string = API_ERRORS[error][1]) {
    super(message, { status: API_ERRORS[error][0], code: error })
    this.body = { error, message }
  }

  handle(_error: this, { response }: HttpContext) {
    response.status(this.status).send(this.body)
  }
}
