/**
 * A date like "Sep 21 12:04 UTC" in the given time zone, or in that of the device if it is undefined.
 *
 * The zone is always shown, because the image and the cards on sites can use different ones. Its name is the one that Intl has
 * in English, such as "GMT+9" for Tokyo. Intl only knows abbreviations such as "JST" in the language of the region.
 * The year is added only when it differs from now ("Sep 21, 2025 12:04 UTC"). Without it, a date from months ago
 * would look like one from this year.
 */
export function formatDateTime(date: Date, timeZone: string | undefined, now: Date = new Date()): string {
  const format = new Intl.DateTimeFormat('en-US', {
    ...(timeZone === undefined ? {} : { timeZone }),
    timeZoneName: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const partOf = (value: Date, type: Intl.DateTimeFormatPartTypes) =>
    format.formatToParts(value).find((part) => part.type === type)?.value ?? '';
  const part = (type: Intl.DateTimeFormatPartTypes) => partOf(date, type);
  const year = part('year') === partOf(now, 'year') ? '' : `, ${part('year')}`;
  return `${part('month')} ${part('day')}${year} ${part('hour')}:${part('minute')} ${part('timeZoneName')}`;
}
