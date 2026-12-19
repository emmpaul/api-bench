class BookingsController < ApplicationController
  def create
    form = BookingForm.read(json_body)
    case CoreProcedures.book_voucher(token: current_session.token, on_date: form.date)
    in { outcome: "booked" | "replay" => outcome, booking_number:, supplier_code:, on_date: }
      render status: outcome == "booked" ? :created : :ok,
        json: { number: booking_number, supplierCode: supplier_code, date: on_date }
    in { outcome: "already_booked" | "refused" } then raise ApiError.new(:voucher_already_booked)
    in { outcome: "no_code" } then raise ApiError.new(:no_code_available)
    in { outcome: } then raise ApiError.from_outcome(outcome)
    end
  end
end
