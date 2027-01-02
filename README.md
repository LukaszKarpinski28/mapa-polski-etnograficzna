# Polska — województwa i regiony etnograficzne

Interaktywny atlas Polski łączący współczesny podział administracyjny (**16 województw, 380 powiatów**) z podziałem etnograficznym (**44 regiony podstawowe / 60 rozszerzonych**), warstwami geograficznymi, nakładkami historycznymi (**zabory 1914**, **II RP i podział okupacyjny 1939–1941**), narzędziami analitycznymi oraz wektorowym eksportem do druku.

**Autor:** inż. Łukasz Karpiński

---

## Najważniejsze funkcje

### Warstwy mapy i 14 gotowych presetów
- **Podział administracyjny i etnograficzny:** 44 lub 60 regionów etnograficznych, 6 makroregionów, 16 województw (granice lub kolory), siatka 380 powiatów.
- **218 miast z progresywnym odsłanianiem przy przybliżeniu** + możliwość przypinania dowolnych miejscowości.
- **Kontekst geograficzny:** sąsiednie państwa i Bałtyk, 26 głównych rzek z łukowymi nazwami (`textPath`), 9 pasm górskich, siatka geograficzna co 1°, strzałka północy i dynamiczna podziałka liniowa.
- **Dziedzictwo i historia:**
  - **27 skansenów i muzeów ludowych**,
  - **Nakładka: Zabory (1914)** z Trójkątem Trzech Cesarzy,
  - **Nakładka: II RP (VIII 1939) i podział okupacyjny (IX 1939 – VI 1941)** — zewnętrzna granica przedwojennej Polski, Ziemie wcielone do III Rzeszy, Generalne Gubernatorstwo, Okupacja ZSRR, linia demarkacyjna paktu Ribbentrop–Mołotow (28 IX 1939) oraz dawne miasta II RP (Wilno, Lwów, Grodno, Brześć n. Bugiem, Tarnopol, Stanisławów, W. M. Gdańsk).

### Narzędzia interaktywne i edukacyjne
- **Karta regionu:** opis etnograficzny, strój/folklor, kuchnia, skanseny oraz wyliczane automatycznie z geometrii **główne miasta** i **klikalne sąsiednie regiony**.
- **Porównywarka 2 regionów (`C`):** zestawienie powierzchni, powiatów, województw, głównych miast, kultury i skansenów z podwójnym podświetleniem na mapie.
- **Pomiar odległości (`M`):** linijka geodezyjna (wzór Haversine'a) z dystansem odcinkowym i łącznym w kilometrach.
- **Własne pinezki i notatki (`P`):** dodawanie, edycja kolorów i przeciąganie własnych znaczników — zapisywane w przeglądarce i eksportowane wektorowo do SVG/PNG/PDF.
- **Edytor powiatów i edytor etykiet:** możliwość ręcznego przenoszenia powiatów między regionami, przeciągania/obracania/skalowania etykiet z historią cofania (`Ctrl+Z`).
- **Quiz etnograficzny (`Q`):** 3 tryby (*Wskaż region*, *Powiat*, *Kultura*), tryb *Swobodny* i *Wyzwanie 10 pytań* z podsumowaniem i listą regionów do powtórki.
- **Uniwersalna wyszukiwarka (`/`):** województwa, regiony, powiaty, miasta, skanseny, rzeki i pasma górskie z inteligentnym rankingiem trafności.
- **Udostępnianie widoku linkiem** (`#v=1&...`), **tryb ciemny interfejsu** i pełna responsywność mobilna.

### Druk i eksport (A4 / A3)
- **3 szaty graficzne:** *Ekran*, *Druk kolor (pastelowy)* oraz *Druk B&W* (80 unikalnych wektorowych wzorów kreskowania SVG).
- **3 układy arkuszy A4/A3 (poziomo/pionowo):** *Klasyczny*, *Nowoczesny*, *Atlasowy* z opcjonalną auto-skalowaną legendą.
- **Eksport:** wektorowy **PDF / Druk**, czysty **SVG**, **PNG** (Standard 2× lub Druk HD 3×), **kopiowanie obrazu do schowka**, eksport statystyk regionów do **CSV** (UTF-8 BOM dla Excela) oraz zapis/odczyt własnych presetów **JSON**.

---

## Skróty klawiszowe

| Klawisz | Działanie |
|---|---|
| `/` | Fokus na wyszukiwarkę globalną |
| `+` / `−` | Przybliżenie / oddalenie mapy |
| `0` | Widok całej Polski |
| `M` | Włącz / wyłącz pomiar odległości |
| `P` | Włącz / wyłącz własne pinezki |
| `C` | Otwórz / zamknij porównywarkę regionów |
| `Q` | Uruchom / zakończ quiz |
| `1`–`4`, `H`, `Enter` | Odpowiedź, podpowiedź i kolejne pytanie w quizie |
| `Ctrl+Z` | Cofnij zmianę etykiety lub powiatu |
| `Ctrl+P` | Drukuj / zapisz wektorowy PDF |
| `?` | Otwórz okno skrótów i wskazówek |
| `Esc` | Zamknij aktywne okno lub narzędzie |

---

## Struktura plików

- `index.html` — struktura aplikacji, metadane SEO/Open Graph/JSON-LD
- `styles.css` — style ekranowe, tryb ciemny, responsywność mobilna i arkusze druku `@media print`
- `data.js` — baza regionów, 380 powiatów, 218 miast, 27 skansenów, 26 rzek, pasm górskich, zaborów (1914), II RP / II WŚ (1939–1941) oraz 14 presetów
- `app.js` — silnik mapy Leaflet, kolizje etykiet, eksport SVG/PNG/PDF/CSV, narzędzia i quiz
- `manifest.webmanifest`, `robots.txt`, `og-preview.png` — zasoby gotowe pod publikację w sieci

---

## Jak opublikować stronę w internecie (za darmo)

Projekt nie wymaga kompilacji ani serwera backendowego — wystarczy wrzucić pliki na dowolny darmowy hosting statyczny:

### Opcja 1: GitHub Pages (zalecana)
1. Utwórz nowe publiczne repozytorium na [GitHub](https://github.com/new) (np. `polska-mapa-etnograficzna`).
2. Wrzuć wszystkie pliki z tego folderu do gałęzi `main`.
3. Wejdź w **Settings → Pages → Build and deployment → Source: Deploy from a branch**, wybierz `main` i folder `/ (root)`, kliknij **Save**.
4. Po ok. 1 minucie strona będzie dostępna pod adresem `https://<twoj-login>.github.io/polska-mapa-etnograficzna/`.

### Opcja 2: Netlify (metoda „przeciągnij i upuść”)
1. Zaloguj się na [app.netlify.com](https://app.netlify.com/).
2. Przeciągnij cały folder projektu w pole **Drop your site output folder here**.
3. Strona otrzyma od razu adres HTTPS i będzie gotowa do udostępniania.

### Opcja 3: Cloudflare Pages
1. Zaloguj się w panelu Cloudflare → **Workers & Pages → Create → Pages → Upload assets**.
2. Prześlij zawartość folderu projektu i zatwierdź wdrożenie.

> **Wskazówka po publikacji:** gdy strona otrzyma już docelowy adres URL (np. `https://twojadomena.pl/`), warto w `index.html` zamienić względną ścieżkę `content="./og-preview.png"` w tagach `og:image` i `twitter:image` na pełny adres `https://twojadomena.pl/og-preview.png` (niektóre komunikatory wymagają pełnego URL do podglądu miniatury).

### Uruchomienie lokalne
Możesz otworzyć `index.html` bezpośrednio w przeglądarce lub uruchomić prosty lokalny serwer:
```bash
python -m http.server 8000
```
i otworzyć w przeglądarce `http://localhost:8000/`.

---

## Źródła danych i metodologia
- **Granice administracyjne:** Państwowy Rejestr Granic (GUGiK, GeoJSON EPSG:4326).
- **Kontekst międzynarodowy:** Eurostat GISCO / Natural Earth.
- **Regiony etnograficzne:** przybliżenie do współczesnych granic powiatów na podstawie klasycznej literatury (Polski Atlas Etnograficzny / J. Bohdanowicz, J. S. Bystroń, J. Kamocki, opracowania regionalne).
- **Nakładki historyczne (1914 oraz 1939–1941):** przebieg orientacyjny do celów edukacyjnych i poglądowych.
