import { getAuth } from 'firebase/auth'
import type {
  MerchantInventoryResponse,
  UpdateProductAvailabilityResponse,
} from '@hamama/shared-types'

const API_BASE = process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:3000/api/v1'

async function getIdToken(): Promise<string> {
  const auth = getAuth()
  const user = auth.currentUser
  if (!user) throw new Error('Not authenticated')
  return user.getIdToken()
}

function unwrapResponse<T>(json: unknown): T {
  let payload = json
  while (
    payload !== null &&
    typeof payload === 'object' &&
    Object.keys(payload).length === 1 &&
    Object.prototype.hasOwnProperty.call(payload, 'data')
  ) {
    payload = (payload as { data: unknown }).data
  }
  return payload as T
}

async function authedFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = await getIdToken()
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options?.headers,
    },
  })

  if (response.status === 204) return undefined as T

  const json = await response.json().catch(() => ({}))

  if (!response.ok) {
    const body = unwrapResponse<{ message?: string; code?: string }>(json)
    const error = new Error(body.message ?? `HTTP ${response.status}`) as Error & { code?: string; status?: number }
    error.code = body.code
    error.status = response.status
    throw error
  }

  return unwrapResponse<T>(json)
}

export async function fetchMerchantInventory(): Promise<MerchantInventoryResponse> {
  return authedFetch<MerchantInventoryResponse>('/merchant/products')
}

export async function updateProductAvailability(
  productId: string,
  isAvailable: boolean,
): Promise<UpdateProductAvailabilityResponse> {
  return authedFetch<UpdateProductAvailabilityResponse>(
    `/merchant/products/${encodeURIComponent(productId)}/availability`,
    {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable }),
    },
  )
}

export interface MerchantProductInput {
  name: string
  price: number
  category: string
  photoUrl?: string | null
}

export type MerchantInventoryProduct = MerchantInventoryResponse['products'][number]

export async function createProduct(dto: MerchantProductInput): Promise<MerchantInventoryProduct> {
  return authedFetch<MerchantInventoryProduct>('/merchant/products', {
    method: 'POST',
    body: JSON.stringify(dto),
  })
}

export async function updateProduct(
  productId: string,
  dto: Partial<MerchantProductInput>,
): Promise<MerchantInventoryProduct> {
  return authedFetch<MerchantInventoryProduct>(
    `/merchant/products/${encodeURIComponent(productId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(dto),
    },
  )
}

export async function deleteProduct(productId: string): Promise<void> {
  await authedFetch<unknown>(`/merchant/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
  })
}
