# Staging en Vercel (bot + dashboard)

Un deployment de Vercel con el **bot de WhatsApp y el dashboard completos**,
contra la base de **staging**, para compartirle al cliente. Producción no se
toca: sigue sin bot (ver "El bot solo existe en dev/staging" en `CLAUDE.md`).

## Cómo está armado

- **Rama `staging`** del repo. Vercel (integración con GitHub) despliega cada
  push a esa rama como un *Preview* con URL fija.
- **Variables de entorno con scope Preview → rama `staging`**: pisan a las
  generales solo en esa rama. Las de Producción no se tocan.
- **Dominio para compartir**: `wagy-helados-staging.vercel.app` asignado a la
  rama (si está tomado, elegí otro y usalo en todos los pasos de abajo). Sin
  dominio propio, la URL de la rama es
  `wagy-helados-git-staging-santiago-baeza-grafs-projects.vercel.app`.
- **Meta**: la app **"WAGY bot DEV"** (número de prueba) apunta su webhook a
  staging. Consecuencia: `npm run dev` deja de recibir WhatsApp reales por ngrok
  (el harness `npm run probar-bot` no los necesita y sigue andando). Para
  volver a probar local con WhatsApp, cambiás el webhook de vuelta a ngrok — o
  creás una tercera app de Meta solo para staging.

## 1. Vercel → Settings → Domains

Agregar `wagy-helados-staging.vercel.app` y, en "Git Branch", elegir `staging`.

## 2. Vercel → Settings → Environment Variables

Todas con **Environment: Preview** y **Branch: `staging`**. De dónde sale cada valor:

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | la de **staging** (`.env.development.local`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | la de **staging** (`.env.development.local`) |
| `SUPABASE_SERVICE_ROLE_KEY` | la de **staging** (`.env.development.local`) |
| `NEXT_PUBLIC_BOT_HABILITADO` | `1` |
| `NEXT_PUBLIC_APP_URL` | `https://wagy-helados-staging.vercel.app` |
| `WHATSAPP_PHONE_ID` | la de la app DEV (`.env.development.local`) |
| `WHATSAPP_TOKEN` | token **permanente** de System User de la app DEV (el temporal de 24h vence y el bot se calla) |
| `WHATSAPP_APP_SECRET` | App Secret de la app DEV (`.env.development.local`) |
| `VERIFY_TOKEN` | el mismo de `.env.local` (o uno nuevo; tiene que coincidir con el paso 4) |
| `CRON_SECRET` | el de `.env.development.local` (el script de crons usa ese mismo) |
| `QSTASH_URL`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` | los de `.env.local` (misma cuenta de Upstash) |
| `GROQ_API_KEY` | la de `.env.local` |
| `LLM_PROVIDER` | sin cargar = Groq gratis. `anthropic`/`openai`/`azure` solo si querés mostrar un proveedor pago (y su key) |

**No cargar `BOT_TEST_MODE`**: en staging el bot manda WhatsApp de verdad.

Las de Supabase son las críticas: si faltan, la rama hereda las generales y el
cliente vería (y el bot escribiría en) la base de **producción**.

## 3. Vercel → Settings → Deployment Protection

Desactivar **Vercel Authentication** para los Preview (o al menos para este
dominio). Con la protección puesta:
- el cliente cae en un login de Vercel que no tiene;
- Meta (webhook) y QStash (`/api/procesar-pendientes`) reciben 401 y el bot no
  contesta nunca.

El dashboard sigue protegido por el login propio de la app.

## 4. Meta → app "WAGY bot DEV" → WhatsApp → Configuración

- **Webhook**: Callback URL `https://wagy-helados-staging.vercel.app/api/webhook`,
  Verify token = el `VERIFY_TOKEN` del paso 2. Suscribir el campo `messages`.
- **Destinatarios**: el número de prueba solo le escribe a hasta 5 números
  verificados. Agregar el WhatsApp del cliente (y el tuyo) en "Para".

## 5. Usuario del cliente en Supabase (staging)

Authentication → Add user: `<nombre>@wagy.local`, "Auto Confirm User", y en
`app_metadata` `{"rol":"admin"}` (o `mensajero` si solo tiene que ver pedidos).
Se loguea escribiendo solo `<nombre>`.

## 6. Crons de staging

Staging nunca tuvo pg_cron, así que no corrían el recordatorio "¿Seguís ahí?",
el auto-rechazo a las 6h ni el reenvío de resúmenes. Con el deployment arriba:

```powershell
npm run crons-staging -- --url=https://wagy-helados-staging.vercel.app --dry-run
npm run crons-staging -- --url=https://wagy-helados-staging.vercel.app
```

Solo corre si el CLI de Supabase está linkeado a staging, y rechaza la URL de prod.

## Chequeo final

1. Abrir `https://wagy-helados-staging.vercel.app` en una ventana privada: tiene
   que aparecer el login de la app (no el de Vercel).
2. Loguearse: tienen que verse el ícono de chat y el botón Modelos.
3. Mandar "hola" al número de prueba desde un número verificado: el bot contesta
   y la conversación aparece en `/conversaciones`.
