import type { connectHost } from '@openchamber/sdk';
import { readSettings } from './settings.js';

type Host = ReturnType<typeof connectHost>;
type Options = Record<string, string | number | boolean>;
type Settings = ReturnType<typeof readSettings>;

type OptionsHost = Host & {
  onOpenCodePluginOptions?: (listener: (snapshot: { options: Options }) => void) => unknown;
  getOpenCodePluginOptions?: () => Promise<{ options: Options }>;
};

export const watchSettings = (host: Host, onChange: (settings: Settings) => void): void => {
  const optionsHost = host as OptionsHost;
  optionsHost.onOpenCodePluginOptions?.((snapshot) => onChange(readSettings(snapshot.options)));
  optionsHost.getOpenCodePluginOptions?.()
    .then((snapshot) => onChange(readSettings(snapshot.options)))
    .catch(() => undefined);
};
