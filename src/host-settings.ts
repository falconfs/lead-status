import type { connectHost } from '@openchamber/sdk';
import { readSettings } from './settings.js';

type Host = ReturnType<typeof connectHost>;
type Options = Record<string, string | number | boolean>;
type Settings = ReturnType<typeof readSettings>;

type OptionsHost = Host & {
  onOpenCodePluginOptions?: (listener: (snapshot: { options: Options }) => void) => unknown;
};

export const watchSettings = (host: Host, onChange: (settings: Settings) => void): Settings => {
  const optionsHost = host as OptionsHost;
  optionsHost.onOpenCodePluginOptions?.((snapshot) => onChange(readSettings(snapshot.options)));
  return readSettings({});
};
