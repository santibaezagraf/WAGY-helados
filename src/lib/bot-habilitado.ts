import type { Accion } from '@/lib/rol'

/**
 * ¿Este deployment tiene el bot de WhatsApp?
 *
 * El bot vive SOLO en dev/staging (con su base aparte). En producción no corre,
 * así que todo lo que en el dashboard depende de él (menú y página de
 * conversaciones, chat manual, página de modelos/uso de tokens, alerta de
 * fallback, opción "Borrador") es una función que no sirve y muestra
 * información vacía o engañosa al cliente.
 *
 * OPT-IN a propósito: solo `NEXT_PUBLIC_BOT_HABILITADO=1` lo prende. Sin la
 * variable (el caso de prod) queda apagado, así que olvidarse de configurarla
 * en un deployment nuevo esconde el bot en vez de mostrarlo. Para dev va en
 * `.env.development.local`; un deployment de staging en Vercel la tiene que
 * declarar en sus env vars.
 *
 * `NEXT_PUBLIC_` porque la leen también componentes cliente (header, tabla,
 * modal de edición). Next la inlinea en el BUILD: cambiarla en Vercel exige un
 * redeploy, como cualquier otra `NEXT_PUBLIC_*`. Tiene que quedar escrita
 * literal (`process.env.NEXT_PUBLIC_BOT_HABILITADO`) para que el inlineo la vea.
 */
export function botHabilitado(): boolean {
    return process.env.NEXT_PUBLIC_BOT_HABILITADO === '1'
}

/**
 * Acciones que solo tienen sentido con el bot corriendo. `exigirPermiso` las
 * rechaza cuando el bot está apagado, así que esconder la UI no es la única
 * barrera: un server action llamado a mano tampoco responde.
 */
const ACCIONES_DEL_BOT: ReadonlySet<Accion> = new Set<Accion>([
    'chat.ver',
    'chat.escribir',
    'chat.moderar',
    'modelos.ver',
    'alertas.resolver',
])

export function esAccionDelBot(accion: Accion): boolean {
    return ACCIONES_DEL_BOT.has(accion)
}
