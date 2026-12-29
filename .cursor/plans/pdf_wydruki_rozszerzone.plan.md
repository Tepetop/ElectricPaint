---
name: PDF wydruki rozszerzone
overview: "W module rzutów instalacji zastąpić jeden przycisk „Eksport PDF” trzema zapisami PDF: wydruk podstawowy (sam rysunek), wydruk rozszerzony (obecna para rzut+opis) oraz szczegółowe rzuty (jedna strona na widoczny przewód, z tłem budynku, tym przewodem i jego symbolami)."
todos:
  - id: cable-plan-filter
    content: "Dodać czystą funkcję składu strony przewodu (widoczność jak eksport, symbole przypisane / bez przypisania) i testy jednostkowe"
    status: completed
  - id: detailed-pdf-bytes
    content: "Zbudować wielostronicowy PDF szczegółowych rzutów przez istniejący buildExportStage / raster PNG, bez rysowania nazwy przewodu"
    status: completed
  - id: save-and-actions
    content: "Dodać zapis pojedynczego PDF (przeglądarka + Tauri) i trzy akcje eksportu; wydruk rozszerzony zostawia obecną parę plików"
    status: completed
  - id: toolbar-buttons
    content: "Zastąpić „Eksport PDF” trzema przyciskami z etykietami użytkownika; podpiąć w App.tsx"
    status: completed
  - id: tests-e2e-browser
    content: "Zaktualizować testy jednostkowe i e2e, sprawdzić trzy zapisy w przeglądarce"
    status: completed
isProject: false
---

# Rozszerzony zapis PDF w module rzutów instalacji

## Obecne zachowanie

W module **Rzuty instalacji** pasek ma jeden przycisk **Eksport PDF** ([`src/ui/Toolbar.tsx`](src/ui/Toolbar.tsx)). Nie ma przycisku „Zapisz do PDF”. **Zapisz** / **Zapisz jako** zapisują projekt `.epaint` ([`saveProject`](src/services/documentActions.ts)), nie PDF.

Kliknięcie **Eksport PDF** woła [`exportCurrentPdf`](src/services/documentActions.ts):

1. Nazwa bazowa: nazwa zapisanego pliku bez `.epaint`, albo `project.name`, albo `"projekt"`.
2. [`exportPdfPairBytes`](src/editor/exportDoc.ts) buduje równolegle:
   - [`exportPlanPdfBytes`](src/editor/exportDoc.ts) — jedna strona o wymiarach płótna, raster PNG z [`buildExportStage`](src/editor/exportDoc.ts) (`pixelRatio` 2). Rysunek: białe tło, obraz rzutu budynku, potem widoczne elementy.
   - [`exportDescriptionPdfBytes`](src/editor/exportDoc.ts) — A4 pionowo: **Lista symboli**, **Zestawienie symboli**, **Lista przewodów**.
3. [`savePdfPairWithDialog`](src/services/desktop.ts):
   - przeglądarka: dwa pobrania `<nazwa>-rzut.pdf` i `<nazwa>-opis.pdf`;
   - Tauri: jedno okno zapisu z domyślną nazwą `<nazwa>-rzut.pdf`; [`resolvePdfPairPaths`](src/services/desktop.ts) i tak zapisuje parę `-rzut.pdf` + `-opis.pdf` obok siebie. Anulowanie nie tworzy plików.

Widoczność przy eksporcie ([`visibleElements`](src/editor/exportDoc.ts)): element na ukrytej warstwie odpada; przewód z `visible === false` („Schowaj na schemacie”) też. Nazwa przewodu **nie** jest rysowana na schemacie edytora ani na rysunku eksportu (README). Siatka, zaznaczenie i odcinek skali nie wchodzą do eksportu.

Kolejność rysowania eksportu (`visibleElements`): najpierw widoczne przewody, potem pozostałe widoczne elementy. Dzięki temu symbole są nad trasami, tak jak w edytorze i w README.

Przypisanie elementów do przewodu to `CableRoute.symbolIds` ([`src/domain/types.ts`](src/domain/types.ts)). Symbole podłącza się Ctrl+klik przy rysowaniu albo **Dodaj zaznaczone** we właściwościach. Jeden symbol może należeć do wielu przewodów ([`collectCableList`](src/domain/cableList.ts) i test w [`cableList.test.ts`](src/domain/cableList.test.ts)). Tekst nie da się podłączyć do trasy. Grupy sterowania to osobny mechanizm (łącznik–oprawa); nie są „elementami przewodu”.

Projekt przykładowy ([`loadDemoProject`](src/services/documentActions.ts)) ma trzy symbole, jeden przewód „Oświetlenie salon” **bez** `symbolIds` i grupę S1. To gotowy przypadek „przewody bez przypisanych elementów”.

Testy obecnego PDF:

- jednostkowe: [`src/services/documentActions.test.ts`](src/services/documentActions.test.ts) — nazwy plików, okno Tauri, anulowanie;
- e2e: [`e2e/editor.spec.ts`](e2e/editor.spec.ts) klika **Eksport PDF**, oczekuje `-rzut.pdf` (1 strona, bez tabel opisu) i `-opis.pdf`.

Eksport dotyczy aktywnej zakładki. Moduł rozdzielnicy ma własny SVG/PNG i zostaje bez zmian.

## Zachowanie docelowe

Przycisk **Eksport PDF** znika. W tym samym miejscu paska są trzy przyciski (kolejność jak w zleceniu):

1. **Zapisz do PDF wydruk podstawowy**
2. **Zapisz do PDF wydruk rozszerzony**
3. **Zapisz do PDF szczegółowe rzuty**

Pasek ma już `overflow-x: auto` ([`src/app/styles.css`](src/app/styles.css)), ale wiersz paska w `.shell` ma stałe 52 px. Trzy długie etykiety muszą zostać w jednej linii (`white-space: nowrap` na tych przyciskach albo na `.toolbar button`), żeby pasek przewijał się w poziomie i nie był przycinany. Bez nowego menu, bez skrótu klawiszowego.

### 1. Wydruk podstawowy

Sam rysunek instalacji na rzucie, nic więcej.

- Zawartość strony = dzisiejszy `-rzut.pdf` ([`exportPlanPdfBytes`](src/editor/exportDoc.ts)): widoczne warstwy, widoczne przewody, symbole, tekst, tło budynku.
- Jeden plik, bez `-opis.pdf`.
- Nazwa: `<nazwa>-rzut.pdf`.

### 2. Wydruk rozszerzony

Obecna funkcja **Eksport PDF**, bez zmiany zawartości i zapisu.

- Dwa pliki: `<nazwa>-rzut.pdf` + `<nazwa>-opis.pdf`.
- Tauri: jedno okno, para plików jak dziś.
- [`exportCurrentPdf`](src/services/documentActions.ts) / [`exportPdfPairBytes`](src/editor/exportDoc.ts) zostają; zmienia się tylko etykieta przycisku i podpięcie.

### 3. Szczegółowe rzuty

Jeden wielostronicowy PDF z rysunkami. Każda strona to rzut budynku dla jednego widocznego przewodu.

Kolejność stron = kolejność widocznych przewodów w `project.elements`, ta sama co [`collectCableList`](src/domain/cableList.ts).

10 widocznych przewodów → 10 stron. Brak osobnej strony zbiorczej: zlecenie wprost liczy strony jako liczbę przewodów.

## Rozstrzygnięte niejasności

**A. „Wydruk rozszerzony = obecna funkcja zapisz”.**  
W UI PDF to **Eksport PDF**, nie **Zapisz**. Rozszerzony = dzisiejszy eksport pary rzut+opis. Podstawowy i szczegółowy też są zapisem PDF, zgodnie ze zleceniem „zapis do PDF”.

**B. Wydruk podstawowy.**  
Tylko dzisiejszy rysunek `-rzut.pdf`.

**C. Skład strony szczegółowego rzutu.**

Na stronie przewodu P zostają:

- tło budynku i białe płótno (jak dziś);
- przewód P (trasa, kolor, grubość, styl);
- symbole z widocznych warstw, których id jest w `P.symbolIds`;
- symbole z widocznych warstw, które nie należą do `symbolIds` **żadnego widocznego przewodu** (warstwa przewodu widoczna i `visible !== false`; elementy bez przypisania);
- wszystkie widoczne elementy tekstowe (nie da się ich przypisać do trasy; zostają jako opis na rzucie).

Na stronie przewodu P znikają:

- pozostałe widoczne przewody;
- symbole przypisane wyłącznie do innych widocznych przewodów.

Uzasadnienie: „osobny rzut budynku dla danego przewodu z elementami przypisanymi do niego” wymaga schowania innych tras i cudzych odbiorników. Tło budynku zostaje, bo to nadal rzut.

**Elementy bez przypisania.**  
Zlecenie: gdy do przewodów nie są przypisane elementy, „generujemy dalej to samo, ale wszystkie elementy bez przypisania pozostają na schemacie, a na kolejnych stronach będą osobne przewody”.

Przyjęte znaczenie:

- nadal jedna strona na przewód (to samo wyjście);
- nieprzypisane symbole zostają na **każdej** stronie przewodu, więc schemat nie jest pusty;
- „kolejne strony” = kolejne strony tego samego PDF, każda z osobnym przewodem.

Gdy **żaden** przewód nie ma przypisań (projekt przykładowy): każda strona pokazuje wszystkie widoczne symbole i tekst oraz **tylko** przewód tej strony.

Gdy część symboli jest przypisana: na stronie P widać symbole P oraz symbole bez przypisania; symbole innych obwodów są schowane.

**Symbol na dwóch przewodach.**  
Widać go na stronie każdego z tych przewodów.

**Przewód z zerem przypisań.**  
Dostaje własną stronę: tło, ten przewód, nieprzypisane symbole, teksty.

**Ukryte warstwy i schowane przewody.**  
Jak obecny eksport: tylko widoczne warstwy i przewody z `visible !== false`. Schowany przewód nie dostaje strony. Symbol na ukrytej warstwie nie jest rysowany, nawet jeśli jest w `symbolIds`.

**Przypisanie tylko do niewidocznego przewodu.**  
Niewidoczny przewód to przewód z `visible === false` albo na ukrytej warstwie. Symbol przypisany wyłącznie do takich przewodów liczy się jako bez przypisania na potrzeby szczegółowych rzutów i zostaje na stronach widocznych przewodów. Inaczej zniknąłby z wydruku, choć na zwykłym rzucie jest widoczny.

**Zero widocznych przewodów.**  
Jedna strona jak wydruk podstawowy (pełny widoczny schemat). Pusty PDF nie powstaje.

**Opis PDF przy szczegółowych rzutach.**  
Nie. Szczegółowe rzuty to rysunki. Listy zostają przy wydruku rozszerzonym.

**Nazwa przewodu na stronie.**  
Nie rysować. Nazwa zostaje we właściwościach, legendzie i liście przewodów wydruku rozszerzonego, tak jak dziś na rysunku eksportu. Stronę szczegółową wyróżnia trasa tego przewodu.

**Nazwy plików.**

| Akcja | Przeglądarka | Tauri |
| --- | --- | --- |
| Podstawowy | pobranie `<nazwa>-rzut.pdf` | jedno okno, domyślnie `<nazwa>-rzut.pdf`; zapis pod wybraną ścieżką z rozszerzeniem `.pdf` |
| Rozszerzony | bez zmian: `-rzut.pdf` i `-opis.pdf` | bez zmian: jedno okno, para plików |
| Szczegółowy | pobranie `<nazwa>-szczegolowe-rzuty.pdf` | jedno okno, domyślnie `<nazwa>-szczegolowe-rzuty.pdf`; jeden plik wielostronicowy |

Nazwa bazowa jak w [`exportCurrentPdf`](src/services/documentActions.ts). Anulowanie okna Tauri nie zapisuje pliku.

**Przyciski zamiast menu.**  
Zlecenie wymienia trzy przyciski. Obecny jeden przycisk zostaje zastąpiony tymi trzema.

## Otwarte pytania

Jedno, z przyjętym domyślnym zachowaniem powyżej: czy nieprzypisane symbole mają być na każdej stronie przewodu, czy tylko na hipotetycznej stronie zbiorczej. Plan wybiera „na każdej stronie”, bo zlecenie liczy strony jako liczbę przewodów i każe zostawić nieprzypisane elementy na schemacie.

Nazwy przewodów nie są rysowane na stronach szczegółowych.

## Zmiany w kodzie

Minimalny zakres. Raster strony zostaje w [`buildExportStage`](src/editor/exportDoc.ts). Nie ruszać modelu projektu, edytora ani list opisu.

1. **Czysty filtr składu strony** w [`src/domain/cableList.ts`](src/domain/cableList.ts):
   - `visiblePlanCables(project)` — te same warunki co `collectCableList` / eksport: warstwa widoczna i `visible !== false`; kolejność jak w `project.elements`.
   - `elementsForCablePlanPage(project, cableId)` — elementy strony tego przewodu według reguł powyżej, w kolejności rysowania eksportu: najpierw ten przewód, potem symbole i teksty.
   - Testy w `cableList.test.ts`: dwa przewody z różnymi symbolami; symbol wspólny; symbol bez przypisania; tekst; przewód bez symboli; schowany przewód; przewód na ukrytej warstwie; symbol przypisany tylko do niewidocznego przewodu; ukryta warstwa symbolu; zero przewodów; kolejność: przewód przed symbolami.

2. **[`src/editor/exportDoc.ts`](src/editor/exportDoc.ts)**
   - `buildExportStage` przyjmuje opcjonalną listę elementów. Bez listy: dzisiejsze `visibleElements`. Z listą: rysuje dokładnie tę listę, bez ponownego `visibleElements`. Bez tytułu strony i bez rysowania nazwy przewodu.
   - Nowa `exportDetailedCablePlansPdfBytes(project, backgroundDataUrl)`: dla każdego widocznego przewodu raster strony (`pixelRatio` 2), zniszczenie stage po PNG, jeden `jsPDF` o wymiarach płótna (jak `exportPlanPdfBytes`), kolejne strony `addPage([w, h], orientation)`. Przy zerze przewodów — jedna strona jak `exportPlanPdfBytes` (można ponownie użyć `exportPlanPdfBytes`).
   - `exportPlanPdfBytes` i `exportPdfPairBytes` bez zmiany wyniku.

3. **[`src/services/desktop.ts`](src/services/desktop.ts)**
   - `savePdfFileWithDialog(suggestedName, bytes)` — Tauri: `save` + `writeFile`; przeglądarka: `downloadBytes(..., "application/pdf")`.
   - Nie używać [`saveBytesWithDialog`](src/services/desktop.ts) do PDF: w przeglądarce ustawia `application/octet-stream`.
   - `savePdfPairWithDialog` bez zmian.

4. **[`src/services/documentActions.ts`](src/services/documentActions.ts)**
   - Wspólne wyliczenie `baseName` (dziś w `exportCurrentPdf`).
   - `exportBasicPdf` → `exportPlanPdfBytes` + `savePdfFileWithDialog`.
   - `exportCurrentPdf` zostaje wydrukiem rozszerzonym (można zostawić nazwę funkcji).
   - `exportDetailedCablePlansPdf` → `exportDetailedCablePlansPdfBytes` + `savePdfFileWithDialog`.

5. **UI**
   - [`src/ui/Toolbar.tsx`](src/ui/Toolbar.tsx): trzy callbacki zamiast `onExportPdf`.
   - [`src/app/App.tsx`](src/app/App.tsx): podpięcie trzech akcji.
   - [`src/app/styles.css`](src/app/styles.css): `white-space: nowrap` na przyciskach paska rzutów, żeby długie etykiety nie zawijały się w wierszu 52 px.

6. **Testy i README przy implementacji** (README teraz nie ruszać):
   - [`documentActions.test.ts`](src/services/documentActions.test.ts): podstawowy pobiera jeden `-rzut.pdf`; szczegółowy pobiera `-szczegolowe-rzuty.pdf`; rozszerzony nadal dwa pliki; Tauri podstawowy/szczegółowy — jedno okno i jeden `writeFile`; anulowanie bez zapisu. Przypadki Tauri PDF (istniejące i nowe zapisu jednego pliku) ustawiają `window.__TAURI_INTERNALS__`, bo `savePdfPairWithDialog` woła prawdziwe `isTauri()` w [`desktop.ts`](src/services/desktop.ts).
   - mock `exportDoc` rozszerzyć o nowe funkcje bajtów.
   - e2e: przycisk **Eksport PDF** znika; stary test PDF klika **Zapisz do PDF wydruk rozszerzony**.
   - README: trzy wydruki zamiast jednego akapitu o parze plików.

Nie eksportować `visibleElements` na zewnątrz, jeśli filtr stron żyje w domenie i `buildExportStage` dostaje już gotową listę.

## Przepływ szczegółowego PDF

```mermaid
flowchart TD
  click[Zapisz do PDF szczegolowe rzuty] --> cables[Widoczne przewody jak collectCableList]
  cables -->|brak| onePage[Jedna strona jak wydruk podstawowy]
  cables -->|N przewodow| loop[Dla kazdego przewodu]
  loop --> filter[Tlo plus ten przewod plus jego symbole plus nieprzypisane plus tekst]
  filter --> raster[buildExportStage i PNG]
  raster --> pages[Jedna strona PDF na przewod]
  onePage --> save[Zapis jednego pliku]
  pages --> save
```

## Weryfikacja

Najpierw testy jednostkowe filtra stron — bez Konvy.

Potem:

- `npm test`;
- e2e wydruku rozszerzonego: nadal dwa pliki, `-rzut.pdf` ma 1 stronę, `-opis.pdf` ma listy i polskie znaki;
- e2e wydruku podstawowego: jedno pobranie `*-rzut.pdf`, 1 strona, brak tabel opisu, brak drugiego pliku;
- e2e szczegółowych rzutów na projekcie z dwoma przewodami: przypisać różne symbole, pobrać jeden `*-szczegolowe-rzuty.pdf`, `numPages === 2`;
- e2e na **Przykład** (1 przewód bez przypisań): 1 strona szczegółowego PDF;
- e2e: projekt z dwoma widocznymi przewodami; po schowaniu jednego w legendzie szczegółowy PDF ma 1 stronę. Schowanie ostatniego widocznego przewodu nadal daje 1 stronę (jak wydruk podstawowy), nie 0 stron;
- w przeglądarce: trzy przyciski na pasku rzutów, każdy zapis, pasek rozdzielnicy bez tych przycisków.

Raster PDF nie daje się łatwo asercją tekstu pdf.js (strona to obraz). Skład strony sprawdzać testem jednostkowym filtra; e2e sprawdza liczbę stron, nazwy plików i brak tabel opisu na rysunkach.

## Kryteria sukcesu

- W module rzutów są trzy przyciski o podanych etykietach; nie ma już **Eksport PDF**.
- Podstawowy zapisuje jeden PDF z samym rysunkiem widocznych warstw.
- Rozszerzony zapisuje tę samą parę plików co dzisiejszy **Eksport PDF**.
- Szczegółowy zapisuje jeden PDF: tyle stron, ile widocznych przewodów; na stronie widać tło, ten przewód, jego symbole, elementy bez przypisania i widoczny tekst; nie widać innych przewodów ani symboli innych obwodów; nazwa przewodu nie jest rysowana.
- Projekt bez przypisań nadal daje stronę na każdy widoczny przewód, z nieprzypisanymi symbolami na schemacie.
- Ukryta warstwa i schowany przewód nie wchodzą do wydruku, tak jak dziś.
- Anulowanie okna Tauri nic nie zapisuje.
- `npm test` i e2e edytora przechodzą.

## Poza zakresem

- Zmiana zapisu `.epaint`, autosave, zakładek.
- Eksport modułu rozdzielnicy.
- Przywrócenie przycisku PNG w rzutach.
- Rysowanie nazw przewodów w edytorze i na wydrukach podstawowym, rozszerzonym i szczegółowym.
- Osobny plik PDF na każdy przewód.
- Dołączanie list opisu do wydruku podstawowego albo szczegółowego.
- Filtrowanie po grupach sterowania.
- Nowe zależności, ZIP, podgląd wydruku.
- Zmiana reguł widoczności obecnego eksportu.
