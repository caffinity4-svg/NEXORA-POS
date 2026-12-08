import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import {
  Prisma,
  PaymentMethod,
  PaymentStatus,
  OrderStatus,
  CashSessionStatus,
  ReceiptType,
} from "@prisma/client";
import Decimal from "decimal.js";
import { PrismaService } from "../../common/database/prisma.service";
import {
  CreatePaymentDto,
  RefundDto,
  CashSessionOpenDto,
} from "@nexora/validators";

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async getCurrentSession(tenantId: string, userId: string, branchId?: string) {
    return this.prisma.cashSession.findFirst({
      where: {
        tenantId,
        userId,
        status: CashSessionStatus.OPEN,
        ...(branchId ? { branchId } : {}),
      },
      include: {
        branch: { select: { id: true, name: true } },
      },
      orderBy: { openedAt: "desc" },
    });
  }

  async openSession(tenantId: string, userId: string, dto: CashSessionOpenDto) {
    const existingOpen = await this.getCurrentSession(tenantId, userId, dto.branchId);
    if (existingOpen) {
      throw new BadRequestException("You already have an open cash session for this branch");
    }

    const branch = await this.prisma.branch.findFirst({
      where: { id: dto.branchId, tenantId, deletedAt: null },
    });
    if (!branch) throw new BadRequestException("Invalid branch");

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const session = await tx.cashSession.create({
        data: {
          tenantId,
          branchId: dto.branchId,
          deviceId: dto.deviceId,
          userId,
          openingBalance: new Decimal(dto.openingBalance).toFixed(2),
          status: CashSessionStatus.OPEN,
          notes: dto.notes,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "CASH_SESSION_OPENED",
          resource: "CashSession",
          resourceId: session.id,
          newValue: { openingBalance: dto.openingBalance } as Prisma.InputJsonValue,
        },
      });

      return session;
    });
  }

  async closeSession(
    tenantId: string,
    userId: string,
    sessionId: string,
    closingBalance: string,
    notes?: string
  ) {
    const session = await this.prisma.cashSession.findFirst({
      where: { id: sessionId, tenantId },
    });
    if (!session) throw new NotFoundException("Cash session not found");
    if (session.status === CashSessionStatus.CLOSED) {
      throw new BadRequestException("Cash session is already closed");
    }

    // Sum all completed CASH payments in this session
    const cashPayments = await this.prisma.payment.findMany({
      where: {
        tenantId,
        cashSessionId: sessionId,
        method: PaymentMethod.CASH,
        status: PaymentStatus.COMPLETED,
      },
      select: { amount: true },
    });

    let cashTotal = new Decimal(0);
    for (const p of cashPayments) {
      cashTotal = cashTotal.plus(new Decimal(p.amount.toString()));
    }

    const expected = new Decimal(session.openingBalance.toString()).plus(cashTotal);
    const actual = new Decimal(closingBalance);
    const difference = actual.minus(expected);

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const closed = await tx.cashSession.update({
        where: { id: sessionId },
        data: {
          closingBalance: actual.toFixed(2),
          expectedBalance: expected.toFixed(2),
          difference: difference.toFixed(2),
          status: CashSessionStatus.CLOSED,
          closedAt: new Date(),
          notes: notes ?? session.notes,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "CASH_SESSION_CLOSED",
          resource: "CashSession",
          resourceId: sessionId,
          newValue: {
            expectedBalance: expected.toFixed(2),
            closingBalance: actual.toFixed(2),
            difference: difference.toFixed(2),
          } as Prisma.InputJsonValue,
        },
      });

      return closed;
    });
  }

  async processPayment(tenantId: string, userId: string, dto: CreatePaymentDto) {
    // Idempotency check
    const existing = await this.prisma.payment.findUnique({
      where: { idempotencyKey: dto.idempotencyKey },
      include: { splits: true },
    });
    if (existing) {
      if (existing.tenantId !== tenantId) {
        throw new BadRequestException("Invalid idempotency key");
      }
      return existing;
    }

    const order = await this.prisma.order.findFirst({
      where: { id: dto.orderId, tenantId },
      include: {
        items: { include: { product: { select: { name: true, namebn: true } } } },
        branch: { select: { name: true, address: true, phone: true } },
        tenant: { select: { name: true, currencySymbol: true, taxNumber: true } },
      },
    });
    if (!order) throw new NotFoundException("Order not found");
    if (order.status === OrderStatus.VOIDED) {
      throw new BadRequestException("Cannot process payment for a voided order");
    }

    const amount = new Decimal(dto.amount);
    if (amount.lte(0)) throw new BadRequestException("Payment amount must be positive");

    // Validate splits if MIXED payment
    if (dto.method === "MIXED") {
      if (!dto.splits || dto.splits.length === 0) {
        throw new BadRequestException("Split details required for mixed payment");
      }
      const splitSum = dto.splits.reduce(
        (acc, s) => acc.plus(new Decimal(s.amount)),
        new Decimal(0)
      );
      if (!splitSum.equals(amount)) {
        throw new BadRequestException("Sum of split payments must equal total payment amount");
      }
    }

    let tendered = amount;
    let change = new Decimal(0);
    if (dto.method === "CASH" && dto.tendered) {
      tendered = new Decimal(dto.tendered);
      if (tendered.lt(amount)) {
        throw new BadRequestException("Tendered cash is less than payment amount");
      }
      change = tendered.minus(amount);
    }

    // Never mark third-party online payments as COMPLETED without verified webhook/gateway confirmation
    const isOfflineOrDirectMethod =
      dto.method === "CASH" || dto.method === "COMPLIMENTARY" || dto.method === "CARD";
    const paymentStatus = isOfflineOrDirectMethod
      ? PaymentStatus.COMPLETED
      : PaymentStatus.PENDING;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const payment = await tx.payment.create({
        data: {
          tenantId,
          orderId: order.id,
          cashSessionId: dto.sessionId,
          method: dto.method as PaymentMethod,
          status: paymentStatus,
          amount: amount.toFixed(2),
          tendered: tendered.toFixed(2),
          change: change.toFixed(2),
          idempotencyKey: dto.idempotencyKey,
          processedAt: paymentStatus === PaymentStatus.COMPLETED ? new Date() : null,
          createdBy: userId,
          splits: dto.splits
            ? {
                create: dto.splits.map((s) => ({
                  method: s.method as PaymentMethod,
                  amount: new Decimal(s.amount).toFixed(2),
                  referenceNo: s.referenceNo,
                  status: paymentStatus,
                })),
              }
            : undefined,
        },
        include: { splits: true },
      });

      if (paymentStatus === PaymentStatus.COMPLETED) {
        const newPaid = new Decimal(order.paidAmount.toString()).plus(amount);
        const orderTotal = new Decimal(order.total.toString());
        const isFullyPaid = newPaid.gte(orderTotal);

        await tx.order.update({
          where: { id: order.id },
          data: {
            paidAmount: newPaid.toFixed(2),
            status: isFullyPaid ? OrderStatus.CLOSED : order.status,
            closedAt: isFullyPaid ? new Date() : order.closedAt,
          },
        });

        if (isFullyPaid && order.tableId) {
          await tx.table.updateMany({
            where: { id: order.tableId, tenantId },
            data: { status: "AVAILABLE" },
          });
        }

        // Generate Receipt Snapshot if none exists
        const existingReceipt = await tx.receipt.findUnique({
          where: { orderId: order.id },
        });
        if (!existingReceipt) {
          const receiptNumber = `RCP-${order.orderNumber.replace("ORD-", "")}`;
          await tx.receipt.create({
            data: {
              tenantId,
              orderId: order.id,
              receiptNumber,
              type: ReceiptType.THERMAL_80MM,
              content: {
                businessName: order.tenant.name,
                branchName: order.branch.name,
                branchAddress: order.branch.address,
                branchPhone: order.branch.phone,
                taxNumber: order.tenant.taxNumber,
                currencySymbol: order.tenant.currencySymbol,
                orderNumber: order.orderNumber,
                receiptNumber,
                items: order.items.map((i) => ({
                  name: i.product.name,
                  namebn: i.product.namebn,
                  qty: i.quantity.toString(),
                  unitPrice: i.unitPrice.toString(),
                  total: i.total.toString(),
                })),
                subtotal: order.subtotal.toString(),
                discount: order.discountAmount.toString(),
                tax: order.taxAmount.toString(),
                total: order.total.toString(),
                paid: newPaid.toFixed(2),
                change: change.toFixed(2),
                method: dto.method,
                issuedAt: new Date().toISOString(),
              } as Prisma.InputJsonValue,
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "PAYMENT_PROCESSED",
          resource: "Payment",
          resourceId: payment.id,
          newValue: {
            orderId: order.id,
            method: dto.method,
            amount: amount.toFixed(2),
            status: paymentStatus,
          } as Prisma.InputJsonValue,
        },
      });

      return payment;
    });
  }

  async createRefund(tenantId: string, userId: string, dto: RefundDto) {
    const order = await this.prisma.order.findFirst({
      where: { id: dto.orderId, tenantId },
    });
    if (!order) throw new NotFoundException("Order not found");

    const refundAmount = new Decimal(dto.amount);
    if (refundAmount.lte(0) || refundAmount.gt(new Decimal(order.paidAmount.toString()))) {
      throw new BadRequestException("Invalid refund amount");
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const refund = await tx.refund.create({
        data: {
          tenantId,
          orderId: order.id,
          paymentId: dto.paymentId,
          amount: refundAmount.toFixed(2),
          reason: dto.reason,
          restockItems: dto.restockItems,
          notes: dto.notes,
          status: "PROCESSED",
          processedBy: userId,
          processedAt: new Date(),
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.REFUNDED },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "REFUND_PROCESSED",
          resource: "Refund",
          resourceId: refund.id,
          newValue: {
            orderId: order.id,
            amount: refundAmount.toFixed(2),
            reason: dto.reason,
          } as Prisma.InputJsonValue,
        },
      });

      return refund;
    });
  }

  async getReceipt(tenantId: string, orderId: string) {
    const receipt = await this.prisma.receipt.findFirst({
      where: { orderId, tenantId },
    });
    if (!receipt) throw new NotFoundException("Receipt not found for this order");
    return receipt;
  }
}
