import { describe, it, expect } from 'vitest';
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { config } from './proxy';
import { API_CON_AUTH_PROPIA, esRutaPublica } from './lib/rutas-proxy';

// Usa el mismo compilador de matchers que Next, así que esto prueba el matcher
// real y no una reimplementación del regex.
const pasaPorProxy = (path: string) =>
    unstable_doesMiddlewareMatch({ config, url: `https://wagy.example${path}` });

describe('matcher del proxy', () => {
    // Los crons le pegan a estas rutas cada 2 y 5 minutos. Si pasan por el proxy,
    // cada tick son dos invocaciones en Vercel en vez de una.
    it.each(API_CON_AUTH_PROPIA)('%s no pasa por el proxy', (ruta) => {
        expect(pasaPorProxy(ruta)).toBe(false);
    });

    it('tampoco las subrutas de /api/dev', () => {
        expect(pasaPorProxy('/api/dev/test-ia')).toBe(false);
    });

    // El gate de sesión no se puede perder en las páginas.
    it.each(['/', '/balances', '/conversaciones', '/modelos', '/perfil', '/login', '/precios', '/auth/cerrar-sesion'])(
        '%s sí pasa por el proxy',
        (ruta) => {
            expect(pasaPorProxy(ruta)).toBe(true);
        },
    );

    // Que la exclusión sea por segmento completo y no por prefijo de texto.
    it.each(['/api/webhooks', '/api/devolver', '/api/otra-cosa'])('%s sí pasa por el proxy', (ruta) => {
        expect(pasaPorProxy(ruta)).toBe(true);
    });

    it('excluye los estáticos', () => {
        expect(pasaPorProxy('/_next/static/chunks/main.js')).toBe(false);
        expect(pasaPorProxy('/logo.png')).toBe(false);
    });
});

describe('esRutaPublica', () => {
    it.each([...API_CON_AUTH_PROPIA, '/login', '/precios', '/auth/cerrar-sesion', '/api/dev/test-ia'])(
        '%s es pública',
        (ruta) => {
            expect(esRutaPublica(ruta)).toBe(true);
        },
    );

    it.each(['/', '/balances', '/api/webhooks', '/preciosx'])('%s exige sesión', (ruta) => {
        expect(esRutaPublica(ruta)).toBe(false);
    });
});
