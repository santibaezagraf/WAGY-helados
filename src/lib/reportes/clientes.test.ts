import { describe, expect, it } from 'vitest'
import { armarInactivos, conHistoria, type CompraDeInactivo } from './clientes'
import type { Agrupacion, ConsultaInactivos } from './consulta'
import { armarReporte, type PedidoReporte } from './reporte'

const HOY = '2026-12-30'

let id = 0
const pedido = (fecha: string, telefono: string, precio_total = 1000): PedidoReporte => ({
    id: ++id,
    fecha_entrega: `${fecha}T15:00:00+00:00`,
    telefono,
    direccion: 'Mitre 950',
    aclaracion: null,
    cantidad_agua: 10,
    cantidad_crema: 0,
    precio_total,
    costo_envio: 0,
    metodo_pago: 'efectivo',
    pagado: true,
    observaciones: null,
    creado_por_nombre: null,
})

describe('clientes nuevos', () => {
    const ANA = '3442475112'
    const BETO = '3442611002'
    const CARO = '3442500100'
    // Ana compró antes del rango (cargada con otro formato); Beto y Caro, recién adentro.
    const anteriores = [pedido('2026-10-05', '475112'), pedido('2026-10-20', ANA)]
    const pedidos = [
        pedido('2026-11-10', ANA, 5000),
        pedido('2026-11-12', BETO, 1000),
        pedido('2026-11-25', BETO, 2000),
        pedido('2026-12-05', BETO, 4000),
        pedido('2026-12-06', CARO, 8000),
    ]
    const reporte = (agrupar: Agrupacion) =>
        armarReporte(
            { que: 'clientes', agrupar, desde: '2026-11-01', hasta: HOY },
            conHistoria(pedidos, anteriores),
            HOY,
        )

    it('nuevo es el que no había comprado nunca antes, sin importar cómo se cargó el teléfono', () => {
        expect(reporte('nada').filas.map((f) => [f.telefono, f.nuevo, f.cliente_desde])).toEqual([
            [CARO, 'Sí', '2026-12-06'],
            [BETO, 'Sí', '2026-11-12'],
            [ANA, 'No', '2026-10-05'],
        ])
    })

    it('por mes: es nuevo solo en el mes de su primera compra', () => {
        const filas = reporte('mes').filas
        expect(filas.map((f) => [f.desde, f.clientes, f.nuevos, f.vuelven, f.total_nuevos])).toEqual([
            ['2026-12-01', 2, 1, 1, 8000],
            ['2026-11-01', 2, 1, 1, 3000],
        ])
    })

    it.each(['dia', 'semana', 'mes', 'dia_semana'] as const)('por %s: los nuevos de las filas suman el total', (agrupar) => {
        const r = reporte(agrupar)
        expect(r.filas.reduce((s, f) => s + Number(f.nuevos), 0)).toBe(2)
        expect(r.totales[0]).toMatchObject({ valor: 3, detalle: 'Nuevos: 2 · Ya habían comprado: 1' })
    })

    it('dos pedidos el mismo instante: uno solo es la primera compra', () => {
        const dobles = [pedido('2026-12-10', CARO), pedido('2026-12-10', CARO)]
        expect(conHistoria(dobles, []).map((p) => p.es_primera)).toEqual([true, false])
    })

    it('un teléfono que no sirve no es cliente de nadie', () => {
        expect(conHistoria([pedido('2026-12-10', 'buscaron')], [])).toEqual([
            expect.objectContaining({ cliente_desde: null, es_primera: false }),
        ])
    })
})

describe('dejaron de comprar', () => {
    const compra = (fecha: string, telefono: string, datos: Partial<CompraDeInactivo> = {}): CompraDeInactivo => ({
        ...pedido(fecha, telefono),
        estado: 'enviado',
        ...datos,
    })
    const inactivos = (compras: CompraDeInactivo[], filtro: Partial<ConsultaInactivos> = {}) =>
        armarInactivos({ que: 'inactivos', minPedidos: 2, minDias: 30, ...filtro }, compras, HOY)

    it('cuenta desde la última compra, y el límite de días está incluido', () => {
        const compras = [
            compra('2026-10-01', '3442111222'),
            compra('2026-11-30', '3442111222'), // justo 30 días
            compra('2026-10-01', '3442333444'),
            compra('2026-12-01', '3442333444'), // 29 días
        ]
        expect(inactivos(compras).filas).toEqual([
            {
                telefono: '3442111222',
                whatsapp: '3442111222',
                ultima: '2026-11-30',
                dias: 30,
                pedidos: 2,
                total: 2000,
                promedio: 1000,
                cliente_desde: '2026-10-01',
                direccion: 'Mitre 950',
            },
        ])
        expect(inactivos(compras, { minDias: 15 }).filas).toHaveLength(2)
    })

    it('con un pedido en curso o programado no aparece, aunque haga mucho del último enviado', () => {
        const viejas = [compra('2026-10-01', '3442111222'), compra('2026-10-08', '3442111222')]
        expect(inactivos(viejas).filas).toHaveLength(1)
        for (const fecha of [HOY, '2027-01-03']) {
            expect(inactivos([...viejas, compra(fecha, '3442111222', { estado: 'pendiente' })]).filas).toEqual([])
        }
    })

    it('un pendiente no cuenta como pedido hecho ni suma plata', () => {
        const compras = [
            compra('2026-10-01', '3442111222'),
            compra('2026-10-08', '3442111222', { estado: 'pendiente', precio_total: 9000 }),
        ]
        expect(inactivos(compras).filas).toEqual([])
        expect(inactivos(compras, { minPedidos: 1 }).filas[0]).toMatchObject({ pedidos: 1, total: 1000, ultima: '2026-10-08' })
    })

    it('ordena por lo que compraron, suma los totales y avisa lo que quedó afuera', () => {
        const r = inactivos(
            [
                compra('2026-10-01', '3442111222'),
                compra('2026-10-01', '3442333444', { precio_total: 5000 }),
                compra('2026-10-01', 'buscaron'),
            ],
            { minPedidos: 1 },
        )
        expect(r.filas.map((f) => f.telefono)).toEqual(['3442333444', '3442111222'])
        expect(r.totales.map((t) => t.valor)).toEqual([2, 6000, 3000])
        expect(r.notas).toEqual([
            'Los días sin comprar están contados al 30/12/2026.',
            expect.stringMatching(/^1 pedido \(por \$1\.000\) no tiene un teléfono válido/),
        ])
    })

    it('sin nadie que cumpla: ceros y promedio vacío', () => {
        expect(inactivos([]).totales.map((t) => t.valor)).toEqual([0, 0, null])
    })
})
