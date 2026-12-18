// Qué rutas pasan por el gate de sesión de src/proxy.ts. Puro, sin imports: lo
// usan el proxy y su test.

// Rutas accesibles SIN sesión. Todo lo demás exige usuario autenticado.
//  - /login: el propio formulario de acceso.
//  - /precios: landing pública (link en el perfil de WhatsApp Business).
//  - /auth/cerrar-sesion: el logout. Va acá para que, si la sesión YA venció, el
//    gate no intercepte el POST con un redirect 307 (que preserva el método y
//    terminaría posteando contra /login). Sin sesión el signOut es un no-op y
//    el handler te manda al login igual, que es lo que se quiere.
export const RUTAS_PUBLICAS = ["/login", "/precios", "/auth/cerrar-sesion"];

// Endpoints /api/* que NO usan sesión de usuario: se autentican solos (firma de
// Meta, firma de QStash, CRON_SECRET) o, en el caso de /api/dev, están bloqueados
// en producción por su propia guarda de NODE_ENV.
//
// Están EXCLUIDOS del matcher del proxy (ver `config` en src/proxy.ts), así que
// el proxy ni se invoca para ellos. Cada invocación del proxy cuesta Active CPU
// en Vercel, y los crons le pegan a estas rutas cada 2 y 5 minutos. En diciembre
// de 2026, el proxy representaba ~30% del Active CPU del plan Hobby, que se agotó.
//
// Si agregás una ruta acá, sumala también al matcher. src/proxy-matcher.test.ts verifica
// que estén sincronizados. Siguen en `esRutaPublica` como red: si alguien las
// vuelve a meter en el matcher, por lo menos no las manda a /login.
export const API_CON_AUTH_PROPIA = [
    "/api/webhook",
    "/api/procesar-pendientes",
    "/api/reenviar-resumenes",
    "/api/gestionar-borradores",
    "/api/limpiar-storage",
    "/api/dev",
];

function coincide(pathname: string, ruta: string): boolean {
    return pathname === ruta || pathname.startsWith(ruta + "/");
}

export function esRutaPublica(pathname: string): boolean {
    return (
        API_CON_AUTH_PROPIA.some((ruta) => coincide(pathname, ruta)) ||
        RUTAS_PUBLICAS.some((ruta) => coincide(pathname, ruta))
    );
}
