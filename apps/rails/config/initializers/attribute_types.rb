Rails.application.config.to_prepare do
  ActiveModel::Type.register(:url_integer, UrlIntegerType)
  ActiveModel::Type.register(:url_price, UrlPriceType)
  ActiveModel::Type.register(:iso_date, IsoDateType)
end
