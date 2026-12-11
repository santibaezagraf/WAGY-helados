// Agenda en la base de STAGING los pg_cron que en prod se agendaron a mano
// (ver el header de cada route): gestionar-borradores (recordatorio "¿Seguís
// ahí?", auto-rechazo a las 6h, rescate de huérfanos, cancelación colgada),
// reenviar-resumenes (red ante caídas de Meta) y limpiar-storage (retención del
// bucket de media). Staging nunca los tuvo: sin esto, un borrador abandonado en
// el deployment de staging queda colgado para siempre.
//
// Uso (PowerShell):
//   npm run crons-staging -- --url=https://wagy-helados-staging.vercel.app --dry-run
//   npm run crons-staging -- --url=https://wagy-helados-staging.vercel.app
//
// - `--url`: la URL del deployment de staging, SIN barra final. Es adonde le pega
//   pg_net; tiene que coincidir con `NEXT_PUBLIC_APP_URL` de ese deployment.
// - El secreto sale de `CRON_SECRET` (env) o, si no está, de
//   `.env.development.local`. TIENE que ser el mismo valor que cargues como
//   `CRON_SECRET` en Vercel para la rama staging, o los endpoints responden 401.
//   Nunca se imprime: `--dry-run` muestra el SQL con el secreto tapado.
// - Corre por `supabase db query --linked` y SOLO si el CLI está linkeado a
//   staging (chequea supabase/.temp/project-ref contra scripts/proyectos.mjs):
//   agendar esto en prod pondría a la base de prod a pegarle a staging.
// - Es idempotente: primero da de baja los jobs con el mismo nombre.

import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PROYECTOS } from './proyectos.mjs';

export const JOBS_STAGING = [
  // `*/5`: el comentario de gestionar-borradores lo escribe separado solo para no
  // cerrar el bloque de comentario de JS.
  { nombre: 'gestionar-borradores', schedule: '*/5 * * * *', ruta: '/api/gestionar-borradores' },
  { nombre: 'reenviar-resumenes-pendientes', schedule: '*/2 * * * *', ruta: '/api/reenviar-resumenes' },
  { nombre: 'limpiar-storage-whatsapp-media', schedule: '0 4 * * 0', ruta: '/api/limpiar-storage' },
];

// El dominio de producción: agendar los crons de staging contra él es justo el
// error que este script tiene que impedir.
const URLS_PROD = ['https://wagy-helados.vercel.app'];

/** Devuelve el mensaje de error, o null si la URL sirve. */
export function validarUrlStaging(url) {
  if (!url) return 'Falta --url=<URL del deployment de staging>.';
  let u;
  try {
    u = new URL(url);
  } catch {
    return `--url no es una URL válida: ${url}`;
  }
  if (u.protocol !== 'https:') return 'La URL tiene que ser https (pg_net le pega a un deployment de Vercel).';
  if (u.pathname !== '/' || u.search || u.hash) return 'Pasá solo el origen, sin path ni barra final (ej. https://algo.vercel.app).';
  if (url.endsWith('/')) return 'Sacale la barra final a la URL.';
  if (URLS_PROD.includes(u.origin)) return 'Esa es la URL de PRODUCCIÓN. Los crons de staging tienen que pegarle al deployment de staging.';
  return null;
}

/** Solo caracteres que no rompen el SQL (van dentro de comillas simples y JSON). */
export function secretoSeguroParaSql(secreto) {
  return typeof secreto === 'string' && /^[A-Za-z0-9._~+/=-]{16,}$/.test(secreto);
}

/** SQL completo (idempotente) para agendar los jobs. Puro: testeable. */
export function construirSqlCrons(url, secreto) {
  const headers = JSON.stringify({ 'Content-Type': 'application/json', Authorization: `Bearer ${secreto}` });
  const nombres = JOBS_STAGING.map((j) => `'${j.nombre}'`).join(', ');
  const schedules = JOBS_STAGING.map(
    (j) =>
      `select cron.schedule('${j.nombre}', '${j.schedule}', $cron$ select net.http_post(` +
      `url := '${url}${j.ruta}', headers := '${headers}'::jsonb, body := '{}'::jsonb) $cron$);`,
  );
  return [
    'create extension if not exists pg_cron with schema pg_catalog;',
    'create extension if not exists pg_net with schema extensions;',
    `select cron.unschedule(jobid) from cron.job where jobname in (${nombres});`,
    ...schedules,
  ].join('\n');
}

function leerSecreto(repo) {
  if (process.env.CRON_SECRET) return process.env.CRON_SECRET.trim();
  const archivo = path.join(repo, '.env.development.local');
  if (!existsSync(archivo)) return null;
  const m = readFileSync(archivo, 'utf8').match(/^CRON_SECRET=(.*)$/m);
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : null;
}

function main() {
  const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const argUrl = process.argv.find((a) => a.startsWith('--url='));
  const url = argUrl ? argUrl.slice('--url='.length) : '';
  const dryRun = process.argv.includes('--dry-run');

  const errorUrl = validarUrlStaging(url);
  if (errorUrl) {
    console.error(`\n✗ ${errorUrl}`);
    process.exit(1);
  }

  const secreto = leerSecreto(repo);
  if (!secretoSeguroParaSql(secreto)) {
    console.error('\n✗ No encontré un CRON_SECRET usable (env o .env.development.local): tiene que tener 16+ caracteres alfanuméricos o ._~+/=-');
    process.exit(1);
  }

  if (dryRun) {
    console.log(construirSqlCrons(url, '****'));
    return;
  }

  const staging = PROYECTOS.find((p) => p.clave === 'staging');
  const refArchivo = path.join(repo, 'supabase', '.temp', 'project-ref');
  const linkeado = existsSync(refArchivo) ? readFileSync(refArchivo, 'utf8').trim() : null;
  if (linkeado !== staging.ref) {
    console.error(
      `\n✗ El CLI de Supabase está linkeado a ${linkeado ?? '(nada)'}, no a staging (${staging.ref}). ` +
        `Corré \`npx supabase link --project-ref ${staging.ref}\` y volvé a probar.`,
    );
    process.exit(1);
  }

  const r = spawnSync('npx', ['--no-install', 'supabase', 'db', 'query', '--linked', construirSqlCrons(url, secreto)], {
    cwd: repo,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (r.status !== 0) process.exit(r.status ?? 1);

  console.log(`\n✓ Crons agendados en ${staging.nombre} apuntando a ${url}:`);
  for (const j of JOBS_STAGING) console.log(`  - ${j.nombre} (${j.schedule}) → ${j.ruta}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
