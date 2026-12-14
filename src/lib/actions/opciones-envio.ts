'use server'

import { revalidatePath } from 'next/cache'
import { exigirPermiso } from '@/lib/auth-rol'
import { createClient } from '@/lib/supabase-server'
import type { OpcionEnvio } from '@/types/pedidos'

export async function getOpcionesEnvio(): Promise<OpcionEnvio[] | null> {
    await exigirPermiso('pedidos.ver')
    const supabase = await createClient()
    const { data, error } = await supabase.from('opciones_envio').select('*').order('id')

    if (error) {
        console.error('Error al leer las opciones de envío:', error.message)
        return null
    }
    return data
}

export async function guardarOpcionEnvio(
    id: number | null,
    datos: Pick<OpcionEnvio, 'etiqueta' | 'mensajero' | 'color'>,
) {
    await exigirPermiso('opciones-envio.escribir')

    const etiqueta = datos.etiqueta.trim()
    const mensajero = datos.mensajero.trim()
    const color = datos.color.toLowerCase()
    if (!etiqueta || etiqueta.length > 40) {
        return { error: 'Ingresá una etiqueta de hasta 40 caracteres.' }
    }
    if (mensajero.length > 100) {
        return { error: 'El mensajero puede tener hasta 100 caracteres.' }
    }
    if (!/^#[0-9a-f]{6}$/.test(color)) {
        return { error: 'Elegí un color válido.' }
    }

    const supabase = await createClient()
    const tabla = supabase.from('opciones_envio')
    const opcion = { etiqueta, mensajero, color }
    const { data, error } = await (id === null ? tabla.insert(opcion) : tabla.update(opcion).eq('id', id))
        .select('id').maybeSingle()

    return finalizarCambio(data, error)
}

export async function cambiarOpcionEnvioActiva(id: number, activa: boolean) {
    await exigirPermiso('opciones-envio.escribir')
    const supabase = await createClient()
    const { data, error } = await supabase.from('opciones_envio')
        .update({ activa }).eq('id', id).select('id').maybeSingle()

    return finalizarCambio(data, error)
}

function finalizarCambio(data: { id: number } | null, error: { code: string; message: string } | null) {
    if (error?.code === '23505') return { error: 'Ya hay una opción activa con ese color.' }
    if (error || !data) {
        if (error) console.error('Error al guardar la opción de envío:', error.message)
        return { error: 'No se pudo guardar la opción de envío.' }
    }

    revalidatePath('/')
    return { error: null }
}
