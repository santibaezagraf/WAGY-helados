import { describe, expect, it } from 'vitest';
import { generarPalitos, hayDescuentoPorCantidad, precioUnitarioPara } from './landing-utils';

describe('precioUnitarioPara', () => {
  const tiers = [
    { min_cantidad: 50, precio_unitario: 180 },
    { min_cantidad: 1, precio_unitario: 200 },
    { min_cantidad: 100, precio_unitario: 150 },
  ];

  it('toma el tier más alto alcanzado, aunque vengan desordenados', () => {
    expect(precioUnitarioPara(tiers, 1)).toBe(200);
    expect(precioUnitarioPara(tiers, 49)).toBe(200);
    expect(precioUnitarioPara(tiers, 50)).toBe(180);
    expect(precioUnitarioPara(tiers, 250)).toBe(150);
  });

  it('null si no hay tiers o no se llega al mínimo', () => {
    expect(precioUnitarioPara([], 30)).toBeNull();
    expect(precioUnitarioPara([{ min_cantidad: 40, precio_unitario: 100 }], 30)).toBeNull();
  });
});

describe('hayDescuentoPorCantidad', () => {
  it('solo cuando algún tipo tiene más de un tier', () => {
    const uno = [{ min_cantidad: 1, precio_unitario: 200 }];
    const dos = [...uno, { min_cantidad: 50, precio_unitario: 180 }];
    expect(hayDescuentoPorCantidad(uno, uno)).toBe(false);
    expect(hayDescuentoPorCantidad(uno, dos)).toBe(true);
    expect(hayDescuentoPorCantidad([], [])).toBe(false);
  });
});

describe('generarPalitos', () => {
  it('es determinista por semilla', () => {
    expect(generarPalitos(6, ['#fff'], 7)).toEqual(generarPalitos(6, ['#fff'], 7));
    expect(generarPalitos(6, ['#fff'], 7)).not.toEqual(generarPalitos(6, ['#fff'], 8));
  });

  it('alterna bordes, se queda dentro de la banda y rota los colores', () => {
    const palitos = generarPalitos(8, ['a', 'b', 'c'], 89);
    palitos.forEach((p, i) => {
      if (i % 2 === 0) expect(p.x).toBeLessThan(5);
      else expect(p.x).toBeGreaterThan(90);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(90);
      expect(p.color).toBe(['a', 'b', 'c'][i % 3]);
    });
    expect(palitos.filter((p) => p.cono)).toHaveLength(2);
  });
});
