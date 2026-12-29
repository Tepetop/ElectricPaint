# ElectricPaint

Lokalna, desktopowa aplikacja do nanoszenia symboli i tras instalacji elektrycznej na rzut budynku. Działa całkowicie offline na Windows i Linux.

## Funkcje

### Moduły

Aplikacja ma dwa główne moduły przełączane w górnym pasku:

- **Rzuty instalacji** — edytor rzutów, warstw, symboli i tras.
- **Projektowanie rozdzielnicy** — układ aparatów na szynach DIN (MCB, RCD, RCBO, rozłączniki, SPD, bloki, zaślepki, aparat własny). Projekt rozdzielnicy zapisuje się osobno jako plik `.json`, z automatycznym zapisem w przeglądarce oraz eksportem SVG/PNG (także przez okna dialogowe Tauri). Stan obu modułów zostaje przy przełączaniu.

Z ekranu startowego można wejść w **Projektowanie rozdzielnicy** jednym przyciskiem.

### Aparaty w rozdzielnicy

W module **Projektowanie rozdzielnicy** na starcie widać samą rozdzielnicę. Nowy projekt ma 4 rzędy po 12 modułów i układ 1-fazowy. Górny pasek jest podzielony jak w rzutach: w pierwszym rzędzie nazwa projektu, **Plik** (**Nowy**, **Otwórz**, **Zapisz**, a w menu **Zapisz jako**), **Historia**, **Widok** (− / +, **Dopasuj**, **Legenda**) oraz menu **Eksport** (motyw **Jasny (druk)** albo **Ciemny**, **SVG**, **PNG**). W drugim rzędzie jest **Obudowa**: **Moduły** 4–36, **Rzędy** 1–8 i **Układ** 1-fazowy albo 3-fazowy. Zmniejszenie obudowy, które wypchnęłoby aparaty poza nowy obrys, wymaga potwierdzenia.

Kliknij pusty moduł szyny lewym przyciskiem — po prawej pojawi się wybór aparatu z filtrami **Kategoria urządzenia**, **Producent** oraz **Nazwa, seria, model** (np. `1p`, `3p`, `B16`). Lista pokazuje 10 pozycji; **Załaduj więcej** dokłada kolejne. Wybrany element trafia od razu na kliknięte miejsce. Aparat na szynie można przeciągnąć. Kółko myszy przybliża widok, przeciągnięcie tła przesuwa go.

Po zaznaczeniu aparatu producent i model zmienia się w panelu po prawej. Katalog offline obejmuje wybrane modele Hager i Schneider Electric dla MCB, RCD, RCBO, rozłączników, kontrolek i ograniczników przepięć oraz bloki rozdzielcze Hager, Schneider Electric, PAWBOL i Phoenix Contact. W pickerze są też **Zaślepka** i **Aparat własny**.

- **MCB** obu producentów: 1P charakterystyki B, C i D, prądy 2, 6, 10, 16, 20 i 25 A; 3P charakterystyki B, C i D, prądy 16, 20, 32, 40 i 63 A.
- **RCD Hager**: 2P 25, 40 i 63 A oraz 4P 25 i 40 A, czułość 30 mA i 300 mA, typ A; zostaje też 2P 40 A typ AC.
- **RCD Schneider**: 2P 25, 40 i 63 A oraz 4P 25, 40 i 100 A, czułość 30 mA i 300 mA, typ A.
- **RCBO** obu producentów: 2P, charakterystyki B i C, prądy 6, 10, 16, 20, 25 i 32 A, typ A, 30 mA; 300 mA u Hager dla B i C, u Schneider dla C.
- **FR**: 2P, 3P i 4P; Hager 40, 63, 80, 100 i 125 A, Schneider 40, 63, 100 i 125 A.
- **Bloki Hager**: KJ100A, KJ02E, KJ125C, KJ125B i KJ160A.
- **Bloki Schneider**: Distribloc LVS04040, LVS04041 i LVS04045.
- **PAWBOL**: E.4150, E.4090, E.4094 i E.4095 w kolorach N, SZ i Ż-Z oraz SPLIT E.4096/80, E.4096/125 i E.4096/160.
- **Phoenix Contact**: PTFIX na szynę NS35 oraz TB-EE-DB 80 A, 125 A i 160 A.

Model ustawia parametry i szerokość. Jeśli potrzebujesz innych wartości, wybierz **Odłącz model i edytuj parametry**. Urządzenia bez producenta, również ze starszych projektów, pozostają edytowalne. Rysunki 2D w edytorze i eksporcie SVG/PNG są poglądowe i nie zastępują dokumentacji producenta. Eksport ma motyw **Jasny (druk)** albo **Ciemny**.

### Zakładki

Każda zakładka w module rzutów to osobny rzut i osobny plik `.epaint` — na przykład kolejne piętra. **Nowy**, **Otwórz** i Ctrl+N dodają kolejną zakładkę obok otwartego rzutu. **Przykład**, **Zapisz jako** i **Importuj rzut** są w menu **Plik**. **Zapisz**, **Zapisz jako** i eksport dotyczą aktywnej zakładki.

Aplikacja startuje od ekranu startowego. Żeby otworzyć rzut, trzeba kliknąć **Nowy projekt**, **Otwórz projekt** albo **Przykład**. **Otwórz** przyjmuje plik `.epaint` oraz tło rzutu. Przełączenie zakładki zostawia przy niej zaznaczenie, szkic przewodu, szkic skali, powiększenie, przesunięcie widoku oraz własną historię cofania. Zamknięcie ostatniej zakładki wraca do ekranu startowego. Zamknięcie zakładki z niezapisanymi zmianami wymaga potwierdzenia. Otwarcie pliku, który jest już w innej zakładce, pokazuje ostrzeżenie, bo drugi zapis nadpisze ten sam plik.

Niezapisane zakładki trafiają do autosave co 20 sekund. Po ponownym uruchomieniu baner **Przywróć** odtwarza je wszystkie. Zapis jednej zakładki nie kasuje autosave pozostałych.

### Symbole, opisy i skala

Paleta pokazuje grupy **Łączniki**, **Gniazda**, **Wypusty**, **Oświetlenie** i **Pozostałe**. Symbole grupy widać po jej wybraniu. Ponowne kliknięcie tej samej grupy odznacza ją i chowa symbole. Pole **Szukaj symbolu…** przeszukuje cały katalog. Narzędzie **Tekst** wstawia napis na aktywną warstwę.

Pole **Skaluj symbol** jest w zwijanym bloku **Rozmiar symboli i opisów** i ustawia rozmiar nowych symboli, a przy jednym zaznaczeniu — także ten symbol. Opis rośnie razem z symbolem. **Skaluj wszystkie** nadaje wszystkim już umieszczonym symbolom aktywnego rzutu rozmiar z tego pola, także na warstwach ukrytych i zablokowanych. Położenie, trasy przewodów i tekst zostają. Ta sama wartość staje się domyślną skalą nowych symboli. Jedno **Cofnij** przywraca wcześniejsze rozmiary.

**Skaluj opis** ustawia mnożnik samego opisu i domyślną skalę opisów nowych symboli. Przy jednym zaznaczeniu zmienia też opis tego symbolu. **Skaluj wszystkie opisy** nadaje ten mnożnik opisom wszystkich symboli rzutu. Mnożnik opisu jest niezależny od skali symbolu. We właściwościach zaznaczonego symbolu są też **Skala**, **Skala opisu**, **Obrót**, **Oznaczenie**, **Opis** oraz przesunięcie opisu. Oznaczenie na rzucie można przeciągnąć.

### Warstwy

Prawy panel ma zakładki **Właściwości**, **Grupy**, **Warstwy** i **Trasy**. Zaznaczenie elementu przełącza na **Właściwości**.

Nowy rzut ma warstwy Gniazda, Wypusty, Oświetlenie, Łączniki, Przewody i Inne. Warstwę można dodać, nazwać, pokazać, ukryć, zablokować i zmienić kolejność w zakładce **Warstwy**. Listę warstw da się schować i ponownie pokazać. Nowe symbole trafiają na warstwę zgodną z rodzajem (gniazda, wypusty, oświetlenie, łączniki albo pozostałe), przewody na warstwę Przewody, tekst na warstwę aktywną.

W zakładce **Właściwości** zaznaczony element — albo całe zaznaczenie — da się przenieść na inną warstwę, także zablokowaną. Element na zablokowanej warstwie zostaje na rzucie i nie jest edytowalny, dopóki warstwa jest zablokowana. Po przeniesieniu na ukrytą warstwę znika ramka zaznaczenia.

Aby przenieść kilka symboli naraz, włącz **Wybór wielu** w lewym panelu i klikaj symbole na rzucie. Ponowne kliknięcie usuwa symbol z zaznaczenia. Wybierz docelową **Warstwę** w panelu właściwości. Możesz też dodawać symbole do zaznaczenia klawiszem Shift lub przeciągnąć ramkę wokół nich. **Wyczyść zaznaczenie** usuwa cały wybór.

### Grupy sterowania

Grupa łączy łączniki z oprawami i po **Zatwierdź** wpisuje wspólne oznaczenie na schemacie. Grupy są w zakładce **Grupy**. Po otwarciu rzutu lista grup jest schowana — pokazuje ją **Pokaż grupy** albo **Nowa grupa**. Kliknięcie grupy albo **Pokaż symbole** zaznacza jej łączniki i oprawy. Po **Dodaj zaznaczone** zaznaczenie jest czyszczone. **Zwiń wszystkie** i **Rozwiń wszystkie** zmieniają stan wszystkich grup jednym krokiem historii. Pojedynczą grupę nadal można zwinąć osobno. Zwinięcie zapisuje się w pliku.

### Skala rzutu

Narzędzie **Skala rzutu**: dwa różne punkty na rzucie, rzeczywista długość w milimetrach, potem **Zatwierdź skalę**. Długości przewodów zmieniają się dopiero po zatwierdzeniu. Punkty skali przyciągają się co 1 px, niezależnie od siatki i przełącznika przyciągania. Nowe symbole i tekst używają kroku 10 px, gdy **Przyciąganie** jest włączone. Przesuwanie już umieszczonych symboli, ich opisów oraz punkty przewodów mają krok 1 px. Przesuwanie tekstu korzysta z przyciągania.

Po zatwierdzeniu odcinek referencyjny znika z widoku i z eksportu. Punkty i długość zostają w pliku, więc długości przewodów nadal się liczą. Ponowne wejście w narzędzie pokazuje zapisany odcinek do korekty.

### Przewody, tekst i eksport

Przewód rysuje się ciągiem odcinków (przytrzymaj LPM, PPM kończy trasę; Enter też kończy). Kolor, grubość i styl (ciągła, przerywana albo kropka-kreska) ustawia się przed rysowaniem i później we właściwościach. W trakcie rysowania **Ctrl+klik** na symbolu podłącza go do trasy. Do istniejącego przewodu dodaje się symbole tak jak do grupy: zaznacz przewód i symbole (Shift albo **Wybór wielu**), potem **Dodaj zaznaczone** we właściwościach. Po **Dodaj zaznaczone** zaznaczenie jest czyszczone. Podłączenia da się odłączyć. Ułożony przewód można schować i ponownie pokazać na schemacie we właściwościach lub w legendzie tras w zakładce **Trasy**. Gdy kilka tras nachodzi na siebie, PPM na przewodzie pokazuje listę. Nazwa przewodu zostaje we właściwościach i legendzie, ale nie jest rysowana na schemacie edytora ani na rysunku eksportu.

Menu **PDF** zawiera trzy wydruki. **Zapisz do PDF wydruk podstawowy** zapisuje jeden plik `<nazwa>-rzut.pdf` z samym rysunkiem widocznych warstw. **Zapisz do PDF wydruk rozszerzony** zapisuje dwa pliki: `<nazwa>-rzut.pdf` oraz `<nazwa>-opis.pdf` ze stronami **Lista symboli**, **Zestawienie symboli** (typ i liczba wystąpień na widocznych warstwach) i **Lista przewodów** (nazwa, kolor i podłączone symbole). W aplikacji desktopowej przy wydruku rozszerzonym wystarczy jedno okno zapisu — drugi plik powstaje obok, także gdy w oknie zostanie wpisana inna nazwa. **Zapisz do PDF szczegółowe rzuty** zapisuje jeden wielostronicowy plik `<nazwa>-szczegolowe-rzuty.pdf`: jedna strona na każdy widoczny przewód, z tłem budynku, tą trasą, jej symbolami, symbolami bez przypisania i widocznym tekstem. Gdy nie ma widocznych przewodów, szczegółowy wydruk ma jedną stronę jak wydruk podstawowy. Symbole rysują się nad przewodami.

Legenda w zakładce **Trasy** pokazuje długość każdej widocznej trasy i sumę, gdy skala jest ustawiona.

Eksport PDF zawiera tylko widoczne warstwy i widoczne przewody. Siatka, zaznaczenie i odcinek skali nie wchodzą do wydruku.

Kółko myszy przybliża rzut względem kursora. **Dopasuj** albo Ctrl+0 dopasowuje widok. **Siatka** i **Przyciąganie** są w górnym pasku.

### Skróty

Rzuty instalacji:

- Ctrl+N — nowa zakładka
- Ctrl+O — otwórz
- Ctrl+S — zapisz, Ctrl+Shift+S — zapisz jako
- Ctrl+Z — cofnij, Ctrl+Shift+Z albo Ctrl+Y — ponów
- Ctrl+D — duplikuj zaznaczenie
- Ctrl+0 — dopasuj widok
- Esc — anuluj rysowanie / odznacz
- Enter — zakończ trasę przewodu
- Delete albo Backspace — usuń zaznaczenie
- Spacja (przytrzymana) albo środkowy przycisk — przesuwanie widoku
- V — zaznacz, H — przesuwanie, C — przewód, T — tekst

Projektowanie rozdzielnicy:

- Ctrl+N — nowy projekt
- Ctrl+O — otwórz
- Ctrl+S — zapisz, Ctrl+Shift+S — zapisz jako
- Ctrl+Z — cofnij, Ctrl+Shift+Z albo Ctrl+Y — ponów
- Ctrl+D — duplikuj zaznaczony aparat
- Ctrl+0 — dopasuj widok
- Esc — odznacz
- Delete albo Backspace — usuń zaznaczony aparat

## Uruchomienie (tryb przeglądarki)

Wymagane Node.js 20.19+.

```bash
npm install
npm run dev
```

Aplikacja otworzy się na `http://localhost:1420`. Na ekranie startowym **Przykład** wczytuje demonstracyjny rzut z symbolami i trasą.

## Aplikacja desktopowa

Wymagany Rust (`rustup`) oraz zależności Tauri.

```bash
npm run tauri dev
```

Linux (przed pierwszym buildem):

```bash
sudo apt install libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev patchelf
```

Szczegóły: [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

## Zatrzymanie

**Ctrl+C** działa tylko w terminalu, w którym program nadal pisze logi (nie ma jeszcze promptu `$`).

Jeśli po **Ctrl+C** pojawia się samo `^C`, ten terminal już nic nie uruchamia. Zostawiony w tle Vite (błąd `Port 1420 is already in use`) zatrzymasz z innego terminala:

```bash
fuser -k 1420/tcp
```

## Testy

```bash
npm test
npx playwright install chromium
npm run e2e
```

`npm run test:all` uruchamia testy jednostkowe i e2e po kolei.

## Instalatory

```bash
npm run tauri build
```

- Linux: `.deb` i `.AppImage` w `src-tauri/target/release/bundle/`
- Windows: instalator NSIS po zbudowaniu na Windows

Workflow GitHub Actions (`.github/workflows/build.yml`) buduje obie paczki po tagu `v*` albo ręcznym uruchomieniu.

## Plik projektu

Rozszerzenie `.epaint` to ZIP z `project.json` i kopią tła. Jeden plik to jeden rzut; kilka rzutów otwiera się jako osobne zakładki.

Tło rzutu: PNG, JPEG, WebP, PDF (z wyborem strony) albo DXF. Import trafia do aktywnej zakładki.

Projekt rozdzielnicy to osobny plik `.json`.
