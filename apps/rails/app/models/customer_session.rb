CustomerSession = Data.define(:token, :catalog_id, :balance) do
  def self.find(token)
    case CoreProcedures.get_balance(token:)
    in { outcome: "ok", catalog_id:, balance: } then new(token:, catalog_id:, balance:)
    in { outcome: "unknown_session" } then nil
    end
  end
end
