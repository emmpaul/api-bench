class CartForm < ApplicationForm
  MAX_LINES = 50

  attribute :lines

  validate :lines_are_valid

  def quantities
    @quantities ||= cart_lines.to_h { |line| [ line.product_id, line.quantity ] }
  end

  private
    def lines_are_valid
      errors.add(:lines, :invalid) unless lines_well_formed? && cart_lines.all?(&:valid?) && quantities.size == lines.size
    end

    def lines_well_formed?
      lines.is_a?(Array) && lines.size <= MAX_LINES && lines.all?(Hash)
    end

    def cart_lines
      @cart_lines ||= lines.map { |line| CartLineForm.from_input(line) }
    end
end
