require "pathname"
require "lexxy_math_symbols/version"
# The engine only inside a Rails app: `require "lexxy_math_symbols"` on its
# own (a build script asking where the gem is) must not boot railties.
require "lexxy_math_symbols/engine" if defined?(Rails::Engine)

# A palette of every LaTeX symbol KaTeX renders, for the math editor of
# lexxy-math inside Lexxy. README.md has how a host takes it in.
module LexxyMathSymbols
  def self.root
    Pathname.new(File.expand_path("..", __dir__))
  end

  # The extension's entry point, for a host that bundles with esbuild: its
  # config resolves `import … from "lexxy_math_symbols"` (and the
  # `lexxy_math_symbols/*` modules) to this directory.
  def self.javascript_path
    root.join("app/javascript/lexxy_math_symbols/index.js")
  end
end
