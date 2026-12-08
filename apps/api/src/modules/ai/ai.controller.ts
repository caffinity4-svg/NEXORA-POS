import { Controller, Get, Post, Body, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { AiService } from "./ai.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import type { JwtPayload } from "@nexora/shared";

const GenerateSchema = z.object({
  days: z.number().int().min(1).max(365).default(30),
});

const AskSchema = z.object({
  question: z.string().min(2).max(500).trim(),
});

@Controller("ai")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get("insights")
  @RequirePermissions("ai:access")
  async listInsights(@CurrentUser() user: JwtPayload) {
    const insights = await this.aiService.listInsights(user.tid);
    return { success: true, data: insights };
  }

  @Post("generate")
  @RequirePermissions("ai:access")
  async generate(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = GenerateSchema.parse(body ?? {});
    const insights = await this.aiService.generateInsights(user.tid, user.sub, dto.days);
    return { success: true, data: insights };
  }

  @Post("ask")
  @RequirePermissions("ai:access")
  async ask(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = AskSchema.parse(body);
    const response = await this.aiService.askQuestion(user.tid, dto.question);
    return { success: true, data: response };
  }
}
