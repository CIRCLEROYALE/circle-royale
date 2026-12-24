# Admin HQ fix — Version 1.0
Frontend: cancel-ban no longer bans; appeal decide buttons pending-only + confirm;
empty notes blocked; sign-out clears PIN/key/code + server logout kills token;
stuck-session returns to sign-in; refresh overlap guard; adminLocked warning;
login validation/double-submit/Enter key; backup buttons permission-gated;
import validates backup kind; dated export filename; staff code copy button;
onclick id escaping (qn); mobile: table scroll wrappers, 44px targets,
16px inputs (no iOS zoom), sticky tabs, small-screen padding.
Server: POST /api/admin/logout; admin login brute-force brake (10 fails/10min
per IP+identity -> 429); timing-safe PIN/key/staff-code compare; Employee
overview redaction (audit/friends/history); staff disable requires boolean;
empty report/appeal notes 400; ban/warn reasons capped; appeal approve with
missing account 409 (restore first); backup import validates staff records
and numeric account fields.
Tests: test-hq-fix.js 21 checks; full npm test 348 passed.
Honest limits: HQ must be opened regularly in same browser for autosave;
live Render stays old build until zip contents (except data) pushed to GitHub
and Render Live; real-device HQ look unproven until Marke screenshot.
Pass 2 (audit handoffs): qn & escaping; server URL pinned at login (token never
sent to retyped URL); sign-out clears dashboard DOM; autosave restore unions
both slots; hqReady rechecked; api timeout/status; appeal requires account PIN
(game prompts for it); Owner ban/warn protection case-insensitive; strict
report status/action + banned boolean; direct ban increments bans; staff reset
keeps disabled; import sanitizes staff/moderation (role whitelist blocks Admin
Owner-injection); read routes require view permission.
Tests: test-hq-fix.js 24 checks; full npm test 351 passed.
