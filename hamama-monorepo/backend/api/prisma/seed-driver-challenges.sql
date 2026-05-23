-- Story 14-2: Seed driver challenge definitions
-- Run: pnpm --filter @hamama/api prisma db execute --file ./prisma/seed-driver-challenges.sql
-- (Execute manually or via CI seed step)

INSERT INTO driver_challenge_definitions
  (id, title_ar, description_ar, period, type, target_value, bonus_egp, city_id, is_active, created_at)
VALUES
  (
    gen_random_uuid(),
    'بطل اليوم',
    'وصّل 5 طلبات في يوم واحد واكسب مكافأة',
    'daily',
    'delivery_count',
    5,
    10.00,
    NULL,
    TRUE,
    NOW()
  ),
  (
    gen_random_uuid(),
    'النجم المتألق',
    'حافظ على تقييم 5 نجوم في 3 طلبات متتالية',
    'daily',
    'rating_streak',
    3,
    8.00,
    NULL,
    TRUE,
    NOW()
  ),
  (
    gen_random_uuid(),
    'أسرع سعيد',
    'وصّل 20 طلب في أسبوع وحصّل المكافأة الكبيرة',
    'weekly',
    'delivery_count',
    20,
    50.00,
    NULL,
    TRUE,
    NOW()
  ),
  (
    gen_random_uuid(),
    'الوقت من ذهب',
    'وصّل 5 طلبات في الوقت المحدد خلال الأسبوع',
    'weekly',
    'on_time_streak',
    5,
    30.00,
    NULL,
    TRUE,
    NOW()
  )
ON CONFLICT DO NOTHING;
