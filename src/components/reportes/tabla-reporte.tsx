"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { esNumero, type Columna, type Fila } from "@/lib/reportes/base"
import { linkWhatsApp } from "@/lib/reportes/telefono"
import { textoValor } from "@/lib/reportes/textos"

const POR_PAGINA = 50

/** Dibuja cualquier reporte a partir de sus columnas. */
export function TablaReporte({ columnas, filas }: { columnas: Columna[]; filas: Fila[] }) {
  const [pagina, setPagina] = React.useState(0)

  if (filas.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-16 text-center text-gray-500">
        No hay datos en este período.
      </div>
    )
  }

  const desde = pagina * POR_PAGINA
  const visibles = filas.slice(desde, desde + POR_PAGINA)

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <Table>
        <TableHeader className="bg-gray-50">
          <TableRow>
            {columnas.map((c) => (
              <TableHead key={c.clave} className={esNumero(c.tipo) ? "text-right" : undefined}>
                {c.titulo}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {visibles.map((fila, i) => (
            <TableRow key={desde + i}>
              {columnas.map((c) => {
                const texto = textoValor(fila[c.clave] ?? null, c.tipo)
                return (
                  <TableCell
                    key={c.clave}
                    className={esNumero(c.tipo) ? "text-right tabular-nums" : "max-w-64 truncate"}
                    title={c.tipo === "texto" ? texto : undefined}
                  >
                    {c.tipo === "whatsapp" ? (
                      <a
                        href={linkWhatsApp(String(fila[c.clave]))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-emerald-700 hover:underline"
                      >
                        {texto}
                      </a>
                    ) : (
                      texto
                    )}
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {filas.length > POR_PAGINA && (
        <div className="flex items-center justify-between gap-3 border-t border-gray-200 px-4 py-3 text-sm text-gray-600">
          <span>
            {(desde + 1).toLocaleString("es-AR")} a {(desde + visibles.length).toLocaleString("es-AR")} de{" "}
            {filas.length.toLocaleString("es-AR")}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Página anterior"
              disabled={pagina === 0}
              onClick={() => setPagina((p) => p - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Página siguiente"
              disabled={desde + POR_PAGINA >= filas.length}
              onClick={() => setPagina((p) => p + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
