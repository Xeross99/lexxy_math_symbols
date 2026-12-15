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

  test "\\dfrac and \\tfrac are left out of the fractions tab but found by the search" do
    open_editor
    insert_inline_formula
    choose_tab "Ułamki, potęgi, pierwiastki"
    assert item('\frac{}{}')
    [ '\dfrac{}{}', '\tfrac{}{}', '\dbinom{}{}', '\tbinom{}{}' ].each do |insert|
      assert_no_selector(".lexxy-math-symbols__item") { |button| button["data-insert"] == insert }
    end

    palette.find(".lexxy-math-symbols__search").set("\\dfrac")
    choose '\dfrac{}{}'
    assert_equal '\dfrac{}{}', latex_input.value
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
    assert_selector ".lexxy-math-symbols__help", text: "Kliknij symbol, a trafi do wzoru."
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
      "Działa tylko we wzorze w osobnym wierszu – taki wzór wstawisz przyciskiem „Wstaw wzór w osobnym wierszu” na pasku narzędzi"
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
    frames = preview.all(".lexxy-math-symbols__field", count: 3).sort_by { |frame| frame["data-field"] }
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview [style*='#0a0c']"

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

  test "the preview's squares fill an environment's empty cells, keep \\sqrt[]'s index empty and never break the formula" do
    open_editor
    insert_block_formula
    latex = ->(value) { evaluate_script("window.lexxyMathSymbols.previewLatex(#{value.to_json})") }
    assert_nil latex.("x^2 + 1")
    assert_nil latex.('\frac{1}{')
    assert_equal '\sqrt[]{\textcolor{#0a0b00}{\square}}', latex.('\sqrt[]{}')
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
    assert_equal "Tu pojawi się zapis wzoru – możesz go też wpisać", latex_input["placeholder"]

    visit edit_text_path(@text, lang: "en")
    find("#editor [contenteditable]").click
    insert_inline_formula
    assert_equal "The formula's code shows here – you can also type it", latex_input["placeholder"]
  end

  test "the block-only message shows the block formula button's icon, named for screen readers" do
    open_editor
    insert_inline_formula
    palette.find(".lexxy-math-symbols__search").set("align")
    item('\begin{align*} ‸ \end{align*}').click
    within(palette.find(".lexxy-math-symbols__heading")) do
      assert_text "taki wzór wstawisz przyciskiem na pasku narzędzi", normalize_ws: true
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
end
