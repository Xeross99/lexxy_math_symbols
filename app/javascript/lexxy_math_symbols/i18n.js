// The palette's languages. A locale is
//
//   { strings, categories, labels, keywords }
//
// `strings` the interface's texts by key (see locales/pl.js for every key),
// `categories` the tabs' names by category key ("recent" too), `labels` and
// `keywords` what an entry is called and the words the search finds it by,
// by its insert (`\frac{}{}`). A string may hold {name} for a value given to
// `t`; one that depends on a number is an object of Intl.PluralRules forms,
// { one: "{count} result", other: "{count} results" }.
//
// The catalog's own labels and keywords (catalog.js) are Polish: they are
// `pl`'s wherever `pl` gives none of its own.
import { CATEGORIES } from "lexxy_math_symbols/catalog";
import pl from "lexxy_math_symbols/locales/pl";
import en from "lexxy_math_symbols/locales/en";

// Where no element says its language: Polish, as before there were others.
export const DEFAULT_LOCALE = "pl";
// A language with no locale of its own.
export const FALLBACK_LOCALE = "en";
// Whose labels and keywords the catalog's entries carry.
export const CATALOG_LOCALE = "pl";

const LOCALES = new Map();

// Adds a language, or more words to one already there (a key given again
// replaces the old text). `code` is a BCP 47 tag ("de", "pt-BR").
export function registerLocale(code, { strings, categories, labels, keywords } = {}) {
  const key = code.toLowerCase();
  const old = LOCALES.get(key) || {};
  // A new object each time: the search keeps its words per locale object,
  // so new labels or keywords are read again.
  LOCALES.set(key, {
    code: key,
    strings: { ...old.strings, ...strings },
    categories: { ...old.categories, ...categories },
    labels: { ...old.labels, ...labels },
    keywords: { ...old.keywords, ...keywords },
  });
}

registerLocale("pl", {
  ...pl,
  categories: {
    ...Object.fromEntries(CATEGORIES.map((category) => [category.key, category.label])),
    ...pl.categories,
  },
});
registerLocale("en", en);

// The locale for a language tag: the tag itself, else its language
// ("en-GB" → "en"), else English; no tag at all, Polish.
export function resolveLocale(lang) {
  if (!lang) return DEFAULT_LOCALE;
  const code = lang.toLowerCase();
  if (LOCALES.has(code)) return code;
  const base = code.split("-")[0];
  return LOCALES.has(base) ? base : FALLBACK_LOCALE;
}

// An element's locale, from the nearest `lang` up from it (the editor's or
// the page's). An element not yet in the page takes the page's.
export function localeOf(element) {
  let tagged = element?.closest?.("[lang]");
  if (!tagged && !element?.isConnected) tagged = document.documentElement.closest("[lang]");
  return resolveLocale(tagged?.lang);
}

export function localeData(locale) {
  return LOCALES.get(locale) || LOCALES.get(resolveLocale(locale));
}

// The locales a missing text is looked for in, in turn.
function chain(locale) {
  return [...new Set([locale, locale.split("-")[0], FALLBACK_LOCALE, DEFAULT_LOCALE])]
    .map((code) => LOCALES.get(code))
    .filter(Boolean);
}

// The text for `key` in `locale`, with {name} replaced from `vars`.
export function t(key, vars = {}, locale = DEFAULT_LOCALE) {
  const found = chain(locale).find((each) => each.strings[key] !== undefined);
  let text = found ? found.strings[key] : key;
  if (typeof text === "object") {
    const form = new Intl.PluralRules(found.code).select(vars.count ?? 0);
    text = text[form] ?? text.other;
  }
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}

export function categoryLabel(key, locale = DEFAULT_LOCALE) {
  const found = chain(locale).find((each) => each.categories[key] !== undefined);
  return found ? found.categories[key] : key;
}

// What an entry is called in `locale`, "" if that locale does not say: never
// another language's name.
export function itemLabel(item, locale = DEFAULT_LOCALE) {
  const own = localeData(locale)?.labels[item.insert];
  return own ?? (locale === CATALOG_LOCALE ? item.label || "" : "");
}

// The words an entry is found by in `locale` (besides its commands).
export function itemKeywords(item, locale = DEFAULT_LOCALE) {
  const own = localeData(locale)?.keywords[item.insert];
  return own ?? (locale === CATALOG_LOCALE ? item.keywords || "" : "");
}
