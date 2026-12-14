
"use client"

import * as React from "react"
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { AddOrderModal } from "@/components/pedidos/add-order-modal"
import type { OpcionEnvio, Pedido } from "@/types/pedidos"
import { crearMensajeWpp } from "@/lib/mensaje-utils"
import { SelectionBar } from "./selection-bar"
import { FilterBar } from "./filter-bar"
import { MessageEditor } from "./message-editor"
import { createColumns } from "@/components/pedidos/columns"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { EditOrderModal } from "./edit-order-modal"
import { EditCostoEnvioModal } from "./edit-costo-envio-modal"
import { ChatModal } from "./chat-modal"
import { botHabilitado } from "@/lib/bot-habilitado"
import { claveDiaAR } from "@/lib/zona-horaria"
import { etiquetaFecha } from "@/lib/fecha-chat"

type FilterPeriodo = 'dia' | 'semana' | 'mes' | 'todos'

export interface Filters {
  periodo: FilterPeriodo,
  /** ancla del navegador temporal en formato `YYYY-MM-DD`; '' = hoy */
  ancla: string,
  estados: string[]
  pagado: (boolean | null)[]
  mensaje_enviado: (boolean | null)[]
  direccion?: string
  telefono?: string
}

const defaultFilters: Filters = {
  periodo: 'semana',
  ancla: '',
  estados: ["pendiente", "enviado"],
  pagado: [true, false],
  mensaje_enviado: [true, false],
  direccion: '',
  telefono: '',
}

const areFiltersEqual = (f1: Filters, f2: Filters) => {
  return (
    f1.periodo === f2.periodo &&
    f1.ancla === f2.ancla &&
    f1.estados.join() === f2.estados.join() &&
    f1.pagado.join() === f2.pagado.join() &&
    f1.mensaje_enviado.join() === f2.mensaje_enviado.join() &&
    f1.direccion === f2.direccion &&
    f1.telefono === f2.telefono
  )
}

const parseFiltersFromUrl = (searchParams: URLSearchParams): Filters => {
  return {
    periodo: (searchParams.get('periodo') || defaultFilters.periodo) as FilterPeriodo,
    ancla: searchParams.get('ancla') || defaultFilters.ancla,
    estados: searchParams.get('estado')?.split(',') || defaultFilters.estados,
    pagado: searchParams.get('pagado')?.split(',').map(p => p === 'true' ? true : p === 'false' ? false : null) || defaultFilters.pagado,
    mensaje_enviado: searchParams.get('mensaje_enviado')?.split(',').map(p => p === 'true' ? true : p === 'false' ? false : null) || defaultFilters.mensaje_enviado,
    direccion: searchParams.get('direccion') || defaultFilters.direccion,
    telefono: searchParams.get('telefono') || defaultFilters.telefono,
  }
}

interface DataTableProps {
  data: Pedido[],
  pageIndex: number,
  pageSize: number,
  pageCount: number,
  rowCount: number,
  /** Teléfonos que recibieron algo no procesable por el bot y esperan a una persona. */
  telefonosRequierenAtencion?: string[],
  /** Teléfonos pausados por el rate-limit anti-DoS (aviso distinto del anterior). */
  telefonosRateLimit?: string[],
  /** Rol de solo lectura (mensajero): sin alta, edición ni acciones masivas. */
  soloLectura?: boolean,
  /** Última fecha de entrega cargada (ISO): hasta dónde navega el selector. */
  maxFechaEntregaISO?: string | null,
  opcionesEnvio: OpcionEnvio[] | null,
}

export function DataTable({
  data,
  pageIndex,
  pageSize,
  pageCount,
  rowCount,
  telefonosRequierenAtencion = [],
  telefonosRateLimit = [],
  soloLectura = false,
  maxFechaEntregaISO = null,
  opcionesEnvio,
}: DataTableProps) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState({})
  const [isAddModalOpen, setIsAddModalOpen] = React.useState(false)

  // Estados para modales
  const [editingOrderId, setEditingOrderId] = React.useState<number | null>(null)
  const [editingCostoId, setEditingCostoId] = React.useState<number | null>(null)
  const [chattingOrderId, setChattingOrderId] = React.useState<number | null>(null)
  
  // Estados para mensajes de WhatsApp
  const [mostrarEditorWpp, setMostrarEditorWpp] = React.useState(false)
  const [mensajesWpp, setMensajesWpp] = React.useState<{id: number, mensaje: string, enviado: boolean}[]>([])

  const lastSelectedRowIdRef = React.useRef<string | null>(null)
  const tableRef = React.useRef<ReturnType<typeof useReactTable<Pedido>> | null>(null)

  const handleRowSelect = React.useCallback((row: any, event: React.MouseEvent<HTMLButtonElement>) => {
    const tableInstance = tableRef.current

    if (!tableInstance) {
      row.toggleSelected()
      lastSelectedRowIdRef.current = row.id
      return
    }

    const rows = tableInstance.getRowModel().rows
    const currentIndex = rows.findIndex(r => r.id === row.id)

    if (event.shiftKey && lastSelectedRowIdRef.current) {
      const lastIndex = rows.findIndex(r => r.id === lastSelectedRowIdRef.current)

      if (currentIndex !== -1 && lastIndex !== -1) {
        const start = Math.min(currentIndex, lastIndex)
        const end = Math.max(currentIndex, lastIndex)
        const shouldSelect = !row.getIsSelected()

        setRowSelection(prev => {
          const next = { ...prev } as Record<string, boolean>
          for (let i = start; i <= end; i += 1) {
            if (shouldSelect) {
              next[rows[i].id] = true
            } else {
              delete next[rows[i].id]
            }
          }
          return next
        })

        lastSelectedRowIdRef.current = row.id
        return
      }
    }

    row.toggleSelected()
    lastSelectedRowIdRef.current = row.id
  }, [])

  const telefonosAtencionSet = React.useMemo(
    () => new Set(telefonosRequierenAtencion),
    [telefonosRequierenAtencion],
  )
  const telefonosRateLimitSet = React.useMemo(
    () => new Set(telefonosRateLimit),
    [telefonosRateLimit],
  )

  const columns = React.useMemo(() => createColumns({
    editingOrderId,
    setEditingOrderId,
    editingCostoId,
    setEditingCostoId,
    chattingOrderId,
    setChattingOrderId,
    onRowSelect: handleRowSelect,
    telefonosAtencion: telefonosAtencionSet,
    telefonosRateLimit: telefonosRateLimitSet,
    soloLectura,
    conChat: botHabilitado(),
    opcionesEnvio,
  }), [editingOrderId, editingCostoId, chattingOrderId, handleRowSelect, telefonosAtencionSet, telefonosRateLimitSet, soloLectura, opcionesEnvio])

  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  // Estado para filtros personalizados
  const [filters, setFilters] = React.useState<Filters>(() => parseFiltersFromUrl(searchParams))

  const onPaginationChange = React.useCallback((updaterOrValue: any) => {
    // TanStack devuelve una función o un valor, hay que resolverlo
    const previousState = { pageIndex, pageSize, rowCount }
    const nextState = typeof updaterOrValue === 'function'
      ? updaterOrValue(previousState)
      : updaterOrValue

    const nextIndex = nextState.pageIndex + 1
    const nextSize = nextState.pageSize

    const currentIndex = Number(searchParams.get('page') ?? pageIndex + 1) // previousState.pageIndex + 1
    const currentSize = Number(searchParams.get('limit') ?? pageSize) // previousState.pageSize

    if (nextIndex === currentIndex && nextSize === currentSize) return

    // Construimos la nueva URL
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', nextIndex.toString())
    params.set('limit', nextSize.toString())

    // Navegamos (esto recargará los datos en el servidor automáticamente)
    router.push(`${pathname}?${params.toString()}`)
  }, [searchParams, pathname, router, pageIndex, pageSize])

  const onFiltersChange = React.useCallback((newFilters: typeof filters) => {
    if (areFiltersEqual(newFilters, filters)) return

    setFilters(newFilters)
    
    // Construir URL con filtros
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', '1') // Volver a página 1 al filtrar

    params.set('estado', newFilters.estados.join(','))
    params.set('pagado', newFilters.pagado.join(','))
    params.set('mensaje_enviado', newFilters.mensaje_enviado.join(','))
    params.set('periodo', newFilters.periodo)

    // ancla vacía = hoy → no ensuciamos la URL
    if (newFilters.ancla) {
        params.set('ancla', newFilters.ancla)
    } else {
        params.delete('ancla')
    }

    // Manejo de Dirección
    if (newFilters.direccion) {
        params.set('direccion', newFilters.direccion)
    } else {
        params.delete('direccion')
    }
    // Manejo de Teléfono
    if (newFilters.telefono) {
        params.set('telefono', newFilters.telefono)
    } else {
        params.delete('telefono')
    }
    
    router.push(`${pathname}?${params.toString()}`)
  }, [searchParams, pathname, router, filters])


  React.useEffect(() => {
    const urlFilters = parseFiltersFromUrl(searchParams)
    setFilters(urlFilters)
  }, [searchParams])

  React.useEffect(() => {
    setRowSelection({})
    lastSelectedRowIdRef.current = null
  }, [ filters, pageIndex, pageSize])

  // Mide el <header> real y publica la altura en --wagy-header-h para que el
  // bloque "pantalla completa" ocupe exactamente viewport - header - padding
  // del main, sin depender de un valor hardcodeado que cambia por breakpoint.
  React.useEffect(() => {
    const el = document.querySelector("header")
    if (!el) return
    const measure = () => {
      const h = el.getBoundingClientRect().height
      document.documentElement.style.setProperty("--wagy-header-h", `${h}px`)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const table = useReactTable({
    data: data,
    columns,
    pageCount,
    manualPagination: true,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: onPaginationChange,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
      pagination: {
        pageIndex,
        pageSize,
      },
    },

  })

  tableRef.current = table

  const selectedRowsCount = Object.keys(rowSelection).length

  React.useEffect(() => {
    if (mostrarEditorWpp && mensajesWpp.length !== selectedRowsCount) {
      setMensajesWpp([])
      setMostrarEditorWpp(false)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [selectedRowsCount])

  const generarMensajesWpp = React.useCallback(async () => {
    const selectedRows = table.getFilteredSelectedRowModel().rows
    const mensajes = selectedRows.map(row => {
      const pedido = row.original as Pedido
      return {
        id: pedido.id,
        mensaje: crearMensajeWpp(pedido),
        enviado: pedido.mensaje_enviado
      }
    })

    setMensajesWpp(mensajes)
    setMostrarEditorWpp(true)
  }, [table])

  return (
    <div className="flex flex-col gap-2">
      {/* Bloque "pantalla completa": selección + filtros + tabla + paginación
          ocupan siempre al menos el viewport (menos header y padding del main),
          así el editor de mensajes se posiciona por debajo y no le come alto a
          la tabla al abrirse. */}
      <div className="flex flex-col gap-2 min-h-[calc(100dvh-var(--wagy-header-h,4rem)-1.5rem)]">
      {!soloLectura && selectedRowsCount > 0 && (
        <div className="shrink-0">
          <SelectionBar
            selectedRowsCount={selectedRowsCount}
            table={table}
            generarMensajesWpp={generarMensajesWpp}
            setRowSelection={setRowSelection}
            opcionesEnvio={opcionesEnvio}
          />
        </div>
      )}

      <div className="shrink-0">
        <FilterBar
          table={table}
          onFiltersChange={onFiltersChange}
          onAddOrder={soloLectura ? undefined : () => setIsAddModalOpen(true)}
          currentFilters={filters}
          maxFechaEntregaISO={maxFechaEntregaISO}
        />
      </div>

      {/* ---- TABLA (cuerpo scrolleable, encabezado sticky) ----
          El contenedor interno de <Table> (data-slot=table-container) ya trae
          overflow-x-auto, así que lo convertimos en el área scrolleable (alto
          completo) para que el thead sticky se ancle a él. */}
      <div className="rounded-md border flex-1 min-h-0 flex flex-col [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:overflow-auto">
        <Table>
          <TableHeader className="bg-cyan-700 sticky top-0 z-10">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-cyan-700">
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead className="text-white bg-cyan-700" key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row, index) => {
                // Separador de día: solo tiene sentido cuando la vista puede
                // mostrar pedidos de más de un día (semana/mes/todos) — en
                // "día" todas las filas comparten fecha_entrega, así que
                // separar sería ruido. Se agrupa por fecha_entrega (no por
                // created_at): es la fecha por la que ordena/filtra el
                // listado (ver pedidos-listado.ts) y la data ya llega
                // ordenada por ese campo, así que alcanza con comparar contra
                // la fila anterior en el orden actual de la tabla.
                const filas = table.getRowModel().rows
                const diaActual = claveDiaAR(new Date(row.original.fecha_entrega))
                const diaAnterior = index > 0
                  ? claveDiaAR(new Date(filas[index - 1].original.fecha_entrega))
                  : null
                const mostrarSeparador = filters.periodo !== 'dia' && diaActual !== diaAnterior

                return (
                  <React.Fragment key={row.id}>
                    {mostrarSeparador && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell
                          colSpan={columns.length}
                          className="bg-slate-100 py-1 px-3 text-[11px] font-medium text-slate-500 border-y"
                        >
                          {etiquetaFecha(row.original.fecha_entrega)}
                        </TableCell>
                      </TableRow>
                    )}
                    <TableRow
                      data-state={row.getIsSelected() && "selected"}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  </React.Fragment>
                )
              })
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  No hay pedidos.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      
      <div className="shrink-0 flex items-center justify-between space-x-2 py-1">
        <div className="text-sm text-muted-foreground">
          {'Mostrando '}
          
          <select
            className="text-sm text-muted-foreground"
            value={table.getState().pagination.pageSize}
            onChange={e => {
              table.setPageSize(Number(e.target.value)) 
            }}
          >
            {[10, 20, 30, 40, 50].map(pageSize => (
              <option key={pageSize} value={pageSize}>
                {pageSize}
              </option>
            ))}
          </select>

          {' pedidos por página.'}
        </div>

        <div 
          className="text-sm text-muted-foreground"         
        >
          {'Ir a la '} 
            <span
              className="underline cursor-pointer"
              onClick={() => table.setPageIndex(0)}
              aria-disabled={!table.getCanPreviousPage()}
              style={{ cursor: table.getCanPreviousPage() ? 'pointer' : 'not-allowed', opacity: table.getCanPreviousPage() ? 1 : 0.5 }}
            >
              primer
            </span>
            /
            <span
              className="underline cursor-pointer"
              onClick={() => table.setPageIndex(table.getPageCount() - 1)}
              aria-disabled={!table.getCanNextPage()}
              style={{ cursor: table.getCanNextPage() ? 'pointer' : 'not-allowed', opacity: table.getCanNextPage() ? 1 : 0.5 }}
            >
              última
            </span>
          {' página'}
        </div>
        
        

        <div className="flex items-center space-x-2">
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Anterior
          </Button>
          <div className="text-sm font-medium">
            Página {table.getPageCount() === 0 ? 0 : table.getState().pagination.pageIndex + 1} de {table.getPageCount() }
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Siguiente
          </Button>


        </div>
      </div>
      </div>
      {/* /bloque pantalla completa */}

      {/* Editor de mensajes de WhatsApp — vive fuera del bloque de viewport,
          así al abrirse aparece debajo (el propio editor hace scrollIntoView) */}
      {!soloLectura && mostrarEditorWpp && mensajesWpp.length > 0 && (
        <div>
          <MessageEditor
            mensajes={mensajesWpp}
            onClose={() => setMostrarEditorWpp(false)}
          />
        </div>
      )}

      {!soloLectura && (
        <AddOrderModal
          open={isAddModalOpen}
          onOpenChange={setIsAddModalOpen}
        />
      )}

      {!soloLectura && editingOrderId !== null && (
        <EditOrderModal
          open={true}
          onOpenChange={(isOpen) => {
            if (!isOpen) setEditingOrderId(null)
          }}
          pedido={data.find(p => p.id === editingOrderId)!}
          opcionesEnvio={opcionesEnvio}
        />
      )}

      {editingCostoId !== null && (
        <EditCostoEnvioModal
          id={editingCostoId}
          costoEnvio={data.find(p => p.id === editingCostoId)?.costo_envio || 0}
          open={true}
          onOpenChange={(isOpen) => {
            if (!isOpen) setEditingCostoId(null)
          }}
        />
      )}

      {!soloLectura && botHabilitado() && chattingOrderId !== null && (
        <ChatModal
          open={true}
          onOpenChange={(isOpen) => {
            if (!isOpen) setChattingOrderId(null)
          }}
          telefono={data.find(p => p.id === chattingOrderId)!.telefono}
          pedidoId={chattingOrderId}
        />
      )}
    </div>
  )
}
