export function isExpired(dateStr: string): boolean {
  return new Date(dateStr).getTime() < Date.now();
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function addHours(date: Date, hours: number): Date {
  const result = new Date(date);
  result.setTime(result.getTime() + hours * 3600000);
  return result;
}

export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function daysBetween(a: Date, b: Date): number {
  const msPerDay = 86400000;
  return Math.abs(Math.floor((a.getTime() - b.getTime()) / msPerDay));
}

export function isWithinDays(dateStr: string, days: number): boolean {
  return daysBetween(new Date(dateStr), new Date()) <= days;
}

export function toISOString(date?: Date): string {
  return (date ?? new Date()).toISOString();
}
