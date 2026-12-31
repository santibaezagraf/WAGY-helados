import { redirect } from 'next/navigation'
import { sesionActual } from '@/lib/auth-rol'
import { puede } from '@/lib/rol'
import { Header } from '@/components/ui/header'
import { PanelReportes } from '@/components/reportes/panel-reportes'

/** Consultas del dueño sobre la base (pedidos, envíos, clientes, gastos), con descarga a Excel. */
export default async function ReportesPage() {
    const sesion = await sesionActual()
    if (!sesion) redirect('/login')
    if (!puede(sesion.rol, 'reportes.ver')) redirect('/')

    return (
        <div className="min-h-screen bg-gray-50">
            <Header rol={sesion.rol} />
            <PanelReportes />
        </div>
    )
}
