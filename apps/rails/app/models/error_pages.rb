module ErrorPages
  def self.call(env)
    error = ApiError.new(code_for(env["PATH_INFO"].delete_prefix("/").to_i))
    [ error.status, { "content-type" => "application/json; charset=utf-8" }, [ error.to_json ] ]
  end

  def self.code_for(status)
    case status
    when 404 then :not_found
    when 500.. then :internal_error
    else :invalid_request
    end
  end
  private_class_method :code_for
end
