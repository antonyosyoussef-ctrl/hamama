-- Migration: 20260428200000_remove_uuid_ossp_extension
-- Deferred cleanup from Story 1.2 code review (2026-04-03):
-- uuid-ossp was installed in the init migration but is unused.
-- PostgreSQL 13+ has gen_random_uuid() built-in; uuid-ossp is not needed.

DROP EXTENSION IF EXISTS "uuid-ossp";
