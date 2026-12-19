class Receipt
  def self.find(token:, order_number:)
    rows = CoreProcedures.get_receipt(token:, order_number:)
    new(rows) if rows.first[:outcome] == "ok"
  end

  def initialize(rows)
    @rows = rows
    @header = rows.first
  end

  def status
    @header[:status].inquiry
  end

  def as_json(*)
    {
      number: @header[:order_number],
      status:,
      lines: @rows.map { |row| line(row) },
      subtotal: Amount.money(@header[:subtotal]),
      taxes: [ 1, 2 ].map { |position| tax(position).as_json },
      total: Amount.money(@header[:total]),
      giftAmount: Amount.money(@header[:gift_amount]),
      creditAmount: Amount.money(@header[:credit_amount])
    }
  end

  private
    def line(row)
      {
        productId: row[:product_id],
        quantity: row[:quantity],
        unitPrice: Amount.money(row[:unit_price]),
        lineTotal: Amount.money(row[:line_total])
      }
    end

    def tax(position)
      Tax.new(**%i[ code rate amount ].index_with { |field| @header[:"tax#{position}_#{field}"] })
    end
end
