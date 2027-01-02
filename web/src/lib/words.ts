export const count = (n: number, one: string) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;
/** "A, B and C" */
export const and = (list: string[]) =>
  list.length < 2 ? list.join() : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
/** "January 2027" for 2027-01. */
export const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** The title of the page with what a month brought. Without a month in its address, that is the latest. */
export const newsTitle = (month?: string) => (month ? `New in ${monthName(month)}` : 'New this month');
/** Big, but a title fits in a few lines and its longest word on one. */
export function titleSize(title: string): number {
  const longest = Math.max(...title.split(/[\s-]/).map((w) => w.length));
  return Math.round(Math.max(40, Math.min(title.length < 26 ? 104 : title.length < 60 ? 68 : 40, 800 / longest)));
}
