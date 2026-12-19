class CartsController < ApplicationController
  def update
    quantities = CartForm.read(json_body).quantities
    save(quantities)
    lines = priced_lines(quantities)
    raise ApiError.new(:product_unavailable) if lines.size != quantities.size

    tax_rates = TaxRate.order(:position).map { |tax| [ tax.tax_code, tax.rate ] }
    render json: Cart.new(lines:, tax_rates:, balance: current_session.balance)
  end

  private
    def save(quantities)
      lines = quantities.map { |product_id, quantity| { productId: product_id, quantity: } }
      case CoreProcedures.save_cart(token: current_session.token, lines:)
      in { outcome: "ok" } then nil
      in { outcome: } then raise ApiError.from_outcome(outcome)
      end
    end

    def priced_lines(quantities)
      return [] if quantities.empty?

      Product.in_catalog(current_session.catalog_id, "fr").where(product_id: quantities.keys)
        .select(:product_id, :name, :price).order(:product_id).map do |product|
          Cart::Line.new(
            product_id: product.product_id, name: product.name,
            quantity: quantities.fetch(product.product_id), unit_price: product.price
          )
        end
    end
end
