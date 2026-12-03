source "https://rubygems.org"

gemspec

# The dummy app the tests run the palette in: Rails with Action Text, Lexxy
# (the same version as Mat+), importmap (as Mat+ loads its JavaScript),
# SQLite, and a browser for the system tests.
group :development, :test do
  gem "rails", "~> 8.1"
  gem "lexxy", "~> 1.0"
  gem "propshaft"
  gem "importmap-rails"
  gem "sqlite3"
  gem "puma"
  gem "capybara"
  gem "selenium-webdriver"
  gem "rubocop-rails-omakase", require: false
end
