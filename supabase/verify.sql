-- Career Match AI - Schema Verification Query
-- Run this in your Supabase SQL Editor to check existing tables, columns, and policies.

-- 1. Check all application tables in the public schema
SELECT 
    t.table_name,
    COUNT(c.column_name) AS column_count
FROM information_schema.tables t
JOIN information_schema.columns c 
    ON t.table_schema = c.table_schema AND t.table_name = c.table_name
WHERE t.table_schema = 'public' 
  AND t.table_type = 'BASE TABLE'
  AND t.table_name IN ('users', 'resumes', 'jobs', 'matches', 'applications', 'interviews', 'activities')
GROUP BY t.table_name
ORDER BY t.table_name;

-- 2. Check table details & columns
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('users', 'resumes', 'jobs', 'matches', 'applications', 'interviews', 'activities')
ORDER BY table_name, ordinal_position;
