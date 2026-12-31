/**
 * Los dos reportes de clientes: quiénes compraron en un período (y cuáles son
 * nuevos), y quiénes compraban y dejaron de hacerlo. Puro.
 *
 * Un cliente es un teléfono unificado (ver telefono.ts).
 */

import { agruparPor, col, diaAR, diasEntre, masReciente, promedio, sumar, type Definicion, type Reporte } from './base'
import type { ConsultaInactivos } from './consulta'
import { unificarTelefono } from './telefono'
import { textoFecha, textoValor } from './textos'

/** Lo mínimo de un pedido para saber quién compró y cuándo. */
export type Compra = {
    id: number
    fecha_entrega: string
    telefono: string
}

export type PedidoDeCliente = Compra & {
    direccion: string
    cantidad_agua: number
    cantidad_crema: number
    precio_total: number | null
    /** Día de la primera compra de ese teléfono en toda la historia. null si el teléfono no sirve. */
    cliente_desde: string | null
    /** Este pedido ES esa primera compra. */
    es_primera: boolean
}

/** Marca qué pedidos son la primera compra de su cliente. `anteriores` son los de antes del rango. */
export function conHistoria<T extends Compra>(
    pedidos: T[],
    anteriores: Compra[],
): (T & Pick<PedidoDeCliente, 'cliente_desde' | 'es_primera'>)[] {
    const primeras = new Map<string, { fecha: string; id: number }>()
    for (const { id, fecha_entrega: fecha, telefono } of [...anteriores, ...pedidos]) {
        const cliente = unificarTelefono(telefono)
        if (!cliente) continue
        const primera = primeras.get(cliente)
        if (!primera || masReciente(primera, { fecha, id }) < 0) primeras.set(cliente, { fecha, id })
    }
    return pedidos.map((p) => {
        const primera = primeras.get(unificarTelefono(p.telefono) ?? '')
        return { ...p, cliente_desde: primera ? diaAR(primera.fecha) : null, es_primera: primera?.id === p.id }
    })
}

/** Aparta los pedidos que no se pueden asignar a nadie, y avisa cuánto suman: suele haber clientes grandes ahí. */
function conTelefono<T extends Compra & { precio_total: number | null }>(pedidos: T[]): { items: T[]; notas: string[] } {
    const sirve = (p: T) => unificarTelefono(p.telefono) !== null
    const items = pedidos.filter(sirve)
    const afuera = pedidos.filter((p) => !sirve(p))
    if (afuera.length === 0) return { items, notas: [] }
    const monto = textoValor(sumar(afuera, (p) => p.precio_total), 'dinero')
    return {
        items,
        notas: [
            afuera.length === 1
                ? `1 pedido (por ${monto}) no tiene un teléfono válido y no se puede asignar a un cliente: queda afuera.`
                : `${textoValor(afuera.length, 'entero')} pedidos (por ${monto}) no tienen un teléfono válido y no se pueden asignar a un cliente: quedan afuera.`,
        ],
    }
}

/** Solo se usa con pedidos que ya pasaron `conTelefono`. */
const porCliente = <T extends Compra>(pedidos: T[]) => agruparPor(pedidos, (p) => unificarTelefono(p.telefono)!)

/** La dirección que más se repite (en empate, la más reciente) y cuántas distintas hay. */
function direcciones(pedidos: { direccion: string }[]): { masUsada: string | null; distintas: number } {
    const grupos = agruparPor(
        pedidos.filter((p) => p.direccion.trim() !== ''),
        (p) => p.direccion.trim().toLowerCase().replace(/\s+/g, ' '),
    )
    // `pedidos` viene del más nuevo al más viejo: con `>` estricto, el empate lo
    // gana la que se usó último, y [0] es la forma en que se cargó la última vez.
    let mejor: { direccion: string }[] = []
    for (const grupo of grupos.values()) if (grupo.length > mejor.length) mejor = grupo
    return { masUsada: mejor[0]?.direccion.trim() ?? null, distintas: grupos.size }
}

/**
 * Nuevo = su primera compra de toda la historia está entre estos pedidos. Como esa
 * compra cae en una sola fila de cualquier agrupación, los nuevos de las filas
 * suman los del total.
 */
function resumir(pedidos: PedidoDeCliente[]) {
    const clientes = [...porCliente(pedidos).values()]
    const nuevos = clientes.filter((suyos) => suyos.some((p) => p.es_primera))
    const total = sumar(pedidos, (p) => p.precio_total)
    return {
        clientes: clientes.length,
        nuevos: nuevos.length,
        vuelven: clientes.length - nuevos.length,
        total,
        total_nuevos: sumar(nuevos.flat(), (p) => p.precio_total),
        promedio: promedio(total, clientes.length),
    }
}

export const CLIENTES: Definicion<PedidoDeCliente> = {
    seleccionar: conTelefono,
    fecha: (p) => p.fecha_entrega,
    totales: (pedidos) => {
        const r = resumir(pedidos)
        return [
            {
                titulo: 'Clientes',
                valor: r.clientes,
                tipo: 'entero',
                detalle: `Nuevos: ${textoValor(r.nuevos, 'entero')} · Ya habían comprado: ${textoValor(r.vuelven, 'entero')}`,
            },
            {
                titulo: 'Total comprado',
                valor: r.total,
                tipo: 'dinero',
                detalle: `De los nuevos: ${textoValor(r.total_nuevos, 'dinero')}`,
            },
            { titulo: 'Promedio por cliente', valor: r.promedio, tipo: 'dinero' },
        ]
    },
    detalle: {
        columnas: [
            col('telefono', 'Teléfono', 'texto', 14),
            col('nuevo', 'Nuevo', 'texto', 10),
            col('cliente_desde', 'Primera compra', 'fecha', 17),
            col('ultimo', 'Último pedido', 'fecha', 15),
            col('pedidos', 'Pedidos', 'entero', 11),
            col('agua', 'Agua', 'entero', 9),
            col('crema', 'Crema', 'entero', 9),
            col('total', 'Total comprado', 'dinero', 17),
            col('promedio', 'Promedio por pedido', 'dinero', 21),
            col('direccion', 'Dirección más usada', 'texto', 32),
            col('direcciones', 'Direcciones distintas', 'entero', 21),
        ],
        filas: (pedidos) =>
            [...porCliente(pedidos)]
                .map(([telefono, suyos]) => {
                    const total = sumar(suyos, (p) => p.precio_total)
                    const { masUsada, distintas } = direcciones(suyos)
                    return {
                        telefono,
                        nuevo: suyos.some((p) => p.es_primera) ? 'Sí' : 'No',
                        cliente_desde: suyos[0].cliente_desde,
                        ultimo: diaAR(suyos[0].fecha_entrega),
                        pedidos: suyos.length,
                        agua: sumar(suyos, (p) => p.cantidad_agua),
                        crema: sumar(suyos, (p) => p.cantidad_crema),
                        total,
                        promedio: promedio(total, suyos.length),
                        direccion: masUsada,
                        direcciones: distintas,
                    }
                })
                .sort((a, b) => b.total - a.total || b.pedidos - a.pedidos),
    },
    grupo: {
        columnas: [
            col('clientes', 'Clientes', 'entero', 11),
            col('nuevos', 'Nuevos', 'entero', 11),
            col('vuelven', 'Ya habían comprado', 'entero', 21),
            col('pedidos', 'Pedidos', 'entero', 11),
            col('total', 'Total comprado', 'dinero', 17),
            col('total_nuevos', 'De los nuevos', 'dinero', 16),
            col('promedio', 'Promedio por cliente', 'dinero', 21),
        ],
        fila: (pedidos) => ({ ...resumir(pedidos), pedidos: pedidos.length }),
        notas: ['Un cliente que aparece en más de una fila cuenta en cada una, así que la columna Clientes puede sumar más que el total. Los nuevos cuentan una sola vez.'],
    },
    porDia: [{ clave: 'pedidos_dia', titulo: 'Pedidos por día', valor: (pedidos) => pedidos.length }],
}

// ─── Dejaron de comprar ─────────────────────────────────────────────────────

/** Un pedido enviado o pendiente. */
export type CompraDeInactivo = Compra & {
    estado: string
    direccion: string
    precio_total: number | null
}

/**
 * La cantidad y la plata cuentan los pedidos enviados, como en Clientes. Pero para
 * saber cuándo compró por última vez también valen los pendientes: si no, alguien
 * con un pedido en curso aparecería como que dejó de comprar.
 */
export function armarInactivos(
    { minPedidos, minDias }: ConsultaInactivos,
    compras: CompraDeInactivo[],
    hoy: string,
): Reporte {
    const { items, notas } = conTelefono(compras)
    const ordenadas = items
        .map((item) => ({ item, fecha: item.fecha_entrega, id: item.id }))
        .sort(masReciente)
        .map(({ item }) => item)

    const filas = [...porCliente(ordenadas)]
        .map(([telefono, suyas]) => {
            const enviadas = suyas.filter((c) => c.estado === 'enviado')
            const ultima = diaAR(suyas[0].fecha_entrega)
            const total = sumar(enviadas, (c) => c.precio_total)
            return {
                telefono,
                whatsapp: telefono,
                ultima,
                dias: diasEntre(ultima, hoy),
                pedidos: enviadas.length,
                total,
                promedio: promedio(total, enviadas.length),
                cliente_desde: diaAR(suyas[suyas.length - 1].fecha_entrega),
                direccion: direcciones(suyas).masUsada,
            }
        })
        .filter((c) => c.pedidos >= minPedidos && c.dias >= minDias)
        .sort((a, b) => b.total - a.total || b.pedidos - a.pedidos)

    const total = sumar(filas, (c) => c.total)
    return {
        columnas: [
            col('telefono', 'Teléfono', 'texto', 14),
            col('whatsapp', 'WhatsApp', 'whatsapp', 14),
            col('ultima', 'Última compra', 'fecha', 16),
            col('dias', 'Días sin comprar', 'entero', 18),
            col('pedidos', 'Pedidos', 'entero', 11),
            col('total', 'Total comprado', 'dinero', 17),
            col('promedio', 'Promedio por pedido', 'dinero', 21),
            col('cliente_desde', 'Primera compra', 'fecha', 17),
            col('direccion', 'Dirección más usada', 'texto', 32),
        ],
        filas,
        totales: [
            { titulo: 'Clientes', valor: filas.length, tipo: 'entero' },
            { titulo: 'Total que compraron', valor: total, tipo: 'dinero' },
            { titulo: 'Promedio por cliente', valor: promedio(total, filas.length), tipo: 'dinero' },
        ],
        notas: [`Los días sin comprar están contados al ${textoFecha(hoy)}.`, ...notas],
    }
}
