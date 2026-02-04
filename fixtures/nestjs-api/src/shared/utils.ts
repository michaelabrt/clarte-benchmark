export function generateId(): string {
  return Math.random().toString(36).slice(2, 11);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
