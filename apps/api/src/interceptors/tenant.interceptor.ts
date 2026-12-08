import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from "@nestjs/common";
import { Observable } from "rxjs";
import { tap } from "rxjs/operators";
import { PrismaService } from "../common/database/prisma.service";

@Injectable()
export class TenantInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{ user?: { tenantId?: string } }>();
    const tenantId = request?.user?.tenantId;

    if (tenantId) {
      return new Observable((subscriber) => {
        this.prisma.setTenantContext(tenantId).then(() => {
          next.handle().pipe(
            tap({ finalize: () => void this.prisma.clearTenantContext() })
          ).subscribe(subscriber);
        }).catch((err: unknown) => subscriber.error(err));
      });
    }

    return next.handle();
  }
}
