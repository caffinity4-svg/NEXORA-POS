import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from "@nestjs/common";
import { ProductsService } from "./products.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import { CreateProductSchema, UpdateProductSchema } from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("products")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @RequirePermissions("products:read")
  async list(
    @CurrentUser() user: JwtPayload,
    @Query("search") search?: string,
    @Query("categoryId") categoryId?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string
  ) {
    const result = await this.productsService.list(user.tid, {
      search,
      categoryId,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
    return { success: true, data: result.items, meta: result.meta };
  }

  @Get("barcode/:code")
  @RequirePermissions("products:read")
  async findByBarcode(@CurrentUser() user: JwtPayload, @Param("code") code: string) {
    const product = await this.productsService.findByBarcode(user.tid, code);
    return { success: true, data: product };
  }

  @Get(":id")
  @RequirePermissions("products:read")
  async findOne(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const product = await this.productsService.findOne(user.tid, id);
    return { success: true, data: product };
  }

  @Post()
  @RequirePermissions("products:write")
  async create(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateProductSchema.parse(body);
    const product = await this.productsService.create(user.tid, user.sub, dto);
    return { success: true, data: product };
  }

  @Patch(":id")
  @RequirePermissions("products:write")
  async update(@CurrentUser() user: JwtPayload, @Param("id") id: string, @Body() body: unknown) {
    const dto = UpdateProductSchema.parse(body);
    const product = await this.productsService.update(user.tid, user.sub, id, dto);
    return { success: true, data: product };
  }

  @Delete(":id")
  @RequirePermissions("products:delete")
  async remove(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const result = await this.productsService.remove(user.tid, user.sub, id);
    return { success: true, data: result };
  }
}
