import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { normalizarRol, rutaExigeAdmin } from "@/lib/rol";
import { esRutaPublica } from "@/lib/rutas-proxy";

export async function proxy(req: NextRequest) {
    let response = NextResponse.next({
        request: {
            headers: req.headers,
        }
    });

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {

                getAll() {
                    return req.cookies.getAll();
                },

                setAll(cookiesToSet) {

                    response = NextResponse.next({
                        request: {
                            headers: req.headers,
                        }
                    })
                    cookiesToSet.forEach(({ name, value, options }) => {
                        // const modifiedOptions = {
                        // ...options,
                        // maxAge: 60 * 60 * 8,
                        // expires: undefined,
                        // sameSite: 'lax' as const,
                        // path: '/',
                        // // httpOnly: true,
                        // }

                        req.cookies.set( name, value );
                        
                        response.cookies.set(name, value, options as CookieOptions);
                    })
                },

            }
        }   
    );

    const {
        data: { user },
    } = await supabase.auth.getUser();

    // Gate de autenticación: sin sesión y fuera de las rutas públicas → /login.
    // La página del dashboard también valida getUser() (defensa en profundidad),
    // pero acá cubrimos TODAS las rutas de una (p. ej. /balances es un client
    // component que no chequeaba sesión por su cuenta).
    if (!user && !esRutaPublica(req.nextUrl.pathname)) {
        const urlLogin = req.nextUrl.clone();
        urlLogin.pathname = "/login";
        return NextResponse.redirect(urlLogin);
    }

    // Gate de ROL: las rutas de admin (balances, modelos, conversaciones) no son
    // para el mensajero. Reusa el `user` que ya trajimos arriba, así que no
    // cuesta ninguna consulta extra. Las páginas vuelven a validar por su cuenta
    // (defensa en profundidad) y cada server action tiene su propio permiso: esto
    // es solo para que una URL escrita a mano no muestre una pantalla vacía.
    if (user && rutaExigeAdmin(req.nextUrl.pathname) && normalizarRol(user.app_metadata?.rol) !== "admin") {
        const urlInicio = req.nextUrl.clone();
        urlInicio.pathname = "/";
        urlInicio.search = "";
        return NextResponse.redirect(urlInicio);
    }

    return response;
}

// Next exige que el matcher sea un literal (lo analiza estáticamente), así que la
// lista de /api excluidas no se puede armar desde API_CON_AUTH_PROPIA
// (src/lib/rutas-proxy.ts). src/proxy-matcher.test.ts verifica que coincidan.
export const config = {
    matcher: '/((?!_next/static|_next/image|favicon.ico|api/(?:webhook|procesar-pendientes|reenviar-resumenes|gestionar-borradores|limpiar-storage|dev)(?:/|$)|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
}