/**
 * Lectura de la base para /reportes. SIN gate de permiso: quien llama (el server
 * action y la ruta del Excel) tiene que exigir 'reportes.ver' antes.
 *
 * Usa el cliente de la sesión, no service-role, así que la RLS queda de segunda red.
 */

import { createClient } from '@/lib/supabase-server'
import { fechaISOAR, inicioDelDiaAR } from '@/lib/zona-horaria'
import type { Reporte } from './base'
import { armarInactivos, conHistoria, type Compra, type CompraDeInactivo } from './clientes'
import { rangoDeConsulta, type ConsultaReporte } from './consulta'
import { leerTodo } from './paginas'
import { armarReporte, type GastoReporte, type PedidoReporte, type PendienteReporte } from './reporte'

type Cliente = Awaited<ReturnType<typeof createClient>>
type Rango = ReturnType<typeof rangoDeConsulta>

const POR_PAGINA = 1000

const COLUMNAS_PEDIDO =
    'id, fecha_entrega, telefono, direccion, aclaracion, cantidad_agua, cantidad_crema, precio_total, costo_envio, metodo_pago, pagado, observaciones, creado_por_nombre'

/** Pedidos enviados por fecha de entrega: el mismo criterio que `obtener_balance`. */
function leerPedidosEnviados(supabase: Cliente, { desdeISO, hastaISO }: Rango): Promise<PedidoReporte[]> {
    return leerTodo(async (despuesDe) => {
        const { data, error } = await supabase
            .from('pedidos')
            .select(COLUMNAS_PEDIDO)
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

/** Los pedidos enviados de antes del rango, para saber qué clientes son nuevos. */
function leerComprasAnteriores(supabase: Cliente, { desdeISO }: Rango): Promise<Compra[]> {
    return leerTodo(async (despuesDe) => {
        const { data, error } = await supabase
            .from('pedidos')
            .select('id, fecha_entrega, telefono')
            .eq('estado', 'enviado')
            .lt('fecha_entrega', desdeISO)
            .gt('id', despuesDe)
            .order('id')
            .limit(POR_PAGINA)
        if (error) throw new Error(`No se pudieron leer las compras anteriores: ${error.message}`)
        return data
    })
}

/** Todos los enviados y pendientes, de cualquier fecha. */
function leerCompras(supabase: Cliente): Promise<CompraDeInactivo[]> {
    return leerTodo(async (despuesDe) => {
        const { data, error } = await supabase
            .from('pedidos')
            .select('id, fecha_entrega, telefono, estado, direccion, precio_total')
            .in('estado', ['enviado', 'pendiente'])
            .gt('id', despuesDe)
            .order('id')
            .limit(POR_PAGINA)
        if (error) throw new Error(`No se pudieron leer las compras: ${error.message}`)
        return data
    })
}

/** Pendientes con la entrega anterior a hoy, de cualquier fecha: el rango lo aplica el reporte. */
function leerPendientesVencidos(supabase: Cliente, ahora: Date): Promise<PendienteReporte[]> {
    return leerTodo(async (despuesDe) => {
        const { data, error } = await supabase
            .from('pedidos')
            .select(`${COLUMNAS_PEDIDO}, mensaje_enviado`)
            .eq('estado', 'pendiente')
            .lt('fecha_entrega', inicioDelDiaAR(ahora).toISOString())
            .gt('id', despuesDe)
            .order('id')
            .limit(POR_PAGINA)
        if (error) throw new Error(`No se pudieron leer los pendientes: ${error.message}`)
        return data
    })
}

export async function generarReporte(consulta: ConsultaReporte): Promise<Reporte> {
    const supabase = await createClient()
    const ahora = new Date()
    const hoy = fechaISOAR(ahora)

    if (consulta.que === 'inactivos') return armarInactivos(consulta, await leerCompras(supabase), hoy)

    const rango = rangoDeConsulta(consulta)
    const { que } = consulta
    switch (que) {
        case 'gastos':
            return armarReporte({ ...consulta, que }, await leerGastos(supabase, rango), hoy)
        case 'pendientes':
            return armarReporte({ ...consulta, que }, await leerPendientesVencidos(supabase, ahora), hoy)
        case 'clientes': {
            const [pedidos, anteriores] = await Promise.all([
                leerPedidosEnviados(supabase, rango),
                leerComprasAnteriores(supabase, rango),
            ])
            return armarReporte({ ...consulta, que }, conHistoria(pedidos, anteriores), hoy)
        }
        case 'pedidos':
        case 'envios':
            return armarReporte({ ...consulta, que }, await leerPedidosEnviados(supabase, rango), hoy)
    }
}
