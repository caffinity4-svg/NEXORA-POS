import { Controller, Get, Post, Param, Query, Body, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { SyncEventType } from "@prisma/client";
import { SyncService } from "./sync.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { CurrentUser } from "../../decorators/current-user.decorator";
import type { JwtPayload } from "@nexora/shared";

const PushSyncSchema = z.object({
  deviceId: z.string().min(2).max(100),
  events: z
    .array(
      z.object({
        eventType: z.nativeEnum(SyncEventType),
        idempotencyKey: z.string().min(8).max(120),
        payload: z.record(z.unknown()),
      })
    )
    .max(100),
});

const ResolveConflictSchema = z.object({
  resolution: z.enum(["SERVER_WINS", "LOCAL_WINS", "MERGED"]),
});

@Controller("sync")
@UseGuards(JwtAuthGuard)
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Post("push")
  async push(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = PushSyncSchema.parse(body);
    const result = await this.syncService.pushEvents(
      user.tid,
      user.sub,
      dto.deviceId,
      dto.events
    );
    return { success: true, data: result };
  }

  @Get("pull")
  async pull(@CurrentUser() user: JwtPayload, @Query("since") since?: string) {
    const data = await this.syncService.pullChanges(user.tid, since);
    return { success: true, data };
  }

  @Get("conflicts")
  async listConflicts(@CurrentUser() user: JwtPayload) {
    const conflicts = await this.syncService.listConflicts(user.tid);
    return { success: true, data: conflicts };
  }

  @Post("conflicts/:id/resolve")
  async resolveConflict(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: unknown
  ) {
    const dto = ResolveConflictSchema.parse(body);
    const resolved = await this.syncService.resolveConflict(
      user.tid,
      user.sub,
      id,
      dto.resolution
    );
    return { success: true, data: resolved };
  }
}
