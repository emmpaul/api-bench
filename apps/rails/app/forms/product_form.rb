class ProductForm < LangForm
  attribute :id, :url_integer

  validates :id, instance_of: Integer, inclusion: { in: 1..MAX_INT }
end
