/**
 * Mock for @vonage/server-sdk — prevents ESM import issues in Jest E2E tests.
 */
export class Vonage {
  sms = {
    send: jest.fn().mockResolvedValue({ messageUuid: 'mock-vonage-uuid' }),
  }

  constructor() {}
}
