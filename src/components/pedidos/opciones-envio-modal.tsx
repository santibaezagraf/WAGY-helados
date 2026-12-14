"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cambiarOpcionEnvioActiva, guardarOpcionEnvio } from "@/lib/actions/opciones-envio"
import type { OpcionEnvio } from "@/types/pedidos"
import { estiloOpcionEnvio } from "./opcion-envio"

const opcionVacia = { id: null, etiqueta: "", mensajero: "", color: "#15803d" }
type BorradorOpcion = Pick<OpcionEnvio, "etiqueta" | "mensajero" | "color"> & { id: number | null }

export function OpcionesEnvioModal({ opciones, onClose }: {
    opciones: OpcionEnvio[] | null
    onClose: () => void
}) {
    const router = useRouter()
    const [edicion, setEdicion] = useState<BorradorOpcion | null>(null)
    const [ocupado, setOcupado] = useState(false)
    const [error, setError] = useState<string | null>(null)

    async function aplicarCambio(cambio: () => Promise<{ error: string | null }>, alGuardar?: () => void) {
        setOcupado(true)
        setError(null)
        try {
            const resultado = await cambio()
            setError(resultado.error)
            if (!resultado.error) alGuardar?.()
        } catch (error) {
            console.error(error)
            setError("No se pudo guardar la opción de envío.")
        } finally {
            setOcupado(false)
        }
    }

    function guardar(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (!edicion || ocupado) return
        void aplicarCambio(() => guardarOpcionEnvio(edicion.id, edicion), () => setEdicion(null))
    }

    return (
        <Dialog open onOpenChange={open => { if (!open && !ocupado) onClose() }}>
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>Opciones de envío</DialogTitle>
                    <DialogDescription>Para reemplazar a un mensajero, desactivá su opción y creá otra. Los pedidos anteriores conservan la opción asignada.</DialogDescription>
                </DialogHeader>

                {opciones === null && (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                        <p>No se pudo cargar el catálogo.</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => router.refresh()}>Reintentar</Button>
                    </div>
                )}
                {opciones?.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay opciones de envío.</p>}
                {!!opciones?.length && (
                    <ul className="divide-y rounded-md border px-3">
                        {opciones.map(opcion => (
                            <li key={opcion.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                                <div className="min-w-0">
                                    <Badge variant="success" style={estiloOpcionEnvio(opcion.color)} className="max-w-full">
                                        <span className="truncate">{opcion.etiqueta}</span>
                                    </Badge>
                                    <p className="break-words text-sm">{opcion.mensajero || "Sin mensajero asignado"}{!opcion.activa && " · Inactiva"}</p>
                                </div>
                                <div className="flex gap-1">
                                    <Button type="button" variant="ghost" size="sm" disabled={ocupado || edicion !== null} onClick={() => { setError(null); setEdicion(opcion) }}>Editar</Button>
                                    <Button type="button" variant="outline" size="sm" disabled={ocupado || edicion !== null} onClick={() => aplicarCambio(() => cambiarOpcionEnvioActiva(opcion.id, !opcion.activa))}>
                                        {opcion.activa ? "Desactivar" : "Reactivar"}
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}

                {edicion ? (
                    <form className="space-y-3 rounded-md border p-3" onSubmit={guardar}>
                        {edicion.id !== null && <p className="text-sm text-muted-foreground">Los cambios se reflejan en los pedidos que usan esta opción.</p>}
                        <fieldset disabled={ocupado} className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="opcion-envio-etiqueta">Etiqueta</Label>
                                <Input id="opcion-envio-etiqueta" value={edicion.etiqueta} required maxLength={40} placeholder="Enviado 1" onChange={e => setEdicion({ ...edicion, etiqueta: e.target.value })} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="opcion-envio-mensajero">Mensajero</Label>
                                <Input id="opcion-envio-mensajero" value={edicion.mensajero} placeholder="Opcional" maxLength={100} onChange={e => setEdicion({ ...edicion, mensajero: e.target.value })} />
                            </div>
                            <div className="flex items-center gap-2">
                                <Label htmlFor="opcion-envio-color">Color</Label>
                                <Input id="opcion-envio-color" type="color" value={edicion.color} className="w-12 px-1 py-1" onChange={e => setEdicion({ ...edicion, color: e.target.value })} />
                                <Badge variant="success" style={estiloOpcionEnvio(edicion.color)} className="max-w-40">
                                    <span className="truncate">{edicion.etiqueta.trim() || "Enviado"}</span>
                                </Badge>
                            </div>
                        </fieldset>
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" disabled={ocupado} onClick={() => { setError(null); setEdicion(null) }}>Cancelar</Button>
                            <Button type="submit" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar"}</Button>
                        </div>
                    </form>
                ) : opciones !== null && (
                    <Button type="button" className="justify-self-start" disabled={ocupado} onClick={() => { setError(null); setEdicion(opcionVacia) }}>Agregar opción</Button>
                )}
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            </DialogContent>
        </Dialog>
    )
}
