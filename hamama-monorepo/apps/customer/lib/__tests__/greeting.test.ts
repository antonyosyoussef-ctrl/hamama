/**
 * Greeting helper unit tests — Story 3.3 AC1
 */
import { getTimeAwareGreeting } from '../greeting'

describe('getTimeAwareGreeting', () => {
  const originalDate = global.Date

  afterEach(() => {
    global.Date = originalDate
  })

  function mockHour(hour: number) {
    const MockDate = class extends originalDate {
      constructor() {
        super()
      }
      getHours() {
        return hour
      }
    } as unknown as DateConstructor
    global.Date = MockDate
  }

  // ─── Morning (05:00–11:59) ────────────────────────────────────────────────

  it('returns morning greeting with name at 6am', () => {
    mockHour(6)
    expect(getTimeAwareGreeting('أحمد')).toBe('صباح الخير يا أحمد 🌅')
  })

  it('returns morning greeting without name at 5am', () => {
    mockHour(5)
    expect(getTimeAwareGreeting()).toBe('أهلاً بيك 🌅')
  })

  it('returns morning greeting at 11am', () => {
    mockHour(11)
    expect(getTimeAwareGreeting('يوسف')).toBe('صباح الخير يا يوسف 🌅')
  })

  // ─── Afternoon (12:00–16:59) ──────────────────────────────────────────────

  it('returns afternoon greeting with name at 12pm', () => {
    mockHour(12)
    expect(getTimeAwareGreeting('فاطمة')).toBe('مساء الخير يا فاطمة ☀️')
  })

  it('returns afternoon greeting without name at 3pm', () => {
    mockHour(15)
    expect(getTimeAwareGreeting(null)).toBe('أهلاً بيك ☀️')
  })

  // ─── Evening (17:00–20:59) ────────────────────────────────────────────────

  it('returns evening greeting with name at 7pm', () => {
    mockHour(19)
    expect(getTimeAwareGreeting('مريم')).toBe('مساء النور يا مريم 🌇')
  })

  it('returns evening greeting without name at 5pm', () => {
    mockHour(17)
    expect(getTimeAwareGreeting()).toBe('أهلاً بيك 🌇')
  })

  // ─── Night (21:00–04:59) ──────────────────────────────────────────────────

  it('returns night greeting with name at 11pm', () => {
    mockHour(23)
    expect(getTimeAwareGreeting('علي')).toBe('أهلاً يا علي 🌙')
  })

  it('returns night greeting without name at 2am', () => {
    mockHour(2)
    expect(getTimeAwareGreeting()).toBe('أهلاً بيك 🌙')
  })

  // ─── Edge cases ───────────────────────────────────────────────────────────

  it('returns fallback for empty string name', () => {
    mockHour(10)
    expect(getTimeAwareGreeting('')).toBe('أهلاً بيك 🌅')
  })
})
