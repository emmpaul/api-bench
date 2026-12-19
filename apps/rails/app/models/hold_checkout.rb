module HoldCheckout
  def self.place(token:, attempt_key:, payment_token:)
    order = CoreProcedures.hold_order(token:, attempt_key:)
    return Checkout::Placement.from_outcome(order) unless order[:outcome] == "held"

    charge = Checkout.charge(order, payment_token)
    settle(order[:order_number], charge) if charge.settled?
    Checkout::Placement.new(order_number: order[:order_number], replayed: false)
  end

  def self.settle(order_number, charge)
    result =
      if charge.approved?
        CoreProcedures.confirm_order(order_number:, charge_id: charge.id, charged_amount: charge.amount)
      else
        CoreProcedures.release_order(order_number:)
      end
    case result
    in { outcome: "confirmed" | "released" | "not_pending" } then nil
    in { outcome: } then raise CoreProcedures::UnexpectedOutcome, outcome
    end
  end
end
