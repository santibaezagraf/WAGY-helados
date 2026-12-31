import { NextResponse, type NextRequest } from 'next/server'
import { sesionActual } from '@/lib/auth-rol'
import { puede } from '@/lib/rol'
import { leerConsulta, nombreArchivo } from '@/lib/reportes/consulta'
import { generarReporte } from '@/lib/reportes/datos'
import { excelDeReporte } from '@/lib/reportes/excel'

/**
 * Descarga del reporte en Excel: `/reportes/excel?que=envios&agrupar=mes&desde=…&hasta=…`.
 *
 * Ruta y no server action porque devuelve un archivo binario. Lleva teléfonos y
 * direcciones de clientes, así que valida el rol acá aunque proxy.ts ya cubra
 * todo lo que cuelga de /reportes.
 */
export async function GET(req: NextRequest) {
    const sesion = await sesionActual()
    if (!sesion) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    if (!puede(sesion.rol, 'reportes.ver')) return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

    const consulta = leerConsulta(Object.fromEntries(req.nextUrl.searchParams))
    if (!consulta) return NextResponse.json({ error: 'Consulta inválida' }, { status: 400 })

    try {
        const archivo = await excelDeReporte(consulta, await generarReporte(consulta))
        return new NextResponse(new Uint8Array(archivo), {
            headers: {
                'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition': `attachment; filename="${nombreArchivo(consulta)}"`,
                'Cache-Control': 'private, no-store',
            },
        })
    } catch (error) {
        console.error('Error al generar el Excel del reporte:', error)
        return NextResponse.json({ error: 'No se pudo armar el Excel' }, { status: 500 })
    }
}
