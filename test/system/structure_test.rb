require "application_system_test_case"

# With the LaTeX hidden (the default), the keys act on the formula's pieces:
# nothing typed or deleted can break its structure.
class StructureTest < ApplicationSystemTestCase
  # A block formula with this LaTeX, the code hidden, the caret at `caret`.
  def formula(latex, caret: latex.length)
    open_editor
    insert_block_formula
    latex_input.set(latex)
    find(".lexxy-math-symbols__code").click
    assert_selector "lexxy-math-editor[data-code='hidden']"
    execute_script(<<~JS, hidden_input, caret)
      arguments[0].focus();
      arguments[0].setSelectionRange(arguments[1], arguments[1]);
      arguments[0].dispatchEvent(new Event("select"));
    JS
  end

  def hidden_input
    find("lexxy-math-editor .lexxy-math-editor__input", visible: :all)
  end

  def value
    hidden_input.value
  end

  def caret
    evaluate_script("arguments[0].selectionStart", hidden_input)
  end

  def select(from, to)
    execute_script(<<~JS, hidden_input, from, to)
      arguments[0].focus();
      arguments[0].setSelectionRange(arguments[1], arguments[2]);
      arguments[0].dispatchEvent(new Event("select"));
    JS
  end

  def stops
    evaluate_async_script(<<~JS, value)
      const [value, done] = arguments;
      import("lexxy_math_symbols/structure").then((module) => done(module.stopsOf(value)));
    JS
  end

  # Cmd on a Mac, Ctrl elsewhere (GitHub's runner is Linux): the shortcut
  # modifier for select all, copy, paste and undo.
  MOD = RUBY_PLATFORM.include?("darwin") ? :command : :control

  # Puts `text` on the clipboard as a person would: selected in a field of
  # its own and copied with the keys (headless Chrome keeps a clipboard of
  # its own, so no permission is asked); the formula's input gets the focus
  # back, its caret where it was.
  def copy(text)
    at = caret
    execute_script(<<~JS, text)
      const field = document.createElement("textarea");
      field.id = "clipboard-source";
      field.value = arguments[0];
      document.body.append(field);
      field.focus();
      field.select();
    JS
    press [ MOD, "c" ]
    execute_script("document.getElementById('clipboard-source').remove()")
    select(at, at)
  end

  def assert_renders
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .katex"
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview .katex-error"
  end

  test "Backspace steps into a place, removes one piece at a time and never a brace" do
    formula 'x = \frac{-b}{2a}'
    press :backspace
    assert_equal 'x = \frac{-b}{2a}', value
    assert_equal 16, caret
    press :backspace
    assert_equal 'x = \frac{-b}{2}', value
    press :backspace
    assert_equal 'x = \frac{-b}{}', value
    # At the denominator's start: on to the numerator's end, nothing removed.
    press :backspace
    assert_equal 'x = \frac{-b}{}', value
    assert_equal 12, caret
    press :backspace, :backspace
    assert_equal 'x = \frac{}{}', value
    # Every place blank: the fraction goes whole.
    press :backspace
    assert_equal "x = ", value
  end

  test "an argument without braces leaves an empty place, not a broken formula" do
    formula '\sqrt{b^2-4ac}', caret: 9
    press :backspace
    assert_equal '\sqrt{b^{}-4ac}', value
    assert_equal 9, caret
    press :backspace
    assert_equal '\sqrt{b-4ac}', value
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview .katex-error"
  end

  test "a command is one piece, and the arrows step over it" do
    formula 'a \pm b'
    press :arrow_left
    assert_equal 6, caret
    press :arrow_left
    assert_equal 2, caret
    press :delete
    assert_equal "a b", value
  end

  test "typed characters LaTeX reads otherwise are written as themselves; ^ makes a power" do
    formula "x"
    press "{", "%"
    assert_equal 'x\{\%', value
    press "^", "2"
    assert_equal 'x\{\%^{2}', value
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview .katex-error"
  end

  test "with the code shown, the input is plain LaTeX again" do
    formula 'x = \frac{-b}{2a}'
    find(".lexxy-math-symbols__code").click
    latex_input.send_keys(:backspace)
    assert_equal 'x = \frac{-b}{2a', latex_input.value
  end

  test "Delete steps into the next place, then removes a piece" do
    formula '\frac{a}{b}', caret: 7
    press :delete
    assert_equal '\frac{a}{b}', value
    assert_equal 9, caret
    press :delete
    assert_equal '\frac{a}{}', value
    assert_renders
  end

  test "a selection of whole pieces is removed; half a structure is not" do
    formula 'x+\frac{a}{b}'
    select(0, 9) # x+\frac{a
    press :backspace
    assert_equal 'x+\frac{a}{b}', value
    press "y"
    assert_equal 'x+\frac{a}{b}', value
    select(2, 13)
    press :backspace
    assert_equal "x+", value
    assert_equal 2, caret
  end

  test "select all and Backspace empty a formula with \\left, \\right and an environment" do
    formula '\left(x\right)+\begin{matrix}a&b\end{matrix}'
    press [ MOD, "a" ]
    press :backspace
    assert_equal "", value
  end

  test "select all and a letter replace the whole formula, as Backspace would" do
    formula '\left(x\right)'
    press [ MOD, "a" ], "y"
    assert_equal "y", value
    assert_renders
  end

  test "\\left( \\right) with Backspace: a step over \\right), the inside, then the pair whole" do
    formula '\left(x\right)'
    press :backspace
    assert_equal '\left(x\right)', value
    assert_equal 7, caret
    press :backspace
    assert_equal '\left(\right)', value
    press :backspace
    assert_equal "", value
  end

  test "an environment with Backspace: cell by cell, then the whole when every cell is blank" do
    formula '\begin{matrix}a&b\end{matrix}'
    press :backspace
    assert_equal 17, caret
    press :backspace
    assert_equal '\begin{matrix}a&\end{matrix}', value
    press :backspace
    assert_equal 15, caret
    press :backspace
    assert_equal '\begin{matrix}&\end{matrix}', value
    assert_includes stops, caret
    press :backspace
    assert_equal "", value
  end

  test "a pasted formula with paired braces stays LaTeX; an unpaired brace or & is text" do
    formula "x"
    copy '\frac{a}{b}'
    press [ MOD, "v" ]
    assert_equal 'x\frac{a}{b}', value
    copy '\left(y\right)'
    press [ MOD, "v" ]
    assert_equal 'x\frac{a}{b}\left(y\right)', value
    copy "a{b"
    press [ MOD, "v" ]
    assert_equal 'x\frac{a}{b}\left(y\right)a\{b', value
    copy "&"
    press [ MOD, "v" ]
    assert_equal 'x\frac{a}{b}\left(y\right)a\{b\&', value
    assert_renders
  end

  test "Enter adds nothing" do
    formula "x+1"
    press :enter
    assert_equal "x+1", value
    assert_selector "lexxy-math-editor:not([hidden])"
  end

  # The hidden input is 1px wide: left to the browser, Home and End went to
  # the start and end of a "line" a piece or two long, inside the formula.
  test "Home and End (and the arrows up and down) go to the formula's start and end" do
    formula '\frac{a}{b}+x', caret: 7
    press :home
    assert_equal 0, caret
    press :end
    assert_equal 13, caret
    select(7, 7)
    press :up
    assert_equal 0, caret
    press :down
    assert_equal 13, caret
    press [ :shift, :home ]
    assert_equal [ 0, 13 ], evaluate_script("[arguments[0].selectionStart, arguments[0].selectionEnd]", hidden_input)
  end

  test "Cmd/Ctrl+Z after a structure removed whole brings it back" do
    formula 'x+\frac{}{}', caret: 8
    press :backspace
    assert_equal "x+", value
    press [ MOD, "z" ]
    assert_equal 'x+\frac{}{}', value
  end

  test "_ makes an index with an empty place, and typing fills it" do
    formula "x"
    press "_"
    assert_equal "x_{}", value
    assert_equal 3, caret
    press "2"
    assert_equal "x_{2}", value
    assert_renders
  end

  test "a letter after a command stays apart from it" do
    formula 'a\pm'
    press "x"
    assert_equal 'a\pm x', value
    assert_renders
  end

  test "the formula edited by the keys is saved as its LaTeX" do
    formula 'x = \frac{-b}{2a}+\left(\right)'
    press :backspace
    assert_equal 'x = \frac{-b}{2a}+', value
    press :backspace # the + goes
    press :backspace # into the denominator
    press :backspace # the a goes
    assert_equal 'x = \frac{-b}{2}', value
    close_panel
    body = save
    assert_includes body, 'data-math="x = \frac{-b}{2}"'
    assert_includes body, 'class="math-block"'
  end
  # The caret drawn in the preview, with the code hidden: [left, right] of
  # its bar, nil where there is none (there is never more than one).
  def caret_bar
    evaluate_script(<<~JS)
      (() => {
        const bars = document.querySelectorAll("lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__caret");
        if (bars.length > 1) return "many";
        if (!bars.length) return null;
        const box = bars[0].getBoundingClientRect();
        return [box.left, box.right];
      })()
    JS
  end

  # [left, right] of the `nth` drawn character `char` of the formula.
  def glyph(char, nth = 0)
    evaluate_script(<<~JS, char, nth)
      (() => {
        const [char, nth] = arguments;
        const formula = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview .katex-html");
        const texts = document.createTreeWalker(formula, NodeFilter.SHOW_TEXT);
        const found = [];
        for (let text = texts.nextNode(); text; text = texts.nextNode()) {
          if (text.textContent.trim() === char) found.push(text);
        }
        const range = document.createRange();
        range.selectNodeContents(found[nth]);
        const box = range.getBoundingClientRect();
        return [box.left, box.right];
      })()
    JS
  end

  def assert_bar_at(x, message = nil)
    assert_in_delta x, wait_for_bar.first, 2, message
  end

  # The preview is drawn again a frame after the caret moves.
  def wait_for_bar(previous = nil)
    bar = nil
    5.times do
      sleep 0.05
      bar = caret_bar
      break if bar.is_a?(Array) && bar != previous
    end
    assert_kind_of Array, bar, "a caret bar in the preview"
    bar
  end

  def assert_no_bar
    sleep 0.1
    assert_nil caret_bar
  end

  test "the preview shows the caret between the formula's pieces, moving with the keys" do
    formula '\Delta = b^2 - 4ac'
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__caret", visible: :all, count: 1
    assert_bar_at glyph("c").last, "after the c"
    end_bar = caret_bar

    press :left
    assert_equal 17, caret
    bar = wait_for_bar(end_bar)
    assert_in_delta glyph("c").first, bar.first, 2, "before the c"
    assert_operator bar.first, :<, end_bar.first

    press :home
    assert_equal 0, caret
    assert_bar_at glyph("Δ").first, "at the start"

    press :end
    press "x"
    assert_equal '\Delta = b^2 - 4acx', value
    assert_bar_at glyph("x").last, "after what was typed"

    press :backspace
    assert_equal '\Delta = b^2 - 4ac', value
    assert_bar_at glyph("c").last, "after Backspace"

    # Between the base and its power, and between the power's ^ and its digit:
    # the bar is shown and the formula stays whole.
    select(10, 10)
    assert_bar_at glyph("b").last
    select(11, 11)
    assert_bar_at glyph("2").first
    assert_renders
  end

  test "the caret in a filled place is drawn inside its frame, between its letters" do
    formula '\frac{1}{adasd}', caret: 12
    bar = wait_for_bar
    assert_in_delta glyph("a", 1).last, bar.first, 2, "between ada and sd"
    assert_in_delta glyph("s").first, bar.first, 2
    frame = evaluate_script(<<~JS)
      (() => {
        const box = document.querySelector("lexxy-math-editor .lexxy-math-symbols__field.lexxy-math-symbols--current").getBoundingClientRect();
        return [box.left, box.right];
      })()
    JS
    assert_operator frame.first, :<, bar.first
    assert_operator bar.last, :<, frame.last
  end

  test "no caret bar in an empty place, over a selection or with the code shown" do
    formula '\frac{1}{}', caret: 9
    assert_selector "lexxy-math-editor .lexxy-math-editor__preview .lexxy-math-symbols__slot.lexxy-math-symbols--current"
    assert_no_bar

    select(0, 3)
    assert_no_bar
    select(10, 10)
    wait_for_bar

    find(".lexxy-math-symbols__code").click
    assert_selector "lexxy-math-editor[data-code='shown']"
    assert_no_bar
  end

  test "the caret bar takes no room in the formula" do
    formula '\Delta = b^2 - 4ac'
    wait_for_bar
    width = -> { evaluate_script("document.querySelector('lexxy-math-editor .lexxy-math-editor__preview .katex-html').getBoundingClientRect().width") }
    with_bar = width.call
    find(".lexxy-math-symbols__code").click
    assert_no_bar
    assert_in_delta with_bar, width.call, 0.5
  end

  test "the caret bar never breaks a formula, at any of its stops" do
    formulas = [ '\frac{1}{2a}', '\sqrt[3]{x}', '\left( a + b \right)^2', '\begin{matrix} a & b \\\\ c & d \end{matrix}',
                 '\kern1em x', '\color{red}{a}', '\text{ab}', "x^{2}", '\sum_{i=1}^{n} i', "f'(x) + \\hat x" ]
    open_editor
    results = evaluate_async_script(<<~JS, formulas)
      const [formulas, done] = arguments;
      Promise.all([import("lexxy_math_symbols/palette"), import("lexxy_math_symbols/structure"), import("lexxy-math")])
        .then(([palette, structure, math]) => {
          const failures = [];
          for (const value of formulas) {
            for (const stop of structure.stopsOf(value)) {
              for (const displayMode of [true, false]) {
                const latex = palette.previewLatex(value, math.renderMath, { displayMode, caret: { from: stop, to: stop } });
                if (latex && math.renderMath(latex, { displayMode }).includes("katex-error")) failures.push(`${value} @${stop}`);
              }
            }
          }
          done(failures);
        })
        .catch((error) => done([String(error)]));
    JS
    assert_empty results
  end

  test "the caret bar is never saved" do
    formula '\Delta = b^2 - 4ac', caret: 16
    wait_for_bar
    assert_equal '\Delta = b^2 - 4ac', value
    assert_not_includes evaluate_script("document.querySelector('lexxy-math-editor .lexxy-math-editor__preview annotation')?.textContent || ''"), "0a0d"
    close_panel
    body = save
    assert_includes body, 'data-math="\Delta = b^2 - 4ac"'
    assert_not_includes body, "0a0d"
    assert_not_includes body, '\rule'
    assert_not_includes body, "lexxy-math-symbols__caret"
  end

  test "brackets typed with the code hidden can be removed again" do
    formula ""
    press "[", "]", "\\", "[", "]"
    assert_equal '[]\backslash []', value
    7.times { press :backspace }
    assert_equal "", value
    assert_no_selector "lexxy-math-editor .lexxy-math-editor__preview .katex-error"
  end
end
