import { Module } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { ScheduleModule } from '@nestjs/schedule'
import { AppHealthController } from './app.health.controller'
import { EncryptionModule } from './common/encryption.module'
import { PrismaModule } from './prisma/prisma.module'
import { FirebaseModule } from './firebase/firebase.module'
import { RedisModule } from './modules/redis/redis.module'
import { AuthModule } from './modules/auth/auth.module'
import { StorageModule } from './modules/storage/storage.module'
import { DriverModule } from './modules/driver/driver.module'
import { FcmModule } from './modules/fcm/fcm.module'
import { MerchantModule } from './modules/merchant/merchant.module'
import { PrivacyModule } from './modules/privacy/privacy.module'
import { NeighborhoodsModule } from './modules/neighborhoods/neighborhoods.module'
import { CustomersModule } from './modules/customers/customers.module'
import { ProductsModule } from './modules/products/products.module'
import { CartModule } from './modules/cart/cart.module'
import { OrdersModule } from './modules/orders/orders.module'
import { PaymentsModule } from './modules/payments/payments.module'
import { FieldAgentModule } from './modules/field-agent/field-agent.module'
import { MerchantOrdersModule } from './modules/merchant-orders/merchant-orders.module'
import { ReferralModule } from './modules/referral/referral.module'
import { MerchantEarningsModule } from './modules/merchant-earnings/merchant-earnings.module'
import { MerchantSubscriptionModule } from './modules/merchant-subscription/merchant-subscription.module'
import { CustomerSubscriptionModule } from './modules/customer-subscription/customer-subscription.module'
import { MerchantWeeklyTopSellerModule } from './modules/merchant-weekly-top-seller/merchant-weekly-top-seller.module'
import { AdminOrdersModule } from './modules/admin-orders/admin-orders.module'
import { AdminAccountsModule } from './modules/admin-accounts/admin-accounts.module'
import { AdminExportModule } from './modules/admin-export/admin-export.module'
import { PayoutAdjustmentModule } from './modules/payout-adjustment/payout-adjustment.module'
import { AdminFieldAgentModule } from './modules/admin-field-agent/admin-field-agent.module'
import { ScheduledOrdersModule } from './modules/scheduled-orders/scheduled-orders.module'
import { GroupCartModule } from './modules/group-cart/group-cart.module'
import { LoyaltyModule } from './modules/loyalty/loyalty.module'
import { FlashDealsModule } from './modules/flash-deals/flash-deals.module'
import { RecommendationsModule } from './modules/recommendations/recommendations.module'
import { RecipesModule } from './modules/recipes/recipes.module'
import { VoiceOrdersModule } from './modules/voice-orders/voice-orders.module'
import { CorporateModule } from './modules/corporate/corporate.module'
import { WalletModule } from './modules/wallet/wallet.module'
import { DarkStoresModule } from './modules/dark-stores/dark-stores.module'
import { CitiesModule } from './modules/cities/cities.module'
import { DriverLocationModule } from './modules/driver-location/driver-location.module'
import { MerchantAnalyticsModule } from './modules/merchant-analytics/merchant-analytics.module'
import { SavedCardsModule } from './modules/saved-cards/saved-cards.module'
import { NotificationPreferencesModule } from './modules/notification-preferences/notification-preferences.module'
import { AdminBiModule } from './modules/admin-bi/admin-bi.module'
import { DriverGamificationModule } from './modules/driver-gamification/driver-gamification.module'
import { LiveStreamModule } from './modules/live-stream/live-stream.module'
import { PolicyContentModule } from './modules/policy-content/policy-content.module'

@Module({
  imports: [
    // BullMQ global config — uses same Redis as RedisService (Story 2.6 AC3)
    BullModule.forRoot({
      connection: {
        host: process.env['REDIS_HOST'] ?? 'localhost',
        port: parseInt(process.env['REDIS_PORT'] ?? '6379', 10),
        password: process.env['REDIS_PASSWORD'] ?? undefined,
      },
    }),
    // Cron/scheduled tasks — used by LiveStreamModule viewer-count sync, etc.
    ScheduleModule.forRoot(),
    // Story 15-2: Global encryption service — MUST be imported before PrismaModule
    EncryptionModule,
    PrismaModule,
    FirebaseModule,
    RedisModule,
    AuthModule,
    StorageModule,
    DriverModule,
    FcmModule,
    MerchantModule,
    PrivacyModule,
    NeighborhoodsModule,
    CustomersModule,
    ProductsModule,
    CartModule,
    OrdersModule,
    PaymentsModule,
    FieldAgentModule,
    MerchantOrdersModule,
    ReferralModule,
    MerchantEarningsModule,
    MerchantSubscriptionModule,
    CustomerSubscriptionModule,
    MerchantWeeklyTopSellerModule,
    AdminOrdersModule,
    AdminAccountsModule,
    AdminExportModule,
    PayoutAdjustmentModule,
    AdminFieldAgentModule,
    ScheduledOrdersModule,
    GroupCartModule,
    LoyaltyModule,
    FlashDealsModule,
    RecommendationsModule,
    RecipesModule,
    VoiceOrdersModule,
    CorporateModule,
    WalletModule,
    DarkStoresModule,
    CitiesModule,
    DriverLocationModule,
    MerchantAnalyticsModule,
    SavedCardsModule,
    NotificationPreferencesModule,
    AdminBiModule,
    DriverGamificationModule,
    LiveStreamModule,
    PolicyContentModule,
  ],
  controllers: [AppHealthController],
  providers: [],
})
export class AppModule {}
