import { IsArray, IsUUID } from 'class-validator'

/**
 * UpdateFieldAgentZonesDto — Story 9.6
 * Body for PUT /admin/field-agents/:agentId/zones
 */
export class UpdateFieldAgentZonesDto {
  @IsArray()
  @IsUUID('4', { each: true })
  neighborhoodIds!: string[]
}
