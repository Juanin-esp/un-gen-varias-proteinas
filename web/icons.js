// Íconos propios: trazos en una cuadrícula de 24, con el color del texto que acompañan.
// En HTML basta data-icon="sol"; desde código, icon("sol").
const dot = (x, y, r = 1.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const ICONS = {
  // marca y apariencia
  helice: '<path d="M7 2c0 10 10 10 10 20M17 2c0 10-10 10-10 20M8 5h8M8 19h8M10.5 9.5h3M10.5 14.5h3"/>',
  sol: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
  luna: `<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>${dot(17.5, 5.5, 1.1)}${dot(20.5, 9, .8)}`,
  red: '<circle cx="12" cy="12" r="2.8"/><circle cx="4.5" cy="6" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="18.5" cy="19" r="2"/><circle cx="5.5" cy="19" r="2"/><path d="M6.2 7.3l3.5 2.9M17.5 6.5l-3.5 3.4M14 14.1l3.2 3.5M10 14.1l-3.2 3.5"/>',
  // niveles y recorrido
  curioso: '<path d="M9 17.5c0-2.5-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5.5-3 8zM9.5 21h5"/>',
  estudiante: '<path d="M2 9l10-5 10 5-10 5zM6 11.5V17c3.5 2.8 8.5 2.8 12 0v-5.5M22 9v6"/>',
  cientifico: `<path d="M9.5 3h5M10.5 3v6.5L4.8 19a1.4 1.4 0 0 0 1.2 2h12a1.4 1.4 0 0 0 1.2-2l-5.7-9.5V3M7.5 15h9"/>${dot(11, 18, 1)}`,
  recorrido: '<circle cx="12" cy="12" r="9"/><path d="M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z"/>',
  // visores
  centrar: `<path d="M4 8.5V4h4.5M15.5 4H20v4.5M20 15.5V20h-4.5M8.5 20H4v-4.5"/>${dot(12, 12, 2)}`,
  resaltar: '<path d="M4 20h7M14.5 4.5l5 5L11 18H6v-5zM12 7l5 5"/>',
  enlazar: '<path d="M10 14a4 4 0 0 0 5.7 0l3.3-3.3a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0L5 13.3a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
  girar: '<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v4.5h-4.5"/>',
  etiqueta: `<path d="M3 12V4h8l10 10-7.5 7.5z"/>${dot(7.5, 8.5, 1.5)}`,
  ajustes: '<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="2.6"/><circle cx="9" cy="17" r="2.6"/>',
  abrir: '<path d="M13 4h7v7M20 4l-9.5 9.5M17 14v6H4V7h6"/>',
  corte: '<path d="M12 2v20M9 6L3.5 9v6L9 18"/><path d="M15 6l5.5 3v6L15 18" stroke-dasharray="2 2.5"/>',
  juntar: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>',
  // modos de "Una sobre otra"
  lados: '<path d="M2 12h7M6 8.5L9.5 12 6 15.5M22 12h-7M18 8.5L14.5 12l3.5 3.5"/>',
  vertical: '<path d="M12 2v7M8.5 6L12 9.5 15.5 6M12 22v-7M8.5 18l3.5-3.5 3.5 3.5"/>',
  diagonal: '<path d="M3.5 3.5L10 10M10 5v5H5M20.5 20.5L14 14M14 19v-5h5"/>',
  cruz: '<path d="M2 15h9M7.5 11.5L11 15l-3.5 3.5M16 2v9M12.5 7.5L16 11l3.5-3.5"/>',
  recto: '<path d="M4 8h15M16 5l3.5 3L16 11M20 16H5M8 13l-3.5 3L8 19"/>',
  opuesto: '<path d="M10 5a7 7 0 1 0 0 14M7.5 2.5L10.5 5 8 7.8M14 5a7 7 0 0 1 0 14M16.5 16.2L13.5 19l3 2.5"/>',
  cabeza: '<path d="M7 20V5M3.5 8.5L7 5l3.5 3.5M17 4v15M13.5 15.5L17 19l3.5-3.5"/>',
  cambiar: '<path d="M4 8h15M15.5 4.5L19 8l-3.5 3.5M20 16H5M8.5 12.5L5 16l3.5 3.5"/>',
  // pestañas de cada isoforma
  ventajas: '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6zM8.5 12l2.5 2.5 4.5-5"/>',
  desventajas: `<path d="M12 3.5L22 20.5H2zM12 10v5"/>${dot(12, 17.8, 1)}`,
  enfermedades: '<path d="M2 12.5h4.5L9 6l4.5 12.5 2.5-6h6"/>',
  farmaco: '<path d="M4.3 12.6l8.3-8.3a5 5 0 0 1 7.1 7.1l-8.3 8.3a5 5 0 0 1-7.1-7.1zM8.5 8.5l7 7"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  enviar: '<path d="M3 11.5L21 3l-7 18-3.5-7.5zM10.5 13.5L21 3"/>',
  // formas de dibujo
  NewCartoon: '<path d="M3 17c0-9 6-12 6-5s6 4 6-3M3 20.5c2.5 0 3.5-2 4.5-4M15 9c0-4 3-5 6-5l-2 3"/><path d="M9 12c0 7 6 8 9 4"/>',
  Tube: '<path d="M4 18C4 5 12 5 12 12s8 7 8-6"/><path d="M7.5 18c0-8 1-8 1-6 0 11 15 11 15-6" opacity="0"/>',
  Licorice: '<path d="M3 16l6-8 6 8 6-8" stroke-width="3.6"/>',
  CPK: `<path d="M5 16l7-8 7 8"/>${dot(5, 16, 3)}${dot(12, 8, 3)}${dot(19, 16, 3)}`,
  VDW: '<circle cx="8.5" cy="9" r="5.5"/><circle cx="16" cy="11" r="5"/><circle cx="10.5" cy="16.5" r="4.5"/>',
  Lines: '<path d="M3 16l6-8 6 8 6-8M9 8V3M15 16v5" stroke-width="1.1"/>',
  Surf: '<path d="M7 5c3-3 6 1 9 0s6 3 4.5 6 1 6-3 8-6-1-9 0-6-3-5-6 0-5 3.5-8z"/><path d="M8 11c2-2 4 1 7-1" opacity=".6"/>',
  // vistas rápidas
  todo: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8M12 8v8"/>',
  vecinos: `${dot(12, 12, 2.5)}<circle cx="12" cy="12" r="8.5" stroke-dasharray="3 3"/>`,
  nitrogeno: '<circle cx="12" cy="12" r="9"/><path d="M9 16V8l6 8V8"/>',
  carga: '<path d="M4 7h6M7 4v6M14 17h6M19 4L5 20"/>',
  agua: '<path d="M12 3c4 5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2-6 6-11zM4 4l16 16"/>',
  espiral: '<path d="M6 3c12 2 12 5 0 6.5M6 9.5c12 1.5 12 4.5 0 6M6 15.5c12 1.5 12 4 0 5.5"/>',
  confianza: '<path d="M3 20h18M6 16v-3M11 16V9M16 16V5"/>',
  // un emblema por gen, según lo que hace su proteína
  BCL2L1: '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/><circle cx="12" cy="11.5" r="3"/>',
  TP53: '<path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zM12 14.5v3"/>',
  VEGFA: '<path d="M12 22V12M12 15c0-4-6-3-6-9M12 12c0-4 6-3 6-9M6 11.5H3M18 8.5h3"/>',
  MAPT: '<path d="M7 2v20M17 2v20M7 6h10M7 12h10M7 18h10"/>',
  PKM: '<path d="M13.5 2L5 13.5h6L10 22l9-12h-6z"/>',
  FAS: `<path d="M12 22V11M6 3c0 5 2.5 8 6 8s6-3 6-8"/><path d="M3 16h5M16 16h5"/>${dot(12, 4.5, 2)}`,
  CASP9: '<circle cx="6" cy="6.5" r="3"/><circle cx="6" cy="17.5" r="3"/><path d="M8.5 8L21 17M8.5 16L21 7"/>',
  BDNF: '<circle cx="12" cy="12" r="3.5"/><path d="M12 8.5V3M9 14l-5 4M15 14l5 4M12 3l-2.5-1M12 3l2.5-1M4 18l-2-.5M4 18l0 2.5M20 18l2-.5M20 18l0 2.5"/>',
  INS: '<path d="M12 3c4 5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2-6 6-11zM9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
  BRCA1: '<path d="M20.5 6.5a5 5 0 0 1-6.7 5.8L7 19.5a2 2 0 0 1-2.8-2.8l7.2-6.8A5 5 0 0 1 17.5 3.5L14.5 6.5l3 3z"/>',
};

function icon(name) {
  const t = document.createElement("template");
  t.innerHTML = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ""}</svg>`;
  return t.content.firstChild;
}
document.querySelectorAll("[data-icon]").forEach(n => n.prepend(icon(n.dataset.icon)));
