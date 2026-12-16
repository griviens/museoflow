import { NextRequest, NextResponse } from 'next/server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };
async function proxy(req: NextRequest, context: Context) {
  const { path } = await context.params;
  const base = process.env.API_INTERNAL_URL;
  if (!base) return NextResponse.json({ code: 'PROXY_NOT_CONFIGURED', message: 'Backend non configurato.', requestId: 'proxy' }, { status: 503 });
  const url = new URL(`/api/v1/${path.map(encodeURIComponent).join('/')}`, base);
  url.search = req.nextUrl.search;
  const headers = new Headers(req.headers);
  headers.delete('host'); headers.delete('content-length');
  for (const name of ['connection', 'keep-alive', 'transfer-encoding', 'upgrade']) headers.delete(name);
  const init: RequestInit & { duplex?: 'half' } = { method: req.method, headers, redirect: 'manual', cache: 'no-store' };
  if (req.method !== 'GET' && req.method !== 'HEAD') { init.body = req.body; init.duplex = 'half'; }
  let upstream: Response;
  try { upstream = await fetch(url, { ...init, signal: AbortSignal.timeout(10000) }); }
  catch { return NextResponse.json({ code: 'BACKEND_UNAVAILABLE', message: 'Backend non raggiungibile.', requestId: crypto.randomUUID() }, { status: 502 }); }
  const returnedHeaders = new Headers(upstream.headers);
  returnedHeaders.delete('content-length'); returnedHeaders.delete('content-encoding');
  returnedHeaders.delete('transfer-encoding');
  return new NextResponse(upstream.body, { status: upstream.status, headers: returnedHeaders });
}
export { proxy as GET, proxy as POST, proxy as PATCH, proxy as PUT, proxy as DELETE, proxy as HEAD };
