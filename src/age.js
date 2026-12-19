const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

export const ageText = (timestamp, now) => {
  if (!timestamp) return '';
  const minutes = Math.max(1, Math.round((now - timestamp) / MINUTE_MS));
  if (minutes < MINUTES_PER_HOUR) return `vor ${minutes} Min.`;
  const hours = Math.round(minutes / MINUTES_PER_HOUR);
  if (hours < HOURS_PER_DAY) return `vor ${hours} Std.`;
  return `vor ${Math.round(hours / HOURS_PER_DAY)} T.`;
};
