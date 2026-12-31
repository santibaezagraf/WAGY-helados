/**
 * Lectura de la base para /reportes. SIN gate de permiso: quien llama (el server
 * action y la ruta del Excel) tiene que exigir 'reportes.ver' antes.
 *
 * Usa el cliente de la sesión, no service-role, así que la RLS queda de segunda red.
 */

import { createClient } from '@/lib/supabase-server'
import { rangoDeConsulta, type ConsultaReporte } from './consulta'
import { armarReporte, type GastoReporte, type PedidoReporte, type Reporte } from './reporte'
import { leerTodo } from './paginas'

type Cliente = Awaited<ReturnType<typeof createClient>>
type Rango = ReturnType<typeof rangoDeConsulta>

const POR_PAGINA = 1000

/** Pedidos enviados por fecha de entrega: el mismo criterio que `obtener_balance`. */
function leerPedidosEnviados(supabase: Cliente, { desdeISO, hastaISO }: Rango): Promise<PedidoReporte[]> {
    return leerTodo(async (despuesDe) => {
        const { data, error } = await supabase
            .from('pedidos')
            .select(
                'id, fecha_entrega, telefono, direccion, aclaracion, cantidad_agua, cantidad_crema, precio_total, costo_envio, metodo_pago, pagado, observaciones, creado_por_nombre',
            )
            .eq('estado', 'enviado')
            .gte('fecha_entrega', desdeISO)
            .lt('fecha_entrega', hastaISO)
            .gt('id', despuesDe)
            .order('id')
            .limit(POR_PAGINA)
        if (error) throw new Error(`No se pudieron leer los pedidos: ${error.message}`)
        return data
    })
}

/** Gastos activos por fecha de carga, igual que `obtener_balance`. */
function leerGastos(supabase: Cliente, { desdeISO, hastaISO }: Rango): Promise<GastoReporte[]> {
    return leerTodo(async (despuesDe) => {
        const { data, error } = await supabase
            .from('gastos')
            .select('id, created_at, concepto, monto')
            .eq('activo', true)
            .gte('created_at', desdeISO)
            .lt('created_at', hastaISO)
            .gt('id', despuesDe)
            .order('id')
            .limit(POR_PAGINA)
        if (error) throw new Error(`No se pudieron leer los gastos: ${error.message}`)
        return data
    })
}

export async function generarReporte(consulta: ConsultaReporte): Promise<Reporte> {
    const supabase = await createClient()
    const rango = rangoDeConsulta(consulta)
    const { que } = consulta

    if (que === 'gastos') return armarReporte({ ...consulta, que }, await leerGastos(supabase, rango))
    return armarReporte({ ...consulta, que }, await leerPedidosEnviados(supabase, rango))
}
