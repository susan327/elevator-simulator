export class ControlPanelLayout {
  static forCount(value: number) {
    const count = Math.max(1, Number(value) || 1),
      columns =
        count <= 4
          ? 1
          : count <= 12
            ? 2
            : count <= 24
              ? 3
              : count <= 40
                ? 4
                : 5,
      rows = Math.ceil(count / columns);
    return {
      count,
      columns,
      rows,
      density: count <= 12 ? "roomy" : count <= 30 ? "normal" : "compact",
      panelWidth: Math.min(0.46, Math.max(0.32, columns * 0.08 + 0.1)),
      panelHeight: Math.max(0.72, 0.42 + rows * 0.095),
    };
  }
}
