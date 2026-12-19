class PingsController < ApplicationController
  allow_unauthenticated_access

  def show
    render json: { status: "ok" }
  end
end
