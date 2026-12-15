import type { TierPrecio } from '@/lib/precios-publico';

/**
 * Lógica pura de la landing `/precios`: sin React ni red, para poder testearla.
 */

/**
 * Precio unitario que corresponde a `cantidad` según los tiers (el más alto
 * cuyo mínimo se alcanza, mismo criterio que `calcularPreciosUnitarios`).
 * `null` si no hay tiers o la cantidad no llega al mínimo del primero.
 */
export function precioUnitarioPara(tiers: readonly TierPrecio[], cantidad: number): number | null {
  let precio: number | null = null;
  for (const t of [...tiers].sort((a, b) => a.min_cantidad - b.min_cantidad)) {
    if (cantidad >= t.min_cantidad) precio = t.precio_unitario;
  }
  return precio;
}

/** Hay descuento por cantidad si algún tipo tiene más de un tier. */
export function hayDescuentoPorCantidad(...listas: readonly (readonly TierPrecio[])[]): boolean {
  return listas.some((tiers) => tiers.length > 1);
}

export interface Palito {
  /** Posición horizontal en % del ancho de la sección. */
  x: number;
  /** Posición vertical en % del alto de la sección. */
  y: number;
  rot: number;
  /** Ancho en px en celular (en compu se agranda por CSS). */
  ancho: number;
  cono: boolean;
  color: string;
  /** Duración y desfase de la animación de flotar, en segundos. */
  dur: number;
  delay: number;
}

/**
 * Palitos y conos decorativos de una banda, pegados a los bordes (alternando
 * izquierda y derecha) y repartidos a lo alto. Determinista por `semilla`:
 * el server y el cliente dibujan lo mismo, sin saltos de hidratación.
 */
export function generarPalitos(cantidad: number, colores: readonly string[], semilla: number): Palito[] {
  let s = semilla;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const palitos: Palito[] = [];
  for (let i = 0; i < cantidad; i++) {
    const izquierda = i % 2 === 0;
    const yBase = ((i + 0.5) / cantidad) * 100;
    palitos.push({
      x: Number((izquierda ? -2 + rnd() * 3 : 92 + rnd() * 4).toFixed(1)),
      y: Number(Math.min(90, Math.max(0, yBase - 6 + rnd() * 8)).toFixed(1)),
      rot: Math.round(-28 + rnd() * 56),
      ancho: Math.round(34 * (0.85 + rnd() * 0.45)),
      cono: i % 3 === 2,
      color: colores[i % colores.length],
      dur: 5 + (i % 4),
      delay: Number((-(i * 0.7)).toFixed(1)),
    });
  }
  return palitos;
}
