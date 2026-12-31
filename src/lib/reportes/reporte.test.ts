import { describe, expect, it } from 'vitest'
import { armarReporte, type GastoReporte, type PedidoReporte, type Reporte } from './reporte'
import type { Agrupacion } from './consulta'

let id = 0
const pedido = (fecha: string, datos: Partial<PedidoReporte> = {}): PedidoReporte => ({
    id: ++id,
    fecha_entrega: fecha,
    telefono: '3442475112',
    direccion: 'Mitre 950',
    aclaracion: null,
    cantidad_agua: 10,
    cantidad_crema: 20,
    precio_total: 10000,
    costo_envio: 2500,
    metodo_pago: 'efectivo',
    pagado: true,
    observaciones: null,
    creado_por_nombre: 'juan',
    ...datos,
})

const gasto = (fecha: string, monto: number, concepto: string | null = null): GastoReporte => ({
    id: ++id,
    created_at: fecha,
    concepto,
    monto,
})

const DICIEMBRE = { desde: '2026-12-01', hasta: '2026-12-30' }
const total = (r: Reporte, titulo: string) => r.totales.find((t) => t.titulo === titulo)?.valor

describe('envíos', () => {
    const datos = [
        pedido('2026-12-10T15:00:00Z', { costo_envio: 2500 }),
        pedido('2026-12-11T15:00:00Z', { costo_envio: 3500 }),
        pedido('2026-12-12T15:00:00Z', { costo_envio: 0, direccion: 'buscaron' }),
    ]

    it('el promedio no cuenta los envíos en $0, y lo avisa', () => {
        const r = armarReporte({ que: 'envios', agrupar: 'nada', ...DICIEMBRE }, datos)
        expect(total(r, 'Envíos')).toBe(2)
        expect(total(r, 'Costo total')).toBe(6000)
        expect(total(r, 'Promedio por envío')).toBe(3000)
        expect(r.filas).toHaveLength(2)
        expect(r.notas).toEqual([expect.stringMatching(/^1 pedido enviado tiene el envío en \$0/)])
    })

    it('sin envíos en $0 no hay nada que avisar', () => {
        expect(armarReporte({ que: 'envios', agrupar: 'nada', ...DICIEMBRE }, datos.slice(0, 2)).notas).toEqual([])
    })
})

describe('pedidos', () => {
    it('suma venta y helados, cobrados o no, con el más nuevo primero', () => {
        const r = armarReporte({ que: 'pedidos', agrupar: 'nada', ...DICIEMBRE }, [
            pedido('2026-12-10T15:00:00Z', { precio_total: 10000, pagado: true }),
            pedido('2026-12-12T15:00:00Z', { precio_total: 20000, pagado: false, telefono: '475112' }),
            pedido('2026-12-11T15:00:00Z', { precio_total: null, pagado: null, telefono: 'buscaron' }),
        ])
        expect(total(r, 'Pedidos')).toBe(3)
        expect(total(r, 'Venta total')).toBe(30000)
        expect(total(r, 'Helados')).toBe(90)
        expect(r.filas.map((f) => f.entrega)).toEqual(['2026-12-12', '2026-12-11', '2026-12-10'])
        expect(r.filas.map((f) => f.cobrado)).toEqual(['No', 'No', 'Sí'])
        // El teléfono unificado si se puede; si no, lo que se cargó.
        expect(r.filas.map((f) => f.telefono)).toEqual(['3442475112', 'buscaron', '3442475112'])
    })

    it('un pedido de las 22:00 cuenta en su día de Argentina, no en el siguiente', () => {
        const r = armarReporte({ que: 'pedidos', agrupar: 'dia', ...DICIEMBRE }, [pedido('2026-12-11T01:00:00Z')])
        expect(r.filas[0].desde).toBe('2026-12-10')
    })
})

describe('agrupar', () => {
    const datos = [
        pedido('2026-11-28T15:00:00Z'), // sábado
        pedido('2026-12-01T15:00:00Z'), // martes
        pedido('2026-12-05T15:00:00Z'), // sábado
        pedido('2026-12-06T15:00:00Z'), // domingo: abre semana
        pedido('2026-12-30T15:00:00Z'), // miércoles
    ]
    const agrupado = (agrupar: Agrupacion, desde = '2026-11-01') =>
        armarReporte({ que: 'pedidos', agrupar, desde, hasta: '2026-12-30' }, datos.filter((d) => d.fecha_entrega >= desde))

    it('por mes', () => {
        const r = agrupado('mes')
        expect(r.columnas[0]).toMatchObject({ titulo: 'Mes', tipo: 'mes' })
        expect(r.filas.map((f) => [f.desde, f.pedidos, f.total])).toEqual([
            ['2026-12-01', 4, 40000],
            ['2026-11-01', 1, 10000],
        ])
    })

    it('por semana, de domingo a sábado y recortada al rango pedido', () => {
        expect(agrupado('semana', '2026-12-01').filas.map((f) => [f.desde, f.hasta, f.pedidos])).toEqual([
            ['2026-12-27', '2026-12-30', 1],
            ['2026-12-06', '2026-12-12', 1],
            ['2026-12-01', '2026-12-05', 2],
        ])
    })

    it.each(['dia', 'semana', 'mes'] as const)('por %s: las filas suman los totales', (agrupar) => {
        const r = agrupado(agrupar)
        const suma = (clave: string) => r.filas.reduce((s, f) => s + Number(f[clave]), 0)
        expect(suma('pedidos')).toBe(total(r, 'Pedidos'))
        expect(suma('total')).toBe(total(r, 'Venta total'))
    })
})

describe('clientes', () => {
    const datos = [
        pedido('2026-11-10T15:00:00Z', { telefono: '+54 9 3442 47-5112', direccion: 'Mitre 950' }),
        pedido('2026-12-10T15:00:00Z', { telefono: '475112', direccion: 'mitre  950 ' }),
        pedido('2026-12-12T15:00:00Z', { telefono: '3442 475112', direccion: 'Rivadavia 100' }),
        pedido('2026-12-11T15:00:00Z', { telefono: '611002', precio_total: 90000 }),
        pedido('2026-12-13T15:00:00Z', { telefono: 'buscaron' }),
    ]
    const rango = { desde: '2026-11-01', hasta: '2026-12-30' }

    it('junta las distintas formas de un mismo teléfono y ordena por lo que compraron', () => {
        const r = armarReporte({ que: 'clientes', agrupar: 'nada', ...rango }, datos)
        expect(r.filas.map((f) => f.telefono)).toEqual(['3442611002', '3442475112'])
        expect(r.filas[1]).toMatchObject({
            pedidos: 3,
            total: 30000,
            promedio: 10000,
            primero: '2026-11-10',
            ultimo: '2026-12-12',
            direccion: 'mitre  950',
            direcciones: 2,
        })
    })

    it('deja afuera y avisa los pedidos sin teléfono válido', () => {
        const r = armarReporte({ que: 'clientes', agrupar: 'nada', ...rango }, datos)
        expect(total(r, 'Clientes')).toBe(2)
        expect(total(r, 'Total comprado')).toBe(120000)
        expect(total(r, 'Promedio por cliente')).toBe(60000)
        expect(r.notas).toEqual([expect.stringMatching(/^1 pedido no tiene un teléfono válido/)])
    })

    it('por mes cuenta cada cliente una vez por mes, y avisa que no suma el total', () => {
        const r = armarReporte({ que: 'clientes', agrupar: 'mes', ...rango }, datos)
        expect(r.filas.map((f) => [f.desde, f.clientes, f.pedidos])).toEqual([
            ['2026-12-01', 2, 3],
            ['2026-11-01', 1, 1],
        ])
        expect(r.notas.at(-1)).toMatch(/cuenta en cada uno/)
    })
})

describe('gastos', () => {
    it('suma y promedia', () => {
        const r = armarReporte({ que: 'gastos', agrupar: 'nada', ...DICIEMBRE }, [
            gasto('2026-12-10T15:00:00Z', 1000, 'Bolsas'),
            gasto('2026-12-12T15:00:00Z', 5000),
        ])
        expect(total(r, 'Total gastado')).toBe(6000)
        expect(total(r, 'Promedio por gasto')).toBe(3000)
        expect(r.filas).toEqual([
            { fecha: '2026-12-12', concepto: null, monto: 5000 },
            { fecha: '2026-12-10', concepto: 'Bolsas', monto: 1000 },
        ])
    })
})

describe('sin datos', () => {
    it.each(['pedidos', 'envios', 'clientes', 'gastos'] as const)('%s: ceros y promedio vacío, no NaN', (que) => {
        for (const agrupar of ['nada', 'mes'] as const) {
            const r = armarReporte({ que, agrupar, ...DICIEMBRE }, [])
            expect(r.filas).toEqual([])
            expect(r.totales[0].valor).toBe(0)
            expect(r.totales[2].valor).toBeNull()
        }
    })
})

describe('columnas', () => {
    it.each(['pedidos', 'envios', 'clientes', 'gastos'] as const)('%s: cada columna tiene su dato en la fila', (que) => {
        const datos = que === 'gastos' ? [gasto('2026-12-10T15:00:00Z', 1)] : [pedido('2026-12-10T15:00:00Z')]
        for (const agrupar of ['nada', 'dia', 'semana', 'mes'] as const) {
            const r = armarReporte({ que, agrupar, ...DICIEMBRE }, datos as never)
            expect(Object.keys(r.filas[0]).sort()).toEqual(r.columnas.map((c) => c.clave).sort())
        }
    })
})
