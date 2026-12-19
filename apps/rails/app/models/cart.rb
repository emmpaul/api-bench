class Cart
  Line = Data.define(:product_id, :name, :quantity, :unit_price) do
    def total = unit_price * quantity

    def as_json(*)
      { productId: product_id, name:, quantity:, unitPrice: Amount.money(unit_price), lineTotal: Amount.money(total) }
    end
  end

  attr_reader :lines, :subtotal, :taxes, :total, :balance, :gift_amount, :credit_amount

  def initialize(lines:, tax_rates:, balance:)
    @lines = lines
    @balance = balance
    @subtotal = lines.sum(BigDecimal("0"), &:total)
    @taxes = tax_rates.map { |code, rate| Tax.on(subtotal, code:, rate:) }
    @total = subtotal + taxes.sum(&:amount)
    @gift_amount = [ balance, total ].min
    @credit_amount = total - gift_amount
  end

  def as_json(*)
    {
      lines: lines.map(&:as_json),
      subtotal: Amount.money(subtotal),
      taxes: taxes.map(&:as_json),
      total: Amount.money(total),
      balance: Amount.money(balance),
      giftAmount: Amount.money(gift_amount),
      creditAmount: Amount.money(credit_amount)
    }
  end
end
