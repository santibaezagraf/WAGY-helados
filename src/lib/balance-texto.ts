/**
 * Textos chicos de las cards de /balances. Puro (sin imports) para testearlo.
 */

/** "1 pedido" / "5 pedidos" — concordancia de número. */
export function textoCantidadPedidos(cantidad: number): string {
  return `${cantidad} ${cantidad === 1 ? "pedido" : "pedidos"}`
}

/**
 * Hint de "Helados sin cobrar": el desglose por tipo y, entre paréntesis, cuántos
 * pedidos son. Ej.: "200 de agua + 120 de crema (5 pedidos)".
 */
export function textoHeladosSinCobrar(
  agua: number | null | undefined,
  crema: number | null | undefined,
  pedidos: number | null | undefined
): string {
  return `${agua ?? 0} de agua + ${crema ?? 0} de crema (${textoCantidadPedidos(pedidos ?? 0)})`
}

/** Hint de "Plata sin cobrar": "1 pedido enviado sin pagar" / "3 pedidos enviados sin pagar". */
export function textoPedidosSinPagar(pedidos: number | null | undefined): string {
  const n = pedidos ?? 0
  return n === 1 ? "1 pedido enviado sin pagar" : `${n} pedidos enviados sin pagar`
}

/** "1 envío" / "3 envíos". */
export function textoCantidadEnvios(envios: number | null | undefined): string {
  const n = envios ?? 0
  return `${n} ${n === 1 ? "envío" : "envíos"}`
}

/** "1 gasto" / "3 gastos". */
export function textoCantidadGastos(gastos: number | null | undefined): string {
  const n = gastos ?? 0
  return `${n} ${n === 1 ? "gasto" : "gastos"}`
}
