"use server"

import { createClient } from "@/lib/supabase-server"
import { exigirPermiso } from "@/lib/auth-rol"

export interface Balance {
  total_agua: number
  total_crema: number
  /** Enviados por transferencia, cobrados o no. */
  venta_transferencia: number
  /** Enviados en efectivo, cobrados o no. */
  venta_efectivo: number
  /** Todos los enviados del período, cobrados o no. */
  venta_total: number
  costo_envio_total: number
  cantidad_envios: number
  total_gastos: number
  cantidad_gastos: number
  /** venta_total − envíos − gastos. */
  ganancia_neta: number
  plata_no_cobrada: number
  helados_no_cobrados: number
  agua_no_cobrada: number
  crema_no_cobrada: number
  cantidad_pedidos_no_cobrados: number
}

export async function obtenerBalance(
  fechaInicio: Date,
  fechaFin: Date
): Promise<Balance | null> {
  await exigirPermiso("balances.ver")
  try {
    const supabase = await createClient()

    const { data, error } = await supabase.rpc("obtener_balance", {
      fecha_inicio: fechaInicio.toISOString(),
      fecha_fin: fechaFin.toISOString(),
    })

    if (error) {
      console.error("Error obteniendo balance:", error)
      return null
    }

    if (data && data.length > 0) {
      return data[0] as Balance
    }

    return null
  } catch (error) {
    console.error("Error en obtenerBalance:", error)
    return null
  }
}
