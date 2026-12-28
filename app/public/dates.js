// Date rules shared by the server and the browser (FR-17), like text.js for text.
// A due date is a calendar date without time: "YYYY-MM-DD".

/** True for a real calendar date in YYYY-MM-DD form (no 2026-02-30). */
export function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  // setUTCFullYear, not Date.UTC: Date.UTC turns years 0-99 into 1900-1999.
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** True for an IANA time zone the runtime knows, such as "Asia/Almaty". */
export function isTimeZone(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Today's date (YYYY-MM-DD) in the given time zone. */
export function todayIn(timeZone, now = Date.now()) {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Calendar date YYYY-MM-DD → milliseconds at its UTC midnight. */
function utcMidnight(value) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getTime();
}

/**
 * FR-17.4: whole calendar days from one date to another. Counted on UTC midnights,
 * where every day has 24 hours, so a daylight-saving change does not shorten a day.
 */
export const daysBetween = (from, to) => Math.round((utcMidnight(to) - utcMidnight(from)) / 86_400_000);

/**
 * FR-17.8: a due date in the medium style of the given language ("Dec 30, 2026", "30 дек. 2026 г.").
 * Formatted at UTC midnight in UTC, so the calendar date is the same in every time zone.
 * `bugs` is the browser's list of planted defects; the server never passes it.
 */
export function formatDue(due, locale, bugs = []) {
  // [FN-33a] The browser language is ignored: every user gets the US format. Locale ignored
  const language = bugs.includes('FN-33a') ? 'en-US' : locale;
  // [FN-33b] "YYYY-MM-DD" is read as UTC midnight and shown in the local zone: a day early west of UTC. Time zone shift
  if (bugs.includes('FN-33b')) return new Date(due).toLocaleDateString(language, { dateStyle: 'medium' });
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(utcMidnight(due));
}

/** FR-17.2: overdue when open and due before today; a task due today is not overdue. */
export const isOverdue = (task, today) => !task.done && Boolean(task.due) && task.due < today;
