require_relative "lib/lexxy_math_symbols/version"

Gem::Specification.new do |spec|
  spec.name = "lexxy_math_symbols"
  spec.version = LexxyMathSymbols::VERSION
  spec.authors = [ "Michał Krzysteczko" ]
  spec.summary = "Paleta wszystkich symboli LaTeX (KaTeX) dla edytora Lexxy, na bazie lexxy-math"
  spec.homepage = "https://github.com/Xeross99/lexxy_math_symbols"
  spec.license = "MIT"
  spec.required_ruby_version = ">= 3.3"

  spec.files = Dir["lib/**/*", "app/**/*", "config/importmap.rb", "README.md", "LICENSE"].select { |path| File.file?(path) }
  spec.require_paths = [ "lib" ]

  spec.add_dependency "railties", ">= 7.1"
end
