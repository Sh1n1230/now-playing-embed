/**
 * Parses TIME_ZONE, the time zone of the time that the Worker writes on the cards. The image cannot know the viewer's time zone,
 * so the operator picks one (the script of /embed rewrites it in the time zone of the viewer's device).
 */
export const DEFAULT_TIME_ZONE = 'UTC';

export interface TimeZoneSetting {
  timeZone: string;
  /** Mistake in the setting. Null if there is none */
  problem: string | null;
}

/** An IANA time zone name such as Asia/Tokyo. Missing or empty means UTC, and so does a name that cannot be used. */
export function analyzeTimeZone(raw: string | undefined): TimeZoneSetting {
  const timeZone = raw?.trim();
  if (!timeZone) return { timeZone: DEFAULT_TIME_ZONE, problem: null };
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return { timeZone, problem: null };
  } catch {
    return {
      timeZone: DEFAULT_TIME_ZONE,
      problem: `TIME_ZONE: using ${DEFAULT_TIME_ZONE} because ${timeZone} is not a time zone. Write an IANA name, like Asia/Tokyo.`,
    };
  }
}
