import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards, Req } from '@nestjs/common'
import { AuthService } from './auth.service'
import { SendOtpDto } from './dto/send-otp.dto'
import { VerifyOtpDto } from './dto/verify-otp.dto'
import { SendLoginOtpDto } from './dto/send-login-otp.dto'
import { VerifyLoginOtpDto } from './dto/verify-login-otp.dto'
import { FirebaseAuthGuard, type AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'

/**
 * AuthController — Story 2.1 & 2.2: OTP Phone Registration & Login
 *                  Story 2.5: Logout with server-side token revocation
 *
 * Routes (all under global prefix /api/v1):
 *   POST /api/v1/auth/otp/send              — send OTP to phone (registration)
 *   POST /api/v1/auth/otp/verify-and-register — verify OTP + create user + return Firebase token
 *   POST /api/v1/auth/otp/send-login        — send OTP to registered phone (login)
 *   POST /api/v1/auth/otp/verify-login      — verify OTP + return Firebase token (login)
 *   POST /api/v1/auth/logout                — revoke Firebase refresh tokens (authenticated)
 *
 * Public endpoints (send/verify): no Firebase guard (user is not yet authenticated)
 * Protected endpoint (logout): requires valid Firebase ID token
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * POST /api/v1/auth/otp/send
   * Send a 6-digit OTP to the given Egyptian mobile number.
   * Primary provider: Twilio. Failover to Vonage within 10s (NFR-06.5).
   */
  @Post('otp/send')
  @HttpCode(HttpStatus.OK)
  async sendOtp(@Body() dto: SendOtpDto): Promise<{ data: { sent: boolean } }> {
    const result = await this.authService.sendOtp(dto)
    return { data: result }
  }

  /**
   * POST /api/v1/auth/otp/verify-and-register
   * Verify OTP. On success:
   *  - Create or retrieve User in PostgreSQL
   *  - Mint Firebase custom token with role + neighborhoodId claims
   *  - Return customToken for mobile to call signInWithCustomToken()
   */
  @Post('otp/verify-and-register')
  @HttpCode(HttpStatus.OK)
  async verifyAndRegister(
    @Body() dto: VerifyOtpDto,
  ): Promise<{ data: { customToken: string; userId: string; isNewUser: boolean } }> {
    const result = await this.authService.verifyAndRegister(dto)
    return { data: result }
  }

  /**
   * POST /api/v1/auth/otp/send-login
   * Story 2.2: Send OTP to a registered phone number for login.
   * Returns 404 if phone is not registered (AC3).
   */
  @Post('otp/send-login')
  @HttpCode(HttpStatus.OK)
  async sendLoginOtp(@Body() dto: SendLoginOtpDto): Promise<{ data: { sent: boolean } }> {
    const result = await this.authService.sendLoginOtp(dto)
    return { data: result }
  }

  /**
   * POST /api/v1/auth/otp/verify-login
   * Story 2.2: Verify OTP for returning user login.
   * Returns Firebase custom token + role + neighborhoodId from DB (AC1).
   */
  @Post('otp/verify-login')
  @HttpCode(HttpStatus.OK)
  async verifyLogin(
    @Body() dto: VerifyLoginOtpDto,
  ): Promise<{ data: { customToken: string; userId: string; role: string; neighborhoodId: string } }> {
    const result = await this.authService.verifyLogin(dto)
    return { data: result }
  }

  /**
   * POST /api/v1/auth/logout
   * Story 2.5 — AC2: Revoke Firebase refresh tokens server-side.
   * Client must also call firebase.auth().signOut() to clear local session.
   * Protected by FirebaseAuthGuard — requires valid Bearer token.
   */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FirebaseAuthGuard)
  async logout(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: { loggedOut: boolean } }> {
    const result = await this.authService.logout(req.user.uid)
    return { data: result }
  }

  /**
   * POST /api/v1/auth/consent
   * Story 2.6 — AC1: Record explicit privacy consent from the authenticated user.
   * Must be called immediately after the user taps "أوافق وأكمل التسجيل".
   * Records consent_version='v1' and consent_given_at=NOW() on the user record.
   */
  @Post('consent')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FirebaseAuthGuard)
  async recordConsent(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: { recorded: boolean } }> {
    const result = await this.authService.recordConsent(req.user.uid)
    return { data: result }
  }

  /**
   * POST /api/v1/auth/delete-account
   * Story 2.6 — AC2 & AC3: Initiate PDPL-compliant account deletion.
   * Immediately revokes Firebase tokens + creates deletion request record.
   * A BullMQ job anonymises all PII after 72 hours.
   * Protected by FirebaseAuthGuard — requires valid Bearer token.
   */
  @Post('delete-account')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FirebaseAuthGuard)
  async deleteAccount(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: { requested: boolean } }> {
    const result = await this.authService.requestDeletion(req.user.uid)
    return { data: result }
  }
}
