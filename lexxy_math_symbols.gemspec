require_relative "lib/lexxy_math_symbols/version"

Gem::Specification.new do |spec|
  spec.name = "lexxy_math_symbols"
  spec.version = LexxyMathSymbols::VERSION
  spec.authors = [ "Michał Krzysteczko" ]
  spec.summary = "A math symbol palette for formulas in the Lexxy editor, built on lexxy-math"
  spec.description = "Click a symbol and it goes into the formula: every symbol KaTeX can draw, " \
    "in tabs, with search in Polish and English, templates with blanks, and symbol sets per Lexxy preset."
  spec.homepage = "https://github.com/Xeross99/lexxy_math_symbols"
  spec.license = "MIT"
  spec.metadata = {
    "homepage_uri" => spec.homepage,
    "source_code_uri" => spec.homepage,
    "bug_tracker_uri" => "#{spec.homepage}/issues",
    "rubygems_mfa_required" => "true"
  }
  spec.required_ruby_version = ">= 3.3"

  spec.files = Dir["lib/**/*", "app/**/*", "config/importmap.rb", "README.md", "LICENSE"].select { |path| File.file?(path) }
  spec.require_paths = [ "lib" ]

  spec.add_dependency "railties", ">= 7.1"
end
