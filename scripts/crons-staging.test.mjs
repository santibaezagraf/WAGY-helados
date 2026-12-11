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

  it('manda el secreto como Bearer en un JSON válido', () => {
    const m = sql.match(/headers := '([^']+)'::jsonb/);
    expect(JSON.parse(m[1]).Authorization).toBe('Bearer SECRETO1234567890');
  });
});
