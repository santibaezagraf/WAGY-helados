"use client"

import * as React from "react"
import { Button } from "../ui/button"
import { ChevronLeft, ChevronRight, Calendar } from "lucide-react"
import {
    type Periodo,
    parseAncla,
    formatAncla,
    desplazarAncla,
    puedeAvanzar,
    etiquetaPeriodo,
} from "@/lib/periodo-utils"

interface TemporalNavigatorProps {
    periodo: Periodo
    /** ancla en formato `YYYY-MM-DD`; '' = hoy */
    ancla: string
    /** Cambiar período resetea el ancla a hoy; navegar solo cambia el ancla. */
    onChange: (periodo: Periodo, ancla: string) => void
    /** Última fecha de entrega cargada (ISO). Marca hasta dónde se puede avanzar:
     *  con pedidos programados el futuro ya no está vacío. null = solo hasta hoy. */
    maxFechaEntregaISO?: string | null
}

const PERIODOS: { value: Periodo; label: string }[] = [
    { value: 'dia', label: 'Día' },
    { value: 'semana', label: 'Semana' },
    { value: 'mes', label: 'Mes' },
    { value: 'todos', label: 'Todos' },
]

export const TemporalNavigator = React.memo(function TemporalNavigator({
    periodo,
    ancla,
    onChange,
    maxFechaEntregaISO = null,
}: TemporalNavigatorProps) {
    // `new Date()` en render del cliente: el navegador refleja "ahora" del usuario.
    const fecha = parseAncla(ancla)
    const etiqueta = etiquetaPeriodo(periodo, fecha)

    const maxEntrega = React.useMemo(() => {
        if (!maxFechaEntregaISO) return null
        const d = new Date(maxFechaEntregaISO)
        return Number.isNaN(d.getTime()) ? null : d
    }, [maxFechaEntregaISO])

    // El tope ya no es "el período actual": con pedidos programados hay que poder
    // llegar hasta el último que haya cargado. Ver `puedeAvanzar`.
    const haySiguiente = puedeAvanzar(periodo, fecha, maxEntrega)

    const navegar = (dir: -1 | 1) => {
        if (dir === 1 && !haySiguiente) return
        onChange(periodo, formatAncla(desplazarAncla(periodo, fecha, dir)))
    }

    return (
        <div className="flex flex-wrap items-center gap-2 vertical:flex-nowrap">
            {/* En vertical los cuatro períodos van en un desplegable: los botones,
                las flechas y el alta no entran en un solo renglón. */}
            <select
                aria-label="Período"
                value={periodo}
                onChange={(e) => onChange(e.target.value as Periodo, '')}
                className="hidden h-9 shrink-0 rounded-md border bg-background px-1.5 text-base font-medium vertical:block"
            >
                {PERIODOS.map(({ value, label }) => (
                    <option key={value} value={value}>
                        {label}
                    </option>
                ))}
            </select>

            <div className="flex gap-0.5 rounded-md border bg-background p-0.5 vertical:hidden">
                {PERIODOS.map(({ value, label }) => (
                    <Button
                        key={value}
                        size="sm"
                        variant={periodo === value ? 'default' : 'ghost'}
                        // Cambiar de período vuelve a hoy (ancla vacía).
                        onClick={() => onChange(value, '')}
                        className="h-7 px-2.5 text-xs"
                    >
                        {value === 'dia' && <Calendar className="h-3 w-3" />}
                        {label}
                    </Button>
                ))}
            </div>

            {periodo !== 'todos' && (
                <div className="flex items-center gap-0.5 vertical:min-w-0 vertical:flex-1">
                    <Button
                        size="icon-sm"
                        variant="outline"
                        onClick={() => navegar(-1)}
                        className="vertical:size-9"
                        aria-label="Período anterior"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="min-w-[7.5rem] text-center text-xs font-medium text-foreground sm:text-sm vertical:min-w-0 vertical:flex-1">
                        {etiqueta}
                    </span>
                    <Button
                        size="icon-sm"
                        variant="outline"
                        onClick={() => navegar(1)}
                        disabled={!haySiguiente}
                        className="vertical:size-9"
                        aria-label="Período siguiente"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                </div>
            )}
        </div>
    )
})
