/**
 * Paymob IP Whitelist Guard — Story 4.3 AC4
 *
 * Restricts webhook endpoint to Paymob's known IP addresses.
 * Defense-in-depth alongside HMAC validation.
 *
 * SECURITY: Uses request.ip (set by NestJS/Express trust-proxy) instead of
 * reading X-Forwarded-For directly — prevents IP spoofing by malicious clients.
 * Requires app.set('trust proxy', 1) in main.ts or NestJS proxy config.
 */
import { CanActivate, ExecutionContext, Injectable, ForbiddenException, Logger } from '@nestjs/common'
import * as Sentry from '@sentry/nestjs'
import { PAYMOB_CONFIG } from '../paymob.config'

@Injectable()
export class PaymobIpGuard implements CanActivate {
  private readonly logger = new Logger(PaymobIpGuard.name)

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ ip?: string }>()
    // request.ip is resolved by Express trust-proxy from the full forwarded chain.
    // Never read x-forwarded-for directly — it can be spoofed by the client.
    const rawIp = request.ip ?? ''
    // Normalize IPv4-mapped IPv6 addresses (::ffff:1.2.3.4 → 1.2.3.4) so that
    // whitelist entries in dotted-decimal form match correctly on IPv6 stacks.
    const clientIp = rawIp.startsWith('::ffff:') ? rawIp.slice(7) : rawIp

    // If no IPs configured, allow all (development mode)
    if (PAYMOB_CONFIG.webhookAllowedIps.length === 0) {
      this.logger.warn('Paymob IP whitelist is empty — allowing all IPs (configure PAYMOB_WEBHOOK_IPS in production)')
      return true
    }

    if (!PAYMOB_CONFIG.webhookAllowedIps.includes(clientIp)) {
      this.logger.warn(`Blocked webhook from non-whitelisted IP: ${clientIp}`)
      Sentry.captureMessage(`Paymob webhook blocked from non-whitelisted IP: ${clientIp}`, 'warning')
      throw new ForbiddenException({
        message: 'Access denied',
        code: 'IP_NOT_WHITELISTED',
      })
    }

    return true
  }
}
