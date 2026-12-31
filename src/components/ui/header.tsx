"use client"

import { Logo } from "@/components/ui/logo"
import { Button } from "@/components/ui/button"
import { PriceListModal } from "@/components/pedidos/price-list-modal"
import { OpcionesEnvioModal } from "@/components/pedidos/opciones-envio-modal"
import { AddGastoModal } from "@/components/gastos/add-gasto-modal"
import * as React from "react"
import { Tags, BarChart3, Receipt, MessageCircle, ShieldAlert, Cpu, Truck, FileSpreadsheet } from "lucide-react"
import { useRouter, usePathname } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase-client"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ChatModal } from "@/components/pedidos/chat-modal"
import { NotificacionesEntrantes } from "@/components/ui/notificaciones-entrantes"
import { AlertaModelo } from "@/components/ui/alerta-modelo"
import { marcaPendiente, type Conversacion } from "@/lib/conversaciones-utils"
import { puede, type Rol } from "@/lib/rol"
import { botHabilitado } from "@/lib/bot-habilitado"
import type { ContadoresHelados } from "@/lib/data/pedidos-listado"
import type { OpcionEnvio } from "@/types/pedidos"
import { ContadoresHelado } from "@/components/ui/contadores-helado"
import { MenuLateral, type OpcionHeader } from "@/components/ui/menu-lateral"
import { LogOut, UserRound } from "lucide-react"

interface HeaderProps {
  /** Conversaciones recientes (cualquier teléfono con actividad), con flag de
   *  requiere_atencion para resaltar las que esperan a una persona. */
  conversacionesIniciales?: Conversacion[]
  /** Rol de quien está mirando. Sin rol se asume lo más restrictivo (mensajero). */
  rol?: Rol
  /** Contadores de helados del período. Solo los pasa el dashboard (`/`), que es
   *  la única página con contexto de filtros; en el resto no se muestran. */
  contadores?: ContadoresHelados
  opcionesEnvio?: OpcionEnvio[] | null
}

export function Header({ conversacionesIniciales = [], rol, contadores, opcionesEnvio }: HeaderProps) {
  // Fail-closed: si no llega el rol, se muestra la versión más restringida.
  const esAdmin = puede(rol ?? 'mensajero', 'pedidos.escribir')
  const puedeConfigurarEnvios = puede(rol ?? 'mensajero', 'opciones-envio.escribir')
  // Chats, modelos y alertas del bot: solo para admin Y en un deployment con bot
  // (dev/staging). En prod el bot no corre y esas funciones no sirven.
  const conBot = esAdmin && botHabilitado()
  const [priceListModalOpen, setPriceListModalOpen] = React.useState(false)
  const [opcionesEnvioOpen, setOpcionesEnvioOpen] = React.useState(false)
  const [addGastoModalOpen, setAddGastoModalOpen] = React.useState(false)
  // Directorio de conversaciones recientes. El servidor es la fuente de verdad;
  // Realtime mueve al frente la que recibe actividad. Abrir un chat NO lo saca:
  // solo limpia su resaltado de "requiere atención".
  const [conversaciones, setConversaciones] = React.useState<Conversacion[]>(conversacionesIniciales)
  // Teléfono del chat abierto desde el menú (sin pedido asociado).
  const [chatTelefono, setChatTelefono] = React.useState<string | null>(null)
  const router = useRouter()
  const pathname = usePathname()
  const esRutaConVolver = pathname !== "/" && pathname !== "/login" && pathname !== "/precios"

  // Re-sincronizamos con el servidor cuando cambia (navegación/revalidación).
  React.useEffect(() => {
    setConversaciones(conversacionesIniciales)
  }, [conversacionesIniciales])

  // En vivo: cualquier mensaje nuevo mueve su conversación al frente; si es un
  // media/ubicación de un cliente, además la marca como pendiente.
  React.useEffect(() => {
    // Sin menú de chats (mensajero, o deployment sin bot) no se abre el canal.
    if (!conBot) return
    const supabase = createClient()
    const channel = supabase
      .channel("conversaciones-header")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "mensajes_chat" },
        (payload) => {
          const fila = payload.new as {
            rol?: string
            tipo?: string
            telefono?: string | null
            procesado?: boolean
          }
          if (!fila.telefono) return
          const tel = fila.telefono
          const esPendiente = marcaPendiente(fila)
          setConversaciones((prev) => {
            const previa = prev.find((c) => c.telefono === tel)
            const resto = prev.filter((c) => c.telefono !== tel)
            return [
              {
                telefono: tel,
                requiereAtencion: esPendiente || previa?.requiereAtencion || false,
                // El motivo (rate-limit vs genérico) lo confirma el evento de
                // atencion_humana que sigue a este insert; hasta que llegue,
                // conservamos el que ya teníamos.
                motivoAtencion: previa?.motivoAtencion ?? null,
              },
              ...resto,
            ]
          })
        },
      )
      // En vivo también: cuando el bot delega a un humano (consulta_negocio o
      // pregunta_negocio embebida en un mensaje con más intenciones), marca
      // `requiere_atencion=true` en atencion_humana. Sin escuchar esta tabla el
      // badge del header solo lo tomaba en el reload inicial. El flag se limpia
      // (requiere_atencion=false) al abrir el chat o cuando el operador escribe,
      // así que reflejamos ambas transiciones para mantener el badge en sync.
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "atencion_humana" },
        (payload) => {
          const fila = payload.new as {
            telefono?: string
            requiere_atencion?: boolean
            motivo_atencion?: string | null
          } | null
          if (!fila?.telefono) return
          const tel = fila.telefono
          const requiere = fila.requiere_atencion === true
          const motivo = requiere && fila.motivo_atencion === 'rate_limit' ? 'rate_limit' : null
          setConversaciones((prev) => {
            const previa = prev.find((c) => c.telefono === tel)
            // Si el teléfono no está en la lista y hay que marcarlo, lo sumamos
            // al frente; si ya está, solo actualizamos su flag in-place (no lo
            // movemos: no llegó un mensaje nuevo, solo cambió el estado).
            if (!previa) {
              return requiere
                ? [{ telefono: tel, requiereAtencion: true, motivoAtencion: motivo }, ...prev]
                : prev
            }
            return prev.map((c) =>
              c.telefono === tel ? { ...c, requiereAtencion: requiere, motivoAtencion: motivo } : c,
            )
          })
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [conBot])

  const pendientes = conversaciones.filter((c) => c.requiereAtencion).length

  // Abrir un chat: limpia su resaltado de pendiente (al abrir, el modal ya marca
  // atendido en la DB), pero la conversación queda en la lista para volver.
  const abrirChat = React.useCallback((tel: string) => {
    setConversaciones((prev) =>
      prev.map((c) => (c.telefono === tel ? { ...c, requiereAtencion: false } : c)),
    )
    setChatTelefono(tel)
  }, [])

  // Una sola lista para la barra (apaisado) y el menú lateral (vertical): una
  // opción nueva se suma acá y aparece en los dos.
  const opciones: OpcionHeader[] = [
    ...(esAdmin
      ? [
          {
            etiqueta: "+ Gasto",
            icono: Receipt,
            color: "text-rose-600",
            onClick: () => setAddGastoModalOpen(true),
          },
          {
            etiqueta: "Balances",
            icono: BarChart3,
            color: "text-emerald-600",
            onClick: () => router.push("/balances"),
          },
          {
            etiqueta: "Reportes",
            icono: FileSpreadsheet,
            color: "text-violet-600",
            title: "Consultar pedidos, envíos, clientes y gastos, y bajarlos a Excel",
            onClick: () => router.push("/reportes"),
          },
        ]
      : []),
    ...(conBot
      ? [
          {
            etiqueta: "Modelos",
            icono: Cpu,
            color: "text-indigo-600",
            title: "Estado de los modelos LLM y uso de tokens",
            onClick: () => router.push("/modelos"),
          },
        ]
      : []),
    ...(esAdmin
      ? [
          {
            etiqueta: "Listas de Precios",
            etiquetaCorta: "Precios",
            icono: Tags,
            color: "text-cyan-600",
            onClick: () => setPriceListModalOpen(true),
          },
        ]
      : []),
    ...(puedeConfigurarEnvios && opcionesEnvio !== undefined
      ? [
          {
            etiqueta: "Mensajeros",
            icono: Truck,
            color: "text-cyan-600",
            onClick: () => setOpcionesEnvioOpen(true),
          },
        ]
      : []),
    // Perfil (y salir, más abajo): los dos roles. Sin logout, un dispositivo que
    // quedó logueado como mensajero no se puede volver a usar.
    {
      etiqueta: "Mi perfil",
      icono: UserRound,
      color: "text-slate-700",
      onClick: () => router.push("/perfil"),
    },
  ]

  // En el menú lateral los chats son un renglón más que lleva al inbox completo
  // (que ya está pensado para celular), en vez del desplegable de la barra.
  const opcionesMenu: OpcionHeader[] = conBot
    ? [
        {
          etiqueta: "Conversaciones",
          icono: MessageCircle,
          color: "text-cyan-600",
          avisos: pendientes,
          onClick: () => router.push("/conversaciones"),
        },
        ...opciones,
      ]
    : opciones

  return (
    <>
      <header className="shrink-0 bg-cyan-600 border-b-2 border-cyan-300 shadow-sm">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className={`flex items-center justify-between gap-3 py-2${opcionesEnvio !== undefined ? " flex-wrap" : ""}`}>
            {/* Pantalla vertical (celular): menú a la izquierda, logo a la derecha
                y nada más. `vertical` está definida en globals.css. */}
            <div className="hidden vertical:block">
              <MenuLateral opciones={opcionesMenu} contadores={contadores} pendientes={conBot ? pendientes : 0} />
            </div>

            {esRutaConVolver ? (
              <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                <Logo size="sm" />
                <h1 className="text-lg sm:text-xl font-bold text-slate-800">
                  WAGY Helados
                </h1>
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                <Logo size="sm" />
                {/* En dos renglones hasta que sobre lugar: con los contadores y
                    todos los botones, la barra no entra en una notebook. En vertical
                    solo está el logo y sobra. */}
                <h1 className="w-min vertical:w-auto text-lg sm:text-xl font-bold text-slate-800 min-[1700px]:w-auto">
                  WAGY Helados
                </h1>
              </div>
            )}

            {/* Contadores del período: solo el dashboard los pasa. */}
            {contadores && (
              <div className="vertical:hidden">
                <ContadoresHelado {...contadores} />
              </div>
            )}

            <div className="flex items-center gap-2 vertical:hidden">
              {conBot && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="relative flex items-center p-1 rounded hover:bg-cyan-500/40"
                    title={
                      pendientes > 0
                        ? `${pendientes} conversación(es) necesitan tu atención`
                        : "Conversaciones recientes"
                    }
                  >
                    <MessageCircle className="h-5 w-5 text-white" />
                    {pendientes > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                        {pendientes > 9 ? "9+" : pendientes}
                      </span>
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 max-h-[70vh] overflow-y-auto">
                  <DropdownMenuLabel>Conversaciones recientes</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {conversaciones.length === 0 ? (
                    <div className="px-2 py-3 text-xs text-slate-500 text-center">
                      Sin conversaciones recientes
                    </div>
                  ) : (
                    conversaciones.map((c) => (
                      <DropdownMenuItem
                        key={c.telefono}
                        onClick={() => abrirChat(c.telefono)}
                        className="gap-2"
                        title={
                          c.motivoAtencion === "rate_limit"
                            ? "Superó el límite de mensajes por hora — el bot se pausó"
                            : c.requiereAtencion
                              ? "Espera intervención humana"
                              : undefined
                        }
                      >
                        <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                          {c.motivoAtencion === "rate_limit" ? (
                            <ShieldAlert className="h-3.5 w-3.5 text-orange-600" />
                          ) : (
                            <span
                              className={`h-2 w-2 rounded-full ${
                                c.requiereAtencion ? "bg-amber-500" : "bg-transparent"
                              }`}
                            />
                          )}
                        </span>
                        <span className={c.requiereAtencion ? "font-medium" : ""}>{c.telefono}</span>
                      </DropdownMenuItem>
                    ))
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => router.push("/conversaciones")}
                    className="justify-center text-xs font-medium text-cyan-700"
                  >
                    Ver todas las conversaciones
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              )}
              {opciones.map(({ etiqueta, etiquetaCorta, icono: Icono, color, title, onClick }) => (
                <Button
                  key={etiqueta}
                  size="sm"
                  onClick={onClick}
                  className={`gap-2 bg-white ${color} hover:bg-slate-100 font-medium`}
                  title={title}
                >
                  <Icono className="h-4 w-4" />
                  {etiquetaCorta ? (
                    <>
                      <span className="hidden min-[1700px]:inline">{etiqueta}</span>
                      <span className="min-[1700px]:hidden">{etiquetaCorta}</span>
                    </>
                  ) : (
                    etiqueta
                  )}
                </Button>
              ))}
              {/* Form común contra un route handler, no un server action: ver el
                  comentario en app/auth/cerrar-sesion/route.ts. */}
              <form action="/auth/cerrar-sesion" method="post">
                <Button
                  type="submit"
                  size="sm"
                  className="gap-2 bg-white text-slate-700 hover:bg-slate-100 font-medium"
                  title="Cerrar sesión"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="sr-only">Cerrar sesión</span>
                </Button>
              </form>
            </div>
          </div>
        </div>
      </header>

      {/* Aviso de ops: el bot cayó al modelo de fallback (429/TPD del primario). */}
      {conBot && <AlertaModelo />}

      {esAdmin && (
        <>
          <PriceListModal
            open={priceListModalOpen}
            onOpenChange={setPriceListModalOpen}
          />

          <AddGastoModal
            open={addGastoModalOpen}
            onOpenChange={setAddGastoModalOpen}
          />
        </>
      )}

      {puedeConfigurarEnvios && opcionesEnvioOpen && opcionesEnvio !== undefined && (
        <OpcionesEnvioModal opciones={opcionesEnvio} onClose={() => setOpcionesEnvioOpen(false)} />
      )}

      {/* Chat abierto desde la campana (por teléfono, sin pedido asociado). */}
      {conBot && chatTelefono !== null && (
        <ChatModal
          open={true}
          onOpenChange={(isOpen) => {
            if (!isOpen) setChatTelefono(null)
          }}
          telefono={chatTelefono}
        />
      )}

      {/* Toasts globales de notificaciones entrantes (mensajes de cliente con
          toma humana activa y chat cerrado). Al clickearlos, abren el chat de
          ese teléfono. */}
      {conBot && <NotificacionesEntrantes onAbrirChat={abrirChat} />}
    </>
  )
}
