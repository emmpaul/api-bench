class Catalog
  def self.categories(lang)
    Rails.cache.fetch([ "categories", lang ]) do
      { items: Category.where(lang:).order(:category_id).map(&:to_item) }
    end
  end

  def initialize(catalog_id)
    @catalog_id = catalog_id
  end

  def page(filter)
    Rails.cache.fetch([ "products", @catalog_id, filter.attributes.to_json ]) do
      products = Product.in_catalog(@catalog_id, filter.lang).matching(filter)
      total = products.count
      items = filter.offset < total ? items_of(products, filter) : []
      { items:, page: filter.page, pageSize: filter.page_size, total: }
    end
  end

  def product(product_id, lang)
    Rails.cache.fetch([ "product", @catalog_id, product_id, lang ]) do
      Product.in_catalog(@catalog_id, lang).where(product_id:)
        .select(*Product::ITEM_COLUMNS, :description).take&.to_detail
    end
  end

  private
    def items_of(products, filter)
      products.select(*Product::ITEM_COLUMNS).order(Product::SORTS.fetch(filter.sort)).order(:product_id)
        .offset(filter.offset).limit(filter.page_size).map(&:to_item)
    end
end
