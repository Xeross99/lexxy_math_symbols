require "application_system_test_case"

# An empty formula says, in Polish, to click it: not lexxy-math's "$\ldots$"
# or "Click to add math formula". Only the editor shows it, the saved HTML
# stays lexxy-math's.
class PlaceholderTest < ApplicationSystemTestCase
  test "an empty inline formula asks to be clicked, and becomes the formula once written" do
    open_editor
    find("#editor lexxy-toolbar button[name='lexxy-math-inline']").click
    assert_selector "#editor .lexxy-math-inline.lexxy-math-inline--empty", text: "Kliknij, aby wpisać wzór"
    assert_no_text "$\\ldots$"

    find("#editor .lexxy-math-inline").click
    latex_input.send_keys("x^2")
    close_panel
    assert_no_selector "#editor .lexxy-math-inline--empty"
    assert_selector "#editor .lexxy-math-inline .katex"
    assert_includes save, 'data-math="x^2"'
  end

  test "an empty block formula asks to be clicked in Polish" do
    open_editor
    insert_block_formula
    assert_selector "#editor .lexxy-math-block__preview--empty", text: "Kliknij, aby wpisać wzór lub wybrać symbol"
    assert_no_text "Click to add math formula"
  end
end
