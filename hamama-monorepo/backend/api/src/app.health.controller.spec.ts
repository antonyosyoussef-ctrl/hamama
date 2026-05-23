import { Test, type TestingModule } from '@nestjs/testing'
import { AppHealthController } from './app.health.controller'

describe('AppHealthController', () => {
  let controller: AppHealthController

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppHealthController],
    }).compile()

    controller = module.get<AppHealthController>(AppHealthController)
  })

  describe('health()', () => {
    it('returns status ok', () => {
      const result = controller.health()
      expect(result.status).toBe('ok')
    })

    it('returns a valid ISO 8601 timestamp', () => {
      const result = controller.health()
      expect(() => new Date(result.timestamp)).not.toThrow()
      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp)
    })
  })
})
