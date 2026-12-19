class BookingForm < ApplicationForm
  attribute :date, :iso_date

  validates :date, instance_of: Date, allow_nil: true
end
