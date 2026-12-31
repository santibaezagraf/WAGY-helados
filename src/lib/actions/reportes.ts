'use server'

import { exigirPermiso } from '@/lib/auth-rol'
import { leerConsulta } from '@/lib/reportes/consulta'
import { generarReporte } from '@/lib/reportes/datos'
import type { Reporte } from '@/lib/reportes/reporte'

/**
 * Datos de la pantalla /reportes. El error vuelve como valor y no como excepción:
 * en producción Next le borra el mensaje a lo que tira un action, y la pantalla
 * tiene que distinguir "no hubo envíos" de "no se pudo leer".
 */
export async function obtenerReporte(
    consultaCruda: unknown,
): Promise<{ reporte: Reporte; error: null } | { reporte: null; error: string }> {
    await exigirPermiso('reportes.ver')

    const consulta = leerConsulta(consultaCruda)
    if (!consulta) return { reporte: null, error: 'Las fechas o las opciones elegidas no son válidas.' }

    try {
        return { reporte: await generarReporte(consulta), error: null }
    } catch (error) {
        console.error('Error al generar el reporte:', error)
        return { reporte: null, error: 'No se pudo armar el reporte. Probá de nuevo.' }
    }
}
