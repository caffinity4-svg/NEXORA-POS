import { Controller, Get } from "@nestjs/common";
import { Public } from "../../decorators/public.decorator";

@Public()
@Controller("health")
export class HealthController {
  @Get()
  check() {
    return {
      status: "ok",
      service: "NEXORA POS API",
      version: "0.1.0",
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV ?? "development",
    };
  }
}
