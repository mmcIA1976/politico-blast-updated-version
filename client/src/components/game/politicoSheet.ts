// Piezas recortadas de los dibujos del político (textures/intro_politico.webp).
// r: sitio en la lámina (x, y, ancho, alto) · b: sitio en el muñeco, en píxeles, desde el suelo
// (en las cabezas, desde el punto medio entre los ojos)
export const SHEET = { w: 2048, h: 1404 };
export const PIECES = {
  torso: { r: [1590, 0, 311, 456], b: [-155.0, -713.0, 311.0, 456.0] },
  brazoI: { r: [656, 685, 136, 408], b: [-234.0, -648.0, 136.0, 408.0] },
  brazoD: { r: [796, 685, 135, 408], b: [99.0, -648.0, 135.0, 408.0] },
  piernaI: { r: [1555, 1110, 103, 197], b: [-128.6, -294.4, 131.8, 252.2] },
  zapatoI: { r: [1769, 1110, 94, 58], b: [-151.7, -65.3, 120.3, 74.2] },
  piernaD: { r: [1662, 1110, 103, 197], b: [-4.5, -294.4, 131.8, 252.2] },
  zapatoD: { r: [1867, 1110, 93, 57], b: [30.1, -64.0, 119.0, 73.0] },
  calma: { r: [0, 685, 332, 421], b: [-100.2, -127.2, 199.2, 252.6] },
  lado: { r: [336, 685, 316, 421], b: [-61.8, -126.6, 189.6, 252.6] },
  susto: { r: [834, 0, 384, 558], b: [-97.6, -122.3, 195.2, 283.6] },
  malo: { r: [1222, 0, 364, 486], b: [-98.2, -125.3, 195.7, 261.6] },
  pecho: { r: [935, 685, 672, 340], b: [-369.6, -586.3, 739.2, 374.0] },
  tentD: { r: [0, 1110, 718, 294], b: [-412.5, -320.1, 789.8, 323.4] },
  tentT: { r: [722, 1110, 829, 253], b: [-456.5, -348.7, 911.9, 278.3] },
  espalda: { r: [0, 0, 830, 681], b: [-456.5, -745.8, 913.0, 749.1] },
};
export type Piece = keyof typeof PIECES;
