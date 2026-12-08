import { Controller, Get, Post, Param, Query, Body, UseGuards } from "@nestjs/common";
import { AccountingService } from "./accounting.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import {
  CreateAccountSchema,
  CreateJournalEntrySchema,
  ReverseJournalSchema,
} from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("accounting")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AccountingController {
  constructor(private readonly accountingService: AccountingService) {}

  @Get("accounts")
  @RequirePermissions("accounting:read")
  async listAccounts(@CurrentUser() user: JwtPayload) {
    const accounts = await this.accountingService.listAccounts(user.tid);
    return { success: true, data: accounts };
  }

  @Post("accounts")
  @RequirePermissions("accounting:post")
  async createAccount(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateAccountSchema.parse(body);
    const account = await this.accountingService.createAccount(user.tid, user.sub, dto);
    return { success: true, data: account };
  }

  @Get("journals")
  @RequirePermissions("accounting:read")
  async listJournals(@CurrentUser() user: JwtPayload) {
    const journals = await this.accountingService.listJournals(user.tid);
    return { success: true, data: journals };
  }

  @Post("journals")
  @RequirePermissions("accounting:post")
  async createJournal(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateJournalEntrySchema.parse(body);
    const entry = await this.accountingService.createAndPostJournal(
      user.tid,
      user.sub,
      dto,
      true
    );
    return { success: true, data: entry };
  }

  @Post("journals/:id/reverse")
  @RequirePermissions("accounting:post")
  async reverseJournal(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: unknown
  ) {
    const dto = ReverseJournalSchema.parse(body);
    const reversal = await this.accountingService.reverseJournal(
      user.tid,
      user.sub,
      id,
      dto.reason
    );
    return { success: true, data: reversal };
  }

  @Get("reports/trial-balance")
  @RequirePermissions("reports:financial")
  async getTrialBalance(@CurrentUser() user: JwtPayload) {
    const tb = await this.accountingService.getTrialBalance(user.tid);
    return { success: true, data: tb };
  }

  @Get("reports/pnl")
  @RequirePermissions("reports:financial")
  async getProfitAndLoss(
    @CurrentUser() user: JwtPayload,
    @Query("startDate") startDate?: string,
    @Query("endDate") endDate?: string
  ) {
    const pnl = await this.accountingService.getProfitAndLoss(
      user.tid,
      startDate,
      endDate
    );
    return { success: true, data: pnl };
  }
}
