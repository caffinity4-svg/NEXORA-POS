import { Controller, Get, Post, Patch, Param, Query, Body, UseGuards } from "@nestjs/common";
import { TableStatus } from "@prisma/client";
import { z } from "zod";
import { TablesService } from "./tables.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import type { JwtPayload } from "@nexora/shared";

const CreateAreaSchema = z.object({
  branchId: z.string().uuid(),
  name: z.string().min(1).max(80).trim(),
  capacity: z.number().int().min(0).optional(),
});

const CreateTableSchema = z.object({
  branchId: z.string().uuid(),
  areaId: z.string().uuid().optional(),
  number: z.string().min(1).max(20).trim(),
  capacity: z.number().int().min(1).max(50).optional(),
});

const UpdateTableStatusSchema = z.object({
  status: z.enum(["AVAILABLE", "OCCUPIED", "RESERVED", "CLEANING", "INACTIVE"]),
});

@Controller("tables")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TablesController {
  constructor(private readonly tablesService: TablesService) {}

  @Get("areas")
  async listAreas(@CurrentUser() user: JwtPayload, @Query("branchId") branchId?: string) {
    const areas = await this.tablesService.listAreas(user.tid, branchId);
    return { success: true, data: areas };
  }

  @Post("areas")
  @RequirePermissions("tables:manage")
  async createArea(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateAreaSchema.parse(body);
    const area = await this.tablesService.createArea(user.tid, dto);
    return { success: true, data: area };
  }

  @Get()
  async listTables(@CurrentUser() user: JwtPayload, @Query("branchId") branchId?: string) {
    const tables = await this.tablesService.listTables(user.tid, branchId);
    return { success: true, data: tables };
  }

  @Post()
  @RequirePermissions("tables:manage")
  async createTable(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateTableSchema.parse(body);
    const table = await this.tablesService.createTable(user.tid, dto);
    return { success: true, data: table };
  }

  @Patch(":id/status")
  async updateStatus(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: unknown
  ) {
    const dto = UpdateTableStatusSchema.parse(body);
    const updated = await this.tablesService.updateTableStatus(
      user.tid,
      user.sub,
      id,
      dto.status as TableStatus
    );
    return { success: true, data: updated };
  }
}
