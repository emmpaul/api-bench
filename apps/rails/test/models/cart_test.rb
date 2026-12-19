require "test_helper"

class CartTest < ActiveSupport::TestCase
  CONTRACT = JSON.parse(Rails.root.join("../../contract/pricing-cases.json").read)
  TAX_RATES = { "T1" => BigDecimal("0.06000"), "T2" => BigDecimal("0.08875") }.freeze

  test "les treize cas du contrat sont chargés" do
    assert_equal 13, CONTRACT["cases"].size
  end

  CONTRACT["cases"].each do |pricing|
    test "montants du contrat : #{pricing["name"]}" do
      cart = cart_for(pricing["lines"], balance: "0").as_json

      assert_equal pricing["lines"], cart[:lines].map { |line| line.except(:name).stringify_keys }
      assert_equal pricing["subtotal"], cart[:subtotal]
      assert_equal [
        { code: "T1", rate: "0.06000", amount: pricing["tax1"] },
        { code: "T2", rate: "0.08875", amount: pricing["tax2"] }
      ], cart[:taxes]
      assert_equal pricing["total"], cart[:total]
      assert_equal "0.00", cart[:giftAmount]
      assert_equal pricing["total"], cart[:creditAmount]
    end
  end

  test "le solde paie d'abord, le crédit prend le reste" do
    cart = cart_for([ { "productId" => 4, "quantity" => 1, "unitPrice" => "99.99" } ], balance: "50").as_json

    assert_equal [ "114.86", "50.00", "50.00", "64.86" ], cart.values_at(:total, :balance, :giftAmount, :creditAmount)
  end

  test "un solde plus grand que le total ne laisse rien au crédit" do
    cart = cart_for([ { "productId" => 1, "quantity" => 1, "unitPrice" => "12.00" } ], balance: "50").as_json

    assert_equal [ "13.79", "13.79", "0.00" ], cart.values_at(:total, :giftAmount, :creditAmount)
  end

  test "un panier vide donne des montants et des taxes à zéro" do
    cart = cart_for([], balance: "50").as_json

    assert_equal [ "0.00", "0.00", "0.00", "0.00" ], cart.values_at(:subtotal, :total, :giftAmount, :creditAmount)
    assert_equal [ "0.00", "0.00" ], cart[:taxes].pluck(:amount)
  end

  private
    def cart_for(lines, balance:)
      cart_lines = lines.map do |line|
        Cart::Line.new(
          product_id: line["productId"], name: "Produit", quantity: line["quantity"], unit_price: BigDecimal(line["unitPrice"])
        )
      end
      Cart.new(lines: cart_lines, tax_rates: TAX_RATES, balance: BigDecimal(balance))
    end
end
