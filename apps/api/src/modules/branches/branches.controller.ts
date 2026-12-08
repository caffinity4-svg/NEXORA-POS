import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from "@nestjs/common";
import { BranchesService } from "./branches.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import { CreateBranchSchema, UpdateBranchSchema } from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("branches")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class BranchesController {
  constructor(private readonly branchesService: BranchesService) {}

  @Get()
  async list(@CurrentUser() user: JwtPayload) {
    const branches = await this.branchesService.list(user.tid);
    return { success: true, data: branches };
  }

  @Get(":id")
  async findOne(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const branch = await this.branchesService.findOne(user.tid, id);
    return { success: true, data: branch };
  }

  @Post()
  @RequirePermissions("branches:manage")
  async create(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateBranchSchema.parse(body);
    const branch = await this.branchesService.create(user.tid, user.sub, dto);
    return { success: true, data: branch };
  }

  @Patch(":id")
  @RequirePermissions("branches:manage")
  async update(@CurrentUser() user: JwtPayload, @Param("id") id: string, @Body() body: unknown) {
    const dto = UpdateBranchSchema.parse(body);
    const branch = await this.branchesService.update(user.tid, user.sub, id, dto);
    return { success: true, data: branch };
  }

  @Delete(":id")
  @RequirePermissions("branches:manage")
  async remove(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const result = await this.branchesService.remove(user.tid, user.sub, id);
    return { success: true, data: result };
  }
}
