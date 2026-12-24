import { json, secreto, pase, guardar, origenValido } from './_datos.js';

const vistos = new Map(); // freno simple contra envíos masivos
const frena = ip => { const t = Date.now(), a = (vistos.get(ip) || []).filter(x => t - x < 6e5); a.push(t); vistos.set(ip, a); if (vistos.size > 5000) vistos.clear(); return a.length > 6; };

export async function GET() {
  let listo = false;
  try { listo = !!(await secreto()); } catch (e) { console.error('almacenamiento', e?.name); }
  return json({ listo });
}
export async function POST(req) {
  if (!origenValido(req)) return json({ error: 'No se pudo registrar.' }, 403);
  if (frena((req.headers.get('x-forwarded-for') || '').split(',')[0])) return json({ error: 'Hay muchos intentos seguidos. Prueba en unos minutos.' }, 429);
  let d; try { const t = await req.text(); if (t.length > 2000) throw 0; d = JSON.parse(t); } catch { return json({ error: 'No se pudo leer el formulario.' }, 400); }
  if (d.web) return json({ error: 'No se pudo registrar.' }, 400);
  const correo = String(d.correo || '').trim().toLowerCase(), nombre = String(d.nombre || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 80);
  if (correo.length > 120 || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/.test(correo)) return json({ error: 'Revisa tu correo.' }, 400);
  if (d.acepto !== true) return json({ error: 'Marca la autorización para continuar.' }, 400);
  try {
    const s = await secreto(); if (!s) return json({ error: 'La descarga aún no está disponible.' }, 503);
    await guardar({ correo, nombre, novedades: d.novedades === true, acepto: true, fecha: new Date().toISOString() });
    return json({ enlace: '/api/minuta?p=' + pase(s) });
  } catch (e) { console.error('registro', e?.name); return json({ error: 'No se pudo guardar tu registro. Prueba de nuevo.' }, 503); }
}
