class UrlPriceType < ActiveModel::Type::Value
  PRICE = /\A[0-9]{1,10}(\.[0-9]{1,2})?\z/

  def cast(value)
    value.is_a?(String) && PRICE.match?(value) ? BigDecimal(value) : value
  end
end
