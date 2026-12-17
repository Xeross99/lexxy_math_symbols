// Polish: the interface's texts. The tabs' names come from the catalog
// (each category's `label`), as do the entries' labels and keywords: the
// catalog is written in Polish.
export default {
  strings: {
    searchPlaceholder: "Szukaj po polsku: pierwiastek, ułamek, alfa…",
    searchLabel: "Szukaj symbolu",
    searchResults: "Wyniki wyszukiwania",
    resultCount: "Wyniki: {count}",
    nothingFound: "Nic nie znaleziono. Spróbuj innego słowa albo przejrzyj zakładki.",
    recentEmpty: "Tu pojawią się użyte symbole.",
    // {button}: the toolbar's block formula button (its icon in the heading,
    // its name in a tile's title).
    blockOnly:
      "Działa tylko we wzorze w osobnym wierszu – wstawisz go przyciskiem {button} na pasku narzędzi. Ten wzór najpierw zamknij („Gotowe”): pusty zniknie sam, a zbędny usuniesz w tekście Backspace’em.",
    // A name quoted in the text, e.g. a button's in blockOnly.
    quote: "„{text}”",
    inputPlaceholder: "Kod LaTeX wzoru – możesz go tu edytować",
    // The old header hint; nextSlotTitle replaces it.
    slotHint: "Ctrl+] – następne puste miejsce",
    nextSlot: "Następne miejsce →",
    nextSlotTitle: "Przejdź do następnego miejsca do wpisania, np. mianownika (Ctrl+])",
    done: "Gotowe",
    doneTitle: "Zapisz wzór i zamknij (Esc)",
    undo: "Cofnij",
    undoTitle: "Cofnij ostatnią zmianę",
    previewLarger: "W tekście wzór będzie mniejszy, jak litery obok.",
    help: "Kliknij symbol albo pisz: tekst trafia do niebieskiego miejsca; kliknij kwadracik, by w nim pisać. Backspace usuwa po kawałku. „Gotowe” zapisuje wzór.",
    showCode: "Pokaż kod",
    showCodeTitle: "Dla znających LaTeX: pokaż zapis wzoru jako kod",
    hideCode: "Ukryj kod",
    hideCodeTitle: "Ukryj kod LaTeX i wróć do pisania w samym wzorze",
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
