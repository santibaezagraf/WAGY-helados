/**
 * Qué reporte se está pidiendo. Puro: lo comparten la pantalla, el server action
 * y la ruta del Excel, así los tres entienden lo mismo por "diciembre".
 */

import { fechaISOAR, inicioDiaSiguienteAR, instanteAR } from '@/lib/zona-horaria'

/** Reportes de un rango de fechas, que además se pueden agrupar. */
export const TIPOS_DE_PERIODO = ['pedidos', 'envios', 'clientes', 'gastos', 'pendientes'] as const
export type TipoDePeriodo = (typeof TIPOS_DE_PERIODO)[number]

/** 'inactivos' no lleva fechas: mira toda la historia, contada desde hoy. */
export const TIPOS_REPORTE = [...TIPOS_DE_PERIODO, 'inactivos'] as const
export type TipoReporte = (typeof TIPOS_REPORTE)[number]

export const AGRUPACIONES = ['nada', 'dia', 'semana', 'mes', 'dia_semana'] as const
export type Agrupacion = (typeof AGRUPACIONES)[number]

export const MINIMOS_PEDIDOS = [1, 2, 3, 5] as const
export type MinimoPedidos = (typeof MINIMOS_PEDIDOS)[number]

export const MINIMOS_DIAS = [15, 30, 60, 90] as const
export type MinimoDias = (typeof MINIMOS_DIAS)[number]

export type ConsultaPeriodo = {
    que: TipoDePeriodo
    agrupar: Agrupacion
    /** Primer día del rango, `YYYY-MM-DD` en hora de Argentina. */
    desde: string
    /** Último día del rango, INCLUIDO, `YYYY-MM-DD` en hora de Argentina. */
    hasta: string
}

/** Clientes con al menos `minPedidos` que hace `minDias` o más que no compran. */
export type ConsultaInactivos = {
    que: 'inactivos'
    minPedidos: MinimoPedidos
    minDias: MinimoDias
}

export type ConsultaReporte = ConsultaPeriodo | ConsultaInactivos

/** 00:00 AR de un `YYYY-MM-DD`, o null si no es una fecha real ("2026-02-31"). */
function inicioDeDiaISO(valor: unknown): Date | null {
    if (typeof valor !== 'string') return null
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor)
    if (!m) return null
    const fecha = instanteAR(Number(m[1]), Number(m[2]), Number(m[3]))
    return fechaISOAR(fecha) === valor ? fecha : null
}

/** El número de la lista que coincide. En la query string llega como texto. */
const elegido = <N extends number>(opciones: readonly N[], valor: unknown) =>
    opciones.find((n) => n === valor || String(n) === valor)

/**
 * Valida una consulta que llega de afuera (query string o argumento de un server
 * action, que cualquiera puede invocar a mano). null si algo no cierra.
 */
export function leerConsulta(crudo: unknown): ConsultaReporte | null {
    if (typeof crudo !== 'object' || crudo === null) return null
    const campos = crudo as Record<string, unknown>

    if (campos.que === 'inactivos') {
        const minPedidos = elegido(MINIMOS_PEDIDOS, campos.minPedidos)
        const minDias = elegido(MINIMOS_DIAS, campos.minDias)
        return minPedidos && minDias ? { que: 'inactivos', minPedidos, minDias } : null
    }

    const { desde, hasta } = campos
    const que = TIPOS_DE_PERIODO.find((t) => t === campos.que)
    const agrupar = AGRUPACIONES.find((a) => a === campos.agrupar)
    if (!que || !agrupar) return null
    if (!inicioDeDiaISO(desde) || !inicioDeDiaISO(hasta)) return null
    if ((desde as string) > (hasta as string)) return null

    return { que, agrupar, desde: desde as string, hasta: hasta as string }
}

/** Rango medio-abierto `[desde, hasta)` en ISO, la convención de todo el sistema. */
export function rangoDeConsulta(consulta: ConsultaPeriodo): { desdeISO: string; hastaISO: string } {
    return {
        desdeISO: inicioDeDiaISO(consulta.desde)!.toISOString(),
        hastaISO: inicioDiaSiguienteAR(inicioDeDiaISO(consulta.hasta)!).toISOString(),
    }
}

/** Query string de la consulta. Es también la clave con la que la pantalla la identifica. */
export function consultaAParams(consulta: ConsultaReporte): string {
    return new URLSearchParams(Object.entries(consulta).map(([campo, valor]) => [campo, String(valor)])).toString()
}

const SUFIJO_AGRUPACION: Record<Agrupacion, string> = {
    nada: '',
    dia: '-por-dia',
    semana: '-por-semana',
    mes: '-por-mes',
    dia_semana: '-por-dia-de-la-semana',
}

/** "wagy-envios-por-mes-2026-12-01-a-2026-12-30.xlsx" */
export function nombreArchivo(consulta: ConsultaReporte): string {
    if (consulta.que === 'inactivos') {
        return `wagy-inactivos-${consulta.minPedidos}-pedidos-${consulta.minDias}-dias.xlsx`
    }
    const { que, agrupar, desde, hasta } = consulta
    const rango = desde === hasta ? desde : `${desde}-a-${hasta}`
    return `wagy-${que}${SUFIJO_AGRUPACION[agrupar]}-${rango}.xlsx`
}
