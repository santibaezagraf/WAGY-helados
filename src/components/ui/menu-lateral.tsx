"use client"

import * as DialogPrimitive from "@radix-ui/react-dialog"
import { LogOut, Menu, X, type LucideIcon } from "lucide-react"
import {
  Dialog,
  DialogClose,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { ContadoresHelado } from "@/components/ui/contadores-helado"
import type { ContadoresHelados } from "@/lib/data/pedidos-listado"

/** Una opción del header. La misma lista se dibuja como botones en la barra
 *  (pantalla apaisada) y como renglones en este menú (pantalla vertical). */
export interface OpcionHeader {
  etiqueta: string
  /** Versión corta para la barra cuando no sobra ancho. El menú usa la larga. */
  etiquetaCorta?: string
  icono: LucideIcon
  /** Clase de color del ícono, p. ej. "text-rose-600". */
  color: string
  title?: string
  onClick: () => void
  /** Cantidad a mostrar en rojo al lado del texto (0 o ausente = nada). */
  avisos?: number
}

interface MenuLateralProps {
  opciones: OpcionHeader[]
  contadores?: ContadoresHelados
  /** Conversaciones que esperan a una persona. Se avisa en el botón que abre el
   *  menú: con todo guardado adentro, si no, no se vería. */
  pendientes?: number
}

const CLASE_RENGLON =
  "flex w-full items-center gap-3 rounded-md px-3 py-3 text-left text-base font-medium text-slate-700 hover:bg-slate-100 active:bg-slate-200"

/** Menú hamburguesa del header, para pantallas verticales. */
export function MenuLateral({ opciones, contadores, pendientes = 0 }: MenuLateralProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="relative rounded p-2 text-white hover:bg-cyan-500/40"
          aria-label={
            pendientes > 0
              ? `Abrir menú (${pendientes} conversación(es) necesitan tu atención)`
              : "Abrir menú"
          }
        >
          <Menu className="h-7 w-7" />
          {pendientes > 0 && <Avisos cantidad={pendientes} className="absolute right-0 top-0" />}
        </button>
      </DialogTrigger>

      <DialogPortal>
        <DialogOverlay className="bg-black/50" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 flex w-80 max-w-[85vw] flex-col bg-white shadow-xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left"
        >
          <div className="shrink-0 space-y-3 border-b-2 border-cyan-300 bg-cyan-600 p-4">
            <div className="flex items-center justify-between">
              <DialogTitle className="text-white">Menú</DialogTitle>
              <DialogClose
                className="-m-2 rounded p-2 text-white hover:bg-cyan-500/40"
                aria-label="Cerrar menú"
              >
                <X className="h-6 w-6" />
              </DialogClose>
            </div>
            {contadores && <ContadoresHelado {...contadores} enMenu />}
          </div>

          <nav className="flex-1 overflow-y-auto p-2">
            {opciones.map(({ etiqueta, icono: Icono, color, onClick, avisos = 0 }) => (
              <DialogClose key={etiqueta} asChild>
                <button type="button" onClick={onClick} className={CLASE_RENGLON}>
                  <Icono className={`h-5 w-5 shrink-0 ${color}`} />
                  <span className="flex-1">{etiqueta}</span>
                  {avisos > 0 && <Avisos cantidad={avisos} />}
                </button>
              </DialogClose>
            ))}
          </nav>

          {/* Mismo form que en la barra: ver app/auth/cerrar-sesion/route.ts. */}
          <form action="/auth/cerrar-sesion" method="post" className="shrink-0 border-t p-2">
            <button type="submit" className={CLASE_RENGLON}>
              <LogOut className="h-5 w-5 shrink-0" />
              Cerrar sesión
            </button>
          </form>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  )
}

function Avisos({ cantidad, className = "" }: { cantidad: number; className?: string }) {
  return (
    <span
      className={`flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ${className}`}
    >
      {cantidad > 9 ? "9+" : cantidad}
    </span>
  )
}
