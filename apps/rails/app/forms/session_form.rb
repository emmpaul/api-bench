class SessionForm < ApplicationForm
  attribute :client_key
  attribute :code
  attribute :date, :iso_date

  validates :client_key, text: { length: 1..64 }
  validates :code, text: { length: 1..40 }
  validates :date, instance_of: Date, allow_nil: true
end
