module Authentication
  extend ActiveSupport::Concern

  BEARER_TOKEN = /\ABearer +([!-~]+) *\z/i

  included do
    before_action :require_session
  end

  class_methods do
    def allow_unauthenticated_access(**options)
      skip_before_action :require_session, **options
    end
  end

  private
    attr_reader :current_session

    def require_session
      token = request.authorization.to_s.b[BEARER_TOKEN, 1]
      @current_session = CustomerSession.find(token.encode(Encoding::UTF_8)) if token
      raise ApiError.new(:invalid_session) unless current_session
    end
end
