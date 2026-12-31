/** Nombres y formatos visibles de /reportes, compartidos por la pantalla y el Excel. Puro. */

import type { Agrupacion, ConsultaReporte, TipoReporte } from './consulta'
import type { TipoValor } from './reporte'

export const TEXTOS_REPORTE: Record<TipoReporte, { titulo: string; descripcion: string }> = {
    pedidos: {
        titulo: 'Pedidos',
        descripcion: 'Pedidos enviados, por fecha de entrega. Cuenta lo mismo que Balances: lo cobrado y lo que falta cobrar.',
    },
    envios: {
        titulo: 'Envíos',
        descripcion: 'Lo que costó cada envío, por fecha de entrega. Cuenta los pedidos enviados.',
    },
    clientes: {
        titulo: 'Clientes',
        descripcion: 'Quiénes compraron en el período, una fila por teléfono. Cuenta los pedidos enviados.',
    },
    gastos: {
        titulo: 'Gastos',
        descripcion: 'Gastos cargados en el período, sin los eliminados.',
    },
}

export const TEXTOS_AGRUPACION: Record<Agrupacion, string> = {
    nada: 'Sin agrupar',
    dia: 'Día',
    semana: 'Semana',
    mes: 'Mes',
}

const MESES = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

/** "2026-12-01" → "01/12/2026" */
export function textoFecha(iso: string): string {
    const [anio, mes, dia] = iso.split('-')
    return `${dia}/${mes}/${anio}`
}

/** "01/12/2026 al 30/12/2026", o un solo día. */
export function textoRango({ desde, hasta }: Pick<ConsultaReporte, 'desde' | 'hasta'>): string {
    return desde === hasta ? textoFecha(desde) : `${textoFecha(desde)} al ${textoFecha(hasta)}`
}

/** Un valor de la tabla o de los totales como lo lee una persona. "—" si no hay dato. */
export function textoValor(valor: string | number | null, tipo: TipoValor): string {
    if (valor === null || valor === '') return '—'
    if (tipo === 'fecha') return textoFecha(String(valor))
    if (tipo === 'mes') {
        const [anio, mes] = String(valor).split('-')
        return `${MESES[Number(mes) - 1]} ${anio}`
    }
    if (tipo === 'entero') return Number(valor).toLocaleString('es-AR')
    if (tipo === 'dinero') return `$${Math.round(Number(valor)).toLocaleString('es-AR')}`
    return String(valor)
}
