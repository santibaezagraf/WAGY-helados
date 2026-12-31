"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowLeft,
  Clock,
  FileSpreadsheet,
  Info,
  Loader2,
  Receipt,
  ShoppingBag,
  Truck,
  UserX,
  Users,
} from "lucide-react"
import { DateRangeSelector } from "@/components/balances/date-range-selector"
import { TablaReporte } from "@/components/reportes/tabla-reporte"
import { Button } from "@/components/ui/button"
import { obtenerReporte } from "@/lib/actions/reportes"
import {
  AGRUPACIONES,
  MINIMOS_DIAS,
  MINIMOS_PEDIDOS,
  TIPOS_REPORTE,
  consultaAParams,
  nombreArchivo,
  type Agrupacion,
  type ConsultaReporte,
  type MinimoDias,
  type MinimoPedidos,
  type TipoReporte,
} from "@/lib/reportes/consulta"
import type { Reporte } from "@/lib/reportes/base"
import {
  TEXTOS_AGRUPACION,
  TEXTOS_REPORTE,
  textoMinDias,
  textoMinPedidos,
  textoRango,
  textoValor,
} from "@/lib/reportes/textos"
import { cn } from "@/lib/utils"
import { fechaISOAR, sumarDiasAR } from "@/lib/zona-horaria"

const ICONOS: Record<TipoReporte, React.ReactNode> = {
  pedidos: <ShoppingBag className="h-4 w-4" />,
  envios: <Truck className="h-4 w-4" />,
  clientes: <Users className="h-4 w-4" />,
  gastos: <Receipt className="h-4 w-4" />,
  pendientes: <Clock className="h-4 w-4" />,
  inactivos: <UserX className="h-4 w-4" />,
}

/** Escribir una fecha dispara un cambio por tecla: se espera a que termine. */
const ESPERA_MS = 300

const subtitulo = (consulta: ConsultaReporte) =>
  consulta.que === "inactivos"
    ? `${textoMinPedidos(consulta.minPedidos)} pedidos, ${textoMinDias(consulta.minDias)} sin comprar`
    : textoRango(consulta)

/** `clave` dice de qué consulta es: si no es la elegida ahora, no se muestra. */
type Resultado = { clave: string; reporte: Reporte | null; error: string | null }

export function PanelReportes() {
  const [rango, setRango] = React.useState<{ desde: string; hasta: string } | null>(null)
  const [que, setQue] = React.useState<TipoReporte>("pedidos")
  const [agrupar, setAgrupar] = React.useState<Agrupacion>("nada")
  const [minPedidos, setMinPedidos] = React.useState<MinimoPedidos>(3)
  const [minDias, setMinDias] = React.useState<MinimoDias>(30)
  const [intento, setIntento] = React.useState(0)
  const [resultado, setResultado] = React.useState<Resultado | null>(null)

  const consulta: ConsultaReporte | null =
    que === "inactivos" ? { que, minPedidos, minDias } : rango && { que, agrupar, ...rango }
  const clave = consulta && `${consultaAParams(consulta)}#${intento}`

  const handleRango = React.useCallback((inicio: Date, finExclusivo: Date) => {
    setRango({ desde: fechaISOAR(inicio), hasta: fechaISOAR(sumarDiasAR(finExclusivo, -1)) })
  }, [])

  React.useEffect(() => {
    if (!clave) return
    let vigente = true
    const timer = setTimeout(async () => {
      const pedida = Object.fromEntries(new URLSearchParams(clave.split("#")[0]))
      let nuevo: Resultado
      try {
        nuevo = { clave, ...(await obtenerReporte(pedida)) }
      } catch {
        // Sin conexión, sesión vencida o deploy nuevo: el action ni llegó a correr.
        nuevo = { clave, reporte: null, error: "No se pudo conectar. Probá de nuevo o recargá la página." }
      }
      if (vigente) setResultado(nuevo)
    }, ESPERA_MS)
    return () => {
      vigente = false
      clearTimeout(timer)
    }
  }, [clave])

  const actual = resultado?.clave === clave ? resultado : null
  const reporte = actual?.reporte ?? null

  return (
    <div className="mx-auto w-full px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors"
            title="Volver a pedidos"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-2xl font-bold sm:text-3xl">Reportes</h1>
        </div>
        {consulta && <BotonExcel consulta={consulta} habilitado={!!reporte && reporte.filas.length > 0} />}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(280px,340px)_1fr]">
        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <Opciones titulo="Qué ver">
            {TIPOS_REPORTE.map((t) => (
              <Opcion key={t} ancha={t === "pendientes" || t === "inactivos"} elegida={t === que} onClick={() => setQue(t)}>
                {ICONOS[t]}
                {TEXTOS_REPORTE[t].titulo}
              </Opcion>
            ))}
          </Opciones>
          {que === "inactivos" && (
            <>
              <Opciones titulo="Pedidos que hicieron">
                {MINIMOS_PEDIDOS.map((n) => (
                  <Opcion key={n} elegida={n === minPedidos} onClick={() => setMinPedidos(n)}>
                    {textoMinPedidos(n)}
                  </Opcion>
                ))}
              </Opciones>
              <Opciones titulo="Sin comprar hace">
                {MINIMOS_DIAS.map((n) => (
                  <Opcion key={n} elegida={n === minDias} onClick={() => setMinDias(n)}>
                    {textoMinDias(n)}
                  </Opcion>
                ))}
              </Opciones>
            </>
          )}
          {/* Se oculta en vez de sacarse: al volver a montarse, el selector pierde las fechas elegidas. */}
          <div className={que === "inactivos" ? "hidden" : "space-y-4"}>
            <Opciones titulo="Agrupar por">
              {AGRUPACIONES.map((a) => (
                <Opcion key={a} ancha={a === "dia_semana"} elegida={a === agrupar} onClick={() => setAgrupar(a)}>
                  {TEXTOS_AGRUPACION[a]}
                </Opcion>
              ))}
            </Opciones>
            <DateRangeSelector onDateRangeChange={handleRango} />
          </div>
        </aside>

        <main className="min-w-0 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              {TEXTOS_REPORTE[que].titulo}
              {consulta && <span className="font-normal text-gray-500"> · {subtitulo(consulta)}</span>}
            </h2>
            <p className="text-sm text-gray-500">{TEXTOS_REPORTE[que].descripcion}</p>
          </div>

          {!actual ? (
            <div className="flex items-center justify-center rounded-xl border border-gray-200 bg-white p-16" role="status">
              <Loader2 className="h-8 w-8 animate-spin text-cyan-600" />
              <span className="ml-3 text-gray-600">Armando el reporte...</span>
            </div>
          ) : !reporte ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-10 text-center" role="alert">
              <p className="text-sm text-red-700">{actual.error}</p>
              <Button variant="outline" size="sm" onClick={() => setIntento((n) => n + 1)}>
                Reintentar
              </Button>
            </div>
          ) : (
            <>
              <div className={`grid gap-4 sm:grid-cols-2 ${reporte.totales.length === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
                {reporte.totales.map((t) => (
                  <div key={t.titulo} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                    <div className="text-xs font-medium uppercase tracking-wide text-gray-600">{t.titulo}</div>
                    <div className="mt-1 text-xl font-semibold tabular-nums text-gray-900 sm:text-2xl">
                      {textoValor(t.valor, t.tipo)}
                    </div>
                    {t.detalle && <div className="mt-0.5 text-xs text-gray-600">{t.detalle}</div>}
                  </div>
                ))}
              </div>

              {reporte.notas.map((nota) => (
                <p key={nota} className="flex items-start gap-2 text-sm text-gray-600">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                  {nota}
                </p>
              ))}

              {/* La key reinicia la paginación al cambiar de consulta. */}
              <TablaReporte key={actual.clave} columnas={reporte.columnas} filas={reporte.filas} />
            </>
          )}
        </main>
      </div>
    </div>
  )
}

function Opciones({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-lg border bg-white p-4 shadow-sm">
      <legend className="sr-only">{titulo}</legend>
      <div aria-hidden className="mb-3 text-lg font-semibold">
        {titulo}
      </div>
      <div className="grid grid-cols-2 gap-2">{children}</div>
    </fieldset>
  )
}

function Opcion({
  elegida,
  ancha = false,
  onClick,
  children,
}: {
  elegida: boolean
  /** Ocupa las dos columnas, para los nombres largos. */
  ancha?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      aria-pressed={elegida}
      onClick={onClick}
      className={cn(
        ancha && "col-span-2",
        elegida && "border-cyan-600 bg-cyan-50 text-cyan-800 hover:bg-cyan-50 hover:text-cyan-800",
      )}
    >
      {children}
    </Button>
  )
}

/**
 * Baja el archivo con fetch y no con un link común para poder mostrar que se está
 * armando y avisar si falló.
 */
function BotonExcel({ consulta, habilitado }: { consulta: ConsultaReporte; habilitado: boolean }) {
  const [bajando, setBajando] = React.useState(false)
  const [error, setError] = React.useState(false)

  const descargar = async () => {
    setBajando(true)
    setError(false)
    try {
      const res = await fetch(`/reportes/excel?${consultaAParams(consulta)}`)
      // Con la sesión vencida, el proxy redirige a /login y fetch lo sigue: llega
      // un 200 con HTML adentro.
      if (!res.ok || !res.headers.get("content-type")?.includes("spreadsheetml")) throw new Error(`HTTP ${res.status}`)
      const url = URL.createObjectURL(await res.blob())
      const link = document.createElement("a")
      link.href = url
      link.download = nombreArchivo(consulta)
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      console.error("Error al bajar el Excel:", e)
      setError(true)
    }
    setBajando(false)
  }

  return (
    <div className="flex items-center gap-3">
      {error && (
        <span className="text-sm text-red-600" role="alert">
          No se pudo bajar el Excel. Probá de nuevo.
        </span>
      )}
      <Button onClick={descargar} disabled={!habilitado || bajando} className="bg-emerald-600 text-white hover:bg-emerald-700">
        {bajando ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
        {bajando ? "Armando el Excel..." : "Descargar Excel"}
      </Button>
    </div>
  )
}
