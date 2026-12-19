module LockCheckout
  def self.place(token:, attempt_key:, payment_token:)
    ApplicationRecord.transaction do
      order = CoreProcedures.lock_order(token:, attempt_key:)
      next Checkout::Placement.from_outcome(order) unless order[:outcome] == "locked"

      finish(order[:order_number], Checkout.charge(order, payment_token))
      Checkout::Placement.new(order_number: order[:order_number], replayed: false)
    end
  end

  def self.finish(order_number, charge)
    case CoreProcedures.finish_locked_order(
      order_number:, approved: charge.approved?, charge_id: charge.id, charged_amount: charge.amount
    )
    in { outcome: "confirmed" | "declined" } then nil
    in { outcome: } then raise CoreProcedures::UnexpectedOutcome, outcome
    end
  end
  private_class_method :finish
end
