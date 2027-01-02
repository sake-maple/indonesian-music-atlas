// Days of the year, written as 01-02 for 2 January. The API and src/pages.ts use these too.

const date = (day: string, shift = 0) => {
  const [month, number] = day.split('-').map(Number);
  return new Date(Date.UTC(2024, month! - 1, number! + shift)); // a leap year, so 29 February is there
};
const write = (d: Date) => d.toISOString().slice(5, 10);

export const isDay = (text: string) => /^(0[1-9]|1[0-2])-\d\d$/.test(text) && write(date(text)) === text;
export const dayAfter = (day: string, shift = 1) => write(date(day, shift));
/** "2 January" */
export const dayName = (day: string) =>
  date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
/** The day where the visitor is, not in UTC: in Jakarta the day starts seven hours earlier. */
export const todayHere = (now = new Date()) =>
  `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
/** The title of the page. Without a day in its address, that is today's. */
export const dayTitle = (day?: string) => (day ? `On ${dayName(day)}` : 'On this day');
/** "August" for 8. */
export const monthOnly = (month: number) =>
  new Date(Date.UTC(2024, month - 1)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
/** Every day of a month, 08-01 to 08-31 for 8. */
export const daysOf = (month: number) =>
  Array.from({ length: new Date(Date.UTC(2024, month, 0)).getUTCDate() }, (_, i) =>
    write(new Date(Date.UTC(2024, month - 1, i + 1))),
  );
