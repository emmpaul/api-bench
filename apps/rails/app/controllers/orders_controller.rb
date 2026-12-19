class OrdersController < ApplicationController
  def show
    number = request.path_parameters[:number]
    receipt = Receipt.find(token: current_session.token, order_number: number) if number.exclude?("\0")
    render json: receipt || raise(ApiError.new(:order_not_found))
  end
end
