import { PUBLIC_USE_LIVE_CONTRACT } from '$env/static/public';

export const useLive = () => PUBLIC_USE_LIVE_CONTRACT === 'true';

/* export const useLive = () => {
  const v = PUBLIC_USE_LIVE_CONTRACT;
  console.log('[useLive]', v, typeof v, v === 'true');
  return v === 'true';
}; */