class UrlIntegerType < ActiveModel::Type::Value
  DIGITS = /\A[0-9]{1,10}\z/

  def cast(value)
    value.is_a?(String) && DIGITS.match?(value) ? value.to_i : value
  end
end
