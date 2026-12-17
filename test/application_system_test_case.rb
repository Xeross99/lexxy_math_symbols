require "test_helper"
require "capybara"
require "capybara/selenium/driver"
require "selenium-webdriver"

# After each test Capybara 3.40 clears cookies and localStorage with
# Storage.clearDataForOrigin for the origin "*", which Chrome 158 refuses
# ("* is not a valid URL"): the test fails in teardown and the next one starts
# with the last one's storage. Clear the test server's origin instead.
module ClearTheTestServersStorage
  def execute_cdp(command, **params)
    if command == "Storage.clearDataForOrigin" && params[:origin] == "*"
      params = params.merge(origin: Capybara.current_session.server.base_url)
    end
    super(command, **params)
  end
end
Capybara::Selenium::Driver::ChromeDriver.prepend(ClearTheTestServersStorage)

# Chrome 158 reports an element that left the page while Capybara looked at it
# as an "unknown error" ("Node with given id does not belong to the document"),
# not as a stale element, so Capybara fails instead of finding it again. Call
# it what it is.
module StaleNodeIsStale
  def execute(...)
    super
  rescue Selenium::WebDriver::Error::UnknownError => error
    raise unless error.message.include?("does not belong to the document")
    raise Selenium::WebDriver::Error::StaleElementReferenceError, error.message
  end
end
Selenium::WebDriver::Remote::Bridge.prepend(StaleNodeIsStale)

# Chrome's stable release, not whatever Chrome-like browser is on the PATH:
# without Google Chrome installed, Selenium Manager took Homebrew's Chromium
# 147 dev build, whose renderer hangs as a formula goes in ("Timed out
# receiving message from renderer"), the gem's code or not. Where the
# installed Chrome is not the stable one, Selenium Manager downloads Chrome
# for Testing into ~/.cache/selenium. An environment variable, read by
# Selenium Manager itself: Rails resolves the browser (driven_by's preload)
# before the options block below runs, so `browser_version` there comes late.
ENV["SE_BROWSER_VERSION"] ||= "stable"

class ApplicationSystemTestCase < ActionDispatch::SystemTestCase
  CHROME_OPTIONS = ->(option) do
    option.add_argument("--disable-search-engine-choice-screen")
    # GitHub's runner is an unprivileged container: no user namespaces for
    # Chrome's sandbox.
    option.add_argument("--no-sandbox") if ENV["CI"]
    # No page may wait on the internet (lexxy-math links KaTeX's CSS from a
    # CDN; the tests read KaTeX's HTML, not its look).
    option.add_argument("--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost")
  end

  driven_by :selenium, using: :headless_chrome, screen_size: [ 1400, 1400 ], &CHROME_OPTIONS

  Capybara.default_max_wait_time = 5

  setup { @text = Text.create!(body: "<p>Tekst.</p>") }

  def open_editor(body = nil)
    @text.update!(body: body) if body
    visit edit_text_path(@text)
    find("#editor [contenteditable]").click
  end

  # A new inline formula from the toolbar, its LaTeX panel open.
  def insert_inline_formula
    find("#editor lexxy-toolbar button[name='lexxy-math-inline']").click
    find("#editor .lexxy-math-inline--empty").click
    assert_selector "lexxy-math-editor:not([hidden]) lexxy-math-symbols"
  end

  def insert_block_formula
    find("#editor lexxy-toolbar button[name='lexxy-math-block']").click
    assert_selector "lexxy-math-editor:not([hidden]) lexxy-math-symbols"
  end

  # The LaTeX input, shown first: it is hidden by default ("Show code").
  def latex_input
    show_code
    find("lexxy-math-editor .lexxy-math-editor__input")
  end

  def show_code
    panel = find("lexxy-math-editor:not([hidden])")
    panel.find(".lexxy-math-symbols__code").click if panel["data-code"] == "hidden"
    assert_selector "lexxy-math-editor[data-code='shown']"
  end

  def palette
    find("lexxy-math-editor lexxy-math-symbols")
  end

  def choose_tab(label)
    palette.find(".lexxy-math-symbols__tab[aria-label='#{label}']").click
  end

  # The palette's button for a catalog entry, by the LaTeX it inserts.
  def item(insert)
    palette.find(".lexxy-math-symbols__item") { |button| button["data-insert"] == insert }
  end

  def choose(insert)
    item(insert).click
  end

  # Keys to whatever has the focus, as a person types them (no element
  # is clicked or focused first). An array is a chord: [ :control, :end ].
  def press(*keys)
    action = page.driver.browser.action
    keys.each do |key|
      if key.is_a?(Array)
        *modifiers, last = key
        modifiers.each { |modifier| action.key_down(modifier) }
        action.send_keys(last)
        modifiers.reverse_each { |modifier| action.key_up(modifier) }
      else
        action.send_keys(key)
      end
    end
    action.perform
  end

  # Waits until the element under `selector` has the focus.
  def assert_focused(selector, **options)
    assert_selector "#{selector}:focus", **options
  end

  def assert_item_focused(insert)
    assert_selector("lexxy-math-symbols .lexxy-math-symbols__item:focus") { |button| button["data-insert"] == insert }
  end

  # Closes the panel as a person does (Ctrl+Enter), so the formula is stored.
  def close_panel
    latex_input.send_keys([ :control, :enter ])
    assert_no_selector "lexxy-math-editor:not([hidden])"
  end

  # KaTeX's stylesheet and fonts, which lexxy-math links from a CDN the tests
  # cannot reach: for the tests that measure where KaTeX draws things. From
  # the katex package (the version lexxy-math bundles), the fonts inlined.
  def katex_css
    @katex_css ||= begin
      dist = File.expand_path("../node_modules/katex/dist", __dir__)
      File.read(File.join(dist, "katex.min.css")).gsub(/src:url\(fonts\/([\w-]+)\.woff2\)[^;}]*/) do
        font = [ File.binread(File.join(dist, "fonts", "#{$1}.woff2")) ].pack("m0")
        %(src:url(data:font/woff2;base64,#{font}) format("woff2"))
      end
    end
  end

  def load_katex_css
    evaluate_async_script(<<~JS, katex_css)
      const [css, done] = arguments;
      if (!document.getElementById("katex-css")) {
        const style = document.createElement("style");
        style.id = "katex-css";
        style.textContent = css;
        document.head.append(style);
      }
      Promise.all(["KaTeX_Main", "KaTeX_Math", "KaTeX_Size1", "KaTeX_AMS"].flatMap((family) =>
        ["normal", "italic"].map((style) => document.fonts.load(`${style} 20px ${family}`, "1x")),
      )).then(() => document.fonts.ready).then(() => done(true));
    JS
  end

  def save
    click_button "Zapisz"
    assert_text "Zapisano."
    @text.reload.body
  end
end
