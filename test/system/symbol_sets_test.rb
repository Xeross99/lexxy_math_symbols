require "application_system_test_case"

# Symbol sets: a Lexxy preset's `mathSymbols` (or the editor's `math-symbols`
# attribute) shows only some of the catalog, in the tabs, the search and the
# recent list. The presets are in the dummy's application.js; ?admin=1 adds a
# second editor (#admin) with no set on the same page.
class SymbolSetsTest < ApplicationSystemTestCase
  def visit_with(**params)
    visit edit_text_path(@text, **params)
    find("#editor [contenteditable]").click
  end

  def open_admin_formula
    find("#admin [contenteditable='true']").click
    find("#admin lexxy-toolbar button[name='lexxy-math-inline']").click
    find("#admin .lexxy-math-inline--empty").click
    assert_selector "#admin lexxy-math-editor:not([hidden]) lexxy-math-symbols"
  end

  def search_field
    palette.find(".lexxy-math-symbols__search")
  end

  def tab_labels
    palette.all(".lexxy-math-symbols__tab", visible: :all).map { |tab| tab["aria-label"] }
  end

  def shown_inserts
    palette.all(".lexxy-math-symbols__item").map { |button| button["data-insert"] }
  end

  def search_for(query)
    search_field.set(query)
    assert_selector ".lexxy-math-symbols__heading", text: "Wyniki:"
    shown_inserts
  end

  test "a pupil's set and the admin's whole catalog on one page; the saved HTML is lexxy-math's" do
    visit_with(preset: "uczen", admin: 1)
    insert_inline_formula
    assert_equal [ "Ostatnio użyte", "Ułamki, potęgi, pierwiastki", "Relacje", "Dla ucznia" ], tab_labels
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Ułamki, potęgi, pierwiastki']"
    end

    choose_tab "Dla ucznia"
    assert_selector ".lexxy-math-symbols__heading", text: "Dla ucznia"
    # \le is \leq's alias and \frac names \frac{}{}, both in the set's
    # categories; \left( \right) is written without its ‸; \dfrac{}{} is
    # shown although the catalog keeps it for the search.
    assert_equal [ '\pi', '\left( ‸ \right)', '\dfrac{}{}' ], shown_inserts
    choose '\pi'
    close_panel

    open_admin_formula
    assert_selector "#admin lexxy-math-symbols .lexxy-math-symbols__tab", count: 19
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Podstawowe']"
      assert_selector ".lexxy-math-symbols__search"
    end
    choose '\alpha'
    close_panel

    body = save
    assert_includes body, 'data-math="\pi"'
    assert_includes body, %(<span class="math-inline")
    refute_includes body, "lexxy-math-symbols"
  end

  test "the search finds only the set's entries, and Enter inserts nothing it does not have" do
    visit_with(preset: "uczen")
    insert_inline_formula
    assert_empty search_for("alfa")
    assert_selector ".lexxy-math-symbols__heading", text: "Wyniki: 0"
    assert_selector ".lexxy-math-symbols__empty", text: "Nic nie znaleziono."
    search_field.send_keys(:enter)
    assert_equal "", latex_input.value

    results = search_for("ułamek")
    assert_includes results, '\frac{}{}'
    search_field.send_keys(:enter)
    assert_equal '\frac{}{}', latex_input.value
  end

  test "an entry of 'basic' is found by the search though the catalog files it under another category" do
    visit_with(preset: "podstawy")
    insert_inline_formula
    assert_equal [ "Ostatnio użyte", "Podstawowe" ], tab_labels

    results = search_for("ułamek")
    assert_includes results, '\frac{}{}'
    refute_includes results, '\cfrac{}{}'
    # A word the whole catalog fits better elsewhere ("granice" is a keyword of
    # entries outside the set) still finds the set's own.
    assert_includes search_for("granice"), '\lim_{}'
  end

  test "a small set keeps its entries for a word that finds many in the catalog" do
    visit_with(preset: "kolory")
    insert_inline_formula
    assert_equal [ '\kaGreen{}' ], search_for("kolor")
    assert_equal [ '\pi' ], search_for("pi")
  end

  test "the admin's recent symbols never show in a pupil's palette, nor the pupil's in the admin's" do
    visit_with(preset: "uczen", admin: 1)
    open_admin_formula
    choose '\alpha'
    close_panel

    insert_inline_formula
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Ułamki, potęgi, pierwiastki']"
    end
    choose_tab "Ostatnio użyte"
    assert_selector ".lexxy-math-symbols__empty", text: "Tu pojawią się użyte symbole."
    choose_tab "Relacje"
    choose '\leq'
    close_panel

    insert_inline_formula
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Ostatnio użyte']"
    end
    assert_equal [ '\leq' ], shown_inserts
    close_panel

    open_admin_formula
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Ostatnio użyte']"
    end
    assert_equal [ '\alpha' ], shown_inserts
  end

  test "a set without 'basic' starts at its first tab, and the arrows go round its tabs only" do
    visit_with(preset: "relacje")
    insert_inline_formula
    assert_equal [ "Ostatnio użyte", "Relacje", "Strzałki" ], tab_labels
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Relacje']"
      assert_selector ".lexxy-math-symbols__heading", text: "Relacje"
    end

    # A click on the palette never takes the focus (the LaTeX input keeps it).
    execute_script("arguments[0].focus()", palette.find(".lexxy-math-symbols__tab[aria-label='Relacje']"))
    press :right
    assert_focused ".lexxy-math-symbols__tab[aria-label='Strzałki']"
    press :right
    assert_focused ".lexxy-math-symbols__tab[aria-label='Ostatnio użyte']"
    press :left
    assert_focused ".lexxy-math-symbols__tab[aria-label='Strzałki']"
    press :home
    assert_focused ".lexxy-math-symbols__tab[aria-label='Ostatnio użyte']"
    press :end
    assert_focused ".lexxy-math-symbols__tab[aria-label='Strzałki']"
    assert_selector ".lexxy-math-symbols__heading", text: "Strzałki"
  end

  test "with one tab the tab bar goes, the heading stays" do
    visit_with(preset: "greckie")
    insert_inline_formula
    within(palette) do
      assert_no_selector ".lexxy-math-symbols__tabs"
      assert_selector ".lexxy-math-symbols__tabs", visible: :hidden
      assert_selector ".lexxy-math-symbols__heading", text: "Litery greckie"
      assert_selector ".lexxy-math-symbols__search"
    end
    assert_equal [ "Litery greckie" ], tab_labels
    choose '\alpha'
    assert_equal '\alpha', latex_input.value
  end

  test "symbols alone, matched by alias, without ‸ and by the command, in one tab; no search" do
    visit_with(preset: "wybrane")
    insert_inline_formula
    assert_equal [ "Ostatnio użyte", "Wybrane symbole" ], tab_labels
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Wybrane symbole']"
      assert_no_selector ".lexxy-math-symbols__search"
    end
    assert_equal [ '\leq', '\left( ‸ \right)', '\sqrt{}', '\sum_{}^{}' ], shown_inserts

    # ↑ from the first row would go to the search: there is none.
    execute_script("arguments[0].focus()", item('\leq'))
    press :up
    assert_item_focused '\leq'
  end

  test "an unknown category or symbol is warned about once, the rest of the set works" do
    visit edit_text_path(@text, preset: "bledy")
    execute_script(<<~JS)
      window.warnings = [];
      const warn = console.warn;
      console.warn = (...args) => { window.warnings.push(args.join(" ")); warn(...args); };
    JS
    find("#editor [contenteditable]").click
    insert_inline_formula
    assert_equal [ "Ostatnio użyte", "Podstawowe" ], tab_labels
    choose '\pi'
    close_panel
    insert_inline_formula

    warnings = evaluate_script("window.warnings")
    assert_equal 1, warnings.size, warnings.inspect
    assert_includes warnings.first, '"nieznana"'
    assert_includes warnings.first, '\\\\nieistnieje'
  end

  # As after a Turbo morph that gives the editor another preset: the next
  # opening reads the set again, its tabs replace the old ones and the tab
  # shown last (not in the new set) is forgotten.
  test "each opening reads the set again" do
    visit_with(preset: "uczen")
    insert_inline_formula
    choose_tab "Relacje"
    close_panel
    execute_script(<<~JS)
      const config = document.querySelector("#editor").config;
      const get = config.get.bind(config);
      config.get = (path) => (path === "mathSymbols" ? { categories: ["arrows", "greek"] } : get(path));
    JS

    insert_inline_formula
    assert_equal [ "Ostatnio użyte", "Strzałki", "Litery greckie" ], tab_labels
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Strzałki']"
      assert_selector ".lexxy-math-symbols__tab[tabindex='0']", count: 1
    end
    assert_empty search_for("ułamek")
  end

  test "the math-symbols attribute gives an editor a set where the default preset has the key" do
    visit_with(math_symbols: { categories: [ "greek", "arrows" ], recent: false }.to_json)
    insert_inline_formula
    assert_equal [ "Litery greckie", "Strzałki" ], tab_labels
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Litery greckie']"
    end
  end
end
