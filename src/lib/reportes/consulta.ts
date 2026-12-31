/**
 * Qué reporte se está pidiendo. Puro: lo comparten la pantalla, el server action
 * y la ruta del Excel, así los tres entienden lo mismo por "diciembre".
 */

import { fechaISOAR, inicioDiaSiguienteAR, instanteAR } from '@/lib/zona-horaria'

export const TIPOS_REPORTE = ['pedidos', 'envios', 'clientes', 'gastos'] as const
export type TipoReporte = (typeof TIPOS_REPORTE)[number]

export const AGRUPACIONES = ['nada', 'dia', 'semana', 'mes'] as const
export type Agrupacion = (typeof AGRUPACIONES)[number]

export type ConsultaReporte = {
    que: TipoReporte
    agrupar: Agrupacion
    /** Primer día del rango, `YYYY-MM-DD` en hora de Argentina. */
    desde: string
    /** Último día del rango, INCLUIDO, `YYYY-MM-DD` en hora de Argentina. */
    hasta: string
}

/** 00:00 AR de un `YYYY-MM-DD`, o null si no es una fecha real ("2026-02-31"). */
function inicioDeDiaISO(valor: unknown): Date | null {
    if (typeof valor !== 'string') return null
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor)
    if (!m) return null
    const fecha = instanteAR(Number(m[1]), Number(m[2]), Number(m[3]))
    return fechaISOAR(fecha) === valor ? fecha : null
}

/**
 * Valida una consulta que llega de afuera (query string o argumento de un server
 * action, que cualquiera puede invocar a mano). null si algo no cierra.
 */
export function leerConsulta(crudo: unknown): ConsultaReporte | null {
    if (typeof crudo !== 'object' || crudo === null) return null
    const { que, agrupar, desde, hasta } = crudo as Record<string, unknown>

    const tipo = TIPOS_REPORTE.find((t) => t === que)
    const agrupacion = AGRUPACIONES.find((a) => a === agrupar)
    if (!tipo || !agrupacion) return null
    if (!inicioDeDiaISO(desde) || !inicioDeDiaISO(hasta)) return null
    if ((desde as string) > (hasta as string)) return null

    return { que: tipo, agrupar: agrupacion, desde: desde as string, hasta: hasta as string }
}

/** Rango medio-abierto `[desde, hasta)` en ISO, la convención de todo el sistema. */
export function rangoDeConsulta(consulta: ConsultaReporte): { desdeISO: string; hastaISO: string } {
    return {
        desdeISO: inicioDeDiaISO(consulta.desde)!.toISOString(),
        hastaISO: inicioDiaSiguienteAR(inicioDeDiaISO(consulta.hasta)!).toISOString(),
    }
}

/** Query string de la consulta. Es también la clave con la que la pantalla la identifica. */
export function consultaAParams(consulta: ConsultaReporte): string {
    const { que, agrupar, desde, hasta } = consulta
    return new URLSearchParams({ que, agrupar, desde, hasta }).toString()
}

const SUFIJO_AGRUPACION: Record<Agrupacion, string> = {
    nada: '',
    dia: '-por-dia',
    semana: '-por-semana',
    mes: '-por-mes',
}

/** "wagy-envios-por-mes-2026-12-01-a-2026-12-30.xlsx" */
export function nombreArchivo({ que, agrupar, desde, hasta }: ConsultaReporte): string {
    const rango = desde === hasta ? desde : `${desde}-a-${hasta}`
    return `wagy-${que}${SUFIJO_AGRUPACION[agrupar]}-${rango}.xlsx`
}
