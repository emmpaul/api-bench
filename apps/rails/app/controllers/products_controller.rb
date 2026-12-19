class ProductsController < ApplicationController
  def index
    render json: catalog.page(ProductFilterForm.read(query_input))
  end

  def show
    form = ProductForm.read(query_input.merge("id" => request.path_parameters[:id]))
    render json: catalog.product(form.id, form.lang) || raise(ApiError.new(:product_not_found))
  end

  private
    def catalog
      Catalog.new(current_session.catalog_id)
    end
end
