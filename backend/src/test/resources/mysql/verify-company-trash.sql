SELECT COUNT(*) AS trash_columns
FROM information_schema.columns
WHERE table_schema = 'applylog_migration_test'
  AND table_name IN ('companies', 'job_postings', 'applications', 'recruitment_stages',
                     'cover_letter_questions', 'cover_letter_answers', 'submission_files',
                     'job_posting_attachments')
  AND column_name IN ('deleted_at', 'deletion_group_id', 'purge_at');

SELECT COUNT(*) AS trash_group_tables
FROM information_schema.tables
WHERE table_schema = 'applylog_migration_test'
  AND table_name = 'trash_deletion_groups';
