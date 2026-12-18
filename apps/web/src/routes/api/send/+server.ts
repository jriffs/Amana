/**
 * OpenZeppelin Channels relayer proxy.
 * Browser posts signed txs here; server attaches the API key and forwards.
 * PRIVATE_RELAYER_API_KEY must be set in the environment.
 */
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';

const CHANNELS_URL =
  env.RELAYER_UPSTREAM_URL ?? 'https://api.channels.openzeppelin.com/v1/transactions';

export const POST: RequestHandler = async ({ request }) => {
  const apiKey = env.PRIVATE_RELAYER_API_KEY;
  if (!apiKey) {
    throw error(503, 'Relayer not configured (PRIVATE_RELAYER_API_KEY missing)');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw error(400, 'Invalid JSON body');
  }

  const res = await fetch(CHANNELS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'X-Api-Key': apiKey
    },
    body: JSON.stringify(body)
  });

  const text = await res.text();
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {
    /* keep text */
  }

  if (!res.ok) {
    return json({ error: data }, { status: res.status });
  }
  return json(data);
};
