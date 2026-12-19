class CategoriesController < ApplicationController
  allow_unauthenticated_access

  def index
    render json: Catalog.categories(LangForm.read(query_input).lang)
  end
end
