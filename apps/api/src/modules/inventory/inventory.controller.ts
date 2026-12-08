import { Controller, Get, Post, Query, Body, UseGuards } from "@nestjs/common";
import { InventoryService } from "./inventory.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import {
  CreateWarehouseSchema,
  StockAdjustmentSchema,
  StockTransferSchema,
  CreateIngredientSchema,
  CreateRecipeSchema,
} from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("inventory")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get("warehouses")
  @RequirePermissions("inventory:read")
  async listWarehouses(@CurrentUser() user: JwtPayload) {
    const warehouses = await this.inventoryService.listWarehouses(user.tid);
    return { success: true, data: warehouses };
  }

  @Post("warehouses")
  @RequirePermissions("inventory:adjust")
  async createWarehouse(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateWarehouseSchema.parse(body);
    const warehouse = await this.inventoryService.createWarehouse(user.tid, user.sub, dto);
    return { success: true, data: warehouse };
  }

  @Get("stock")
  @RequirePermissions("inventory:read")
  async listStock(
    @CurrentUser() user: JwtPayload,
    @Query("warehouseId") warehouseId?: string
  ) {
    const stock = await this.inventoryService.listStock(user.tid, warehouseId);
    return { success: true, data: stock };
  }

  @Get("movements")
  @RequirePermissions("inventory:read")
  async listMovements(
    @CurrentUser() user: JwtPayload,
    @Query("productId") productId?: string,
    @Query("warehouseId") warehouseId?: string
  ) {
    const movements = await this.inventoryService.listMovements(
      user.tid,
      productId,
      warehouseId
    );
    return { success: true, data: movements };
  }

  @Post("adjust")
  @RequirePermissions("inventory:adjust")
  async adjustStock(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = StockAdjustmentSchema.parse(body);
    const movement = await this.inventoryService.adjustStock(user.tid, user.sub, dto);
    return { success: true, data: movement };
  }

  @Post("transfer")
  @RequirePermissions("inventory:transfer")
  async transferStock(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = StockTransferSchema.parse(body);
    const movement = await this.inventoryService.transferStock(user.tid, user.sub, dto);
    return { success: true, data: movement };
  }

  @Get("ingredients")
  @RequirePermissions("inventory:read")
  async listIngredients(@CurrentUser() user: JwtPayload) {
    const ingredients = await this.inventoryService.listIngredients(user.tid);
    return { success: true, data: ingredients };
  }

  @Post("ingredients")
  @RequirePermissions("inventory:adjust")
  async createIngredient(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateIngredientSchema.parse(body);
    const ingredient = await this.inventoryService.createIngredient(user.tid, dto);
    return { success: true, data: ingredient };
  }

  @Get("recipes")
  @RequirePermissions("inventory:read")
  async listRecipes(@CurrentUser() user: JwtPayload) {
    const recipes = await this.inventoryService.listRecipes(user.tid);
    return { success: true, data: recipes };
  }

  @Post("recipes")
  @RequirePermissions("inventory:adjust")
  async createRecipe(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateRecipeSchema.parse(body);
    const recipe = await this.inventoryService.createRecipe(user.tid, dto);
    return { success: true, data: recipe };
  }
}
