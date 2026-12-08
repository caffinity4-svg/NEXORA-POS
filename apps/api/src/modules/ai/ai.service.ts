import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import Decimal from "decimal.js";
import { PrismaService } from "../../common/database/prisma.service";

export interface GeneratedInsightPayload {
  type: string;
  title: string;
  summary: string;
  data: Record<string, unknown>;
  dataPeriod: string;
  confidence: string;
  model: string;
}

@Injectable()
export class AiService {
  constructor(private readonly prisma: PrismaService) {}

  async listInsights(tenantId: string) {
    return this.prisma.aIInsight.findMany({
      where: { tenantId },
      orderBy: { generatedAt: "desc" },
      take: 20,
    });
  }

  /**
   * Generates read-only tenant-scoped insights using aggregated business metrics.
   * Never executes financial or inventory modifications directly.
   */
  async generateInsights(tenantId: string, userId: string, days = 30) {
    const endDate = new Date();
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const dataPeriod = `${startDate.toISOString().slice(0, 10)} to ${endDate.toISOString().slice(0, 10)}`;

    const [orders, expenses, lowStockAlerts] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          tenantId,
          createdAt: { gte: startDate, lte: endDate },
          status: { not: "VOIDED" },
        },
        select: { id: true, total: true, createdAt: true },
      }),
      this.prisma.expense.findMany({
        where: { tenantId, date: { gte: startDate, lte: endDate } },
        select: { id: true, amount: true, description: true },
      }),
      this.prisma.stockAlert.findMany({
        where: { tenantId, isActive: true },
        take: 10,
      }),
    ]);

    let totalRevenue = new Decimal(0);
    for (const o of orders) {
      totalRevenue = totalRevenue.plus(new Decimal(o.total.toString()));
    }

    let totalExpenses = new Decimal(0);
    for (const e of expenses) {
      totalExpenses = totalExpenses.plus(new Decimal(e.amount.toString()));
    }

    const avgDailyRevenue = orders.length > 0 ? totalRevenue.div(days) : new Decimal(0);
    const projectedNext7Days = avgDailyRevenue.times(7);
    const confidence = orders.length >= 20 ? "0.88" : orders.length >= 5 ? "0.72" : "0.55";

    const payloads: GeneratedInsightPayload[] = [
      {
        type: "SALES_FORECAST",
        title: "7-Day Revenue Forecast",
        summary: `Based on ${orders.length} orders totaling ৳${totalRevenue.toFixed(2)}, projected revenue for the next 7 days is ৳${projectedNext7Days.toFixed(2)}.`,
        data: {
          orderCount: orders.length,
          totalRevenue: totalRevenue.toFixed(2),
          projected7Days: projectedNext7Days.toFixed(2),
        },
        dataPeriod,
        confidence,
        model: "nexora-statistical-v1",
      },
      {
        type: "EXPENSE_ANOMALY",
        title: "Operating Expense Review",
        summary:
          expenses.length > 0
            ? `Recorded ${expenses.length} operating expenses totaling ৳${totalExpenses.toFixed(2)} during this period.`
            : "No operating expenses recorded in this period. Log expenses to enable anomaly detection.",
        data: {
          expenseCount: expenses.length,
          totalExpenses: totalExpenses.toFixed(2),
        },
        dataPeriod,
        confidence: expenses.length > 0 ? "0.82" : "0.50",
        model: "nexora-statistical-v1",
      },
      {
        type: "INVENTORY_ALERT",
        title: "Purchase & Restock Advisory",
        summary:
          lowStockAlerts.length > 0
            ? `${lowStockAlerts.length} item(s) are below minimum stock threshold. Review Purchase Orders to restock.`
            : "All tracked inventory items are currently above minimum stock thresholds.",
        data: { alertCount: lowStockAlerts.length },
        dataPeriod,
        confidence: "0.95",
        model: "nexora-statistical-v1",
      },
    ];

    const saved = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const created = [];
      for (const p of payloads) {
        created.push(
          await tx.aIInsight.create({
            data: {
              tenantId,
              type: p.type,
              title: p.title,
              summary: p.summary,
              data: p.data as Prisma.InputJsonValue,
              dataPeriod: p.dataPeriod,
              confidence: p.confidence,
              model: p.model,
            },
          })
        );
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "AI_INSIGHTS_GENERATED",
          resource: "AIInsight",
          newValue: { count: created.length, dataPeriod } as Prisma.InputJsonValue,
        },
      });

      return created;
    });

    return saved;
  }

  async askQuestion(tenantId: string, question: string) {
    const endDate = new Date();
    const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const dataPeriod = `${startDate.toISOString().slice(0, 10)} to ${endDate.toISOString().slice(0, 10)}`;

    const [orderCount, orders, productCount, branchCount] = await Promise.all([
      this.prisma.order.count({ where: { tenantId, status: { not: "VOIDED" } } }),
      this.prisma.order.findMany({
        where: { tenantId, createdAt: { gte: startDate }, status: { not: "VOIDED" } },
        select: { total: true },
      }),
      this.prisma.product.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.branch.count({ where: { tenantId, deletedAt: null } }),
    ]);

    let revenue30d = new Decimal(0);
    for (const o of orders) {
      revenue30d = revenue30d.plus(new Decimal(o.total.toString()));
    }

    const answer = [
      `Question: "${question}"`,
      `Across ${branchCount} active branch(es) and ${productCount} catalog product(s), your business recorded ${orderCount} total orders and ৳${revenue30d.toFixed(2)} revenue over the last 30 days.`,
      `Note: This advisor is strictly read-only and never modifies financial or inventory records automatically.`,
    ].join(" ");

    return {
      answer,
      dataPeriod,
      confidence: orders.length > 0 ? "0.85" : "0.60",
      model: "nexora-advisor-v1",
    };
  }
}
