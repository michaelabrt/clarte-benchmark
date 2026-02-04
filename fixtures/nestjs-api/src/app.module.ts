import { Module } from "@nestjs/common";
import { UsersModule } from "./users/users.module";
import { AuthModule } from "./auth/auth.module";
import { AppService } from "./app.service";

@Module({
  imports: [UsersModule, AuthModule],
  providers: [AppService],
})
export class AppModule {}
