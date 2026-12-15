// Polish: the interface's texts. The tabs' names come from the catalog
// (each category's `label`), as do the entries' labels and keywords: the
// catalog is written in Polish.
export default {
  strings: {
    searchPlaceholder: "Szukaj po polsku: pierwiastek, ułamek, alfa…",
    searchLabel: "Szukaj symbolu",
    searchResults: "Wyniki wyszukiwania",
    resultCount: "Wyniki: {count}",
    nothingFound: "Nic nie znaleziono.",
    recentEmpty: "Tu pojawią się użyte symbole.",
    // {button}: the toolbar's block formula button (its icon in the heading,
    // its name in a tile's title).
    blockOnly:
      "Działa tylko we wzorze w osobnym wierszu – taki wzór wstawisz przyciskiem {button} na pasku narzędzi",
    // A name quoted in the text, e.g. a button's in blockOnly.
    quote: "„{text}”",
    inputPlaceholder: "Tu pojawi się zapis wzoru – możesz go też wpisać",
    // The old header hint; nextSlotTitle replaces it.
    slotHint: "Ctrl+] – następne puste miejsce",
    nextSlot: "Następne miejsce →",
    nextSlotTitle: "Przejdź do następnego miejsca do wpisania, np. mianownika (Ctrl+])",
    done: "Gotowe",
    doneTitle: "Zapisz wzór i zamknij (Esc)",
    undo: "Cofnij",
    undoTitle: "Cofnij ostatnią zmianę",
    help: "Kliknij symbol, a trafi do wzoru. Możesz też pisać z klawiatury: tekst trafi do niebieskiego miejsca. Kliknij kwadracik, aby w nim pisać. „Gotowe” lub kliknięcie obok zapisuje.",
    showCode: "Pokaż kod",
    showCodeTitle: "Pokaż zapis wzoru w LaTeX-u",
    hideCode: "Ukryj kod",
    hideCodeTitle: "Ukryj zapis wzoru w LaTeX-u",
    emptyInline: "Kliknij, aby wpisać wzór",
    emptyBlock: "Kliknij, aby wpisać wzór lub wybrać symbol",
    insertInline: "Wstaw wzór w zdaniu",
    insertBlock: "Wstaw wzór w osobnym wierszu",
  },
  categories: {
    recent: "Ostatnio użyte",
    // A symbol set's symbols outside its categories (see sets.js).
    selected: "Wybrane symbole",
  },
};
