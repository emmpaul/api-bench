class ApplicationForm
  include ActiveModel::Model
  include ActiveModel::Attributes

  MAX_INT = 2_147_483_647

  def self.read(input)
    form = from_input(input)
    raise ApiError.new(:invalid_request, "Entrée invalide : #{form.invalid_input_names.to_sentence}.") if form.invalid?

    form
  end

  def self.from_input(input)
    new(input.slice(*input_names.keys).transform_keys(input_names))
  end

  def self.input_names
    @input_names ||= attribute_names.index_by { |name| name.camelize(:lower) }.freeze
  end

  def invalid_input_names
    errors.attribute_names.map { |name| name.to_s.camelize(:lower) }
  end
end
