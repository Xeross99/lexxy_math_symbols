// Editing a formula whose LaTeX is hidden (the panel's default): the keys act
// on the formula's pieces, never on LaTeX's characters, so that what is typed
// can never break the formula's structure. A piece is a token (a character,
// a command such as `\pm` with the space after it, an escaped character such
// as `\{`); a structure is a command or `^`/`_` with its arguments in braces
// (`\frac{…}{…}`, `x^{2}`). The caret stops only between pieces, and not
// between a structure's head and its arguments (see `stopsOf`).
//
// - Backspace and Delete remove one piece; at a place's edge they step into
//   the neighbouring place instead of removing a brace; an empty structure
//   (every place blank) goes as a whole.
// - The left and right arrows go from stop to stop.
// - Typing: characters with a meaning in LaTeX are written as themselves
//   (`{` as `\{`, `%` as `\%`); `^` and `_` make a power or an index with an
//   empty place; a letter after a command is kept apart from it.
// - A selection is removed only when it holds whole pieces and structures.

const STRUCTURAL = /^\\(?:left|right|middle|begin|end|[bB]igg?[lmr]?)$/;

// The tokens of a LaTeX text: { start, end, kind } with kind "command"
// (`\frac`, with one space after it), "symbol" (`\{`, `\\`, `\,`), "open",
// "close", "optOpen" / "optClose" (`[`, `]`), "char" (one character, a
// surrogate pair whole).
export function tokensOf(value) {
  const tokens = [];
  let at = 0;
  while (at < value.length) {
    const start = at;
    const char = value[at];
    let kind = "char";
    if (char === "\\") {
      const name = /^\\[a-zA-Z]+ ?/.exec(value.slice(at));
      if (name) {
        at += name[0].length;
        kind = "command";
      } else {
        at += Math.min(2, value.length - at);
        kind = "symbol";
      }
    } else {
      at += value.codePointAt(at) > 0xffff ? 2 : 1;
      if (char === "{") kind = "open";
      else if (char === "}") kind = "close";
      else if (char === "[") kind = "optOpen";
      else if (char === "]") kind = "optClose";
    }
    tokens.push({ start, end: at, kind, text: value.slice(start, at) });
  }
  return tokens;
}

// Braces paired: for each "open" token's index, its "close" token's index
// (and back). Unpaired braces have none.
function pairsOf(tokens) {
  const pairs = new Map();
  const open = [];
  tokens.forEach((token, index) => {
    if (token.kind === "open") open.push(index);
    if (token.kind === "close" && open.length) {
      const opening = open.pop();
      pairs.set(opening, index);
      pairs.set(index, opening);
    }
  });
  return pairs;
}

const isHead = (token) =>
  token &&
  (token.kind === "command" ||
    token.kind === "close" ||
    token.kind === "optClose" ||
    token.text === "^" ||
    token.text === "_");

// Where the caret may stand: between tokens, but not between a head and its
// argument (`\frac|{`, `}|{`, `^|{`), not inside `\left(` or `\begin{name}`.
export function stopsOf(value) {
  const tokens = tokensOf(value);
  const stops = new Set([0, value.length]);
  const names = new Set();
  tokens.forEach((token, index) => {
    // `\begin{…}` and `\end{…}`: no stop inside the name.
    if (/^\\(?:begin|end) ?$/.test(token.text) && tokens[index + 1]?.kind === "open") {
      for (let at = index + 1; at < tokens.length && tokens[at].kind !== "close"; at++) {
        names.add(at + 1);
      }
      names.add(index + 1);
    }
  });
  tokens.forEach((token, index) => {
    const next = tokens[index + 1];
    if (!next) return;
    const between = index + 1;
    if (names.has(between)) return;
    if (STRUCTURAL.test(token.text.trim())) return; // `\left|(`
    if (isHead(token) && (next.kind === "open" || next.kind === "optOpen")) return;
    stops.add(token.end);
  });
  return [...stops].sort((a, b) => a - b);
}

// The nearest stop at or after `at` (or before, `back`).
export function snap(value, at, back = false) {
  const stops = stopsOf(value);
  if (back) return stops.findLast((stop) => stop <= at) ?? 0;
  return stops.find((stop) => stop >= at) ?? value.length;
}

// The structure round a brace group: from its head (a command, `^`, `_`) to
// its last argument. Null for a group with no head.
function structureOf(tokens, pairs, openIndex) {
  let first = openIndex;
  // Back over the arguments before this one, and an optional [ … ].
  for (;;) {
    const before = tokens[first - 1];
    if (before?.kind === "close" && pairs.has(first - 1)) first = pairs.get(first - 1);
    else if (before?.kind === "optClose") {
      let at = first - 1;
      while (at >= 0 && tokens[at].kind !== "optOpen") at--;
      if (at < 0) break;
      first = at;
    } else break;
  }
  const head = tokens[first - 1];
  if (!head || !(head.kind === "command" || head.text === "^" || head.text === "_")) return null;
  if (STRUCTURAL.test(head.text.trim())) return null;
  let last = pairs.get(openIndex);
  while (tokens[last + 1]?.kind === "open" && pairs.has(last + 1)) last = pairs.get(last + 1);
  const groups = [];
  for (let at = first; at <= last; at++) {
    if (tokens[at].kind === "open" && pairs.has(at)) {
      groups.push({ open: at, close: pairs.get(at) });
      at = pairs.get(at);
    }
  }
  return { start: tokens[first - 1].start, end: tokens[last].end, groups };
}

const BLANK = /^(?:\s|\\[ ,:;!>]|\\q?quad(?![a-zA-Z])|~)*$/;

// What Backspace (or Delete, `forward`) does at the caret: { cut: [start, end] }
// to remove (and `text` to put there, if any), or { caret } to move only, or
// null to do nothing.
export function removal(value, from, to, forward = false) {
  if (from !== to) return balanced(value, from, to) ? { cut: [from, to] } : null;
  const tokens = tokensOf(value);
  const pairs = pairsOf(tokens);
  const index = forward
    ? tokens.findIndex((token) => token.start === from)
    : tokens.findIndex((token) => token.end === from);
  const token = tokens[index];
  if (!token) return null;

  const blankGroups = (structure) =>
    structure.groups.every(({ open, close }) =>
      BLANK.test(value.slice(tokens[open].end, tokens[close].start)),
    );

  // Backspace after a group's `}`, Delete before its `{`: into the group.
  if (!forward && token.kind === "close") return { caret: token.start };
  if (forward && token.kind === "open") return { caret: token.end };

  // At a group's edge (Backspace after `{`, Delete before `}`): a blank
  // structure goes whole, else the caret goes to the neighbouring place.
  if ((!forward && token.kind === "open") || (forward && token.kind === "close")) {
    const openIndex = token.kind === "open" ? index : pairs.get(index);
    const structure = openIndex === undefined ? null : structureOf(tokens, pairs, openIndex);
    if (structure && blankGroups(structure)) {
      return { cut: [structure.start, structure.end] };
    }
    if (!structure) {
      // A plain group: blank, it goes; else nothing.
      const closeIndex = pairs.get(openIndex);
      if (closeIndex === undefined) return null;
      const [start, end] = [tokens[openIndex].start, tokens[closeIndex].end];
      return BLANK.test(value.slice(start + 1, end - 1)) ? { cut: [start, end] } : null;
    }
    const at = structure.groups.findIndex((group) => group.open === openIndex);
    const neighbour = structure.groups[forward ? at + 1 : at - 1];
    if (neighbour) {
      return { caret: forward ? tokens[neighbour.open].end : tokens[neighbour.close].start };
    }
    return { caret: forward ? structure.end : structure.start };
  }

  // A head (`\frac` before its `{`) or a structural token (`\left`, `&`):
  // stepped over, never removed alone.
  if (
    STRUCTURAL.test(token.text.trim()) ||
    token.kind === "optOpen" ||
    token.kind === "optClose" ||
    token.text === "&" ||
    token.text === "\\\\" ||
    (isHead(token) && ["open", "optOpen"].includes(tokens[index + 1]?.kind))
  ) {
    return { caret: forward ? snap(value, token.end) : snap(value, token.start, true) };
  }
  // The delimiter after `\left` or `\right`.
  if (STRUCTURAL.test(tokens[index - 1]?.text.trim() || "")) {
    return { caret: forward ? snap(value, token.end) : snap(value, tokens[index - 1].start, true) };
  }
  // The power or index of `b^2` (no braces): its place stays, empty.
  if (["^", "_"].includes(tokens[index - 1]?.text)) {
    return { cut: [token.start, token.end], text: "{}" };
  }
  return { cut: [token.start, token.end] };
}

// Whether a selection holds whole pieces and structures: both ends are stops
// and its braces pair up inside it.
export function balanced(value, from, to) {
  const stops = stopsOf(value);
  if (!stops.includes(from) || !stops.includes(to)) return false;
  let depth = 0;
  for (const token of tokensOf(value.slice(from, to))) {
    if (token.kind === "open") depth++;
    if (token.kind === "close" && --depth < 0) return false;
  }
  if (depth !== 0) return false;
  return !/\\(?:left|right|begin|end)(?![a-zA-Z])|(?<!\\)&|\\\\/.test(value.slice(from, to));
}

// What a typed text is written as: characters LaTeX reads otherwise escaped;
// `^` and `_` as a power or an index with an empty place (the palette's
// insertLatex puts the caret in it).
const TYPED = {
  "{": String.raw`\{`,
  "}": String.raw`\}`,
  "\\": String.raw`\backslash `,
  "%": String.raw`\%`,
  "#": String.raw`\#`,
  $: String.raw`\$`,
  "&": String.raw`\&`,
  "~": String.raw`\sim `,
  "^": "^{}",
  _: "_{}",
};

export function typed(text) {
  return [...text].map((char) => TYPED[char] ?? char).join("");
}
