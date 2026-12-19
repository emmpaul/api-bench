class ApiError < StandardError
  DEFINITIONS = {
    invalid_session: [ 401, "Session absente, inconnue ou expirée." ],
    invalid_request: [ 400, "Requête invalide." ],
    code_refused: [ 403, "Code refusé." ],
    too_many_attempts: [ 429, "Trop d'essais ; réessayer plus tard." ],
    wrong_session_kind: [ 409, "Cette session ne permet pas cette opération." ],
    cart_empty: [ 409, "Le panier est vide." ],
    product_unavailable: [ 422, "Un produit n'est pas disponible." ],
    product_not_found: [ 404, "Produit inconnu." ],
    order_not_found: [ 404, "Commande inconnue." ],
    payment_declined: [ 402, "Paiement refusé." ],
    voucher_already_booked: [ 409, "Ce bon ne peut plus être réservé." ],
    no_code_available: [ 409, "Plus aucun code chez le fournisseur." ],
    not_found: [ 404, "Route inconnue." ],
    internal_error: [ 500, "Erreur interne." ]
  }.freeze
  CODES_BY_OUTCOME = {
    "unknown_session" => :invalid_session,
    "wrong_kind" => :wrong_session_kind,
    "cart_empty" => :cart_empty,
    "product_unavailable" => :product_unavailable,
    "refused" => :code_refused,
    "limited" => :too_many_attempts
  }.freeze

  attr_reader :code, :status

  def self.from_outcome(outcome)
    new(CODES_BY_OUTCOME.fetch(outcome) { raise CoreProcedures::UnexpectedOutcome, outcome })
  end

  def initialize(code, message = nil)
    @code = code
    @status, default_message = DEFINITIONS.fetch(code)
    super(message || default_message)
  end

  def as_json(*)
    { error: code, message: }
  end
end
