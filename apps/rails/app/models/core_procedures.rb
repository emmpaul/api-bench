module CoreProcedures
  SqlType = ActiveRecord::Type::SQLServer

  PARAMETER_TYPES = {
    approved: SqlType::Boolean.new,
    attempt_key: SqlType::Varchar.new(limit: 64),
    charge_id: SqlType::Varchar.new(limit: 64),
    charged_amount: SqlType::Decimal.new(precision: 12, scale: 2),
    client_key: SqlType::Varchar.new(limit: 64),
    code: SqlType::Varchar.new(limit: 40),
    lines: SqlType::UnicodeVarcharMax.new,
    on_date: SqlType::Date.new,
    order_number: SqlType::Varchar.new(limit: 64),
    token: SqlType::Varchar.new(limit: 200)
  }.freeze

  class UnexpectedOutcome < StandardError
    def initialize(outcome)
      super("Résultat inattendu de la porte SQL : #{outcome}.")
    end
  end

  class << self
    def enter_code(code:, client_key:, on_date:) = write("EnterCode", code:, client_key:, on_date:).sole

    def get_balance(token:) = read("GetBalance", token:).sole

    def save_cart(token:, lines:) = write("SaveCart", token:, lines: lines.to_json).sole

    def hold_order(token:, attempt_key:) = write("HoldOrder", token:, attempt_key:).sole

    def confirm_order(order_number:, charge_id:, charged_amount:) =
      write("ConfirmOrder", order_number:, charge_id:, charged_amount:).sole

    def release_order(order_number:) = write("ReleaseOrder", order_number:).sole

    def list_open_orders = write("ListOpenOrders")

    def lock_order(token:, attempt_key:) = write("LockOrder", token:, attempt_key:).sole

    def finish_locked_order(order_number:, approved:, charge_id:, charged_amount:) =
      write("FinishLockedOrder", order_number:, approved:, charge_id:, charged_amount:).sole

    def get_receipt(token:, order_number:) = read("GetReceipt", token:, order_number:)

    def book_voucher(token:, on_date:) = write("BookVoucher", token:, on_date:).sole

    private
      def read(procedure, **arguments)
        rows_of(procedure, arguments) do |connection, sql, binds|
          connection.select_all(sql, procedure, binds, allow_retry: true)
        end
      end

      def write(procedure, **arguments)
        rows_of(procedure, arguments) do |connection, sql, binds|
          connection.exec_query(sql, procedure, binds)
        end
      end

      def rows_of(procedure, arguments)
        assignments = arguments.keys.each_with_index.map { |name, index| "@#{name} = @#{index}" }
        sql = "EXEC app.#{procedure} #{assignments.join(", ")}"
        binds = arguments.map do |name, value|
          ActiveRecord::Relation::QueryAttribute.new(name.to_s, value, PARAMETER_TYPES.fetch(name))
        end
        ApplicationRecord.with_connection { |connection| yield connection, sql, binds }.map(&:symbolize_keys)
      end
  end
end
