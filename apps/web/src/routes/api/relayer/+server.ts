import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

const BASE =
  env.PRIVATE_RELAYER_BASE_URL?.replace(/\/$/, '') ||
  'https://channels.openzeppelin.com/testnet';

export const POST: RequestHandler = async ({ request }) => {
  const apiKey = env.PRIVATE_RELAYER_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'Relayer not configured' }), {
      status: 503,
      headers: { 'content-type': 'application/json' }
    });
  }

  const body = await request.arrayBuffer();
  const contentType = request.headers.get('content-type') || 'application/json';

  // Channels typically accepts POSTs on the base URL; if the kit appends a path,
  // forward path+query as well. For a single-endpoint proxy, post to BASE.
  const upstream = await fetch(BASE, {
    method: 'POST',
    headers: {
      'content-type': contentType,
      authorization: `Bearer ${apiKey}`,
      'x-api-key': apiKey
    },
    body
  });

  const resBody = await upstream.arrayBuffer();
  return new Response(resBody, {
    status: upstream.status,
    headers: {
      'content-type': upstream.headers.get('content-type') || 'application/json'
    }
  });
};