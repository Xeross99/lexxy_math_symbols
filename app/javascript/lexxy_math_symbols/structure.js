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
// - `\left( … \right)` (with its `\middle|`s) and `\begin{…} … \end{…}` are
//   structures too: their parts are stepped over, never removed alone, and
//   the whole goes when everything inside is blank (an environment's `&` and
//   `\\` count as blank). `\bigl(` and its kin are one piece.
// - A selection is removed (or typed over) only when it holds whole pieces
//   and structures; the whole formula selected may always go.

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
    }
    tokens.push({ start, end: at, kind, text: value.slice(start, at) });
  }
  return bracketed(tokens);
}

// `[` and `]` are an optional argument's brackets ("optOpen" / "optClose")
// only where they make one: after a command that takes one (`\sqrt[3]`,
// `\xrightarrow[below]`, KaTeX's OPTIONAL list), after `\\`
// (`\\[2pt]`) or after `\begin{…}` (`\begin{pmatrix*}[r]`), and only when
// closed. Anywhere else (`[a, b]`, `\left[`, a bracket typed alone) they are
// characters a person typed and may remove.
function bracketed(tokens) {
  const opens = [];
  tokens.forEach((token, index) => {
    if (token.text === "[" && opensArgument(tokens, index)) opens.push(index);
    if (token.text === "]" && opens.length) {
      tokens[opens.pop()].kind = "optOpen";
      token.kind = "optClose";
    }
  });
  return tokens;
}

// KaTeX's commands with an optional argument in brackets: \sqrt[n], \cfrac[l],
// \smash[t], \rule[raise] and the extensible arrows (\xrightarrow[…]{…}).
const OPTIONAL = /^\\(?:sqrt|cfrac|smash|rule|x[a-zA-Z]+)$/;

function opensArgument(tokens, index) {
  const before = tokens[index - 1];
  if (!before) return false;
  if (before.kind === "command") return OPTIONAL.test(before.text.trim());
  if (before.text === "\\\\") return true;
  if (before.kind !== "close") return false;
  // `\begin{name}` just before?
  let at = index - 2;
  while (at >= 0 && tokens[at].kind !== "open") at--;
  return /^\\begin ?$/.test(tokens[at - 1]?.text ?? "");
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

// Environments whose `\begin{name}` takes arguments of its own: `{cc}` of
// array (one brace group), `[r]` of the matrix* family (see envHead).
const ENV_ARGS = new Set(["array", "darray", "subarray", "alignat", "alignat*", "alignedat"]);

// The structures made of commands rather than braces: `\left … \right`
// pairs (kind "delims", their `\middle`s included) and environments (kind
// "env", their own `&` and `\\` included). Each is { kind, start, end,
// frame, head, tail, inner }: `frame` the token indices of its own parts,
// `head`/`tail` the indices of `\begin{name}{args}`/`\end{name}` (or of
// `\left(`/`\right)`), `inner` the text inside with the parts left out. `of`
// maps a frame token's index to its unit. Unpaired parts belong to none.
function unitsOf(tokens) {
  const units = [];
  const of = new Map();
  const delims = [];
  const envs = [];
  for (let index = 0; index < tokens.length; index++) {
    const text = tokens[index].text.trim();
    if (/^\\(?:left|right|middle)$/.test(text)) {
      const piece = tokens[index + 1] ? [index, index + 1] : [index];
      if (text === "\\left") delims.push({ kind: "delims", head: piece, frame: [...piece] });
      else if (text === "\\middle") delims.at(-1)?.frame.push(...piece);
      else if (delims.length) {
        const unit = delims.pop();
        unit.frame.push(...piece);
        unit.tail = piece;
        units.push(unit);
      }
      index = piece.at(-1);
    } else if (/^\\(?:begin|end)$/.test(text) && tokens[index + 1]?.kind === "open") {
      const head = envHead(tokens, index, text === "\\begin");
      if (!head) continue;
      if (text === "\\begin") {
        envs.push({ kind: "env", name: head.name, head: head.range, frame: [...head.range] });
      } else {
        const at = envs.findLastIndex((unit) => unit.name === head.name);
        if (at >= 0) {
          const unit = envs[at];
          envs.length = at; // environments left open inside it stay unpaired
          unit.frame.push(...head.range);
          unit.tail = head.range;
          units.push(unit);
        }
      }
      index = head.range.at(-1);
    } else if (text === "&" || text === "\\\\") {
      envs.at(-1)?.frame.push(index);
    }
  }
  for (const unit of units) {
    const first = unit.head[0];
    const last = unit.tail.at(-1);
    const own = new Set(unit.frame);
    unit.start = tokens[first].start;
    unit.end = tokens[last].end;
    unit.inner = "";
    for (let at = first; at <= last; at++) if (!own.has(at)) unit.inner += tokens[at].text;
    if (unit.kind === "env") {
      unit.inner = unit.inner.replace(/\\(?:hline|hdashline|cr)(?![a-zA-Z]) ?/g, "");
    }
    unit.frame.forEach((at) => of.set(at, unit));
  }
  return { units, of };
}

// `\begin{name}` (with the environment's own arguments, `begin`) or
// `\end{name}` from the token at `index`: { name, range } of token indices.
function envHead(tokens, index, begin) {
  let last = index + 1;
  while (last < tokens.length && tokens[last].kind !== "close") last++;
  if (last >= tokens.length) return null;
  const name = tokens
    .slice(index + 2, last)
    .map((token) => token.text)
    .join("");
  if (begin) {
    const [opening, closing] = ENV_ARGS.has(name)
      ? ["open", "close"]
      : /matrix\*$/.test(name)
        ? ["optOpen", "optClose"]
        : [];
    if (opening && tokens[last + 1]?.kind === opening) {
      let at = last + 1;
      while (at < tokens.length && tokens[at].kind !== closing) at++;
      if (at < tokens.length) last = at;
    }
  }
  return { name, range: Array.from({ length: last - index + 1 }, (_, at) => index + at) };
}

// Where the caret may stand: between tokens, but not between a head and its
// argument (`\frac|{`, `}|{`, `^|{`), not inside `\left(` or `\begin{name}`
// (nor in an environment's own arguments, `\begin{array}{cc}`).
export function stopsOf(value) {
  const tokens = tokensOf(value);
  const stops = new Set([0, value.length]);
  const names = new Set();
  for (const unit of unitsOf(tokens).units) {
    if (unit.kind === "env") unit.head.slice(1).forEach((at) => names.add(at));
  }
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
  // The optional [ … ] arguments (\sqrt's index): a structure is blank only
  // when they are too.
  const options = [];
  // Back over the arguments before this one, and an optional [ … ].
  for (;;) {
    const before = tokens[first - 1];
    if (before?.kind === "close" && pairs.has(first - 1)) first = pairs.get(first - 1);
    else if (before?.kind === "optClose") {
      let at = first - 1;
      while (at >= 0 && tokens[at].kind !== "optOpen") at--;
      if (at < 0) break;
      options.push({ open: at, close: first - 1 });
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
  return { start: tokens[first - 1].start, end: tokens[last].end, groups, options };
}

const BLANK = /^(?:\s|\\[ ,:;!>]|\\q?quad(?![a-zA-Z])|~)*$/;

// What Backspace (or Delete, `forward`) does at the caret: { cut: [start, end] }
// to remove (and `text` to put there, if any), or { caret } to move only, or
// null to do nothing.
export function removal(value, from, to, forward = false) {
  if (from !== to) return removable(value, from, to) ? { cut: [from, to] } : null;
  const tokens = tokensOf(value);
  const pairs = pairsOf(tokens);
  const index = forward
    ? tokens.findIndex((token) => token.start === from)
    : tokens.findIndex((token) => token.end === from);
  const token = tokens[index];
  if (!token) return null;

  // A part of `\left … \right` or of an environment (`\begin{…}`, `&`,
  // `\\`, `\end{…}`): blank inside, the whole goes; else the caret steps.
  // Out of `\begin{…}` (Backspace) or into the first cell (Delete); into the
  // last cell (Backspace after `\end{…}`) or out (Delete). The other parts
  // are stepped over by the rules below.
  const unit = unitsOf(tokens).of.get(index);
  if (unit) {
    if (BLANK.test(unit.inner)) return { cut: [unit.start, unit.end] };
    if (unit.kind === "env" && unit.head.includes(index)) {
      return {
        caret: forward ? snap(value, tokens[unit.head.at(-1)].end) : snap(value, unit.start, true),
      };
    }
    if (unit.kind === "env" && unit.tail.includes(index)) {
      return {
        caret: forward ? snap(value, unit.end) : snap(value, tokens[unit.tail[0]].start, true),
      };
    }
  }

  // `\bigl(` and its kin: a size and a delimiter, one piece.
  const sized = (at) => /^\\[bB]igg?[lmr]?$/.test(tokens[at]?.text.trim() || "");
  if (forward && sized(index)) return { cut: [token.start, tokens[index + 1]?.end ?? token.end] };
  if (!forward && sized(index - 1)) return { cut: [tokens[index - 1].start, token.end] };

  const blankGroups = (structure) =>
    [...structure.groups, ...structure.options].every(({ open, close }) =>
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
    // Back from the first argument: into the index (`\sqrt[3|]{x}`), if any.
    const option = !forward && structure.options[0];
    if (option) return { caret: tokens[option.close].start };
    return { caret: forward ? structure.end : structure.start };
  }

  // At the edge of an index (Backspace after `\sqrt[`, Delete before its
  // `]`): a blank structure goes whole; else out of it (Backspace) or on into
  // the first argument (Delete).
  if ((!forward && token.kind === "optOpen") || (forward && token.kind === "optClose")) {
    let close = index;
    while (close < tokens.length && tokens[close].kind !== "optClose") close++;
    const structure =
      tokens[close + 1]?.kind === "open" ? structureOf(tokens, pairs, close + 1) : null;
    if (structure && blankGroups(structure)) return { cut: [structure.start, structure.end] };
    if (structure) return { caret: forward ? tokens[close + 1].end : structure.start };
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

// Whether a selection holds whole pieces and structures: both ends are
// stops, its braces pair up inside it, and every part of `\left … \right` or
// of an environment in it (`&` and `\\` included) comes with its whole
// structure. Unpaired, those parts never fit. Also what a pasted text must
// be to stay LaTeX.
export function balanced(value, from, to) {
  const stops = stopsOf(value);
  if (!stops.includes(from) || !stops.includes(to)) return false;
  const tokens = tokensOf(value);
  const { of } = unitsOf(tokens);
  let depth = 0;
  for (const [index, token] of tokens.entries()) {
    if (token.start < from || token.end > to) continue;
    if (token.kind === "open") depth++;
    if (token.kind === "close" && --depth < 0) return false;
    const unit = of.get(index);
    if (unit ? unit.start < from || unit.end > to : FRAME.test(token.text.trim())) return false;
  }
  return depth === 0;
}

const FRAME = /^(?:\\(?:left|right|middle|begin|end)|&|\\\\)$/;

// Whether a selection may be removed or typed over: when it is balanced, or
// is the whole formula (which nothing left can break, even a formula broken
// with the code shown).
export function removable(value, from, to) {
  return (from === 0 && to === value.length) || balanced(value, from, to);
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
