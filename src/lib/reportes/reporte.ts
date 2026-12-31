/**
 * Arma los reportes de /reportes a partir de las filas de la base. Puro: la
 * lectura vive en datos.ts.
 *
 * La pantalla y el Excel dibujan el MISMO `Reporte`, así que no pueden mostrar
 * números distintos.
 *
 * PARA SUMAR UN REPORTE: agregar su id a TIPOS_REPORTE (consulta.ts), su
 * `Definicion` acá y su lectura en datos.ts. La pantalla y el Excel no se tocan,
 * porque se arman a partir de las columnas.
 */

import type { Agrupacion, ConsultaReporte, TipoReporte } from './consulta'
import { unificarTelefono } from './telefono'
import { fechaISOAR, inicioMesAR, inicioSemanaAR, instanteAR } from '@/lib/zona-horaria'

/** 'codigo' es un número que identifica (el de pedido): va sin punto de miles. */
export type TipoValor = 'texto' | 'codigo' | 'entero' | 'dinero' | 'fecha' | 'mes'

/** Columnas que se alinean a la derecha. */
export const esNumero = (tipo: TipoValor) => tipo === 'codigo' || tipo === 'entero' || tipo === 'dinero'

export type Columna = {
    clave: string
    titulo: string
    /** Las fechas viajan como `YYYY-MM-DD` (día AR); un 'mes', como su día 1. */
    tipo: TipoValor
    /** Ancho en el Excel, en caracteres. */
    ancho: number
}

export type Fila = Record<string, string | number | null>

export type Total = {
    titulo: string
    /** null = no se puede calcular (promedio de cero elementos). */
    valor: number | null
    tipo: 'entero' | 'dinero'
    detalle?: string
}

export type Reporte = {
    columnas: Columna[]
    filas: Fila[]
    totales: Total[]
    /** Aclaraciones sobre qué quedó afuera de los números. */
    notas: string[]
}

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

/** Lo que necesita cada reporte. Pedidos, envíos y clientes salen de los mismos pedidos. */
export type DatosReporte = {
    pedidos: PedidoReporte[]
    envios: PedidoReporte[]
    clientes: PedidoReporte[]
    gastos: GastoReporte[]
}

type Definicion<T> = {
    /** Qué entra en el reporte, y qué hay que avisar de lo que queda afuera. */
    seleccionar?: (datos: T[]) => { items: T[]; notas: string[] }
    fecha: (item: T) => string
    totales: (items: T[]) => Total[]
    /** Sin agrupar. */
    detalle: { columnas: Columna[]; filas: (items: T[]) => Fila[] }
    /** Agrupado por período: una fila por grupo (la columna del período se agrega sola). */
    grupo: { columnas: Columna[]; fila: (items: T[]) => Fila; notas?: string[] }
}

const sumar = <T>(items: T[], valor: (item: T) => number | null) =>
    items.reduce((total, item) => total + (valor(item) ?? 0), 0)

const promedio = (total: number, cantidad: number) => (cantidad === 0 ? null : total / cantidad)

const diaAR = (iso: string) => fechaISOAR(new Date(iso))

const col = (clave: string, titulo: string, tipo: TipoValor, ancho = 14): Columna => ({ clave, titulo, tipo, ancho })

const masReciente = (a: { fecha: string; id: number }, b: { fecha: string; id: number }) =>
    b.fecha.localeCompare(a.fecha) || b.id - a.id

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
}

// ─── Clientes ───────────────────────────────────────────────────────────────

function agruparPor<T>(items: T[], clave: (item: T) => string): Map<string, T[]> {
    const grupos = new Map<string, T[]>()
    for (const item of items) {
        const k = clave(item)
        const grupo = grupos.get(k)
        if (grupo) grupo.push(item)
        else grupos.set(k, [item])
    }
    return grupos
}

/** Solo se usa con pedidos que ya pasaron `seleccionar`: el teléfono es válido. */
const porCliente = (pedidos: PedidoReporte[]) => agruparPor(pedidos, (p) => unificarTelefono(p.telefono)!)

/** La dirección que más se repite (en empate, la más reciente) y cuántas distintas hay. */
function direcciones(pedidos: PedidoReporte[]): { masUsada: string | null; distintas: number } {
    const grupos = agruparPor(
        pedidos.filter((p) => p.direccion.trim() !== ''),
        (p) => p.direccion.trim().toLowerCase().replace(/\s+/g, ' '),
    )
    // `pedidos` viene del más nuevo al más viejo: con `>` estricto, el empate lo
    // gana la que se usó último, y [0] es la forma en que se cargó la última vez.
    let mejor: PedidoReporte[] = []
    for (const grupo of grupos.values()) if (grupo.length > mejor.length) mejor = grupo
    return { masUsada: mejor[0]?.direccion.trim() ?? null, distintas: grupos.size }
}

const CLIENTES: Definicion<PedidoReporte> = {
    seleccionar: (pedidos) => {
        const items = pedidos.filter((p) => unificarTelefono(p.telefono) !== null)
        const afuera = pedidos.length - items.length
        const notas =
            afuera === 0
                ? []
                : [
                      afuera === 1
                          ? '1 pedido no tiene un teléfono válido y no se puede asignar a un cliente: queda afuera.'
                          : `${afuera} pedidos no tienen un teléfono válido y no se pueden asignar a un cliente: quedan afuera.`,
                  ]
        return { items, notas }
    },
    fecha: (p) => p.fecha_entrega,
    totales: (pedidos) => {
        const clientes = porCliente(pedidos).size
        const total = sumar(pedidos, (p) => p.precio_total)
        return [
            { titulo: 'Clientes', valor: clientes, tipo: 'entero' },
            { titulo: 'Total comprado', valor: total, tipo: 'dinero' },
            { titulo: 'Promedio por cliente', valor: promedio(total, clientes), tipo: 'dinero' },
        ]
    },
    detalle: {
        columnas: [
            col('telefono', 'Teléfono', 'texto', 14),
            col('pedidos', 'Pedidos', 'entero', 11),
            col('agua', 'Agua', 'entero', 9),
            col('crema', 'Crema', 'entero', 9),
            col('total', 'Total comprado', 'dinero', 17),
            col('promedio', 'Promedio por pedido', 'dinero', 21),
            col('primero', 'Primer pedido', 'fecha', 15),
            col('ultimo', 'Último pedido', 'fecha', 15),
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
                        pedidos: suyos.length,
                        agua: sumar(suyos, (p) => p.cantidad_agua),
                        crema: sumar(suyos, (p) => p.cantidad_crema),
                        total,
                        promedio: promedio(total, suyos.length),
                        // Del más nuevo al más viejo (ver armarReporte).
                        primero: diaAR(suyos[suyos.length - 1].fecha_entrega),
                        ultimo: diaAR(suyos[0].fecha_entrega),
                        direccion: masUsada,
                        direcciones: distintas,
                    }
                })
                .sort((a, b) => b.total - a.total || b.pedidos - a.pedidos),
    },
    grupo: {
        columnas: [
            col('clientes', 'Clientes', 'entero', 11),
            col('pedidos', 'Pedidos', 'entero', 11),
            col('total', 'Total comprado', 'dinero', 17),
            col('promedio', 'Promedio por cliente', 'dinero', 21),
        ],
        fila: (pedidos) => {
            const clientes = porCliente(pedidos).size
            const total = sumar(pedidos, (p) => p.precio_total)
            return { clientes, pedidos: pedidos.length, total, promedio: promedio(total, clientes) }
        },
        notas: ['Un cliente que compró en más de un período cuenta en cada uno, así que la columna Clientes puede sumar más que el total.'],
    },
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
}

const DEFINICIONES: { [T in TipoReporte]: Definicion<DatosReporte[T][number]> } = {
    pedidos: PEDIDOS,
    envios: ENVIOS,
    clientes: CLIENTES,
    gastos: GASTOS,
}

// ─── Armado ─────────────────────────────────────────────────────────────────

type Periodo = Exclude<Agrupacion, 'nada'>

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
function filaDePeriodo(inicio: string, { agrupar, desde, hasta }: ConsultaReporte): Fila {
    if (agrupar !== 'semana') return { desde: inicio }
    const [anio, mes, dia] = inicio.split('-').map(Number)
    const fin = fechaISOAR(instanteAR(anio, mes, dia + 6))
    return { desde: inicio < desde ? desde : inicio, hasta: fin > hasta ? hasta : fin }
}

export function armarReporte<T extends TipoReporte>(
    consulta: ConsultaReporte & { que: T },
    datos: DatosReporte[T],
): Reporte {
    const definicion = DEFINICIONES[consulta.que] as unknown as Definicion<DatosReporte[T][number]>
    const { items, notas } = definicion.seleccionar?.(datos) ?? { items: datos as DatosReporte[T][number][], notas: [] }

    const ordenados = items
        .map((item) => ({ item, fecha: definicion.fecha(item), id: item.id }))
        .sort(masReciente)
        .map(({ item }) => item)

    const totales = definicion.totales(ordenados)

    if (consulta.agrupar === 'nada') {
        const { columnas, filas } = definicion.detalle
        return { columnas, filas: filas(ordenados), totales, notas }
    }

    const periodo = consulta.agrupar
    const grupos = agruparPor(ordenados, (item) => inicioDePeriodo(definicion.fecha(item), periodo))
    return {
        columnas: [...COLUMNAS_PERIODO[periodo], ...definicion.grupo.columnas],
        // `ordenados` va del más nuevo al más viejo, y el Map conserva ese orden.
        filas: [...grupos].map(([inicio, suyos]) => ({
            ...filaDePeriodo(inicio, consulta),
            ...definicion.grupo.fila(suyos),
        })),
        totales,
        notas: [...notas, ...(definicion.grupo.notas ?? [])],
    }
}
