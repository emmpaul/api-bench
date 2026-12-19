class ApplicationController < ActionController::API
  include ErrorRendering
  include Authentication

  wrap_parameters false

  private
    def json_body
      body = JSON.parse(utf8(request.raw_post))
      body.is_a?(Hash) ? body : raise(ApiError.new(:invalid_request))
    rescue JSON::ParserError
      raise ApiError.new(:invalid_request, "Corps JSON illisible.")
    end

    def query_input
      request.query_parameters.transform_values { |value| value.nil? ? "" : value }
    end

    def text_header(name)
      utf8(request.headers[name].to_s)
    end

    def utf8(bytes)
      text = bytes.dup.force_encoding(Encoding::UTF_8)
      text.valid_encoding? ? text : raise(ApiError.new(:invalid_request, "Texte illisible en UTF-8."))
    end
end
