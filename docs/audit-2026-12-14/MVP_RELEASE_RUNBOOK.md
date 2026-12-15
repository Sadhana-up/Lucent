# MVP Release Runbook

**Date:** 2026-12-14
**Use with:** `MVP_REMEDIATION_CHECKLIST.md` (what to fix) and `TESTING_STRATEGY.md` (what to prove).
**Assumption:** web + API deploy to the existing Docker host behind nginx; mobile ships to Google Play and the App Store.

---

## Phase 0 — Preconditions

- [ ] All P0/P1 checklist tasks closed.
- [ ] `docs/audit-2026-12-14/MVP_REMEDIATION_CHECKLIST.md` updated with evidence per task.
- [ ] A staging environment with a seeded, non-production database.
- [ ] Developer accounts: Google Play (personal or organization confirmed), Apple Developer Program (paid).
- [ ] Domain and TLS: `lucentnepal.com`, `www`, valid Let's Encrypt certificate with renewal verified.

---

## Phase 1 — Finish implementation and merge

1. Implement one batch at a time from the checklist.
2. After each batch:
   ```bash
   npx tsc --noEmit
   cd mobile && npx tsc --noEmit && cd ..
   npm test
   npm run build
   ```
3. For backend changes, also:
   ```bash
   TEST_DATABASE_URL=postgresql://... npm run test:integration
   ```
4. Commit per batch; do not mix an unrelated refactor into a fix.

---

## Phase 2 — Verify production configuration

Create the production `.env` from `.env.example` (never commit it). Confirm:

```
DATABASE_URL=postgresql://<user>:<strong-password>@db:5432/<db>
BETTER_AUTH_SECRET=<openssl rand -base64 32>
BETTER_AUTH_URL=https://lucentnepal.com
NEXT_PUBLIC_APP_URL=https://lucentnepal.com
GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET           (only if Google login ships)
RESEND_API_KEY / EMAIL_FROM                        (verified sending domain)
CHAT_BACKEND_URL=http://fastapi:8000
INTERNAL_API_KEY=<openssl rand -base64 32>
CRON_SECRET=<openssl rand -base64 32>
POSTGRES_PASSWORD=<strong, not the compose default>
UPLOAD_DIR=/app/uploads
TRUSTED_ORIGINS=https://lucentnepal.com
```

Checks:
```bash
docker compose config           # resolves env; confirm no dev defaults leak
docker compose up -d --build
docker compose ps               # db healthy, services up
docker compose logs -f nextjs   # entrypoint runs migrations then starts
curl -fsS https://lucentnepal.com/            # 200
curl -fsS https://lucentnepal.com/api/products # 200 JSON
```
- [ ] Rotate any secret ever passed as a Docker build arg.
- [ ] Confirm `usesCleartextTraffic` is off for mobile and `EXPO_PUBLIC_API_URL` is the HTTPS domain.
- [ ] Schedule maintenance every minute:
  ```bash
  curl -fsS -X POST https://lucentnepal.com/api/cron/maintenance \
    -H "X-Cron-Secret: $CRON_SECRET"
  ```
- [ ] Schedule `./scripts/backup.sh` and copy backups off-host.
- [ ] Verify a certificate renewal (`certbot renew --dry-run` on the host).

---

## Phase 3 — Privacy and legal pages

- [ ] `/privacy`, `/terms`, `/account-deletion` deployed and reachable without login.
- [ ] Linked from the web footer and inside the mobile app.
- [ ] Policy content matches the actual data inventory (location, photos, chat, skin profile, orders, third parties Google/Resend/Nominatim).
- [ ] Deletion page explains what is deleted vs retained and how to request it.
- [ ] Medical/AI disclaimer visible in the advisor.

---

## Phase 4 — Developer accounts and store setup

**Google Play**
- [ ] Account verified; organization-vs-personal question resolved (health-app rule).
- [ ] App created with package `com.lucentnepal.app`; app signing configured.
- [ ] Store listing (icon 512, feature graphic, screenshots, description).
- [ ] Privacy policy URL, Data safety form, content rating, target audience, ads declaration, permissions declarations, account-deletion URL, app-access instructions.
- [ ] `targetSdkVersion 36` confirmed (`mobile/android/app/build.gradle` after prebuild).

**Apple**
- [ ] Bundle ID `com.lucentnepal.app` registered; app record created.
- [ ] Privacy policy URL + in-app link; App Privacy answers completed.
- [ ] Privacy manifest present; third-party SDK manifests from pods.
- [ ] Age rating, screenshots, description, keywords, support URL.
- [ ] Reviewer demo account noted in App Review Information.
- [ ] Sign in with Apple implemented if Google login ships on iOS.

---

## Phase 5 — Generate production builds

```bash
cd mobile
npx expo-doctor
npx expo prebuild --clean
eas build --profile production --platform android
eas build --profile production --platform ios
```

- [ ] `eas.json` production `env` contains `EXPO_PUBLIC_API_URL=https://lucentnepal.com`.
- [ ] `expo-dev-client` is not in the production build.
- [ ] Version/build numbers are incremented.
- [ ] Keep the build IDs/artifacts for rollback.

---

## Phase 6 — Test the production builds

Follow `TESTING_STRATEGY.md` §6 on real devices:
- [ ] Sign up/in/out on Android and iOS.
- [ ] Browse → cart → COD checkout → order appears.
- [ ] Cancel/return flows.
- [ ] AI chat text + image.
- [ ] Notifications, wishlist, routine.
- [ ] Permission denial, airplane mode, background/foreground, Android back.
- [ ] No dev menu; traffic is HTTPS only.
- [ ] Account deletion from the app.

---

## Phase 7 — Android closed testing

```bash
eas submit --profile production --platform android --track internal
# or upload the AAB manually to a closed track
```
- [ ] 12 testers opted in continuously for 14 days.
- [ ] Address tester feedback and crash reports.
- [ ] Apply for production access in Play Console.

---

## Phase 8 — Apple TestFlight

```bash
eas submit --profile production --platform ios
```
- [ ] Internal testers install and run the smoke suite.
- [ ] External TestFlight review (if used) passes.
- [ ] Fix all crashes before submission.

---

## Phase 9 — Submit for review

**Play:** promote the tested AAB to production after access is granted; choose a staged rollout (e.g. 10%).
**Apple:** attach the build, complete all metadata, submit with review notes and demo credentials.

Common rejection checklist:
- [ ] Privacy policy in metadata and in app.
- [ ] Account deletion available.
- [ ] Reviewer can log in.
- [ ] No dev-only UI, no placeholder screens, no crashes.
- [ ] Permission strings explain real use.
- [ ] Guideline 4.8 login parity on iOS.
- [ ] AI/UGC reporting paths where applicable.
- [ ] Screenshots reflect the build.

---

## Phase 10 — Monitor the initial release

- [ ] Watch container health/restarts and nginx 5xx:
  ```bash
  docker compose ps
  docker compose logs --since 30m nextjs fastapi
  ```
- [ ] Watch Play vitals / App Store crash reports and reviews.
- [ ] Watch outbox backlog:
  ```sql
  SELECT status, count(*) FROM "OutboxEvent" GROUP BY status;
  ```
  Investigate any `DEAD` rows.
- [ ] Verify the first real orders end-to-end (buyer → seller → COD collected).
- [ ] Confirm backups ran and are copied off-host.

---

## Phase 11 — Hotfix and rollback

**Web/API rollback**
1. Keep the previous image tag/build artifact.
2. `docker compose down` then deploy the previous image; restore the DB backup only if a migration is destructive:
   ```bash
   CONFIRM_RESTORE=yes ./scripts/restore.sh backups/<stamp>
   ```
3. Never roll back a migration blindly; prefer a forward fix migration.

**Mobile**
- You cannot downgrade an installed store build. Halt the staged rollout (Play) / remove the build from sale (App Store), fix and ship a new version. There is no OTA (`expo-updates` not configured), so every mobile fix is a store release. This is why the mobile smoke matrix must pass before submission.

**Incident record:** affected version, time, symptoms, logs, mitigation, follow-up task ID.

---

## Go / No-Go

Release only when: P0/P1 closed, the test strategy exit criteria are met, store declarations are submitted, and a restore drill has succeeded. Otherwise, ship the web app only (it is closest to ready) and hold the mobile release.
