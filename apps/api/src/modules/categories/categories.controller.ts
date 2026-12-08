import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from "@nestjs/common";
import { CategoriesService } from "./categories.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import { CreateCategorySchema, UpdateCategorySchema } from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("categories")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @RequirePermissions("categories:read")
  async list(@CurrentUser() user: JwtPayload) {
    const categories = await this.categoriesService.list(user.tid);
    return { success: true, data: categories };
  }

  @Post()
  @RequirePermissions("categories:write")
  async create(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateCategorySchema.parse(body);
    const category = await this.categoriesService.create(user.tid, user.sub, dto);
    return { success: true, data: category };
  }

  @Patch(":id")
  @RequirePermissions("categories:write")
  async update(@CurrentUser() user: JwtPayload, @Param("id") id: string, @Body() body: unknown) {
    const dto = UpdateCategorySchema.parse(body);
    const category = await this.categoriesService.update(user.tid, user.sub, id, dto);
    return { success: true, data: category };
  }

  @Delete(":id")
  @RequirePermissions("categories:write")
  async remove(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const result = await this.categoriesService.remove(user.tid, user.sub, id);
    return { success: true, data: result };
  }
}
