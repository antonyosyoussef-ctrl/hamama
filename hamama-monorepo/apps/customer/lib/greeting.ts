/**
 * getTimeAwareGreeting — Story 3.3 AC1
 *
 * Returns a time-appropriate Arabic greeting with the customer's first name.
 * Falls back to "أهلاً بيك" when name is unavailable.
 *
 * Time brackets:
 *   05:00–11:59 → "صباح الخير يا [name]" 🌅
 *   12:00–16:59 → "مساء الخير يا [name]" ☀️
 *   17:00–20:59 → "مساء النور يا [name]" 🌇
 *   21:00–04:59 → "أهلاً يا [name]" 🌙
 */
export function getTimeAwareGreeting(firstName?: string | null): string {
  const hour = new Date().getHours()

  let greeting: string
  let emoji: string

  if (hour >= 5 && hour < 12) {
    greeting = 'صباح الخير'
    emoji = '🌅'
  } else if (hour >= 12 && hour < 17) {
    greeting = 'مساء الخير'
    emoji = '☀️'
  } else if (hour >= 17 && hour < 21) {
    greeting = 'مساء النور'
    emoji = '🌇'
  } else {
    greeting = 'أهلاً'
    emoji = '🌙'
  }

  if (firstName) {
    return `${greeting} يا ${firstName} ${emoji}`
  }

  return `أهلاً بيك ${emoji}`
}
