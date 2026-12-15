# The gem's own modules, subfolders too: "lexxy_math_symbols" (index.js) and
# "lexxy_math_symbols/catalog", "/palette", "/sets", "/structure", "/icons", "/i18n", "/locales/pl",
# "/locales/en". The host pins what they import: "lexxy" (from the lexxy gem)
# and "lexxy-math".
pin_all_from LexxyMathSymbols::Engine.root.join("app/javascript/lexxy_math_symbols"), under: "lexxy_math_symbols", to: "lexxy_math_symbols"
