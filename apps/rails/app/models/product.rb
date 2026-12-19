class Product < ApplicationRecord
  self.table_name = "app.product"
  self.primary_key = %i[ catalog_id lang product_id ]

  ITEM_COLUMNS = %i[ product_id name category_id region_id supplier price ].freeze
  SORTS = { "name" => { name: :asc }, "price" => { price: :asc }, "-price" => { price: :desc } }.freeze
  LIKE_ESCAPE = "\\"

  scope :in_catalog, ->(catalog_id, lang) { where(catalog_id:, lang:) }
  scope :name_containing, ->(text) do
    pattern = "%#{text.gsub(/[\\%_\[]/) { |character| LIKE_ESCAPE + character }}%"
    bound_pattern = ActiveRecord::Relation::QueryAttribute.new("name", pattern, type_for_attribute(:name))
    where(arel_table[:name].matches(bound_pattern, LIKE_ESCAPE))
  end

  def self.matching(filter)
    products = all
    products = products.where(category_id: filter.category) if filter.category
    products = products.where(region_id: filter.region) if filter.region
    products = products.where(price: filter.min_price..) if filter.min_price
    products = products.where(price: ..filter.max_price) if filter.max_price
    products = products.name_containing(filter.q) if filter.q
    products
  end

  def to_item
    {
      id: product_id, name:, categoryId: category_id, regionId: region_id, supplier:, price: Amount.money(price)
    }
  end

  def to_detail
    to_item.merge(description:)
  end
end
