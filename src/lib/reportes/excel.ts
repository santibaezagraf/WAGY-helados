/**
 * El reporte como archivo .xlsx: una hoja "Resumen" (qué se pidió y los totales) y
 * una "Datos" con la tabla sola, para poder filtrarla y ordenarla.
 *
 * Los números y las fechas van como números y fechas de verdad, no como texto: si
 * no, el cliente no puede sumar una columna.
 */

import writeExcelFile, { type Cell, type Row, type Sheet } from 'write-excel-file/node'
import { esNumero, type Reporte, type TipoValor } from './base'
import type { ConsultaReporte } from './consulta'
import { linkWhatsApp } from './telefono'
import { TEXTOS_REPORTE, textosDeConsulta, textoValor } from './textos'

const FORMATOS: Partial<Record<TipoValor, string>> = {
    codigo: '0',
    entero: '#,##0',
    decimal: '#,##0.0',
    dinero: '"$"#,##0',
    fecha: 'dd/mm/yyyy',
    mes: 'mmmm yyyy',
}

function celda(valor: string | number | null, tipo: TipoValor): Cell {
    if (valor === null || valor === '') return null
    const format = FORMATOS[tipo]
    if (tipo === 'fecha' || tipo === 'mes') {
        // Una fecha de Excel no tiene huso: se arma en UTC, que es como la escribe
        // la librería, para que el día sea el mismo que se ve en pantalla.
        const [anio, mes, dia] = String(valor).split('-').map(Number)
        return { value: new Date(Date.UTC(anio, mes - 1, dia)), type: Date, format, align: 'left' }
    }
    if (tipo === 'whatsapp') {
        // El `value` va además de la fórmula porque Excel no la calcula mientras el
        // archivo está en vista protegida, que es como abre lo bajado de internet.
        const texto = textoValor(valor, tipo)
        const formula = `HYPERLINK("${linkWhatsApp(String(valor))}","${texto}")`
        return { value: texto, type: String, formula, textColor: '#0563c1' }
    }
    if (tipo === 'texto') return { value: String(valor), type: String }
    return { value: Number(valor), type: Number, format }
}

/** Contenido de las dos hojas. Separado de `excelDeReporte` para poder testearlo. */
export function armarHojas(consulta: ConsultaReporte, reporte: Reporte): { resumen: Row[]; datos: Row[] } {
    const { titulo, descripcion } = TEXTOS_REPORTE[consulta.que]
    const etiqueta = (value: string): Cell => ({ value, type: String, fontWeight: 'bold' })

    const resumen: Row[] = [
        [{ value: `WAGY helados: ${titulo.toLowerCase()}`, type: String, fontWeight: 'bold', fontSize: 14 }],
        [descripcion],
        [],
        ...textosDeConsulta(consulta).map(([campo, valor]): Row => [etiqueta(campo), valor]),
        [],
        ...reporte.totales.map((t): Row => [
            etiqueta(t.titulo),
            { ...(celda(t.valor, t.tipo) as object), align: 'left' } as Cell,
            t.detalle ?? null,
        ]),
        ...(reporte.notas.length > 0 ? [[], ...reporte.notas.map((nota): Row => [nota])] : []),
    ]

    const datos: Row[] = [
        reporte.columnas.map((c) => ({
            value: c.titulo,
            type: String,
            fontWeight: 'bold',
            backgroundColor: '#cffafe',
            align: esNumero(c.tipo) ? 'right' : 'left',
        })),
        ...reporte.filas.map((fila) => reporte.columnas.map((c) => celda(fila[c.clave] ?? null, c.tipo))),
    ]

    return { resumen, datos }
}

export async function excelDeReporte(consulta: ConsultaReporte, reporte: Reporte): Promise<Buffer> {
    const { resumen, datos } = armarHojas(consulta, reporte)
    const hojas: Sheet<Buffer>[] = [
        { sheet: 'Resumen', data: resumen, columns: [{ width: 24 }, { width: 26 }, { width: 36 }] },
        {
            sheet: 'Datos',
            data: datos,
            // +3 por la flechita del filtro, que tapa el final del título.
            columns: reporte.columnas.map((c) => ({ width: Math.max(c.ancho, c.titulo.length + 3) })),
            stickyRowsCount: 1,
            // Rango explícito: con `true` la librería no sabe contar las columnas.
            autoFilter: { from: { row: 1, column: 1 }, to: { row: datos.length, column: reporte.columnas.length } },
        },
    ]
    return writeExcelFile(hojas).toBuffer()
}
