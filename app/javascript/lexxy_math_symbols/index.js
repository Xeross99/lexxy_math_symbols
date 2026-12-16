import {
  BlockMathNode,
  INSERT_BLOCK_MATH_COMMAND,
  INSERT_INLINE_MATH_COMMAND,
  InlineMathNode,
  MathExtension,
  renderMath,
} from "lexxy-math";
import { MathSymbolsPalette } from "lexxy_math_symbols/palette";
import { MATH_BLOCK_ICON, MATH_INLINE_ICON } from "lexxy_math_symbols/icons";
import { localeOf, t } from "lexxy_math_symbols/i18n";

export { CATEGORIES, ITEMS } from "lexxy_math_symbols/catalog";
export {
  categoryLabel,
  itemKeywords,
  itemLabel,
  localeData,
  localeOf,
  registerLocale,
  resolveLocale,
  t,
} from "lexxy_math_symbols/i18n";
export {
  MathSymbolsPalette,
  forgetSearchFields,
  insertLatex,
  labelOf,
  markCurrentPlace,
  moveToSlot,
  previewLatex,
  filledPlacesOf,
  placeAt,
  search,
  slotsOf,
} from "lexxy_math_symbols/palette";
export { FULL_SET, editorSymbolSet, findSymbol, symbolSet } from "lexxy_math_symbols/sets";

if (!customElements.get("lexxy-math-symbols")) {
  customElements.define("lexxy-math-symbols", MathSymbolsPalette);
}

// Gives lexxy-math's editor (<lexxy-math-editor>, the LaTeX input that opens
// over a formula) the palette under its preview. lexxy-math defines the
// element and keeps one per Lexxy editor; its `show` is wrapped once: the
// first show adds the palette (connectedCallback cannot be wrapped: the
// browser takes it from the class when the element is defined), each show
// marks the mode (block-only entries are dimmed inline), starts the palette
// afresh and keeps the panel inside the editor, as does one listener on the
// window's resize while a panel is open.
export function installPalette() {
  const MathEditor = customElements.get("lexxy-math-editor");
  if (!MathEditor || MathEditor.prototype.hasSymbolsPalette) return;

  const { show } = MathEditor.prototype;
  Object.assign(MathEditor.prototype, {
    hasSymbolsPalette: true,

    show(latex, anchor, options = {}) {
      this.dataset.mode = options.displayMode ? "block" : "inline";
      if (!this.querySelector("lexxy-math-symbols")) {
        this.append(document.createElement("lexxy-math-symbols"));
      }
      show.call(this, latex, anchor, options);
      anchors.set(this, anchor);
      this.querySelector("lexxy-math-symbols").reset();
      keepInsideEditor(this);
    },
  });
  window.addEventListener("resize", realign);
  // lexxy-math links KaTeX's stylesheet at its first drawing: now, so that
  // the stylesheet and fonts are in before the first panel opens and its
  // frames are measured in them. Only the page's head changes.
  renderMath("x");
}

const anchors = new WeakMap();

// On a resize the formula moves with the text: the panel goes back under it,
// placed as lexxy-math places it (4px below, left edges aligned), then back
// inside the editor.
function realign() {
  for (const panel of document.querySelectorAll("lexxy-math-editor:not([hidden])")) {
    const anchor = anchors.get(panel);
    const editor = panel.closest("lexxy-editor");
    if (anchor?.isConnected && editor) {
      const box = anchor.getBoundingClientRect();
      const frame = editor.getBoundingClientRect();
      panel.style.top = `${box.bottom - frame.top + 4}px`;
      panel.style.left = `${box.left - frame.left}px`;
    }
    keepInsideEditor(panel);
  }
}

function keepInsideEditor(panel) {
  const editor = panel.closest("lexxy-editor");
  if (!editor) return;
  const overflow = panel.getBoundingClientRect().right - editor.getBoundingClientRect().right;
  if (overflow > 0) {
    panel.style.left = `${Math.max(0, parseFloat(panel.style.left || 0) - overflow)}px`;
  }
}

installPalette();

// In Polish; the editor shows them in its own language (t("emptyInline"),
// t("emptyBlock")).
export const EMPTY_INLINE = t("emptyInline");
export const EMPTY_BLOCK = t("emptyBlock");

// An empty formula in the editor: lexxy-math shows "$\ldots$" in the text and
// "Click to add math formula" for a block, which say nothing to someone who
// does not know LaTeX. Only the editor's DOM changes (createDOM/updateDOM),
// never the saved HTML (exportDOM).
//
// In the editor's language: createDOM makes a node's element before it is in
// the page, so the language comes from the Lexical editor's root (Lexical
// passes the editor to createDOM), else the page's. updateDOM's element is
// in the page already.
export function installPlaceholders() {
  if (InlineMathNode.prototype.hasSymbolsPlaceholder) return;
  for (const [Node, mark] of [
    [InlineMathNode, markEmptyInline],
    [BlockMathNode, markEmptyBlock],
  ]) {
    const { createDOM, updateDOM } = Node.prototype;
    Object.assign(Node.prototype, {
      hasSymbolsPlaceholder: true,
      createDOM(...args) {
        const dom = createDOM.apply(this, args);
        const root = args[1]?.getRootElement?.();
        mark(dom, !this.__latex, localeOf(root || document.documentElement));
        return dom;
      },
      updateDOM(previous, dom, ...rest) {
        const result = updateDOM.call(this, previous, dom, ...rest);
        mark(dom, !this.__latex, localeOf(dom));
        return result;
      },
    });
  }
}

function markEmptyInline(span, empty, locale) {
  span.classList.toggle("lexxy-math-inline--empty", empty);
  if (empty) span.textContent = t("emptyInline", {}, locale);
}

function markEmptyBlock(figure, empty, locale) {
  const preview = figure.querySelector(".lexxy-math-block__preview");
  if (empty && preview) preview.textContent = t("emptyBlock", {}, locale);
}

installPlaceholders();

// lexxy-math's extension with the toolbar's two buttons (inline formula,
// block formula) before Lexxy's right-hand group. Configure it in place of
// MathExtension:
//
//   configure({ global: { extensions: [MathSymbolsExtension] }, default: { math: true } })
export default class MathSymbolsExtension extends MathExtension {
  initializeToolbar(toolbar) {
    super.initializeToolbar(toolbar);
    const anchor = toolbar.querySelector(".lexxy-editor__toolbar-button--push-right");
    const locale = localeOf(toolbar);
    const inline = toolbarButton(toolbar, {
      name: "lexxy-math-inline",
      icon: MATH_INLINE_ICON,
      title: t("insertInline", {}, locale),
      command: INSERT_INLINE_MATH_COMMAND,
    });
    const block = toolbarButton(toolbar, {
      name: "lexxy-math-block",
      icon: MATH_BLOCK_ICON,
      title: t("insertBlock", {}, locale),
      command: INSERT_BLOCK_MATH_COMMAND,
    });
    block.classList.add("lexxy-editor__toolbar-group-end");
    toolbar.insertBefore(inline, anchor);
    toolbar.insertBefore(block, anchor);
  }
}

function toolbarButton(toolbar, { name, icon, title, command }) {
  const button = document.createElement("button");
  button.type = "button";
  button.name = name;
  button.className = "lexxy-editor__toolbar-button";
  button.title = title;
  button.innerHTML = icon;
  button.addEventListener("click", () => {
    toolbar.editor.update(() => toolbar.editor.dispatchCommand(command));
    toolbar.editor.focus();
  });
  return button;
}
