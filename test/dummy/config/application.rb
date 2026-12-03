require_relative "boot"

require "rails"
require "active_record/railtie"
require "active_storage/engine"
require "action_controller/railtie"
require "action_view/railtie"
require "action_text/engine"
require "propshaft"
require "importmap-rails"
require "lexxy"
require "lexxy_math_symbols"

# The smallest host the palette can be used in: one record with a Lexxy
# editor on it, JavaScript through importmap as in Mat+. Action Text and
# Active Storage are here because Lexxy's engine wires itself into them.
module Dummy
  class Application < Rails::Application
    config.load_defaults Rails::VERSION::STRING.to_f
    config.root = File.expand_path("..", __dir__)
    config.eager_load = false
    config.consider_all_requests_local = true
    config.secret_key_base = "lexxy_math_symbols-dummy-" * 4
    config.active_storage.service = :test
    config.active_support.deprecation = :stderr
    config.logger = ActiveSupport::Logger.new(config.root.join("log/test.log"))
    config.log_level = :warn
  end
end
