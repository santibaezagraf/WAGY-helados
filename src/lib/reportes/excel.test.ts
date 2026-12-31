import { describe, expect, it } from 'vitest'
import { armarHojas, excelDeReporte } from './excel'
import type { Reporte } from './base'
import type { ConsultaReporte } from './consulta'
import { textoRango, textoValor } from './textos'

const CONSULTA: ConsultaReporte = { que: 'envios', agrupar: 'nada', desde: '2026-12-01', hasta: '2026-12-30' }

const REPORTE: Reporte = {
    columnas: [
        { clave: 'entrega', titulo: 'Entrega', tipo: 'fecha', ancho: 12 },
        { clave: 'direccion', titulo: 'Dirección', tipo: 'texto', ancho: 32 },
        { clave: 'envio', titulo: 'Costo de envío', tipo: 'dinero', ancho: 16 },
    ],
    filas: [
        { entrega: '2026-12-10', direccion: '=1+1', envio: 2500 },
        { entrega: '2026-12-09', direccion: null, envio: 3500 },
    ],
    totales: [
        { titulo: 'Envíos', valor: 2, tipo: 'entero' },
        { titulo: 'Promedio por envío', valor: null, tipo: 'dinero' },
    ],
    notas: ['Un aviso.'],
}

describe('armarHojas', () => {
    const { resumen, datos } = armarHojas(CONSULTA, REPORTE)

    it('números y fechas van como números y fechas, para poder sumarlos en Excel', () => {
        expect(datos).toHaveLength(3)
        expect(datos[1][0]).toMatchObject({ value: new Date('2026-12-10T00:00:00Z'), type: Date })
        expect(datos[1][2]).toMatchObject({ value: 2500, type: Number })
    })

    it('un texto que parece fórmula queda como texto, y un vacío como celda vacía', () => {
        expect(datos[1][1]).toEqual({ value: '=1+1', type: String })
        expect(datos[2][1]).toBeNull()
    })

    it('el resumen dice el período, los totales y los avisos', () => {
        const textos = resumen.flat().map((c) => (c && typeof c === 'object' && 'value' in c ? c.value : c))
        expect(textos).toContain('01/12/2026 al 30/12/2026')
        expect(textos).toContain('Envíos')
        expect(textos).toContain('Un aviso.')
    })

    it('el resumen de los que dejaron de comprar dice con qué se filtró', () => {
        const hojas = armarHojas({ que: 'inactivos', minPedidos: 3, minDias: 30 }, REPORTE)
        const textos = hojas.resumen.flat().map((c) => (c && typeof c === 'object' && 'value' in c ? c.value : c))
        expect(textos).toEqual(expect.arrayContaining(['3 o más', '30 días o más']))
        expect(textos).not.toContain('Período')
    })

    it('el WhatsApp es un link, con el texto puesto para la vista protegida', () => {
        const columnas = [{ clave: 'w', titulo: 'WhatsApp', tipo: 'whatsapp' as const, ancho: 14 }]
        const { datos } = armarHojas(CONSULTA, { ...REPORTE, columnas, filas: [{ w: '3442475112' }] })
        expect(datos[1][0]).toMatchObject({
            value: 'Abrir chat',
            formula: 'HYPERLINK("https://wa.me/5493442475112","Abrir chat")',
        })
    })
})

describe('excelDeReporte', () => {
    it('genera un archivo, también sin filas', async () => {
        for (const filas of [REPORTE.filas, []]) {
            const archivo = await excelDeReporte(CONSULTA, { ...REPORTE, filas })
            // Un .xlsx es un zip.
            expect(archivo.subarray(0, 2).toString()).toBe('PK')
        }
    })
})

describe('textos', () => {
    it.each([
        [2815.47, 'dinero', '$2.815'],
        [0, 'dinero', '$0'],
        [1858, 'entero', '1.858'],
        [2658, 'codigo', '2658'],
        [24.6875, 'decimal', '24,7'],
        [1500, 'decimal', '1.500,0'],
        ['3442475112', 'whatsapp', 'Abrir chat'],
        ['2026-12-01', 'fecha', '01/12/2026'],
        ['2026-12-01', 'mes', 'diciembre 2026'],
        [null, 'dinero', '—'],
        ['', 'texto', '—'],
    ] as const)('%s (%s) → %s', (valor, tipo, esperado) => {
        expect(textoValor(valor, tipo)).toBe(esperado)
    })

    it('un solo día no se escribe como rango', () => {
        expect(textoRango({ desde: '2026-12-01', hasta: '2026-12-01' })).toBe('01/12/2026')
    })
})
