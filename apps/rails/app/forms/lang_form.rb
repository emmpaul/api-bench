class LangForm < ApplicationForm
  attribute :lang, default: "fr"

  validates :lang, inclusion: { in: %w[ fr en ] }
end
