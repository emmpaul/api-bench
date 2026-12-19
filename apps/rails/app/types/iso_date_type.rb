class IsoDateType < ActiveModel::Type::Value
  ISO_DATE = /\A([0-9]{4})-([0-9]{2})-([0-9]{2})\z/

  def cast(value)
    return value unless value.is_a?(String) && (parts = ISO_DATE.match(value))

    year, month, day = parts.captures.map(&:to_i)
    year.positive? && Date.valid_date?(year, month, day) ? Date.new(year, month, day) : value
  end
end
