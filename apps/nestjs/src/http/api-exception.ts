import { HttpException, HttpStatus } from '@nestjs/common';

const API_ERRORS = {
  invalid_request: [HttpStatus.BAD_REQUEST, 'Requête invalide.'],
  invalid_session: [
    HttpStatus.UNAUTHORIZED,
    'Session absente, inconnue ou expirée.',
  ],
  payment_declined: [HttpStatus.PAYMENT_REQUIRED, 'Paiement refusé.'],
  code_refused: [HttpStatus.FORBIDDEN, 'Code refusé.'],
  not_found: [HttpStatus.NOT_FOUND, 'Route inconnue.'],
  product_not_found: [HttpStatus.NOT_FOUND, 'Produit inconnu.'],
  order_not_found: [HttpStatus.NOT_FOUND, 'Commande inconnue.'],
  wrong_session_kind: [
    HttpStatus.CONFLICT,
    'Cette session ne permet pas cette opération.',
  ],
  cart_empty: [HttpStatus.CONFLICT, 'Le panier est vide.'],
  voucher_already_booked: [
    HttpStatus.CONFLICT,
    'Ce bon ne peut plus être réservé.',
  ],
  no_code_available: [
    HttpStatus.CONFLICT,
    'Plus aucun code chez le fournisseur.',
  ],
  product_unavailable: [
    HttpStatus.UNPROCESSABLE_ENTITY,
    "Un produit n'est pas disponible.",
  ],
  too_many_attempts: [
    HttpStatus.TOO_MANY_REQUESTS,
    "Trop d'essais ; réessayer plus tard.",
  ],
  internal_error: [HttpStatus.INTERNAL_SERVER_ERROR, 'Erreur interne.'],
} as const satisfies Record<string, readonly [HttpStatus, string]>;

export type ApiErrorCode = keyof typeof API_ERRORS;

export class ApiException extends HttpException {
  constructor(error: ApiErrorCode, message: string = API_ERRORS[error][1]) {
    super({ error, message }, API_ERRORS[error][0]);
  }
}
