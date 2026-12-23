import { plural } from "@/lib/text.ts";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const formatter = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", options);
const hoursAndMinutes = formatter({ hour: "2-digit", minute: "2-digit" });
const dayAndMonth = formatter({ day: "numeric", month: "short" });
const dayMonthAndYear = formatter({ day: "numeric", month: "short", year: "numeric" });

/** Never negative, because the server's clock may run ahead of the browser's. */
export function secondsSince(time: string): number {
  return Math.max(0, (Date.now() - Date.parse(time)) / 1000);
}

export function calendarDaysSince(time: string): number {
  const midnight = (date: Date) => date.setHours(0, 0, 0, 0);
  return Math.round((midnight(new Date()) - midnight(new Date(time))) / (DAY * 1000));
}

/** "16 Nov 2026" */
export const formatDate = (time: string) => dayMonthAndYear.format(new Date(time));

/** "20 Nov", with the year when it isn't this one. */
function formatDay(time: string): string {
  const date = new Date(time);
  return (date.getFullYear() === new Date().getFullYear() ? dayAndMonth : dayMonthAndYear).format(date);
}

/** "41 s", "1 min 12 s", "1 h 5 min" */
export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  if (total < 1) return "under 1 s";
  const hours = Math.floor(total / HOUR);
  const minutes = Math.floor((total % HOUR) / MINUTE);
  const parts = hours > 0
    ? [`${hours} h`, minutes > 0 && `${minutes} min`]
    : [minutes > 0 && `${minutes} min`, total % MINUTE > 0 && `${total % MINUTE} s`];
  return parts.filter(Boolean).join(" ");
}

/** The time since, in its largest unit: "under a minute", "12 min", "3 h", "2 days" */
export function formatElapsed(time: string): string {
  const seconds = secondsSince(time);
  if (seconds < MINUTE) return "under a minute";
  if (seconds < HOUR) return `${Math.floor(seconds / MINUTE)} min`;
  if (seconds < DAY) return `${Math.floor(seconds / HOUR)} h`;
  return plural(Math.floor(seconds / DAY), "day");
}

/** "just now", "12 min ago", "3 h ago", "yesterday", "20 Nov" */
export function formatAgo(time: string): string {
  const seconds = secondsSince(time);
  if (seconds < MINUTE) return "just now";
  const days = calendarDaysSince(time);
  if (seconds < HOUR || days === 0) return `${formatElapsed(time)} ago`;
  return days === 1 ? "yesterday" : formatDay(time);
}

/** "today, 09:12", "yesterday, 16:40", "20 Nov, 09:12" */
export function formatDayAndTime(time: string): string {
  const days = calendarDaysSince(time);
  const day = days <= 0 ? "today" : days === 1 ? "yesterday" : formatDay(time);
  return `${day}, ${hoursAndMinutes.format(new Date(time))}`;
}
