# Running the national pilot

Use one locally agreed route for the first trial. The website has no default ward. Give residents a real coordinator's private contact before distributing a QR invitation. A named operator, language review and review of the notice are still needed before wider enrolment. Keep files that identify real participants out of GitHub, including issues and pull requests.

## Daily checks

1. Open Safety to review complaints and appeals. For unstaffed wards the project operator checks unresolved cases in the private SQL editor. Keep responses in the case. Pick a backup reviewer for complaints about the usual moderator. Never request identity documents in a post.
2. Check Moderation for flags. Review posting suspensions, staffing and active assignments. Independent verification of ward managers and crews is mandatory for granting the roles. See README for approval. After a handover the owner can use `owob.revoke_manager(member_uuid,ward_id,reason)` in the private SQL editor. Keep at least one verified coordinator for each active trial.
3. Check Services for current schedules, bins and verified facilities. The arrival window is entered by a local coordinator. Bin observations are manual. Record the receiving facility and compare the physical receipt before verification. Investigate repeated pins, returned jobs, missing receipts, gaps in service and double counting. Ratings reflect reports and verified work only.
4. Check Supabase usage, Edge Function errors, storage and cron status. Uploads are capped at 30 MB per file, 10 reservations per account per hour, 100 MB per account and 350 MB total in the uploads ledger. Recovery copies also use storage. Media checks cannot detect all unsafe content. There is no automatic malware scanning or video metadata removal. Review unlinked media privately before any deletion. A failed request can leave an object or reservation.
5. Review [GitHub security](https://github.com/Muhsinekc/one-ward-one-bin/security) and failed Actions runs. Treat code on the same Pages hostname as trusted only after review. Use separate GitHub accounts, two-factor authentication and passkeys. No production credentials belong in CI for this build.

Run these queries only as a trusted project operator. Check dates and totals without copying private records into tickets.

```sql
select area, topic, count(*) pending, min(created) oldest
from owob.cases where response is null group by area, topic;

select jobname, active, schedule from cron.job where jobname like 'owob-%';
select j.jobname, d.status, d.end_time
from cron.job j join cron.job_run_details d on d.jobid=j.jobid
where j.jobname like 'owob-%' order by d.start_time desc limit 12;
select day, pg_column_size(content) bytes from owob.snapshots order by day desc;
select bucket_id, count(*) objects, sum((metadata->>'size')::bigint) bytes
from storage.objects where bucket_id in ('ward-media','ward-recovery') group by bucket_id;
select count(*) unlinked_for_review from owob.uploads u
where u.created < now()-interval '24 hours'
and not exists(select from owob.posts where media=u.path or after_photo=u.path)
and not exists(select from owob.people where avatar=u.path);
```

## Recovery

An in-project job captures application records daily at 19:10 UTC, retaining seven calendar dates. Check the last successful run every day. A checkpoint exceeding 8 MiB will stop the capture. A separate job clears stale vehicle positions every five minutes. New uploads are duplicated to a private bucket in the same project. These copies share its failure domain. Account erasure can remove both copies. Avoid reintroducing erased data from a snapshot.

**Independent export** requires a private operator computer with Node 24, PostgreSQL's psql, a trusted database TLS certificate and an encrypted destination outside any repository. The export includes member data and private cases. Do not use a shared drive or a public runner. Supply PGHOST, PGUSER, PGDATABASE, PGSSLMODE=verify-full, the CA path in PGSSLROOTCERT and a protected PostgreSQL password file for this project. Use a read-only connection for snapshots. Provide OWOB_STORAGE_KEY privately for the same project's server-side storage access. Clear it after use. Never paste secrets into the repository or a support request.

```sh
node scripts/checkpoint.js save "<private-directory>"
node scripts/checkpoint.js verify "<printed-checkpoint-directory>"
```

The tool reads the most recent application snapshot from today or yesterday and downloads linked media from ward-media. It will fail if an attachment has since disappeared. A missing manifest indicates an incomplete run. Checksums detect accidental damage. Protect the manifest with the export. No independent export or schedule is created by installing the site. Set a short documented retention period, process deletion requests and monitor bandwidth.

These checkpoints omit Auth users, passkeys, notification keys, device subscriptions, GPS and audit logs. For disaster recovery also keep a separate, protected database backup following [Supabase guidance](https://supabase.com/docs/guides/platform/backups). A database dump alone omits file bytes. Never use the SQLite restore command on shared records.

For a recovery rehearsal, work in an isolated database, disable outbound delivery and jobs, and verify the archive. Restore the matching schema and identity mapping first. Stage records in temporary tables, reconcile erasures and compare counts, staff roles, posts, weights and associated file checksums. Restore approved files through the storage API. Use separate test identities and run the rollback fixtures under supabase/. Confirm private cases, GPS, media access, passkeys and recovery on test devices. Do not overwrite production from a rehearsal.

## Delivery and incidents

Deploy all migrations in version order, checking applied versions first. Keep project URLs and allowed origins aligned across SQL, Edge Functions and browser configuration. Do not attach a test installation to the production notification endpoint. ward-passkey verifies WebAuthn. ward-media and ward-push verify bearer tokens for member actions. ward-push also serves a public application key and consumes short-lived, single-use delivery tickets. Use gateway JWT verification off only with those internal checks intact. Never log request bodies, tokens, endpoint URLs or full session records.

The site sends generic device alerts only after opt-in, rate limited per recipient and restricted to supported push providers. Test separately on a real Android phone and an installed iPhone web app. In-app Alerts remain available. The offline log keeps drafts on the current browser after sign-out. Reconcile manually and clear each note. It never submits a job without fresh server validation.

For an incident, pause onboarding, contain the affected feature, end affected sessions, revoke compromised roles or keys and preserve minimal evidence privately. Check the scope with the operator and agree how to notify affected members. Use a reviewed fix or revert. Recheck access and recovery before resuming. Keep GitHub private security reporting for software vulnerabilities and Safety for member requests.
