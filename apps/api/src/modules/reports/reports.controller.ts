import { Controller, Get, UseGuards } from "@nestjs/common";
import { ReportsService } from "./reports.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import type { JwtPayload } from "@nexora/shared";

@Controller("reports")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get("multi-branch")
  @RequirePermissions("reports:analytics")
  async getMultiBranch(@CurrentUser() user: JwtPayload) {
    const data = await this.reportsService.getMultiBranchAnalytics(user.tid);
    return { success: true, data };
  }
}
