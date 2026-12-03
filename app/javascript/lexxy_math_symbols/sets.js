// Symbol sets: a palette that shows only some of the catalog (a pupil's
// editor), from the Lexxy preset's `mathSymbols`:
//
//   configure({ uczen: { mathSymbols: { categories: ["basic"], symbols: ["\\le"] } } })
//
// A set is
//
//   { categories, selected, pool, search, recent, label, name, signature }
//
// `categories` the catalog's categories it shows, in the order given;
// `selected` the entries of `symbols` they do not show (one more tab); `pool`
// every entry it may insert, in catalog order (the search's and the recent
// list's); `search` and `recent` whether those show; `label` the selected
// tab's name; `name` what its recent list is stored under (null: the old,
// shared list); `signature` tells one set from another.
import { CARET, CATEGORIES, ITEMS } from "lexxy_math_symbols/catalog";

// No set: the whole catalog, as before there were sets.
export const FULL_SET = Object.freeze({
  categories: CATEGORIES,
  selected: [],
  pool: ITEMS,
  search: true,
  recent: true,
  label: null,
  name: null,
  signature: "",
});

// The same LaTeX however it is spaced, without the caret mark: "\left( \right)"
// and "\left(‸\right)" are one entry. A space between two letters stays
// (\alpha x), as does the one of the "\ " command.
function canonical(latex) {
  return latex
    .replace(CARET, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(?<!\\) (?![a-zA-Z])|(?<![a-zA-Z\\]) /g, "");
}

let lookup = null;

// The entries by every way `symbols` may name them, made the first time a
// set is read.
function lookupTables() {
  if (lookup) return lookup;
  const exact = new Map();
  const spaced = new Map();
  const aliases = new Map();
  const commands = new Map();
  for (const item of ITEMS) {
    exact.set(item.insert, item);
    if (!spaced.has(canonical(item.insert))) spaced.set(canonical(item.insert), item);
    for (const alias of item.aliases) {
      if (!aliases.has(canonical(alias))) aliases.set(canonical(alias), item);
    }
    // A template by its command alone: \frac for \frac{}{}. Where one command
    // starts several (\sqrt{}, \sqrt[]{}), the one made of empty {} only.
    const match = canonical(item.insert).match(/^(\\[a-zA-Z]+\*?)([[{_^].*)$/);
    if (match) {
      const [, command, rest] = match;
      if (!commands.has(command)) commands.set(command, []);
      commands.get(command).push({ item, plain: /^(\{\})+$/.test(rest) });
    }
  }
  lookup = { exact, spaced, aliases, commands };
  return lookup;
}

// The catalog's entry for one of `symbols`, undefined if none: by its insert
// exactly, then spaced or marked otherwise, then by an alias (\le for \leq),
// then by its command alone where that names one template only.
export function findSymbol(latex) {
  if (typeof latex !== "string") return undefined;
  const { exact, spaced, aliases, commands } = lookupTables();
  const key = canonical(latex);
  const found = exact.get(latex) || spaced.get(key) || aliases.get(key);
  if (found) return found;
  const candidates = commands.get(key) || [];
  if (candidates.length === 1) return candidates[0].item;
  const plain = candidates.filter((each) => each.plain);
  return plain.length === 1 ? plain[0].item : undefined;
}

const WARNED = new Set();

// The set of a `mathSymbols` value (`name`: its preset's). Nothing, null or
// false: the whole catalog. Neither `categories` nor `symbols`: every
// category, with the other options. An unknown category or symbol is left
// out with one warning per set; the rest works.
export function symbolSet(config, name = "default") {
  if (!config || typeof config !== "object") return FULL_SET;
  const signature = `${name}:${JSON.stringify(config)}`;
  const given = config.categories !== undefined || config.symbols !== undefined;
  const keys = given ? [config.categories || []].flat() : CATEGORIES.map((each) => each.key);
  const unknown = [];

  const categories = [];
  for (const key of keys) {
    const category = CATEGORIES.find((each) => each.key === key);
    if (!category) unknown.push(`category ${JSON.stringify(key)}`);
    else if (!categories.includes(category)) categories.push(category);
  }
  const inCategories = new Set(categories.flatMap((category) => category.items));

  const selected = [];
  for (const latex of [config.symbols || []].flat()) {
    const item = findSymbol(latex);
    if (!item) unknown.push(`symbol ${JSON.stringify(latex)}`);
    // An entry the catalog keeps for the search (\dfrac{}{}) shows here when
    // named, even where one of the set's categories hides it.
    else if ((!inCategories.has(item) || item.searchOnly) && !selected.includes(item)) {
      selected.push(item);
    }
  }

  if (unknown.length && !WARNED.has(signature)) {
    WARNED.add(signature);
    console.warn(
      `lexxy_math_symbols: mathSymbols of preset "${name}" leaves out what the catalog does not have: ${unknown.join(", ")}`,
    );
  }

  const inSet = new Set([...inCategories, ...selected]);
  return {
    categories,
    selected,
    pool: ITEMS.filter((item) => inSet.has(item)),
    search: config.search !== false,
    recent: config.recent !== false,
    label: typeof config.label === "string" && config.label ? config.label : null,
    name,
    signature,
  };
}

// The set of a Lexxy editor (`<lexxy-editor>`): its preset's `mathSymbols`,
// with the `math-symbols` attribute over it. Only the top key is read:
// Lexxy's config.get("a.b") throws where `a` is missing.
export function editorSymbolSet(editor) {
  let config;
  try {
    config = editor?.config?.get?.("mathSymbols");
  } catch {
    config = undefined;
  }
  return symbolSet(config, editor?.preset || "default");
}
