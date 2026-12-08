-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";   -- For full-text search
CREATE EXTENSION IF NOT EXISTS "btree_gist"; -- For exclusion constraints

-- Create application roles
CREATE ROLE nexora_migrate NOINHERIT LOGIN PASSWORD 'nexora_migrate_password' BYPASSRLS;
CREATE ROLE nexora_readonly NOINHERIT LOGIN PASSWORD 'nexora_readonly_password';

-- Grant connect to app user
GRANT CONNECT ON DATABASE nexora_dev TO nexora_migrate;
GRANT CONNECT ON DATABASE nexora_dev TO nexora_readonly;

-- App user privileges (set up after Prisma creates tables)
-- These are granted via Prisma migrations

\echo 'Database initialization complete'
