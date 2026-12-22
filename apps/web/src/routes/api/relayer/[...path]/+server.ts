import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

const BASE =
  env.PRIVATE_RELAYER_BASE_URL?.replace(/\/$/, '') ||
  'https://channels.openzeppelin.com/testnet';

async function proxy(request: Request, path: string) {
  const apiKey = env.PRIVATE_RELAYER_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'Relayer not configured' }), {
      status: 503,
      headers: { 'content-type': 'application/json' }
    });
  }

  const url = new URL(request.url);
  const upstreamUrl = `${BASE}/${path}${url.search}`;
  const body =
    request.method === 'GET' || request.method === 'HEAD'
      ? undefined
      : await request.arrayBuffer();

  const upstream = await fetch(upstreamUrl, {
    method: request.method,
    headers: {
      'content-type': request.headers.get('content-type') || 'application/json',
      authorization: `Bearer ${apiKey}`,
      'x-api-key': apiKey
    },
    body
  });

  return new Response(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: {
      'content-type': upstream.headers.get('content-type') || 'application/json'
    }
  });
}

export const POST: RequestHandler = async ({ request, params }) =>
  proxy(request, params.path ?? '');

export const GET: RequestHandler = async ({ request, params }) =>
  proxy(request, params.path ?? '');