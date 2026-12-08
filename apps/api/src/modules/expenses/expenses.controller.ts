import { Controller, Get, Post, Param, Body, UseGuards } from "@nestjs/common";
import { ExpensesService } from "./expenses.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import { CreateExpenseSchema, CreateExpenseCategorySchema } from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("expenses")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get("categories")
  @RequirePermissions("accounting:read")
  async listCategories(@CurrentUser() user: JwtPayload) {
    const categories = await this.expensesService.listCategories(user.tid);
    return { success: true, data: categories };
  }

  @Post("categories")
  @RequirePermissions("accounting:post")
  async createCategory(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateExpenseCategorySchema.parse(body);
    const cat = await this.expensesService.createCategory(user.tid, dto);
    return { success: true, data: cat };
  }

  @Get()
  @RequirePermissions("accounting:read")
  async list(@CurrentUser() user: JwtPayload) {
    const expenses = await this.expensesService.list(user.tid);
    return { success: true, data: expenses };
  }

  @Post()
  @RequirePermissions("accounting:post")
  async create(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateExpenseSchema.parse(body);
    const expense = await this.expensesService.create(user.tid, user.sub, dto);
    return { success: true, data: expense };
  }

  @Post(":id/approve")
  @RequirePermissions("accounting:post")
  async approve(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const updated = await this.expensesService.approveAndPost(user.tid, user.sub, id);
    return { success: true, data: updated };
  }
}
