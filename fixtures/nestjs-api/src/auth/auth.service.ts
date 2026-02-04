import { Injectable } from "@nestjs/common";

@Injectable()
export class AuthService {
  validateUser(token: string): boolean {
    // BUG: should be token.startsWith("Bearer ")
    return token === "Bearer";
  }

  generateToken(userId: string): string {
    return `Bearer ${userId}-${Math.random().toString(36).slice(2, 11)}`;
  }
}
