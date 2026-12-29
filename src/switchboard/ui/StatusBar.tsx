type Props = {
  mode: "board" | "picker" | "inspect";
  scale: number;
  rows: number;
  modulesPerRow: number;
  supply: "1F" | "3F";
  dirty: boolean;
};

const MODE_LABEL = {
  board: "Plansza",
  picker: "Wybór aparatu",
  inspect: "Edycja aparatu",
} as const;

export function StatusBar({ mode, scale, rows, modulesPerRow, supply, dirty }: Props) {
  return (
    <footer className="status">
      <span>Stan: <strong>{MODE_LABEL[mode]}</strong></span>
      <span>Zoom: <strong>{Math.round(scale * 100)}%</strong></span>
      <span>Obudowa: <strong>{rows}×{modulesPerRow}, {supply}</strong></span>
      <span>Zapis: <strong className={dirty ? "dirty" : ""}>{dirty ? "niezapisany" : "zapisany"}</strong></span>
    </footer>
  );
}
