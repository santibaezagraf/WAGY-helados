/**
 * Junta todas las páginas de una consulta. PostgREST corta cada respuesta en 1000
 * filas SIN avisar (noviembre de 2026 ya tuvo 868 pedidos), así que un select común
 * daría totales mal sin ningún error.
 *
 * Avanza por id y no por número de página: si entra un pedido entre una página y la
 * otra, no se saltea ni se repite ninguno. Y corta recién con una página vacía, no
 * con una "incompleta", porque el tope del servidor puede ser menor al pedido.
 */
export async function leerTodo<T extends { id: number }>(
    leerPagina: (despuesDeId: number) => Promise<T[]>,
): Promise<T[]> {
    const todas: T[] = []
    let ultimoId = 0
    for (;;) {
        const pagina = await leerPagina(ultimoId)
        if (pagina.length === 0) return todas
        todas.push(...pagina)
        ultimoId = pagina[pagina.length - 1].id
    }
}
