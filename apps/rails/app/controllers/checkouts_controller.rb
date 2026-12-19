class CheckoutsController < ApplicationController
  def create
    form = CheckoutForm.read(json_body)
    token = current_session.token
    placement = Checkout.place(token:, attempt_key: form.attempt_key, payment_token: form.payment_token)
    receipt = Receipt.find(token:, order_number: placement.order_number)
    raise ApiError.new(:payment_declined) if receipt.status.declined?

    render json: receipt, status: success_status(receipt, placement)
  end

  private
    def success_status(receipt, placement)
      return :accepted if receipt.status.pending?

      placement.replayed ? :ok : :created
    end
end
