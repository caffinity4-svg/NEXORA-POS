import { Injectable } from "@nestjs/common";
import Decimal from "decimal.js";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMultiBranchAnalytics(tenantId: string) {
    const branches = await this.prisma.branch.findMany({
      where: { tenantId, deletedAt: null },
      include: {
        orders: {
          where: { status: { not: "VOIDED" } },
          select: { id: true, total: true },
        },
      },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    });

    return branches.map((b) => {
      let revenue = new Decimal(0);
      for (const o of b.orders) {
        revenue = revenue.plus(new Decimal(o.total.toString()));
      }
      const orderCount = b.orders.length;
      const avgTicket = orderCount > 0 ? revenue.div(orderCount) : new Decimal(0);

      return {
        branchId: b.id,
        branchName: b.name,
        branchType: b.type,
        orderCount,
        revenue: revenue.toFixed(2),
        averageOrderValue: avgTicket.toFixed(2),
      };
    });
  }
}
