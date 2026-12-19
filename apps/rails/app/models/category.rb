class Category < ApplicationRecord
  self.table_name = "app.category"
  self.primary_key = %i[ lang category_id ]

  def to_item
    { id: category_id, name: }
  end
end
