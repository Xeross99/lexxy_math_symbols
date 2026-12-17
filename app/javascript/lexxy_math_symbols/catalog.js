// Every LaTeX symbol, function and construction KaTeX renders, grouped as
// the palette shows them. script/check_catalog.mjs proves that nothing
// KaTeX knows is missing (save the commands listed there as left out on
// purpose) and test/system/catalog_test.rb that every entry renders.
//
// A category's `items` come from two helpers:
//   s`\leftarrow,\gets,\larr \to`  symbols, split on whitespace; a comma
//                                    between commands joins aliases: the
//                                    first is inserted, all are searchable
//   t(insert, preview, keywords, options)
//                                  a template; the caret lands on ‸ or, if
//                                  there is none, in the first empty {}.
//                                  A selection in the input goes there too.
//                                  { label: "ułamek" }: its name for people
//                                  (see LABELS).
//                                  { display: true }: block math only.
//                                  { searchOnly: true }: found by the search,
//                                  not shown in the category's tab.
const r = String.raw;

export const CARET = "‸";

function s(strings) {
  return strings.raw[0]
    .trim()
    .split(/\s+/)
    .map((token) => {
      const [insert, ...aliases] = token.split(/(?<=[^\\]),(?=\\)/);
      return { insert, preview: insert, aliases };
    });
}

function t(
  insert,
  preview,
  keywords = "",
  { label = "", display = false, aliases = [], searchOnly = false } = {},
) {
  return { insert, preview, keywords, label, aliases, display, searchOnly };
}

// "\leq mniejsze lub równe" lines into { "\leq": "mniejsze lub równe" }.
function table(text) {
  return text
    .trim()
    .split("\n")
    .reduce((map, line) => {
      const [command, ...words] = line.split(" ");
      map[command] = words.join(" ");
      return map;
    }, {});
}

// Polish (and a few English) words the search finds a symbol by, besides
// its command and its category's name.
const KEYWORDS = table(r`
+ plus dodawanie
- minus odejmowanie różnica
= równa się równość
< mniejsze mniejszy nierówność
> większe większy nierówność
\pm plus minus
\mp minus plus
\times razy mnożenie iloczyn krzyżyk
\cdot razy mnożenie kropka iloczyn
\div dzielenie przez
\neq różne nierówne
\approx w przybliżeniu około prawie równe
\leq mniejsze lub równe bądź
\geq większe lub równe bądź
\ll dużo mniejsze
\gg dużo większe
\equiv tożsamościowo przystaje kongruencja modulo
\cong przystaje przystające izomorficzne
\sim podobne podobieństwo tylda
\simeq asymptotycznie równe
\propto proporcjonalne wprost
\perp prostopadłe prostopadłość
\parallel równoległe równoległość
\mid dzieli podzielność
\nmid nie dzieli
\infty nieskończoność
\pi pi
\angle kąt
\measuredangle kąt skierowany
\triangle trójkąt
\square kwadracik pusty kwadrat
\degree stopień stopnie
\circ stopień złożenie funkcji kółko
\% procent
\partial cząstkowa pochodna
\nabla nabla gradient
\in należy element
\notin nie należy
\ni zawiera element
\subset podzbiór zawiera się
\subseteq podzbiór zawiera się
\supset nadzbiór
\supseteq nadzbiór
\cup suma zbiorów unia
\cap iloczyn zbiorów przecięcie przekrój część wspólna
\setminus różnica zbiorów
\emptyset zbiór pusty
\varnothing zbiór pusty
\complement dopełnienie
\forall dla każdego kwantyfikator ogólny
\exists istnieje kwantyfikator szczegółowy
\nexists nie istnieje
\neg negacja nie
\land koniunkcja i
\lor alternatywa lub
\Rightarrow implikacja wynika
\Leftrightarrow równoważność równoważne wtedy i tylko wtedy
\implies implikacja wynika
\iff równoważność wtedy i tylko wtedy
\therefore zatem więc
\because ponieważ bo
\top prawda
\bot fałsz sprzeczność prostopadłe
\to strzałka dąży
\rightarrow strzałka w prawo strzałki
\leftarrow w lewo strzałka
\leftrightarrow w obie strony strzałka
\Leftarrow podwójna w lewo strzałka
\uparrow w górę strzałka
\downarrow w dół strzałka
\updownarrow w górę i w dół strzałka
\longrightarrow długa w prawo strzałka
\longleftarrow długa w lewo strzałka
\longleftrightarrow długa w obie strony strzałka
\nearrow ukośna strzałka
\searrow ukośna strzałka
\swarrow ukośna strzałka
\nwarrow ukośna strzałka
\rightleftharpoons reakcja odwracalna równowaga harpuny
\bigcirc okrąg koło
\mapsto przyporządkowanie funkcja
\sum suma sumy
\prod iloczyn
\coprod koprodukt
\int całka całki
\iint całka podwójna
\iiint całka potrójna
\oint całka krzywoliniowa okrężna
\lim granica
\sin sinus
\cos cosinus kosinus
\tan tangens
\tg tangens
\cot cotangens kotangens
\ctg cotangens kotangens
\cotg cotangens kotangens
\log logarytm
\ln logarytm naturalny
\lg logarytm dziesiętny
\exp eksponens
\max maksimum
\min minimum
\sup supremum kres górny
\inf infimum kres dolny
\gcd nwd największy wspólny dzielnik
\det wyznacznik
\dim wymiar
\deg wielomianu stopień
\ker jądro
\arg argument
\binom{}{} dwumian newtona symbol kombinacje
\int_{}^{} z granicami
\frac{}{} kreska ułamkowa ułamki
\dots kropki wielokropek
\ldots kropki wielokropek
\cdots kropki wielokropek środkowe
\vdots kropki pionowe
\ddots kropki ukośne
\star gwiazdka
\ast gwiazdka
\checkmark ptaszek
\hbar stała plancka
\ell litera l
\aleph alef
\Re część rzeczywista
\Im część urojona
\prime pochodna prim
\langle kątowy nawias przedział domknięty
\rangle kątowy nawias przedział domknięty
\{ klamra nawias klamrowy
! silnia wykrzyknik
\vec{} wektor strzałka
\overrightarrow{} wektor AB strzałka nad
\lfloor podłoga część całkowita
\lceil sufit
| kreska pionowa nawias
\vert wartość bezwzględna moduł kreska
\Vert norma
\alpha alfa
\beta beta
\gamma gamma
\delta delta
\epsilon epsilon
\varepsilon epsilon
\zeta dzeta zeta
\eta eta
\theta theta teta
\vartheta theta teta
\iota jota
\kappa kappa
\lambda lambda
\mu mi mu
\nu ni nu
\xi ksi
\omicron omikron
\varpi pi
\rho ro
\varrho ro
\sigma sigma
\varsigma sigma
\tau tau
\upsilon ypsilon
\phi fi
\varphi fi
\chi chi
\psi psi
\omega omega
\Gamma gamma
\Delta delta
\Theta theta teta
\Lambda lambda
\Xi ksi
\Pi pi
\Sigma sigma
\Upsilon ypsilon
\Phi fi
\Psi psi
\Omega omega
`);

// What an entry is, in a few plain Polish words: the tile's tooltip and what a
// screen reader says (the palette adds the command), searched before the
// keywords. A template whose insert has a space in it gives its own with
// { label }. An entry with neither is named by its first keywords.
const LABELS = table(r`
+ plus
- minus
= znak równości
< mniejsze
> większe
\lt znak mniejszości
\gt znak większości
\pm plus minus
\mp minus plus
\times razy
\cdot kropka mnożenia
\div dzielenie
\neq różne
\approx w przybliżeniu równe
\leq mniejsze lub równe
\geq większe lub równe
\leqq mniejsze lub równe z podwójną kreską
\geqq większe lub równe z podwójną kreską
\leqslant mniejsze lub równe ukośne
\geqslant większe lub równe ukośne
\eqslantless ukośne równe lub mniejsze
\eqslantgtr ukośne równe lub większe
\ll dużo mniejsze
\gg dużo większe
\lll bardzo dużo mniejsze
\ggg bardzo dużo większe
\lessgtr mniejsze lub większe
\gtrless większe lub mniejsze
\lesseqgtr mniejsze lub równe lub większe
\gtreqless większe lub równe lub mniejsze
\lesseqqgtr mniejsze lub równe lub większe
\gtreqqless większe lub równe lub mniejsze
\lesssim mniejsze lub podobne
\gtrsim większe lub podobne
\lessapprox mniejsze lub w przybliżeniu równe
\gtrapprox większe lub w przybliżeniu równe
\approxeq równe lub w przybliżeniu równe
\thickapprox pogrubione w przybliżeniu równe
\sim podobne
\thicksim gruba tylda
\simeq asymptotycznie równe
\backsim odwrócona tylda
\backsimeq odwrócona tylda nad kreską
\eqsim równe lub podobne
\cong przystające
\equiv tożsamościowo równe
\doteq równe z kropką
\Doteq równe z dwiema kropkami
\doteqdot równe z dwiema kropkami
\risingdotseq równe z kropkami rosnąco
\fallingdotseq równe z kropkami malejąco
\eqcirc równe z kółkiem
\circeq kółko nad równością
\triangleq równe z definicji
\bumpeq równe z garbem
\Bumpeq równe z dwoma garbami
\propto proporcjonalne
\varpropto odmiana znaku proporcjonalności
\asymp asymptotyczna równoważność
\prec poprzedza
\succ następuje po
\preceq poprzedza lub równe
\succeq następuje po lub równe
\preccurlyeq poprzedza lub równe
\succcurlyeq następuje po lub równe
\curlyeqprec równe lub poprzedza
\curlyeqsucc równe lub następuje po
\precsim poprzedza lub podobne
\succsim następuje po lub podobne
\precapprox poprzedza lub w przybliżeniu równe
\succapprox następuje po lub w przybliżeniu równe
\mid dzieli
\shortmid dzieli krótka kreska
\parallel równoległe
\shortparallel równoległe krótkie
\perp prostopadłe
\between pomiędzy
\pitchfork widły
\smile łuk wypukły w dół
\frown łuk wypukły w górę
\smallsmile mały łuk wypukły w dół
\smallfrown mały łuk wypukły w górę
\bowtie złączenie
\Join złączenie
\vdash dowodliwość
\dashv odwrócona dowodliwość
\models spełnia
\vDash spełnia
\Vdash wymusza
\Vvdash potrójna kreska z kreską
\vartriangle mały trójkąt
\vartriangleleft podgrupa normalna
\vartriangleright zawiera podgrupę normalną
\trianglelefteq podgrupa normalna lub równa
\trianglerighteq zawiera podgrupę normalną lub równa
\blacktriangleleft czarny trójkąt w lewo
\blacktriangleright czarny trójkąt w prawo
\backepsilon odwrócony epsilon
\therefore zatem
\because ponieważ
\origof oryginał
\imageof obraz
\vcentcolon dwukropek
\dblcolon podwójny dwukropek
\coloneqq przypisanie
\Coloneqq podwójne przypisanie
\eqqcolon przypisanie z prawej
\coloneq lewy dwukropek z minusem
\Coloneq lewy podwójny dwukropek z minusem
\eqcolon prawy dwukropek z minusem
\Eqcolon prawy podwójny dwukropek z minusem
\Eqqcolon prawy podwójny dwukropek z równością
\colonapprox lewy dwukropek ze znakiem przybliżenia
\Colonapprox lewy podwójny dwukropek ze znakiem przybliżenia
\approxcolon prawy dwukropek ze znakiem przybliżenia
\approxcoloncolon prawy podwójny dwukropek ze znakiem przybliżenia
\colonsim lewy dwukropek z tyldą
\Colonsim lewy podwójny dwukropek z tyldą
\simcolon prawy dwukropek z tyldą
\simcoloncolon prawy podwójny dwukropek z tyldą
≘ równe z łukiem
≙ odpowiada
≚ równokątne
≛ równe z gwiazdką
≝ równe z definicji
≞ mierzone przez
≟ czy równe
\centerdot punkt środkowy
\ast gwiazdka
\star gwiazda
\circ złożenie funkcji
\bullet punktor
\oplus plus w kółku
\ominus minus w kółku
\otimes krzyżyk w kółku
\oslash ukośnik w kółku
\odot kółko z kropką
\circledcirc kółko w kółku
\circledast gwiazdka w kółku
\circleddash kółko z kreską
\boxplus plus w kwadracie
\boxminus minus w kwadracie
\boxtimes krzyżyk w kwadracie
\boxdot kwadracik z kropką
\dotplus plus z kropką
\divideontimes znak dzielenia z krzyżykiem
\ltimes iloczyn półprosty lewy
\rtimes iloczyn półprosty prawy
\leftthreetimes lewy iloczyn trójkowy
\rightthreetimes prawy iloczyn trójkowy
\amalg rozłączna suma
\wr iloczyn wieńcowy
\uplus u z plusem
\sqcap kwadratowe n
\sqcup kwadratowe u
\Cap podwójny iloczyn zbiorów
\Cup podwójna suma zbiorów
\smallsetminus mała różnica zbiorów
\wedge koniunkcja
\vee alternatywa
\curlywedge zakręcona koniunkcja
\curlyvee zakręcona alternatywa
\barwedge koniunkcja z kreską
\veebar alternatywa wykluczająca
\doublebarwedge koniunkcja z podwójną kreską
\intercal transpozycja
\dagger sztylet
\ddagger podwójny sztylet
\diamond romb
\bigcirc okrąg
\bigtriangleup trójkąt w górę
\bigtriangledown trójkąt w dół
\triangleleft trójkąt w lewo
\triangleright trójkąt w prawo
\lhd podgrupa normalna
\rhd zawiera podgrupę normalną
\unlhd podgrupa normalna lub równa
\unrhd zawiera podgrupę normalną lub równa
\lessdot mniejsze z kropką
\gtrdot większe z kropką
\And ampersand
\minuso minus z kółkiem
\in należy do
\notin nie należy do
\ni zawiera element
\notni nie zawiera elementu
\subset podzbiór
\supset nadzbiór
\subseteq podzbiór lub równy
\supseteq nadzbiór lub równy
\subseteqq podzbiór lub równy z podwójną kreską
\supseteqq nadzbiór lub równy z podwójną kreską
\Subset podwójny podzbiór
\Supset podwójny nadzbiór
\sqsubset kwadratowy podzbiór
\sqsupset kwadratowy nadzbiór
\sqsubseteq kwadratowy podzbiór lub równy
\sqsupseteq kwadratowy nadzbiór lub równy
\cup suma zbiorów
\cap iloczyn zbiorów
\setminus różnica zbiorów
\complement dopełnienie
\emptyset zbiór pusty
\varnothing zbiór pusty okrągły
\forall dla każdego
\exists istnieje
\nexists nie istnieje
\neg negacja
\land koniunkcja
\lor alternatywa
\top prawda
\bot fałsz
\Rightarrow implikacja
\Leftrightarrow równoważność
\implies implikacja
\impliedby implikacja odwrotna
\iff wtedy i tylko wtedy
\to strzałka dąży do
\leftarrow strzałka w lewo
\rightarrow strzałka w prawo
\leftrightarrow strzałka w obie strony
\Leftarrow podwójna strzałka w lewo
\longleftarrow długa strzałka w lewo
\longrightarrow długa strzałka w prawo
\longleftrightarrow długa strzałka w obie strony
\Longleftarrow długa podwójna strzałka w lewo
\Longrightarrow długa podwójna strzałka w prawo
\Longleftrightarrow długa podwójna strzałka w obie strony
\mapsto przyporządkowanie
\longmapsto długie przyporządkowanie
\hookleftarrow strzałka z haczykiem w lewo
\hookrightarrow strzałka z haczykiem w prawo
\uparrow strzałka w górę
\downarrow strzałka w dół
\updownarrow strzałka w górę i w dół
\Uparrow podwójna strzałka w górę
\Downarrow podwójna strzałka w dół
\Updownarrow podwójna strzałka w górę i w dół
\nearrow strzałka w prawo w górę
\searrow strzałka w prawo w dół
\swarrow strzałka w lewo w dół
\nwarrow strzałka w lewo w górę
\leftharpoonup harpun w lewo górny
\leftharpoondown harpun w lewo dolny
\rightharpoonup harpun w prawo górny
\rightharpoondown harpun w prawo dolny
\upharpoonleft harpun w górę lewy
\upharpoonright harpun w górę prawy
\downharpoonleft harpun w dół lewy
\downharpoonright harpun w dół prawy
\rightleftharpoons reakcja odwracalna
\leftrightharpoons harpuny w obie strony
\leftleftarrows para strzałek w lewo
\rightrightarrows para strzałek w prawo
\leftrightarrows para strzałek w lewo i w prawo
\rightleftarrows para strzałek w prawo i w lewo
\upuparrows para strzałek w górę
\downdownarrows para strzałek w dół
\Lleftarrow potrójna strzałka w lewo
\Rrightarrow potrójna strzałka w prawo
\twoheadleftarrow strzałka z dwoma grotami w lewo
\twoheadrightarrow strzałka z dwoma grotami w prawo
\leftarrowtail strzałka z ogonem w lewo
\rightarrowtail strzałka z ogonem w prawo
\looparrowleft strzałka z pętlą w lewo
\looparrowright strzałka z pętlą w prawo
\curvearrowleft zakrzywiona strzałka w lewo
\curvearrowright zakrzywiona strzałka w prawo
\circlearrowleft strzałka po okręgu w lewo
\circlearrowright strzałka po okręgu w prawo
\Lsh strzałka z zakrętem w lewo
\Rsh strzałka z zakrętem w prawo
\dashleftarrow przerywana strzałka w lewo
\dashrightarrow przerywana strzałka w prawo
\leftrightsquigarrow falista strzałka w obie strony
\rightsquigarrow falista strzałka w prawo
\multimap strzałka z kółkiem
\restriction zawężenie
\nleftarrow przekreślona strzałka w lewo
\nrightarrow przekreślona strzałka w prawo
\nLeftarrow przekreślona podwójna strzałka w lewo
\nRightarrow brak implikacji
\nleftrightarrow przekreślona strzałka w obie strony
\nLeftrightarrow brak równoważności
( otwierający nawias okrągły
) zamykający nawias okrągły
[ otwierający nawias kwadratowy
] zamykający nawias kwadratowy
\{ otwierający nawias klamrowy
\} zamykający nawias klamrowy
\lbrack otwierający nawias kwadratowy
\rbrack zamykający nawias kwadratowy
\lparen otwierający nawias okrągły
\rparen zamykający nawias okrągły
\langle otwierający nawias kątowy
\rangle zamykający nawias kątowy
| kreska pionowa
\vert kreska pionowa
\lvert otwierająca kreska pionowa
\rvert zamykająca kreska pionowa
\Vert podwójna kreska pionowa
\lVert otwierająca podwójna kreska pionowa
\rVert zamykająca podwójna kreska pionowa
\lfloor otwierająca podłoga
\rfloor zamykająca podłoga
\lceil otwierający sufit
\rceil zamykający sufit
\lgroup otwierający nawias grupujący
\rgroup zamykający nawias grupujący
\lmoustache wąs lewy
\rmoustache wąs prawy
\ulcorner róg lewy górny
\urcorner róg prawy górny
\llcorner róg lewy dolny
\lrcorner róg prawy dolny
\llbracket otwierający podwójny nawias kwadratowy
\rrbracket zamykający podwójny nawias kwadratowy
\lBrace otwierający podwójny nawias klamrowy
\rBrace zamykający podwójny nawias klamrowy
/ ukośnik
\backslash ukośnik wsteczny
\sum suma
\prod iloczyn
\coprod koprodukt
\int całka
\iint całka podwójna
\iiint całka potrójna
\oint całka krzywoliniowa
\oiint całka powierzchniowa
\oiiint całka potrójna po powierzchni zamkniętej
\smallint mała całka
∫ znak całki
∬ znak całki podwójnej
∭ znak całki potrójnej
∮ znak całki krzywoliniowej
∯ znak całki powierzchniowej
∰ znak całki potrójnej po powierzchni zamkniętej
∑ znak sumy
∏ znak iloczynu
∐ znak koproduktu
\bigcup duża suma zbiorów
\bigcap duży iloczyn zbiorów
\bigsqcup duże kwadratowe u
\bigvee duża alternatywa
\bigwedge duża koniunkcja
\bigoplus duży plus w kółku
\bigotimes duży krzyżyk w kółku
\bigodot duże kółko z kropką
\biguplus duże u z plusem
⋀ duża koniunkcja
⋁ duża alternatywa
⋂ duży iloczyn zbiorów
⋃ duża suma zbiorów
⨀ duże kółko z kropką
⨁ duży plus w kółku
⨂ duży krzyżyk w kółku
⨄ duże u z plusem
⨆ duże kwadratowe u
\sin sinus
\cos cosinus
\tan tangens
\tg tangens
\cot cotangens
\ctg cotangens
\cotg cotangens
\sec secans
\csc cosecans
\cosec cosecans
\arcsin arcus sinus
\arccos arcus cosinus
\arctan arcus tangens
\arctg arcus tangens
\arcctg arcus cotangens
\sinh sinus hiperboliczny
\cosh cosinus hiperboliczny
\tanh tangens hiperboliczny
\coth cotangens hiperboliczny
\sh sinus hiperboliczny
\ch cosinus hiperboliczny
\th tangens hiperboliczny
\cth cotangens hiperboliczny
\exp funkcja wykładnicza
\ln logarytm naturalny
\lg logarytm dziesiętny
\log logarytm
\arg argument liczby zespolonej
\deg stopień wielomianu
\dim wymiar
\hom homomorfizmy
\ker jądro
\det wyznacznik
\gcd największy wspólny dzielnik
\inf infimum
\sup supremum
\lim granica
\liminf granica dolna
\limsup granica górna
\max maksimum
\min minimum
\Pr prawdopodobieństwo
\injlim granica prosta
\projlim granica odwrotna
\varliminf granica dolna
\varlimsup granica górna
\varinjlim granica prosta
\varprojlim granica odwrotna
\argmin argument minimum
\argmax argument maksimum
\plim granica według prawdopodobieństwa
\bmod modulo
\alpha alfa
\beta beta
\gamma gamma
\delta delta
\epsilon epsilon
\varepsilon epsilon pisany
\zeta dzeta
\eta eta
\theta theta
\vartheta theta pisana
\iota jota
\kappa kappa
\varkappa kappa pisana
\lambda lambda
\mu mi
\nu ni
\xi ksi
\omicron omikron
\pi pi
\varpi pi pisane
\rho ro
\varrho ro pisane
\sigma sigma
\varsigma sigma końcowa
\tau tau
\upsilon ypsilon
\phi fi
\varphi fi pisane
\chi chi
\psi psi
\omega omega
\digamma digamma
\Alpha wielka alfa
\Beta wielka beta
\Gamma wielka gamma
\Delta wielka delta
\Epsilon wielki epsilon
\Zeta wielka dzeta
\Eta wielka eta
\Theta wielka theta
\Iota wielka jota
\Kappa wielka kappa
\Lambda wielka lambda
\Mu wielkie mi
\Nu wielkie ni
\Xi wielkie ksi
\Omicron wielki omikron
\Pi wielkie pi
\Rho wielkie ro
\Sigma wielka sigma
\Tau wielkie tau
\Upsilon wielki ypsilon
\Phi wielkie fi
\Chi wielkie chi
\Psi wielkie psi
\Omega wielka omega
\varGamma wielka gamma pochylona
\varDelta wielka delta pochylona
\varTheta wielka theta pochylona
\varLambda wielka lambda pochylona
\varXi wielkie ksi pochylone
\varPi wielkie pi pochylone
\varSigma wielka sigma pochylona
\varUpsilon wielki ypsilon pochylony
\varPhi wielkie fi pochylone
\varPsi wielkie psi pochylone
\varOmega wielka omega pochylona
\infty nieskończoność
\% procent
\degree stopień
\angle kąt
\measuredangle kąt skierowany
\sphericalangle kąt sferyczny
\triangle trójkąt
\square kwadracik
\dots wielokropek
\ldots wielokropek
\cdots wielokropek środkowy
\vdots kropki pionowe
\ddots kropki ukośne
\prime prim
! silnia
\checkmark ptaszek
\partial pochodna cząstkowa
\nabla nabla
\hbar h kreślone
\ell l pisane
\aleph alef
\Re część rzeczywista
\Im część urojona
\dotsb środkowy wielokropek przy działaniach
\dotsm środkowy wielokropek przy mnożeniu
\dotsi środkowy wielokropek przy całkach
\dotsc dolny wielokropek przy przecinkach
\dotso dolny wielokropek inny
\dotsx dolny wielokropek z odstępem
\ldotp dolna kropka interpunkcyjna
\cdotp środkowa kropka interpunkcyjna
\colon interpunkcyjny dwukropek
\triangledown odwrócony trójkąt
\blacksquare czarny kwadracik
\lozenge pusty romb
\blacklozenge czarny romb
\blacktriangle czarny trójkąt
\blacktriangledown czarny trójkąt w dół
\bigstar duża gwiazda
\diagup ukośna kreska w górę
\diagdown ukośna kreska w dół
\surd znak pierwiastka
\# kratka
\& ampersand
\$ dolar
\_ podkreślnik
\S paragraf
\P znak akapitu
\dag tekstowy sztylet
\ddag tekstowy podwójny sztylet
\copyright prawa autorskie
\circledR znak zastrzeżony
\circledS litera S w kółku
\yen jen
\pounds funt
\maltese krzyż maltański
\clubsuit trefl
\diamondsuit karo
\heartsuit kier
\spadesuit pik
\flat bemol
\natural kasownik
\sharp muzyczny krzyżyk
‼ podwójna silnia
\TeX logo TeX
\LaTeX logo LaTeX
\KaTeX logo KaTeX
\beth bet
\gimel gimel
\daleth dalet
\hslash h kreślone ukośnie
\wp p Weierstrassa
\imath i bez kropki
\jmath j bez kropki
\eth litera eth
\mho odwrócona omega
\Finv odwrócone F
\Game odwrócone G
\Bbbk k podwójne
\backprime odwrócony prim
ℬ B pisane
ℰ E pisane
ℱ F pisane
ℋ H pisane
ℐ I pisane
ℒ L pisane
ℳ M pisane
ℛ R pisane
ℭ gotyckie C
ℌ gotyckie H
ℨ gotyckie Z
\nless nie mniejsze
\ngtr nie większe
\nleq nie mniejsze lub równe
\ngeq nie większe lub równe
\nmid nie dzieli
\nparallel nie równoległe
\nsim nie podobne
\ncong nie przystające
\nsubseteq nie podzbiór
\nsupseteq nie nadzbiór
\subsetneq właściwy podzbiór
\supsetneq właściwy nadzbiór
\nleqq nie mniejsze lub równe z podwójną kreską
\ngeqq nie większe lub równe z podwójną kreską
\nleqslant nie mniejsze lub równe ukośne
\ngeqslant nie większe lub równe ukośne
\lneq mniejsze ale nie równe
\gneq większe ale nie równe
\lneqq mniejsze ale nie równe z podwójną kreską
\gneqq większe ale nie równe z podwójną kreską
\lvertneqq mniejsze ale nie równe z pionową kreską
\gvertneqq większe ale nie równe z pionową kreską
\lnsim mniejsze ale nie podobne
\gnsim większe ale nie podobne
\lnapprox mniejsze ale nie w przybliżeniu równe
\gnapprox większe ale nie w przybliżeniu równe
\nprec nie poprzedza
\nsucc nie następuje po
\npreceq nie poprzedza lub równe
\nsucceq nie następuje po lub równe
\precneqq poprzedza ale nie równe
\succneqq następuje po ale nie równe
\precnsim poprzedza ale nie podobne
\succnsim następuje po ale nie podobne
\precnapprox poprzedza ale nie w przybliżeniu równe
\succnapprox następuje po ale nie w przybliżeniu równe
\nshortmid nie dzieli krótka kreska
\nshortparallel nie równoległe krótkie
\nvdash brak dowodliwości
\nvDash nie spełnia
\nVdash nie wymusza
\nVDash przekreślona podwójna kreska z kreską
\ntriangleleft nie podgrupa normalna
\ntriangleright nie zawiera podgrupy normalnej
\ntrianglelefteq nie podgrupa normalna lub równa
\ntrianglerighteq nie zawiera podgrupy normalnej lub równej
\nsubseteqq nie podzbiór z podwójną kreską
\nsupseteqq nie nadzbiór z podwójną kreską
\subsetneqq właściwy podzbiór z podwójną kreską
\supsetneqq właściwy nadzbiór z podwójną kreską
\varsubsetneq właściwy podzbiór odmiana
\varsupsetneq właściwy nadzbiór odmiana
\varsubsetneqq właściwy podzbiór z podwójną kreską odmiana
\varsupsetneqq właściwy nadzbiór z podwójną kreską odmiana
\not przekreślenie symbolu
\frac{}{} ułamek
\dfrac{}{} duży ułamek
\tfrac{}{} mały ułamek
\cfrac{}{} łańcuchowy ułamek
^{} potęga
_{} indeks dolny
_{}^{} indeks dolny i potęga
{}^{}_{} indeksy z lewej strony
\sqrt{} pierwiastek kwadratowy
\sqrt[]{} pierwiastek stopnia n
\binom{}{} symbol Newtona
\dbinom{}{} duży symbol Newtona
\tbinom{}{} mały symbol Newtona
\genfrac{(}{)}{0pt}{}{‸}{} ogólny ułamek
\overline{} kreska nad
\underline{} podkreślenie
\overbrace{}^{} pozioma klamra nad
\underbrace{}_{} pozioma klamra pod
\overbracket{} kwadratowa klamra nad
\underbracket{} kwadratowa klamra pod
\overset{}{} znak nad symbolem
\underset{}{} znak pod symbolem
\stackrel{}{} napis nad relacją
\boxed{} wynik w ramce
\operatorname{} własna nazwa funkcji
\operatorname*{} własny operator z granicami
\mathop{} operator
\limits granice nad i pod
\nolimits granice z boku
\vec{} wektor
\overrightarrow{} wektor nad odcinkiem
\bar{} kreska nad literą
\hat{} daszek
\tilde{} tylda nad literą
\dot{} litera z kropką nad
\ddot{} litera z dwiema kropkami nad
\mathbb{N} liczby naturalne
\mathbb{Z} liczby całkowite
\mathbb{Q} liczby wymierne
\mathbb{R} liczby rzeczywiste
\mathbb{C} liczby zespolone
\set{} zbiór w klamrach
\Set{} zbiór w dużych klamrach
\log_{}{} logarytm o podstawie
\pmod{} modulo w nawiasie
\mod{} modulo
\pod{} zapis kongruencji w nawiasie
\sum_{}^{} suma z granicami
\prod_{}^{} iloczyn z granicami
\int_{}^{} całka oznaczona
\iint_{} całka podwójna po obszarze
\oint_{} całka krzywoliniowa po krzywej
\lim_{} granica
\bigcup_{}^{} suma zbiorów z granicami
\bigcap_{}^{} iloczyn zbiorów z granicami
\middle| kreska w środku nawiasu
\bra{} bra
\ket{} ket
\braket{} braket
\Bra{} bra rozciągliwe
\Ket{} ket rozciągliwe
\Braket{} braket rozciągliwe
\hline linia pozioma w tabeli
\hdashline linia przerywana w tabeli
& nowa kolumna
\\ nowy wiersz
\tag{} numer równania
\tag*{} etykieta równania
\notag bez numeru
\widehat{} szeroki daszek
\check{} odwrócony daszek
\widecheck{} szeroki odwrócony daszek
\widetilde{} szeroka tylda nad literami
\utilde{} dolna tylda pod literami
\acute{} akcent ostry nad literą
\grave{} akcent opadający nad literą
\dddot{} litera z trzema kropkami nad
\ddddot{} litera z czterema kropkami nad
\breve{} łuczek nad literą
\mathring{} kółko nad literą
\overleftarrow{} strzałeczka w lewo nad literami
\overleftrightarrow{} strzałeczka w obie strony nad literami
\Overrightarrow{} podwójna strzałeczka nad literami
\overleftharpoon{} półstrzałka w lewo nad literami
\overrightharpoon{} półstrzałka w prawo nad literami
\overgroup{} łuk nad literami
\overlinesegment{} linia z końcami nad literami
\underleftarrow{} strzałeczka w lewo pod literami
\underrightarrow{} strzałeczka w prawo pod literami
\underleftrightarrow{} strzałeczka w obie strony pod literami
\undergroup{} łuk pod literami
\underlinesegment{} linia z końcami pod literami
\underbar{} krótkie podkreślenie litery
\text{\textcircled{}} litera w kółku
\mathbb{} podwójne litery zbiorów liczbowych
\Bbb{} podwójne litery
\mathcal{} kaligraficzne litery
\mathscr{} pisane litery
\mathfrak{} gotyckie litery
\frak{} gotyckie litery
\mathrm{} proste litery
\mathit{} kursywa
\mathbf{} pogrubienie
\bold{} pogrubienie
\boldsymbol{} pogrubienie symbolu
\bm{} pogrubienie symbolu
\pmb{} pogrubienie symbolu nadrukiem
\mathsf{} bezszeryfowe litery
\mathsfit{} bezszeryfowe litery kursywą
\mathtt{} maszynowe litery
\mathnormal{} zwykłe litery wzoru
\text{} tekst we wzorze
\textrm{} szeryfowy tekst
\textsf{} bezszeryfowy tekst
\texttt{} maszynowy tekst
\textnormal{} zwykły tekst
\textbf{} pogrubiony tekst
\textmd{} średnio gruby tekst
\textit{} kursywa w tekście
\textup{} prosty tekst
\emph{} wyróżniony tekst
\text{\textcopyright} copyright w tekście
\text{\textregistered} znak zastrzeżony w tekście
\text{\lq} lewy pojedynczy cudzysłów
\text{\rq} apostrof
\text{\aa} a z kółkiem
\text{\AA} angstrem
\angl{} oznaczenie okresu renty w matematyce finansowej
\angln oznaczenie okresu renty n
\phase{} kąt fazowy
\, cienki odstęp
\: średni odstęp
\; gruby odstęp
\! ujemny cienki odstęp
\negmedspace ujemny średni odstęp
\negthickspace ujemny gruby odstęp
~ twarda spacja
\enspace pół dużego odstępu
\quad duży odstęp
\qquad podwójny duży odstęp
\hspace{} odstęp o podanej szerokości
\hspace*{} odstęp o podanej szerokości także na końcu wiersza
\kern{} odstęp o podaną szerokość
\mkern{} odstęp w jednostkach mu
\hskip{} odstęp poziomy o podaną szerokość
\mskip{} odstęp poziomy w jednostkach mu
\phantom{} niewidoczne miejsce
\hphantom{} niewidoczna szerokość
\vphantom{} niewidoczna wysokość
\smash{} bez wysokości
\mathstrut wysokość nawiasu
\mathllap{} nakładanie z lewej
\mathrlap{} nakładanie z prawej
\mathclap{} nakładanie na środku
\llap{} nakładanie z lewej
\rlap{} nakładanie z prawej
\clap{} nakładanie na środku
\raisebox{}{} podniesienie
\rule{}{} prostokąt lub linia
\vcenter{} wyśrodkowanie w pionie
\hbox{} pudełko z tekstem
\nobreak bez łamania wiersza
\allowbreak możliwe łamanie wiersza
\textcolor{red}{} kolor fragmentu
\colorbox{yellow}{\(‸\)} tło jak zakreślacz
\fcolorbox{red}{yellow}{\(‸\)} ramka z kolorowym tłem
\fbox{\(‸\)} ramka wokół fragmentu
\cancel{} skreślenie ukośne
\bcancel{} skreślenie ukośne w drugą stronę
\xcancel{} skreślenie na krzyż
\sout{} przekreślenie poziome
\mathchoice{}{}{}{} inna treść dla każdego rozmiaru wzoru
\mathord{} traktuj jak literę
\mathbin{} traktuj jak plus
\mathrel{} traktuj jak znak równości
\mathopen{} traktuj jak znak otwierający
\mathclose{} traktuj jak znak zamykający
\mathpunct{} traktuj jak przecinek
\mathinner{} traktuj jak wielokropek
\red{} czerwony
\blue{} niebieski
\green{} zielony
\orange{} pomarańczowy
\pink{} różowy
\purple{} fioletowy
\gray{} szary
\kaBlue{} niebieski Khan Academy
\kaGreen{} zielony Khan Academy
\blueA{} bardzo jasny niebieski
\blueB{} jasny niebieski
\blueC{} niebieski pośredni
\blueD{} ciemny niebieski
\blueE{} bardzo ciemny niebieski
\tealA{} bardzo jasny morski
\tealB{} jasny morski
\tealC{} morski pośredni
\tealD{} ciemny morski
\tealE{} bardzo ciemny morski
\greenA{} bardzo jasny zielony
\greenB{} jasny zielony
\greenC{} zielony pośredni
\greenD{} ciemny zielony
\greenE{} bardzo ciemny zielony
\goldA{} bardzo jasny złoty
\goldB{} jasny złoty
\goldC{} złoty pośredni
\goldD{} ciemny złoty
\goldE{} bardzo ciemny złoty
\redA{} bardzo jasny czerwony
\redB{} jasny czerwony
\redC{} czerwony pośredni
\redD{} ciemny czerwony
\redE{} bardzo ciemny czerwony
\maroonA{} bardzo jasny bordowy
\maroonB{} jasny bordowy
\maroonC{} bordowy pośredni
\maroonD{} ciemny bordowy
\maroonE{} bardzo ciemny bordowy
\purpleA{} bardzo jasny fioletowy
\purpleB{} jasny fioletowy
\purpleC{} fioletowy pośredni
\purpleD{} ciemny fioletowy
\purpleE{} bardzo ciemny fioletowy
\mintA{} najjaśniejszy miętowy
\mintB{} bardzo jasny miętowy
\mintC{} jasny miętowy
\grayA{} najjaśniejszy szary
\grayB{} bardzo jasny szary
\grayC{} jasny szary
\grayD{} dość jasny szary
\grayE{} szary pośredni
\grayF{} dość ciemny szary
\grayG{} ciemny szary
\grayH{} bardzo ciemny szary
\grayI{} najciemniejszy szary
`);

const LISTS = [
  {
    key: "basic",
    label: "Podstawowe",
    icon: r`\pm`,
    items: [
      ...s`+ - \pm \times \cdot \div = \neq,\ne \approx < > \leq,\le \geq,\ge`,
      t(r`\frac{}{}`, r`\frac{a}{b}`, "ułamek dzielenie"),
      // Beside the plain fraction, so the choice is seen where it is made
      // (its tile: see the comment in "structures").
      t(r`\dfrac{}{}`, r`x\dfrac ab`, "duży ułamek"),
      t(r`^{}`, r`x^{2}`, "potęga wykładnik do kwadratu"),
      t(r`_{}`, r`x_{n}`, "indeks dolny ciąg"),
      t(r`\sqrt{}`, r`\sqrt{x}`, "pierwiastek kwadratowy"),
      t(r`\sqrt[]{}`, r`\sqrt[3]{x}`, "pierwiastek stopnia n sześcienny"),
      t(r`\vec{}`, r`\vec{v}`, "wektor"),
      ...s`\pi \infty \% \degree \angle \triangle \parallel \perp \in \notin \emptyset`,
      t(r`\mathbb{R}`, r`\mathbb{R}`, "liczby rzeczywiste"),
      ...s`\cup \cap \subset \Rightarrow \Leftrightarrow \to`,
      t(r`\log_{}{}`, r`\log_{a}{b}`, "logarytm"),
      ...s`\sin \cos \tg \ctg`,
      t(r`\int_{}^{}`, r`\int_{a}^{b}`, "oznaczona całka"),
      ...s`\alpha \beta \gamma \Delta \dots`,
      // The wide tiles together at the end: the grid fills row by row, so a wide
      // tile among narrow ones leaves a gap wherever it does not fit.
      t(r`\left( ‸ \right)`, r`\left( x \right)`, "nawias okrągły przedział otwarty", {
        label: "nawias okrągły",
      }),
      t(r`\left| ‸ \right|`, r`\left| x \right|`, "wartość bezwzględna moduł", {
        label: "wartość bezwzględna",
      }),
      t(r`\left\{ ‸ \right\}`, r`\left\{ x \right\}`, "nawias klamrowy klamra zbiór rozwiązań", {
        label: "nawias klamrowy",
      }),
      t(
        r`\begin{cases} ‸ \\ \end{cases}`,
        r`\begin{cases} x+y=1 \\ x-y=3 \end{cases}`,
        "układ równań klamra",
        { label: "układ równań" },
      ),
      t(r`\sum_{}^{}`, r`\sum_{i=1}^{n}`, "suma ciągu"),
      t(r`\lim_{}`, r`\lim_{x \to 0}`, "granica"),
    ],
  },
  {
    key: "structures",
    label: "Ułamki, potęgi, pierwiastki",
    icon: r`\frac{a}{b}`,
    items: [
      // The palette draws a fraction at full size (evenSize in palette.js), so
      // \frac and \dfrac would look the same. \frac's tile stays a plain a/b
      // at full size: drawn small (\tfrac) its letters were 70% of the other
      // tiles' (a 5.3px x-height against 7.6px, a digit under 8px), on the
      // most used tile. \dfrac's shows it beside a letter, a fraction as tall
      // as two lines of text, which is what it does in a sentence. Not
      // `x\dfrac{a}{b}`: over 12 characters the tile would be a wide one.
      t(r`\frac{}{}`, r`\frac{a}{b}`, "ułamek"),
      t(r`\dfrac{}{}`, r`x\dfrac ab`, "duży ułamek"),
      // \tfrac, \dbinom and \tbinom: search only (the binomials are rare,
      // \tfrac is \frac as a sentence draws it).
      t(r`\tfrac{}{}`, r`\tfrac{a}{b}`, "mały ułamek", { searchOnly: true }),
      t(r`\cfrac{}{}`, r`\cfrac{1}{1+\cfrac{1}{x}}`, "łańcuchowy ułamek"),
      t(r`{‸ \over }`, r`{a \over b}`, "zapis tex ułamek", { label: "zapis TeX ułamka" }),
      t(r`^{}`, r`x^{2}`, "potęga kwadrat wykładnik potęgi indeks górny"),
      t(r`_{}`, r`x_{n}`, "indeks dolny"),
      t(r`_{}^{}`, r`x_{n}^{2}`, "indeks potęga indeksy"),
      t(r`{}^{}_{}`, r`{}^{14}_{6}C`, "indeksy z lewej izotop"),
      t(r`\sqrt{}`, r`\sqrt{x}`, "pierwiastek pierwiastki"),
      t(r`\sqrt[]{}`, r`\sqrt[n]{x}`, "pierwiastek stopnia n"),
      t(r`\binom{}{}`, r`\binom{n}{k}`, "dwumian newtona"),
      t(r`\dbinom{}{}`, r`\dbinom{n}{k}`, "duży dwumian newtona", { searchOnly: true }),
      t(r`\tbinom{}{}`, r`\tbinom{n}{k}`, "mały dwumian newtona", { searchOnly: true }),
      t(r`{‸ \choose }`, r`{n \choose k}`, "zapis tex dwumian newtona", {
        label: "symbol Newtona zapisem TeX",
      }),
      t(r`{‸ \atop }`, r`{a \atop b}`, "jedno nad drugim", { label: "jedno nad drugim" }),
      t(r`{‸ \above{1pt} }`, r`{a \above{1pt} b}`, "grubość kreski ułamek", {
        label: "pogrubiony ułamek",
      }),
      t(r`{‸ \brace }`, r`{n \brace k}`, "liczby stirlinga", {
        label: "liczby Stirlinga drugiego rodzaju",
      }),
      t(r`{‸ \brack }`, r`{n \brack k}`, "liczby stirlinga", {
        label: "liczby Stirlinga pierwszego rodzaju",
      }),
      t(r`\genfrac{(}{)}{0pt}{}{‸}{}`, r`\genfrac{(}{)}{0pt}{}{a}{b}`, "ogólny ułamek"),
      t(r`\overline{}`, r`\overline{AB}`, "kreska nad odcinek okres"),
      t(r`\underline{}`, r`\underline{x}`, "podkreślenie"),
      t(r`\overbrace{}^{}`, r`\overbrace{a+b}^{n}`, "pozioma klamra nad"),
      t(r`\underbrace{}_{}`, r`\underbrace{a+b}_{n}`, "pozioma klamra pod"),
      t(r`\overbracket{}`, r`\overbracket{a+b}`, "kwadratowa klamra nad"),
      t(r`\underbracket{}`, r`\underbracket{a+b}`, "kwadratowa klamra pod"),
      t(r`\overset{}{}`, r`\overset{!}{=}`, "nad symbolem"),
      t(r`\underset{}{}`, r`\underset{x}{=}`, "pod symbolem"),
      t(r`\stackrel{}{}`, r`\stackrel{def}{=}`, "nad symbolem definicja"),
      t(r`\substack{‸ \\ }`, r`\sum_{\substack{i<n \\ j<m}}`, "kilka wierszy indeksu", {
        label: "kilka wierszy indeksu",
      }),
      t(r`\boxed{}`, r`\boxed{x=1}`, "ramka wynik"),
      t(r`\operatorname{}`, r`\operatorname{tg} x`, "własna funkcja operator"),
      t(r`\operatorname*{}`, r`\operatorname*{argmax}_{x}`, "własny operator z granicami", {
        aliases: [r`\operatornamewithlimits`],
      }),
      t(r`\mathop{}`, r`\mathop{\Delta}\limits_{x}`, "operator"),
      t(r`\limits`, r`\sum\limits_{i}`, "granice nad i pod"),
      t(r`\nolimits`, r`\sum\nolimits_{i}`, "granice z boku"),
    ],
  },
  {
    key: "greek",
    label: "Litery greckie",
    icon: r`\alpha`,
    items: [
      ...s`\alpha \beta \gamma \delta \epsilon \varepsilon \zeta \eta \theta \vartheta,\thetasym \iota
        \kappa \varkappa \lambda \mu \nu \xi \omicron \pi \varpi \rho \varrho \sigma \varsigma \tau
        \upsilon \phi \varphi \chi \psi \omega \digamma`,
      ...s`\Alpha \Beta \Gamma \Delta \Epsilon \Zeta \Eta \Theta \Iota \Kappa \Lambda \Mu \Nu \Xi
        \Omicron \Pi \Rho \Sigma \Tau \Upsilon \Phi \Chi \Psi \Omega`,
      ...s`\varGamma \varDelta \varTheta \varLambda \varXi \varPi \varSigma \varUpsilon \varPhi
        \varPsi \varOmega`,
    ],
  },
  {
    key: "delimiters",
    label: "Nawiasy",
    icon: r`\{\,\}`,
    items: [
      ...s`( ) [ ] \{,\lbrace \},\rbrace \lbrack \rbrack \lparen \rparen \langle,\lang \rangle,\rang
        | \vert \lvert \rvert \Vert,\| \lVert \rVert \lfloor \rfloor \lceil \rceil \lgroup \rgroup
        \lmoustache \rmoustache \ulcorner \urcorner \llcorner \lrcorner \llbracket \rrbracket \lBrace
        \rBrace / \backslash`,
      t(
        r`\left( ‸ \right)`,
        r`\left( \frac{a}{b} \right)`,
        "nawias okrągły nawiasy przedział otwarty",
        { label: "nawias okrągły" },
      ),
      t(
        r`\left[ ‸ \right]`,
        r`\left[ \frac{a}{b} \right]`,
        "nawias kwadratowy nawiasy kwadratowe przedział domknięty",
        {
          label: "nawias kwadratowy",
        },
      ),
      t(r`\left\{ ‸ \right\}`, r`\left\{ \frac{a}{b} \right\}`, "nawias klamrowy klamra klamry", {
        label: "nawias klamrowy",
      }),
      t(r`\left| ‸ \right|`, r`\left| \frac{a}{b} \right|`, "wartość bezwzględna", {
        label: "wartość bezwzględna",
      }),
      t(r`\left\| ‸ \right\|`, r`\left\| v \right\|`, "norma", { label: "norma wektora" }),
      t(
        r`\left\langle ‸ \right\rangle`,
        r`\left\langle u, v \right\rangle`,
        "przedział domknięty iloczyn skalarny",
        { label: "nawiasy kątowe" },
      ),
      t(
        r`\left\lfloor ‸ \right\rfloor`,
        r`\left\lfloor x \right\rfloor`,
        "podłoga część całkowita",
        { label: "podłoga liczby" },
      ),
      t(r`\left\lceil ‸ \right\rceil`, r`\left\lceil x \right\rceil`, "sufit", {
        label: "sufit liczby",
      }),
      t(r`\left. ‸ \right|_{}`, r`\left. F(x) \right|_{a}^{b}`, "podstawienie granic", {
        label: "podstawienie granic",
      }),
      t(r`\middle|`, r`\left( a \middle| b \right)`, "kreska środkowa"),
      ...[
        ["big", "duży"],
        ["Big", "większy"],
        ["bigg", "bardzo duży"],
        ["Bigg", "największy"],
      ].flatMap(([size, big]) =>
        [
          ["", ""],
          ["l", " otwierającego"],
          ["r", " zamykającego"],
          ["m", " środkowego"],
        ].map(([side, place]) =>
          // No bare "nawias" among their words: "nawias" finds the brackets
          // first, "duży nawias" or "rozmiar nawiasu" finds these.
          t(`\\${size}${side}`, `\\${size}${side}(`, "rozmiar wielkość nawiasu", {
            label: `${big} rozmiar nawiasu${place}`,
          }),
        ),
      ),
      t(r`\bra{}`, r`\bra{\psi}`, "notacja diraca"),
      t(r`\ket{}`, r`\ket{\psi}`, "notacja diraca"),
      t(r`\braket{}`, r`\braket{\phi|\psi}`, "notacja diraca"),
      t(r`\Bra{}`, r`\Bra{\frac{a}{b}}`, "notacja diraca"),
      t(r`\Ket{}`, r`\Ket{\frac{a}{b}}`, "notacja diraca"),
      t(r`\Braket{}`, r`\Braket{\frac{a}{b}}`, "notacja diraca"),
    ],
  },
  {
    key: "functions",
    label: "Funkcje",
    icon: r`\log`,
    items: [
      ...s`\sin \cos \tan \tg \cot \ctg \cotg \sec \csc \cosec \arcsin \arccos \arctan \arctg \arcctg
        \sinh \cosh \tanh \coth \sh \ch \th \cth \exp \ln \lg \log \arg \deg \dim \hom \ker \det \gcd
        \inf \sup \lim \liminf \limsup \max \min \Pr \injlim \projlim \varliminf \varlimsup
        \varinjlim \varprojlim \argmin \argmax \plim \bmod`,
      t(r`\log_{}{}`, r`\log_{a}{b}`, "logarytm"),
      t(r`\pmod{}`, r`a \equiv b \pmod{n}`, "modulo"),
      t(r`\mod{}`, r`a \equiv b \mod{n}`, "modulo"),
      t(r`\pod{}`, r`a \equiv b \pod{n}`, "modulo"),
      t(r`\operatorname{}`, r`\operatorname{sgn} x`, "własna funkcja"),
    ],
  },
  {
    key: "matrices",
    label: "Macierze i układy",
    icon: r`\begin{smallmatrix}a&b\\c&d\end{smallmatrix}`,
    items: [
      // The system of equations first: school's most used, worth the gap it
      // leaves in the first row; the piecewise function (the same brace with
      // a column for the conditions) next to it. Then by width, as the grid
      // fills row by row: the three-column tiles, then the two-column ones,
      // then the diagram (the least used).
      t(
        r`\begin{cases} ‸ \\ \end{cases}`,
        r`\begin{cases} x+y=1 \\ x-y=3 \end{cases}`,
        "układ równań klamra",
        { label: "układ równań" },
      ),
      t(
        r`\begin{cases} ‸ & \\ & \end{cases}`,
        r`\begin{cases} x^2 & x \ge 0 \\ -x & x<0 \end{cases}`,
        "funkcja klamrowa przypadki warunki przedziałami klamra",
        { label: "funkcja klamrowa" },
      ),
      // "macierz" finds \bmatrix first (the fewest keywords): Polish
      // textbooks write matrices in square brackets.
      ...[
        ["matrix", "macierz bez nawiasów", "macierz tablica"],
        ["pmatrix", "macierz w nawiasach okrągłych", "macierz nawiasy"],
        ["bmatrix", "macierz w nawiasach kwadratowych", "macierz"],
        ["Bmatrix", "macierz w klamrach", "macierz klamry"],
        ["vmatrix", "wyznacznik", "macierz wyznacznik"],
        ["Vmatrix", "macierz w podwójnych kreskach", "macierz norma"],
      ].flatMap(([name, label, keywords]) => [
        t(
          `\\begin{${name}} ‸ & \\\\ & \\end{${name}}`,
          `\\begin{${name}} a & b \\\\ c & d \\end{${name}}`,
          keywords,
          { label },
        ),
        t(
          `\\begin{${name}*}[r] ‸ & \\\\ & \\end{${name}*}`,
          `\\begin{${name}*}[r] -1 & 2 \\\\ 3 & -4 \\end{${name}*}`,
          "macierz wyrównana",
          { label: `${label} wyrównana do prawej` },
        ),
      ]),
      t(
        r`\begin{smallmatrix} ‸ & \\ & \end{smallmatrix}`,
        r`\begin{smallmatrix} a & b \\ c & d \end{smallmatrix}`,
        "macierz mała",
        { label: "mała macierz" },
      ),
      t(
        r`\begin{dcases} ‸ & \\ & \end{dcases}`,
        r`\begin{dcases} \frac{1}{x} & x>0 \\ 0 & x \le 0 \end{dcases}`,
        "duża funkcja klamrowa przypadki warunki",
        { label: "duża funkcja klamrowa" },
      ),
      t(
        r`\begin{rcases} ‸ & \\ & \end{rcases}`,
        r`\begin{rcases} a & b \\ c & d \end{rcases}`,
        "klamra z prawej",
        { label: "klamra z prawej" },
      ),
      t(
        r`\begin{drcases} ‸ & \\ & \end{drcases}`,
        r`\begin{drcases} \frac{a}{b} \\ c \end{drcases}`,
        "klamra z prawej duża",
        { label: "duża klamra z prawej" },
      ),
      t(
        r`\begin{aligned} ‸ &= \\ &= \end{aligned}`,
        r`\begin{aligned} a &= b+c \\ &= d \end{aligned}`,
        "wyrównanie przekształcenia",
        { label: "przekształcenia wyrównane do znaku równości" },
      ),
      t(
        r`\begin{alignedat}{2} ‸ &= & \\ &= & \end{alignedat}`,
        r`\begin{alignedat}{2} a &= b & c \\ d &= e & f \end{alignedat}`,
        "wyrównanie kolumny",
        { label: "wyrównanie w kolumnach" },
      ),
      t(
        r`\begin{gathered} ‸ \\ \end{gathered}`,
        r`\begin{gathered} a = b \\ c = d \end{gathered}`,
        "wyśrodkowane wiersze",
        { label: "wyśrodkowane wiersze" },
      ),
      t(
        r`\begin{array}{cc} ‸ & \\ & \end{array}`,
        r`\begin{array}{c|c} a & b \\ \hline c & d \end{array}`,
        "tabela tablica",
        { label: "tabela" },
      ),
      t(
        r`\begin{darray}{cc} ‸ & \\ & \end{darray}`,
        r`\begin{darray}{cc} \frac{a}{b} & c \\ d & e \end{darray}`,
        "tabela duża",
        { label: "duża tabela" },
      ),
      t(r`\hline`, r`\begin{array}{c} a \\ \hline b \end{array}`, "linia pozioma"),
      t(r`\hdashline`, r`\begin{array}{c} a \\ \hdashline b \end{array}`, "linia przerywana"),
      t(
        r`\begin{subarray}{c} ‸ \\ \end{subarray}`,
        r`\sum_{\begin{subarray}{c} i<n \\ j<m \end{subarray}}`,
        "indeks w wierszach",
        { label: "kilka wierszy indeksu" },
      ),
      ...[
        ["align", "wyrównanie numerowane", "wyrównanie względem znaku równości z numerami"],
        ["align*", "wyrównanie", "wyrównanie względem znaku równości"],
        ["gather", "wiersze numerowane", "wiersze jeden pod drugim z numerami"],
        ["gather*", "wiersze", "wiersze jeden pod drugim"],
        ["split", "równanie dzielone", "równanie podzielone na wiersze"],
      ].map(([name, keywords, label]) =>
        t(
          `\\begin{${name}} ‸ \\end{${name}}`,
          `\\begin{${name}} a &= b \\\\ c &= d \\end{${name}}`,
          keywords,
          { label, display: true },
        ),
      ),
      t(
        r`\begin{alignat}{2} ‸ &= & \\ &= & \end{alignat}`,
        r`\begin{alignat}{2} a &= b & c \\ d &= e & f \end{alignat}`,
        "wyrównanie kolumny numerowane",
        { label: "wyrównanie w kolumnach z numerami", display: true },
      ),
      t(
        r`\begin{alignat*}{2} ‸ &= & \\ &= & \end{alignat*}`,
        r`\begin{alignat*}{2} a &= b & c \\ d &= e & f \end{alignat*}`,
        "wyrównanie kolumny",
        { label: "wyrównanie w kolumnach całego wzoru", display: true },
      ),
      ...[
        ["equation", "równanie numerowane", "równanie z numerem"],
        ["equation*", "równanie", "równanie bez numeru"],
      ].map(([name, keywords, label]) =>
        t(`\\begin{${name}} ‸ \\end{${name}}`, `\\begin{${name}} a = b \\end{${name}}`, keywords, {
          label,
          display: true,
        }),
      ),
      t(r`&`, r`\begin{matrix} a & b \end{matrix}`, "nowa kolumna"),
      t(r`\\`, r`\begin{matrix} a \\ b \end{matrix}`, "nowy wiersz", { aliases: [r`\newline`] }),
      t(r`\tag{}`, r`\tag{1} a = b`, "numer równania", { display: true }),
      t(r`\tag*{}`, r`\tag*{(*)} a = b`, "etykieta równania", { display: true }),
      t(r`\notag`, r`\begin{align} a &= b \notag \end{align}`, "bez numeru", {
        display: true,
        aliases: [r`\nonumber`],
      }),
      t(
        r`\begin{CD} ‸ @>>> \\ @VVV @VVV \\ @>>> \end{CD}`,
        r`\begin{CD} A @>f>> B \\ @VgVV @VVhV \\ C @>>k> D \end{CD}`,
        "diagram przemienny",
        { label: "diagram przemienny", display: true },
      ),
    ],
  },
  {
    key: "bigops",
    label: "Sumy i całki",
    icon: r`\sum`,
    items: [
      ...s`\sum \prod \coprod \int,\intop \iint \iiint \oint \oiint \oiiint \smallint ∫ ∬ ∭ ∮ ∯ ∰ ∑ ∏ ∐
        \bigcup \bigcap \bigsqcup \bigvee \bigwedge \bigoplus \bigotimes \bigodot \biguplus ⋀ ⋁ ⋂ ⋃
        ⨀ ⨁ ⨂ ⨄ ⨆`,
      t(r`\sum_{}^{}`, r`\sum_{i=1}^{n}`, "suma"),
      t(r`\prod_{}^{}`, r`\prod_{i=1}^{n}`, "iloczyn"),
      t(r`\int_{}^{}`, r`\int_{a}^{b}`, "oznaczona całka"),
      t(r`\int ‸ \,dx`, r`\int f(x)\,dx`, "całka nieoznaczona", { label: "całka nieoznaczona" }),
      t(r`\iint_{}`, r`\iint_{D}`, "całka podwójna"),
      t(r`\oint_{}`, r`\oint_{C}`, "całka krzywoliniowa"),
      t(r`\lim_{}`, r`\lim_{x \to \infty}`, "granica"),
      t(r`\bigcup_{}^{}`, r`\bigcup_{i=1}^{n}`, "suma zbiorów"),
      t(r`\bigcap_{}^{}`, r`\bigcap_{i=1}^{n}`, "iloczyn zbiorów"),
    ],
  },
  {
    key: "relations",
    label: "Relacje",
    icon: r`\leq`,
    items: [
      ...s`= < > \lt \gt \leq,\le \geq,\ge \leqq \geqq \leqslant \geqslant \eqslantless \eqslantgtr
        \ll \gg \lll,\llless \ggg,\gggtr \lessgtr \gtrless \lesseqgtr \gtreqless \lesseqqgtr
        \gtreqqless \lesssim \gtrsim \lessapprox \gtrapprox \approx \approxeq \thickapprox \sim
        \thicksim \simeq \backsim \backsimeq \eqsim \cong \equiv \doteq \Doteq \doteqdot
        \risingdotseq \fallingdotseq \eqcirc \circeq \triangleq \bumpeq \Bumpeq \propto \varpropto
        \asymp \prec \succ \preceq \succeq \preccurlyeq \succcurlyeq \curlyeqprec \curlyeqsucc
        \precsim \succsim \precapprox \succapprox \mid \shortmid \parallel \shortparallel \perp
        \between \pitchfork \smile \frown \smallsmile \smallfrown \bowtie \Join \vdash \dashv
        \models \vDash \Vdash \Vvdash \vartriangle \vartriangleleft \vartriangleright
        \trianglelefteq \trianglerighteq \blacktriangleleft \blacktriangleright \backepsilon
        \therefore \because \origof \imageof ≘ ≙ ≚ ≛ ≝ ≞ ≟`,
      ...s`\vcentcolon,\ratio \dblcolon,\coloncolon \coloneqq,\colonequals \Coloneqq,\coloncolonequals
        \coloneq,\colonminus \Coloneq,\coloncolonminus \eqqcolon,\equalscolon
        \Eqqcolon,\equalscoloncolon \eqcolon,\minuscolon \Eqcolon,\minuscoloncolon \colonapprox
        \Colonapprox,\coloncolonapprox \colonsim \Colonsim,\coloncolonsim \simcolon \simcoloncolon
        \approxcolon \approxcoloncolon`,
    ],
  },
  {
    key: "binary",
    label: "Działania",
    icon: r`\oplus`,
    items: s`+ - \pm,\plusmn \mp \times \div \cdot,\sdot \centerdot \ast \star \circ \bullet,\bull
      \oplus \ominus \otimes \oslash \odot \circledcirc \circledast \circleddash \boxplus \boxminus
      \boxtimes \boxdot \dotplus \divideontimes \ltimes \rtimes \leftthreetimes \rightthreetimes
      \amalg \wr \uplus \sqcap \sqcup \cap \cup \Cap,\doublecap \Cup,\doublecup \setminus
      \smallsetminus \wedge,\land \vee,\lor \curlywedge \curlyvee \barwedge \veebar \doublebarwedge
      \intercal \dagger \ddagger \diamond \bigcirc \bigtriangleup \bigtriangledown \triangleleft
      \triangleright \lhd \rhd \unlhd \unrhd \lessdot \gtrdot \And \minuso`,
  },
  {
    key: "sets",
    label: "Zbiory i logika",
    icon: r`\in`,
    items: [
      ...s`\in,\isin \notin \ni,\owns \notni \subset,\sub \supset \subseteq,\sube \supseteq,\supe
        \subseteqq \supseteqq \Subset \Supset \sqsubset \sqsupset \sqsubseteq \sqsupseteq \cup \cap
        \setminus \complement \emptyset,\empty \varnothing`,
      t(r`\mathbb{N}`, r`\mathbb{N}`, "liczby naturalne", { aliases: [r`\N`, r`\natnums`] }),
      t(r`\mathbb{Z}`, r`\mathbb{Z}`, "liczby całkowite", { aliases: [r`\Z`] }),
      t(r`\mathbb{Q}`, r`\mathbb{Q}`, "liczby wymierne"),
      t(r`\mathbb{R}`, r`\mathbb{R}`, "liczby rzeczywiste", {
        aliases: [r`\R`, r`\reals`, r`\Reals`],
      }),
      t(r`\mathbb{C}`, r`\mathbb{C}`, "liczby zespolone", { aliases: [r`\cnums`, r`\Complex`] }),
      t(r`\set{}`, r`\set{x \mid x > 0}`, "zbiór klamry"),
      t(r`\Set{}`, r`\Set{x \mid x > 0}`, "zbiór klamry rozciągliwe"),
      ...s`\forall \exists,\exist \nexists \neg,\lnot \land \lor \top \bot \Rightarrow \implies \iff
        \therefore \because \vdash \models`,
    ],
  },
  {
    key: "arrows",
    label: "Strzałki",
    icon: r`\rightarrow`,
    items: [
      ...s`\leftarrow,\gets,\larr \rightarrow,\to,\rarr \leftrightarrow,\lrarr,\harr
        \Leftarrow,\lArr,\Larr \Rightarrow,\rArr,\Rarr \Leftrightarrow,\lrArr,\Lrarr,\hArr,\Harr
        \longleftarrow \longrightarrow \longleftrightarrow \Longleftarrow \Longrightarrow
        \Longleftrightarrow \impliedby \implies \iff \mapsto \longmapsto \hookleftarrow \hookrightarrow
        \uparrow,\uarr \downarrow,\darr \updownarrow \Uparrow,\uArr,\Uarr \Downarrow,\dArr,\Darr
        \Updownarrow \nearrow \searrow \swarrow \nwarrow \leftharpoonup \leftharpoondown
        \rightharpoonup \rightharpoondown \upharpoonleft \upharpoonright \downharpoonleft
        \downharpoonright \rightleftharpoons \leftrightharpoons \leftleftarrows \rightrightarrows
        \leftrightarrows \rightleftarrows \upuparrows \downdownarrows \Lleftarrow \Rrightarrow
        \twoheadleftarrow \twoheadrightarrow \leftarrowtail \rightarrowtail \looparrowleft
        \looparrowright \curvearrowleft \curvearrowright \circlearrowleft \circlearrowright \Lsh \Rsh
        \dashleftarrow \dashrightarrow \leftrightsquigarrow \rightsquigarrow,\leadsto \multimap
        \restriction \nleftarrow \nrightarrow \nLeftarrow \nRightarrow \nleftrightarrow
        \nLeftrightarrow`,
      ...[
        ["xleftarrow", "strzałka w lewo z opisem"],
        ["xrightarrow", "strzałka w prawo z opisem"],
        ["xLeftarrow", "podwójna strzałka w lewo z opisem"],
        ["xRightarrow", "podwójna strzałka w prawo z opisem"],
        ["xleftrightarrow", "strzałka w obie strony z opisem"],
        ["xLeftrightarrow", "podwójna strzałka w obie strony z opisem"],
        ["xhookleftarrow", "strzałka z haczykiem w lewo z opisem"],
        ["xhookrightarrow", "strzałka z haczykiem w prawo z opisem"],
        ["xmapsto", "przyporządkowanie z opisem"],
        ["xrightharpoondown", "harpun w prawo dolny z opisem"],
        ["xrightharpoonup", "harpun w prawo górny z opisem"],
        ["xleftharpoondown", "harpun w lewo dolny z opisem"],
        ["xleftharpoonup", "harpun w lewo górny z opisem"],
        ["xrightleftharpoons", "reakcja odwracalna z opisem"],
        ["xleftrightharpoons", "harpuny w obie strony z opisem"],
        ["xlongequal", "długi znak równości z opisem"],
        ["xtwoheadrightarrow", "strzałka z dwoma grotami w prawo z opisem"],
        ["xtwoheadleftarrow", "strzałka z dwoma grotami w lewo z opisem"],
        ["xtofrom", "para strzałek tam i z powrotem z opisem"],
        ["xrightleftarrows", "para strzałek w prawo i w lewo z opisem"],
        ["xrightequilibrium", "równowaga w prawo z opisem"],
        ["xleftequilibrium", "równowaga w lewo z opisem"],
      ].map(([name, label]) =>
        t(`\\${name}{}`, `\\${name}[under]{over}`, "rozciągliwa z opisem strzałka", { label }),
      ),
    ],
  },
  {
    key: "accents",
    label: "Daszki, kreski i kropki nad literą",
    icon: r`\hat{a}`,
    items: [
      ...[
        ["hat", "a", "daszek"],
        ["widehat", "AB"],
        ["check", "a"],
        ["widecheck", "AB"],
        ["tilde", "a", "tylda falka"],
        ["widetilde", "AB"],
        ["utilde", "AB"],
        ["acute", "a"],
        ["grave", "a"],
        ["dot", "x"],
        ["ddot", "x"],
        ["dddot", "x"],
        ["ddddot", "x"],
        ["breve", "a"],
        ["bar", "x", "kreska nad średnia"],
        ["vec", "v", "wektor strzałka"],
        ["mathring", "A"],
        ["overrightarrow", "AB"],
        ["overleftarrow", "AB"],
        ["overleftrightarrow", "AB"],
        ["Overrightarrow", "AB"],
        ["overleftharpoon", "AB"],
        ["overrightharpoon", "AB"],
        ["overgroup", "AB"],
        ["overlinesegment", "AB"],
        ["underleftarrow", "AB"],
        ["underrightarrow", "AB"],
        ["underleftrightarrow", "AB"],
        ["undergroup", "AB"],
        ["underlinesegment", "AB"],
        ["underbar", "x"],
      ].map(([name, sample, words = ""]) =>
        t(`\\${name}{}`, `\\${name}{${sample}}`, `${words} akcent nad pod`.trim()),
      ),
      ...[
        [`'`, "akcent ostry w tekście"],
        ["`", "akcent opadający w tekście"],
        ["^", "akcent daszek w tekście"],
        ["~", "akcent tylda w tekście"],
        ["=", "akcent kreska w tekście"],
        ["u", "akcent łuczek w tekście"],
        [".", "akcent kropka w tekście"],
        [`"`, "akcent umlaut w tekście"],
        ["c", "akcent cedylla w tekście"],
        ["r", "akcent kółko w tekście"],
        ["H", "akcent podwójny ostry w tekście"],
        ["v", "akcent haczek w tekście"],
      ].map(([accent, label]) =>
        t(`\\text{\\${accent}{}}`, `\\text{\\${accent}{a}}`, "akcent w tekście", { label }),
      ),
      t(r`\text{\textcircled{}}`, r`\text{\textcircled{a}}`, "kółko wokół litery"),
    ],
  },
  {
    key: "fonts",
    label: "Czcionki i tekst",
    icon: r`\mathbb{R}`,
    items: [
      ...[
        ["mathbb", "R", "podwójne zbiory liczbowe"],
        ["Bbb", "R", "podwójne"],
        ["mathcal", "A", "kaligraficzne"],
        ["mathscr", "A", "pisane"],
        ["mathfrak", "A", "gotyckie fraktura"],
        ["frak", "A", "gotyckie fraktura"],
        ["mathrm", "d", "proste"],
        ["mathit", "x", "kursywa"],
        ["mathbf", "v", "pogrubienie wektor"],
        ["bold", "v", "pogrubienie"],
        ["boldsymbol", r`\alpha`, "pogrubienie symbolu"],
        ["bm", r`\alpha`, "pogrubienie symbolu"],
        ["pmb", r`\alpha`, "pogrubienie symbolu"],
        ["mathsf", "A", "bezszeryfowe"],
        ["mathsfit", "A", "bezszeryfowe kursywa"],
        ["mathtt", "x", "maszynowe"],
        ["mathnormal", "x", "zwykłe"],
        ["text", "tekst", "tekst słowa"],
        ["textrm", "tekst", "szeryfowy tekst"],
        ["textsf", "tekst", "bezszeryfowy tekst"],
        ["texttt", "tekst", "maszynowy tekst"],
        ["textnormal", "tekst", "zwykły tekst"],
        ["textbf", "tekst", "pogrubiony tekst"],
        ["textmd", "tekst", "średniej grubości tekst"],
        ["textit", "tekst", "kursywa tekst"],
        ["textup", "tekst", "prosty tekst"],
        ["emph", "tekst", "wyróżniony tekst"],
      ].map(([name, sample, keywords]) => t(`\\${name}{}`, `\\${name}{${sample}}`, keywords)),
      ...[
        ["rm", "przełącznik na proste litery"],
        ["sf", "przełącznik na bezszeryfowe litery"],
        ["tt", "przełącznik na maszynowe litery"],
        ["bf", "przełącznik na pogrubienie"],
        ["it", "przełącznik na kursywę"],
        ["cal", "przełącznik na kaligraficzne litery"],
      ].map(([name, label]) =>
        t(`{\\${name} ‸}`, `{\\${name} AB}`, "przełącznik kroju", { label }),
      ),
    ],
  },
  {
    key: "misc",
    label: "Kropki, kąty, figury i inne",
    icon: r`\star`,
    items: [
      ...s`\dots \ldots,\mathellipsis \cdots \vdots,\varvdots \ddots \dotsb \dotsc \dotsi \dotsm \dotso \dotsx
        \ldotp \cdotp \colon \angle \measuredangle \sphericalangle \triangle \triangledown \square,\Box
        \blacksquare \lozenge,\Diamond \blacklozenge \blacktriangle \blacktriangledown \bigstar \star
        \diagup \diagdown \surd \checkmark \degree \prime ! \# \& \$ \% \_ \S,\sect \P \dag \ddag,\Dagger
        \copyright \circledR \circledS \yen \pounds,\mathsterling \maltese \clubsuit,\clubs
        \diamondsuit,\diamonds \heartsuit,\hearts \spadesuit,\spades \flat \natural \sharp ‼`,
      t(r`\text{\textcopyright}`, r`\text{\textcopyright}`, "copyright"),
      t(r`\text{\textregistered}`, r`\text{\textregistered}`, "znak zastrzeżony"),
      t(r`\text{\lq}`, r`\text{\lq}`, "cudzysłów"),
      t(r`\text{\rq}`, r`\text{\rq}`, "apostrof"),
      t(r`\text{\aa}`, r`\text{\aa}`, "a z kółkiem"),
      t(r`\text{\AA}`, r`\text{\AA}`, "angstrem"),
      t(r`\angl{}`, r`a_{\angl{n}}`, "renta kąt aktuarialny"),
      t(r`\angln`, r`a_{\angln}`, "renta kąt aktuarialny"),
      t(r`\phase{}`, r`\phase{-78^\circ}`, "faza kąt"),
      ...s`\TeX \LaTeX \KaTeX`,
    ],
  },
  {
    key: "negated",
    label: "Przekreślone znaki",
    icon: r`\neq`,
    items: [
      ...s`\neq,\ne \nless \ngtr \nleq \ngeq \nleqq \ngeqq \nleqslant \ngeqslant \lneq \gneq \lneqq
        \gneqq \lvertneqq \gvertneqq \lnsim \gnsim \lnapprox \gnapprox \nprec \nsucc \npreceq
        \nsucceq \precneqq \succneqq \precnsim \succnsim \precnapprox \succnapprox \nsim \ncong \nmid
        \nshortmid \nparallel \nshortparallel \nvdash \nvDash \nVdash \nVDash \ntriangleleft
        \ntriangleright \ntrianglelefteq \ntrianglerighteq \notin \notni \nsubseteq \nsupseteq
        \nsubseteqq \nsupseteqq \subsetneq \supsetneq \subsetneqq \supsetneqq \varsubsetneq
        \varsupsetneq \varsubsetneqq \varsupsetneqq \nexists`,
      t(r`\not`, r`\not\equiv`, "przekreślenie zaprzeczenie"),
    ],
  },
  {
    key: "letters",
    label: "Liczba e i litery specjalne",
    icon: r`\aleph`,
    items: s`\aleph,\alef,\alefsym \beth \gimel \daleth \hbar \hslash \ell \wp,\weierp \Re,\real
      \Im,\image \partial \nabla \infty,\infin \imath \jmath \eth \mho \Finv \Game \Bbbk \complement
      \prime \backprime ℬ ℰ ℱ ℋ ℐ ℒ ℳ ℛ ℭ ℌ ℨ`.concat(
      t(r`\mathrm{e}`, r`\mathrm{e}`, "liczba e eulera stała", { label: "liczba e" }),
    ),
  },
  {
    key: "spacing",
    label: "Odstępy między znakami",
    icon: r`\square\,\square`,
    items: [
      ...[
        [r`\,`, "odstęp cienki", [r`\thinspace`]],
        [r`\:`, "odstęp średni", [r`\medspace`, r`\>`]],
        [r`\;`, "odstęp gruby", [r`\thickspace`]],
        [r`\!`, "odstęp ujemny", [r`\negthinspace`]],
        [r`\negmedspace`, "odstęp ujemny średni"],
        [r`\negthickspace`, "odstęp ujemny gruby"],
        [r`\ `, "spacja", [r`\space`], "zwykła spacja"],
        [r`~`, "twarda spacja", [r`\nobreakspace`]],
        [r`\enspace`, "odstęp pół em", [r`\enskip`]],
        [r`\quad`, "odstęp em"],
        [r`\qquad`, "odstęp dwa em"],
      ].map(([insert, keywords, aliases = [], label = ""]) =>
        t(insert, `\\square${insert}\\square`, keywords, { aliases, label }),
      ),
      t(r`\hspace{}`, r`\square\hspace{1em}\square`, "odstęp poziomy"),
      t(r`\hspace*{}`, r`\square\hspace*{1em}\square`, "odstęp poziomy"),
      t(r`\kern{}`, r`\square\kern{1em}\square`, "odstęp przesunięcie"),
      t(r`\mkern{}`, r`\square\mkern{18mu}\square`, "odstęp przesunięcie"),
      t(r`\hskip{}`, r`\square\hskip{1em}\square`, "odstęp poziomy"),
      t(r`\mskip{}`, r`\square\mskip{18mu}\square`, "odstęp poziomy"),
      t(r`\phantom{}`, r`a\phantom{bb}c`, "niewidoczne miejsce"),
      t(r`\hphantom{}`, r`a\hphantom{bb}c`, "niewidoczne miejsce poziome"),
      t(r`\vphantom{}`, r`a\vphantom{\frac{1}{2}}`, "niewidoczne miejsce pionowe"),
      t(r`\smash{}`, r`\sqrt{\smash{y}}`, "bez wysokości"),
      t(r`\mathstrut`, r`\sqrt{\mathstrut a}`, "wysokość nawiasu"),
      t(r`\mathllap{}`, r`\mathllap{=}a`, "nakładanie z lewej"),
      t(r`\mathrlap{}`, r`a\mathrlap{=}`, "nakładanie z prawej"),
      t(r`\mathclap{}`, r`\sum_{\mathclap{1\le i\le n}}`, "nakładanie na środku"),
      t(r`\llap{}`, r`\llap{x}a`, "nakładanie z lewej"),
      t(r`\rlap{}`, r`a\rlap{x}`, "nakładanie z prawej"),
      t(r`\clap{}`, r`a\clap{x}b`, "nakładanie na środku"),
      t(r`\raisebox{}{}`, r`a\raisebox{0.5em}{b}`, "podniesienie"),
      t(r`\rule{}{}`, r`a\rule{1em}{0.4pt}b`, "linia prostokąt"),
      t(r`\vcenter{}`, r`a\vcenter{\hbox{b}}`, "wyśrodkowanie w pionie"),
      t(r`\hbox{}`, r`\hbox{tekst}`, "pudełko tekst"),
      t(r`\nobreak`, r`a\nobreak b`, "bez łamania"),
      t(r`\allowbreak`, r`a\allowbreak b`, "łamanie wiersza"),
    ],
  },
  {
    key: "styles",
    label: "Kolory, ramki i skreślenia",
    icon: r`\textcolor{#d00}{A}`,
    items: [
      ...[
        ["displaystyle", "rozmiar jak we wzorze w osobnym wierszu"],
        ["textstyle", "rozmiar jak we wzorze w zdaniu"],
        ["scriptstyle", "rozmiar indeksu"],
        ["scriptscriptstyle", "rozmiar indeksu w indeksie"],
      ].map(([name, label]) =>
        t(`{\\${name} ‸}`, `{\\${name} \\frac{a}{b}}`, "rozmiar styl", { label }),
      ),
      t(r`\textcolor{red}{}`, r`\textcolor{red}{x}`, "kolor"),
      t(r`{\color{blue} ‸}`, r`{\color{blue} x}`, "kolor", { label: "kolor dalszej części wzoru" }),
      t(r`\colorbox{yellow}{\(‸\)}`, r`\colorbox{yellow}{\(x\)}`, "tło kolor zakreślenie"),
      t(r`\fcolorbox{red}{yellow}{\(‸\)}`, r`\fcolorbox{red}{yellow}{\(x\)}`, "ramka kolor"),
      t(r`\fbox{\(‸\)}`, r`\fbox{\(x\)}`, "ramka"),
      t(r`\boxed{}`, r`\boxed{x}`, "ramka wynik"),
      t(r`\cancel{}`, r`\cancel{x}`, "skreślenie skracanie"),
      t(r`\bcancel{}`, r`\bcancel{x}`, "skreślenie"),
      t(r`\xcancel{}`, r`\xcancel{x}`, "skreślenie krzyżyk"),
      t(r`\sout{}`, r`\sout{x}`, "przekreślenie"),
      t(r`\mathchoice{}{}{}{}`, r`\mathchoice{D}{T}{S}{SS}`, "zależnie od stylu"),
      ...["mathord", "mathbin", "mathrel", "mathopen", "mathclose", "mathpunct", "mathinner"].map(
        (name) => t(`\\${name}{}`, `a\\${name}{+}b`, "klasa odstępów"),
      ),
      ...["red", "blue", "green", "orange", "pink", "purple", "gray"].map((name) =>
        t(`\\${name}{}`, `\\${name}{x}`, "kolor"),
      ),
      ...["blue", "teal", "green", "gold", "red", "maroon", "purple"].flatMap((name) =>
        ["A", "B", "C", "D", "E"].map((shade) =>
          t(`\\${name}${shade}{}`, `\\${name}${shade}{\\blacksquare}`, "kolor odcień"),
        ),
      ),
      ...["mintA", "mintB", "mintC", ..."ABCDEFGHI".split("").map((shade) => `gray${shade}`)].map(
        (name) => t(`\\${name}{}`, `\\${name}{\\blacksquare}`, "kolor odcień"),
      ),
      t(r`\kaBlue{}`, r`\kaBlue{\blacksquare}`, "kolor"),
      t(r`\kaGreen{}`, r`\kaGreen{\blacksquare}`, "kolor"),
    ],
  },
];

// One entry per insert. "Podstawowe" (and a few other tabs) repeat entries
// that live elsewhere: a repeat is the very object of its home category
// (the first one after "Podstawowe" that lists it), with the repeat's own
// keywords and aliases added, so the search finds it by all of them (and its
// label, if the home category gave none).
const ENTRIES = new Map();
for (const category of [...LISTS.slice(1), LISTS[0]]) {
  for (const item of category.items) {
    const keywords = [item.keywords, KEYWORDS[item.insert]].filter(Boolean).join(" ");
    const label = item.label || LABELS[item.insert] || "";
    const entry = ENTRIES.get(item.insert);
    if (entry) {
      entry.keywords = [...new Set(`${entry.keywords} ${keywords}`.split(/\s+/))].join(" ").trim();
      entry.aliases = [...new Set([...entry.aliases, ...item.aliases])];
      entry.label ||= label;
    } else {
      const unique = [...new Set(keywords.split(/\s+/))].join(" ");
      ENTRIES.set(item.insert, { ...item, category: category.key, keywords: unique, label });
    }
  }
}

export const CATEGORIES = LISTS.map((category) => ({
  ...category,
  items: category.items.map((item) => ENTRIES.get(item.insert)),
}));

// Each insert once, in catalog order: the search's and the recent list's pool.
export const ITEMS = [...new Set(CATEGORIES.flatMap((category) => category.items))];
