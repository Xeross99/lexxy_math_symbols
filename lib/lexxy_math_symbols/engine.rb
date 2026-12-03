module LexxyMathSymbols
  # Puts app/assets and app/javascript on the host's asset load path, so
  # Propshaft serves lexxy_math_symbols/palette.css and the extension's
  # modules, and adds the gem's pins to an importmap host.
  class Engine < ::Rails::Engine
    initializer "lexxy_math_symbols.assets" do |app|
      app.config.assets.paths << root.join("app/javascript") if app.config.respond_to?(:assets)
    end

    initializer "lexxy_math_symbols.importmap", before: "importmap" do |app|
      if app.config.respond_to?(:importmap)
        app.config.importmap.paths << root.join("config/importmap.rb")
        app.config.importmap.cache_sweepers << root.join("app/javascript")
      end
    end
  end
end
