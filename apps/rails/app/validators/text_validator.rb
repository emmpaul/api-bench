class TextValidator < ActiveModel::EachValidator
  def validate_each(record, attribute, value)
    return if readable?(value) && options[:length].cover?(value.length) && (options[:format].nil? || options[:format].match?(value))

    record.errors.add(attribute, :invalid)
  end

  private
    def readable?(value)
      value.is_a?(String) && value.exclude?("\0")
    end
end
