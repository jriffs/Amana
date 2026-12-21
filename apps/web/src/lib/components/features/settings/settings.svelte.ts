import { sampleUser } from '$lib/fixtures/sample';

export interface SettingsData { name: string; device: string; }
/** Dev only: /settings?mock=slow | error */
export type SettingsMock = 'slow' | 'error' | undefined;

// TODO(auth): replace with the real Passkey session (user name and the credential's device label).
async function fetchSettings(mock?: SettingsMock): Promise<SettingsData> {
  await new Promise((r) => setTimeout(r, mock === 'slow' ? 4000 : 500));
  if (mock === 'error') throw new Error('Settings could not be loaded');
  return { name: sampleUser.name, device: sampleUser.device };
}

export class SettingsStore {
  status = $state<'loading' | 'error' | 'ready'>('loading');
  data = $state<SettingsData>({ name: '', device: '' });

  async load(mock?: SettingsMock) {
    this.status = 'loading';
    try { this.data = await fetchSettings(mock); this.status = 'ready'; } catch { this.status = 'error'; }
  }
}
