class CheckoutForm < ApplicationForm
  attribute :attempt_key
  attribute :payment_token

  validates :attempt_key, text: { length: 8..64, format: /\A[A-Za-z0-9_-]+\z/ }
  validates :payment_token, text: { length: 1..64 }
end
