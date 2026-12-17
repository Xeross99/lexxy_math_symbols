require "application_system_test_case"

# The palette under lexxy-math's LaTeX input: tabs, inserting at the caret,
# templates, search, the recent list, block-only entries.
class PaletteTest < ApplicationSystemTestCase
  test "an inline formula's panel carries the palette: a tab per category, the basic symbols first" do
    open_editor
    insert_inline_formula
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab", count: 19
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Podstawowe']"
      assert_selector ".lexxy-math-symbols__heading", text: "Podstawowe"
    end
    assert_selector "lexxy-math-editor[data-mode='inline']"
  end

  test "a symbol goes in at the caret and is saved in the formula" do
    open_editor
    insert_inline_formula
    choose '\pi'
    latex_input.send_keys(" r^2")
    assert_equal '\pi r^2', latex_input.value
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .katex"

    close_panel
    assert_includes save, 'data-math="\pi r^2"'
  end

  test "a template puts the caret in its first slot and takes the selection" do
    open_editor
    insert_inline_formula
    choose '\frac{}{}'
    latex_input.send_keys("1")
    assert_equal '\frac{1}{}', latex_input.value

    latex_input.send_keys([ :control, "a" ])
    execute_script("arguments[0].select()", latex_input)
    choose '\sqrt{}'
    assert_equal '\sqrt{\frac{1}{}}', latex_input.value

    latex_input.set("")
    choose '\left| ‸ \right|'
    latex_input.send_keys("x")
    assert_equal '\left| x \right|', latex_input.value
  end

  test "a command never runs into the letter after or before it" do
    open_editor
    insert_inline_formula
    latex_input.set("x")
    execute_script("arguments[0].setSelectionRange(0, 0)", latex_input)
    choose '\alpha'
    assert_equal '\alpha x', latex_input.value
  end

  # The browser's own undo of the LaTeX input (Cmd/Ctrl+Z): headless Chrome on
  # a Mac does not deliver the shortcut, so the test asks for the same command.
  test "an insertion from the palette is undone and redone like typing" do
    open_editor
    insert_inline_formula
    choose '\alpha'
    choose '\frac{}{}'
    latex_input.send_keys("1")
    assert_equal '\alpha\frac{1}{}', latex_input.value

    undo = -> { execute_script("arguments[0].focus(); document.execCommand('undo')", latex_input) }
    redo_once = -> { execute_script("arguments[0].focus(); document.execCommand('redo')", latex_input) }
    undo.()
    assert_equal '\alpha\frac{}{}', latex_input.value
    undo.()
    assert_equal '\alpha', latex_input.value
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .katex", text: "α"
    redo_once.()
    assert_equal '\alpha\frac{}{}', latex_input.value
  end

  test "the tabs switch the category" do
    open_editor
    insert_inline_formula
    choose_tab "Litery greckie"
    assert_selector ".lexxy-math-symbols__heading", text: "Litery greckie"
    assert item('\Omega')
    choose_tab "Strzałki"
    assert item('\xrightarrow{}')
  end

  test "the search finds by Polish words and by command; Enter takes the first" do
    open_editor
    insert_inline_formula
    search = palette.find(".lexxy-math-symbols__search")
    search.set("całka ozn")
    assert_selector ".lexxy-math-symbols__heading", text: "Wyniki: 1"
    assert item('\int_{}^{}')
    assert_no_selector ".lexxy-math-symbols__tab[aria-selected='true']"

    search.set("\\lambd")
    assert item('\lambda')
    search.send_keys(:enter)
    assert_equal '\lambda', latex_input.value

    search.set("zzzz")
    assert_selector ".lexxy-math-symbols__empty", text: "Nic nie znaleziono."
    search.send_keys(:escape)
    assert_equal "", search.value
    assert_selector "lexxy-math-editor:not([hidden])"
  end

  def shown_inserts
    palette.all(".lexxy-math-symbols__item").map { |button| button["data-insert"] }
  end

  test "\\dfrac stands right after \\frac in two tabs; \\tfrac and the binomials only in the search" do
    open_editor
    insert_inline_formula
    [ "Podstawowe", "Ułamki, potęgi, pierwiastki" ].each do |tab|
      choose_tab tab
      assert_selector ".lexxy-math-symbols__heading", text: tab
      inserts = shown_inserts
      assert_equal '\dfrac{}{}', inserts[inserts.index('\frac{}{}') + 1], tab
      [ '\tfrac{}{}', '\dbinom{}{}', '\tbinom{}{}' ].each { |insert| assert_not_includes inserts, insert, tab }
    end

    first = ->(query) { evaluate_script("window.lexxyMathSymbols.search(#{query.to_json})[0]?.insert") }
    assert_equal '\frac{}{}', first.("ułamek")
    assert_equal '\dfrac{}{}', first.("duży ułamek")
    all = ->(query) { evaluate_script("window.lexxyMathSymbols.search(#{query.to_json}).map((item) => item.insert)") }
    assert_includes all.("\\tfrac"), '\tfrac{}{}'
    assert_includes all.("\\dbinom"), '\dbinom{}{}'
    assert_includes all.("\\tbinom"), '\tbinom{}{}'

    choose_tab "Podstawowe"
    choose '\dfrac{}{}'
    assert_equal '\dfrac{}{}', latex_input.value
  end

  SYSTEM = '\begin{cases} ‸ \\\\ \end{cases}'
  PIECEWISE = '\begin{cases} ‸ & \\\\ & \end{cases}'

  test "a system of equations is one column in the basic tab; in matrices it comes first, the piecewise function next" do
    open_editor
    insert_block_formula
    choose_tab "Podstawowe"
    assert_includes shown_inserts, SYSTEM
    assert_not_includes shown_inserts, PIECEWISE
    assert_equal "układ równań, \\begin{cases} \\\\ \\end{cases}", item(SYSTEM)["aria-label"]

    choose_tab "Macierze i układy"
    assert_equal [ SYSTEM, PIECEWISE ], shown_inserts.first(2)
    assert_match(/\Afunkcja klamrowa,/, item(PIECEWISE)["aria-label"])

    first = ->(query) { evaluate_script("window.lexxyMathSymbols.search(#{query.to_json})[0]?.insert") }
    assert_equal SYSTEM, first.("układ równań")
    assert_equal PIECEWISE, first.("funkcja klamrowa")
    assert_equal PIECEWISE, first.("przypadki")
  end

  # The README: "one equation per line; Next blank takes you to the next line".
  test "with the code hidden, Ctrl+] and Next blank go from a system's first line to its second; the new line tile adds a third" do
    open_editor
    insert_block_formula
    choose_tab "Podstawowe"
    choose SYSTEM
    assert_selector "lexxy-math-editor[data-code='hidden']"
    press "x", "+", "y", "=", "1", [ :control, "]" ], "x", "-", "y", "=", "3"
    input = find("lexxy-math-editor .lexxy-math-editor__input", visible: :all)
    assert_equal '\begin{cases} x+y=1 \\\\ x-y=3\end{cases}', input.value

    input.execute_script("this.value = arguments[0]; this.dispatchEvent(new Event('input', { bubbles: true }))", '\begin{cases} x+y=1 \\\\ \end{cases}')
    input.execute_script("this.focus(); this.setSelectionRange(19, 19); this.dispatchEvent(new Event('select'))")
    palette.find(".lexxy-math-symbols__next", exact_text: "Następne miejsce →").click
    press "2"
    assert_equal '\begin{cases} x+y=1 \\\\ 2\end{cases}', input.value

    # A third line: the "new line" tile (\\) at the end of the second.
    palette.find(".lexxy-math-symbols__search").set("nowy wiersz")
    input.execute_script("this.focus(); this.setSelectionRange(this.value.indexOf('2') + 1, this.value.indexOf('2') + 1); this.dispatchEvent(new Event('select'))")
    choose "\\\\"
    press "z"
    assert_equal '\begin{cases} x+y=1 \\\\ 2\\\\z\end{cases}', input.value
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview .katex-error"
  end

  test "the symbols used come back first next time" do
    open_editor
    insert_inline_formula
    choose '\infty'
    close_panel

    insert_block_formula
    within(palette) do
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Ostatnio użyte']"
      assert_selector ".lexxy-math-symbols__item", count: 1
    end
    assert item('\infty')
  end

  test "block-only environments are offered in a block formula and dimmed inline" do
    open_editor
    insert_block_formula
    assert_selector "lexxy-math-editor[data-mode='block']"
    choose_tab "Macierze i układy"
    choose '\begin{align*} ‸ \end{align*}'
    latex_input.send_keys("a &= b")
    assert_equal '\begin{align*} a &= b \end{align*}', latex_input.value
    close_panel
    assert_includes save, 'class="math-block"'

    insert_inline_formula
    assert_selector "lexxy-math-editor[data-mode='inline']"
    choose_tab "Macierze i układy"
    assert_equal "true", item('\begin{align*} ‸ \end{align*}')["aria-disabled"]
    assert_selector "lexxy-math-symbols .lexxy-math-symbols__item:not([aria-disabled])"
  end

  test "inline, a block-only entry is not inserted: Enter takes the first one allowed, a click says why" do
    open_editor
    insert_inline_formula
    search = palette.find(".lexxy-math-symbols__search")
    search.set("align")
    item('\begin{align*} ‸ \end{align*}').click
    assert_selector ".lexxy-math-symbols__heading", text: "Działa tylko we wzorze w osobnym wierszu"
    assert_equal "", latex_input.value

    search.set("align")
    search.send_keys(:enter)
    assert_match(/\A\\begin\{aligned\}/, latex_input.value)
    assert_no_match(/\{align\*?\}|alignat/, latex_input.value)
  end

  test "Escape on a palette button closes the panel and keeps the formula" do
    open_editor
    insert_inline_formula
    choose '\pi'
    execute_script("arguments[0].focus()", item('\alpha'))
    item('\alpha').send_keys(:escape)
    assert_no_selector "lexxy-math-editor:not([hidden])"
    assert_includes save, 'data-math="\pi"'
  end

  test "Escape in the search clears it, then closes the panel; Ctrl+Enter there stores the formula" do
    open_editor
    insert_inline_formula
    choose '\pi'
    search = palette.find(".lexxy-math-symbols__search")
    search.set("alfa")
    search.send_keys(:escape)
    assert_equal "", search.value
    assert_selector "lexxy-math-editor:not([hidden])"
    search.click
    search.send_keys(:escape)
    assert_no_selector "lexxy-math-editor:not([hidden])"

    insert_block_formula
    choose_tab "Podstawowe"
    choose '\beta'
    search = palette.find(".lexxy-math-symbols__search")
    search.set("alfa")
    search.send_keys([ :control, :enter ])
    assert_no_selector "lexxy-math-editor:not([hidden])"
    body = save
    assert_includes body, 'data-math="\pi"'
    assert_includes body, "\\beta"
    assert_not_includes body, "alpha"
  end

  test "Enter while an input method composes inserts nothing" do
    open_editor
    insert_inline_formula
    search = palette.find(".lexxy-math-symbols__search")
    search.set("alfa")
    execute_script(<<~JS, search)
      arguments[0].dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }))
    JS
    assert_equal "", latex_input.value
  end

  test "the search ranks the command typed, then exact keywords, then their beginnings, then the category's name" do
    open_editor
    first = ->(query) { evaluate_script("window.lexxyMathSymbols.search(#{query.to_json})[0]?.insert") }
    assert_equal '\in', first.('\in')
    assert_equal '\pi', first.("pi")
    assert_equal '\Pi', first.('\Pi')
    assert_equal '\sum', first.("suma")[0, 4]
    assert_equal '\lim', first.("granica")[0, 4]
    assert_equal '\int', first.("całka")[0, 4]
    assert_equal "^{}", first.("potęga")
    assert_equal '\neq', first.("różne")

    results = ->(query) { evaluate_script("window.lexxyMathSymbols.search(#{query.to_json}).map((item) => item.insert)") }
    # \dotsb only by its category, "Kropki, kąty, figury i inne": found by its whole word, after the keyword's entries.
    assert_operator results.("kąty").index('\dotsb'), :>, results.("kąty").index('\angle')
    # A word that finds nothing is looked for without its last letter.
    assert_includes results.("logarytmy"), '\log'
    # A word that finds something is not: "całka" leaves out "całkowita".
    assert_not_includes results.("całka"), '\lfloor'
  end

  test "entries found only by their category's name come in the catalog's order (commands first), not by their number of keywords" do
    open_editor
    # \oiint: fewer keywords than \iint, later in the catalog.
    execute_script(<<~JS, '\iint', '\oiint')
      const items = window.lexxyMathSymbols.ITEMS;
      items.find((item) => item.insert === arguments[0]).keywords = "jedno dwa trzy cztery";
      items.find((item) => item.insert === arguments[1]).keywords = "";
      window.lexxyMathSymbols.forgetSearchFields();
    JS
    # The entries "sumy" finds by "Sumy i całki" alone, and the catalog's order.
    found, order = evaluate_script(<<~JS)
      (() => {
        const { ITEMS, search } = window.lexxyMathSymbols;
        const byName = search("sumy").filter((item) => !/sum/i.test([item.insert, item.keywords, item.label].join(" ")));
        // The commands first, then the bare Unicode characters (∫ ∑).
        const unicode = (item) => /^[^\\u0000-\\u007f]+$/.test(item.insert);
        const order = ITEMS.filter((item) => byName.includes(item));
        return [byName, [...order.filter((item) => !unicode(item)), ...order.filter(unicode)]].map((list) => list.map((item) => item.insert));
      })()
    JS
    assert_includes found, '\oiint'
    assert_equal order, found
    assert_equal '\sum', evaluate_script('window.lexxyMathSymbols.search("sumy")[0].insert')
  end

  test "on a tie a command comes before its bare Unicode character, whatever their keywords" do
    open_editor
    # The characters with one keyword, their commands with two.
    execute_script(<<~JS, { '\int' => "całka całki", "∫" => "całka", '\sum' => "suma sumy", "∑" => "suma" })
      const items = window.lexxyMathSymbols.ITEMS;
      Object.entries(arguments[0]).forEach(([insert, keywords]) =>
        Object.assign(items.find((item) => item.insert === insert), { keywords, label: "" }));
      window.lexxyMathSymbols.forgetSearchFields();
    JS
    results = ->(query) { evaluate_script("window.lexxyMathSymbols.search(#{query.to_json}).map((item) => item.insert)") }
    assert_operator results.("całka").index('\int'), :<, results.("całka").index("∫")
    assert_operator results.("suma").index('\sum'), :<, results.("suma").index("∑")
    assert_equal '\int', results.("całka").first[0, 4]
    assert_equal '\sum', results.("suma").first[0, 4]
  end

  test "an entry's label names its tile and is searched like its keywords" do
    open_editor
    execute_script(<<~JS, '\binom{}{}')
      window.lexxyMathSymbols.ITEMS.find((item) => item.insert === arguments[0]).label = "symbol Newtona wzorcowy";
      window.lexxyMathSymbols.forgetSearchFields();
    JS
    insert_inline_formula
    choose_tab "Ułamki, potęgi, pierwiastki"
    tile = item('\binom{}{}')
    assert_equal "symbol Newtona wzorcowy, \\binom{}{}", tile["aria-label"]
    assert_equal "symbol Newtona wzorcowy", tile["title"].lines.first.chomp
    assert_includes tile["title"], '\binom{}{}'

    first = ->(query) { evaluate_script("window.lexxyMathSymbols.search(#{query.to_json})[0]?.insert") }
    assert_equal '\binom{}{}', first.("wzorcowy")
    assert_equal '\binom{}{}', first.("wzorc")
  end

  test "a broken recent list in the storage starts the palette at the basic symbols" do
    open_editor
    [ "5", "{}", '"abc"', '["\\nothing-like-this", 7]' ].each do |stored|
      execute_script("localStorage.setItem('lexxy-math-symbols:recent', arguments[0])", stored)
      insert_inline_formula
      assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Podstawowe']"
      assert_selector ".lexxy-math-symbols__item"
      latex_input.send_keys(:escape)
      assert_no_selector "lexxy-math-editor:not([hidden])"
    end

    execute_script("localStorage.setItem('lexxy-math-symbols:recent', '{}')")
    insert_inline_formula
    choose '\pi'
    assert_equal [ '\pi' ], JSON.parse(evaluate_script("localStorage.getItem('lexxy-math-symbols:recent')"))
  end

  test "the panel stays inside the editor next to a formula at the right edge" do
    open_editor("<p>#{"Długi wiersz tekstu " * 4}</p>")
    find("#editor [contenteditable] p").click
    execute_script(<<~JS)
      const paragraph = document.querySelector("#editor [contenteditable] p");
      const range = document.createRange();
      range.selectNodeContents(paragraph);
      range.collapse(false);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    JS
    insert_inline_formula
    right = ->(selector) { evaluate_script("document.querySelector(#{selector.to_json}).getBoundingClientRect().right") }
    assert_operator right.("lexxy-math-editor"), :<=, right.("#editor") + 1

    # A narrower window: the panel moves back inside.
    window = page.driver.browser.manage.window
    window.resize_to(700, 1400)
    assert_selector "lexxy-math-editor:not([hidden])"
    assert_operator right.("lexxy-math-editor"), :<=, right.("#editor") + 1
  ensure
    page.driver.browser.manage.window.resize_to(1400, 1400)
  end

  test "the keyboard alone: Tab to the tabs, the arrows change the category, Tab to the grid, the arrows, Enter inserts" do
    open_editor
    insert_inline_formula
    # Hidden (the code is), but the field that has the focus and the typing.
    assert_focused "lexxy-math-editor[data-code='hidden'] .lexxy-math-editor__input", visible: :all

    # The buttons above the palette first (no empty place: no "next place").
    press :tab
    assert_focused ".lexxy-math-symbols__undo"
    press :tab
    assert_focused ".lexxy-math-symbols__code"
    press :tab
    assert_focused ".lexxy-math-symbols__done"
    press :tab
    assert_focused ".lexxy-math-symbols__search"
    press :tab
    assert_focused ".lexxy-math-symbols__tab[aria-label='Podstawowe'][aria-selected='true']"
    press :arrow_right
    assert_focused ".lexxy-math-symbols__tab[aria-selected='true']"
    second = palette.all(".lexxy-math-symbols__tab")[2]["aria-label"]
    assert_selector ".lexxy-math-symbols__tab[aria-label='#{second}'][aria-selected='true']:focus"
    assert_selector ".lexxy-math-symbols__heading", text: second
    press :arrow_left
    press :arrow_left
    assert_focused ".lexxy-math-symbols__tab[aria-label='Ostatnio użyte']"
    press :arrow_left
    assert_focused ".lexxy-math-symbols__tab:last-child[aria-selected='true']"
    press :home
    assert_focused ".lexxy-math-symbols__tab[aria-label='Ostatnio użyte']"
    assert_equal 1, palette.all(".lexxy-math-symbols__tab[tabindex='0']").size

    # To the Greek letters: one Tab stop in the grid, its first tile.
    press(*[ :arrow_right ] * palette.all(".lexxy-math-symbols__tab").index { |tab| tab["aria-label"] == "Litery greckie" })
    assert_focused ".lexxy-math-symbols__tab[aria-label='Litery greckie']"
    press :tab
    assert_item_focused '\alpha'
    assert_equal 1, palette.all(".lexxy-math-symbols__item[tabindex='0']").size

    press :arrow_right
    assert_item_focused '\beta'
    press :arrow_down
    below = evaluate_script("document.activeElement.getBoundingClientRect().top")
    above = evaluate_script("arguments[0].getBoundingClientRect().top", item('\beta'))
    assert_operator below, :>, above
    press :arrow_up
    assert_item_focused '\beta'
    press :arrow_up
    assert_focused ".lexxy-math-symbols__search"
    press :arrow_down
    assert_item_focused '\alpha'
    press :arrow_right, :enter
    assert_equal '\beta', latex_input.value
    assert_focused "lexxy-math-editor .lexxy-math-editor__input"

    # Tab from the input comes back to the tile just chosen (past undo, code,
    # done, the search and the tabs).
    press :tab, :tab, :tab, :tab, :tab, :tab
    assert_item_focused '\beta'
  end

  test "Home and End go to the ends of the row, with Ctrl of the grid" do
    open_editor
    insert_inline_formula
    choose_tab "Litery greckie"
    execute_script("arguments[0].focus()", item('\beta'))
    row_top = evaluate_script("document.activeElement.getBoundingClientRect().top")
    press :end
    assert_equal row_top, evaluate_script("document.activeElement.getBoundingClientRect().top")
    next_top = evaluate_script("document.activeElement.nextElementSibling.getBoundingClientRect().top")
    assert_operator next_top, :>, row_top
    press :home
    assert_item_focused '\alpha'
    press [ :control, :end ]
    assert_focused ".lexxy-math-symbols__item:last-child"
    press [ :control, :home ]
    assert_item_focused '\alpha'
  end

  test "↓ from the search goes to the first result; Enter there inserts it" do
    open_editor
    insert_inline_formula
    search = palette.find(".lexxy-math-symbols__search")
    search.set("pierwiastek")
    assert_selector ".lexxy-math-symbols__heading", text: "Wyniki:"
    press :arrow_down
    assert_focused ".lexxy-math-symbols__item:first-child[tabindex='0']"
    press :enter
    assert_match(/\A\\sqrt/, latex_input.value)
    assert_focused "lexxy-math-editor .lexxy-math-editor__input"
  end

  test "an inline block-only tile takes the focus; Enter says why nothing went in" do
    open_editor
    insert_inline_formula
    palette.find(".lexxy-math-symbols__search").set("align")
    execute_script("arguments[0].focus()", item('\begin{align*} ‸ \end{align*}'))
    press :enter
    assert_selector ".lexxy-math-symbols__heading", text: "Działa tylko we wzorze w osobnym wierszu"
    assert_equal "", latex_input.value
  end

  test "the tiles are named in Polish with their command; KaTeX's markup is hidden from screen readers" do
    open_editor
    insert_inline_formula
    choose_tab "Ułamki, potęgi, pierwiastki"
    assert_match(/\Apierwiastek[^,]*, \\sqrt\{\}\z/, item('\sqrt{}')["aria-label"])
    labels = palette.all(".lexxy-math-symbols__item").map { |button| [ button["data-insert"], button["aria-label"] ] }
    labels.each { |insert, label| assert label.end_with?(insert.delete("‸").squeeze(" ").strip), label }
    assert_no_selector ".lexxy-math-symbols__item > :not([aria-hidden='true'])"
    assert_no_selector ".lexxy-math-symbols__tab > :not([aria-hidden='true'])"
    assert_equal "Szukaj po polsku: pierwiastek, ułamek, alfa…", palette.find(".lexxy-math-symbols__search")["placeholder"]
  end

  test "tabs, their panel and the search point at each other" do
    open_editor
    insert_inline_formula
    grid = palette.find(".lexxy-math-symbols__grid[role='tabpanel']")
    tabs = palette.all(".lexxy-math-symbols__tab[role='tab']")
    assert_equal 19, tabs.map { |tab| tab["id"] }.uniq.size
    tabs.each { |tab| assert_equal grid["id"], tab["aria-controls"] }
    search = palette.find(".lexxy-math-symbols__search")
    assert_equal grid["id"], search["aria-controls"]
    assert search["aria-label"].present?

    selected = palette.find(".lexxy-math-symbols__tab[aria-selected='true']")
    assert_equal selected["id"], grid["aria-labelledby"]
    choose_tab "Strzałki"
    assert_equal palette.find(".lexxy-math-symbols__tab[aria-label='Strzałki']")["id"], grid["aria-labelledby"]

    search.set("alfa")
    assert_selector ".lexxy-math-symbols__grid[aria-label='Wyniki wyszukiwania']:not([aria-labelledby])"
    search.set("")
    assert_selector ".lexxy-math-symbols__grid:not([aria-label])"
    assert_equal palette.find(".lexxy-math-symbols__tab[aria-label='Strzałki']")["id"], grid["aria-labelledby"]
  end

  test "a tab hovered or focused names itself in the heading for the while; the shown tab is told by its colour alone" do
    open_editor
    insert_inline_formula
    heading = ".lexxy-math-symbols__heading"
    tab = ->(label) { palette.find(".lexxy-math-symbols__tab[aria-label='#{label}']") }
    selected = -> { palette.all(".lexxy-math-symbols__tab[aria-selected='true']").map { |each| each["aria-label"] } }
    stops = -> { palette.all(".lexxy-math-symbols__tab[tabindex='0']").map { |each| each["aria-label"] } }
    assert_selector heading, exact_text: "Podstawowe"
    # No underline: the shown tab has the selected colour, not a bar.
    assert_equal "none", evaluate_script("getComputedStyle(arguments[0]).boxShadow", tab.("Podstawowe"))
    assert_not_equal evaluate_script("getComputedStyle(arguments[0]).backgroundColor", tab.("Strzałki")),
      evaluate_script("getComputedStyle(arguments[0]).backgroundColor", tab.("Podstawowe"))
    assert_equal "none", evaluate_script("getComputedStyle(arguments[0]).transform", tab.("Podstawowe"))

    tab.("Litery greckie").hover
    assert_selector heading, exact_text: "Litery greckie"
    assert_equal "off", find(heading)["aria-live"], "a hover is not read out"
    assert_equal [ "Podstawowe" ], selected.()
    assert_equal [ "Podstawowe" ], stops.()
    assert item('\pi'), "the grid stays the shown tab's"
    palette.find(".lexxy-math-symbols__actions").hover
    assert_selector heading, exact_text: "Podstawowe"
    assert_selector "#{heading}[aria-live='polite']"

    execute_script("arguments[0].focus()", tab.("Strzałki"))
    assert_selector heading, exact_text: "Strzałki"
    assert_equal [ "Podstawowe" ], selected.()
    execute_script("arguments[0].blur()", tab.("Strzałki"))
    assert_selector heading, exact_text: "Podstawowe"

    # The keyboard as before: Tab to the shown tab, the arrows select.
    execute_script("arguments[0].focus()", palette.find(".lexxy-math-symbols__search"))
    press :tab
    assert_focused ".lexxy-math-symbols__tab[aria-label='Podstawowe']"
    assert_selector heading, exact_text: "Podstawowe"
    press :right
    assert_focused ".lexxy-math-symbols__tab[aria-selected='true'][tabindex='0']"
    assert_equal 1, selected.().size
    assert_not_equal "Podstawowe", selected.().first
    assert_selector heading, exact_text: selected.().first

    # A search's results: a tab's name for the while, then the count again.
    palette.find(".lexxy-math-symbols__search").set("alfa")
    assert_selector heading, text: /\AWyniki: \d+\z/
    count = find(heading).text
    tab.("Strzałki").hover
    assert_selector heading, exact_text: "Strzałki"
    palette.find(".lexxy-math-symbols__search").hover
    assert_selector heading, exact_text: count
  end

  # A MutationObserver keeps every text the heading showed, from now on.
  def watch_heading
    execute_script(<<~JS)
      const heading = document.querySelector(".lexxy-math-symbols__heading");
      window.headingTexts = [heading.textContent];
      new MutationObserver(() => window.headingTexts.push(heading.textContent))
        .observe(heading, { childList: true, characterData: true, subtree: true });
    JS
  end

  test "the hovered tab's name stays while the pointer crosses the gap to the next tab; the bar left, the focused tab names itself" do
    open_editor
    insert_inline_formula
    heading = ".lexxy-math-symbols__heading"
    tab = ->(label) { palette.find(".lexxy-math-symbols__tab[aria-label='#{label}']") }
    # Tabs after the shown one (Podstawowe, after "Ostatnio użyte" if any).
    all = palette.all(".lexxy-math-symbols__tab").map { |each| each["aria-label"] }
    shown = palette.find(".lexxy-math-symbols__tab[aria-selected='true']")["aria-label"]
    first = all.index(shown) + 1
    labels = [ shown, *all[first, 4] ]
    assert_selector heading, exact_text: labels[0]
    tab.(labels[1]).hover
    assert_selector heading, exact_text: labels[1]

    # A whole pixel between those two tabs, in the bar.
    gap = evaluate_script(<<~JS, first)
      (() => {
        const tabs = document.querySelectorAll("lexxy-math-symbols .lexxy-math-symbols__tab");
        const [a, b] = [tabs[arguments[0]], tabs[arguments[0] + 1]];
        const one = a.getBoundingClientRect(), two = b.getBoundingClientRect();
        const x = Math.floor(one.right) + 1;
        return { x, y: Math.round((one.top + one.bottom) / 2), between: x > one.right && x < two.left };
      })()
    JS
    assert gap["between"], "a gap between the tabs: #{gap}"
    watch_heading
    page.driver.browser.action.move_to_location(gap["x"], gap["y"]).perform
    sleep 0.1
    tab.(labels[2]).hover
    assert_selector heading, exact_text: labels[2]
    assert_equal [ labels[1], labels[2] ], evaluate_script("window.headingTexts").uniq,
      "never the shown tab's name in between"
    palette.find(".lexxy-math-symbols__actions").hover
    assert_selector heading, exact_text: labels[0]

    # The focus on one tab, the pointer over another: once the pointer leaves
    # the bar, the focused tab's name comes back, not the shown tab's.
    execute_script("arguments[0].focus()", tab.(labels[3]))
    assert_selector heading, exact_text: labels[3]
    tab.(labels[4]).hover
    assert_selector heading, exact_text: labels[4]
    palette.find(".lexxy-math-symbols__actions").hover
    assert_selector heading, exact_text: labels[3]
    execute_script("arguments[0].blur()", tab.(labels[3]))
    assert_selector heading, exact_text: labels[0]
  end

  # Narrowed by hand: in Chrome's fonts every name fits one line of a 320px
  # phone's palette; a host's larger font or a narrower editor wraps them.
  test "on a narrow panel a long tab name hovered stays on one line: the grid never moves" do
    open_editor
    insert_inline_formula
    execute_script("document.querySelector('lexxy-math-symbols').style.width = '200px'")
    heading = ".lexxy-math-symbols__heading"
    longest = palette.all(".lexxy-math-symbols__tab").max_by { |each| each["aria-label"].length }
    placed = -> {
      evaluate_script(<<~JS)
        (() => {
          const heading = document.querySelector(".lexxy-math-symbols__heading").getBoundingClientRect();
          const grid = document.querySelector("lexxy-math-symbols .lexxy-math-symbols__grid").getBoundingClientRect();
          return { heading: heading.height, grid: grid.top };
        })()
      JS
    }
    before = placed.()
    # Unconstrained, the name takes two lines here: the case this is about.
    wraps = evaluate_script(<<~JS, longest["aria-label"])
      (() => {
        const heading = document.querySelector(".lexxy-math-symbols__heading");
        const copy = heading.cloneNode();
        copy.textContent = arguments[0];
        heading.after(copy);
        const tall = copy.getBoundingClientRect().height;
        copy.remove();
        return tall > heading.getBoundingClientRect().height + 2;
      })()
    JS
    assert wraps, "#{longest["aria-label"]} wraps at 200px"
    longest.hover
    assert_selector heading, exact_text: longest["aria-label"]
    during = placed.()
    assert_in_delta before["heading"], during["heading"], 0.5
    assert_in_delta before["grid"], during["grid"], 0.5
    assert evaluate_script("(() => { const h = document.querySelector('.lexxy-math-symbols__heading'); return h.scrollWidth > h.clientWidth; })()"),
      "cut on one line"
    palette.find(".lexxy-math-symbols__search").hover
    assert_selector heading, exact_text: "Podstawowe"
    assert_nil find(heading)["data-peek"]
    assert_in_delta before["grid"], placed.()["grid"], 0.5
  end

  test "\\frac's tile is as large and readable as its neighbours, \\dfrac's tile is another" do
    open_editor
    insert_inline_formula
    load_katex_css
    sizes = evaluate_script(<<~JS)
      (() => {
        const pen = document.createElement("canvas").getContext("2d");
        const glyph = (insert, char) => {
          const button = [...document.querySelectorAll("lexxy-math-symbols .lexxy-math-symbols__item")].find((each) => each.dataset.insert === insert);
          const texts = document.createTreeWalker(button.querySelector(".katex-html"), NodeFilter.SHOW_TEXT);
          for (let text = texts.nextNode(); text; text = texts.nextNode()) {
            if (text.textContent !== char) continue;
            const style = getComputedStyle(text.parentElement);
            pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
            const ink = pen.measureText(char);
            return { font: parseFloat(style.fontSize), ink: ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent };
          }
        };
        const html = (insert) => [...document.querySelectorAll("lexxy-math-symbols .lexxy-math-symbols__item")].find((each) => each.dataset.insert === insert).innerHTML;
        return { b: glyph("\\\\frac{}{}", "b"), x: glyph("\\\\sqrt{}", "x"), same: html("\\\\frac{}{}") === html("\\\\dfrac{}{}") };
      })()
    JS
    assert_in_delta sizes["x"]["font"], sizes["b"]["font"], 0.1, "the letters of a/b at the size of the x of √x: #{sizes}"
    assert_operator sizes["b"]["ink"], :>=, 9, "the b of a/b, in pixels"
    assert_not sizes["same"], "\\frac and \\dfrac tell apart"
  end

  test "on a narrow window (390px) the heading names the tab clicked" do
    open_editor
    insert_inline_formula
    # Narrowed with the panel open (at 390px Lexxy folds the formula buttons
    # into its overflow menu), by emulation: Chrome's window is 500px at least.
    page.driver.browser.execute_cdp("Emulation.setDeviceMetricsOverride", width: 390, height: 844, deviceScaleFactor: 1, mobile: false)
    assert_equal 390, evaluate_script("innerWidth")
    assert_selector "lexxy-math-editor:not([hidden])"
    assert_operator evaluate_script("document.querySelector('lexxy-math-symbols').getBoundingClientRect().width"), :<, 390
    palette.find(".lexxy-math-symbols__tab[aria-label='Strzałki']").click
    assert_selector ".lexxy-math-symbols__heading", exact_text: "Strzałki"
    assert_selector ".lexxy-math-symbols__tab[aria-selected='true'][aria-label='Strzałki']"
    assert item('\xrightarrow{}')
  ensure
    page.driver.browser.execute_cdp("Emulation.clearDeviceMetricsOverride")
  end

  test "the search reads an entry's words again once told to forget them" do
    open_editor
    first = ->(query) { evaluate_script("window.lexxyMathSymbols.search(#{query.to_json})[0]?.insert") }
    assert_nil first.("qwertyuiop")
    execute_script(<<~JS, '\pi')
      window.lexxyMathSymbols.ITEMS.find((item) => item.insert === arguments[0]).keywords = "qwertyuiop";
    JS
    assert_nil first.("qwertyuiop")
    execute_script("window.lexxyMathSymbols.forgetSearchFields()")
    assert_equal '\pi', first.("qwertyuiop")
  end

  def caret
    evaluate_script("arguments[0].selectionStart", latex_input)
  end

  test "Ctrl+] takes the caret to a fraction's denominator; typing there is undone on its own" do
    open_editor
    insert_inline_formula
    choose '\frac{}{}'
    assert_selector ".lexxy-math-symbols__heading", text: "Podstawowe"
    assert_selector ".lexxy-math-symbols__next[aria-keyshortcuts='Control+]'][title*='Ctrl+]']"
    assert_equal "Control+] Control+Shift+]", latex_input["aria-keyshortcuts"]
    press "1", [ :control, "]" ], "2"
    assert_equal '\frac{1}{2}', latex_input.value

    # The caret's move leaves no step of its own in the undo history.
    execute_script("arguments[0].focus(); document.execCommand('undo')", latex_input)
    assert_equal '\frac{1}{}', latex_input.value
    execute_script("arguments[0].focus(); document.execCommand('undo')", latex_input)
    assert_equal '\frac{}{}', latex_input.value

    # Ctrl+Enter still stores the formula.
    latex_input.set('\frac{1}{2}')
    press [ :control, :enter ]
    assert_no_selector "lexxy-math-editor:not([hidden])"
    assert_includes save, 'data-math="\frac{1}{2}"'
  end

  test "Ctrl+] goes round to the root's index of \\sqrt[]{}; with Shift it goes back" do
    open_editor
    insert_inline_formula
    choose_tab "Ułamki, potęgi, pierwiastki"
    choose '\sqrt[]{}'
    press "x", [ :control, "]" ], "3"
    assert_equal '\sqrt[3]{x}', latex_input.value

    latex_input.set('\sqrt[]{}')
    execute_script("arguments[0].setSelectionRange(9, 9)", latex_input)
    press [ :control, :shift, "]" ]
    assert_equal 8, caret
    press [ :control, :shift, "]" ]
    assert_equal 6, caret
  end

  test "Ctrl+] walks the cells of a matrix" do
    open_editor
    insert_block_formula
    choose_tab "Macierze i układy"
    choose '\begin{pmatrix} ‸ & \\\\ & \end{pmatrix}'
    press "a", [ :control, "]" ], "b", [ :control, "]" ], "c", [ :control, "]" ], "d"
    assert_equal '\begin{pmatrix} a & b\\\\ c& d\end{pmatrix}', latex_input.value
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .katex"
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview .katex-error"
  end

  test "with no empty place Ctrl+] changes nothing; Tab and Escape do what they did" do
    open_editor
    insert_inline_formula
    choose_tab "Podstawowe"
    choose '\pi'
    assert_selector ".lexxy-math-symbols__heading", text: "Podstawowe"
    press [ :control, "]" ]
    assert_equal '\pi', latex_input.value
    assert_equal 3, caret

    # A template with one place: nowhere else to go.
    choose "^{}"
    assert_selector ".lexxy-math-symbols__next[hidden]", visible: false
    press "2", [ :control, "]" ]
    assert_equal '\pi^{2}', latex_input.value
    assert_equal 6, caret

    press :tab
    assert_focused ".lexxy-math-symbols__undo"
    press [ :shift, :tab ]
    assert_focused "lexxy-math-editor .lexxy-math-editor__input"
    press :escape
    assert_no_selector "lexxy-math-editor:not([hidden])"
    assert_includes save, 'data-math="\pi^{2}"'
  end

  test "the buttons sit above the search, in the panel's order: undo, next place, code, done" do
    open_editor
    insert_inline_formula
    order = evaluate_script(<<~JS)
      [...document.querySelector("lexxy-math-symbols").children].map((child) => child.className)
    JS
    assert_equal %w[lexxy-math-symbols__actions lexxy-math-symbols__help lexxy-math-symbols__search], order.first(3)
    within(palette) do
      assert_equal %w[lexxy-math-symbols__undo lexxy-math-symbols__next lexxy-math-symbols__code lexxy-math-symbols__done],
        all(".lexxy-math-symbols__actions button", visible: :all).map { |button| button[:class] }
      assert_selector ".lexxy-math-symbols__actions button[type='button']", count: 4, visible: :all
      assert_selector ".lexxy-math-symbols__done[title='Zapisz wzór i zamknij (Esc)']", exact_text: "Gotowe"
      assert_selector ".lexxy-math-symbols__undo[title='Cofnij ostatnią zmianę']", exact_text: "Cofnij"
    end
  end

  test "Done stores the formula and closes the panel; an empty one is removed, as on Escape" do
    open_editor
    insert_inline_formula
    choose '\pi'
    palette.find(".lexxy-math-symbols__done").click
    assert_no_selector "lexxy-math-editor:not([hidden])"
    assert_includes save, 'data-math="\pi"'

    insert_inline_formula
    palette.find(".lexxy-math-symbols__done").click
    assert_no_selector "lexxy-math-editor:not([hidden])"
    insert_block_formula
    palette.find(".lexxy-math-symbols__done").click
    assert_no_selector "lexxy-math-editor:not([hidden])"
    body = save
    assert_equal 1, body.scan("data-math=").size
    assert_not_includes body, "math-block"
  end

  test "a press on a button above leaves the caret in the LaTeX input" do
    open_editor
    insert_inline_formula
    latex_input.set("ab")
    execute_script("arguments[0].setSelectionRange(1, 1)", latex_input)
    prevented = evaluate_script(<<~JS)
      ["undo", "next", "done"].map((name) => {
        const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
        document.querySelector(`.lexxy-math-symbols__${name}`).dispatchEvent(event);
        return event.defaultPrevented;
      })
    JS
    assert_equal [ true, true, true ], prevented
    assert_selector "lexxy-math-editor:not([hidden])"
    assert_focused "lexxy-math-editor .lexxy-math-editor__input"
    assert_equal 1, caret
  end

  test "Undo takes back the last insert, no further than the panel's opening" do
    open_editor
    insert_inline_formula
    undo = palette.find(".lexxy-math-symbols__undo")
    assert_equal "true", undo["aria-disabled"]
    choose '\alpha'
    choose '\frac{}{}'
    assert_nil undo["aria-disabled"]
    undo.click
    assert_equal '\alpha', latex_input.value
    assert_focused "lexxy-math-editor .lexxy-math-editor__input"
    undo.click
    assert_equal "", latex_input.value
    assert_equal "true", undo["aria-disabled"]
    undo.click
    assert_equal "", latex_input.value

    # Typing in the search between: Undo still takes back the formula's step.
    choose '\pi'
    palette.find(".lexxy-math-symbols__search").set("alfa")
    undo.click
    assert_equal "", latex_input.value
    assert_equal "alfa", palette.find(".lexxy-math-symbols__search").value
  end

  test "Next place shows while another place is empty and takes the caret there" do
    open_editor
    insert_inline_formula
    next_place = ".lexxy-math-symbols__next"
    assert_selector "#{next_place}[hidden]", visible: false
    choose '\frac{}{}'
    assert_selector next_place, exact_text: "Następne miejsce →"
    latex_input.send_keys("1", :end)
    assert_equal 10, caret
    palette.find(next_place).click
    assert_equal 9, caret
    assert_focused "lexxy-math-editor .lexxy-math-editor__input"
    latex_input.send_keys("2")
    assert_equal '\frac{1}{2}', latex_input.value
    assert_selector "#{next_place}[hidden]", visible: false
  end

  test "the help line shows until the first symbol goes in, and stays gone" do
    open_editor
    insert_inline_formula
    assert_selector ".lexxy-math-symbols__help", text: "Kliknij symbol albo pisz: tekst trafia do niebieskiego miejsca"
    choose '\pi'
    assert_no_selector ".lexxy-math-symbols__help"
    close_panel

    insert_inline_formula
    assert_no_selector ".lexxy-math-symbols__help"
    close_panel
    visit edit_text_path(@text)
    find("#editor [contenteditable]").click
    insert_block_formula
    assert_no_selector ".lexxy-math-symbols__help"
  end

  test "without storage the help line still goes after the first insert" do
    open_editor
    execute_script(<<~JS)
      Object.defineProperty(window, "localStorage", { get() { throw new Error("no storage") } });
    JS
    insert_inline_formula
    assert_selector ".lexxy-math-symbols__help"
    choose '\pi'
    assert_no_selector ".lexxy-math-symbols__help"
    close_panel
    insert_inline_formula
    assert_no_selector ".lexxy-math-symbols__help"
  end

  test "a block-only tile's title says where it works, as written" do
    open_editor
    insert_inline_formula
    palette.find(".lexxy-math-symbols__search").set("align")
    assert_includes item('\begin{align*} ‸ \end{align*}')["title"].lines.last,
      "Działa tylko we wzorze w osobnym wierszu – wstawisz go przyciskiem „Wstaw wzór w osobnym wierszu” na pasku narzędzi. Ten wzór najpierw zamknij („Gotowe”)"
  end

  test "a category's name finds its entries by a whole word only, where other entries fit the word" do
    open_editor
    results = ->(query) { evaluate_script("window.lexxyMathSymbols.search(#{query.to_json}).map((item) => item.insert)") }
    brackets = results.("nawias")
    assert_operator brackets.size, :<=, 50
    assert_equal [ '\left( ‸ \right)', '\left\{ ‸ \right\}', '\left[ ‸ \right]' ], brackets.first(3)
    angles = results.("kąt")
    assert_operator angles.size, :<=, 12
    assert_equal '\angle', angles.first
    assert_not_includes angles, '\dotsb'
    # The whole word still brings the category, its own entries after.
    assert_operator results.("strzałki").size, :>, 50
    assert_includes results.("sumy"), '\oiint'
    assert_includes results.("potęgi"), '\sqrt{}'
  end

  def preview
    find("lexxy-math-editor .lexxy-math-editor__preview")
  end

  test "the preview shows a template's empty places as squares; the input and the saved formula keep none" do
    open_editor
    insert_inline_formula
    choose '\frac{}{}'
    assert_equal '\frac{}{}', latex_input.value
    within(preview) do
      assert_selector ".katex .lexxy-math-symbols__slot", text: "□", count: 2
      assert_no_selector "[style*='#0a0b']"
    end
    # The caret stays in the numerator.
    assert_equal [ 6, 6 ], evaluate_script("[arguments[0].selectionStart, arguments[0].selectionEnd]", latex_input)

    latex_input.send_keys("1")
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__slot", count: 1
    latex_input.send_keys([ :control, "]" ], "2")
    assert_equal '\frac{1}{2}', latex_input.value
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .katex"
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__slot"

    latex_input.set('\frac{a}{}')
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__slot", count: 1
    close_panel
    body = save
    assert_includes body, 'data-math="\frac{a}{}"'
    assert_not_includes body, "square"
    assert_not_includes body, "lexxy-math-symbols__slot"
  end

  test "a click on a square of the preview puts the caret in its place" do
    open_editor
    insert_block_formula
    latex_input.set('x = \frac{}{}')
    # KaTeX draws the denominator first: the squares go by their number.
    squares = preview.all(".lexxy-math-symbols__slot", count: 2).sort_by { |square| square["data-slot"] }
    assert_equal %w[0 1], squares.map { |square| square["data-slot"] }

    squares.last.click
    assert_focused "lexxy-math-editor .lexxy-math-editor__input"
    assert_equal [ 12, 12 ], evaluate_script("[arguments[0].selectionStart, arguments[0].selectionEnd]", latex_input)
    latex_input.send_keys("2a")
    assert_equal 'x = \frac{}{2a}', latex_input.value
    assert_selector "lexxy-math-editor:not([hidden])"

    preview.find(".lexxy-math-symbols__slot").click
    latex_input.send_keys("-b")
    assert_equal 'x = \frac{-b}{2a}', latex_input.value
  end

  test "a filled place has a light frame; a click there puts the caret at its end" do
    open_editor
    insert_block_formula
    latex_input.set('x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}')
    # The numerator, the root's content, the power's 2 and the denominator.
    frames = preview.all(".lexxy-math-symbols__field", count: 4).sort_by { |frame| frame["data-field"] }
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview [style*='#0a0c']"
    # The power's bare 2 shows its frame only with the caret in it (b^|2):
    # a frame at every power of a long formula is clutter. Its press zone stays.
    border = ->(frame) { evaluate_script("getComputedStyle(arguments[0]).borderTopColor", frame) }
    bare = preview.find(".lexxy-math-symbols__field[data-bare]")
    assert_equal "rgba(0, 0, 0, 0)", border.(bare)
    assert_not_equal "rgba(0, 0, 0, 0)", border.(frames.last), "the denominator's frame shows"
    assert_not_equal "rgba(0, 0, 0, 0)", border.(preview.find(".lexxy-math-symbols__field[data-field='1']")),
      "the root's content keeps its frame: a bare power in it is no frame in a frame"
    at = latex_input.value.index("^2") + 1
    execute_script("arguments[0].setSelectionRange(arguments[1], arguments[1]); arguments[0].dispatchEvent(new Event('select'))", latex_input, at)
    assert_selector "lexxy-math-editor .lexxy-math-symbols__field[data-bare].lexxy-math-symbols--current"
    assert_not_equal "rgba(0, 0, 0, 0)", border.(preview.find(".lexxy-math-symbols__field[data-bare]"))
    execute_script("arguments[0].setSelectionRange(arguments[1], arguments[1]); arguments[0].dispatchEvent(new Event('select'))", latex_input, latex_input.value.length)
    frames = preview.all(".lexxy-math-symbols__field", count: 4).sort_by { |frame| frame["data-field"] }

    # The denominator's frame: the caret goes after "2a".
    page.driver.browser.action.move_to(frames.last.native).click.perform
    assert_focused "lexxy-math-editor .lexxy-math-editor__input"
    assert_equal 35, evaluate_script("arguments[0].selectionStart", latex_input)
    latex_input.send_keys("^2")
    assert_equal 'x = \frac{-b \pm \sqrt{b^2-4ac}}{2a^2}', latex_input.value
    close_panel
    assert_includes save, 'data-math="x = \frac{-b \pm \sqrt{b^2-4ac}}{2a^2}"'
  end

  test "the place the caret is in is marked in the preview" do
    open_editor
    insert_block_formula
    choose '\frac{}{}'
    current = "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols--current"
    # The caret is in the numerator: its square.
    assert_selector "#{current}.lexxy-math-symbols__slot[data-slot='0']"

    # A click on the denominator's square: that one.
    preview.find(".lexxy-math-symbols__slot[data-slot='1']").click
    assert_selector "#{current}.lexxy-math-symbols__slot[data-slot='1']", count: 1

    # Typed there, the place is filled: its frame.
    latex_input.send_keys("2")
    assert_selector "#{current}.lexxy-math-symbols__field", count: 1
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__slot.lexxy-math-symbols--current"

    # Next blank goes back to the numerator's square.
    latex_input.send_keys([ :control, "]" ])
    assert_selector "#{current}.lexxy-math-symbols__slot[data-slot='0']", count: 1
  end

  test "a place with spacing only (\\ , \\quad) is an empty place: a square, and Next blank goes there" do
    open_editor
    insert_block_formula
    latex_input.set('x = \frac{-b}{\ }')
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__slot", count: 1
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__field", count: 1
    preview.find(".lexxy-math-symbols__slot").click
    latex_input.send_keys("2a")
    assert_equal 'x = \frac{-b}{2a\ }', latex_input.value

    latex_input.set('\sqrt{\quad}')
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__slot", count: 1
  end

  test "the LaTeX code is hidden at first: typing goes to the formula, Show code shows it and is remembered" do
    open_editor
    insert_inline_formula
    panel = find("lexxy-math-editor:not([hidden])")
    assert_equal "hidden", panel["data-code"]
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__input", visible: true
    assert_selector ".lexxy-math-symbols__code", exact_text: "Pokaż kod"
    # An empty formula shows one square, where the typing goes.
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__slot.lexxy-math-symbols--current"

    # Typed blind into the hidden field, shown in the preview.
    press "x", "^", "2"
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .katex"
    assert_equal "x^{2}", find("lexxy-math-editor .lexxy-math-editor__input", visible: :all).value

    find(".lexxy-math-symbols__code").click
    assert_equal "shown", panel["data-code"]
    assert_selector "lexxy-math-editor .lexxy-math-editor__input", visible: true
    assert_selector ".lexxy-math-symbols__code", exact_text: "Ukryj kod"
    close_panel
    assert_includes save, 'data-math="x^{2}"'

    # Remembered: the next panel opens with the code.
    visit edit_text_path(@text)
    find("#editor .lexxy-math-inline").click
    assert_selector "lexxy-math-editor[data-code='shown'] .lexxy-math-editor__input", visible: true
  end

  test "a square under KaTeX's layers takes the click too (an empty side of \\above)" do
    open_editor
    insert_block_formula
    latex_input.set('{ 12\above{1pt} }')
    preview.find(".lexxy-math-symbols__slot").click
    latex_input.send_keys("3")
    assert_equal '{ 12\above{1pt} 3}', latex_input.value
  end

  test "the preview's squares fill an environment's empty cells and \\sqrt[]'s index, never another [], and never break the formula" do
    open_editor
    insert_block_formula
    latex = ->(value) { evaluate_script("window.lexxyMathSymbols.previewLatex(#{value.to_json})") }
    assert_nil latex.("x + 1")
    # A script's bare piece is a place, its mark braced so it stays the script.
    assert_equal 'x^{\textcolor{#0a0c00}{2}} + 1', latex.("x^2 + 1")
    assert_nil latex.('\frac{1}{')
    assert_equal '\sqrt[\textcolor{#0a0b00}{\square}]{\textcolor{#0a0b01}{\square}}', latex.('\sqrt[]{}')
    # An optional argument but a root's index takes a size or a name: no square.
    assert_no_match(/0a0b/, latex.('\xrightarrow[]{a}').to_s)
    assert_nil latex.('a \\\\[] b')
    assert_equal '\text{$\textcolor{#0a0b00}{\square}$}', latex.('\text{}')
    assert_nil latex.('\textcolor{}{}')
    assert_equal '\fbox{$\textcolor{#0a0b00}{\square}$}', latex.('\fbox{}')
    # Only the numerator and the denominator: a square elsewhere (a delimiter,
    # a dimension, a style) would break the formula.
    genfrac = latex.('\genfrac{}{}{}{}{}{}')
    assert_equal 2, genfrac.scan('\square').size
    assert_match(/\A\\genfrac\{\}\{\}\{\}\{\}\{\\textcolor/, genfrac)

    latex_input.set('\begin{pmatrix}  &  \\\\  &  \end{pmatrix}')
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__slot", count: 4
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview .katex-error"
  end

  test "lexxy-math's LaTeX input has a placeholder in the editor's language" do
    open_editor
    insert_inline_formula
    assert_equal "Kod LaTeX wzoru – możesz go tu edytować", latex_input["placeholder"]

    visit edit_text_path(@text, lang: "en")
    find("#editor [contenteditable]").click
    insert_inline_formula
    assert_equal "The formula's LaTeX code – you can edit it here", latex_input["placeholder"]
  end

  test "the block-only message shows the block formula button's icon, named for screen readers" do
    open_editor
    insert_inline_formula
    palette.find(".lexxy-math-symbols__search").set("align")
    item('\begin{align*} ‸ \end{align*}').click
    within(palette.find(".lexxy-math-symbols__heading")) do
      assert_text "wstawisz go przyciskiem na pasku narzędzi. Ten wzór najpierw zamknij („Gotowe”)", normalize_ws: true
      icon = find(".lexxy-math-symbols__button-icon[role='img'][aria-label='„Wstaw wzór w osobnym wierszu”']")
      assert icon.has_selector?("svg[aria-hidden='true']")
    end
    toolbar_icon = evaluate_script("document.querySelector(\"#editor button[name='lexxy-math-block'] svg\").outerHTML")
    assert_equal toolbar_icon, evaluate_script("document.querySelector('.lexxy-math-symbols__button-icon svg').outerHTML")
  end

  # On a touch screen the stylesheet makes the tabs one row that scrolls
  # sideways; here the bar is made narrow by hand.
  test "as the panel opens, a scrolling tab bar shows the tab the palette picked, the page stays put" do
    open_editor
    insert_inline_formula
    last = palette.all(".lexxy-math-symbols__tab").last
    last.click
    latex_input.send_keys("x")
    close_panel
    execute_script(<<~JS)
      const bar = document.querySelector(".lexxy-math-symbols__tabs");
      Object.assign(bar.style, { display: "flex", overflowX: "auto", width: "120px" });
      bar.scrollLeft = 0;
    JS
    page_scroll = evaluate_script("window.scrollY")
    find("#editor .lexxy-math-inline").click
    assert_selector "lexxy-math-editor:not([hidden])"
    seen = evaluate_script(<<~JS)
      (() => {
        const bar = document.querySelector(".lexxy-math-symbols__tabs");
        const tab = bar.querySelector("[aria-selected='true']");
        const a = bar.getBoundingClientRect(), b = tab.getBoundingClientRect();
        return { scrolled: bar.scrollLeft, inside: b.left >= a.left - 1 && b.right <= a.right + 1 };
      })()
    JS
    assert_operator seen["scrolled"], :>, 0
    assert seen["inside"]
    assert_equal page_scroll, evaluate_script("window.scrollY")
  end

  # A formula with its code hidden (the default), the caret at `caret`;
  # KaTeX's stylesheet and fonts in, for the tests that measure the preview.
  def hidden_formula(latex, caret: latex.length, block: true)
    open_editor
    block ? insert_block_formula : insert_inline_formula
    load_katex_css
    latex_input.set(latex)
    find(".lexxy-math-symbols__code").click
    assert_selector "lexxy-math-editor[data-code='hidden']"
    put_caret(caret)
  end

  def hidden_input
    find("lexxy-math-editor .lexxy-math-editor__input", visible: :all)
  end

  def put_caret(at)
    execute_script(<<~JS, hidden_input, at)
      arguments[0].focus();
      arguments[0].setSelectionRange(arguments[1], arguments[1]);
      arguments[0].dispatchEvent(new Event("select"));
    JS
  end

  def hidden_caret
    evaluate_script("arguments[0].selectionStart", hidden_input)
  end

  # The caret's bar against the ink of the character drawn right before it,
  # in that character's em: { top, bottom } (how far the bar's ends are from
  # the ink's), its height in pixels, and the character.
  def bar_against_glyph
    sleep 0.05
    evaluate_script(<<~JS)
      (() => {
        const formula = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview .katex-html");
        const caret = formula.querySelector(".lexxy-math-symbols__caret");
        if (!caret) return null;
        const rule = caret.querySelector(".katex-rule") || caret;
        const bar = rule.getBoundingClientRect();
        let glyph = null;
        const texts = document.createTreeWalker(formula, NodeFilter.SHOW_TEXT);
        for (let text = texts.nextNode(); text; text = texts.nextNode()) {
          if (!text.textContent.trim()) continue;
          if (caret.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_PRECEDING) glyph = text;
        }
        const style = getComputedStyle(glyph.parentElement);
        const pen = document.createElement("canvas").getContext("2d");
        pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const ink = pen.measureText(glyph.textContent);
        const range = document.createRange();
        range.selectNodeContents(glyph);
        const box = range.getClientRects()[0];
        const baseline = box.top + ink.fontBoundingBoxAscent;
        const em = parseFloat(style.fontSize);
        return {
          char: glyph.textContent,
          top: (bar.top - (baseline - ink.actualBoundingBoxAscent)) / em,
          bottom: (bar.bottom - (baseline + ink.actualBoundingBoxDescent)) / em,
          height: bar.height,
          drawn: getComputedStyle(rule).boxShadow !== "none",
        };
      })()
    JS
  end

  # The preview is drawn again a frame after the caret moves: measured until
  # the bar is beside `char`, for a second at most.
  def assert_bar_beside(char)
    measured = nil
    20.times do
      measured = bar_against_glyph
      break if measured && measured["char"] == char && [ measured["top"], measured["bottom"] ].all? { |gap| gap.abs <= 0.25 }
    end
    assert measured, "a caret bar"
    assert measured["drawn"], "the stylesheet draws the bar"
    assert_equal char, measured["char"]
    assert_in_delta 0, measured["top"], 0.25, "the bar's top by the top of #{char}: #{measured.inspect}"
    assert_in_delta 0, measured["bottom"], 0.25, "the bar's bottom by the bottom of #{char}: #{measured.inspect}"
    measured
  end

  def formula_width
    evaluate_script("document.querySelector('lexxy-math-editor .lexxy-math-editor__preview .katex-html').getBoundingClientRect().width")
  end

  test "the caret's bar stands on the line beside the character it follows: in text, a cell, a denominator, a power" do
    hidden_formula "r12 + a"
    put_caret(3)
    text = assert_bar_beside("12")

    hidden_formula '\begin{cases}12 & \\\\ & \end{cases}', caret: 15
    assert_bar_beside "12"
    with_bar = formula_width
    put_caret(0)
    sleep 0.1
    assert_in_delta with_bar, formula_width, 0.5, "the bar takes no room"

    hidden_formula '\frac{1}{ab}'
    put_caret(11)
    assert_bar_beside "ab"

    hidden_formula "x^{23}"
    put_caret(5)
    power = assert_bar_beside("23")
    assert_operator power["height"], :<, text["height"], "smaller in a power"

    # Braced with its base before a power, with the power's piece after ^.
    hidden_formula "b^2"
    put_caret(1)
    assert_bar_beside "b"
    put_caret(2)
    sleep 0.2
    assert_equal "b", bar_against_glyph["char"]
  end

  # [left, top, right, bottom] of the frames, by data-field, once the preview
  # drawn again after the last caret move has settled.
  def frames
    sleep 0.2
    evaluate_script(<<~JS)
      (() => Object.fromEntries([...document.querySelectorAll("lexxy-math-editor .lexxy-math-symbols__field")].map((frame) => {
        const box = frame.getBoundingClientRect();
        return [frame.dataset.field, [box.left, box.top, box.right, box.bottom]];
      })))()
    JS
  end

  # [left, top, right, bottom] of the `nth` drawn text `text` of the formula.
  def text_box(text, nth = 0)
    evaluate_script(<<~JS, text, nth)
      (() => {
        const [wanted, nth] = arguments;
        const formula = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview .katex-html");
        const texts = document.createTreeWalker(formula, NodeFilter.SHOW_TEXT);
        const found = [];
        for (let text = texts.nextNode(); text; text = texts.nextNode()) {
          if (text.textContent.trim() === wanted) found.push(text);
        }
        const range = document.createRange();
        range.selectNodeContents(found[nth]);
        const box = range.getBoundingClientRect();
        return [box.left, box.top, box.right, box.bottom];
      })()
    JS
  end

  def assert_frames_around(frame, box, message = nil)
    assert_operator frame[0], :<=, box[0], message
    assert_operator frame[2], :>=, box[2], message
    middle = (box[1] + box[3]) / 2
    assert_operator frame[1], :<, middle, message
    assert_operator frame[3], :>, middle, message
  end

  def overlap?(a, b)
    a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]
  end

  def click_at(x, y)
    origin = evaluate_script("(() => { const box = document.querySelector('lexxy-math-editor .lexxy-math-editor__preview').getBoundingClientRect(); return [box.left, box.top]; })()")
    preview_element = find("lexxy-math-editor .lexxy-math-editor__preview")
    size = evaluate_script("(() => { const box = arguments[0].getBoundingClientRect(); return [box.width, box.height]; })()", preview_element)
    page.driver.browser.action
      .move_to(preview_element.native, (x - origin[0] - size[0] / 2).round, (y - origin[1] - size[1] / 2).round)
      .click.perform
  end

  test "each cell of an environment is a place of its own: a frame round its content, a click puts the caret at its end" do
    latex = '\begin{cases}12 & x-12 \\\\ x & 1233\end{cases}'
    hidden_formula latex, caret: 0
    boxes = frames
    assert_equal %w[0 1 2 3], boxes.keys.sort
    assert_frames_around boxes["0"], text_box("12")
    # KaTeX draws an array column by column.
    assert_frames_around boxes["1"], text_box("x", 1)
    assert_frames_around boxes["1"], text_box("12", 1)
    assert_frames_around boxes["2"], text_box("x")
    assert_frames_around boxes["3"], text_box("1233")
    boxes.values.combination(2).each { |a, b| assert_not overlap?(a, b), "frames #{a} and #{b} overlap" }

    [ [ "0", latex.index("12 &") + 2 ], [ "1", latex.index("x-12") + 4 ], [ "2", latex.index("x & 1233") + 1 ], [ "3", latex.index("1233") + 4 ] ].each do |field, at|
      frame = boxes[field]
      click_at((frame[0] + frame[2]) / 2, (frame[1] + frame[3]) / 2)
      assert_equal at, hidden_caret, "a click on cell #{field}"
      assert_selector "lexxy-math-editor .lexxy-math-symbols__field.lexxy-math-symbols--current", count: 1
      assert_selector "lexxy-math-editor .lexxy-math-symbols__field.lexxy-math-symbols--current[data-field='#{field}']"
    end
  end

  test "a group with \\over has a frame per side; each side is pressed over the fraction's line's width" do
    latex = 'r31 + {1 \over adasdasdasda}'
    hidden_formula latex, caret: latex.index("{1") + 2
    boxes = frames
    assert_equal %w[0 1], boxes.keys.sort, "a numerator and a denominator, no frame round the fraction"
    numerator, denominator = boxes["0"], boxes["1"]
    assert_frames_around numerator, text_box("1")
    assert_operator numerator[2] - numerator[0], :<, (denominator[2] - denominator[0]) / 3
    assert_not overlap?(numerator, denominator)
    current = "lexxy-math-editor .lexxy-math-symbols__field.lexxy-math-symbols--current"
    assert_selector "#{current}[data-field='0']", count: 1

    # Above the line, far left of the "1": the numerator; under it, the denominator.
    click_at(denominator[0] + 4, (numerator[1] + numerator[3]) / 2)
    assert_equal latex.index("{1") + 2, hidden_caret
    put_caret(0)
    click_at(denominator[0] + 4, (denominator[1] + denominator[3]) / 2)
    assert_equal latex.length - 1, hidden_caret
    assert_selector "#{current}[data-field='1']", count: 1

    # \frac too: a press above its line's end goes to the numerator.
    hidden_formula '\frac{1}{adasdasdasda}', caret: 0
    boxes = frames
    click_at(boxes["1"][2] - 4, (boxes["0"][1] + boxes["0"][3]) / 2)
    assert_equal 7, hidden_caret
  end

  test "a saved formula opened again marks the caret's place without a click" do
    @text.update!(body: '<p>Tekst <span class="math-inline" data-math="1 \over ab">1 \over ab</span>.</p>')
    visit edit_text_path(@text)
    load_katex_css
    find("#editor .lexxy-math-inline").click
    assert_selector "lexxy-math-editor:not([hidden])[data-code='hidden']"
    assert_selector "lexxy-math-editor .lexxy-math-symbols__field", count: 2
    assert_selector "lexxy-math-editor .lexxy-math-symbols__field.lexxy-math-symbols--current[data-field='1']", count: 1
  end

  test "a frame stands evenly round what it frames" do
    hidden_formula '\frac{1}{2345}', caret: 0
    frame = frames["1"]
    digits = text_box("2345")
    ink = evaluate_script(<<~JS)
      (() => {
        const formula = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview .katex-html");
        const texts = document.createTreeWalker(formula, NodeFilter.SHOW_TEXT);
        let text;
        for (text = texts.nextNode(); text && text.textContent !== "2345"; text = texts.nextNode());
        const style = getComputedStyle(text.parentElement);
        const pen = document.createElement("canvas").getContext("2d");
        pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const metrics = pen.measureText(text.textContent);
        const range = document.createRange();
        range.selectNodeContents(text);
        const baseline = range.getClientRects()[0].top + metrics.fontBoundingBoxAscent;
        return [baseline - metrics.actualBoundingBoxAscent, baseline + metrics.actualBoundingBoxDescent];
      })()
    JS
    assert_in_delta digits[0] - frame[0], frame[2] - digits[2], 1, "left and right: #{frame} round #{digits}"
    assert_in_delta ink[0] - frame[1], frame[3] - ink[1], 1, "top and bottom: #{frame} round #{ink}"
  end

  test "the empty index of \\sqrt[] is a small square: a click there, and what is typed goes in; saved without it" do
    hidden_formula '\sqrt[]{x}', caret: 0
    # Found again after the preview's redraw a frame after the caret move.
    selector = "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__slot[data-slot='0']"
    sleep 0.2
    sizes = evaluate_script("(() => { const square = document.querySelector(arguments[0]); return [square, square.closest('.katex')].map((element) => parseFloat(getComputedStyle(element).fontSize)); })()", selector)
    assert_operator sizes.first, :<, sizes.last * 0.7, "small, as the index is"
    find(selector).click
    assert_equal 6, hidden_caret
    assert_selector "lexxy-math-editor .lexxy-math-symbols__slot.lexxy-math-symbols--current[data-slot='0']"
    press "3"
    assert_equal '\sqrt[3]{x}', hidden_input.value
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__slot"

    hidden_input.execute_script("this.value = arguments[0]; this.dispatchEvent(new Event('input', { bubbles: true }))", '\sqrt[]{x}')
    put_caret(9)
    press [ :control, "]" ]
    assert_equal 6, hidden_caret
    press "5"
    close_panel
    body = save
    assert_includes body, 'data-math="\sqrt[5]{x}"'
    assert_not_includes body, "square"
  end

  # { real, zone } of each square and frame of the preview, by "slot N" or
  # "field N", as [left, top, right, bottom] (see hitZoneOf), once the preview
  # drawn again after the last caret move has settled: the same zones over
  # several frames and 100ms (at most 3s).
  def hit_zones
    evaluate_async_script(<<~JS)
      const done = arguments[0];
      import("lexxy_math_symbols/palette").then(({ hitZoneOf }) => {
        const measure = () => {
          const preview = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview");
          const edges = (box) => [box.left, box.top, box.right, box.bottom];
          return Object.fromEntries([...preview.querySelectorAll("[data-slot], .lexxy-math-symbols__field")].map((element) => {
            const { real, zone } = hitZoneOf(element);
            const name = element.dataset.slot === undefined ? `field ${element.dataset.field}` : `slot ${element.dataset.slot}`;
            return [name, { real: edges(real), zone: edges(zone) }];
          }));
        };
        const begun = performance.now();
        let last = null, since = begun, frames = 0;
        const step = (now) => {
          const zones = measure();
          const seen = JSON.stringify(zones);
          if (seen !== last) [last, since, frames] = [seen, now, 0];
          else frames += 1;
          if ((frames >= 5 && now - since >= 100) || now - begun > 3000) done(zones);
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    JS
  end

  # The ink's height of the `nth` drawn text `text` of the preview, in pixels.
  def ink_height(text, nth = 0)
    evaluate_script(<<~JS, text, nth)
      (() => {
        const [wanted, nth] = arguments;
        const formula = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview .katex-html");
        const texts = document.createTreeWalker(formula, NodeFilter.SHOW_TEXT);
        const found = [];
        for (let text = texts.nextNode(); text; text = texts.nextNode()) {
          if (text.textContent.trim() === wanted) found.push(text);
        }
        const style = getComputedStyle(found[nth].parentElement);
        const pen = document.createElement("canvas").getContext("2d");
        pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const ink = pen.measureText(found[nth].textContent);
        return ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent;
      })()
    JS
  end

  def preview_annotation
    evaluate_script("document.querySelector('lexxy-math-editor .lexxy-math-editor__preview annotation').textContent")
  end

  # The preview's functions on a group with \over (the formula a renderer hang
  # was first seen at) and on a formula ending in a lone backslash (`\frac`
  # half typed with the code shown), at every caret stop: each returns, and
  # fast. previewStyle threw on the backslash ("Cannot read properties of null").
  test "the preview's functions return at once for a group with \\over and for a trailing backslash" do
    open_editor
    result = evaluate_async_script(<<~JS)
      const done = arguments[0];
      Promise.all([import("lexxy_math_symbols/palette"), import("lexxy-math")]).then(([palette, { renderMath }]) => {
        const started = performance.now();
        const errors = [];
        for (const latex of ["r31 + {1 \\\\over adasdasdasda}", "{1 \\\\over 2a}", "a + \\\\", "\\\\"]) {
          try {
            palette.previewStyle(latex);
            palette.filledPlacesOf(latex);
            for (let at = 0; at <= latex.length; at++) {
              palette.smallAt(latex, at);
              palette.barePieceAt(latex, at);
              palette.caretOf(latex, at, at);
              palette.previewLatex(latex, renderMath, { caret: { from: at, to: at } });
            }
          } catch (error) {
            errors.push(`${latex}: ${error.message}`);
          }
        }
        done({ errors, ms: performance.now() - started });
      });
    JS
    assert_empty result["errors"]
    assert_operator result["ms"], :<, 3000
  end

  # Inline, KaTeX draws a fraction's parts as scripts (a fraction in one as a
  # script's script, 9.7px): the preview draws \frac as \dfrac (previewStyle).
  # Before: the "1" of the inner fraction 6.4px of ink (9.68px font), now 15.5px.
  test "a fraction in a fraction of an inline formula is drawn large in the preview, its places pressed by the rule" do
    latex = '\frac{a\frac{1}{2}}{b}'
    hidden_formula latex, block: false, caret: 0
    assert evaluate_script("document.fonts.check('20px KaTeX_Main')"), "measured in KaTeX's font, not a fallback"
    assert_operator ink_height("1"), :>=, 13
    assert_operator ink_height("2"), :>=, 13
    assert_equal latex, preview_annotation, "MathML's source is the formula's own LaTeX"

    zones = hit_zones
    assert_equal [ "field 0", "field 1", "field 2", "field 3" ], zones.keys.sort
    zones.each_value do |hit|
      left, top, right, bottom = hit["zone"]
      assert_operator right - left, :>=, 23.9
      assert_operator bottom - top, :>=, 23.9
    end

    # The inner denominator: the caret after its "2".
    real = zones["field 2"]["real"]
    click_at((real[0] + real[2]) / 2, (real[1] + real[3]) / 2)
    assert_equal latex.index("{2}") + 2, hidden_caret
    assert_selector "lexxy-math-editor .lexxy-math-symbols__field.lexxy-math-symbols--current[data-field='2']"

    # Left of the inner numerator's frame, in its zone but in the outer
    # numerator's frame: the frame pressed wins over a zone.
    inner, outer = zones["field 1"], zones["field 0"]["real"]
    x = (inner["real"][0] + inner["zone"][0]) / 2
    y = (inner["real"][1] + inner["real"][3]) / 2
    assert_operator x, :>, outer[0]
    click_at(x, y)
    assert_equal latex.index("}}{b") + 1, hidden_caret, "the outer numerator's end"

    # Right of a numerator's frame, in no frame: its zone.
    hidden_formula '\frac{1}{2}', block: false, caret: 0
    real, zone = hit_zones["field 0"].values_at("real", "zone")
    assert_operator zone[2] - real[2], :>, 1
    click_at((real[2] + zone[2]) / 2, (real[1] + real[3]) / 2)
    assert_equal 7, hidden_caret
  end

  # Each frame with the current frame's 2px ring round it, and each fraction's
  # line that is not inside the frame (a numerator's own fraction).
  def frames_and_lines
    hit_zones
    evaluate_script(<<~JS)
      (() => {
        const preview = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview");
        const edges = (box) => [box.left, box.top, box.right, box.bottom];
        const lines = [...preview.querySelectorAll(".frac-line")].map((line) => edges(line.getBoundingClientRect()));
        return [...preview.querySelectorAll(".lexxy-math-symbols__field")].map((frame) => {
          const [left, top, right, bottom] = edges(frame.getBoundingClientRect());
          const inside = (line) => line[0] >= left && line[2] <= right && line[1] >= top && line[3] <= bottom;
          return { field: frame.dataset.field, ring: [left - 2, top - 2, right + 2, bottom + 2], lines: lines.filter((line) => !inside(line)) };
        });
      })()
    JS
  end

  # A frame grown to LEAST covered the short line of a fraction in a
  # numerator (`1` and `2` read as three rows) and its ring the outer line.
  test "a frame and its ring keep off every fraction's line but its own content's, ends included" do
    [ [ '\frac{a\frac{1}{2}}{b}', true ], [ '\frac{a\frac{1}{}}{b}', true ], [ '\frac{a\frac{1}{}}{b}', false ],
      [ '\frac{a\frac{1}{2}}{b}', false ], [ '\frac{1}{2}', true ], [ '\frac{x}{\frac{1}{2}}', true ] ].each do |latex, block|
      hidden_formula latex, block: block, caret: 0
      seen = frames_and_lines
      assert_operator seen.size, :>=, 2, latex
      assert_operator evaluate_script("document.querySelectorAll('lexxy-math-editor .frac-line').length"), :>=, 1
      seen.each do |frame|
        frame["lines"].each do |line|
          air = [ line[0] - 1, line[1] - 1, line[2] + 1, line[3] + 1 ]
          assert_not overlap?(frame["ring"], air), "#{latex} (#{block ? "block" : "inline"}): field #{frame["field"]} #{frame["ring"]} over a line #{line}"
        end
      end
    end
  end

  test "a fraction in a power stays a script's size, its places still pressed" do
    latex = 'x^{\frac{1}{2}}'
    hidden_formula latex, block: false, caret: 0
    assert evaluate_script("document.fonts.check('20px KaTeX_Main')"), "measured in KaTeX's font, not a fallback"
    sizes = evaluate_script(<<~JS)
      (() => {
        const preview = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview");
        const texts = document.createTreeWalker(preview.querySelector(".katex-html"), NodeFilter.SHOW_TEXT);
        const sizes = {};
        for (let text = texts.nextNode(); text; text = texts.nextNode()) {
          if (text.textContent.trim()) sizes[text.textContent] = parseFloat(getComputedStyle(text.parentElement).fontSize);
        }
        return sizes;
      })()
    JS
    assert_operator sizes["1"], :<, sizes["x"] * 0.6, "a script of a script, not a \\dfrac"
    assert_operator sizes["1"], :>=, 11, "the inline preview a fifth larger: #{sizes}"
    real = hit_zones["field 2"]["real"]
    click_at((real[0] + real[2]) / 2, (real[1] + real[3]) / 2)
    assert_equal latex.index("{2}") + 2, hidden_caret
  end

  test "the note under an inline preview keeps its room: at the first fraction the grid stays under the pointer" do
    open_editor
    insert_inline_formula
    assert_selector "lexxy-math-editor[data-code='hidden']"
    load_katex_css
    note = "lexxy-math-editor .lexxy-math-symbols__larger"
    tile = -> { evaluate_script("(() => { const box = document.querySelector('lexxy-math-symbols .lexxy-math-symbols__grid .lexxy-math-symbols__item').getBoundingClientRect(); return [box.left, box.top]; })()") }
    assert_selector note, visible: :hidden
    before = tile.()
    choose '\frac{}{}'
    assert_selector note
    after = tile.()
    assert_in_delta before[0], after[0], 0.5
    assert_in_delta before[1], after[1], 0.5, "the first tile where it was"
    # The help line, said its piece, also keeps its room till the panel opens again.
    assert_no_selector ".lexxy-math-symbols__help"
    assert_selector ".lexxy-math-symbols__help[data-spent]", visible: :hidden
    choose '\frac{}{}'
    assert_equal '\frac{\frac{}{}}{}', hidden_input.value
  end

  test "an inline formula whose preview draws a fraction larger says so under the preview, quietly" do
    note = "lexxy-math-editor .lexxy-math-symbols__larger"
    hidden_formula '\frac{1}{2}', block: false
    assert_selector note, exact_text: "W tekście wzór będzie mniejszy, jak litery obok."
    assert_nil find(note)["aria-live"]
    assert_nil find(note)["role"]
    placed = evaluate_script(<<~JS)
      (() => {
        const note = document.querySelector("lexxy-math-editor .lexxy-math-symbols__larger").getBoundingClientRect();
        const preview = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview").getBoundingClientRect();
        const grid = document.querySelector("lexxy-math-editor .lexxy-math-symbols__grid").getBoundingClientRect();
        return { below: note.top >= preview.bottom - 0.5, above: note.bottom <= grid.top + 0.5 };
      })()
    JS
    assert placed["below"], "under the preview"
    assert placed["above"], "never over the grid"
    # A press on it keeps the caret in the input.
    find(note).click
    assert_focused "lexxy-math-editor .lexxy-math-editor__input", visible: :all

    # The code shown: the preview is no longer the only view.
    find(".lexxy-math-symbols__code").click
    assert_no_selector note
    close_panel

    hidden_formula '\dfrac{1}{2}', block: false
    assert_selector "lexxy-math-editor .lexxy-math-symbols__field"
    assert_no_selector note
    hidden_input.execute_script("this.value = 'x^2'; this.dispatchEvent(new Event('input', { bubbles: true }))")
    assert_no_selector note
    hidden_input.execute_script("this.value = '\\\\frac{1}{2}'; this.dispatchEvent(new Event('input', { bubbles: true }))")
    assert_selector note

    hidden_formula '\frac{1}{2}', block: true
    assert_selector "lexxy-math-editor .lexxy-math-symbols__field"
    assert_no_selector note
  end

  # The caret's bar ({ height, bottom }) and the current place's data-field,
  # once the preview drawn again after the caret moved to `at` has settled.
  def caret_in(at)
    put_caret(at)
    previous = nil
    20.times do
      sleep 0.05
      seen = evaluate_script(<<~JS)
        (() => {
          const preview = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview");
          const caret = preview.querySelector(".katex-html .lexxy-math-symbols__caret");
          const box = caret && (caret.querySelector(".katex-rule") || caret).getBoundingClientRect();
          const current = preview.querySelector(".lexxy-math-symbols__field.lexxy-math-symbols--current");
          return { height: box?.height, bottom: box?.bottom, current: current?.dataset.field ?? null };
        })()
      JS
      return seen if seen == previous && seen["height"]
      previous = seen
    end
    previous
  end

  test "the caret in a power is small and raised, the power its current place; before the power it is on the line" do
    hidden_formula "b^{2}", block: false, caret: 0
    before = caret_in(1)
    assert_nil before["current"], "b|^{2}: no place"
    inside = caret_in(3)
    assert_operator inside["height"], :<, before["height"] * 0.8, "b^{|2}: #{inside} against #{before}"
    assert_operator inside["bottom"], :<, before["bottom"] - 1, "raised"
    assert_equal "0", inside["current"], "the power's frame"
    assert_equal inside, caret_in(4), "b^{2|}"
    assert_nil caret_in(5)["current"], "b^{2}|"

    # Without braces: the 2 is a place too, the caret before it is in it.
    hidden_formula "b^2", block: false, caret: 0
    assert_selector "lexxy-math-editor .lexxy-math-symbols__field[data-field='0']"
    before = caret_in(1)
    assert_nil before["current"], "b|^2"
    inside = caret_in(2)
    assert_operator inside["height"], :<, before["height"] * 0.8, "b^|2: #{inside} against #{before}"
    assert_operator inside["bottom"], :<, before["bottom"] - 1
    assert_equal "0", inside["current"]
    after = caret_in(3)
    assert_nil after["current"], "b^2|: after the power"
    assert_in_delta before["height"], after["height"], 0.5
    assert_in_delta before["bottom"], after["bottom"], 0.5
    # A press on the power's frame: the caret into the power, the one stop in it.
    frame = frames["0"]
    click_at((frame[0] + frame[2]) / 2, (frame[1] + frame[3]) / 2)
    assert_equal 2, hidden_caret
    press "3"
    assert_equal "b^{32}", hidden_input.value, "still a power: b^32 would be b³·2"
  end

  # The press on a bare power's frame puts the caret before its piece
  # (`b^|2`), the one stop inside the power: its end (`b^2|`) is on the line.
  test "what is put right after a power's ^ or an index's _ (b^|2) goes into it with its piece, never onto the line" do
    hidden_formula "b^2", block: false, caret: 0
    frame = frames["0"]
    click_at((frame[0] + frame[2]) / 2, (frame[1] + frame[3]) / 2)
    assert_equal 2, hidden_caret
    assert_selector "lexxy-math-editor .lexxy-math-symbols__field[data-bare].lexxy-math-symbols--current"
    press "3"
    assert_equal "b^{32}", hidden_input.value
    assert_equal 4, hidden_caret, "b^{3|2}: between what was typed and the piece"
    close_panel
    assert_includes save, 'data-math="b^{32}"'

    # Reached with the arrows: x|_1, x_|1.
    @text.update!(body: "<p>Tekst.</p>")
    hidden_formula "x_1", block: false, caret: 0
    press :right, :right
    assert_equal 2, hidden_caret
    press "0"
    assert_equal "x_{01}", hidden_input.value
    close_panel
    assert_includes save, 'data-math="x_{01}"'

    # From the palette, a command before the piece.
    @text.update!(body: "<p>Tekst.</p>")
    hidden_formula "a+b^2", caret: 4
    choose '\alpha'
    assert_equal 'a+b^{\alpha2}', hidden_input.value
    assert_equal 11, hidden_caret
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview .katex-error"

    # Pasted: the same.
    hidden_formula "b^2", caret: 2
    hidden_input.execute_script(<<~JS)
      const data = new DataTransfer();
      data.setData("text/plain", "n");
      this.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertFromPaste", dataTransfer: data, bubbles: true, cancelable: true }));
    JS
    assert_equal "b^{n2}", hidden_input.value

    # Backspace there steps out of the power (b|^2), as in b^{|2}; Delete
    # empties it (b^{|}). Neither leaves a ^ with nothing after it.
    hidden_formula "b^2", caret: 2
    press :backspace
    assert_equal "b^2", hidden_input.value
    assert_equal 1, hidden_caret
    put_caret(2)
    press :delete
    assert_equal "b^{}", hidden_input.value
    assert_equal 3, hidden_caret
  end

  test "a press off every place goes to the nearest one; left of the formula to its start, right of it to its end" do
    latex = 'x + y + \frac{1}{2345}'
    hidden_formula latex, caret: latex.index("{1") + 2
    zones = hit_zones
    denominator = zones["field 1"]
    formula = evaluate_script(<<~JS)
      (() => {
        const boxes = [...document.querySelectorAll("lexxy-math-editor .lexxy-math-editor__preview .katex-html > .katex-base")].map((base) => base.getBoundingClientRect());
        return [Math.min(...boxes.map((box) => box.left)), Math.min(...boxes.map((box) => box.top)), Math.max(...boxes.map((box) => box.right)), Math.max(...boxes.map((box) => box.bottom))];
      })()
    JS

    # Left of the denominator, out of its zone, over the "y +": in it, at its end.
    x = denominator["zone"][0] - 12
    y = (denominator["real"][1] + denominator["real"][3]) / 2
    assert_operator x, :>, formula[0]
    click_at(x, y)
    assert_equal latex.length - 1, hidden_caret
    assert_selector "lexxy-math-editor .lexxy-math-symbols__field.lexxy-math-symbols--current[data-field='1']"

    click_at(formula[0] - 20, (formula[1] + formula[3]) / 2)
    assert_equal 0, hidden_caret
    click_at(formula[2] + 20, (formula[1] + formula[3]) / 2)
    assert_equal latex.length, hidden_caret
  end

  test "the preview's large fractions are never saved" do
    latex = '\frac{a\frac{1}{2}}{b} + \binom{n}{k}'
    hidden_formula latex, block: false, caret: 0
    assert_selector "lexxy-math-editor .lexxy-math-symbols__field"
    close_panel
    body = save
    assert_includes body, %(data-math="#{latex}")
    %w[dfrac dbinom 0a0b 0a0c 0a0d].each { |mark| assert_not_includes body, mark }
  end

  # The formula in the text: an atomic inline box (inline-flex), so lexxy-math's hover background
  # covers the whole fraction; the text's line stays where it was.
  test "an inline formula in the text spans its fraction's height, the text's baseline unmoved" do
    latex = '\frac{a\frac{1}{2}}{b}'
    @text.update!(body: %(<p>Tekst <span class="math-inline" data-math="#{latex}">#{latex}</span> dalej.</p>))
    visit edit_text_path(@text)
    load_katex_css
    measure = <<~JS
      (() => {
        const formula = document.querySelector("#editor .lexxy-math-inline");
        const drawn = formula.querySelector(".katex-html").getBoundingClientRect();
        const own = formula.getBoundingClientRect();
        const text = document.createTreeWalker(formula.closest("p"), NodeFilter.SHOW_TEXT).nextNode();
        const range = document.createRange();
        range.setStart(text, 0);
        range.setEnd(text, 5);
        const word = range.getBoundingClientRect();
        return { drawn: [drawn.top, drawn.bottom], own: [own.top, own.bottom], word: [word.top, word.bottom], display: getComputedStyle(formula).display };
      })()
    JS
    seen = evaluate_script(measure)
    assert_equal "inline-flex", seen["display"]
    assert_operator seen["own"][0], :<=, seen["drawn"][0] + 0.5, "#{seen}"
    assert_operator seen["own"][1], :>=, seen["drawn"][1] - 0.5, "#{seen}"
    execute_script("document.querySelector('#editor .lexxy-math-inline').style.display = 'inline'")
    before = evaluate_script(measure)
    assert_in_delta before["word"][1], seen["word"][1], 0.5, "the text's baseline"
    assert_in_delta before["word"][0], seen["word"][0], 2, "the line no more than 2px lower"
    execute_script("document.querySelector('#editor .lexxy-math-inline').style.display = ''")
    assert_includes save, %(data-math="#{latex}")
  end

  # The paragraph as Lexxy shows it: its text pieces and its formulas, [latex]
  # (with * while Lexical selects the formula).
  PARAGRAPH = <<~JS
    (() => [...document.querySelector("#editor [contenteditable] p").childNodes].map((node) => {
      if (node.classList?.contains("lexxy-math-inline")) {
        return `[${node.querySelector("annotation")?.textContent}${node.classList.contains("node--selected") ? "*" : ""}]`;
      }
      return node.nodeName === "BR" ? "" : node.textContent;
    }).filter((part) => part !== ""))()
  JS

  # Keys in the text round formulas at the paragraph's start and end: what
  # the paragraph is after each step.
  def keys_round_formulas(display = nil)
    @text.update!(body: '<p><span class="math-inline" data-math="x^2">x^2</span> środek <span class="math-inline" data-math="y">y</span></p>')
    visit edit_text_path(@text)
    if display
      execute_script("const style = document.createElement('style'); style.textContent = '#editor .lexxy-math-inline { display: #{display} }'; document.head.append(style)")
    end
    find("#editor [contenteditable] p").click
    steps = [ [ :end, "Z" ], [ :home, "A" ], [ :right ], [ :right, "B" ], [ :end, :left ], [ :backspace ], [ :backspace ], [ "C" ] ]
    steps.map do |keys|
      press(*keys)
      sleep 0.1
      [ keys, evaluate_script(PARAGRAPH) ]
    end
  end

  test "the arrows, typing and Backspace in the text go round an inline formula as with display: inline" do
    seen = keys_round_formulas
    assert_equal "inline-flex", evaluate_script("getComputedStyle(document.querySelector('#editor .lexxy-math-inline')).display")
    expected = [
      [ "[x^2]", " środek ", "[y]", "Z" ],       # End: typed after the last formula
      [ "A", "[x^2]", " środek ", "[y]", "Z" ],  # Home: before the first one
      [ "A", "[x^2*]", " środek ", "[y]", "Z" ], # →: the formula selected
      [ "A", "[x^2]", "B środek ", "[y]", "Z" ], # → again: past it
      [ "A", "[x^2]", "B środek ", "[y]", "Z" ],
      [ "A", "[x^2]", "B środek ", "[y*]", "Z" ], # Backspace after a formula selects it
      [ "A", "[x^2]", "B środek Z" ],            # then removes it
      [ "A", "[x^2]", "B środek CZ" ]
    ]
    expected.each_with_index { |paragraph, at| assert_equal paragraph, seen[at][1], "after #{seen[at][0].inspect}" }

    assert_equal seen, keys_round_formulas("inline"), "the same as with display: inline"
  end
end
