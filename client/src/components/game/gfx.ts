import { create } from "zustand";

// Lo que cuesta por píxel. aa: muestras del suavizado de bordes (4, 2 o 0) · scale: resolución interna (1 = la de la
// ventana). La imagen ocupa siempre lo mismo; con menos escala se calculan menos puntos y se amplía
export const useGfx = create<{ aa: number; scale: number; set: (v: Partial<{ aa: number; scale: number }>) => void }>((set) => ({
  aa: 4,
  scale: 1,
  set: (v) => set(v),
}));
(window as unknown as { __gfx?: typeof useGfx }).__gfx = useGfx; // solo pruebas
