---
name: Precyzyjne klikanie elementów
overview: "Przywrócić precyzyjne trafienie kursora: etykiety znów da się chwycić i przesunąć, a klik w puste pole nie złapie sąsiedniego elementu. Przewody zostają wybieralne, ale tylko gdy kursor jest na nich albo tuż przy kresce, i nigdy kosztem etykiety, symbolu albo tekstu."
todos:
  - id: repro-hit-test
    content: "Odtworzyć w aplikacji: przeciąganie etykiety przy przewodzie, klik w puste pole, getIntersection pod kursorem"
    status: completed
  - id: fix-hit-priority
    content: "Ustawić kolejność trafień: uchwyty, etykiety/tekst, widoczne piksele symbolu, wąski hit przewodu, puste pole"
    status: completed
  - id: align-cable-pick
    content: Zgrać hitStrokeWidth przewodów z pickCablesAtPoint i zostawić menu tylko gdy pod kursorem nie ma etykiety/symbolu
    status: completed
  - id: tests-and-browser
    content: Dodać/poprawić testy jednostkowe i e2e oraz sprawdzić klikanie w przeglądarce
    status: completed
isProject: false
---

# Precyzyjne klikanie etykiet, symboli i przewodów

## Przyczyna

Regresja pochodzi z commita `db1188f` („Add cable selection functionality”). Dwa niezależne mechanizmy poszerzyły strefę trafienia przewodów i zepsuły pierwszeństwo innych obiektów.

**1. Korytarz trafienia przewodu rośnie przy oddaleniu widoku.**

W [`src/domain/geometry.ts`](src/domain/geometry.ts) `cableHitStrokeWidth` ustawia szerokość trafienia na co najmniej `10 / zoom` jednostek planu. Konva skaluje tę kreskę razem ze sceną, więc na ekranie korytarz ma zawsze ok. 10 px. Przy dopasowaniu rzutu (`fitView`, często zoom ok. 0,4–0,6) to więcej niż wcześniejsze stałe `hitStrokeWidth={16}` w jednostkach planu. Klik tuż obok cienkiej kreski, także obok etykiety, trafia w przewód.

**2. Zaznaczony przewód jest rysowany nad symbolami.**

W [`src/editor/StageCanvas.tsx`](src/editor/StageCanvas.tsx) `painted` wkłada edytowany przewód na wierzch symboli. Gruby korytarz trafienia przejmuje wtedy kliknięcia w symbol. Etykiety są rysowane później, ale przy małym zoomie napis ma kilka pikseli wysokości, więc łatwo chybić w korytarz przewodu. `Line` przewodu nie jest `draggable`, więc etykieta się nie przesuwa.

**3. Puste pole łapie obiekt, bo hit-test jest większy niż rysunek.**

Konva nie szuka „najbliższego” elementu na całkiem pustym pikselu. Łapie kształt, którego strefa trafienia obejmuje kursor:

- przewód: korytarz ~10 px ekranu wokół kreski;
- symbol: `Konva.Image` trafia w cały prostokąt 48×48, także w przezroczyste narożniki SVG;
- przy zaznaczonym przewodzie: uchwyty wierzchołków (`radius={6}`) leżą nad sceną.

Stąd klik w „puste” miejsce przesuwa symbol albo uchwyt przewodu.

Oczekiwane zachowanie: trafienie w element pod kursorem; puste pole nic nie przesuwa; etykietę da się chwycić i przeciągnąć.

```mermaid
flowchart TD
  pointer[Kursor] --> handle{Uchwyt transformacji lub punkt przewodu?}
  handle -->|tak| useHandle[Ten uchwyt]
  handle -->|nie| label{Etykieta lub tekst?}
  label -->|tak| useLabel[Etykieta albo tekst]
  label -->|nie| symbol{Widoczny piksel symbolu?}
  symbol -->|tak| useSymbol[Symbol]
  symbol -->|nie| cable{Kreska przewodu z mala tolerancja?}
  cable -->|tak| useCable[Wybor przewodu jak dotychczas]
  cable -->|nie| empty[Puste pole: ramka albo nic]
```

## Poprawka

Zmiany tylko w edytorze rzutu: [`src/editor/StageCanvas.tsx`](src/editor/StageCanvas.tsx), ewentualnie stałe w [`src/domain/geometry.ts`](src/domain/geometry.ts). Menu nakładających się przewodów i lista PPM zostają, ale tylko gdy pod kursorem nie ma etykiety, tekstu ani symbolu.

1. **Kolejność trafień.** Przewody, także zaznaczone, rysować pod symbolami i etykietami. Nad symbolami zostawić wyłącznie uchwyty edycji zaznaczonego przewodu. Etykiety nadal nad symbolami.

2. **Węższy hit przewodu.** `hitStrokeWidth` ma odpowiadać widocznej kresce plus mały zapas ekranowy (ok. 4 px średnicy, nie 10). `pickCablesAtPoint` / `cablesNearPoint` muszą używać tej samej tolerancji co hit Konvy, żeby klik w korytarz i wybór geometryczny się zgadzały. Gruba kreska nadal łapie klik na całej swojej szerokości.

3. **Pierwszeństwo etykiety.** Przed obsłużeniem przewodu sprawdzić, czy pod kursorem jest etykieta, tekst albo symbol. Jeśli tak, nie wołać `onCablePointer`. Etykieta zostaje `draggable` i przesuwalna tak jak przed regresją.

4. **Symbol tylko na widocznym rysunku.** Dla `KonvaImage` symbolu ustawić `hitFunc` z progiem alfy, żeby przezroczysty narożnik 48×48 nie był trafieniem. Klik w kreskę symbolu nadal zaznacza i przesuwa.

5. **Puste pole.** `onMouseDown` zaczyna ramkę tylko gdy celem jest scena albo tło. Bez szukania najbliższego elementu. Prostokąt ramki zaznaczenia: `listening={false}`.

6. **Uchwyty przewodu.** Zostają małe i trafialne tylko na swoim kółku. Nie powiększać ich razem z korytarzem przewodu.

Nie zmieniać rysowania przewodów, eksportu ani modelu projektu.

## Weryfikacja

Najpierw odtworzyć błąd w działającej aplikacji: etykieta przy przewodzie, klik w puste pole obok symbolu, `stage.getIntersection()` pod kursorem.

Potem:

- istniejący e2e [`e2e/editor.spec.ts`](e2e/editor.spec.ts) „przeciągnięcie etykiety zostawia pobliski offset”;
- nowy e2e: przewód obok etykiety, przeciągnięcie etykiety zmienia `labelOffset`, a nie zaznaczenie przewodu;
- nowy e2e: klik w puste pole kilka pikseli od symbolu i od przewodu nie przesuwa symbolu i nie zmienia pozycji;
- klik w kreskę przewodu nadal zaznacza przewód; przy dwóch trasach jedna na drugiej nadal pojawia się lista;
- testy jednostkowe `pickCablesAtPoint` dopasować do nowej tolerancji;
- `npm test` oraz e2e edytora.

W UI sprawdzić w przeglądarce: przesunięcie etykiety, przesunięcie symbolu, zaznaczenie przewodu, klik w puste pole, ramka zaznaczenia.