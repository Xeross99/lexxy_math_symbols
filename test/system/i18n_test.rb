require "application_system_test_case"

# The palette speaks the language of the nearest `lang` up from it (the
# editor's, else the page's): its own locale, else its language's ("en-GB"
# → "en"), else English; with no `lang` at all, Polish. The saved HTML is the
# same in every language.
class I18nTest < ApplicationSystemTestCase
  # `lang` goes on the lexxy-editor, `page_lang` on <html> ("": none at all;
  # by default the dummy's page is Polish).
  def open_editor_in(lang: nil, page_lang: nil)
    visit edit_text_path(@text, **{ lang: lang, page_lang: page_lang }.compact)
    find("#editor [contenteditable]").click
  end

  def search_for(query)
    palette.find(".lexxy-math-symbols__search").set(query)
  end

  def first_result
    palette.first(".lexxy-math-symbols__item")["data-insert"]
  end

  test "with lang=\"en\" on the editor the toolbar, the palette and the empty formulas speak English" do
    open_editor_in(lang: "en")
    assert_selector "#editor lexxy-toolbar button[name='lexxy-math-inline'][title='Insert a formula within the text']"
    assert_selector "#editor lexxy-toolbar button[name='lexxy-math-block'][title='Insert a formula on its own line']"

    find("#editor lexxy-toolbar button[name='lexxy-math-inline']").click
    assert_selector "#editor .lexxy-math-inline--empty", text: "Click to write a formula"
    find("#editor .lexxy-math-inline").click
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Basics']"
      assert_selector ".lexxy-math-symbols__heading", text: "Basics"
      assert_selector ".lexxy-math-symbols__tab[aria-label='Recently used'][title='Recently used']"
      assert_selector ".lexxy-math-symbols__tab[aria-label='Greek letters']"
      assert_selector ".lexxy-math-symbols__search[placeholder='Search: square root, fraction, alpha…'][aria-label='Search symbols']"
      assert_no_selector ".lexxy-math-symbols__tab[aria-label='Podstawowe']"
    end
    assert_equal "square root, \\sqrt{}", item('\sqrt{}')["aria-label"]

    search_for("fraction")
    assert_equal '\frac{}{}', first_result
    assert_selector ".lexxy-math-symbols__grid[aria-label='Search results']"
    assert_selector ".lexxy-math-symbols__heading", text: /\A\d+ results?\z/
    search_for("integral")
    assert_equal '\int', first_result
    search_for("ułamek")
    assert_selector ".lexxy-math-symbols__empty", text: "Nothing found."
    search_for('\frac')
    assert_equal '\frac{}{}', first_result

    latex_input.send_keys(:escape)
    insert_block_formula
    assert_selector "#editor .lexxy-math-block__preview--empty", text: "Click to write a formula or pick a symbol"
  end

  test "in English a system of equations and a piecewise function are found by their words" do
    open_editor_in(lang: "en")
    insert_inline_formula
    search_for("system")
    assert_equal '\begin{cases} ‸ \\\\ \end{cases}', first_result
    search_for("piecewise")
    assert_equal '\begin{cases} ‸ & \\\\ & \end{cases}', first_result
  end

  test "a count of one is said in the singular" do
    open_editor_in(lang: "en")
    insert_inline_formula
    search_for('\varprojlim')
    assert_selector ".lexxy-math-symbols__heading", exact_text: "1 result"
  end

  test "a language with no locale of its own gets English, a regional one its language's" do
    open_editor_in(lang: "de")
    insert_inline_formula
    assert_selector "lexxy-math-symbols .lexxy-math-symbols__tab[aria-selected='true'][aria-label='Basics']"
    assert_selector "#editor lexxy-toolbar button[name='lexxy-math-inline'][title='Insert a formula within the text']"

    assert_equal %w[en en pl pl en], evaluate_script(<<~JS)
      ["en-GB", "EN", "pl-PL", "", "fr-CA"].map((lang) => window.lexxyMathSymbols.resolveLocale(lang))
    JS
  end

  test "the editor's lang wins over the page's" do
    open_editor_in(lang: "pl", page_lang: "en")
    insert_inline_formula
    assert_selector "lexxy-math-symbols .lexxy-math-symbols__tab[aria-selected='true'][aria-label='Podstawowe']"

    open_editor_in(page_lang: "en")
    insert_inline_formula
    assert_selector "lexxy-math-symbols .lexxy-math-symbols__tab[aria-selected='true'][aria-label='Basics']"
  end

  test "with no lang anywhere the palette stays Polish" do
    open_editor_in(page_lang: "")
    assert_nil evaluate_script("document.documentElement.getAttribute('lang')")
    assert_selector "#editor lexxy-toolbar button[name='lexxy-math-inline'][title='Wstaw wzór w zdaniu']"
    find("#editor lexxy-toolbar button[name='lexxy-math-inline']").click
    assert_selector "#editor .lexxy-math-inline--empty", text: "Kliknij, aby wpisać wzór"
    find("#editor .lexxy-math-inline").click
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Podstawowe']"
      assert_selector ".lexxy-math-symbols__search[aria-label='Szukaj symbolu']"
    end
    search_for("ułamek")
    assert_equal '\frac{}{}', first_result
    assert_selector ".lexxy-math-symbols__heading", text: "Wyniki:"
  end

  test "the language is read again each time the panel opens" do
    open_editor_in
    insert_inline_formula
    assert_selector "lexxy-math-symbols .lexxy-math-symbols__tab[aria-label='Podstawowe']"
    assert_match(/\Apierwiastek[^,]*, \\sqrt\{\}\z/, item('\sqrt{}')["aria-label"])
    latex_input.send_keys("x")
    close_panel

    execute_script("document.querySelector('#editor').lang = 'en'")
    find("#editor .lexxy-math-inline").click
    assert_selector "lexxy-math-editor:not([hidden]) lexxy-math-symbols .lexxy-math-symbols__tab[aria-label='Basics']"
    assert_equal "square root, \\sqrt{}", item('\sqrt{}')["aria-label"]
  end

  test "the saved HTML is the same in every language" do
    bodies = [ { lang: "en" }, { page_lang: "" }, {} ].map do |where|
      @text.update!(body: "<p>Tekst.</p>")
      open_editor_in(**where)
      insert_inline_formula
      choose '\frac{}{}'
      latex_input.send_keys("1")
      close_panel
      find("#editor lexxy-toolbar button[name='lexxy-math-inline']").click
      save
    end
    assert_equal 1, bodies.uniq.size, bodies.inspect
    assert_includes bodies.first, 'data-math="\frac{1}{}"'
  end

  test "registerLocale adds a language; what it leaves out comes in English" do
    open_editor_in(lang: "de-AT")
    execute_script(<<~JS)
      window.lexxyMathSymbols.registerLocale("de", {
        strings: { searchPlaceholder: "Suchen: Wurzel, Bruch…" },
        categories: { basic: "Grundlagen" },
        labels: { "\\\\frac{}{}": "Bruch" },
        keywords: { "\\\\frac{}{}": "Bruch Division" },
      });
    JS
    insert_inline_formula
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Grundlagen']"
      assert_selector ".lexxy-math-symbols__tab[aria-label='Greek letters']"
      assert_selector ".lexxy-math-symbols__search[placeholder='Suchen: Wurzel, Bruch…'][aria-label='Search symbols']"
    end
    assert_equal "Bruch, \\frac{}{}", item('\frac{}{}')["aria-label"]
    # No name in this language: the command alone, never the Polish or English one.
    assert_equal "\\beta", item('\beta')["aria-label"]
    search_for("bruch")
    assert_equal '\frac{}{}', first_result
  end

  test "every English label and keyword belongs to an entry of the catalog" do
    open_editor_in
    stray = evaluate_script(<<~JS)
      (() => {
        const { ITEMS, localeData } = window.lexxyMathSymbols;
        const inserts = new Set(ITEMS.map((item) => item.insert));
        const { labels, keywords } = localeData("en");
        return [...Object.keys(labels), ...Object.keys(keywords)].filter((insert) => !inserts.has(insert));
      })()
    JS
    assert_empty stray
  end
end
