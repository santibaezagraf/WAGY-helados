/**
 * Arma los reportes de /reportes a partir de las filas de la base. Puro: la
 * lectura vive en datos.ts.
 *
 * PARA SUMAR UN REPORTE: agregar su id a TIPOS_DE_PERIODO (consulta.ts), su
 * `Definicion` acá, sus textos en textos.ts y su lectura en datos.ts. La tabla y
 * el Excel no se tocan, porque se arman a partir de las columnas.
 */

import {
    agruparPor,
    col,
    diaAR,
    diasEntre,
    masReciente,
    promedio,
    sumar,
    type Columna,
    type Definicion,
    type Fila,
    type Reporte,
} from './base'
import { CLIENTES, type PedidoDeCliente } from './clientes'
import type { Agrupacion, ConsultaPeriodo, TipoDePeriodo } from './consulta'
import { unificarTelefono } from './telefono'
import { fechaISOAR, inicioMesAR, inicioSemanaAR, instanteAR, partesAR } from '@/lib/zona-horaria'

export type PedidoReporte = {
    id: number
    fecha_entrega: string
    telefono: string
    direccion: string
    aclaracion: string | null
    cantidad_agua: number
    cantidad_crema: number
    precio_total: number | null
    costo_envio: number
    metodo_pago: string
    pagado: boolean | null
    observaciones: string | null
    creado_por_nombre: string | null
}

export type GastoReporte = {
    id: number
    created_at: string
    concepto: string | null
    monto: number
}

export type PendienteReporte = PedidoReporte & { mensaje_enviado: boolean }

/** Las filas que necesita cada reporte. */
export type DatosReporte = {
    pedidos: PedidoReporte[]
    envios: PedidoReporte[]
    clientes: PedidoDeCliente[]
    gastos: GastoReporte[]
    pendientes: PendienteReporte[]
}

// ─── Pedidos ────────────────────────────────────────────────────────────────

const METODOS_PAGO: Record<string, string> = { efectivo: 'Efectivo', transferencia: 'Transferencia' }

const PEDIDOS: Definicion<PedidoReporte> = {
    fecha: (p) => p.fecha_entrega,
    totales: (pedidos) => {
        const venta = sumar(pedidos, (p) => p.precio_total)
        const agua = sumar(pedidos, (p) => p.cantidad_agua)
        const crema = sumar(pedidos, (p) => p.cantidad_crema)
        return [
            { titulo: 'Pedidos', valor: pedidos.length, tipo: 'entero' },
            { titulo: 'Venta total', valor: venta, tipo: 'dinero' },
            { titulo: 'Promedio por pedido', valor: promedio(venta, pedidos.length), tipo: 'dinero' },
            {
                titulo: 'Helados',
                valor: agua + crema,
                tipo: 'entero',
                detalle: `${agua.toLocaleString('es-AR')} de agua + ${crema.toLocaleString('es-AR')} de crema`,
            },
        ]
    },
    detalle: {
        columnas: [
            col('id', 'Pedido', 'codigo', 9),
            col('entrega', 'Entrega', 'fecha', 12),
            col('telefono', 'Teléfono', 'texto', 14),
            col('direccion', 'Dirección', 'texto', 32),
            col('aclaracion', 'Aclaración', 'texto', 28),
            col('agua', 'Agua', 'entero', 9),
            col('crema', 'Crema', 'entero', 9),
            col('total', 'Total', 'dinero', 13),
            col('envio', 'Envío', 'dinero', 12),
            col('pago', 'Pago', 'texto', 14),
            col('cobrado', 'Cobrado', 'texto', 11),
            col('observaciones', 'Observaciones', 'texto', 40),
            col('cargado_por', 'Cargado por', 'texto', 14),
        ],
        filas: (pedidos) =>
            pedidos.map((p) => ({
                id: p.id,
                entrega: diaAR(p.fecha_entrega),
                telefono: unificarTelefono(p.telefono) ?? p.telefono,
                direccion: p.direccion,
                aclaracion: p.aclaracion,
                agua: p.cantidad_agua,
                crema: p.cantidad_crema,
                total: p.precio_total ?? 0,
                envio: p.costo_envio,
                pago: METODOS_PAGO[p.metodo_pago] ?? p.metodo_pago,
                cobrado: p.pagado ? 'Sí' : 'No',
                observaciones: p.observaciones,
                cargado_por: p.creado_por_nombre,
            })),
    },
    grupo: {
        columnas: [
            col('pedidos', 'Pedidos', 'entero', 11),
            col('agua', 'Agua', 'entero', 11),
            col('crema', 'Crema', 'entero', 11),
            col('total', 'Venta total', 'dinero', 16),
            col('promedio', 'Promedio por pedido', 'dinero', 21),
        ],
        fila: (pedidos) => {
            const total = sumar(pedidos, (p) => p.precio_total)
            return {
                pedidos: pedidos.length,
                agua: sumar(pedidos, (p) => p.cantidad_agua),
                crema: sumar(pedidos, (p) => p.cantidad_crema),
                total,
                promedio: promedio(total, pedidos.length),
            }
        },
    },
    porDia: [
        { clave: 'pedidos_dia', titulo: 'Pedidos por día', valor: (pedidos) => pedidos.length },
        {
            clave: 'helados_dia',
            titulo: 'Helados por día',
            valor: (pedidos) => sumar(pedidos, (p) => p.cantidad_agua + p.cantidad_crema),
        },
    ],
}

// ─── Envíos ─────────────────────────────────────────────────────────────────

const ENVIOS: Definicion<PedidoReporte> = {
    // Un envío en $0 es un retiro o un costo que nadie cargó: contarlo bajaría el
    // promedio. Mismo criterio que "cantidad de envíos" en obtener_balance.
    seleccionar: (pedidos) => {
        const items = pedidos.filter((p) => p.costo_envio > 0)
        const sinCosto = pedidos.length - items.length
        const notas =
            sinCosto === 0
                ? []
                : [
                      sinCosto === 1
                          ? '1 pedido enviado tiene el envío en $0 (retiro o costo sin cargar) y no entra en la cuenta.'
                          : `${sinCosto} pedidos enviados tienen el envío en $0 (retiros o costos sin cargar) y no entran en la cuenta.`,
                  ]
        return { items, notas }
    },
    fecha: (p) => p.fecha_entrega,
    totales: (envios) => {
        const costo = sumar(envios, (p) => p.costo_envio)
        return [
            { titulo: 'Envíos', valor: envios.length, tipo: 'entero' },
            { titulo: 'Costo total', valor: costo, tipo: 'dinero' },
            { titulo: 'Promedio por envío', valor: promedio(costo, envios.length), tipo: 'dinero' },
        ]
    },
    detalle: {
        columnas: [
            col('id', 'Pedido', 'codigo', 9),
            col('entrega', 'Entrega', 'fecha', 12),
            col('direccion', 'Dirección', 'texto', 32),
            col('aclaracion', 'Aclaración', 'texto', 28),
            col('helados', 'Helados', 'entero', 11),
            col('total', 'Total del pedido', 'dinero', 17),
            col('envio', 'Costo de envío', 'dinero', 16),
        ],
        filas: (envios) =>
            envios.map((p) => ({
                id: p.id,
                entrega: diaAR(p.fecha_entrega),
                direccion: p.direccion,
                aclaracion: p.aclaracion,
                helados: p.cantidad_agua + p.cantidad_crema,
                total: p.precio_total ?? 0,
                envio: p.costo_envio,
            })),
    },
    grupo: {
        columnas: [
            col('envios', 'Envíos', 'entero', 11),
            col('costo', 'Costo total', 'dinero', 16),
            col('promedio', 'Promedio por envío', 'dinero', 20),
        ],
        fila: (envios) => {
            const costo = sumar(envios, (p) => p.costo_envio)
            return { envios: envios.length, costo, promedio: promedio(costo, envios.length) }
        },
    },
    porDia: [{ clave: 'envios_dia', titulo: 'Envíos por día', valor: (envios) => envios.length }],
}

// ─── Gastos ─────────────────────────────────────────────────────────────────

const GASTOS: Definicion<GastoReporte> = {
    fecha: (g) => g.created_at,
    totales: (gastos) => {
        const total = sumar(gastos, (g) => g.monto)
        return [
            { titulo: 'Gastos', valor: gastos.length, tipo: 'entero' },
            { titulo: 'Total gastado', valor: total, tipo: 'dinero' },
            { titulo: 'Promedio por gasto', valor: promedio(total, gastos.length), tipo: 'dinero' },
        ]
    },
    detalle: {
        columnas: [
            col('fecha', 'Fecha', 'fecha', 12),
            col('concepto', 'Concepto', 'texto', 44),
            col('monto', 'Monto', 'dinero', 14),
        ],
        filas: (gastos) => gastos.map((g) => ({ fecha: diaAR(g.created_at), concepto: g.concepto, monto: g.monto })),
    },
    grupo: {
        columnas: [
            col('gastos', 'Gastos', 'entero', 11),
            col('total', 'Total gastado', 'dinero', 16),
            col('promedio', 'Promedio por gasto', 'dinero', 20),
        ],
        fila: (gastos) => {
            const total = sumar(gastos, (g) => g.monto)
            return { gastos: gastos.length, total, promedio: promedio(total, gastos.length) }
        },
    },
    porDia: [{ clave: 'gastos_dia', titulo: 'Gastos por día', valor: (gastos) => gastos.length }],
}

// ─── Quedaron pendientes ────────────────────────────────────────────────────

/**
 * Pedidos con la entrega ya pasada que siguen en 'pendiente': si se entregaron y
 * nadie los marcó, esa plata falta en Balances y en los demás reportes.
 */
const PENDIENTES: Definicion<PendienteReporte> = {
    // Llegan todos, de cualquier fecha: lo que se olvidó hace meses no aparece en el
    // período que uno está mirando, y sin el aviso nadie iría a buscarlo.
    seleccionar: (pedidos, { consulta }) => {
        const items = pedidos.filter((p) => {
            const dia = diaAR(p.fecha_entrega)
            return dia >= consulta.desde && dia <= consulta.hasta
        })
        const afuera = pedidos.length - items.length
        const notas =
            afuera === 0
                ? []
                : [
                      afuera === 1
                          ? 'Hay 1 pedido más en esta situación fuera del período elegido.'
                          : `Hay ${afuera} pedidos más en esta situación fuera del período elegido.`,
                  ]
        return { items, notas }
    },
    fecha: (p) => p.fecha_entrega,
    totales: (pedidos) => [
        { titulo: 'Pedidos', valor: pedidos.length, tipo: 'entero' },
        { titulo: 'Total', valor: sumar(pedidos, (p) => p.precio_total), tipo: 'dinero' },
        {
            titulo: 'Con mensaje al repartidor',
            valor: pedidos.filter((p) => p.mensaje_enviado).length,
            tipo: 'entero',
            detalle: 'Lo más probable es que hayan salido y nadie los marcara',
        },
    ],
    detalle: {
        columnas: [
            col('id', 'Pedido', 'codigo', 9),
            col('entrega', 'Entrega', 'fecha', 12),
            col('atraso', 'Días de atraso', 'entero', 16),
            col('mensaje', 'Mensaje al repartidor', 'texto', 23),
            col('telefono', 'Teléfono', 'texto', 14),
            col('direccion', 'Dirección', 'texto', 32),
            col('aclaracion', 'Aclaración', 'texto', 28),
            col('agua', 'Agua', 'entero', 9),
            col('crema', 'Crema', 'entero', 9),
            col('total', 'Total', 'dinero', 13),
            col('pago', 'Pago', 'texto', 14),
            col('cobrado', 'Cobrado', 'texto', 11),
            col('cargado_por', 'Cargado por', 'texto', 14),
        ],
        filas: (pedidos, { hoy }) =>
            pedidos.map((p) => ({
                id: p.id,
                entrega: diaAR(p.fecha_entrega),
                atraso: diasEntre(diaAR(p.fecha_entrega), hoy),
                mensaje: p.mensaje_enviado ? 'Sí' : 'No',
                telefono: unificarTelefono(p.telefono) ?? p.telefono,
                direccion: p.direccion,
                aclaracion: p.aclaracion,
                agua: p.cantidad_agua,
                crema: p.cantidad_crema,
                total: p.precio_total ?? 0,
                pago: METODOS_PAGO[p.metodo_pago] ?? p.metodo_pago,
                cobrado: p.pagado ? 'Sí' : 'No',
                cargado_por: p.creado_por_nombre,
            })),
    },
    grupo: {
        columnas: [
            col('pedidos', 'Pedidos', 'entero', 11),
            col('mensaje', 'Con mensaje al repartidor', 'entero', 27),
            col('total', 'Total', 'dinero', 16),
        ],
        fila: (pedidos) => ({
            pedidos: pedidos.length,
            mensaje: pedidos.filter((p) => p.mensaje_enviado).length,
            total: sumar(pedidos, (p) => p.precio_total),
        }),
    },
    porDia: [{ clave: 'pedidos_dia', titulo: 'Pedidos por día', valor: (pedidos) => pedidos.length }],
}

const DEFINICIONES: { [T in TipoDePeriodo]: Definicion<DatosReporte[T][number]> } = {
    pedidos: PEDIDOS,
    envios: ENVIOS,
    clientes: CLIENTES,
    gastos: GASTOS,
    pendientes: PENDIENTES,
}

// ─── Armado ─────────────────────────────────────────────────────────────────

type Periodo = Exclude<Agrupacion, 'nada' | 'dia_semana'>

/** Primer día (AR) del período al que pertenece un instante. La semana abre el domingo, como en todo el sistema. */
function inicioDePeriodo(iso: string, agrupar: Periodo): string {
    const fecha = new Date(iso)
    if (agrupar === 'semana') return fechaISOAR(inicioSemanaAR(fecha))
    if (agrupar === 'mes') return fechaISOAR(inicioMesAR(fecha))
    return fechaISOAR(fecha)
}

const COLUMNAS_PERIODO: Record<Periodo, Columna[]> = {
    dia: [col('desde', 'Día', 'fecha', 12)],
    semana: [col('desde', 'Desde', 'fecha', 12), col('hasta', 'Hasta', 'fecha', 12)],
    mes: [col('desde', 'Mes', 'mes', 18)],
}

/**
 * Columnas del período. Las semanas de las puntas se recortan al rango pedido: si
 * se pidió desde el martes 1/12, la primera fila dice "1/12 al 5/12" y no "29/11",
 * porque los pedidos del 29 y el 30 no están contados.
 */
function filaDePeriodo(inicio: string, agrupar: Periodo, { desde, hasta }: ConsultaPeriodo): Fila {
    if (agrupar !== 'semana') return { desde: inicio }
    const [anio, mes, dia] = inicio.split('-').map(Number)
    const fin = fechaISOAR(instanteAR(anio, mes, dia + 6))
    return { desde: inicio < desde ? desde : inicio, hasta: fin > hasta ? hasta : fin }
}

const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

type Tabla = { columnas: Columna[]; filas: Fila[]; notas: string[] }

/**
 * Una fila por día de la semana. El promedio divide por los días que tuvieron
 * datos: un feriado o un sábado cerrado no lo baja.
 */
function porDiaDeSemana<T>({ fecha, grupo, porDia }: Definicion<T>, items: T[]): Tabla {
    const grupos = agruparPor(items, (item) => String(partesAR(new Date(fecha(item))).diaSemana))
    return {
        columnas: [
            col('dia', 'Día', 'texto', 12),
            col('dias', 'Días contados', 'entero', 15),
            ...porDia.map((p) => col(p.clave, p.titulo, 'decimal', 17)),
            ...grupo.columnas,
        ],
        filas: DIAS_SEMANA.flatMap((dia, i) => {
            const suyos = grupos.get(String(i))
            if (!suyos) return []
            const dias = new Set(suyos.map((item) => diaAR(fecha(item)))).size
            return {
                dia,
                dias,
                ...Object.fromEntries(porDia.map((p) => [p.clave, p.valor(suyos) / dias])),
                ...grupo.fila(suyos),
            }
        }),
        notas: ['El promedio por día divide por los días que tuvieron algo cargado: los días cerrados no lo bajan.'],
    }
}

function porPeriodo<T>({ fecha, grupo }: Definicion<T>, items: T[], agrupar: Periodo, consulta: ConsultaPeriodo): Tabla {
    const grupos = agruparPor(items, (item) => inicioDePeriodo(fecha(item), agrupar))
    return {
        columnas: [...COLUMNAS_PERIODO[agrupar], ...grupo.columnas],
        // `items` va del más nuevo al más viejo, y el Map conserva ese orden.
        filas: [...grupos].map(([inicio, suyos]) => ({
            ...filaDePeriodo(inicio, agrupar, consulta),
            ...grupo.fila(suyos),
        })),
        notas: [],
    }
}

export function armarReporte<T extends TipoDePeriodo>(
    consulta: ConsultaPeriodo & { que: T },
    datos: DatosReporte[T],
    hoy: string,
): Reporte {
    type Item = DatosReporte[T][number]
    const definicion = DEFINICIONES[consulta.que] as unknown as Definicion<Item>
    const contexto = { consulta, hoy }
    const { items, notas } = definicion.seleccionar?.(datos, contexto) ?? { items: datos as Item[], notas: [] }

    const ordenados = items
        .map((item) => ({ item, fecha: definicion.fecha(item), id: item.id }))
        .sort(masReciente)
        .map(({ item }) => item)

    const totales = definicion.totales(ordenados)
    const { agrupar } = consulta

    if (agrupar === 'nada') {
        const { columnas, filas } = definicion.detalle
        return { columnas, filas: filas(ordenados, contexto), totales, notas }
    }

    const tabla =
        agrupar === 'dia_semana'
            ? porDiaDeSemana(definicion, ordenados)
            : porPeriodo(definicion, ordenados, agrupar, consulta)
    return {
        columnas: tabla.columnas,
        filas: tabla.filas,
        totales,
        notas: [...notas, ...tabla.notas, ...(definicion.grupo.notas ?? [])],
    }
}
