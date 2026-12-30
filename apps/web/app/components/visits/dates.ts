const TIME_ZONE = "Asia/Tokyo";

const DATE = new Intl.DateTimeFormat("ja-JP", {
  timeZone: TIME_ZONE,
  month: "long",
  day: "numeric",
});
const WEEKDAY = new Intl.DateTimeFormat("ja-JP", {
  timeZone: TIME_ZONE,
  weekday: "short",
});
const TIME = new Intl.DateTimeFormat("ja-JP", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const MONTH = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  month: "long",
});
const YEAR = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
});

/** "12月12日" */
export const displayDay = (date: Date): string => DATE.format(date);

export const displayTime = (date: Date): string => TIME.format(date);

/** "12月12日（土） 14:20" */
export const displayDateTime = (date: Date): string =>
  `${displayDay(date)}（${WEEKDAY.format(date)}） ${displayTime(date)}`;

/** "December", with the year unless it is the one of `now`. */
export function displayMonth(date: Date, now: Date): string {
  const [month, year] = [MONTH.format(date), YEAR.format(date)];
  return year === YEAR.format(now) ? month : `${month} ${year}`;
}
