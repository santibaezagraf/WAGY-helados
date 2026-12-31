/**
 * Unifica los teléfonos de los pedidos. Se cargan a mano y el mismo cliente
 * aparece como "+54 9 3442 47-5112", "3442 475112" o "475112": sin esto sería
 * tres clientes distintos.
 *
 * Mismo criterio que la base de compradores que se le pasó al cliente en
 * diciembre de 2026: 10 dígitos (característica + número, sin +54, sin 9 y sin
 * 15), y a los de 6 dígitos se les completa la característica local.
 */

/** Concepción del Uruguay. */
const CARACTERISTICA_LOCAL = '3442'

/** Los 10 dígitos, o null si no es un teléfono ("buscaron", ".", "111"). */
export function unificarTelefono(crudo: string | null | undefined): string | null {
    let digitos = (crudo ?? '').replace(/\D/g, '')

    if (digitos.length > 10 && digitos.startsWith('54')) digitos = digitos.slice(2)
    if (digitos.length > 10 && digitos.startsWith('9')) digitos = digitos.slice(1)
    if (digitos.length > 10 && digitos.startsWith('0')) digitos = digitos.slice(1)
    // "3442 15 475112": el 15 va después de la característica.
    if (digitos.length === 12) digitos = digitos.replace(/^(\d{4})15(\d{6})$/, '$1$2')
    if (digitos.length === 8) digitos = digitos.replace(/^15(\d{6})$/, '$1')
    if (digitos.length === 6) digitos = CARACTERISTICA_LOCAL + digitos

    if (digitos.length !== 10) return null
    // Relleno para pasar el campo obligatorio: 111111, 0000000000.
    if (/^(\d)\1*$/.test(digitos.slice(-6))) return null
    return digitos
}

/** Link que abre el chat con un teléfono ya unificado. El 9 va por ser celular argentino. */
export const linkWhatsApp = (telefono: string) => `https://wa.me/549${telefono}`
