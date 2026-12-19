module Amount
  def self.money(value)
    format("%.2f", value.to_r)
  end

  def self.rate(value)
    format("%.5f", value.to_r)
  end
end
