# Hosted project sync (not a migration)

The hosted Supabase project `ydrdrbovovvhigbbxwqt` was deployed on 2026-11-27 from rewritten
migration files (`0001`, `0002_afrolink_core_schema_and_rls`, `0008a`, `0008b`) instead of the
repository's `supabase/migrations/0001..0008`. A schema comparison on 2026-11-28 found that it
matches the repository except for parts of `0008`:

| Area | Hosted | Repository (tested, pgTAP 83/83) |
|---|---|---|
| `delete_user_account_and_anonymize()` | missing | present |
| 11 foreign keys to `profiles` | `NO ACTION` | `ON DELETE SET NULL` |
| `service_requests.requester_id` | `NOT NULL`, `ON DELETE CASCADE` | nullable, `ON DELETE SET NULL` |
| `moderator_id`, `verifier_id`, `uploaded_by` | `NOT NULL` | nullable |
| 4 credit functions (`accept_assignment_and_debit_credits`, `credit_organization_wallet`, `refund_assignment_credits`, `enforce_request_assignment_guardrails`) | older condensed versions | hardened versions (actor re-check on replay, cross-operation idempotency-key rejection) |

Access policies, indexes, triggers, RLS flags and table columns otherwise match. Migration `0009`
was applied to the hosted project on 2026-11-28.

`0008c_sync_with_repo_0008.sql` copies those sections verbatim from
`supabase/migrations/0008_phase2_security_search_and_rpcs.sql`. It is idempotent: applied to a
database built from the repository migrations it changes nothing (verified by schema snapshot).

**Not applied yet.** It changes production functions and constraints, so apply it only after review:
take a backup, run it in the SQL editor or with `apply_migration` named `0008c_sync_with_repo_0008`,
then re-run the schema comparison.

## Other hosted fixes (found 2026-11-28)

| Item | Problem | Status |
|---|---|---|
| Migration `0010_public_sponsored_placements.sql` | Visitors never saw the "Sponsorisé" label (0 placements visible to `anon`) | **Applied 2026-11-28**: `anon` now sees the active placement; campaigns stay private |
| Guide bodies contained a literal `\n` | Guides rendered as one broken line | **Applied 2026-11-28** with `2026-11-28_guide_body_newlines.sql`: 4 rows fixed |
