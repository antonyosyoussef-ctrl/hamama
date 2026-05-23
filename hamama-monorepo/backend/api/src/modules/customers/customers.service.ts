import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type { SaveAddressDto } from './dto/save-address.dto'
import type { UpdateSeniorProfileDto } from './dto/update-senior-profile.dto'
import type { UpdateSeniorProfileResponse } from '@hamama/shared-types'

/**
 * CustomersService — Story 3.1 + 3.2: Customer Address Management
 *                    Story 3.3: Last Order Summary
 *
 * Handles customer address CRUD operations and order queries.
 */
@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Save a delivery address for the customer.
   *
   * If isDefault=true:
   *   1. Clear any existing default address for this customer
   *   2. Insert new address with isDefault=true
   *
   * For MVP, this uses a transaction to ensure atomicity.
   *
   * AC2: Called after GPS neighborhood confirmation to set default address.
   * AC4: Called after GPSLocationPicker confirms updated pin location.
   */
  async saveAddress(uid: string, dto: SaveAddressDto): Promise<{ saved: boolean }> {
    // uid == User.id (DB UUID) — FirebaseAuthGuard attaches uid = createCustomToken(user.id, ...)
    // No lookup needed: uid IS the customerId FK.
    const userId = uid

    if (dto.isDefault) {
      await this.prisma.$transaction([
        // Clear previous default
        this.prisma.customerAddress.updateMany({
          where: { customerId: userId, isDefault: true },
          data: { isDefault: false },
        }),
        // Insert new default address
        this.prisma.customerAddress.create({
          data: {
            customerId: userId,
            neighborhoodId: dto.neighborhoodId,
            lat: dto.lat,
            lng: dto.lng,
            label: dto.label ?? null,
            isDefault: true,
          },
        }),
      ])
    } else {
      await this.prisma.customerAddress.create({
        data: {
          customerId: userId,
          neighborhoodId: dto.neighborhoodId,
          lat: dto.lat,
          lng: dto.lng,
          label: dto.label ?? null,
          isDefault: false,
        },
      })
    }

    return { saved: true }
  }

  /**
   * List all saved delivery addresses for a customer.
   * Sorted: default first, then most recent.
   *
   * Story 3.2 AC1/AC2.
   */
  async getAddresses(uid: string) {
    const userId = uid

    const addresses = await this.prisma.customerAddress.findMany({
      where: { customerId: userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    })

    return addresses.map((a) => ({
      id: a.id,
      customerId: a.customerId,
      neighborhoodId: a.neighborhoodId,
      lat: Number(a.lat),
      lng: Number(a.lng),
      label: a.label,
      isDefault: a.isDefault,
      createdAt: a.createdAt.toISOString(),
    }))
  }

  /**
   * Delete a specific address owned by the customer.
   * Throws NotFoundException if not found or not owned.
   * Does NOT auto-promote another default.
   *
   * Story 3.2 AC3.
   */
  async deleteAddress(uid: string, addressId: string): Promise<{ deleted: boolean }> {
    const userId = uid

    const address = await this.prisma.customerAddress.findFirst({
      where: { id: addressId, customerId: userId },
    })

    if (!address) {
      throw new NotFoundException({
        statusCode: 404,
        message: 'Address not found',
        code: 'ADDRESS_NOT_FOUND',
      })
    }

    await this.prisma.customerAddress.delete({ where: { id: addressId } })

    return { deleted: true }
  }

  /**
   * Get the last delivered order summary for a customer.
   * Returns null if no delivered orders exist.
   *
   * Story 3.3 AC6.
   */
  async getLastOrder(uid: string): Promise<{
    orderId: string
    itemCount: number
    totalAmount: number
    createdAt: string
  } | null> {
    const order = await this.prisma.order.findFirst({
      where: { customerId: uid, status: 'delivered' },
      orderBy: { createdAt: 'desc' },
      include: { items: true },
    })

    if (!order) {
      return null
    }

    return {
      orderId: order.id,
      itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
      totalAmount: Number(order.totalAmount),
      createdAt: order.createdAt.toISOString(),
    }
  }

  // ─── Story 7.5: Senior Profile ───────────────────────────────────────────────

  /**
   * Update senior profile settings for the authenticated customer.
   *
   * AC1: Saves isSenior flag.
   * AC2: Validates and stores trusted contact phone (Egyptian mobile format).
   * AC6: trustedContactPhone=null removes the stored phone (right to remove).
   */
  async updateSeniorProfile(
    uid: string,
    dto: UpdateSeniorProfileDto,
  ): Promise<UpdateSeniorProfileResponse> {
    const updateData: { isSenior: boolean; trustedContactPhone?: string | null } = {
      isSenior: dto.isSenior,
    }

    // Explicit null = remove; string = update; undefined = leave unchanged
    if (dto.trustedContactPhone !== undefined) {
      updateData.trustedContactPhone = dto.trustedContactPhone ?? null
    }

    await this.prisma.user.update({
      where: { id: uid },
      data: updateData,
    })

    // Mask phone for response (never return raw PII)
    const rawPhone =
      dto.trustedContactPhone !== undefined
        ? dto.trustedContactPhone
        : null

    const masked = rawPhone ? maskPhone(rawPhone) : null

    return {
      saved: true,
      isSenior: dto.isSenior,
      trustedContactPhoneMasked: masked,
    }
  }
}

/**
 * Mask a phone number for safe display — shows first 3 + last 4 digits.
 * Example: '01012345678' → '010****5678'
 */
function maskPhone(phone: string): string {
  if (phone.length < 8) return '***'
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`
}
