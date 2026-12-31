# One Ward One Bin

A community platform for residents across India to document waste issues, organise cleanups and discuss solutions.

[Open the public website](https://muhsinekc.github.io/one-ward-one-bin/) · [Field guide](https://muhsinekc.github.io/one-ward-one-bin/trial.html) · [Working together](CONTRIBUTING.md) · [Operator and recovery guide](OPERATIONS.md)

## Public waste map

[Explore India](https://muhsinekc.github.io/one-ward-one-bin/) or [try the separate sample map](https://muhsinekc.github.io/one-ward-one-bin/?sample=map). Choose a state, district, panchayat or urban body, then a ward. Each selection recalculates both totals. Use **Area breakdown** to compare smaller areas. A local body's list shows which wards have no registered bin. This is a prompt for field verification. A zero count means no matching records have been shared here.

* **Waste piles** opens first. After signing in, use **Report waste** to describe a public site, pin it and opt in. Issue reports in Reported or Assigned at the same rounded coordinates in the same ward count as one hotspot. Distinct locations are ranked by open reports, then latest report time. Nearby pins may also cluster visually when zoomed out. Collected, hidden and deleted reports leave the public view. A reopened report can return. Authors can withdraw a pin without interrupting a pickup.
* **Bins** shows the inventory maintained by verified ward administrators in Services. Unpinned bins count toward inventory. The map shows only pinned bins, with amber markers for full or overflowing bins. The last recorded capacity may be outdated. This is a registry, not a sensor or installation service.
* **Both** combines map layers. The list prioritises piles. Select a row or marker to focus a location. Use the refresh button for new records. When live data is unavailable the map shows dashes.

The public `waste_overview()` RPC returns ward labels, public bin locations and levels, approximate pile cells, counts and timestamps. It omits profiles, worker positions, report text and uploads. Pins are optional for ordinary ward posts and sharing is off by default. Coordinates in the public pile projection are rounded to three decimals. The exact submitted pin stays in the ward post. Only pin public places. The map groups records by declared administrative names and does not certify that points lie within ward boundaries. The current release fetches the public projection in one request. Move aggregation to paginated server-side area queries as participation grows.

### Interactive exploration

Tap a state or district outline to zoom in. In areas with local geography, blue dots and labels open the corresponding local body or ward. The search inside the map is local to the next level. It accepts a partial name or number. Arrow keys and Enter work in search. Use the back arrow or the area trail to broaden the selection. Drag the map, pinch or use the zoom controls. Click the map to enable scroll-wheel zoom. Map movement does not change the selected totals.

Choose **Drop pin**, zoom to a public landmark, tap to place and drag to correct. A public report still requires sign-in, the matching posting ward, a description, explicit consent and pressing Publish. A pending draft point can carry through sign-in within the same page for up to ten minutes. It is never written to browser storage or the URL. Verified administrators in their selected ward can use the same picker to register a bin. The sample map supports pin practice without submission.

In **Ward trial**, the Ward setup section reads the current admin status, mapped inventory and upcoming collection windows. A ward admin can also check crew staffing and unresolved cases. This is separate from the browser-only preparation checklist and does not certify service readiness.

### Directory and coverage

The public build includes a compact administrative directory derived from [LGD](https://lgdirectory.gov.in/) via the [LGD archive](https://ramseraph.github.io/opendata/lgd/). The initial snapshot has 36 states and UTs, 790 district entries, 260,071 local bodies and 2,846,292 ward entries. The directory supplies choices, never waste observations. Approximate map centres for matched Kerala areas come from the [Kerala ward map](https://github.com/madpk/kerala-ward-map) based on [K-SMART](https://wardmap.ksmart.live/). These are viewport centres, not boundaries. Maps use [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). A manual place lookup sends the selected area name to Nominatim. Device location is optional and does not change the selected totals.

The browser loads `docs/places/index.json` and then one district file on selection. The directory includes mapped village-level panchayats and urban bodies with ward numbers. For multi-district bodies the generator uses the most frequent district in the coverage data. Missing records, duplicate names, changes to wards and spelling differences can affect matches. Verified inventories and publicly shared reports can also supply area choices outside the snapshot. Administrative codes disambiguate duplicate names in a district. Membership and admin verification remain separate.

To refresh the optional directory, install DuckDB for Python and prepare a private input folder outside the repository. Download `states`, `districts`, `pri_local_body_wards`, `urban_local_body_wards`, `gp_mapping`, `statewise_ulbs_coverage` and `urban_local_bodies` as named Parquet files from the [catalogue](https://ramseraph.github.io/opendata/lgd/data/metadata.json). Check the published SHA-256 values. Provide the Kerala ward boundary archive as `kerala-dir.zip`. From the repository root run `python scripts/directory.py INPUT_FOLDER`, then `node build-pages.js` and `npm test`. Commit the compact files only. The normal Pages build preserves the snapshot and requires no Python. Do not publish raw boundary files or contact lists.

The navigation layer uses the [LGD/Bharatmaps states](https://github.com/ramSeraph/indian_admin_boundaries/releases/tag/states) and [districts](https://github.com/ramSeraph/indian_admin_boundaries/releases/tag/districts) published by ramSeraph under CC0, with thanks to DataMeet and the government data providers. Run `python scripts/areas.py INPUT_FOLDER` with DuckDB, Shapely 2, the matching directory input `states.parquet` and the two release assets `LGD_States.parquet` and `LGD_Districts.parquet`. The script simplifies shapes, rounds coordinates and joins district codes only within the same state. This version covers all 36 states and UTs and matches 770 of 790 district entries. The directory and manual controls still work for unmatched places. Approximate centres and boundaries are for navigation only. Ward polygons are not included.

Apply the waste atlas and pin withdrawal migrations before serving the map. `supabase/atlas-test.sql` exercises anonymous access restrictions, opt-in, duplicate grouping, bin inventory, withdrawal and visibility transitions with rolled-back fixtures.

## Community and sorting

A guest can open the example feed and try a like, save or sample reply without posting. These examples are fictional and reset on reload. After sign-in, the feed shows records for the selected ward. Choose a composer shortcut, filter photos and videos or follow a neighbour. Photos loads visible images on demand as you scroll. Videos require an explicit tap.

Use **I saw this too** to corroborate another member's open issue. Each account contributes at most once per report. Editing or reopening a report resets the observation count. These observations do not verify work. **My tracker** shows the latest recorded state of your own, saved or assigned reports and upcoming coordinator-entered slots. The moving truck explains a sample process independent of the tracker.

Try **Which bin?** and search for an item, then choose a suggestion to see its route. The guide covers a short list of example items. Check with the local collector for unknown or mixed items. The practice game remains available under Play.

## Public pilot

- The home page includes the truck, sorting journey, India map, field guide and a practice game. The dashboard preview uses sample data. Sign in with a passkey for the shared ward.
- **Safety** includes private cases, appeals, muted and blocked members, session management, optional device alerts, recovery codes and confirmed self-service deletion. Verified administrators have a review queue. The operator must check unstaffed wards.
- **Services** lists coordinator-entered collection windows, routes, vehicles, organisations and recycling facilities. Bins have QR labels and reported levels. Service pins are optional. The map lets you toggle layers. Workers can record their shift and open the offline pickup log on a personal device.
- **Impact** summarises reported activity and verified work in the recent feed. Reporters can edit eligible posts and comments, reply, attach comparison photos, join cleanups and search tags. Duplicate hints check visible open issues with matching text or pins. WhatsApp sharing opens a user-controlled handoff.
- No official affiliation, live national fleet or automated forecasts are implied. Run a supervised trial before relying on the results.

![Community preview](preview.png)

## Open and edit from a phone

[Create a private development workspace in GitHub Codespaces](https://codespaces.new/Muhsinekc/one-ward-one-bin)

1. Sign in with your own GitHub account. Choose the smallest machine available and create the codespace. On a phone, use the browser’s desktop site mode and landscape orientation.
2. Wait for setup. Open **Ports** in the bottom panel, keep **4317** private and open its forwarded link in a new browser tab. If startup fails, run **npm start** in the terminal. Use test data only.
3. Switch back to the editor. Edit **public/style.css** or **public/index.html**, save, then refresh the preview. Each workspace has its own database and uploads.
4. In **Source Control**, review your changes, commit and sync. If you lack write access, accept GitHub’s fork prompt or fork the project first. Open a pull request back to the original repository for review. Never commit private media or secrets.
5. Stop the codespace at https://github.com/codespaces when finished. Free usage has limits. Storage continues while a stopped workspace exists. After pushing your code, delete unused workspaces only if you no longer need their local data.

## Try it locally

Install Node.js 24 with npm. From this directory run

```sh
npm ci
npm start
```

Visit http://127.0.0.1:4317 and choose **Join community**. Use a test email and a unique password. Run `npm test` for isolated service checks.

- Browse sample posts or search by author, place and message.
- Share text, JPG, PNG, MP4 or WebM content up to 30 MB per file. Playback depends on the browser codec.
- Use the same locality spelling on two accounts to try the ward feed. Like, save, comment or hide posts.
- Choose **Report an issue**. Only the author can mark it in progress, resolved or reported again. These updates are self-reported. No reports are forwarded to government services.
- Sample names, activity and counts are fictional. The sample cleanup photograph was generated with AI.

## Shared ward network

Open [the sample dashboard](http://127.0.0.1:4317/network.html?preview=1) after starting the app. It uses illustrative records. No pilot ward is selected. In the shared workspace, sign in separately and choose a ward to participate. Use consistent spellings across households. Locations are self-reported. The feed loads up to 500 recent posts for your selected ward.

Shared sign-in, profiles, reports, comments and attachments use the dedicated Supabase project. No local records transfer automatically. Local backups do not cover cloud data. Use only non-sensitive media. Signed media links expire after ten minutes. Source clones point to the same shared service unless reconfigured in board.js, server.js and public/network.js.

For the separate email workflow, before a wider trial configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) and allow the actual network.html and network.html?recover=1 redirect URLs in Supabase Auth for each trusted origin. Open verification and recovery links in the initiating browser. Keep email confirmation enabled.

### Verification and safety

A resident can request verification from an unmanaged home ward. This grants no privileges. The project owner must check the member ID, ward details and authority independently with the local body. Do not collect identity documents in posts. Review pending requests in the project SQL editor and run the second statement only after replacing its placeholders. Never grant the role solely on the basis of a display name.

    select r.person, p.name, w.*, r.created
    from owob.requests r join owob.people p on p.id=r.person
    join owob.wards w on w.id=r.area where p.home=r.area;

    select owob.approve_ward('<member UUID>'::uuid, <ward ID>, '<verification method and date>');

The badge indicates a project owner approved an admin. It does not imply government endorsement. Administrators must check crew identity and ward assignment before granting access. Reassign active pickups before removing crew. Record verification without any private document numbers.

Residents can report a post or its comments. Administrators can read reasons in Moderation, hide a whole thread, dismiss reports or restore it with a reason. Refresh the feed to see changes. Reporters are not named in this queue. Hidden items remain available to the administrator. Previously signed media links may work for ten minutes. This queue covers the most recent 500 posts. Owners should also check older and unstaffed reports directly.

    select p.area, f.post, f.reason, f.created
    from owob.flags f join owob.posts p on p.id=f.post
    where not f.closed order by f.created;

Actions are logged in owob.audit. Posting, commenting and flagging share a per-account throttle. Review abuse, storage and audit growth during the pilot. Permanent deletion removes associated reports. Do not use this service for urgent risks.

Use Team to assign crew. Test reporting, assignment, collection and verification with separate accounts before onboarding residents. Ward membership alone grants no staff rights.

## Follow the truck

Select **Sort waste** to explore four streams, then **Follow the truck** for a step-by-step illustrated example. The route, timing, bin colours and destination are explanatory. They do not represent a vehicle location, actual service schedule or mandated bin colours. Follow your local body's instructions. The stream categories follow the [Environment Ministry overview of the Solid Waste Management Rules 2026](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2219676&lang=1&reg=6).

## Pickup board

Choose a state or union territory, district, local body and ward name or number. Use identical spelling across installations. Each signed-in resident can submit one current observation per ward, replace it or withdraw it. The board counts the last 24 hours and hides older reports. All observations are unverified. Never enter personal addresses.

The default is SQLite. With a registered 64-character random hexadecimal credential in DATA_DIR/board.token, the server uses the dedicated Supabase project for pickup observations. Checking a ward sends its location fields and, if signed in, a ward-specific pseudonymous identifier. Submitting also sends the selected status. The server uses a publishable project identifier and a separate private credential. Never paste that credential into an issue or commit it. The Supabase migration is included for reference. Private installation registration is separate. A fresh clone or Codespace is local until enrolled. A shared server that loses network access displays an error instead of silently creating local reports. Data over seven days old is cleared during subsequent shared submissions.

Local community accounts, media and posts stay on that server. Shared network accounts are independent. Snapshots do not contain shared board data or installation credentials.

## Local controls and recovery

Open **Preferences** in the navigation to hide sample posts or turn off automatic video playback for this browser. Use **My profile** to change your password or sign out other sessions. A password change requires the old password and signs out other sessions. Choose **Edit post** from your own post's menu to correct its message. Editing a report clears existing confirmations. Conflicting edits are rejected.

Run `npm run backup` from the project directory. It creates a new timestamped folder under `backups/` with a consistent local SQLite snapshot, referenced media and checksums. Active sessions are excluded. The database still contains private information. Keep backups private and outside the public folder. A backup can temporarily delay writes.

To restore into a **new** directory on Windows, replace TIMESTAMP with the snapshot folder name. Stop the original server before switching databases.

```powershell
npm run restore -- "backups/TIMESTAMP" "restored-data"
$env:DATA_DIR = (Resolve-Path "restored-data").Path
npm start
```

Only use a restore that finished successfully. To switch back, stop the server and reopen the original launcher from a fresh terminal. This process does not overwrite the original data.

## Pilot boundaries

The Node server binds to loopback only. Links work on the same local server. The SQLite database, sessions and original uploads live in the ignored `data/` directory. Set `DATA_DIR` to choose another directory and `PORT` to change the listening port. Source publication does not publish local accounts or media.

Do not expose this development server to the internet. Files receive basic signature checks only and may contain location metadata. Use non-sensitive test material. A public launch needs moderation, abuse prevention, metadata removal, transcoding, authenticated account recovery, secure hosting, storage limits and an agreed local response process.

## Stack

Node.js, built-in SQLite, Express, Multer, Manrope and Lucide. Local mode runs offline after installation. Shared mode connects to Supabase.

## Windows launcher

With Node.js 24 installed, open **Start-One-Ward.cmd**. On first use it runs npm ci if the dependencies are missing. Leave the terminal open during use. Ctrl+C stops the local server.

## Local review queue

Use the post options menu to flag a post or a comment. Only a configured moderator can read the flag descriptions, dismiss them or remove another account's content. By default no moderator is assigned. To designate an account you control, check its ID in **My profile**, stop the server, then start it in PowerShell with the correct numeric ID in place of 42.

```powershell
$env:MODERATOR_ID = '42'
npm start
```

Only set this after verifying the account in the current database. The queue is local. It sends no emails or external notifications. On a phone, find it under **Menu**.

## Community tools

- **Videos** opens a scrolling player for uploaded MP4 and WebM clips. Playback starts muted unless reduced motion is enabled. Browser codec support varies.
- **India explorer** filters resident reports by state or union territory and status. Unspecified includes historic posts with no district. Counts do not represent verified waste volumes.
- **Before & after** shows paired pictures. An issue author can add or remove an after photo on a report with a JPG or PNG. Drag the divider to compare. Only publish non-sensitive, permissioned photos.
- Select a resident's name to view their posts and follow or unfollow them. Sample accounts cannot be followed.
- **Notifications** shows the latest 50 events for your account. New followers, their posts when you follow them, comments on your posts and changes to issues you saved or confirmed appear here. Open or refresh the inbox to update. These are in-app notices only.
- On a phone, open **Menu** for additional sections. Each server has its own community.

## Working with reports

Open **Issue tracker** to filter by status, locality and category. Select **Hide samples** to see resident posts only. Sort by age or independent confirmations. Confirmation counts reflect user reports and do not measure urgency or establish official verification.

Sign in with another test account and choose **I saw this too** on an open resident report. One account can confirm once and withdraw its confirmation. Resolving a report resets the count so a reopened issue starts fresh. The latest note appears on the post and earlier notes remain in its history.

## Languages and status updates

The header language switch translates the main navigation and selected controls between English and Malayalam. Some guidance, errors and status text remain in English. Posts and comments remain in their original language.

Residents can change their display name and default ward. A report keeps its original location. Updates to issue status can include a short note in the visible issue history.

## Free public site

[Open One Ward One Bin](https://muhsinekc.github.io/one-ward-one-bin/) or [share a meeting pin](https://muhsinekc.github.io/one-ward-one-bin/map.html). GitHub Pages publishes only docs/ from main. Run `npm ci` and `node build-pages.js` after editing the public sources and commit the generated docs alongside the changes. Never copy local data into docs.

The public site uses discoverable passkeys. Choose Create account once, save the passkey in a synced password manager or on a security key, then use Sign in with passkey. Each registration creates a separate account. A second device needs access to the same passkey. After setting up your ward, open Account recovery, confirm the same passkey and store the one-time code privately. Only its digest is stored. A new code replaces the old one. Use Recover account on the login page to replace a lost passkey, then create a fresh recovery code. The shared ward RPC also checks for an active session. Previously issued access tokens and signed media links may last until expiry on other services. Without a code or synced passkey, access cannot be restored. There is no email reset for these accounts. The local email workflow is separate. The public map and demo require no account.

The ward-passkey Edge Function verifies WebAuthn on the server via SimpleWebAuthn. It accepts unauthenticated challenges and requires user verification before issuing any session. See OPERATIONS.md for the individual Edge Function authorization checks. Apply the passkey migration first. Supabase provides server-only database and Auth credentials to the function. Never put them in docs. Random .invalid addresses are internal identifiers and cannot receive mail. No email is sent. The private tables hold public keys and short-lived single-use challenges.

The site origin is https://muhsinekc.github.io. All projects under this origin share browser storage. Publish only trusted code on this hostname. Moving to a different hostname requires an account migration plan. The pilot caps challenge requests across the whole site at 40 registrations and 200 sign-ins per five minutes. Review rate limits, abuse protection and recovery before expansion.

To test, register a disposable passkey in an isolated browser profile, confirm the ward form loads, sign out, then sign in using the same passkey. Confirm the user ID stays the same. Never log tokens. Run npm test and rebuild docs before pushing.

Search and tiles use OpenStreetMap community services for light interactive use. Search only on explicit submission. Follow the [tile policy](https://operations.osmfoundation.org/policies/tiles/) and [search policy](https://operations.osmfoundation.org/policies/nominatim/). Switch providers before expanding traffic. Pins are URL fragments, independent of report records.

## Resident reporting

Choose New post and optionally select a public landmark on the map. Press Use this pin in post to attach it. Coordinates are part of the message and visible to anyone who selects the ward. Never attach a private address. Review your attachment before posting. Photos are re-encoded and videos may retain metadata. My posts filters the latest 500 posts in the current ward. Media loads on demand to conserve bandwidth.

Before a wider rollout, recruit verified local administrators and collection crews, define moderation response times and an escalation contact, and test uploads on physical Android and iOS devices. Map pins are resident-selected locations, not vehicle tracking.

## Truck homepage and ward pulse

The public homepage always shows the sorting guide and an illustrated truck journey above the signed-in workspace. Follow the truck runs an example. My ward jumps to the account. The language selector changes the journey and primary navigation between English, Hindi, Malayalam and Tamil. Other forms and member content retain their original language.

- Live map groups pinned, unresolved visible issues in the latest 500 ward posts into 0.005 degree cells. Colours indicate report counts, not measured pollution. Preview hotspots and scores are fictional.
- Rankings use verified resolutions divided by all visible issues created in the past 30 days. Only managed wards with at least five reports qualify. The highest 20 scores appear. Scores reflect reported work and should not be interpreted as independent cleanliness audits.
- Supabase Realtime sends an account-specific change signal while the site is open. Alerts refresh on opening. Device alerts are optional under Safety. Browser support varies.
- On duty, assigned crew can select a pickup and start GPS sharing with browser permission. Only share while in the collection vehicle. The position comes from the crew device and is rounded to three decimal places. Only the assigned worker and ward administrators can see the approximate position. Updates run every 20 seconds with the map visible. Stop before leaving the vehicle. The last point stops displaying after two minutes without updates. Explicit stop or assignment changes delete it. A stale database row left after a disconnect is purged by a scheduled job every five minutes. No route history is stored.
- Install app uses the browser install prompt when available and provides manual instructions otherwise. The service worker caches only the public application shell for offline sorting and a device-only pickup log. Live data, sign-in and map tiles require connectivity.
- Build with node build-pages.js and run npm test. Apply Supabase migrations in order. Realtime requires the ward_signal table in the supabase_realtime publication. Check deployment and account isolation before expanding participation.

## First ward trial

Open [the printable field guide](https://muhsinekc.github.io/one-ward-one-bin/trial.html). Start on one route and agree the actual collection window with the local team. No ward or coordinator is selected by default.

1. Check the official spelling and number. Complete verification as described above. Run the readiness checklist under Ward trial. It stays on this browser for this account and ward.
2. Print the QR invitation or copy the ward link. The link contains only the four public location fields. It is editable and does not grant access to staff tools. Check it on a second phone before distribution. Existing users must explicitly review and save any change.
3. After crew approval, refresh and use My pickups. Unable to collect returns a job to Reported, clears its assignment and GPS point, logs a reason and alerts the administrator, reporter and subscribers. Reassignment requires a fresh version.
4. Review the handover totals and Operations CSV. Returned jobs are a subset of unassigned reports. The handover covers recent visible issues, not a shift-specific ledger. Do not enter duplicate weights for one truck load.
5. Debrief on missed stops, device access, connectivity and privacy before inviting another group. Never use real household details in rehearsals.

The invitation QR is generated locally with qrcode-generator. The field guide is included in the offline application shell. Live actions require connectivity. Apply the trial blocker migration before deploying the updated web client. The database rehearsal is in supabase/trial-test.sql.
