import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from "@nestjs/common";
import { RolesService } from "./roles.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import { CreateRoleSchema, UpdateRoleSchema } from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("roles")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get("permissions")
  @RequirePermissions("roles:manage")
  async listPermissions() {
    const permissions = await this.rolesService.listPermissions();
    return { success: true, data: permissions };
  }

  @Get()
  @RequirePermissions("roles:manage")
  async list(@CurrentUser() user: JwtPayload) {
    const roles = await this.rolesService.list(user.tid);
    return { success: true, data: roles };
  }

  @Post()
  @RequirePermissions("roles:manage")
  async create(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateRoleSchema.parse(body);
    const role = await this.rolesService.create(user.tid, user.sub, dto);
    return { success: true, data: role };
  }

  @Patch(":id")
  @RequirePermissions("roles:manage")
  async update(@CurrentUser() user: JwtPayload, @Param("id") id: string, @Body() body: unknown) {
    const dto = UpdateRoleSchema.parse(body);
    const role = await this.rolesService.update(user.tid, user.sub, id, dto);
    return { success: true, data: role };
  }

  @Delete(":id")
  @RequirePermissions("roles:manage")
  async remove(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const result = await this.rolesService.remove(user.tid, user.sub, id);
    return { success: true, data: result };
  }
}
