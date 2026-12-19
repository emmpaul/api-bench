from django.http import JsonResponse
from rest_framework import exceptions, status
from rest_framework.views import exception_handler as default_exception_handler

INVALID_SESSION = {
    "error": "invalid_session",
    "message": "Session absente, inconnue ou expirée.",
}
ATTEMPT_WINDOW_SECONDS = 60


class CodeRefused(exceptions.APIException):
    status_code = status.HTTP_403_FORBIDDEN
    default_code = "code_refused"
    default_detail = "Code refusé."


class TooManyAttempts(exceptions.APIException):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    default_code = "too_many_attempts"
    default_detail = "Trop d'essais ; réessayer plus tard."
    wait = ATTEMPT_WINDOW_SECONDS


class ProductNotFound(exceptions.APIException):
    status_code = status.HTTP_404_NOT_FOUND
    default_code = "product_not_found"
    default_detail = "Produit inconnu."


class OrderNotFound(exceptions.APIException):
    status_code = status.HTTP_404_NOT_FOUND
    default_code = "order_not_found"
    default_detail = "Commande inconnue."


class WrongSessionKind(exceptions.APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "wrong_session_kind"
    default_detail = "Cette session ne permet pas cette opération."


class CartEmpty(exceptions.APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "cart_empty"
    default_detail = "Le panier est vide."


class VoucherAlreadyBooked(exceptions.APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "voucher_already_booked"
    default_detail = "Ce bon ne peut plus être réservé."


class NoCodeAvailable(exceptions.APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "no_code_available"
    default_detail = "Plus aucun code chez le fournisseur."


class ProductUnavailable(exceptions.APIException):
    status_code = status.HTTP_422_UNPROCESSABLE_ENTITY
    default_code = "product_unavailable"
    default_detail = "Un produit n'est pas disponible."


class PaymentDeclined(exceptions.APIException):
    status_code = status.HTTP_402_PAYMENT_REQUIRED
    default_code = "payment_declined"
    default_detail = "Paiement refusé."


class UnexpectedOutcome(Exception):
    def __init__(self, outcome):
        super().__init__(f"Résultat inattendu de la porte SQL : {outcome}.")


REFUSALS = {
    "refused": CodeRefused,
    "limited": TooManyAttempts,
    "unknown_session": exceptions.NotAuthenticated,
    "unknown_order": OrderNotFound,
    "wrong_kind": WrongSessionKind,
    "cart_empty": CartEmpty,
    "product_unavailable": ProductUnavailable,
    "already_booked": VoucherAlreadyBooked,
    "no_code": NoCodeAvailable,
}


def refusal(outcome):
    if outcome not in REFUSALS:
        return UnexpectedOutcome(outcome)
    return REFUSALS[outcome]()


def exception_handler(exc, context):
    response = default_exception_handler(exc, context)
    if response is None:
        return None
    match exc:
        case exceptions.NotAuthenticated() | exceptions.AuthenticationFailed():
            response.data = INVALID_SESSION
        case exceptions.ValidationError() | exceptions.ParseError() | exceptions.UnsupportedMediaType():
            response.status_code = status.HTTP_400_BAD_REQUEST
            response.data = invalid_request(exc.detail)
        case _:
            response.data = {"error": exc.default_code, "message": str(exc.detail)}
    return response


def invalid_request(detail=None):
    fields = f" : {', '.join(map(str, detail))}" if isinstance(detail, dict) else ""
    return {"error": "invalid_request", "message": f"Requête invalide{fields}."}


def bad_request(request, exception):
    return JsonResponse(invalid_request(), status=400)


def route_not_found(request, exception):
    return JsonResponse({"error": "not_found", "message": "Route inconnue."}, status=404)


def server_error(request):
    return JsonResponse({"error": "internal_error", "message": "Erreur interne."}, status=500)
