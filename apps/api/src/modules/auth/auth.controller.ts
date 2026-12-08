import {
  Controller, Post, Body, Req, Res, Get, HttpCode, HttpStatus, UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { LoginSchema, RegisterTenantSchema } from "@nexora/validators";
import { Public } from "../../decorators/public.decorator";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { CurrentUser } from "../../decorators/current-user.decorator";
import type { JwtPayload } from "@nexora/shared";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const dto = LoginSchema.parse(body);
    const result = await this.authService.login(dto, req.ip, req.headers["user-agent"]);

    // Set refresh token as HttpOnly cookie
    res.cookie("nexora_refresh", result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/api/v1/auth",
    });

    return { success: true, data: { accessToken: result.accessToken, user: result.user } };
  }

  @Public()
  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() body: unknown) {
    const dto = RegisterTenantSchema.parse(body);
    const result = await this.authService.registerTenant(dto);
    return { success: true, data: result };
  }

  @Public()
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.["nexora_refresh"] as string | undefined;
    if (!refreshToken) throw new Error("No refresh token");
    const result = await this.authService.refresh(refreshToken, req.ip);
    res.cookie("nexora_refresh", (result as { refreshToken: string }).refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/api/v1/auth",
    });
    return { success: true, data: { accessToken: (result as { accessToken: string }).accessToken } };
  }

  @Post("logout")
  @HttpCode(HttpStatus.OK)
  async logout(@CurrentUser() user: JwtPayload, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.["nexora_refresh"] as string | undefined;
    await this.authService.logout(user.sub, refreshToken);
    res.clearCookie("nexora_refresh", { path: "/api/v1/auth" });
    return { success: true, data: { message: "Logged out successfully" } };
  }

  @Get("me")
  me(@CurrentUser() user: JwtPayload) {
    return { success: true, data: user };
  }
}
