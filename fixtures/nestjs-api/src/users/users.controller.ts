import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
} from "@nestjs/common";
import { UsersService } from "./users.service";
import { AuthGuard } from "../auth/auth.guard";
import type { User } from "../shared/types";

@UseGuards(AuthGuard)
@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  listUsers(): User[] {
    return this.usersService.listUsers();
  }

  @Get(":id")
  getUser(@Param("id") id: string): User {
    return this.usersService.getUser(id);
  }

  @Post()
  createUser(@Body() body: { name: string; email: string }): User {
    return this.usersService.createUser(body.name, body.email);
  }

  @Delete(":id")
  deleteUser(@Param("id") id: string): { success: boolean } {
    this.usersService.deleteUser(id);
    return { success: true };
  }
}
