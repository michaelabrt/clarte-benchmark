export interface User {
  id: string;
  name: string;
  email: string;
}

export interface AuthToken {
  token: string;
  userId: string;
  expiresAt: Date;
}

export class NotFoundError extends Error {
  constructor(public readonly id: string) {
    super(`Resource not found: ${id}`);
    this.name = "NotFoundError";
  }
}
