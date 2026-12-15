require "test_helper"

# What the engine gives a host: the palette's stylesheet and the extension's
# modules on the asset path, and their pins in the importmap.
class AssetsTest < ActionDispatch::IntegrationTest
  MODULES = %w[index catalog palette sets structure icons i18n locales/pl locales/en]

  def asset(logical_path)
    Rails.application.assets.load_path.find(logical_path) || flunk("#{logical_path} is not on the asset path")
  end

  test "palette.css comes from the gem" do
    get "/assets/#{asset("lexxy_math_symbols/palette.css").digested_path}"
    assert_response :success
    assert_includes response.body, "lexxy-math-symbols"
    assert_includes response.body, ".lexxy-math-symbols__item"
  end

  test "the importmap pins the extension and each of its modules" do
    importmap = JSON.parse(Rails.application.importmap.to_json(resolver: ActionController::Base.helpers))["imports"]
    assert_equal "/assets/#{asset("lexxy_math_symbols/index.js").digested_path}", importmap["lexxy_math_symbols"]
    (MODULES - %w[index]).each do |name|
      path = importmap["lexxy_math_symbols/#{name}"]
      assert path, "no pin for lexxy_math_symbols/#{name}"
      get path
      assert_response :success
    end
  end

  # Inside the gem, modules import each other by their pins, never by a
  # relative path: Propshaft serves only digested paths, which a relative
  # import cannot know.
  test "the modules import only pins" do
    MODULES.each do |name|
      source = File.read(asset("lexxy_math_symbols/#{name}.js").path)
      source.scan(/^(?:import|export)\s.*?from\s+"([^"]+)"/m).flatten.each do |specifier|
        refute specifier.start_with?("."), "#{name}.js imports #{specifier} by a relative path"
      end
    end
  end
end
