module Checkout
  Placement = Data.define(:order_number, :replayed) do
    def self.from_outcome(order)
      raise ApiError.from_outcome(order[:outcome]) unless order[:outcome] == "replay"

      new(order_number: order[:order_number], replayed: true)
    end
  end

  def self.place(...)
    strategy = Rails.configuration.x.checkout_mode.lock? ? LockCheckout : HoldCheckout
    strategy.place(...)
  end

  def self.charge(order, payment_token)
    return PaymentGateway::NOTHING_TO_CHARGE if order[:credit_amount].zero?

    PaymentGateway.instance.charge(order_number: order[:order_number], amount: order[:credit_amount], payment_token:)
  end
end
