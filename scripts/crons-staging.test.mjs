import { describe, it, expect } from 'vitest';
import { construirSqlCrons, secretoSeguroParaSql, validarUrlStaging, JOBS_STAGING } from './crons-staging.mjs';

describe('validarUrlStaging', () => {
  it('acepta el origen https de un deployment', () => {
    expect(validarUrlStaging('https://wagy-helados-staging.vercel.app')).toBeNull();
  });

  // El error que importa: que la base de staging le pegue a producción.
  it('rechaza la URL de producción', () => {
    expect(validarUrlStaging('https://wagy-helados.vercel.app')).toMatch(/PRODUCCIÓN/);
  });

  it.each([
    ['vacía', ''],
    ['sin https', 'http://wagy-helados-staging.vercel.app'],
    ['con barra final', 'https://wagy-helados-staging.vercel.app/'],
    ['con path', 'https://wagy-helados-staging.vercel.app/api'],
    ['basura', 'no-es-url'],
  ])('rechaza %s', (_n, url) => {
    expect(validarUrlStaging(url)).not.toBeNull();
  });
});

describe('secretoSeguroParaSql', () => {
  it('acepta un secreto típico', () => {
    expect(secretoSeguroParaSql('abcDEF0123456789-_.')).toBe(true);
  });

  it.each([
    ['con comilla simple', "abcdefghijklmnop'"],
    ['con comilla doble', 'abcdefghijklmnop"'],
    ['con espacio', 'abcdefgh ijklmnop'],
    ['corto', 'abc123'],
    ['undefined', undefined],
  ])('rechaza %s', (_n, s) => {
    expect(secretoSeguroParaSql(s)).toBe(false);
  });
});

describe('construirSqlCrons', () => {
  const sql = construirSqlCrons('https://staging.example.app', 'SECRETO1234567890');

  it('da de baja los jobs previos antes de agendar (idempotente)', () => {
    expect(sql.indexOf('cron.unschedule')).toBeLessThan(sql.indexOf('cron.schedule('));
  });

  it('agenda cada job contra su ruta en la URL de staging', () => {
    for (const j of JOBS_STAGING) {
      expect(sql).toContain(`cron.schedule('${j.nombre}', '${j.schedule}'`);
      expect(sql).toContain(`url := 'https://staging.example.app${j.ruta}'`);
    }
  });

  // Sin la condición, cada tick le pega a Vercel aunque no haya nada que hacer.
  // Así se agotó el Active CPU del plan Hobby en diciembre de 2026.
  it('los crons frecuentes solo llaman a Vercel si hay trabajo pendiente', () => {
    for (const j of JOBS_STAGING.filter((j) => j.schedule.startsWith('*/'))) {
      const linea = sql.split('\n').find((l) => l.includes(`cron.schedule('${j.nombre}'`));
      expect(j.condicion).toBeTruthy();
      expect(linea).toMatch(/::jsonb\) where exists \(/);
    }
  });

  // La condición es un superconjunto de lo que lee cada ruta: si falta un estado,
  // ese caso deja de procesarse sin que nadie se entere.
  it('gestionar-borradores mira los tres pasos de la ruta', () => {
    const c = JOBS_STAGING.find((j) => j.nombre === 'gestionar-borradores').condicion;
    expect(c).toContain("'borrador'");
    expect(c).toContain("'esperando_cancelacion'");
    expect(c).toMatch(/mensajes_chat where rol = 'cliente' and procesado = false/);
  });

  it('reenviar-resumenes mira los borradores con resumen pendiente', () => {
    const c = JOBS_STAGING.find((j) => j.nombre === 'reenviar-resumenes-pendientes').condicion;
    expect(c).toContain("estado = 'borrador' and resumen_pendiente");
  });

  it('un job sin condición no lleva where', () => {
    const linea = sql.split('\n').find((l) => l.includes("cron.schedule('limpiar-storage-whatsapp-media'"));
    expect(linea).not.toContain(' where ');
  });

  it('manda el secreto como Bearer en un JSON válido', () => {
    const m = sql.match(/headers := '([^']+)'::jsonb/);
    expect(JSON.parse(m[1]).Authorization).toBe('Bearer SECRETO1234567890');
  });
});
