import { put } from '@vercel/blob';
import { json, igual, origenValido, todos, unicos, secreto, PDF } from './_datos.js';
import { xlsx } from './_xlsx.js';

let fallos = [];
const hora = x => new Date(x).toLocaleString('sv-SE', { timeZone: 'America/Santiago' }).slice(0, 16);

export async function POST(req) {
  if (!origenValido(req)) return json({ error: 'Acceso no permitido.' }, 403);
  const clave = process.env.CLAVE_CORREOS || '';
  if (clave.length < 12) return json({ error: 'Falta crear la clave CLAVE_CORREOS en Vercel, con 12 caracteres o más.' }, 503);
  const t = Date.now(); fallos = fallos.filter(x => t - x < 9e5);
  if (fallos.length >= 10) return json({ error: 'Demasiados intentos. Espera 15 minutos.' }, 429);
  let dada = ''; try { dada = decodeURIComponent(req.headers.get('x-clave') || ''); } catch {}
  if (!igual(dada, clave)) { fallos.push(t); await new Promise(r => setTimeout(r, 1000)); return json({ error: 'La clave no es correcta.' }, 401); }
  const accion = new URL(req.url, 'https://www.nutfem.cl').searchParams.get('accion');
  try {
    if (accion === 'pdf') {
      const b = Buffer.from(await req.arrayBuffer());
      if (b.length > 4e6 || b.subarray(0, 5).toString() !== '%PDF-') return json({ error: 'Elige un archivo PDF de menos de 4 MB.' }, 400);
      await put(PDF, b, { access: 'private', contentType: 'application/pdf', allowOverwrite: true }); await secreto(true);
      return json({ ok: true });
    }
    if (accion === 'borrar') {
      const correo = String((await req.json()).correo || '').trim().toLowerCase(); let n = 0;
      const f = await todos(a => { const q = a.filter(x => x.correo !== correo); n = a.length - q.length; return q; });
      return json({ borrados: n, filas: unicos(f) });
    }
    const filas = unicos(await todos());
    if (accion === 'excel') return new Response(xlsx([['Correo', 'Nombre', 'Acepta novedades', 'Primer registro', 'Último registro', 'Registros'], ...filas.map(f => [f.correo, f.nombre, f.novedades ? 'Sí' : 'No', hora(f.fecha), hora(f.ultima), f.veces])]), { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'cache-control': 'no-store' } });
    return json({ filas, pdf: !!(await secreto()) });
  } catch (e) { console.error('correos', e?.name); return json({ error: 'No se pudo abrir el almacenamiento. Revisa que esté conectado en Vercel y prueba de nuevo.' }, 503); }
}
