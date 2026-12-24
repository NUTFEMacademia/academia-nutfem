import { leer, secreto, paseValido, PDF } from './_datos.js';

export async function GET(req) {
  try {
    const s = await secreto();
    if (!s || !paseValido(s, new URL(req.url, 'https://www.nutfem.cl').searchParams.get('p'))) return new Response(null, { status: 302, headers: { location: '/informateparacomprar#guia', 'cache-control': 'no-store' } });
    const r = await leer(PDF); if (!r) throw new Error('sin pdf');
    return new Response(r.buf, { headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="Minuta-Marcela-Paz-Calderon.pdf"', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' } });
  } catch (e) { console.error('minuta', e?.name); return new Response('No se pudo descargar. Prueba de nuevo en unos minutos.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } }); }
}
