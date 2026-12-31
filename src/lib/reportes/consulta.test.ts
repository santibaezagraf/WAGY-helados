import { describe, expect, it } from 'vitest'
import { consultaAParams, leerConsulta, nombreArchivo, rangoDeConsulta, type ConsultaReporte } from './consulta'

const VALIDA: ConsultaReporte = { que: 'envios', agrupar: 'mes', desde: '2026-12-01', hasta: '2026-12-30' }

describe('leerConsulta', () => {
    it('acepta una consulta válida, también de un solo día', () => {
        expect(leerConsulta(VALIDA)).toEqual(VALIDA)
        expect(leerConsulta({ ...VALIDA, hasta: '2026-12-01' })).not.toBeNull()
    })

    it('ida y vuelta por la query string', () => {
        expect(leerConsulta(Object.fromEntries(new URLSearchParams(consultaAParams(VALIDA))))).toEqual(VALIDA)
    })

    it.each([
        ['reporte que no existe', { ...VALIDA, que: 'usuarios' }],
        ['agrupación que no existe', { ...VALIDA, agrupar: 'toString' }],
        ['fecha que no existe', { ...VALIDA, desde: '2026-02-31' }],
        ['fecha con hora', { ...VALIDA, desde: '2026-12-01T00:00' }],
        ['rango al revés', { ...VALIDA, desde: '2026-12-31' }],
        ['falta un campo', { que: 'envios', agrupar: 'mes', desde: '2026-12-01' }],
        ['no es texto', { ...VALIDA, desde: 20261201 }],
        ['null', null],
        ['texto suelto', 'envios'],
    ])('rechaza: %s', (_, crudo) => {
        expect(leerConsulta(crudo)).toBeNull()
    })
})

describe('rangoDeConsulta', () => {
    it('va de las 00:00 de Argentina del primer día a las 00:00 del día siguiente al último', () => {
        expect(rangoDeConsulta(VALIDA)).toEqual({
            desdeISO: '2026-12-01T03:00:00.000Z',
            hastaISO: '2026-12-31T03:00:00.000Z',
        })
    })

    it('cruza bien el fin de año', () => {
        expect(rangoDeConsulta({ ...VALIDA, hasta: '2026-12-31' }).hastaISO).toBe('2027-01-01T03:00:00.000Z')
    })
})

describe('nombreArchivo', () => {
    it('dice qué es y de cuándo', () => {
        expect(nombreArchivo(VALIDA)).toBe('wagy-envios-por-mes-2026-12-01-a-2026-12-30.xlsx')
        expect(nombreArchivo({ ...VALIDA, agrupar: 'nada', hasta: '2026-12-01' })).toBe('wagy-envios-2026-12-01.xlsx')
    })
})
