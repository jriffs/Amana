import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

const RELAYER =
  (env.PRIVATE_AMANA_RELAYER_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');

export const POST: RequestHandler = async ({ request }) => {
  const body = await request.text();

  let upstream: Response;
  try {
    upstream = await fetch(`${RELAYER}/cctp/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body
    });
  } catch (e: any) {
    return new Response(
      JSON.stringify({
        error: 'relayer_unreachable',
        message: e?.message || String(e),
        hint: `Could not reach ${RELAYER}. Is amana-relayer running? curl ${RELAYER}/health`
      }),
      { status: 502, headers: { 'content-type': 'application/json' } }
    );
  }

  return new Response(await upstream.text(), {
    status: upstream.status,
    headers: {
      'content-type': upstream.headers.get('content-type') || 'application/json'
    }
  });
};