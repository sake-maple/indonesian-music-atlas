export const count = (n: number, one: string) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;
/** Big, but a title fits in a few lines and its longest word on one. */
export function titleSize(title: string): number {
  const longest = Math.max(...title.split(/[\s-]/).map((w) => w.length));
  return Math.round(Math.max(40, Math.min(title.length < 26 ? 104 : title.length < 60 ? 68 : 40, 800 / longest)));
}
