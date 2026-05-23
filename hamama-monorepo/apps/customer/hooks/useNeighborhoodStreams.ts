/**
 * useNeighborhoodStreams — Story 14-3: Live Kitchen Streaming
 *
 * Fetches active live streams in the customer's neighborhood.
 * Polls every 15 seconds to pick up new streams quickly.
 *
 * Returns:
 *   - streams: LiveStreamThumbnail[] (empty array when no streams are live)
 *   - isLoading: boolean
 *
 * Socket.IO enhancement (future):
 *   When the OrdersGateway is upgraded from stub to real Socket.IO, subscribe to
 *   `stream:started` and `stream:ended` events on the neighborhood room for instant
 *   updates without waiting for the next poll cycle.
 */
import { useQuery } from '@tanstack/react-query'
import { getNeighborhoodStreams } from '@hamama/api-client'
import type { LiveStreamThumbnail } from '@hamama/shared-types'

/** Query key factory */
export const STREAM_KEYS = {
  neighborhood: (neighborhoodId: string) =>
    ['neighborhood-streams', neighborhoodId] as const,
}

/**
 * @param neighborhoodId - UUID of the customer's current neighborhood; skip when null
 */
export function useNeighborhoodStreams(neighborhoodId: string | null): {
  streams: LiveStreamThumbnail[]
  isLoading: boolean
} {
  const { data, isLoading } = useQuery({
    queryKey: STREAM_KEYS.neighborhood(neighborhoodId ?? ''),
    queryFn: () => getNeighborhoodStreams(neighborhoodId!),
    enabled: !!neighborhoodId,
    staleTime: 15_000,
    refetchInterval: 15_000,
  })

  return {
    streams: data?.streams ?? [],
    isLoading,
  }
}
