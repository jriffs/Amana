import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

const RELAYER = (env.PRIVATE_AMANA_RELAYER_URL || 'http://127.0.0.1:3001').replace(
  /\/$/,
  ''
);

export const GET: RequestHandler = async ({ params }) => {
  const muxedId = params.muxedId;
  if (!muxedId) {
    return new Response(JSON.stringify({ error: 'missing_muxed_id' }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${RELAYER}/cctp/status/${encodeURIComponent(muxedId)}`, {
      method: 'GET',
      headers: { accept: 'application/json' },
    });
  } catch (e: any) {
    return new Response(
      JSON.stringify({
        error: 'relayer_unreachable',
        message: e?.message || String(e),
      }),
      { status: 502, headers: { 'content-type': 'application/json' } }
    );
  }

  return new Response(await upstream.text(), {
    status: upstream.status,
    headers: {
      'content-type': upstream.headers.get('content-type') || 'application/json',
    },
  });
};