class OrderRecovery
  INTERVAL_SECONDS = 5
  LOCK_PATH = Rails.root.join("tmp/order_recovery.lock")

  def self.start
    new.tap(&:start)
  end

  def start
    @stop_requests = Queue.new
    @lock_file = LOCK_PATH.open("w")
    @thread = Thread.new { run }
  end

  def stop
    @stop_requests << :stop
    @thread.join
  end

  private
    def run
      recover_safely if only_instance? until @stop_requests.pop(timeout: INTERVAL_SECONDS)
    end

    def only_instance?
      @lock_file.flock(File::LOCK_EX | File::LOCK_NB)
    end

    def recover_safely
      Rails.application.executor.wrap { recover }
    rescue StandardError => error
      Rails.logger.error("Reprise interrompue ; nouvel essai au prochain tour. #{error.full_message(highlight: false)}")
    end

    def recover
      CoreProcedures.list_open_orders.each do |order|
        charge = look_up(order)
        break if charge.unreachable? || stopping?

        settle(order[:order_number], charge)
      end
    end

    def look_up(order)
      return PaymentGateway::NOTHING_TO_CHARGE if order[:credit_amount].zero?

      PaymentGateway.instance.find(order[:order_number])
    end

    def settle(order_number, charge)
      HoldCheckout.settle(order_number, charge)
    rescue StandardError => error
      Rails.logger.error("La commande #{order_number} n'a pas pu être tranchée. #{error.full_message(highlight: false)}")
    end

    def stopping?
      !@stop_requests.empty?
    end
end
