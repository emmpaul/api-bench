require "net/http"

class PaymentGateway
  DEADLINE_SECONDS = 3
  NETWORK_ERRORS = [ Timeout::Error, SystemCallError, SocketError, IOError, Net::ProtocolError, Net::HTTPBadResponse ].freeze

  class Unreachable < StandardError; end

  Charge = Data.define(:state, :id, :amount) do
    def initialize(state:, id: nil, amount: BigDecimal("0")) = super
    def approved? = state == :approved
    def settled? = approved? || state == :declined
    def unreachable? = state == :unreachable
  end
  NOTHING_TO_CHARGE = Charge.new(state: :approved)

  def self.instance
    @instance ||= new(Rails.configuration.x.payment_url, connections: Integer(ENV.fetch("RAILS_MAX_THREADS", 5)) + 1)
  end

  def initialize(url, connections:)
    @connections = ConnectionPool.new(size: connections) do
      Net::HTTP.new(url.host, url.port).tap { |http| http.max_retries = 0 }
    end
  end

  def charge(order_number:, amount:, payment_token:)
    request = Net::HTTP::Post.new("/charges", "Content-Type" => "application/json")
    request.body = { orderNumber: order_number, amount: Amount.money(amount), paymentToken: payment_token }.to_json
    case exchange(request)
    in Net::HTTPCreated | Net::HTTPPaymentRequired => response then read(response)
    else find(order_number)
    end
  rescue Unreachable
    find(order_number)
  end

  def find(order_number)
    case exchange(Net::HTTP::Get.new("/charges/#{ERB::Util.url_encode(order_number)}"))
    in Net::HTTPOK => response then read(response)
    in Net::HTTPNotFound then Charge.new(state: :not_found)
    else Charge.new(state: :unreachable)
    end
  rescue Unreachable
    Charge.new(state: :unreachable)
  end

  private
    def exchange(request)
      @connections.with do |http|
        Timeout.timeout(DEADLINE_SECONDS) do
          http.start unless http.started?
          http.request(request)
        end
      rescue *NETWORK_ERRORS
        http.finish if http.started?
        raise Unreachable
      end
    end

    def read(response)
      case JSON.parse(response.body, symbolize_names: true)
      in { chargeId: String => id, amount: String => amount, status: "approved" | "declined" => status }
        Charge.new(state: status.to_sym, id:, amount: BigDecimal(amount))
      end
    rescue JSON::ParserError, NoMatchingPatternError, ArgumentError
      raise Unreachable
    end
end
