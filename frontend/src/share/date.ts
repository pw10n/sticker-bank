/** A plain `YYYY-MM-DD` as "Monday, December 1, 2026" in en-US, pinned to UTC; without the weekday when asked. */
export function longDate(date: string, options?: { weekday?: boolean }): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    ...(options?.weekday === false ? {} : { weekday: 'long' as const }),
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
