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
end
