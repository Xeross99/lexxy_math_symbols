require "application_system_test_case"

# The rules of structure.js one by one, on LaTeX texts, without keys: what is
# a piece, where the caret may stand, what Backspace and Delete remove, which
# selections may go and what a typed character is written as. The module runs
# in Chrome as the gem serves it (through the importmap); structure_test.rb
# checks the same rules through the keys.
class StructureRulesTest < ApplicationSystemTestCase
  setup { visit edit_text_path(@text) }

  # Calls `name` of lexxy_math_symbols/structure with these arguments.
  def call(name, *args)
    evaluate_async_script(<<~JS, name, args)
      const [name, args, done] = arguments;
      import("lexxy_math_symbols/structure")
        .then((module) => done(module[name](...args)))
        .catch((error) => done({ error: String(error) }));
    JS
  end

  def stops(value) = call("stopsOf", value)
  def removal(value, from, to = from, forward: false) = call("removal", value, from, to, forward)

  # Backspace (or Delete) at the caret `|` of `marked`.
  def backspace(marked) = removal(marked.delete("|"), caret_of(marked))
  def delete(marked) = removal(marked.delete("|"), caret_of(marked), forward: true)

  # The caret's offset as JavaScript counts it, in UTF-16 units (𝑥 is two).
  def caret_of(marked) = marked[0, marked.index("|")].encode("UTF-16LE").bytesize / 2

  test "tokens: a command takes the space after it, an escaped character and a surrogate pair are one piece" do
    tokens = call("tokensOf", "\\pm x\\{𝑥{}[]\\sqrt[]").map { |token| [ token["kind"], token["text"] ] }
    # Brackets are an index's only after a command that takes one (\sqrt).
    assert_equal [
      %w[command \\pm\ ], %w[char x], %w[symbol \\{], %w[char 𝑥],
      %w[open {], %w[close }], %w[char \[], %w[char \]],
      %w[command \\sqrt], %w[optOpen \[], %w[optClose \]]
    ], tokens
    assert_equal [ [ "symbol", "\\" ] ], call("tokensOf", "\\").map { |token| [ token["kind"], token["text"] ] }
  end

  test "stops: never between a head and its argument, nor inside \\left( or an environment's name" do
    assert_equal [ 0, 6, 7, 9, 10, 11 ], stops('\frac{a}{b}')
    assert_equal [ 0, 1, 3, 4, 5 ], stops("x^{2}")
    assert_equal [ 0, 6, 7, 9, 10, 11 ], stops('\sqrt[3]{x}')
    assert_equal [ 0, 6, 7, 14 ], stops('\left(x\right)')
    assert_equal [ 0, 14, 15, 16, 17, 29 ], stops('\begin{matrix}a&b\end{matrix}')
    assert_equal [ 0, 1, 5, 6 ], stops('a\pm b')
    # Never inside a surrogate pair.
    assert_equal [ 0, 2, 3, 4 ], stops("𝑥+1")
    assert_equal [ 0 ], stops("")
  end

  test "snap goes to the nearest stop, forward or back" do
    assert_equal 6, call("snap", '\frac{a}{b}', 3)
    assert_equal 0, call("snap", '\frac{a}{b}', 3, true)
    assert_equal 7, call("snap", '\frac{a}{b}', 7)
  end

  test "Backspace: a piece goes, a closing brace is stepped into, an opening one out to the neighbouring place" do
    assert_equal({ "cut" => [ 0, 1 ] }, backspace("a|+b"))
    assert_equal({ "cut" => [ 1, 5 ] }, backspace('a\pm |b'))
    assert_equal({ "cut" => [ 1, 3 ] }, backspace('a\{|'))
    assert_equal({ "cut" => [ 0, 2 ] }, backspace("𝑥|"))
    # After a group's `}`: into it.
    assert_equal({ "caret" => 10 }, backspace('\frac{a}{b}|'))
    # At the denominator's start: to the numerator's end.
    assert_equal({ "caret" => 7 }, backspace('\frac{a}{|b}'))
    # At the first place's start: out, before the structure.
    assert_equal({ "caret" => 1 }, backspace('x\frac{|a}{b}'))
    assert_nil backspace("|abc")
    assert_nil backspace("|")
  end

  test "Delete mirrors Backspace" do
    assert_equal({ "cut" => [ 6, 7 ] }, delete('\frac{|a}{b}'))
    # Before a group's `{`: into it (\frac's head is stepped over).
    assert_equal({ "caret" => 7 }, delete('x|\frac{a}{b}'))
    # At the numerator's end: to the denominator's start.
    assert_equal({ "caret" => 8 }, delete('\frac{|}{b}'))
    # At the last place's end: out, after the structure.
    assert_equal({ "caret" => 10 }, delete('\frac{a}{|}'))
    assert_nil delete("abc|")
  end

  test "a structure goes whole only when every place is blank (spacing counts as blank)" do
    assert_equal({ "cut" => [ 0, 9 ] }, backspace('\frac{|}{}'))
    assert_equal({ "cut" => [ 0, 9 ] }, delete('\frac{|}{}'))
    assert_equal({ "cut" => [ 1, 4 ] }, backspace("x^{|}+1"))
    assert_equal({ "cut" => [ 0, 16 ] }, backspace('\frac{|\ }{\quad}'))
    assert_equal({ "cut" => [ 0, 9 ] }, backspace('\sqrt[]{|}'))
    # One place filled: only a step.
    assert_equal({ "caret" => 6 }, backspace('\frac{}{|b}'))
  end

  test "a group with no head goes when blank, else nothing" do
    assert_equal({ "cut" => [ 0, 2 ] }, backspace("{|}"))
    assert_equal({ "cut" => [ 1, 4 ] }, backspace("a{| }"))
    assert_nil backspace("{|x}")
  end

  test "the power of b^2 (no braces) leaves its place, empty" do
    assert_equal({ "cut" => [ 2, 3 ], "text" => "{}" }, backspace("b^2|"))
    assert_equal({ "cut" => [ 2, 3 ], "text" => "{}" }, backspace("x_2|"))
  end

  test "heads, brackets, \\left and \\right, & and \\\\ are stepped over, never removed alone" do
    assert_equal({ "caret" => 0 }, backspace('\sqrt[|3]{x}'))
    assert_equal({ "cut" => [ 6, 7 ] }, backspace('\sqrt[3|]{x}'))
    assert_equal({ "caret" => 0 }, backspace('\left(|x\right)'))
    assert_equal({ "caret" => 7 }, backspace('\left(x\right)|'))
    assert_equal({ "cut" => [ 6, 7 ] }, backspace('\left(x|\right)'))
    assert_equal({ "caret" => 1 }, backspace("a&|b"))
    assert_equal({ "caret" => 1 }, backspace('a\\\\|b'))
  end

  test "a selection goes only if it holds whole pieces and structures" do
    assert_equal({ "cut" => [ 0, 3 ] }, removal("a+b", 0, 3))
    assert_equal({ "cut" => [ 0, 11 ] }, removal('\frac{a}{b}', 0, 11))
    assert_equal({ "cut" => [ 1, 5 ] }, removal("x^{2}", 1, 5))
    # Half a fraction, half a group, a head without its argument: nothing.
    assert_nil removal('\frac{a}{b}', 0, 7)
    assert_nil removal('\frac{a}{b}', 5, 11)
    assert_nil removal('\frac{a}{b}', 0, 5)
    assert_equal false, call("balanced", '\left(x', 0, 7)
    assert_equal false, call("balanced", "a&b", 1, 3)
  end

  test "typed characters with a meaning in LaTeX are written as themselves" do
    assert_equal '\{\}\backslash \%\#\$\&\sim ^{}_{}ab1+', call("typed", '{}\%#$&~^_ab1+')
    assert_equal "", call("typed", "")
  end

  # --- Gaps found while writing these tests ---------------------------------

  test "an empty \\left( \\right) goes whole, as a blank structure does" do
    assert_equal({ "cut" => [ 0, 13 ] }, backspace('\left(|\right)'))
    assert_equal({ "cut" => [ 0, 13 ] }, backspace('\left(\right)|'))
    assert_equal({ "cut" => [ 0, 13 ] }, delete('|\left(\right)'))
  end

  test "an environment with every cell blank goes whole" do
    matrix = '\begin{matrix}&\\\\&\end{matrix}'
    assert_equal({ "cut" => [ 0, matrix.length ] }, removal(matrix, matrix.length))
  end

  test "the whole formula selected may always go, \\left( and & included" do
    [ '\left(x\right)', "a&b", '\begin{matrix}a&b\end{matrix}' ].each do |latex|
      assert_equal({ "cut" => [ 0, latex.length ] }, removal(latex, 0, latex.length), latex)
    end
  end

  # --- Edges of \left … \right, environments and selections -----------------

  test "a filled \\left( \\right) only steps, Backspace and Delete alike" do
    assert_equal({ "caret" => 0 }, backspace('\left(|x\right)'))
    assert_equal({ "caret" => 14 }, delete('\left(x|\right)'))
    assert_equal({ "caret" => 6 }, delete('|\left(x\right)'))
  end

  test "nested \\left( \\left[ \\right] \\right): the empty inner pair goes, then the outer one" do
    assert_equal({ "cut" => [ 6, 19 ] }, backspace('\left(\left[|\right]\right)'))
    assert_equal({ "cut" => [ 6, 19 ] }, backspace('\left(\left[\right]|\right)'))
    # The outer pair holds the inner one: only a step.
    assert_equal({ "caret" => 19 }, backspace('\left(\left[\right]\right)|'))
    assert_equal({ "caret" => 0 }, backspace('\left(|\left[\right]\right)'))
    assert_equal({ "cut" => [ 0, 13 ] }, backspace('\left(\right)|'))
  end

  # (`|` marks the caret, so the delimiters here are \vert, not |.)
  test "\\left. and \\middle are parts of their pair: blank, the pair goes; else a step" do
    assert_equal({ "cut" => [ 0, 13 ] }, backspace('\left.|\right)'))
    assert_equal({ "cut" => [ 0, 27 ] }, backspace('\left( \middle\vert |\right)'))
    assert_equal({ "caret" => 8 }, backspace('\left( a\middle\vert |b\right)'))
    # The index after \right\vert is a structure of its own.
    assert_equal({ "cut" => [ 20, 23 ] }, backspace('\left. x \right\vert_{|}'))
  end

  test "an environment: blank, it goes from any of its parts; else the caret steps, never into a name" do
    matrix = '\begin{matrix}&\\\\&\end{matrix}'
    [ '\begin{matrix}|&\\\\&\end{matrix}', '\begin{matrix}&|\\\\&\end{matrix}',
      '\begin{matrix}&\\\\|&\end{matrix}' ].each do |marked|
      assert_equal({ "cut" => [ 0, matrix.length ] }, backspace(marked), marked)
    end
    assert_equal({ "cut" => [ 0, matrix.length ] }, delete("|#{matrix}"))
    assert_equal({ "cut" => [ 0, matrix.length ] }, delete('\begin{matrix}&\\\\&|\end{matrix}'))
    # Spacing and \hline are blank too.
    assert_equal({ "cut" => [ 0, 38 ] }, backspace('\begin{array}{c} \hline \\\\ \end{array}|'))

    filled = '\begin{matrix}a&b\end{matrix}'
    stops = stops(filled)
    [ [ backspace("#{filled}|"), 17 ], [ backspace('\begin{matrix}|a&b\end{matrix}'), 0 ],
      [ delete("|#{filled}"), 14 ], [ delete('\begin{matrix}a&b|\end{matrix}'), 29 ] ].each do |result, caret|
      assert_equal({ "caret" => caret }, result)
      assert_includes stops, caret
    end
  end

  test "an environment's own arguments ({cc} of array, [r] of pmatrix*) are not a cell" do
    assert_equal [ 0, 17, 18, 19, 20, 31 ], stops('\begin{array}{cc}a&b\end{array}')
    assert_equal({ "cut" => [ 0, 36 ] }, backspace('\begin{array}{cc}| & \\\\ & \end{array}'))
    assert_equal({ "caret" => 0 }, backspace('\begin{array}{cc}|a & \\\\ & \end{array}'))
    assert_equal({ "cut" => [ 0, 41 ] }, backspace('\begin{pmatrix*}[r]| & \\\\ & \end{pmatrix*}'))
    # A matrix's first cell in braces is a cell, not an argument.
    assert_equal({ "caret" => 0 }, backspace('\begin{matrix}|{x}&\end{matrix}'))
  end

  test "\\bigl( and its kin are one piece" do
    assert_equal({ "cut" => [ 1, 7 ] }, backspace('x\bigl(|'))
    assert_equal({ "cut" => [ 0, 6 ] }, delete('|\bigl(x'))
  end

  test "a selection with whole \\left … \\right or environments goes; with a part of one it does not" do
    assert_equal({ "cut" => [ 1, 15 ] }, removal('y\left(x\right)', 1, 15))
    assert_equal({ "cut" => [ 2, 31 ] }, removal('a+\begin{matrix}a&b\end{matrix}', 2, 31))
    assert_nil removal('\left(x\right)', 0, 7)
    assert_nil removal('\begin{matrix}a&b\end{matrix}', 14, 17)
    assert_nil removal('\left(a\middle|b\right)', 6, 15)
  end

  test "balanced is what a pasted text must be to stay LaTeX: no exception for the whole text" do
    assert call("balanced", '\left(x\right)', 0, 14)
    assert call("balanced", '\begin{matrix}a&b\end{matrix}', 0, 29)
    assert call("balanced", '\frac{a}{b}', 0, 11)
    assert_equal false, call("balanced", "a{b", 0, 3)
    assert_equal false, call("balanced", "a&b", 0, 3)
    assert_equal false, call("balanced", 'a\\\\b', 0, 4)
    assert_equal false, call("balanced", '\left(x', 0, 7)
    # Selecting all may still go, broken or not (the code may have been shown).
    assert call("removable", "a&b", 0, 3)
    assert call("removable", "a{b", 0, 3)
    assert_equal false, call("removable", "a&b", 1, 3)
  end

  test "brackets typed by a person are characters: they go one by one" do
    assert_equal({ "cut" => [ 1, 2 ] }, backspace("[]|"))
    assert_equal({ "cut" => [ 0, 1 ] }, backspace("[|]"))
    assert_equal({ "cut" => [ 3, 4 ] }, backspace("a[b]|"))
    # After a command with no optional argument too (\backslash, \pm).
    assert_equal({ "cut" => [ 13, 14 ] }, backspace('[]\backslash [|]'))
    assert_equal({ "cut" => [ 4, 5 ] }, backspace('\pm[a|]'))
    assert_equal [ 0, 1, 2 ], stops("[]")
  end

  test "an index in brackets is part of its structure: kept while filled, stepped into, gone when blank" do
    assert_equal [ 0, 6, 7, 9, 10, 11 ], stops('\sqrt[3]{x}')
    # A filled index keeps the root from going with an empty body.
    assert_equal({ "caret" => 7 }, backspace('\sqrt[3]{|}'))
    assert_equal({ "cut" => [ 6, 7 ] }, backspace('\sqrt[3|]{}'))
    # Blank everywhere: the whole root goes, from the index's edge too.
    assert_equal({ "cut" => [ 0, 9 ] }, backspace('\sqrt[|]{}'))
    assert_equal({ "cut" => [ 0, 9 ] }, backspace('\sqrt[]{|}'))
    # Delete at the index's end: on into the body.
    assert_equal({ "caret" => 8 }, delete('\sqrt[|]{x}'))
    assert_equal({ "caret" => 15 }, backspace('a\xrightarrow[b]{|}'))
  end
end
