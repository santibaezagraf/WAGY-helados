/**
 * Tipos y ayudas que comparten todos los reportes. Puro.
 *
 * La pantalla y el Excel dibujan el MISMO `Reporte`, así que no pueden mostrar
 * números distintos.
 */

import type { ConsultaPeriodo } from './consulta'
import { fechaISOAR } from '@/lib/zona-horaria'

/**
 * 'codigo' es un número que identifica (el de pedido): va sin punto de miles.
 * 'whatsapp' es un teléfono unificado, que se muestra como link al chat.
 */
export type TipoValor = 'texto' | 'codigo' | 'entero' | 'decimal' | 'dinero' | 'fecha' | 'mes' | 'whatsapp'

/** Columnas que se alinean a la derecha. */
export const esNumero = (tipo: TipoValor) =>
    tipo === 'codigo' || tipo === 'entero' || tipo === 'decimal' || tipo === 'dinero'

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

/** Lo que necesita una definición además de sus filas. */
export type Contexto = {
    consulta: ConsultaPeriodo
    /** Hoy en Argentina, `YYYY-MM-DD`. */
    hoy: string
}

export type Definicion<T> = {
    /** Qué entra en el reporte, y qué hay que avisar de lo que queda afuera. */
    seleccionar?: (datos: T[], contexto: Contexto) => { items: T[]; notas: string[] }
    fecha: (item: T) => string
    /** `items` viene siempre del más nuevo al más viejo, acá y en las demás. */
    totales: (items: T[]) => Total[]
    /** Sin agrupar. */
    detalle: { columnas: Columna[]; filas: (items: T[], contexto: Contexto) => Fila[] }
    /** Agrupado: una fila por grupo (la columna del período se agrega sola). */
    grupo: { columnas: Columna[]; fila: (items: T[]) => Fila; notas?: string[] }
    /** Lo que se promedia por día al agrupar por día de la semana. */
    porDia: { clave: string; titulo: string; valor: (items: T[]) => number }[]
}

export const sumar = <T>(items: T[], valor: (item: T) => number | null) =>
    items.reduce((total, item) => total + (valor(item) ?? 0), 0)

export const promedio = (total: number, cantidad: number) => (cantidad === 0 ? null : total / cantidad)

export const diaAR = (iso: string) => fechaISOAR(new Date(iso))

/** Días de calendario entre dos `YYYY-MM-DD`. */
export const diasEntre = (desde: string, hasta: string) => (Date.parse(hasta) - Date.parse(desde)) / 86_400_000

export const col = (clave: string, titulo: string, tipo: TipoValor, ancho = 14): Columna => ({
    clave,
    titulo,
    tipo,
    ancho,
})

/** Para ordenar del más nuevo al más viejo; el id desempata. */
export const masReciente = (a: { fecha: string; id: number }, b: { fecha: string; id: number }) =>
    b.fecha.localeCompare(a.fecha) || b.id - a.id

export function agruparPor<T>(items: T[], clave: (item: T) => string): Map<string, T[]> {
    const grupos = new Map<string, T[]>()
    for (const item of items) {
        const k = clave(item)
        const grupo = grupos.get(k)
        if (grupo) grupo.push(item)
        else grupos.set(k, [item])
    }
    return grupos
}
