import { IceCream, Truck, Clock } from "lucide-react"
import type { ContadoresHelados } from "@/lib/data/pedidos-listado"

/**
 * Los tres contadores de helados del header: totales, entregados y los que
 * faltan entregar, sobre el período y los filtros que muestra la tabla.
 *
 * Deliberadamente chico: el `MetricTile` de /balances (p-4, valor text-xl) es
 * un tile de dashboard y no entra en una barra que ya tiene cuatro botones.
 * `tabular-nums` para que los números no bailen al cambiar de período.
 *
 * `enMenu`: versión para el menú lateral del celular, en tres columnas iguales y
 * con la etiqueta siempre visible (en una pantalla táctil no hay `title`).
 */
export function ContadoresHelado({
    total,
    entregados,
    faltan,
    enMenu = false,
}: ContadoresHelados & { enMenu?: boolean }) {
    return (
        <div className={enMenu ? "grid grid-cols-3 gap-2" : "flex items-center gap-1.5 sm:gap-2"}>
            <Contador icono={<IceCream className="h-3.5 w-3.5" />} valor={total} etiqueta="Totales" enMenu={enMenu} />
            <Contador icono={<Truck className="h-3.5 w-3.5" />} valor={entregados} etiqueta="Entregados" enMenu={enMenu} />
            <Contador icono={<Clock className="h-3.5 w-3.5" />} valor={faltan} etiqueta="Faltan" enMenu={enMenu} />
        </div>
    )
}

function Contador({
    icono,
    valor,
    etiqueta,
    enMenu,
}: {
    icono: React.ReactNode
    valor: number
    etiqueta: string
    enMenu: boolean
}) {
    return (
        <div
            // El título da el significado completo donde el label no entra (mobile).
            title={`${etiqueta}: ${valor} helados`}
            className={`flex items-center gap-1 rounded-md bg-cyan-700/40 text-white ${
                enMenu ? "flex-wrap justify-center px-1 py-2" : "px-2 py-1"
            }`}
        >
            <span className="shrink-0 opacity-90">{icono}</span>
            <span className="text-sm font-semibold tabular-nums leading-none">{valor}</span>
            {/* Igual que los botones de al lado: el texto se cae en pantallas chicas. */}
            <span
                className={
                    enMenu
                        ? "w-full text-center text-[10px] uppercase opacity-90"
                        : "hidden text-[11px] uppercase tracking-wide opacity-90 lg:inline"
                }
            >
                {etiqueta}
            </span>
        </div>
    )
}
