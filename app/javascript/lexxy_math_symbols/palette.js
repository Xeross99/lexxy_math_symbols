import { renderMath } from "lexxy-math";
import { CARET, ITEMS } from "lexxy_math_symbols/catalog";
import {
  DEFAULT_LOCALE,
  categoryLabel,
  itemKeywords,
  itemLabel,
  localeData,
  localeOf,
  t,
} from "lexxy_math_symbols/i18n";
import { FULL_SET, editorSymbolSet } from "lexxy_math_symbols/sets";
import { MATH_BLOCK_ICON } from "lexxy_math_symbols/icons";
import {
  balanced,
  removable,
  removal,
  snap,
  stopsOf,
  tokensOf,
  typed,
} from "lexxy_math_symbols/structure";

const RECENT_KEY = "lexxy-math-symbols:recent";
const RECENT_LIMIT = 30;
const SEARCH_LIMIT = 150;
const RECENT = { key: "recent", icon: r`\circlearrowleft` };
// A set's symbols outside its categories (see sets.js).
const SELECTED = { key: "selected", icon: r`\checkmark` };

function r(strings) {
  return strings.raw[0];
}

// Puts a catalog entry's LaTeX into a text input at its caret. A template's
// slot (‸, else the first empty {}) takes the selected text and the caret;
// a command never runs into the letter after it (\alpha + x → \alpha x).
export function insertLatex(input, insert) {
  const { selectionStart: start, selectionEnd: end, value } = input;
  const selected = value.slice(start, end);
  let text = insert;
  let caret;

  const mark = text.indexOf(CARET);
  const slot = mark >= 0 ? mark : text.indexOf("{}") >= 0 ? text.indexOf("{}") + 1 : -1;
  if (mark >= 0) text = text.replace(CARET, "");
  if (slot >= 0) {
    text = text.slice(0, slot) + selected + text.slice(slot);
    caret = slot + selected.length;
  } else {
    caret = text.length;
  }

  if (/\\[a-zA-Z]+$/.test(text) && /^[a-zA-Z]/.test(value.slice(end))) text += " ";
  if (/\\[a-zA-Z]+$/.test(value.slice(0, start)) && /^[a-zA-Z]/.test(text)) {
    text = ` ${text}`;
    caret += 1;
  }
  if (slot < 0) caret = text.length;
  // Right after `^` or `_`, before the script's one piece (`b^|2`): put
  // there alone, the text would take the script's place and push the piece
  // onto the line (`b^32` is b³·2). It goes in braces with the piece
  // (`b^{3|2}`), so the power stays a power.
  let replaced = end;
  const piece = start === end ? barePieceAt(value, start) : null;
  if (piece !== null) {
    text = `{${text}${value.slice(start, piece)}}`;
    caret += 1;
    replaced = piece;
  }

  // insertText goes through the browser's own editing, so Cmd/Ctrl+Z and
  // Shift+Cmd+Z (or Ctrl+Y) undo and redo an insertion as they do typing,
  // and it fires the input event that redraws lexxy-math's preview.
  // setRangeText, which leaves no undo step, only where insertText fails.
  input.focus();
  input.setSelectionRange(start, replaced);
  // Safari may answer true and change nothing (inside a beforeinput): the
  // text is checked, not the answer.
  const before = input.value;
  if (
    !editing(input, () => document.execCommand("insertText", false, text)) ||
    input.value === before
  ) {
    input.setRangeText(text, start, replaced, "end");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  input.setSelectionRange(start + caret, start + caret);
  // A caret moved by script fires no event of its own: the palette marks its
  // place in the preview on this one.
  input.dispatchEvent(new Event("select", { bubbles: true }));
}

// The empty places a template leaves to be filled: an empty {} or [], an
// empty cell of an environment (between \begin{…}, &, \\, \end{…}), an
// empty side of \over and its kin. Each is { start, end, at }: the place
// spans start to end (blanks only), the caret goes to `at`.
const INFIX = String.raw`\\(?:over|choose|atop|brace|brack)(?![a-zA-Z])|\\above\{[^}]*\}`;
const OPENS = String.raw`\\begin\{[a-zA-Z*]+\}(?:\[[^\]]*\]|\{[^}]*\})*|(?<!\\)&=?|\\\\|(?<!\\)\{|${INFIX}`;
const CLOSES = String.raw`(?<!\\)&|\\\\|\\end\{|(?<!\\)\}|${INFIX}`;
// Blank: white space, or spacing only (`\ `, `\,`, `\quad`, `~`…), which
// draws nothing either.
const BLANK = String.raw`(?:\s|\\[ ,:;!>]|\\q?quad(?![a-zA-Z])|(?<!\\)~)*`;
const CELL = new RegExp(
  String.raw`(${OPENS})(${BLANK})(?=${CLOSES})|(?<!\\)(\[)(${BLANK})(?=\])`,
  "g",
);

export function slotsOf(value) {
  const slots = new Map();
  for (const match of value.matchAll(CELL)) {
    const opening = match[1] ?? match[3];
    const blank = match[2] ?? match[4];
    const start = match.index + opening.length;
    // Into a blank of white space; before spacing (`\ `), not inside it.
    const at = /^\s+$/.test(blank) ? start + 1 : start;
    slots.set(at, { start, end: start + blank.length, at });
  }
  return [...slots.values()].sort((a, b) => a.at - b.at);
}

// The preview with a template's places shown. lexxy-math draws `\frac{}{}`
// as a bare line, which looks as if nothing went in: each empty place (see
// slotsOf; of the empty [] only \sqrt[]{}'s index, see shownSlotsOf) gets a
// square. A filled one (a non-empty {} argument, an environment's cell, a
// side of \over, see filledPlacesOf: `2a` in \frac{…}{2a}) gets a light
// frame. A click on either puts the caret
// there (`placeAt`), so a place is filled or changed without finding it in
// the LaTeX.
//
// Each place is marked by a colour of its own, its number in the last two
// digits (#0a0bNN a square, #0a0cNN a frame's content), which `markPlaces`
// turns into classes after KaTeX has drawn it. Inside \text{} a square needs
// math mode ($…$); where a mark breaks the formula (a colour's or an
// environment's name, a dimension) the place stays unmarked. Null where there
// is no place or the formula fails anyway: the preview stays lexxy-math's.
// Only the preview: the input's text never changes.
const SLOT_COLOR = "#0a0b";
const FIELD_COLOR = "#0a0c";
const CARET_COLOR = "#0a0d";
const MARK_COLOR = /#0a0[bcd][0-9a-f]{2}/i;
// The caret, with the code hidden: a rule from a letter's depth to a digit's
// height, of no height for KaTeX (\smash) and no width, so the formula round
// it never moves; the stylesheet draws it as a thin bar. Not \rlap: its box
// is placed absolutely with no top, and in KaTeX's stacked layers (a cell, a
// numerator, a script) the bar slid down by half a line. Not a width and a
// kern back: without KaTeX's stylesheet the rule has no border, the kern
// stays. In mu (18mu = 1em), which a script scales down with its letters
// (KaTeX keeps a rule's em and ex the text's in a script): -0.2em to 0.65em,
// as a taller box grows CSS's line in plain text by a pixel. A script's mu
// is 1.171/18 of its em (its quad), so there the bar would be 82% of the
// text's, as tall as the letters beside the power: in a script (smallAt) it
// is 0.7/0.82 as long, 70% of the text's, as the script's letters are.
const caretMark = (small) =>
  small
    ? String.raw`\smash{\textcolor{${CARET_COLOR}00}{\rule[-3.07mu]{0mu}{13.06mu}}}`
    : String.raw`\smash{\textcolor{${CARET_COLOR}00}{\rule[-3.6mu]{0mu}{15.3mu}}}`;
const hex = (at) => at.toString(16).padStart(2, "0");
const slotMark = (at) => String.raw`\textcolor{${SLOT_COLOR}${hex(at)}}{\square}`;

// The empty places the preview shows a square for: an empty [] only as a
// root's index (\sqrt[]{x}, a small square); elsewhere an optional argument
// takes a dimension or a name, which a square would break.
function shownSlotsOf(value) {
  return slotsOf(value).filter(
    (slot) => value[slot.start - 1] !== "[" || /\\sqrt\s*\[$/.test(value.slice(0, slot.start)),
  );
}

// The filled places (each with something in it, not blank, see BLANK):
// - every {…} argument, but an environment's name and arguments, and a
//   group with one \over (or its kin) in it, whose sides are places instead
//   (`{1 \over 2a}`; so is a whole formula with one \over);
// - every cell of an environment (between \begin{…}, &, \\ and \end{…});
// - a script's one piece without braces (the 2 of `b^2`, the \alpha of
//   `x_\alpha`): `bare`, the caret is in it only before the piece (`b^|2`;
//   after it, `b^2|`, it is on the line again), and a press puts it there.
// Each is { start, end, from, to, side, bare }: start to end is what its
// frame goes round (a cell's or a side's without the white space round it),
// from to to the whole place (the caret anywhere there is in it); `side`
// marks a fraction's numerator or denominator (its press area is the line's
// width).
const INFIX_AT = new RegExp(`^(?:${INFIX})`);
// \begin{…} with its arguments (a column spec, a number of columns, the
// alignment of matrix*).
const BEGIN_AT =
  /^\\begin\s*\{(?:(?:array|darray|subarray|alignat\*?|alignedat)\}(?:\s*\[[^\]]*\])?\s*\{[^{}]*\}|[a-zA-Z]+\*\}(?:\s*\[[^\]]*\])?|[a-zA-Z*]+\})/;
const END_AT = /^\\end\s*\{[a-zA-Z*]+\}/;
const ROW_AT = /^\\\\(?:\s*\[[^\]]*\])?/;
const RULES = /^(?:\s*\\h(?:dash)?line(?![a-zA-Z]))+/;
const BARE_SCRIPT = /^\s*(\\[a-zA-Z]+|[^\s{}\\&^_'$%#~[\]])/u;
export function filledPlacesOf(value) {
  const fields = [];
  const blank = new RegExp(`^${BLANK}$`);
  const push = (from, to, { trim = false, side = false } = {}) => {
    if (trim) from += value.slice(from, to).match(RULES)?.[0].length ?? 0;
    if (blank.test(value.slice(from, to))) return;
    let start = from;
    let end = to;
    if (trim) {
      while (/\s/.test(value[start])) start++;
      while (/\s/.test(value[end - 1]) && value[end - 2] !== "\\") end--;
    }
    fields.push({ start, end, from, to, side });
  };
  // The sides of a group with one \over in it.
  const sides = (group, end) => {
    if (group.infix.length !== 1) return false;
    const [infix] = group.infix;
    push(group.start, infix.start, { trim: true, side: true });
    push(infix.end, end, { trim: true, side: true });
    return true;
  };
  const numerators = new Set();
  const root = { kind: "root", start: 0, infix: [] };
  const open = [root];
  for (let at = 0; at < value.length; at++) {
    const char = value[at];
    const group = open.at(-1);
    if (char === "\\") {
      const rest = value.slice(at);
      const infix = group.kind !== "env" && INFIX_AT.exec(rest);
      const begin = BEGIN_AT.exec(rest);
      const row = group.kind === "env" && ROW_AT.exec(rest);
      const end = group.kind === "env" && END_AT.exec(rest);
      if (infix) {
        group.infix.push({ start: at, end: at + infix[0].length });
        at += infix[0].length - 1;
      } else if (begin) {
        open.push({ kind: "env", start: at + begin[0].length, infix: [] });
        at += begin[0].length - 1;
      } else if (row || end) {
        push(group.start, at, { trim: true });
        if (end) open.pop();
        else group.start = at + row[0].length;
        at += (row || end)[0].length - 1;
      } else at++;
      continue;
    }
    if (char === "^" || char === "_") {
      const piece = BARE_SCRIPT.exec(value.slice(at + 1));
      if (piece && (piece[1][0] !== "\\" || bareCommand(piece[1]))) {
        const start = at + 1 + piece[0].length - piece[1].length;
        const end = start + piece[1].length;
        fields.push({ start, end, from: start, to: start, side: false, bare: true });
      }
    }
    if (char === "&" && group.kind === "env") {
      push(group.start, at, { trim: true });
      group.start = at + 1;
    }
    if (char === "{") open.push({ kind: "brace", brace: at, start: at + 1, infix: [] });
    if (char === "}" && group.kind === "brace") {
      open.pop();
      const before = value.slice(0, group.brace);
      // \frac's numerator, and the denominator right after it.
      const closing = before.match(/\}\s*$/);
      const numerator = /\\[dtc]?frac\s*$/.test(before);
      if (numerator) numerators.add(at);
      const side = numerator || (closing && numerators.has(group.brace - closing[0].length));
      if (!sides(group, at)) push(group.start, at, { side });
    }
  }
  sides(root, value.length);
  return fields.sort((a, b) => a.start - b.start || b.end - a.end);
}

// The commands that take no argument (a symbol such as \Delta, \sum): the
// caret's bar may follow them. After any other command it would become its
// argument (\hat x, \kern1em).
let BARE_COMMANDS = null;
const bareCommand = (text) => {
  BARE_COMMANDS ??= new Set(
    ITEMS.map((item) => item.insert.trim()).filter((insert) => /^\\[a-zA-Z]+$/.test(insert)),
  );
  return BARE_COMMANDS.has(text.trim());
};
const SCRIPT = /^[\^_']$/;

// The end of a script's one piece without braces (the 2 of `b^2`, the
// \alpha of `x_\alpha`) when `at` is right after its `^` or `_`, else null:
// what is put there must go in braces with the piece (see insertLatex).
// A command that takes arguments (`b^\frac12`) is no such piece.
export function barePieceAt(value, at) {
  const before = tokensOf(value).find((token) => token.end === at);
  if (!before || !/^[\^_]$/.test(before.text)) return null;
  const piece = BARE_SCRIPT.exec(value.slice(at));
  if (!piece || (piece[1][0] === "\\" && !bareCommand(piece[1]))) return null;
  return at + piece[0].length;
}

// Where the preview shows the caret, with the code hidden: { edits } that put
// the bar (caretMark) at a stop of the caret (see stopsOf), or null where it
// shows none: a selection, an empty place (its square, `--current`, is the
// caret), a stop where the bar would change what the formula means (after
// `^`, `_` or a command that takes an argument, unless what follows can be
// braced with it). Before `^`, `_` or `'` the bar would be the script's base:
// the base goes in braces with it (`{b|}^2`); right after `^`/`_` the
// script's one piece does (`^{|2}`). Each edit is { at, text, rank } (see
// previewLatex's fill: -1 goes left of a frame's closing brace at the same
// place, 3 right of an opening).
export function caretOf(value, from, to) {
  if (from !== to || !value.trim() || !stopsOf(value).includes(from)) return null;
  if (shownSlotsOf(value).some((slot) => slot.start <= from && from <= slot.end)) return null;
  const tokens = tokensOf(value);
  const next = tokens.findIndex((token) => token.start === from);
  const prev = tokens.findIndex((token) => token.end === from);
  const before = tokens[prev];
  const after = tokens[next];
  const plain = (token) =>
    token &&
    ((token.kind === "char" && !/^[\s&^_'{}[\]]$/.test(token.text)) ||
      token.kind === "symbol" ||
      (token.kind === "command" && bareCommand(token.text)));
  // May the bar follow the token at `index` (nothing takes it as an argument)?
  const free = (index) => {
    const token = tokens[index];
    if (!token) return true;
    if (token.kind === "command") return bareCommand(token.text);
    return !/^[\^_]$/.test(token.text);
  };
  if (after && SCRIPT.test(after.text)) {
    if (!plain(before) || before.kind === "command" || !free(prev - 1)) return null;
    return {
      edits: [
        { at: before.start, text: "{", rank: 3 },
        { at: from, text: `${caretMark(smallAt(value, from))}}`, rank: -1 },
      ],
    };
  }
  if (before && /^[\^_]$/.test(before.text)) {
    if (!plain(after) || (after.kind === "command" && !free(next))) return null;
    return {
      edits: [
        { at: from, text: `{${caretMark(smallAt(value, from))}`, rank: 3 },
        { at: after.end, text: "}", rank: -1 },
      ],
    };
  }
  if (!free(prev)) return null;
  return { edits: [{ at: from, text: caretMark(smallAt(value, from)), rank: null }] };
}

// The preview's LaTeX, drawn larger than the formula in the text: a \frac or
// \binom outside a script becomes \dfrac or \dbinom, so a fraction in a
// fraction (or any fraction of an inline formula) is drawn at the size of the
// text, not of a script, and its places can be read and pressed. Only the
// text given to KaTeX for the preview: the input and the saved formula never
// see it. Not a global \displaystyle, which would move the limits of \sum and
// \int of an inline formula. A script stays small: what follows ^ or _, the
// index of \sqrt[…], the arguments of \tfrac, \tbinom, \overset, \underset,
// \stackrel, \substack and of the x-arrows, smallmatrix and subarray, and
// what follows \textstyle, \scriptstyle or \scriptscriptstyle in its group.
// \cfrac is drawn large already; \over is left as it is. \frac → \dfrac keeps
// every argument where it was, so the marks of previewLatex still fit.
const SMALL_ARGUMENTS = {
  tfrac: 2,
  tbinom: 2,
  overset: 1,
  underset: 1,
  stackrel: 1,
  substack: 1,
};
const SMALL_STYLE = /^(?:text|script|scriptscript)style$/;
const SMALL_ENVIRONMENT = /^\s*\{(smallmatrix|subarray)\}/;
const X_ARROW = /^x[a-zA-Z]*(?:arrow|harpoons?|mapsto|tofrom|equal)$/;
const LARGE = { frac: "dfrac", binom: "dbinom" };

export function previewStyle(latex) {
  return styled(latex).out;
}

// Whether what is put at `at` of a formula is drawn at a script's size, as
// previewStyle draws it (the 2 of `x^{2}` and `x^2`, a \tfrac's parts).
export function smallAt(latex, at) {
  return styled(latex, at).small;
}

function styled(latex, stop = -1) {
  // A group: whether it is small, what closes it, and whether the atoms that
  // come next in it (the arguments of a command, a script) are small.
  const groups = [{ small: false, close: null, next: [] }];
  let out = "";
  let small = false; // at `stop`
  const smallHere = (group) => group.small || group.next[0] === true;
  let bracket = false; // after \sqrt or an x-arrow: a `[` is a small index
  for (let at = 0; at < latex.length; at++) {
    const group = groups.at(-1);
    if (at === stop) small = smallHere(group);
    const char = latex[at];
    // Whether the atom starting here is small (it takes one queued place).
    const atom = () => group.small || (group.next.length ? group.next.shift() : false);
    if (/\s/.test(char)) {
      out += char;
      continue;
    }
    if (char === "[" && bracket) {
      bracket = false;
      groups.push({ small: true, close: "]", next: [] });
      out += char;
      continue;
    }
    bracket = false;
    if (char === "\\") {
      // A backslash at the very end (`\frac` being typed, the code shown) has
      // no name: it stays as it is.
      const name = /^\\(?:[a-zA-Z]+|[^])?/.exec(latex.slice(at))[0].slice(1);
      at += name.length;
      if (name === "end" && group.close === "env") {
        const env = SMALL_ENVIRONMENT.exec(latex.slice(at + 1));
        if (env) {
          groups.pop();
          out += `\\end${env[0]}`;
          at += env[0].length;
          continue;
        }
      }
      if (name === "begin") {
        const env = SMALL_ENVIRONMENT.exec(latex.slice(at + 1));
        if (env) {
          atom();
          out += `\\begin${env[0]}`;
          at += env[0].length;
          groups.push({ small: true, close: "env", next: [] });
          continue;
        }
      }
      if (SMALL_STYLE.test(name)) group.small = true;
      const small = /^[a-zA-Z]/.test(name) ? atom() : false;
      if (LARGE[name] && !small) {
        out += `\\${LARGE[name]}`;
        continue;
      }
      if (LARGE[name]) group.next.unshift(true, true);
      if (SMALL_ARGUMENTS[name]) group.next.unshift(...Array(SMALL_ARGUMENTS[name]).fill(true));
      if (X_ARROW.test(name)) group.next.unshift(true);
      bracket = name === "sqrt" || X_ARROW.test(name);
      out += `\\${name}`;
      continue;
    }
    out += char;
    if (char === "{") groups.push({ small: atom(), close: "}", next: [] });
    else if (char === group.close && groups.length > 1) groups.pop();
    else if (char === "^" || char === "_") group.next.unshift(true);
    else atom();
  }
  if (stop >= latex.length) small = smallHere(groups.at(-1));
  return { out, small };
}

// `options.caret`: { from, to } of the input's selection, to show the caret
// (see caretOf); the rest goes to KaTeX.
export function previewLatex(value, render = renderMath, options = {}) {
  const { caret: selection, ...katexOptions } = options;
  options = katexOptions;
  const caret = selection ? caretOf(value, selection.from, selection.to) : null;
  const places = [
    ...shownSlotsOf(value)
      .slice(0, 256)
      .map((slot, at) => ({
        ...slot,
        color: `${SLOT_COLOR}${hex(at)}`,
        marks: [slotMark(at), `$${slotMark(at)}$`],
      })),
    ...filledPlacesOf(value)
      .slice(0, 256)
      .map((field, at) => ({ ...field, color: `${FIELD_COLOR}${hex(at)}`, wraps: true })),
    ...(caret ? [{ color: `${CARET_COLOR}00`, caret }] : []),
  ];
  if (!places.length) return null;
  // KaTeX's red for what it cannot read (a command unknown in text mode), and
  // the marks it draws: an argument it ignores (\genfrac's delimiter) has none.
  // Read as the preview draws it (previewStyle), the marks in.
  const read = (latex) => {
    const html = render(previewStyle(latex), options);
    if (html.includes("katex-error")) return null;
    return {
      failed: html.split("#cc0000").length,
      shown: new Set(
        [...html.matchAll(new RegExp(`color:(${MARK_COLOR.source})`, "gi"))].map((match) =>
          match[1].toLowerCase(),
        ),
      ),
    };
  };
  const plain = read(value);
  if (!plain) return null;
  // Edits from the end, so that each one's place is still where it was; at
  // one position a frame's closing brace goes before an opening, an opening
  // before a square, an outer frame's opening before an inner one's.
  const fill = (chosen) => {
    const edits = [];
    places.forEach((place, at) => {
      if (!chosen[at]) return;
      if (place.caret) {
        // Left of a frame's closing brace at the same place (the caret is in
        // the frame, `ada|}`), right of an opening one (`{|ada`).
        for (const edit of place.caret.edits) {
          // Not a bare script's (`b^2|` is after the script).
          const closes = places.some(
            (other) => other.wraps && !other.bare && other.end === edit.at,
          );
          edits.push({
            at: edit.at,
            end: edit.at,
            text: edit.text,
            rank: edit.rank ?? (closes ? -1 : 3),
            size: 0,
          });
        }
      } else if (place.wraps) {
        // A script's bare piece is braced with its mark: `^\textcolor…`
        // would be no script at all.
        const [open, close] = place.bare ? ["{", "}}"] : ["", "}"];
        edits.push({ at: place.end, end: place.end, text: close, rank: 0, size: 0 });
        edits.push({
          at: place.start,
          end: place.start,
          text: String.raw`${open}\textcolor{${place.color}}{`,
          rank: 1,
          size: place.end - place.start,
        });
      } else {
        edits.push({ at: place.start, end: place.end, text: chosen[at], rank: 2, size: 0 });
      }
    });
    edits.sort((a, b) => b.at - a.at || b.rank - a.rank || a.size - b.size);
    let text = value;
    for (const edit of edits) text = text.slice(0, edit.at) + edit.text + text.slice(edit.end);
    return text;
  };
  const fits = (chosen) => {
    const marked = read(fill(chosen));
    return (
      marked &&
      marked.failed <= plain.failed &&
      places.every((place, at) => !chosen[at] || marked.shown.has(place.color))
    );
  };
  const choicesOf = (place) => (place.wraps || place.caret ? [true] : place.marks);
  const chosen = places.map((place) => choicesOf(place)[0]);
  if (fits(chosen)) return fill(chosen);
  // One place at a time: the first mark that keeps the formula whole and
  // shows, else none.
  chosen.fill(null);
  places.forEach((place, at) => {
    chosen[at] =
      choicesOf(place).find((mark) => {
        chosen[at] = mark;
        return fits(chosen);
      }) ?? null;
  });
  return chosen.some(Boolean) ? fill(chosen) : null;
}

// KaTeX's marks (by their colour) become `.lexxy-math-symbols__slot` (with
// `data-slot`) for a square, and a frame for a filled place: one box over all
// it drew of the place (KaTeX colours each piece, there is no element round
// it), with the places inside it. MathML reads neither.
function markPlaces(preview, value) {
  const pieces = new Map();
  for (const element of preview.querySelectorAll(
    `[style*="${SLOT_COLOR}"], [style*="${FIELD_COLOR}"]`,
  )) {
    const color = element.getAttribute("style").match(MARK_COLOR)?.[0].toLowerCase();
    element.style.removeProperty("color");
    if (!color) continue;
    const at = parseInt(color.slice(-2), 16);
    if (color.startsWith(SLOT_COLOR)) {
      element.classList.add("lexxy-math-symbols__slot");
      element.dataset.slot = at;
    } else {
      // Which place it draws (the frames' tests measure by it).
      element.dataset.piece = at;
      pieces.set(at, [...(pieces.get(at) || []), element]);
    }
  }
  // The caret's bar: drawn by the stylesheet (it blinks), never read out.
  for (const element of preview.querySelectorAll(`.katex-html [style*="${CARET_COLOR}"]`)) {
    element.style.removeProperty("color");
    element.classList.add("lexxy-math-symbols__caret");
    element.setAttribute("aria-hidden", "true");
  }
  for (const element of preview.querySelectorAll(`[mathcolor^="${CARET_COLOR}"]`)) {
    element.remove();
  }
  for (const element of preview.querySelectorAll(
    `[mathcolor^="${SLOT_COLOR}"], [mathcolor^="${FIELD_COLOR}"]`,
  )) {
    element.removeAttribute("mathcolor");
  }
  // MathML's copy of the source: the formula's own LaTeX, not the marks.
  const source = preview.querySelector('.katex-mathml annotation[encoding="application/x-tex"]');
  if (source) source.textContent = value;

  framePlaces(preview, value, pieces);
  // KaTeX's stylesheet and fonts may come after the first drawing (a CDN):
  // the frames follow the formula's size, and are drawn again once the fonts
  // are in (a letter's ink is measured in its font).
  const formula = preview.querySelector(".katex-html") || preview.firstElementChild;
  RESIZES.get(preview)?.disconnect();
  if (formula && window.ResizeObserver) {
    const observer = new ResizeObserver(() => framePlaces(preview, value, pieces));
    observer.observe(formula);
    // The preview's own size too: the formula moves in it (centred) when its
    // padding or width changes (the code shown or hidden).
    observer.observe(preview);
    RESIZES.set(preview, observer);
  }
  document.fonts?.ready.then(() => {
    if (formula?.isConnected) framePlaces(preview, value, pieces);
  });
}

const RESIZES = new WeakMap();

// A frame's room round what it frames, in pixels: less above and below, where
// a numerator's frame would touch the fraction's line.
const ROOM = { x: 3, y: 2 };
// A frame's least size, in the formula's em: a frame round a digit of a small
// fraction would be lower than the letters round it.
const LEAST = { width: 0.9, height: 1.1 };
// A frame's least distance from a fraction's line, in pixels: the current
// frame's ring (box-shadow 2px in palette.css) and 1px of air.
const CLEAR = 3;

// The span [from, to] grown to `least`, evenly, within [min, max]: what does
// not fit on one side goes to the other; a span over a limit is cut to it.
// (A frame's width; its height stays centred on the ink, framePlaces.)
function grown(from, to, least, min, max) {
  const more = Math.max(0, least - (to - from));
  let low = Math.max(min, Math.min(from, from - more / 2));
  let high = Math.min(max, to + Math.max(0, more - (from - low)));
  low = Math.max(min, Math.min(low, high - least));
  if (high < low) high = low = (Math.max(min, from) + Math.min(max, to)) / 2;
  return [low, high];
}

function framePlaces(preview, value, pieces) {
  for (const old of preview.querySelectorAll(".lexxy-math-symbols__field")) old.remove();
  const fields = filledPlacesOf(value);
  // The frames are placed from the preview's padding box (inside its border).
  const bounds = preview.getBoundingClientRect();
  const frame = {
    left: bounds.left + preview.clientLeft - preview.scrollLeft,
    top: bounds.top + preview.clientTop - preview.scrollTop,
  };
  const lines = [...preview.querySelectorAll(".frac-line")].map((line) => {
    const box = line.getBoundingClientRect();
    return {
      left: box.left - frame.left,
      right: box.right - frame.left,
      top: box.top - frame.top,
      bottom: box.bottom - frame.top,
    };
  });
  for (const [at, elements] of pieces) {
    const field = fields[at];
    if (!field) continue;
    const nested = fields
      .map((other, index) =>
        index !== at && other.start >= field.start && other.end <= field.end ? index : -1,
      )
      .filter((index) => index >= 0);
    const inside = nested.flatMap((index) => pieces.get(index) || []);
    const boxes = [...elements, ...inside].flatMap(inkOf);
    if (!boxes.length) continue;
    // The place's own em: a frame round an exponent's digits is as small as
    // they are (a full-size least height made it tall on one side only).
    const em = parseFloat(getComputedStyle(elements[0]).fontSize);
    const box = document.createElement("span");
    box.className = "lexxy-math-symbols__field";
    box.dataset.field = at;
    // A place with places in it (a numerator with a root) shows its frame only
    // when the caret is in it: frames in frames are clutter. A bare script's
    // piece in it (`x^2` in a numerator) shows no frame: that is no clutter.
    if (nested.some((index) => !fields[index].bare && pieces.get(index)?.length)) {
      box.dataset.outer = "";
    }
    // A script's bare piece (the 2 of `x^2`) too: every power of a long
    // formula framed would be a grid of boxes. Pressed all the same.
    if (field.bare) box.dataset.bare = "";
    // The places inside it, whose ink it frames too (the tests measure by it).
    if (nested.length) box.dataset.inside = nested.join(" ");
    box.setAttribute("aria-hidden", "true");
    const ink = {
      left: Math.min(...boxes.map((b) => b.left)) - frame.left,
      top: Math.min(...boxes.map((b) => b.top)) - frame.top,
      right: Math.max(...boxes.map((b) => b.right)) - frame.left,
      bottom: Math.max(...boxes.map((b) => b.bottom)) - frame.top,
    };
    // At least LEAST, grown evenly, but never over a fraction's line that is
    // not its own content (a numerator's frame over its own line, a frame in
    // a numerator over the outer line), its 2px ring included (CLEAR). Wider
    // is fine: what it cannot grow towards a line beside it, it grows away
    // from it. Taller only as far as it fits both above and below: else the
    // frame is lower, even ROOM cut (the press zone, HIT, stays large).
    const outside = lines.filter(
      (line) =>
        !(
          line.left < ink.right &&
          ink.left < line.right &&
          line.top < ink.bottom &&
          ink.top < line.bottom
        ),
    );
    // A line beside the ink (at its height, left or right of it) limits the
    // frame's width; one above or under it, its height.
    const beside = outside.filter((line) => line.top < ink.bottom && ink.top < line.bottom);
    const [left, right] = grown(
      ink.left - ROOM.x,
      ink.right + ROOM.x,
      LEAST.width * em,
      Math.max(
        ...beside.filter((line) => line.right <= ink.left).map((line) => line.right + CLEAR),
        -Infinity,
      ),
      Math.min(
        ...beside.filter((line) => line.left >= ink.right).map((line) => line.left - CLEAR),
        Infinity,
      ),
    );
    // Lines within reach of the frame's ring, its ends included (a fraction's
    // line shorter than the frame).
    const across = outside.filter(
      (line) => line.left < right + CLEAR && left - CLEAR < line.right && !beside.includes(line),
    );
    const ceiling = Math.max(
      ...across.filter((line) => line.bottom <= ink.top).map((line) => line.bottom + CLEAR),
      -Infinity,
    );
    const floor = Math.min(
      ...across.filter((line) => line.top >= ink.bottom).map((line) => line.top - CLEAR),
      Infinity,
    );
    // Exactly as much room above as below, always: a frame off-centre looks
    // crooked. Where a line leaves less than ROOM on one side, both sides get
    // that much, and where it leaves none (a small numerator right over its
    // line), the frame goes into the ink evenly at the top and the bottom,
    // never more than a quarter of it.
    const reach = Math.max(ROOM.y, (LEAST.height * em - (ink.bottom - ink.top)) / 2);
    const room = Math.max(
      -(ink.bottom - ink.top) / 4,
      Math.min(reach, ink.top - ceiling, floor - ink.bottom),
    );
    const top = ink.top - room;
    const bottom = ink.bottom + room;
    const fraction = field.side && elements[0].parentElement?.closest(".mfrac");
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    box.style.width = `${right - left}px`;
    box.style.height = `${bottom - top}px`;
    // A numerator or a denominator is pressed anywhere over its fraction's
    // line, not only on its ink (`1` over a long denominator).
    if (fraction) {
      const line = fraction.getBoundingClientRect();
      box.dataset.hitLeft = Math.max(0, left - (line.left - frame.left));
      box.dataset.hitRight = Math.max(0, line.right - frame.left - right);
    }
    preview.append(box);
  }
  markCurrentPlace(preview.closest("lexxy-math-editor"));
}

// The place the caret is in, marked in the preview (`--current`): the empty
// place's square, else the smallest frame round the caret. So a click on a
// square, Next blank or the arrow keys show where the next character goes.
export function markCurrentPlace(panel) {
  const input = panel?.querySelector(".lexxy-math-editor__input");
  const preview = panel?.querySelector(".lexxy-math-editor__preview");
  if (!input || !preview) return;
  for (const marked of preview.querySelectorAll(
    ".lexxy-math-symbols--current, .lexxy-math-symbols--inner",
  )) {
    marked.classList.remove("lexxy-math-symbols--current", "lexxy-math-symbols--inner");
  }
  const { value, selectionStart: from, selectionEnd: to } = input;
  // Nothing written: the one square drawPreview shows.
  if (!value.trim()) {
    preview
      .querySelector(".lexxy-math-symbols__slot")
      ?.classList.add("lexxy-math-symbols--current");
    return;
  }
  const around = (place) => (place.from ?? place.start) <= from && to <= (place.to ?? place.end);
  const slot = shownSlotsOf(value).findIndex(around);
  let current = slot >= 0 ? preview.querySelector(`[data-slot="${slot}"]`) : null;
  if (!current) {
    const fields = filledPlacesOf(value);
    const field = fields
      .map((place, at) => ({ ...place, at }))
      .filter(around)
      .sort((a, b) => a.end - a.start - (b.end - b.start))[0];
    if (field) {
      current = preview.querySelector(`[data-field="${field.at}"]`);
      fields.forEach((place, at) => {
        if (at !== field.at && place.start >= field.start && place.end <= field.end) {
          preview.querySelector(`[data-field="${at}"]`)?.classList.add("lexxy-math-symbols--inner");
        }
      });
    }
  }
  current?.classList.add("lexxy-math-symbols--current");
}

// Where an element of KaTeX's shows something: its characters, and its
// drawings (a root's sign: an SVG far wider than its clipping box). Not the
// element's own box: KaTeX's layers of a fraction or a root are boxes far
// from what they show.
function inkOf(element) {
  const boxes = [];
  const range = document.createRange();
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let text = texts.nextNode(); text; text = texts.nextNode()) {
    if (!text.textContent.trim()) continue;
    range.selectNodeContents(text);
    // A character's box is the font's whole line, above the tallest letter
    // and below the deepest, and an italic letter leans out of it: the ink
    // itself, measured in the font KaTeX drew it with (the box's top is the
    // font's ascent above the baseline).
    const ink = measure(text);
    for (const box of range.getClientRects()) {
      if (!ink) {
        boxes.push(box);
        continue;
      }
      const baseline = box.top + ink.fontBoundingBoxAscent;
      const left = box.left - ink.actualBoundingBoxLeft;
      const top = baseline - ink.actualBoundingBoxAscent;
      boxes.push(
        new DOMRect(
          Math.min(left, box.left),
          top,
          Math.max(box.left + ink.actualBoundingBoxRight, box.right) - Math.min(left, box.left),
          baseline + ink.actualBoundingBoxDescent - top,
        ),
      );
    }
  }
  for (const drawing of element.querySelectorAll("svg")) {
    boxes.push((drawing.closest(".hide-tail") || drawing).getBoundingClientRect());
  }
  return boxes.filter((box) => box.width && box.height);
}

let PEN = null;

function measure(text) {
  PEN ??= document.createElement("canvas").getContext("2d");
  const style = getComputedStyle(text.parentElement);
  if (!PEN) return null;
  PEN.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const metrics = PEN.measureText(text.textContent);
  return metrics.fontBoundingBoxAscent === undefined ? null : metrics;
}

// The place of the preview under a press. By position, not by the event's
// target, as KaTeX's layers of a fraction may lie over a square (a side of
// \above) and the frames let presses through. A press on a square or a frame
// (a side of a fraction: anywhere over its line) goes to the smallest of
// those round it. Else each square and frame takes presses in a zone round
// it, unseen: at least HIT pixels each way, and a square NEAR more round it;
// of the zones round the press, the nearest place wins.
const NEAR = 8;
const HIT = 24;

// The area a place is pressed in, { real, zone }: its box (over its
// fraction's line), and the larger zone round it.
export function hitZoneOf(element) {
  const box = element.getBoundingClientRect();
  const real = {
    left: box.left - Number(element.dataset.hitLeft || 0),
    right: box.right + Number(element.dataset.hitRight || 0),
    top: box.top,
    bottom: box.bottom,
  };
  const near = element.dataset.slot === undefined ? 0 : NEAR;
  const grow = (from, to) => Math.max(near, (HIT - (to - from)) / 2);
  const x = grow(real.left, real.right);
  const y = grow(real.top, real.bottom);
  return {
    real,
    zone: {
      left: real.left - x,
      right: real.right + x,
      top: real.top - y,
      bottom: real.bottom + y,
    },
  };
}

function placeUnder(preview, x, y) {
  const places = [
    ...preview.querySelectorAll(
      ".lexxy-math-symbols__slot[data-slot], .lexxy-math-symbols__field[data-field]",
    ),
  ].map((element) => ({ element, ...hitZoneOf(element) }));
  const away = (box) =>
    Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));
  const area = (box) => (box.right - box.left) * (box.bottom - box.top);
  // Of two as large (frames grown to LEAST), the inner one: a square, else
  // the later place (filledPlacesOf puts a place before those inside it).
  const inner = (place) =>
    place.element.dataset.slot === undefined ? Number(place.element.dataset.field) : Infinity;
  const smaller = (a, b) => {
    const by = area(a.real) - area(b.real);
    return Math.abs(by) >= 1 ? by : inner(b) - inner(a) || 0;
  };
  const hit = places.filter((place) => away(place.real) === 0);
  if (hit.length) return hit.sort(smaller)[0].element;
  const near = places.filter((place) => away(place.zone) === 0);
  return near.sort((a, b) => away(a.real) - away(b.real))[0]?.element || null;
}

// A press in the preview off every place and its zone (see placeUnder):
// "start" left of the whole formula, "end" right of it; else the place
// nearest to the press (from its box: a square, a frame over its fraction's
// line), whose end the caret goes to; "end" where there is none. By the
// places' boxes as drawn, not by a drawing with marks between the pieces:
// those would change KaTeX's spacing round + and =.
function pressedAside(preview, x, y) {
  // The formula's own width: KaTeX's lines (.katex-base, .base before
  // KaTeX 0.18), not its box, which is the preview's whole width in a block
  // formula.
  const bases = [...preview.querySelectorAll(".katex-html > .katex-base, .katex-html > .base")].map(
    (base) => base.getBoundingClientRect(),
  );
  const box = bases.length && {
    left: Math.min(...bases.map((base) => base.left)),
    right: Math.max(...bases.map((base) => base.right)),
  };
  if (box && x < box.left) return "start";
  if (!box || x > box.right) return "end";
  const away = ({ real }) =>
    Math.hypot(
      Math.max(real.left - x, 0, x - real.right),
      Math.max(real.top - y, 0, y - real.bottom),
    );
  const nearest = [
    ...preview.querySelectorAll(
      ".lexxy-math-symbols__slot[data-slot], .lexxy-math-symbols__field[data-field]",
    ),
  ]
    .map((element) => ({ element, real: hitZoneOf(element).real }))
    .sort((a, b) => away(a) - away(b))[0];
  return nearest?.element || "end";
}

// A click on a place of the preview: the caret goes into it (an empty place)
// or to the end of what is in it (a filled one), so what is typed next goes
// there.
// A filled place's caret stop for a press: its content's end, a bare
// script's start (its end is after the script, see filledPlacesOf).
function filledPlace(value, place) {
  const field = filledPlacesOf(value)[Number(place?.dataset.field)];
  return field && (field.bare ? field.start : field.end);
}

export function placeAt(input, place) {
  const target = place?.dataset.slot
    ? shownSlotsOf(input.value)[Number(place.dataset.slot)]?.at
    : filledPlace(input.value, place);
  if (target === undefined) return false;
  input.focus();
  input.setSelectionRange(target, target);
  input.dispatchEvent(new Event("select", { bubbles: true }));
  return true;
}

// The note under the preview of an inline formula (code hidden) whose
// preview draws a fraction larger than the text will (previewStyle): the
// formula will be smaller there. A quiet line, as the help is: not live (it
// would be read out at each key), in the flow under the preview, so it never
// covers the grid. Its mousedown is prevented, as the palette's is: the
// caret stays in the input. Its room is kept while it says nothing (an inline
// formula with its code hidden, `data-shown` off: invisible): appearing at
// the first \frac it would push the grid down under the pointer, and the next
// click would land on another tile.
function noteLarger(panel, preview, value, inline) {
  let note = panel.querySelector(".lexxy-math-symbols__larger");
  const shown = inline && !!value.trim() && previewStyle(value) !== value;
  if (!note) {
    if (!inline) return;
    note = document.createElement("p");
    note.className = "lexxy-math-symbols__larger";
    note.addEventListener("mousedown", (event) => event.preventDefault());
    preview.after(note);
  }
  note.textContent = t("previewLarger", {}, localeOf(panel));
  note.hidden = !inline;
  note.toggleAttribute("data-shown", shown);
}

// Draws lexxy-math's preview again with the places shown, after lexxy-math
// has drawn it (its listener on the input runs first). Untouched where there
// is no place.
export function drawPreview(panel) {
  const input = panel?.querySelector(".lexxy-math-editor__input");
  const preview = panel?.querySelector(".lexxy-math-editor__preview");
  if (!input || !preview) return;
  const options = { displayMode: panel.dataset.mode === "block" };
  const hidden = panel.dataset.code === "hidden";
  noteLarger(panel, preview, input.value, hidden && !options.displayMode);
  // Nothing written yet: one square, where the typing will go (the code may
  // be hidden, so the preview is all there is to see).
  if (!input.value.trim()) {
    preview.innerHTML = renderMath(previewStyle(slotMark(0)), options);
    markPlaces(preview, "");
    preview
      .querySelector(".lexxy-math-symbols__slot")
      ?.classList.add("lexxy-math-symbols--current");
    return;
  }
  const caret = hidden ? { from: input.selectionStart, to: input.selectionEnd } : null;
  const latex = previewLatex(input.value, renderMath, { ...options, caret });
  if (!latex?.trim()) {
    // No marks to show: lexxy-math's own drawing, drawn again without a
    // caret drawn before (the caret moved to where it shows none, the code
    // was shown) or with its fractions large (previewStyle).
    const styled = previewStyle(input.value);
    if (styled !== input.value || preview.querySelector(".lexxy-math-symbols__caret")) {
      preview.innerHTML = renderMath(styled, options);
      const source = preview.querySelector('annotation[encoding="application/x-tex"]');
      if (source) source.textContent = input.value;
    }
    return;
  }
  preview.innerHTML = renderMath(previewStyle(latex.trim()), options);
  markPlaces(preview, input.value);
  markCurrentPlace(panel);
}

// The toolbar's block formula button by name, in the language's quotes.
function quotedButton(locale) {
  return t("quote", { text: t("insertBlock", {}, locale) }, locale);
}

// Moves the caret to the next empty place after it (`back`: before it),
// round to the first (last) one at the end. The caret only moves, the text
// and the undo history stay as they are. False where no other place is empty.
export function moveToSlot(input, back = false) {
  const next = nextSlot(input, back);
  if (!next) return false;
  input.setSelectionRange(next.at, next.at);
  input.dispatchEvent(new Event("select", { bubbles: true }));
  return true;
}

// The empty place moveToSlot would go to, null where there is none but the
// one the caret is in.
function nextSlot(input, back = false) {
  const { selectionStart: from, selectionEnd: to, value } = input;
  const slots = slotsOf(value);
  const inside = (slot) => slot.start <= from && to <= slot.end;
  return back
    ? slots.findLast((slot) => slot.end < from && !inside(slot)) ||
        slots.findLast((slot) => !inside(slot)) ||
        null
    : slots.find((slot) => slot.start > to && !inside(slot)) ||
        slots.find((slot) => !inside(slot)) ||
        null;
}

// Ctrl+] (with Shift, back): the key that moves between the empty places.
// Ctrl, not Cmd: Cmd+] is the browser's Forward on a Mac. By `key`, not
// `code`: on other layouts that physical key is something else (+ on German
// QWERTZ, where Ctrl++ zooms).
export function isSlotKey(event) {
  return (
    event.ctrlKey && !event.metaKey && !event.altKey && (event.key === "]" || event.key === "}")
  );
}

// Whether the LaTeX input is shown (see #showCode), for every editor of the
// browser: someone who wants the code wants it everywhere.
const CODE_KEY = "lexxy-math-symbols:code";

function codeShown() {
  try {
    return localStorage.getItem(CODE_KEY) === "shown";
  } catch {
    return CODE_FALLBACK.shown;
  }
}

function setCodeShown(shown) {
  try {
    if (shown) localStorage.setItem(CODE_KEY, "shown");
    else localStorage.removeItem(CODE_KEY);
  } catch {
    // No storage (a private window): the choice lasts while the page does.
  }
  CODE_FALLBACK.shown = shown;
}

const CODE_FALLBACK = { shown: false };

// With the LaTeX hidden, the keys act on the formula's pieces, not on LaTeX's
// characters (see structure.js): Backspace and Delete never break a
// structure, the arrows go from piece to piece, typed characters are written
// so that LaTeX reads them as typed. With the code shown, the input is plain.
function guardStructure(input) {
  const hidden = () => input.closest("lexxy-math-editor")?.dataset.code === "hidden";
  const moveTo = (at) => {
    input.setSelectionRange(at, at);
    input.dispatchEvent(new Event("select", { bubbles: true }));
  };

  input.addEventListener("beforeinput", (event) => {
    if (EDITING.has(input) || !hidden()) return;
    if (event.isComposing || event.inputType === "insertCompositionText") return;
    const { value, selectionStart: from, selectionEnd: to } = input;
    const type = event.inputType;

    if (type.startsWith("delete")) {
      event.preventDefault();
      const forward = type.endsWith("Forward");
      // Backspace right after the `^` of `b^2`: out of the power, before its
      // `^`, as in `b^{|2}`; removing the `^` would put the 2 on the line.
      if (!forward && from === to && barePieceAt(value, from) !== null) {
        moveTo(snap(value, from - 1, true));
        return;
      }
      const result = removal(value, from, to, forward);
      if (result?.cut) {
        const [start, end] = result.cut;
        // A piece that is something's argument with no braces (the 2 of
        // `b^2`, of `\frac12`): removed, the formula would break, so its
        // place stays, empty (`b^{}`). A formula that breaks either way (or
        // was broken already) is left as it is.
        let text = result.text ?? "";
        if (!text && renders(value) && !renders(value.slice(0, start) + value.slice(end))) {
          if (!renders(value.slice(0, start) + "{}" + value.slice(end))) return;
          text = "{}";
        }
        const before = input.value;
        input.setSelectionRange(start, end);
        const edit = text
          ? () => document.execCommand("insertText", false, text)
          : () => document.execCommand("delete");
        if (!editing(input, edit) || input.value === before) {
          input.setRangeText(text, start, end, "start");
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
        if (text) input.setSelectionRange(start + 1, start + 1);
        input.dispatchEvent(new Event("select", { bubbles: true }));
      } else if (result) {
        moveTo(result.caret);
      }
      return;
    }

    if (
      type === "insertText" ||
      type === "insertReplacementText" ||
      type.startsWith("insertFrom")
    ) {
      const data = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
      // Typing over a selection removes it as Backspace would (see removal).
      if (from !== to && !removable(value, from, to)) return event.preventDefault();
      // A pasted formula whose braces, `\left … \right` and environments
      // pair up stays LaTeX; anything else is text.
      const pasted = type.startsWith("insertFrom");
      const pairs = pasted && balanced(data, 0, data.length);
      const text = pairs ? data : typed(data);
      const plain = text === data && !/^[a-zA-Z]/.test(data);
      // As typed, but before a script's bare piece (`b^|2`), which goes in
      // braces with it (insertLatex).
      const piece = from === to && barePieceAt(value, from) !== null;
      if (plain && !piece && stopsOf(value).includes(from)) return;
      event.preventDefault();
      if (from === to) moveTo(snap(value, from));
      insertLatex(input, text);
      return;
    }

    if (type === "insertLineBreak" || type === "insertParagraph") event.preventDefault();
  });

  input.addEventListener("keydown", (event) => {
    if (!hidden() || event.isComposing) return;
    // The hidden input is 1px wide, so its "lines" are a piece or two: Home,
    // End, the arrows up and down (and Cmd+arrows on a Mac, Ctrl+Home/End)
    // would stop anywhere. The formula is one line: they go to its start or
    // its end (with Shift, the selection does).
    const edge = lineEdge(event);
    if (edge) {
      event.preventDefault();
      const { value, selectionStart: from, selectionEnd: to } = input;
      if (!event.shiftKey) return moveTo(edge === "start" ? 0 : value.length);
      if (edge === "start") input.setSelectionRange(0, to, "backward");
      else input.setSelectionRange(from, value.length, "forward");
      input.dispatchEvent(new Event("select", { bubbles: true }));
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    const { value, selectionStart: from, selectionEnd: to } = input;
    const back = event.key === "ArrowLeft";
    if (from !== to) return moveTo(back ? from : to);
    const stops = stopsOf(value);
    moveTo(
      back
        ? (stops.findLast((stop) => stop < from) ?? 0)
        : (stops.find((stop) => stop > from) ?? value.length),
    );
  });

  // Wherever else the caret lands (a click, Alt+arrows), it goes to the
  // nearest place between pieces.
  input.addEventListener("keyup", () => {
    if (!hidden()) return;
    const { value, selectionStart: from, selectionEnd: to } = input;
    if (from === to && !stopsOf(value).includes(from)) moveTo(snap(value, from));
  });
}

// "start" or "end" for a key that goes to the start or the end of a line or
// of the text (see guardStructure), else null. Alt (a word) is left alone.
function lineEdge(event) {
  if (event.altKey) return null;
  const { key, metaKey, ctrlKey } = event;
  if (key === "Home" || key === "End") return key === "Home" ? "start" : "end";
  if (ctrlKey) return null; // Ctrl+arrows: a word on Windows and Linux
  if (key === "ArrowUp" || key === "ArrowDown") return key === "ArrowUp" ? "start" : "end";
  if (metaKey && (key === "ArrowLeft" || key === "ArrowRight")) {
    return key === "ArrowLeft" ? "start" : "end";
  }
  return null;
}

// Whether KaTeX reads a LaTeX text without an error.
function renders(latex) {
  try {
    return !renderMath(latex).includes("katex-error");
  } catch {
    return false;
  }
}

// The palette's own edits (execCommand), marked while they run: Safari fires
// beforeinput for them, which guardStructure must let through.
const EDITING = new WeakSet();

function editing(input, edit) {
  EDITING.add(input);
  try {
    return edit();
  } finally {
    EDITING.delete(input);
  }
}

// Inputs that already answer the slot key: one set for every palette, so two
// palettes on one input never move the caret twice.
const WATCHED = new WeakSet();

// In text style KaTeX sets a fraction's (or binomial's) parts at 70%, so
// a/b looked thin next to x² in the grid. Display style keeps them the size
// of every other symbol; \tfrac and \tbinom stay small, as that is their point.
const STACKED =
  /\\(frac|dfrac|cfrac|binom|dbinom|genfrac|over|choose|atop|above|brace|brack)(?![a-zA-Z])/;
function evenSize(latex) {
  return STACKED.test(latex) ? `\\displaystyle ${latex}` : latex;
}

function normalize(text) {
  return text.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

const SPLIT = /[\s\\{}[\]^_*]+/;
// Per locale (its object, which registerLocale replaces when it changes),
// the words of each entry.
let fields = new WeakMap();

// The search keeps each entry's words (see `fieldsOf`); after an entry's
// keywords or label change, this makes it read them again.
export function forgetSearchFields() {
  fields = new WeakMap();
}

// An entry's words in a locale, by what the search ranks them as: `commands`
// the words of its LaTeX and aliases (as written, and normalized), the same
// in every language; `keywords` its words in the locale, `named` the words of
// its label there (what it is called), `labels` its category's name there.
function fieldsOf(item, locale) {
  const data = localeData(locale);
  if (!fields.has(data)) fields.set(data, new Map());
  const cache = fields.get(data);
  if (!cache.has(item)) {
    const raw = [item.insert.replace(CARET, ""), ...item.aliases].join(" ").split(SPLIT);
    const split = (text) => normalize(text).split(SPLIT).filter(Boolean);
    cache.set(item, {
      raw: raw.filter(Boolean),
      commands: split(raw.join(" ")),
      keywords: split(itemKeywords(item, locale)),
      named: split(itemLabel(item, locale)),
      // By its words alone: "Ułamki, potęgi" is "ulamki" and "potegi".
      labels: normalize(categoryLabel(item.category, locale))
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean),
    });
  }
  return cache.get(item);
}

// How well one word of the query fits an entry, lower is better:
// 0 its command or alias exactly (\in, pi), 1 the same in another case (\Pi
// for pi) or a keyword exactly, 2 the start of a command or a keyword, 3 a word
// of its category's name (its start only: `partial`, see `search`); null not
// at all. A word typed with
// a backslash is looked for among the commands only. A word of the entry's
// `label` counts as a keyword. `at` is the word's place among the entry's
// keywords or in its label, whichever is earlier: the first ones say what it
// is.
function rank(item, term, locale) {
  const { raw, commands, keywords, named, labels } = fieldsOf(item, locale);
  const keyword = (test) => {
    if (term.command) return null;
    const at = [keywords.findIndex(test), named.findIndex(test)].filter((each) => each >= 0);
    return at.length ? Math.min(...at) : null;
  };
  if (raw.includes(term.raw)) return { tier: 0, at: 0 };
  if (commands.includes(term.text)) return { tier: 1, at: 0 };
  let at = keyword((word) => word === term.text);
  if (at !== null) return { tier: 1, at };
  if (commands.some((word) => word.startsWith(term.text))) return { tier: 2, at: 0 };
  at = keyword((word) => word.startsWith(term.text));
  if (at !== null) return { tier: 2, at };
  if (!term.command && labels.includes(term.text)) return { tier: 3, at: 0 };
  if (!term.command && labels.some((word) => word.startsWith(term.text)))
    return { tier: 3, at: 0, partial: true };
  return null;
}

function termsOf(query) {
  return query
    .split(/\s+|(?=\\)/)
    .map((token) => ({
      command: token.startsWith("\\"),
      raw: token.replace(/[\\{}[\]^_*]/g, ""),
      text: normalize(token).replace(/[\\{}[\]^_*]/g, ""),
    }))
    .filter((term) => term.text);
}

// A Polish ending may differ from the catalog's ("strzałka", "Strzałki"):
// a longer word that finds nothing is looked for without its last letter.
function stemmed(term, locale, pool) {
  if (term.text.length < 5 || pool.some((item) => rank(item, term, locale))) return term;
  return { ...term, raw: term.raw.slice(0, -1), text: term.text.slice(0, -1) };
}

// An entry that is a bare character beyond ASCII (∫ for \int, ∑ for \sum):
// on a tie it comes after the commands, whatever its number of keywords.
const UNICODE = /^[^\u0000-\u007f]+$/;

// Every word of the query must fit an entry ("całka ozn" finds only
// \int_{}^{}). The best fits come first (see `rank`), then those whose
// keyword comes earlier among theirs ("potęga" is the first word of ^{}, the
// second of _{}^{}), then the entries with fewer keywords, which are about
// the word more than the others ("suma" is \sum's one word, one of \cup's
// three), then the catalog's order. An entry found only by its category's
// name ("ułamki", "sumy") is not about the word at all: there the number of
// keywords says nothing, those entries come after the others in the
// catalog's order. A bare Unicode character comes after the commands (see
// UNICODE) before the number of keywords counts. The words are those of
// `locale` (Polish by default); the commands are found in every language.
// Only the entries of `pool` (a symbol set's, in catalog order) are looked at,
// before the results are cut to SEARCH_LIMIT.
export function search(query, locale = DEFAULT_LOCALE, pool = ITEMS) {
  const terms = termsOf(query).map((term) => stemmed(term, locale, pool));
  if (!terms.length) return [];
  const found = [];
  pool.forEach((item, index) => {
    let tier = 0;
    let at = 0;
    let byCategory = 0;
    let partial = 0;
    for (const term of terms) {
      const fit = rank(item, term, locale);
      if (!fit) return;
      tier += fit.tier;
      at += fit.at;
      if (fit.tier === 3) byCategory = 1;
      if (fit.partial) partial = 1;
    }
    const { keywords, named } = fieldsOf(item, locale);
    const size = byCategory ? 0 : keywords.length || named.length;
    const unicode = UNICODE.test(item.insert) ? 1 : 0;
    found.push({ item, index, tier, at, byCategory, partial, unicode, size });
  });
  // Found only by the start of a word of a category's name ("nawias" in
  // "Nawiasy"): kept only where nothing fits any other way.
  const whole = found.some((each) => !each.partial);
  return found
    .filter((each) => !whole || !each.partial)
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        a.at - b.at ||
        a.byCategory - b.byCategory ||
        a.unicode - b.unicode ||
        a.size - b.size ||
        a.index - b.index,
    )
    .slice(0, SEARCH_LIMIT)
    .map(({ item }) => item);
}

// Where a set's recent list is stored: one list per preset that has a set,
// so a pupil's palette never shows what the admin's used; without a set the
// list every palette shared before there were sets.
function recentKey(set) {
  return set.name === null ? RECENT_KEY : `${RECENT_KEY}:${set.name}`;
}

// The recent inserts as stored: a list of strings, whatever else the
// storage holds (another version's format, a hand edit, no storage at all).
function recentInserts(key = RECENT_KEY) {
  try {
    const recent = JSON.parse(localStorage.getItem(key));
    return Array.isArray(recent) ? recent.filter((each) => typeof each === "string") : [];
  } catch {
    return [];
  }
}

const BY_INSERT = new Map(ITEMS.map((item) => [item.insert, item]));

function remember(insert, key = RECENT_KEY) {
  try {
    const recent = [insert, ...recentInserts(key).filter((each) => each !== insert)];
    localStorage.setItem(key, JSON.stringify(recent.slice(0, RECENT_LIMIT)));
  } catch {
    // Private mode: the palette works without a recent list.
  }
}

// The help line is for someone who has not put in a symbol yet: one with a
// recent list has (the set's: a pupil who has used only the admin's palette
// on this browser still gets it). Without storage it shows until the first
// insert of the page's life.
let helped = false;

function needsHelp(set) {
  return !helped && !recentInserts(recentKey(set)).length;
}

// What a screen reader says for an entry: what it is in the locale's
// language, then its LaTeX ("square root, \sqrt{}"). The words are the
// entry's label there if it has one, else its first three keywords there (the
// first keywords say what it is), else none: never another language's.
export function labelOf(item, locale = DEFAULT_LOCALE) {
  const command = item.insert.replace(CARET, "").replace(/\s+/g, " ").trim();
  const label = itemLabel(item, locale);
  const words = (label || itemKeywords(item, locale)).split(/\s+/).filter(Boolean);
  return [words.slice(0, label ? undefined : 3).join(" "), command].filter(Boolean).join(", ");
}

// Every palette's ids start with its own number, so two editors on a page
// never share one.
let palettes = 0;

// Keys that move the focus among the tabs or the tiles.
const MOVES = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]);

// <lexxy-math-symbols>: the palette under the LaTeX input of lexxy-math's
// editor. It writes into `input`, by default the editor's textarea.
export class MathSymbolsPalette extends HTMLElement {
  #buttons = new Map();
  #current = null;
  #input = null;
  #mode = null;
  #shown = [];
  #stop = null;
  #id = null;
  #locale = null;
  // The input whose caret and text the buttons above follow, and its text
  // when the panel opened: Undo goes no further back than that.
  #followed = null;
  #opened = null;
  // What it shows: the Lexxy editor's symbol set (see sets.js), read again
  // at each reset; the whole catalog where there is none.
  #set = FULL_SET;
  // The heading's own content while it shows a hovered or focused tab's
  // name (#peek), else null.
  #peeked = null;
  // The tab under the pointer, while it is over the tab bar.
  #hovered = null;

  connectedCallback() {
    if (!this.firstChild) this.#build();
  }

  get input() {
    return (
      this.#input || this.closest("lexxy-math-editor")?.querySelector(".lexxy-math-editor__input")
    );
  }

  set input(element) {
    this.#input = element;
    this.#watch();
  }

  // "inline" or "block": inline, the block-only entries (environments such as
  // align) are shown but not inserted. By default the math editor's mode.
  // The language it speaks: the nearest `lang` up from it (see localeOf),
  // read again at each reset.
  get locale() {
    return this.#locale || localeOf(this);
  }

  get mode() {
    return this.#mode || this.closest("lexxy-math-editor")?.dataset.mode || "block";
  }

  set mode(value) {
    this.#mode = value;
    this.#markDisabled();
  }

  // Back to the start each time the math editor opens: no query, the recent
  // symbols if there are any, else the tab shown last (at first the set's
  // first one, the basic one without a set). The set is read again: the
  // editor's preset or attribute may have changed (a Turbo morph).
  reset() {
    this.#watch();
    this.#applySet(editorSymbolSet(this.closest("lexxy-editor")));
    this.#translate();
    this.#search.value = "";
    this.#opened = this.input?.value ?? null;
    this.#help.hidden = !needsHelp(this.#set);
    this.#help.removeAttribute("data-spent");
    this.show(this.#startKey());
    this.#revealTab();
    this.#update();
    this.#prepareInput();
  }

  // lexxy-math's own input, as the panel opens: a placeholder in the
  // palette's language (lexxy-math's says "Type LaTeX..."), and the preview
  // with its empty places shown (lexxy-math has just drawn it).
  #prepareInput() {
    const panel = this.closest("lexxy-math-editor");
    const input = this.input;
    if (!panel || !input?.matches(".lexxy-math-editor__input")) return;
    input.placeholder = t("inputPlaceholder", {}, this.locale);
    this.#showCode();
    drawPreview(panel);
    // Once more when lexxy-math has focused the input and the panel is in
    // its place (its next frame): the caret's place is marked, the frames
    // fit, without a click.
    requestAnimationFrame(() => {
      if (!panel.hidden && input.matches(".lexxy-math-editor__input")) drawPreview(panel);
    });
  }

  // The LaTeX input, shown or hidden (`data-code` on the panel): hidden by
  // default, as most people never read LaTeX. Hidden, it still has the focus
  // and takes the typing (the stylesheet makes it invisible, not gone); the
  // preview marks the place the typing goes to. The choice is remembered.
  #showCode() {
    const panel = this.closest("lexxy-math-editor");
    const button = this.#action("code");
    if (!panel || !button) return;
    const shown = codeShown();
    panel.dataset.code = shown ? "shown" : "hidden";
    const locale = this.locale;
    button.textContent = t(shown ? "hideCode" : "showCode", {}, locale);
    button.title = t(shown ? "hideCodeTitle" : "showCodeTitle", {}, locale);
  }

  // The keys of the tabs the set has, in their order.
  get #keys() {
    return [
      ...(this.#set.recent ? [RECENT.key] : []),
      ...this.#set.categories.map((category) => category.key),
      ...(this.#set.selected.length ? [SELECTED.key] : []),
    ];
  }

  show(key) {
    if (!this.#keys.includes(key)) key = this.#firstKey();
    this.#current = key;
    for (const tab of this.#tabs) {
      const selected = tab.dataset.category === key;
      tab.setAttribute("aria-selected", selected);
      tab.tabIndex = selected ? 0 : -1;
    }
    this.#grid.removeAttribute("aria-label");
    this.#grid.setAttribute("aria-labelledby", this.#tabId(key));
    this.#setHeading(this.#tabLabel(key, this.locale));
    let items;
    if (key === RECENT.key) items = this.#recentItems();
    // Listed by hand: shown even where the catalog keeps them for the search.
    else if (key === SELECTED.key) items = this.#set.selected;
    else {
      const category = this.#set.categories.find((each) => each.key === key);
      items = category.items.filter((item) => !item.searchOnly);
    }
    this.#render(items, key !== RECENT.key);
  }

  get #search() {
    return this.querySelector(".lexxy-math-symbols__search");
  }

  get #tabs() {
    return this.querySelectorAll(".lexxy-math-symbols__tab");
  }

  get #tabList() {
    return this.querySelector(".lexxy-math-symbols__tabs");
  }

  get #heading() {
    return this.querySelector(".lexxy-math-symbols__heading");
  }

  // What the heading says (a tab's name, the results, why nothing went in):
  // read out as it changes. It ends a look at another tab's name (#peek).
  #setHeading(...content) {
    this.#peeked = null;
    this.#heading.removeAttribute("data-peek");
    this.#heading.style.removeProperty("block-size");
    this.#heading.setAttribute("aria-live", "polite");
    this.#heading.replaceChildren(...content);
  }

  // A tab hovered or focused: its name in the heading for the while (the
  // tabs are bare icons), then what was there before (#unpeek). Not a
  // floating tooltip: the tab bar scrolls sideways on a touch screen and
  // would cut it, and iOS keeps :hover after a tap. Not read out: a hover is
  // no change, and a focused tab says its name itself.
  #peek(tab) {
    const label = this.#tabLabel(tab.dataset.category, this.locale);
    if (this.#peeked === null && this.#heading.textContent === label) return;
    if (this.#peeked === null) {
      // Its height kept while it names another tab, the name on one line
      // (cut with an ellipsis, data-peek in the stylesheet): a long name
      // wrapping on a narrow panel would move the grid at each hover.
      this.#heading.style.blockSize = `${this.#heading.getBoundingClientRect().height}px`;
      this.#heading.setAttribute("data-peek", "");
    }
    this.#peeked ??= [...this.#heading.childNodes];
    this.#heading.setAttribute("aria-live", "off");
    this.#heading.textContent = label;
  }

  // A tab left (the bar as a whole) or blurred: the tab still hovered, else
  // the one with the focus names itself; else what was there before. So a
  // keyboard user's tab comes back after a hover, not the selected one.
  #peekStill() {
    const focused = document.activeElement;
    const tab =
      this.#hovered ||
      (focused?.matches?.(".lexxy-math-symbols__tab") && this.#tabList.contains(focused)
        ? focused
        : null);
    if (tab) this.#peek(tab);
    else this.#unpeek();
  }

  #unpeek() {
    if (this.#peeked === null) return;
    this.#heading.replaceChildren(...this.#peeked);
    this.#heading.removeAttribute("data-peek");
    this.#heading.style.removeProperty("block-size");
    this.#peeked = null;
    // After the restored text is in, so that it is not read out again.
    requestAnimationFrame(() => {
      if (this.#peeked === null) this.#heading.setAttribute("aria-live", "polite");
    });
  }

  get #grid() {
    return this.querySelector(".lexxy-math-symbols__grid");
  }

  get #help() {
    return this.querySelector(".lexxy-math-symbols__help");
  }

  #action(name) {
    return this.querySelector(`.lexxy-math-symbols__${name}`);
  }

  // Ctrl+] in the LaTeX input moves its caret between a template's empty
  // places (see moveToSlot); every other key stays lexxy-math's and the
  // browser's (Tab still leads to the palette).
  #watch() {
    const input = this.input;
    if (input && input !== this.#followed) {
      this.#followed = input;
      const update = () => this.#update();
      for (const type of ["input", "keyup", "click", "select", "selectionchange", "focus"]) {
        input.addEventListener(type, update);
      }
      // The caret moved: its place is marked in the preview (after an input
      // the preview is drawn again, and marked then). With the code hidden
      // the preview shows the caret itself: drawn again, once a frame.
      let frame = null;
      const redraw = () => {
        const panel = this.closest("lexxy-math-editor");
        if (frame !== null || panel?.dataset.code !== "hidden") return;
        frame = requestAnimationFrame(() => {
          frame = null;
          if (input.matches(".lexxy-math-editor__input")) drawPreview(panel);
        });
      };
      for (const type of ["keyup", "click", "select", "selectionchange", "focus"]) {
        input.addEventListener(type, () => {
          markCurrentPlace(this.closest("lexxy-math-editor"));
          redraw();
        });
      }
      input.addEventListener("input", redraw);
      // After lexxy-math's own listener, added when its panel was built.
      input.addEventListener("input", () => {
        const panel = this.closest("lexxy-math-editor");
        if (panel && input.matches(".lexxy-math-editor__input")) drawPreview(panel);
      });
      // A place of the preview, pressed: the caret goes there. The press
      // keeps the focus in the input (no blur, no closing of the panel).
      const preview = this.closest("lexxy-math-editor")?.querySelector(
        ".lexxy-math-editor__preview",
      );
      preview?.addEventListener("mousedown", (event) => {
        const place = placeUnder(preview, event.clientX, event.clientY);
        event.preventDefault();
        event.stopPropagation();
        if (place && placeAt(input, place)) return;
        // Left of the whole formula its start, right of it its end; over it,
        // away from every place, the nearest place (see pressedAside).
        const aside = pressedAside(preview, event.clientX, event.clientY);
        if (aside instanceof Element && placeAt(input, aside)) return;
        const at = aside === "start" ? 0 : input.value.length;
        input.focus();
        input.setSelectionRange(at, at);
        input.dispatchEvent(new Event("select", { bubbles: true }));
      });
    }
    if (!input || WATCHED.has(input)) return;
    WATCHED.add(input);
    guardStructure(input);
    input.setAttribute("aria-keyshortcuts", "Control+] Control+Shift+]");
    input.addEventListener("keydown", (event) => {
      if (event.isComposing || !isSlotKey(event)) return;
      event.preventDefault();
      moveToSlot(input, event.shiftKey);
    });
  }

  #startKey() {
    if (this.#set.recent && this.#recentItems().length) return RECENT.key;
    const keys = this.#keys;
    return this.#current && this.#current !== RECENT.key && keys.includes(this.#current)
      ? this.#current
      : this.#firstKey();
  }

  // The set's first tab after the recent one (the recent one if it has no other).
  #firstKey() {
    const keys = this.#keys;
    return keys.find((key) => key !== RECENT.key) || keys[0];
  }

  // On a touch screen the tabs are one row that scrolls sideways: the tab the
  // palette picks itself (as it opens) is scrolled into the bar's view. Not
  // scrollIntoView, which may move the page (iOS Safari). The bar has no
  // position of its own, so it and its tabs share an offsetParent.
  #revealTab() {
    const bar = this.#tabList;
    const tab = bar?.querySelector(".lexxy-math-symbols__tab[aria-selected='true']");
    if (!tab || bar.hidden || bar.scrollWidth <= bar.clientWidth) return;
    const left = tab.offsetLeft - bar.offsetLeft;
    if (left < bar.scrollLeft || left + tab.offsetWidth > bar.scrollLeft + bar.clientWidth) {
      bar.scrollLeft = left;
    }
  }

  #tabLabel(key, locale) {
    if (key === SELECTED.key && this.#set.label) return this.#set.label;
    return categoryLabel(key, locale);
  }

  // Takes a new set: its tabs, its search, and the start afresh (the tab shown
  // last and the grid's Tab stop were another set's). The tiles are kept.
  #applySet(set) {
    if (set.signature === this.#set?.signature) return;
    this.#set = set;
    this.#setStop(null);
    this.#current = null;
    this.#shown = [];
    this.#buildTabs();
    this.#search.hidden = !set.search;
  }

  #buildTabs() {
    const tabs = this.#tabList;
    this.#hovered = null;
    const categories = [
      ...(this.#set.recent ? [RECENT] : []),
      ...this.#set.categories,
      ...(this.#set.selected.length ? [SELECTED] : []),
    ];
    tabs.replaceChildren(
      ...categories.map((category) => {
        const tab = this.#button("lexxy-math-symbols__tab", category.icon);
        tab.dataset.category = category.key;
        tab.id = this.#tabId(category.key);
        tab.tabIndex = -1;
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-controls", `${this.#id}-panel`);
        tab.addEventListener("click", () => {
          this.#search.value = "";
          this.show(category.key);
        });
        tab.addEventListener("mouseenter", () => {
          this.#hovered = tab;
          this.#peek(tab);
        });
        tab.addEventListener("focus", () => this.#peek(tab));
        tab.addEventListener("blur", () => this.#peekStill());
        return tab;
      }),
    );
    // A single tab says nothing the heading does not: the bar goes (the
    // stylesheet hides .lexxy-math-symbols__tabs[hidden]).
    tabs.hidden = categories.length < 2;
    if (this.#locale) this.#labelTabs(this.#locale);
  }

  #labelTabs(locale) {
    for (const tab of this.#tabs) {
      const label = this.#tabLabel(tab.dataset.category, locale);
      tab.title = label;
      tab.setAttribute("aria-label", label);
    }
  }

  #tabId(key) {
    return `${this.#id}-tab-${key}`;
  }

  #build() {
    this.#id = `lexxy-math-symbols-${++palettes}`;
    const search = Object.assign(document.createElement("input"), {
      type: "search",
      className: "lexxy-math-symbols__search",
      autocomplete: "off",
      spellcheck: false,
    });
    search.setAttribute("aria-controls", `${this.#id}-panel`);
    search.addEventListener("input", () => this.#filter());

    const tabs = document.createElement("div");
    tabs.className = "lexxy-math-symbols__tabs";
    tabs.setAttribute("role", "tablist");
    // Left as a whole, not tab by tab: crossing the gap between two tabs
    // would show the old heading for a moment.
    tabs.addEventListener("mouseleave", () => {
      this.#hovered = null;
      this.#peekStill();
    });

    // The tab's name, the number of results, or why an entry did not go in.
    // One Tab stop among the tabs (the selected one, or the last selected
    // while a search shows its results); the arrows move between them.
    const heading = document.createElement("div");
    heading.className = "lexxy-math-symbols__heading";
    heading.setAttribute("aria-live", "polite");

    const grid = document.createElement("div");
    grid.className = "lexxy-math-symbols__grid";
    grid.id = `${this.#id}-panel`;
    grid.setAttribute("role", "tabpanel");

    // A click on the palette must not take the caret out of the LaTeX input
    // (the search box is the one thing here that takes focus).
    this.addEventListener("mousedown", (event) => {
      if (event.target !== search) event.preventDefault();
    });
    this.addEventListener("keydown", (event) => this.#keydown(event));

    // Above the search: on a phone the keyboard covers the panel's bottom.
    const actions = document.createElement("div");
    actions.className = "lexxy-math-symbols__actions";
    const undo = this.#actionButton("undo", () => this.#undo());
    const next = this.#actionButton("next", () => {
      const input = this.input;
      if (!input) return;
      input.focus();
      moveToSlot(input);
      this.#update();
    });
    next.setAttribute("aria-keyshortcuts", "Control+]");
    const code = this.#actionButton("code", () => {
      setCodeShown(!codeShown());
      this.#showCode();
      this.input?.focus();
      const panel = this.closest("lexxy-math-editor");
      if (panel && this.input?.matches(".lexxy-math-editor__input")) drawPreview(panel);
    });
    const done = this.#actionButton("done", () => this.#close());
    actions.append(undo, next, code, done);

    const help = document.createElement("p");
    help.className = "lexxy-math-symbols__help";

    this.append(actions, help, search, tabs, heading, grid);
    this.#set = null;
    this.#applySet(editorSymbolSet(this.closest("lexxy-editor")));
    help.hidden = !needsHelp(this.#set);
    this.#translate();
    this.show(this.#startKey());
    this.#revealTab();
    this.#update();
  }

  #actionButton(name, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `lexxy-math-symbols__${name}`;
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-disabled") !== "true") action();
    });
    return button;
  }

  // Undo is there while the text differs from what the panel opened with
  // (the browser does not say reliably what it would undo, and before the
  // panel opened its steps are another formula's or the editor's); Next
  // place while an empty place other than the caret's is left.
  #update() {
    const input = this.input;
    const undo = this.#action("undo");
    const next = this.#action("next");
    if (!undo || !next) return;
    const changed = !!input && this.#opened !== null && input.value !== this.#opened;
    if (changed) undo.removeAttribute("aria-disabled");
    else undo.setAttribute("aria-disabled", "true");
    next.hidden = !input || !nextSlot(input);
  }

  // The browser's own undo, as Cmd/Ctrl+Z in the input: insertLatex leaves
  // one step per insert. No further back than the panel's opening. Chrome
  // and Safari keep one undo history for the page, so a word typed in the
  // search since is undone first: it is put back, and undo goes on to the
  // input's step. Any other element's step stops it (Firefox keeps a history
  // per field and never gets there).
  #undo() {
    const input = this.input;
    if (!input || input.value === this.#opened) return this.#update();
    const search = this.#search;
    const query = search.value;
    input.focus();
    for (let tries = 0; tries < 20; tries++) {
      const before = input.value;
      const searched = search.value;
      if (!document.execCommand("undo") || input.value !== before) break;
      if (search.value === searched) break;
      input.focus();
    }
    if (search.value !== query) {
      search.value = query;
      this.#filter();
    }
    input.focus();
    this.#update();
  }

  // Done: Escape in the input, which lexxy-math takes as "store and close"
  // (an empty formula it removes, as it does on Escape).
  #close() {
    const input = this.input;
    if (!input) return;
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
  }

  // Puts the texts in the language of the moment: the editor's `lang` may
  // have changed since the last time. The tiles, named in the old language,
  // are made again as they are shown.
  #translate() {
    const locale = localeOf(this);
    if (locale === this.#locale) return;
    this.#locale = locale;
    this.#buttons.clear();
    this.#shown = [];
    this.#stop = null;
    for (const [name, text, title] of [
      ["undo", "undo", "undoTitle"],
      ["next", "nextSlot", "nextSlotTitle"],
      ["done", "done", "doneTitle"],
    ]) {
      const button = this.#action(name);
      button.textContent = t(text, {}, locale);
      button.title = t(title, {}, locale);
    }
    this.#help.textContent = t("help", {}, locale);
    this.#showCode();
    this.#search.placeholder = t("searchPlaceholder", {}, locale);
    this.#search.setAttribute("aria-label", t("searchLabel", {}, locale));
    this.#labelTabs(locale);
  }

  #button(className, latex, options) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.innerHTML = renderMath(latex, options);
    // The button's aria-label names it; KaTeX's MathML would say it again.
    for (const child of button.children) child.setAttribute("aria-hidden", "true");
    return button;
  }

  // An entry's button, made once and kept: KaTeX renders each symbol only
  // the first time its category (or a search) shows it.
  #itemButton(item) {
    if (!this.#buttons.has(item)) {
      const button = this.#button("lexxy-math-symbols__item", evenSize(item.preview), {
        displayMode: item.display,
      });
      const width = item.preview.length;
      if (item.preview !== item.insert && width > 12)
        button.classList.add("lexxy-math-symbols__item--wide");
      if (width > 40) button.classList.add("lexxy-math-symbols__item--wider");
      if (item.display) button.classList.add("lexxy-math-symbols__item--display");
      button.dataset.insert = item.insert;
      button.tabIndex = -1;
      const locale = this.locale;
      button.setAttribute("aria-label", labelOf(item, locale));
      button.title = [
        itemLabel(item, locale),
        [item.insert.replace(CARET, ""), ...item.aliases].join("   "),
        item.display ? t("blockOnly", { button: quotedButton(locale) }, locale) : "",
      ]
        .filter(Boolean)
        .join("\n");
      button.addEventListener("click", () => {
        this.#setStop(item);
        this.#choose(item);
      });
      this.#buttons.set(item, button);
    }
    return this.#buttons.get(item);
  }

  #allowed(item) {
    return !item.display || this.mode === "block";
  }

  // Block-only entries stay visible (and focusable) inline, marked
  // aria-disabled; the stylesheet dims them.
  #markDisabled() {
    for (const item of this.#shown) {
      const button = this.#buttons.get(item);
      if (this.#allowed(item)) button.removeAttribute("aria-disabled");
      else button.setAttribute("aria-disabled", "true");
    }
  }

  // The one tile the Tab key stops at in the grid: the first one each time
  // the grid changes, then the one last moved to or chosen.
  #setStop(item) {
    if (this.#stop && this.#stop !== item) this.#buttons.get(this.#stop).tabIndex = -1;
    this.#stop = item;
    if (item) this.#buttons.get(item).tabIndex = 0;
  }

  #render(items, sorted) {
    this.#setStop(null);
    this.#shown = items;
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "lexxy-math-symbols__empty";
      empty.textContent = t(sorted ? "nothingFound" : "recentEmpty", {}, this.locale);
      this.#grid.replaceChildren(empty);
    } else {
      this.#grid.replaceChildren(...items.map((item) => this.#itemButton(item)));
      this.#markDisabled();
      this.#setStop(items[0]);
    }
    this.#grid.scrollTop = 0;
  }

  // Only what the set has: a list stored under its preset may hold what an
  // earlier set of that preset had.
  #recentItems() {
    const pool = this.#set.pool === ITEMS ? null : new Set(this.#set.pool);
    return recentInserts(recentKey(this.#set))
      .map((insert) => BY_INSERT.get(insert))
      .filter((item) => item && (!pool || pool.has(item)));
  }

  #filter() {
    const query = this.#search.value.trim();
    if (!query) return this.show(this.#current);
    for (const tab of this.#tabs) {
      tab.setAttribute("aria-selected", false);
    }
    this.#grid.removeAttribute("aria-labelledby");
    this.#grid.setAttribute("aria-label", t("searchResults", {}, this.locale));
    const results = search(query, this.locale, this.#set.pool);
    this.#setHeading(t("resultCount", { count: results.length }, this.locale));
    this.#render(results, true);
  }

  // Keys anywhere in the palette. lexxy-math closes its panel (Escape) and
  // stores the formula (Escape, Ctrl/Cmd+Enter) on its textarea's keydown
  // only, so those keys are handed to the textarea from here.
  #keydown(event) {
    if (event.isComposing) return;
    const inSearch = event.target === this.#search;
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      this.#forward(event);
    } else if (event.key === "Escape") {
      if (inSearch && this.#search.value) {
        event.preventDefault();
        event.stopPropagation();
        this.#search.value = "";
        this.show(this.#current);
        this.input?.focus();
      } else {
        this.#forward(event);
      }
    } else if (event.key === "Enter" && inSearch) {
      event.preventDefault();
      const item = this.#shown.find((each) => this.#allowed(each));
      if (item) this.#choose(item);
      else if (this.#shown.length) this.#sayBlockOnly();
    } else if (event.key === "ArrowDown" && inSearch) {
      if (this.#shown.length) {
        event.preventDefault();
        this.#focusItem(this.#shown[0]).focus();
      }
    } else if (MOVES.has(event.key) && !event.altKey && !event.metaKey) {
      const target = event.target.closest?.(".lexxy-math-symbols__tab, .lexxy-math-symbols__item");
      const next = target?.matches(".lexxy-math-symbols__tab")
        ? this.#nextTab(target, event.key)
        : target && this.#nextItem(target, event.key, event.ctrlKey);
      if (next) {
        event.preventDefault();
        next.focus();
      }
    }
  }

  // ←/→ with wrapping, Home/End. A tab is selected as the focus reaches it
  // (automatic activation): a category shows at once, KaTeX renders each
  // one only the first time.
  #nextTab(tab, key) {
    if (key === "ArrowUp" || key === "ArrowDown") return null;
    const tabs = [...this.#tabs];
    const at = tabs.indexOf(tab);
    const next = {
      ArrowLeft: tabs[(at - 1 + tabs.length) % tabs.length],
      ArrowRight: tabs[(at + 1) % tabs.length],
      Home: tabs[0],
      End: tabs.at(-1),
    }[key];
    this.#search.value = "";
    this.show(next.dataset.category);
    return next;
  }

  // ←/→ the tile before or after in reading order; ↑/↓ the tile in the row
  // above or below whose middle is nearest (tiles span 1 to 3 columns, so
  // the rows are read from the layout, not counted); ↑ from the first row
  // goes to the search. Home/End the row's first or last tile, with Ctrl
  // the grid's.
  #nextItem(button, key, ctrl) {
    const buttons = this.#shown.map((item) => this.#buttons.get(item));
    const at = buttons.indexOf(button);
    if (at < 0) return null;
    if (key === "ArrowLeft") return this.#focusItem(this.#shown[at - 1]);
    if (key === "ArrowRight") return this.#focusItem(this.#shown[at + 1]);
    if (ctrl && key === "Home") return this.#focusItem(this.#shown[0]);
    if (ctrl && key === "End") return this.#focusItem(this.#shown.at(-1));

    const rows = [];
    let top = -Infinity;
    for (const each of buttons) {
      const box = each.getBoundingClientRect();
      if (box.top > top + 1) rows.push([]);
      top = Math.max(top, box.top);
      rows.at(-1).push({ button: each, middle: box.left + box.width / 2 });
    }
    const row = rows.findIndex((tiles) => tiles.some((tile) => tile.button === button));
    if (key === "Home") return this.#focusButton(rows[row][0].button);
    if (key === "End") return this.#focusButton(rows[row].at(-1).button);

    const other = rows[row + (key === "ArrowDown" ? 1 : -1)];
    if (!other) return key === "ArrowUp" && !this.#search.hidden ? this.#search : null;
    const box = button.getBoundingClientRect();
    const middle = box.left + box.width / 2;
    const nearest = other.reduce((best, tile) =>
      Math.abs(tile.middle - middle) < Math.abs(best.middle - middle) ? tile : best,
    );
    return this.#focusButton(nearest.button);
  }

  // Makes an entry's tile the grid's Tab stop and returns it, to be focused.
  #focusItem(item) {
    if (!item) return null;
    this.#setStop(item);
    return this.#buttons.get(item);
  }

  #focusButton(button) {
    return this.#focusItem(this.#shown.find((item) => this.#buttons.get(item) === button));
  }

  #forward(event) {
    const input = this.input;
    if (!input) return;
    event.preventDefault();
    event.stopPropagation();
    const { key, ctrlKey, metaKey, shiftKey, altKey } = event;
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key,
        ctrlKey,
        metaKey,
        shiftKey,
        altKey,
        bubbles: true,
        cancelable: true,
      }),
    );
  }

  // Why a block-only entry did not go in, in the heading (read out as it
  // changes): with the toolbar's block formula button drawn where the text
  // names it, so it can be found on the toolbar. Read as the button's name.
  #sayBlockOnly() {
    const locale = this.locale;
    const [before, after] = t("blockOnly", {}, locale).split("{button}");
    if (after === undefined) return this.#setHeading(before);
    const icon = document.createElement("span");
    icon.className = "lexxy-math-symbols__button-icon";
    icon.setAttribute("role", "img");
    icon.setAttribute("aria-label", quotedButton(locale));
    icon.innerHTML = MATH_BLOCK_ICON;
    this.#setHeading(before, icon, after);
  }

  #choose(item) {
    if (!this.#allowed(item)) return this.#sayBlockOnly();
    const input = this.input;
    if (!input) return;
    insertLatex(input, item.insert);
    remember(item.insert, recentKey(this.#set));
    helped = true;
    // Unseen but its room kept until the panel opens again: gone at once, it
    // would pull the grid up under the pointer, and a second click on the
    // same place would land on another tile.
    if (!this.#help.hidden) this.#help.setAttribute("data-spent", "");
    this.#update();
  }
}
