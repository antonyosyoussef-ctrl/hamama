/**
 * CashoutProcessor — Story 6.4: Instant Cashout to Vodafone Cash
 *
 * BullMQ worker that calls Paymob instant disbursement, then marks the
 * DriverCashout record as success or failed atomically.
 *
 * On permanent failure: restores the driver's wallet balance so the driver
 * can retry. Sentry is alerted on every failure.
 */
import { Processor, WorkerHost } from '@nestjs/bullmq'
import { Logger } from '@nestjs/common'
import * as Sentry from '@sentry/node'
import { Job } from 'bullmq'
import { PrismaService } from '../../prisma/prisma.service'
import { PaymobService } from '../payments/paymob.service'
import { CASHOUT_QUEUE } from './driver.service'

export interface CashoutJobData {
  cashoutId: string
  driverId: string
  amountEGP: number
  vodafoneCashPhone: string
}

@Processor(CASHOUT_QUEUE)
export class CashoutProcessor extends WorkerHost {
  private readonly logger = new Logger(CashoutProcessor.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly paymobService: PaymobService,
  ) {
    super()
  }

  async process(job: Job<CashoutJobData>): Promise<void> {
    const { cashoutId, driverId, amountEGP, vodafoneCashPhone } = job.data

    this.logger.log(`Processing cashout job ${cashoutId}: ${amountEGP} EGP → ${vodafoneCashPhone}`)

    // Mark as processing
    await this.prisma.driverCashout.update({
      where: { id: cashoutId },
      data: { status: 'processing' },
    })

    try {
      // ── Paymob disbursement flow ──────────────────────────────────────────
      const authToken = await this.paymobService.authenticate()

      // Register a disbursal order with Paymob
      const amountCents = Math.round(amountEGP * 100)
      const paymobOrderId = await this.paymobService.registerOrder(
        authToken,
        amountCents,
        cashoutId, // merchant_order_id = cashoutId for traceability
      )

      // Request payment key for Vodafone Cash disbursement
      const integrationId = this.paymobService.getIntegrationId('vodafone_cash')
      const paymentToken = await this.paymobService.requestPaymentKey(
        authToken,
        paymobOrderId,
        amountCents,
        integrationId,
        {
          first_name: 'Driver',
          last_name: 'Cashout',
          phone_number: vodafoneCashPhone,
          email: 'driver@hamama.app',
          apartment: 'N/A',
          floor: 'N/A',
          street: 'N/A',
          building: 'N/A',
          city: 'Cairo',
          state: 'Cairo',
          country: 'EG',
          postal_code: '00000',
        },
      )

      // Initiate wallet disbursement (returns redirect URL; for payout we ignore redirect)
      await this.paymobService.initiateWalletPayment(paymentToken, vodafoneCashPhone)

      // ── Mark success ──────────────────────────────────────────────────────
      await this.prisma.driverCashout.update({
        where: { id: cashoutId },
        data: {
          status: 'success',
          paymobReferenceId: String(paymobOrderId),
        },
      })

      this.logger.log(`Cashout ${cashoutId} succeeded — Paymob order ${paymobOrderId}`)
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err)
      this.logger.error(`Cashout ${cashoutId} failed: ${errorMsg}`)

      // Alert Sentry on failure
      Sentry.captureException(err, { extra: { cashoutId, driverId, amountEGP } })

      // Determine if this is the final attempt
      const isFinalAttempt = job.attemptsMade >= (job.opts.attempts ?? 1) - 1

      if (isFinalAttempt) {
        // Restore balance + mark failed atomically — balance UNCHANGED on failure (AC5)
        await this.prisma.$transaction([
          this.prisma.driverCashout.update({
            where: { id: cashoutId },
            data: { status: 'failed', failureReason: errorMsg },
          }),
          this.prisma.driver.update({
            where: { id: driverId },
            data: { walletBalanceEGP: { increment: amountEGP } },
          }),
        ])

        this.logger.warn(`Cashout ${cashoutId}: final failure — balance restored for driver ${driverId}`)
      }

      throw err  // Re-throw so BullMQ retries on non-final attempts
    }
  }
}
