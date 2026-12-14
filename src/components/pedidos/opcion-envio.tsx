"use client"

import { useState } from "react"
import { Check } from "lucide-react"
import { Popover } from "radix-ui"
import { Badge } from "@/components/ui/badge"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import type { OpcionEnvio } from "@/types/pedidos"

export function estiloOpcionEnvio(color: string) {
    // Elegimos el texto que da más contraste con el color configurado.
    const lineal = [1, 3, 5].map(inicio => {
        const canal = parseInt(color.slice(inicio, inicio + 2), 16) / 255
        return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4
    })
    const luminancia = 0.2126 * lineal[0] + 0.7152 * lineal[1] + 0.0722 * lineal[2]
    return { backgroundColor: color, color: luminancia > 0.179 ? "#000" : "#fff" }
}

export function NombreOpcionEnvio({ opcion }: { opcion: OpcionEnvio }) {
    return (
        <span className="inline-flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="size-3 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: opcion.color }} />
            <span className="truncate">{opcion.etiqueta}{opcion.mensajero && ` · ${opcion.mensajero}`}</span>
        </span>
    )
}

export function OpcionesEnMenu({ opciones, seleccionada, alElegir }: {
    opciones: OpcionEnvio[] | null
    seleccionada?: number | null
    alElegir: (id: number | null) => void
}) {
    const activas = opciones?.filter(opcion => opcion.activa)
    if (!activas?.length) {
        return (
            <DropdownMenuItem disabled={opciones === null || seleccionada !== undefined} onSelect={() => alElegir(null)} className="gap-2">
                <Check className="h-4 w-4 text-green-700" />
                {opciones === null ? "Enviado (catálogo no disponible)" : "Enviado"}
            </DropdownMenuItem>
        )
    }
    return activas.map(opcion => (
        <DropdownMenuItem key={opcion.id} disabled={seleccionada === opcion.id} onSelect={() => alElegir(opcion.id)} className="max-w-72">
            <NombreOpcionEnvio opcion={opcion} />
        </DropdownMenuItem>
    ))
}

export function EstadoEnviado({ opcion, asignado }: { opcion?: OpcionEnvio; asignado: boolean }) {
    const [abierto, setAbierto] = useState(false)
    const detalle = asignado && !opcion
        ? "Datos del mensajero no disponibles"
        : opcion?.mensajero ? `Mensajero: ${opcion.mensajero}` : "Sin mensajero asignado"

    return (
        <TooltipProvider>
            <Tooltip>
                <Popover.Root open={abierto} onOpenChange={setAbierto}>
                    <TooltipTrigger asChild>
                        <Popover.Trigger asChild>
                            <Badge asChild variant="success" style={opcion && estiloOpcionEnvio(opcion.color)} className="max-w-40 cursor-pointer">
                                <button type="button"><span className="truncate">{opcion?.etiqueta ?? "Enviado"}</span></button>
                            </Badge>
                        </Popover.Trigger>
                    </TooltipTrigger>
                    {!abierto && <TooltipContent className="max-w-64 break-words">{detalle}</TooltipContent>}
                    <Popover.Portal>
                        <Popover.Content sideOffset={5} aria-label="Detalle de envío" className="z-50 max-w-64 break-words rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
                            {detalle}
                        </Popover.Content>
                    </Popover.Portal>
                </Popover.Root>
            </Tooltip>
        </TooltipProvider>
    )
}
