class TaxRate < ApplicationRecord
  self.table_name = "app.tax_rate"
  self.primary_key = :tax_code
end
