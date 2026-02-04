import { Injectable } from "@nestjs/common";
import { AuthService } from "./auth.service";

@Injectable()
export class AuthGuard {
  constructor(private readonly authService: AuthService) {}

  canActivate(token: string): boolean {
    return this.authService.validateUser(token);
  }
}
