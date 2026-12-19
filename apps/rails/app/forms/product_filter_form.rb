class ProductFilterForm < LangForm
  MAX_PRICE = BigDecimal("9999999999.99")

  attribute :category, :url_integer
  attribute :region, :url_integer
  attribute :min_price, :url_price
  attribute :max_price, :url_price
  attribute :q
  attribute :sort, default: "name"
  attribute :page, :url_integer, default: 1
  attribute :page_size, :url_integer, default: 24

  validates :category, :region, instance_of: Integer, inclusion: { in: 1..MAX_INT }, allow_nil: true
  validates :min_price, :max_price, instance_of: BigDecimal, inclusion: { in: 0..MAX_PRICE }, allow_nil: true
  validates :q, text: { length: 1..50 }, allow_nil: true
  validates :sort, inclusion: { in: Product::SORTS.keys }
  validates :page, instance_of: Integer, inclusion: { in: 1..MAX_INT }
  validates :page_size, instance_of: Integer, inclusion: { in: 1..100 }

  def offset
    (page - 1) * page_size
  end
end
