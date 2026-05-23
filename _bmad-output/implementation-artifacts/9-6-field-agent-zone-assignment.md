# Story 9.6: Field Agent Zone Assignment

Status: done

## Story

As an admin,
I want to assign field agents to specific neighborhoods,
So that merchant onboarding coverage is organized and accountable.

## Acceptance Criteria

1. **[Agent assignment view]** Given an admin opens a field agent profile, when it loads, then a multi-select list of neighborhoods appears with current assignments highlighted.

2. **[Save assignments]** Given the admin assigns or removes neighborhoods, when they save, then the field agent's `allowed_neighborhoods` updates in the database.

3. **[Onboarding enforcement]** Given a field agent attempts onboarding outside assigned zones, when they submit or select that zone, then the attempt is rejected with `هذه المنطقة مش في نطاق عملك`.

4. **[Neighborhood coverage view]** Given admin opens neighborhood detail, when it loads, then assigned field agents, active merchant count, pending approval count, and last onboarding date are shown.

5. **[Audit log]** Given assignments change, when saved, then audit log records admin ID, agent ID, previous assignments, new assignments, and timestamp.

## Tasks / Subtasks

- [x] Task 1 - Shared field agent assignment types (AC: 1-5)
  - [x] Add `FieldAgentZoneAssignment`, `NeighborhoodCoverageSummary`, and update request/response types.
  - [x] Export from `field-agent.types.ts` or admin types.

- [x] Task 2 - Backend assignment endpoints (AC: 1, 2, 4, 5)
  - [x] Add admin-only endpoints to get/update field agent neighborhood assignments.
  - [x] Add neighborhood coverage summary endpoint.
  - [x] Persist `allowed_neighborhoods` and audit changes.

- [x] Task 3 - Onboarding enforcement (AC: 3)
  - [x] Update field-agent merchant onboarding service to validate selected/storefront neighborhood against allowed zones.
  - [x] Return structured error with Arabic message and stable error code.

- [x] Task 4 - Admin UI (AC: 1, 2, 4)
  - [x] Create field agent management route or extend existing admin field-agent area.
  - [x] Add multi-select neighborhood assignment editor.
  - [x] Add neighborhood coverage detail view.

- [x] Task 5 - Tests (AC: 1-5)
  - [x] Add backend tests for get/update assignments, audit log, coverage summary, and onboarding rejection outside zones.
  - [x] Add admin UI tests for multi-select save and coverage display.

## Dev Notes

### Architecture Guardrails

- Enforce zone restrictions on the backend; UI filtering alone is insufficient.
- Preserve multi-tenancy by `neighborhood_id` in all related queries.
- Admin assignment changes require audit logs.

### Existing Codebase Context

- Field-agent onboarding route exists in admin app at `apps/admin/app/field-agent/onboard/page.tsx`.
- Backend has `field-agent.guard.ts`; subagent exploration noted field-agent module ownership should be verified.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 9.6]
- [Source: _bmad-output/planning-artifacts/architecture.md#Multi-Tenancy]
- [Source: _bmad-output/implementation-artifacts/5-1-field-agent-merchant-onboarding-flow.md]

## Dev Agent Record

### Agent Model Used

GitHub Copilot

### Debug Log References

### Completion Notes List

### File List

- `backend/api/prisma/migrations/20260428000000_add_field_agent_zone_assignments/migration.sql`
- `backend/api/prisma/schema.prisma` — added `FieldAgentNeighborhood` model + relations on `User` and `Neighborhood`
- `packages/shared-types/src/field-agent.types.ts` — added `FieldAgentZoneAssignment`, `NeighborhoodCoverageSummary`, `UpdateFieldAgentZonesRequest/Response`, `FieldAgentProfile`
- `packages/shared-types/src/index.ts` — exported new types
- `backend/api/src/modules/admin-field-agent/admin-field-agent.module.ts`
- `backend/api/src/modules/admin-field-agent/admin-field-agent.controller.ts`
- `backend/api/src/modules/admin-field-agent/admin-field-agent.service.ts`
- `backend/api/src/modules/admin-field-agent/dto/update-zones.dto.ts`
- `backend/api/src/modules/admin-field-agent/__tests__/admin-field-agent.service.spec.ts`
- `backend/api/src/modules/field-agent/field-agent.service.ts` — added zone enforcement (ForbiddenException + ZONE_NOT_ALLOWED)
- `backend/api/src/modules/field-agent/__tests__/field-agent.service.spec.ts` — added Story 9.6 zone tests
- `backend/api/src/app.module.ts` — registered `AdminFieldAgentModule`
- `apps/admin/app/field-agent/zones/page.tsx`
- `apps/admin/app/field-agent/coverage/page.tsx`
