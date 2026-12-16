require "application_system_test_case"

# The switches at the top of the dummy's page (for trying the palette by hand
# with bin/dev): the secondary-school symbol set and the editor's language.
class DevSwitchesTest < ApplicationSystemTestCase
  # Opens the dropdown `menu` of the top bar and follows its link `option`.
  def pick(menu, option)
    find("#switches details[data-key='#{menu}'] summary").click
    within("#switches details[data-key='#{menu}'][open]") { click_link option }
  end

  # The dropdown's button names its current value.
  def assert_current(menu, option)
    assert_selector "#switches details[data-key='#{menu}'] summary", text: option
    assert_selector "#switches details[data-key='#{menu}'] a[aria-current]", text: option, visible: :all
  end

  def tabs
    palette.all(".lexxy-math-symbols__tab", visible: :all).map { |tab| tab["aria-label"] }
  end

  test "Liceum i technikum: Podstawowe and the school extras only, nothing from university" do
    visit edit_text_path(@text)
    pick :level, "Liceum i technikum"
    assert_current :level, "Liceum i technikum"
    find("#editor [contenteditable]").click
    insert_block_formula

    assert_equal [ "Podstawowe", "Liceum i technikum" ], tabs.compact.reject { |label| label.match?(/ostatni/i) }
    choose_tab "Liceum i technikum"
    assert item('\binom{}{}')
    assert item('\mathbb{N}')

    # The search stays inside the set: no integrals beyond \int, no \aleph.
    palette.find(".lexxy-math-symbols__search").set("aleph")
    assert_selector ".lexxy-math-symbols__empty"
    assert_not palette.all(".lexxy-math-symbols__item").any? { |button| button["data-insert"] == '\aleph' }
    palette.find(".lexxy-math-symbols__search").set("dwumian")
    assert item('\binom{}{}')
  end

  test "a dropdown opens on its button, closes on Escape and on a click outside, one at a time" do
    visit edit_text_path(@text)
    find("#switches details[data-key='level'] summary").click
    assert_selector "#switches details[data-key='level'][open] a", text: "Liceum i technikum"
    find("#switches details[data-key='lang'] summary").click
    assert_selector "#switches details[open]", count: 1
    assert_selector "#switches details[data-key='lang'][open]"
    press :escape
    assert_no_selector "#switches details[open]"
    assert_focused "#switches details[data-key='lang'] summary"
    find("#switches details[data-key='level'] summary").click
    find("h1").click
    assert_no_selector "#switches details[open]"
  end

  test "English: the palette speaks English, and both switches survive saving" do
    visit edit_text_path(@text, level: "liceum")
    pick :lang, "English"
    assert_selector "#editor[lang='en'][preset='liceum_en']"
    find("#editor [contenteditable]").click
    insert_block_formula
    assert_includes tabs, "Secondary school"
    assert_selector ".lexxy-math-symbols__code", exact_text: "Show code"
    close_panel
    save
    # The bar speaks English too.
    assert_current :lang, "English"
    assert_current :level, "Secondary school"
    assert_selector "#switches summary", text: "Language:"
    assert_no_text "Liceum i technikum"

    pick :level, "All"
    pick :lang, "Polski"
    assert_selector "#editor:not([lang]):not([preset])"
    find("#editor [contenteditable]").click
    insert_block_formula
    assert_includes tabs, "Podstawowe"
    # "Show code" was chosen before saving, and is remembered.
    assert_selector ".lexxy-math-symbols__code", exact_text: "Ukryj kod"
  end

  test "on the right: the saved HTML, one block a line, the formulas coloured, updated as the text changes" do
    # The formula's own element is contenteditable="false": the editor's root is the "true" one.
    @text.update!(body: '<p>Pole to <span class="math-inline" data-math="\pi r^2">$\pi r^2$</span>.</p><ul><li>a</li></ul>')
    visit edit_text_path(@text)
    code = find("#code-html")
    assert_equal [ "<p>Pole to <span class=\"math-inline\" data-math=\"\\pi r^2\">$\\pi r^2$</span>.</p>",
      "<ul>", "  <li value=\"1\">a</li>", "</ul>" ], code.text.lines.map(&:chomp).reject(&:blank?)
    assert_selector "#code-html .hl-math", text: '"\pi r^2"'
    assert_selector "#code-html .hl-tag", text: "span"
    assert_no_selector "#code-html script, #code-html p"

    find("#editor [contenteditable='true'] p").click
    press :end, " Nowe"
    assert_selector "#code-html", text: "Nowe"
  end
end
