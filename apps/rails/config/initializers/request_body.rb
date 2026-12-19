UNPARSED_BODY = ->(_raw_post) { {} }

ActiveSupport.on_load(:action_dispatch_request) do
  self.parameter_parsers = %i[ json url_encoded_form multipart_form ].index_with(UNPARSED_BODY)
end
