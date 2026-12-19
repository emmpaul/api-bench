require_relative "boot"

require "rails"
require "active_model/railtie"
require "active_record/railtie"
require "action_controller/railtie"
require "action_view/railtie"
require "rails/test_unit/railtie"

Bundler.require(*Rails.groups)

module RailsApi
  class Application < Rails::Application
    config.load_defaults 8.1
    config.api_only = true

    config.x.checkout_mode = ENV.fetch("CHECKOUT_MODE", "hold").inquiry
    config.x.payment_url = URI.parse(ENV.fetch("PAYMENT_URL", "http://127.0.0.1:5100"))
    config.x.catalog_cache_seconds = Integer(ENV.fetch("CATALOG_CACHE_SECONDS", "0"), 10)
    unless %w[ hold lock ].include?(config.x.checkout_mode)
      raise ArgumentError, "CHECKOUT_MODE inconnu : #{config.x.checkout_mode}"
    end

    config.cache_store =
      if config.x.catalog_cache_seconds.positive?
        [ :memory_store, { expires_in: config.x.catalog_cache_seconds.seconds } ]
      else
        :null_store
      end

    config.active_record.permanent_connection_checkout = :disallowed
    config.active_record.maintain_test_schema = false

    config.exceptions_app = ->(env) { ErrorPages.call(env) }
  end
end
