Tax = Data.define(:code, :rate, :amount) do
  def self.on(subtotal, code:, rate:)
    new(code:, rate:, amount: (subtotal * rate).round(2, BigDecimal::ROUND_HALF_UP))
  end

  def as_json(*)
    { code:, rate: Amount.rate(rate), amount: Amount.money(amount) }
  end
end
