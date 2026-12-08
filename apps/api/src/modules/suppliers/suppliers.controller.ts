import { Controller, Get, Post, Delete, Param, Body, UseGuards } from "@nestjs/common";
import { SuppliersService } from "./suppliers.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import { CreateSupplierSchema } from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("suppliers")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Get()
  @RequirePermissions("suppliers:read")
  async list(@CurrentUser() user: JwtPayload) {
    const suppliers = await this.suppliersService.list(user.tid);
    return { success: true, data: suppliers };
  }

  @Post()
  @RequirePermissions("suppliers:write")
  async create(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateSupplierSchema.parse(body);
    const supplier = await this.suppliersService.create(user.tid, user.sub, dto);
    return { success: true, data: supplier };
  }

  @Delete(":id")
  @RequirePermissions("suppliers:write")
  async remove(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const result = await this.suppliersService.remove(user.tid, user.sub, id);
    return { success: true, data: result };
  }
}
