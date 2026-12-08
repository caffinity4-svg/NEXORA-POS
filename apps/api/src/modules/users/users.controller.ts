import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from "@nestjs/common";
import { UsersService } from "./users.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import { CreateUserSchema, UpdateUserSchema } from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("users")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermissions("users:manage")
  async list(@CurrentUser() user: JwtPayload) {
    const users = await this.usersService.list(user.tid);
    return { success: true, data: users };
  }

  @Get(":id")
  @RequirePermissions("users:manage")
  async findOne(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const found = await this.usersService.findOne(user.tid, id);
    return { success: true, data: found };
  }

  @Post()
  @RequirePermissions("users:manage")
  async create(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateUserSchema.parse(body);
    const created = await this.usersService.create(user.tid, user.sub, dto);
    return { success: true, data: created };
  }

  @Patch(":id")
  @RequirePermissions("users:manage")
  async update(@CurrentUser() user: JwtPayload, @Param("id") id: string, @Body() body: unknown) {
    const dto = UpdateUserSchema.parse(body);
    const updated = await this.usersService.update(user.tid, user.sub, id, dto);
    return { success: true, data: updated };
  }

  @Delete(":id")
  @RequirePermissions("users:manage")
  async remove(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const result = await this.usersService.remove(user.tid, user.sub, id);
    return { success: true, data: result };
  }
}
