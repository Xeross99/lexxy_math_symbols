require "application_system_test_case"

# frames_test.rb for every template of the catalog: each entry with a place
# ({} or an environment), its places filled, alone and nested every common way
# (numerator, denominator, exponent, root, a cell of cases), in a block and an
# inline formula. Every frame must stand evenly round its ink (room above =
# below, left = right unless a fraction's line is beside it, never cutting a
# side), and a square in a fraction's numerator or denominator must stand in
# the middle of its line. One page, the formulas typed one after another, all
# measured in Chrome with KaTeX's stylesheet and fonts.
class FramesCatalogTest < ApplicationSystemTestCase
  CONTEXTS = [
    "X",
    '\frac{X}{2}',
    '\frac{1}{X}',
    "x^{X}",
    '\sqrt{X}',
    '\begin{cases}X & 1 \\\\ 2 & 3\end{cases}'
  ].freeze

  TOLERANCE = 1.0
  BATCH = 60

  def run_catalog(block:)
    visit edit_text_path(@text)
    find("#editor [contenteditable='true']").click
    block ? insert_block_formula : insert_inline_formula
    load_katex_css
    latex_input.set("x")
    find(".lexxy-math-symbols__code").click
    assert_selector "lexxy-math-editor[data-code='hidden']"
    execute_script(<<~JS, CONTEXTS, TOLERANCE)
      const [contexts, tolerance] = arguments;
      const input = document.querySelector("lexxy-math-editor .lexxy-math-editor__input");
      const preview = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview");
      const pen = document.createElement("canvas").getContext("2d");
      const range = document.createRange();
      const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

      // Every place of a template filled: {} with 12, [] with 3, the empty
      // cells of an environment with digits.
      const fill = (insert) =>
        insert
          .replace(/‸/g, "")
          .replace(/\\{\\s*\\}/g, "{12}")
          .replace(/\\[\\s*\\]/g, "[3]")
          .replace(/(\\\\begin\\{[a-zA-Z*]+\\}(?:\\{[^}]*\\})?)(\\s*)(?=&|\\\\\\\\|\\\\end)/g, "$1 1")
          .replace(/&(\\s*)(?=&|\\\\\\\\|\\\\end)/g, "& 2$1")
          .replace(/\\\\\\\\(\\s*)(?=&)/g, "\\\\\\\\ 3$1");

      const inkOf = (elements) => {
        const boxes = [];
        for (const element of elements) {
          const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
          for (let text = texts.nextNode(); text; text = texts.nextNode()) {
            if (!text.textContent.trim()) continue;
            const style = getComputedStyle(text.parentElement);
            pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
            const metrics = pen.measureText(text.textContent);
            range.selectNodeContents(text);
            for (const box of range.getClientRects()) {
              const baseline = box.top + metrics.fontBoundingBoxAscent;
              boxes.push([
                Math.min(box.left, box.left - metrics.actualBoundingBoxLeft),
                baseline - metrics.actualBoundingBoxAscent,
                Math.max(box.right, box.left + metrics.actualBoundingBoxRight),
                baseline + metrics.actualBoundingBoxDescent,
              ]);
            }
          }
          for (const drawing of element.querySelectorAll("svg")) {
            const box = (drawing.closest(".hide-tail") || drawing).getBoundingClientRect();
            boxes.push([box.left, box.top, box.right, box.bottom]);
          }
        }
        const real = boxes.filter(([l, t, r, b]) => r > l && b > t);
        return real.length ? [
          Math.min(...real.map((b) => b[0])), Math.min(...real.map((b) => b[1])),
          Math.max(...real.map((b) => b[2])), Math.max(...real.map((b) => b[3])),
        ] : null;
      };

      const measure = () => {
        const lines = [...preview.querySelectorAll(".frac-line")].map((line) => line.getBoundingClientRect());
        const all = [...preview.querySelectorAll(".lexxy-math-symbols__field")].map((element) => {
          const box = element.getBoundingClientRect();
          return { element, box: [box.left, box.top, box.right, box.bottom] };
        });
        const frames = all.map(({ element, box }) => {
          // A place's ink is its own and that of the places inside it (the
          // exponent of x^{\mod{12}} is "mod 12": 12 is a place of its own).
          const fields = [element.dataset.field, ...(element.dataset.inside || "").split(" ").filter(Boolean)];
          const ink = inkOf(fields.flatMap((field) => [...preview.querySelectorAll(`[data-piece="${field}"]`)]));
          const beside = ink && lines.some((line) =>
            line.top < ink[3] && ink[1] < line.bottom &&
            (Math.abs(line.left - box[2]) < 6 || Math.abs(box[0] - line.right) < 6));
          return { field: element.dataset.field, box, ink, beside };
        });
        // A square that is a whole side of a fraction (not a cell of a matrix
        // in it): the middle of the fraction's line.
        const squares = [...preview.querySelectorAll(".katex-html .lexxy-math-symbols__slot")].map((square) => {
          const fraction = square.closest(".mfrac");
          const rows = fraction?.querySelector(".vlist");
          if (!rows) return { slot: square.dataset.slot, ink: null, line: null };
          let side = square;
          while (side.parentElement && side.parentElement !== rows) side = side.parentElement;
          const ink = inkOf([square]);
          const sideInk = inkOf([side]);
          const whole = ink && sideInk && Math.abs(sideInk[0] - ink[0]) < 1 && Math.abs(sideInk[2] - ink[2]) < 1;
          const line = fraction.querySelector(".frac-line").getBoundingClientRect();
          return { slot: square.dataset.slot, ink: whole ? ink : null, line: [line.left, line.right] };
        });
        return { frames, squares, error: Boolean(preview.querySelector(".katex-error")) };
      };

      const show = async (latex) => {
        input.value = latex;
        input.setSelectionRange(0, 0);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("select", { bubbles: true }));
        let previous = "";
        for (let tries = 0; tries < 12; tries++) {
          await frame();
          const now = measure();
          const key = JSON.stringify(now);
          if (key === previous) return now;
          previous = key;
        }
        return JSON.parse(previous);
      };

      const templates = window.lexxyMathSymbols.ITEMS.filter((item) => /\\{|\\\\begin\\{/.test(item.insert));
      const latexes = templates.flatMap((item) => contexts.map((context) => context.replace("X", fill(item.insert))));
      const result = { templates: templates.length, formulas: latexes.length, checked: 0, framesChecked: 0, errors: 0, failures: [] };

      // The formulas from `from` on, `count` of them (Selenium waits two
      // minutes for one script at most).
      const run = async (from, count) => {
        for (const latex of latexes.slice(from, from + count)) {
          const { frames, squares, error } = await show(latex);
          if (error) { result.errors++; continue; }
          result.checked++;
          for (const { field, box, ink, beside } of frames) {
            if (!ink) continue;
            result.framesChecked++;
            const top = ink[1] - box[1], bottom = box[3] - ink[3];
            const left = ink[0] - box[0], right = box[2] - ink[2];
            const problems = [];
            if (Math.abs(top - bottom) > tolerance) problems.push(`above ${top.toFixed(1)} below ${bottom.toFixed(1)}`);
            if (!beside && Math.abs(left - right) > tolerance) problems.push(`left ${left.toFixed(1)} right ${right.toFixed(1)}`);
            if (left < -tolerance || right < -tolerance) problems.push(`cuts the ink at a side (${left.toFixed(1)}, ${right.toFixed(1)})`);
            if (problems.length) result.failures.push(`${latex}  frame ${field}: ${problems.join(", ")}`);
          }
          for (const { slot, ink, line } of squares) {
            if (!ink || !line) continue;
            const offset = (ink[0] + ink[2]) / 2 - (line[0] + line[1]) / 2;
            if (Math.abs(offset) > tolerance + 0.5) result.failures.push(`${latex}  square ${slot}: ${offset.toFixed(1)}px off its fraction line's middle`);
          }
        }
        return result;
      };
      window.framesCheck = { run, count: latexes.length };
    JS

    total = evaluate_script("window.framesCheck.count")
    result = nil
    (0...total).step(BATCH) do |from|
      # An async script may take default_max_wait_time: a batch takes longer.
      result = using_wait_time(100) do
        evaluate_async_script(<<~JS, from, BATCH)
          const [from, count, done] = arguments;
          window.framesCheck.run(from, count).then(done, (error) => done({ failures: [String(error.stack || error)] }));
        JS
      end
    end
    result
  end

  def assert_even(result, mode)
    failures = result["failures"]
    puts "\n#{mode}: #{result["templates"]} templates, #{result["checked"]} formulas, " \
         "#{result["framesChecked"]} frames measured, #{result["errors"]} skipped (KaTeX error), #{failures.size} problems"
    assert_operator result["framesChecked"].to_i, :>, 500, "#{mode}: too few frames measured"
    assert_empty failures, "#{mode}: #{failures.size} crooked:\n#{failures.first(60).join("\n")}"
  end

  test "every template's frames and squares stand evenly, nested every way, in a block formula" do
    assert_even run_catalog(block: true), "block"
  end

  test "every template's frames and squares stand evenly, nested every way, in an inline formula" do
    assert_even run_catalog(block: false), "inline"
  end
end
