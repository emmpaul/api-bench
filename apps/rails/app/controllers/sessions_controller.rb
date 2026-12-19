class SessionsController < ApplicationController
  allow_unauthenticated_access

  def create
    form = SessionForm.read(json_body.merge("clientKey" => text_header("X-Client-Key")))
    case CoreProcedures.enter_code(code: form.code, client_key: form.client_key, on_date: form.date)
    in { outcome: "ok", token:, kind:, balance:, expires_at: }
      render status: :created, json: {
        token:, kind:, balance: balance && Amount.money(balance), expiresAt: expires_at.iso8601(3)
      }
    in { outcome: } then raise ApiError.from_outcome(outcome)
    end
  end
end
