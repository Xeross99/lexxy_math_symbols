require "application_system_test_case"

# Every frame of the preview stands evenly round what it frames: as much room
# above its ink as below, and left as right (unless a fraction's line beside
# it is in the way), never cutting a side of it alone. Measured in pixels
# with KaTeX's own stylesheet and fonts, on formulas nested every way people
# write them (a fraction in an exponent under a root, in a fraction, in a
# cell). The ink is measured here, independently of palette.js: each
# character's drawn box (canvas metrics of its font) and each SVG.
class FramesTest < ApplicationSystemTestCase
  FORMULAS = [
    '\sqrt{123^{\frac{12123}{12}}}',
    '\frac{1}{2345}',
    '\frac{12312}{2123}',
    '\frac{a\frac{1}{2}}{b}',
    '\frac{12312\frac{123}{123}}{2123}',
    'x^{\frac{1}{2}}',
    '\sqrt{\frac{a+b}{c}}',
    '\frac{\sqrt{x}}{y^{2}}',
    '\begin{cases}12 & x-12 \\\\ x & 1233\end{cases}',
    '\sqrt[3]{x+1}',
    "a_{n+1} + b^{2k}",
    '\binom{n}{k}',
    '{1 \over 23}'
  ].freeze

  TOLERANCE = 1.0

  def formula(latex, block:)
    visit edit_text_path(@text)
    find("#editor [contenteditable='true']").click
    block ? insert_block_formula : insert_inline_formula
    load_katex_css
    latex_input.set(latex)
    find(".lexxy-math-symbols__code").click
    assert_selector "lexxy-math-editor[data-code='hidden']"
    # The caret at the start: no frame is the current one (its ring would not
    # change its box, but the start keeps the drawing the same for all).
    execute_script(<<~JS, find("lexxy-math-editor .lexxy-math-editor__input", visible: :all))
      arguments[0].focus();
      arguments[0].setSelectionRange(0, 0);
      arguments[0].dispatchEvent(new Event("select"));
    JS
  end

  # { field => { frame:, ink:, beside: } } once two measurements a frame apart agree.
  def measured
    previous = nil
    20.times do
      now = evaluate_async_script(<<~JS)
        const done = arguments[0];
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const preview = document.querySelector("lexxy-math-editor .lexxy-math-editor__preview");
          const pen = document.createElement("canvas").getContext("2d");
          const range = document.createRange();
          const ink = (elements) => {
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
            return real.length && [
              Math.min(...real.map((b) => b[0])), Math.min(...real.map((b) => b[1])),
              Math.max(...real.map((b) => b[2])), Math.max(...real.map((b) => b[3])),
            ];
          };
          const lines = [...preview.querySelectorAll(".frac-line")].map((line) => line.getBoundingClientRect());
          const result = {};
          for (const frame of preview.querySelectorAll(".lexxy-math-symbols__field")) {
            const box = frame.getBoundingClientRect();
            // Its own ink and that of the places inside it (data-inside).
            const fields = [frame.dataset.field, ...(frame.dataset.inside || "").split(" ").filter(Boolean)];
            const drawn = ink(fields.flatMap((field) => [...preview.querySelectorAll(`[data-piece="${field}"]`)]));
            if (!drawn) continue;
            // A fraction's line at the ink's height, within reach left or right.
            const beside = lines.some((line) =>
              line.top < drawn[3] && drawn[1] < line.bottom &&
              (Math.abs(line.left - box.right) < 6 || Math.abs(box.left - line.right) < 6));
            result[frame.dataset.field] = { frame: [box.left, box.top, box.right, box.bottom], ink: drawn, beside };
          }
          done(result);
        }));
      JS
      return now if now == previous && now.any?
      previous = now
      sleep 0.05
    end
    previous
  end

  def check_frames(latex, block:)
    formula(latex, block: block)
    frames = measured
    assert frames.any?, "#{latex}: no frames drawn"
    frames.each do |field, data|
      frame, ink, beside = data.values_at("frame", "ink", "beside")
      where = "#{block ? "block" : "inline"} #{latex}, frame #{field}: frame #{frame.map { |v| v.round(1) }} round ink #{ink.map { |v| v.round(1) }}"
      top, bottom = ink[1] - frame[1], frame[3] - ink[3]
      left, right = ink[0] - frame[0], frame[2] - ink[2]
      assert_in_delta top, bottom, TOLERANCE, "#{where}: room above #{top.round(2)} vs below #{bottom.round(2)}"
      unless beside
        assert_in_delta left, right, TOLERANCE, "#{where}: room left #{left.round(2)} vs right #{right.round(2)}"
      end
      # Never cut a side: the ink's left and right edges are inside the frame.
      assert_operator left, :>=, -TOLERANCE, "#{where}: cuts the ink on the left"
      assert_operator right, :>=, -TOLERANCE, "#{where}: cuts the ink on the right"
    end
  end

  FORMULAS.each do |latex|
    test "frames stand evenly in a block formula: #{latex}" do
      check_frames(latex, block: true)
    end

    test "frames stand evenly in an inline formula: #{latex}" do
      check_frames(latex, block: false)
    end
  end
end
