/** Nombres y formatos visibles de /reportes, compartidos por la pantalla y el Excel. Puro. */

import type { TipoValor } from './base'
import type { Agrupacion, ConsultaPeriodo, ConsultaReporte, MinimoDias, MinimoPedidos, TipoReporte } from './consulta'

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
        descripcion: 'Quiénes compraron en el período, una fila por teléfono, y cuáles son nuevos. Cuenta los pedidos enviados.',
    },
    gastos: {
        titulo: 'Gastos',
        descripcion: 'Gastos cargados en el período, sin los eliminados.',
    },
    pendientes: {
        titulo: 'Quedaron pendientes',
        descripcion:
            'Pedidos con la fecha de entrega ya pasada que siguen en pendiente. Si se entregaron, falta marcarlos como enviados: hasta entonces no suman en Balances ni en las ventas de acá.',
    },
    inactivos: {
        titulo: 'Dejaron de comprar',
        descripcion:
            'Clientes que compraban y hace rato que no. Mira toda la historia y cuenta los pedidos enviados; si alguien tiene un pedido en curso, no aparece.',
    },
}

export const TEXTOS_AGRUPACION: Record<Agrupacion, string> = {
    nada: 'Sin agrupar',
    dia: 'Día',
    semana: 'Semana',
    mes: 'Mes',
    dia_semana: 'Día de la semana',
}

export const textoMinPedidos = (n: MinimoPedidos) => `${n} o más`

export const textoMinDias = (n: MinimoDias) => `${n} días o más`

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
export function textoRango({ desde, hasta }: Pick<ConsultaPeriodo, 'desde' | 'hasta'>): string {
    return desde === hasta ? textoFecha(desde) : `${textoFecha(desde)} al ${textoFecha(hasta)}`
}

/** Lo que se eligió para filtrar, como pares de título y valor. */
export function textosDeConsulta(consulta: ConsultaReporte): [string, string][] {
    if (consulta.que === 'inactivos') {
        return [
            ['Pedidos que hicieron', textoMinPedidos(consulta.minPedidos)],
            ['Sin comprar hace', textoMinDias(consulta.minDias)],
        ]
    }
    return [
        ['Período', textoRango(consulta)],
        ['Agrupado por', TEXTOS_AGRUPACION[consulta.agrupar]],
    ]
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
    if (tipo === 'decimal') {
        return Number(valor).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    }
    if (tipo === 'whatsapp') return 'Abrir chat'
    if (tipo === 'dinero') return `$${Math.round(Number(valor)).toLocaleString('es-AR')}`
    return String(valor)
}
