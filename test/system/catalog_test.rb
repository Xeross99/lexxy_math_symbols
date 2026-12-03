require "application_system_test_case"

# Every entry of the catalog renders in the KaTeX lexxy-math ships. The
# preview is what is checked: a symbol's preview is what it inserts, and a
# template's insert is a fragment (\limits, &, \big) its preview puts in
# context.
class CatalogTest < ApplicationSystemTestCase
  test "every entry and every tab icon renders without a KaTeX error" do
    open_editor
    failures = evaluate_script(<<~JS)
      (() => {
        const { CATEGORIES, ITEMS, renderMath } = window.lexxyMathSymbols;
        const broken = (latex, displayMode) => {
          const html = renderMath(latex, { displayMode });
          return /katex-error|lexxy-math-error/.test(html) ? `${latex} → ${html.replace(/<[^>]+>/g, "").slice(0, 120)}` : null;
        };
        const checks = ITEMS.map((item) => broken(item.preview, item.display));
        return [...checks, ...CATEGORIES.map((category) => broken(category.icon, false))].filter(Boolean);
      })()
    JS
    assert_empty failures, "KaTeX cannot render:\n#{failures.join("\n")}"
    assert_operator evaluate_script("window.lexxyMathSymbols.ITEMS.length"), :>=, 900
  end

  test "every category's tab shows its whole category, save the search-only entries" do
    open_editor
    insert_inline_formula
    counts = evaluate_script("window.lexxyMathSymbols.CATEGORIES.map((c) => [c.label, c.items.filter((i) => !i.searchOnly).length])")
    counts.each do |label, count|
      choose_tab label
      assert_selector "lexxy-math-symbols .lexxy-math-symbols__item", count: count
    end
  end
end
