class CartLineForm < ApplicationForm
  attribute :product_id
  attribute :quantity

  validates :product_id, instance_of: Integer, inclusion: { in: 1..MAX_INT }
  validates :quantity, instance_of: Integer, inclusion: { in: 1..99 }
end
