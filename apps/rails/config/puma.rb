port ENV.fetch("PORT", 5006)
workers Integer(ENV.fetch("WEB_CONCURRENCY", 0))
threads Integer(ENV.fetch("RAILS_MAX_THREADS", 5))
preload_app!
raise_exception_on_sigterm false

recovery = nil

before_worker_boot do
  recovery = OrderRecovery.start if Rails.configuration.x.checkout_mode.hold?
end

before_worker_shutdown do
  recovery&.stop
end
