import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { APP_GUARD } from "@nestjs/core";
import { HealthModule } from "./modules/health/health.module";
import { AuthModule } from "./modules/auth/auth.module";
import { TenantsModule } from "./modules/tenants/tenants.module";
import { BranchesModule } from "./modules/branches/branches.module";
import { UsersModule } from "./modules/users/users.module";
import { RolesModule } from "./modules/roles/roles.module";
import { ProductsModule } from "./modules/products/products.module";
import { CategoriesModule } from "./modules/categories/categories.module";
import { OrdersModule } from "./modules/orders/orders.module";
import { TablesModule } from "./modules/tables/tables.module";
import { KitchenGateway } from "./gateways/kitchen.gateway";
import { PaymentsModule } from "./modules/payments/payments.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { SuppliersModule } from "./modules/suppliers/suppliers.module";
import { PurchaseOrdersModule } from "./modules/purchase-orders/purchase-orders.module";
import { CustomersModule } from "./modules/customers/customers.module";
import { EmployeesModule } from "./modules/employees/employees.module";
import { ExpensesModule } from "./modules/expenses/expenses.module";
import { AccountingModule } from "./modules/accounting/accounting.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { SyncModule } from "./modules/sync/sync.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { AiModule } from "./modules/ai/ai.module";
import { SubscriptionsModule } from "./modules/subscriptions/subscriptions.module";
import { DatabaseModule } from "./common/database/database.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ".env" }),
    ThrottlerModule.forRoot([{
      name: "default",
      ttl: Number(process.env.THROTTLE_TTL ?? 60) * 1000,
      limit: Number(process.env.THROTTLE_LIMIT ?? 120),
    }]),
    DatabaseModule,
    HealthModule,
    AuthModule,
    TenantsModule,
    BranchesModule,
    UsersModule,
    RolesModule,
    ProductsModule,
    CategoriesModule,
    OrdersModule,
    TablesModule,
    PaymentsModule,
    InventoryModule,
    SuppliersModule,
    PurchaseOrdersModule,
    CustomersModule,
    EmployeesModule,
    ExpensesModule,
    AccountingModule,
    ReportsModule,
    SyncModule,
    NotificationsModule,
    AiModule,
    SubscriptionsModule,
  ],
  providers: [
    KitchenGateway,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
