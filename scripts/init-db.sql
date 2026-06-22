-- StoryPilot AI Database Initialization
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Full-text search index for stories (applied after Prisma migration)
-- CREATE INDEX IF NOT EXISTS stories_search_idx ON stories USING gin(to_tsvector('english', title || ' ' || script));
