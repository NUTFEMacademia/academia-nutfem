// Datos del registro de "Infórmate para comprar". Todo se guarda en el almacenamiento privado de Vercel (Blob).
import { put, get, list, del, BlobNotFoundError } from '@vercel/blob';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

const PRIV = { access: 'private' };
export const PDF = 'minuta/minuta.pdf';
export const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export async function leer(ruta) {
  try {
    const r = await get(ruta, { ...PRIV, useCache: false });
    return r && r.statusCode === 200 ? { buf: Buffer.from(await new Response(r.stream).arrayBuffer()), etag: r.blob.etag } : null;
  } catch (e) { if (e instanceof BlobNotFoundError) return null; throw e; }
}

let config;
export async function secreto(crear) {
  if (config) return config;
  const c = await leer('config.json');
  if (c) return (config = JSON.parse(c.buf).secreto);
  if (!crear) return null;
  const s = randomBytes(32).toString('hex');
  await put('config.json', JSON.stringify({ secreto: s }), { ...PRIV, contentType: 'application/json' });
  return (config = s);
}
const firma = (s, exp) => createHmac('sha256', s).update('minuta.' + exp).digest('base64url');
export const pase = s => { const exp = Date.now() + 48 * 36e5; return exp + '.' + firma(s, exp); };
export const paseValido = (s, t) => { const [exp, f] = String(t || '').split('.'); return Number(exp) > Date.now() && igual(f || '', firma(s, exp)); };

const h = x => createHash('sha256').update(String(x)).digest();
export const igual = (a, b) => timingSafeEqual(h(a), h(b));
export const origenValido = req => { try { const o = new URL(req.headers.get('origin')).host; return o === new URL(req.url).host || o === req.headers.get('host') || /(^|\.)nutfem\.cl$/.test(o); } catch { return false; } };

export const guardar = r => put(`registros/${randomUUID()}.json`, JSON.stringify(r), { ...PRIV, contentType: 'application/json' });

// Junta los registros nuevos en un solo archivo, para leer rápido y gastar poco del plan de Vercel.
export async function todos(cambiar) {
  const base = await leer('lista.json');
  let filas = base ? JSON.parse(base.buf) : [];
  const rutas = []; let cursor;
  do { const p = await list({ prefix: 'registros/', cursor, limit: 1000 }); rutas.push(...p.blobs.map(b => b.pathname)); cursor = p.hasMore ? p.cursor : null; } while (cursor);
  const leidas = [];
  for (let i = 0; i < rutas.length; i += 20) {
    for (const [k, r] of (await Promise.all(rutas.slice(i, i + 20).map(leer))).entries()) if (r) { leidas.push(rutas[i + k]); filas.push({ id: rutas[i + k], ...JSON.parse(r.buf) }); }
  }
  filas = [...new Map(filas.map(f => [f.id, f])).values()];
  const n = filas.length;
  if (cambiar) filas = cambiar(filas);
  if (leidas.length || filas.length !== n) {
    await put('lista.json', JSON.stringify(filas), { ...PRIV, contentType: 'application/json', allowOverwrite: true, ...(base ? { ifMatch: base.etag } : {}) });
    if (leidas.length) await del(leidas);
  }
  return filas;
}
// Una fila por correo: conserva la primera fecha y la última respuesta sobre novedades.
export function unicos(filas) {
  const m = new Map();
  for (const f of [...filas].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const v = m.get(f.correo);
    m.set(f.correo, v ? { ...v, nombre: f.nombre || v.nombre, novedades: f.novedades, ultima: f.fecha, veces: v.veces + 1 } : { correo: f.correo, nombre: f.nombre, novedades: f.novedades, fecha: f.fecha, ultima: f.fecha, veces: 1 });
  }
  return [...m.values()].reverse();
}
