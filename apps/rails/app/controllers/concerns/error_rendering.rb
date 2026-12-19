module ErrorRendering
  extend ActiveSupport::Concern

  ATTEMPT_WINDOW_SECONDS = 60

  included do
    rescue_from ApiError, with: :render_error
  end

  private
    def render_error(error)
      case error.code
      when :invalid_session then response.headers["WWW-Authenticate"] = "Bearer"
      when :too_many_attempts then response.headers["Retry-After"] = ATTEMPT_WINDOW_SECONDS.to_s
      end
      render json: error, status: error.status
    end
end
