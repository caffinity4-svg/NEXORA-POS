import { Controller, Get, Patch, Body, UseGuards } from "@nestjs/common";
import { TenantsService } from "./tenants.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import { UpdateTenantSchema } from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("tenants")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get("current")
  async getCurrent(@CurrentUser() user: JwtPayload) {
    const tenant = await this.tenantsService.getCurrentTenant(user.tid);
    return { success: true, data: tenant };
  }

  @Patch("current")
  @RequirePermissions("settings:manage")
  async updateCurrent(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = UpdateTenantSchema.parse(body);
    const updated = await this.tenantsService.updateCurrentTenant(user.tid, user.sub, dto);
    return { success: true, data: updated };
  }
}
