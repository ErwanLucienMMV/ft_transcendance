Private-message test audit — 30 October 2026

Reviewed branch `feat/private-messages-realtime`, HEAD `82a0880`, for
[SCRUM-249](https://42transcendance.atlassian.net/browse/SCRUM-249),
[SCRUM-252](https://42transcendance.atlassian.net/browse/SCRUM-252),
[SCRUM-253](https://42transcendance.atlassian.net/browse/SCRUM-253),
[SCRUM-254](https://42transcendance.atlassian.net/browse/SCRUM-254), and
[SCRUM-256](https://42transcendance.atlassian.net/browse/SCRUM-256).
The fetched Jira descriptions contain only epic and ticket labels. Expectations
therefore come from section 22 of `Proposition spec.md`,
[private-messaging.md](private-messaging.md), and the existing public contracts.

Added 56 adversarial tests in three new files. Latest focused runs total
**96 passed and 11 failed across 107 tests**. The 51 pre-existing focused tests
pass. Eleven new failing cases represent three findings, ranked below. No
critical or high-severity vulnerability was demonstrated by these tests.

| Priority | Confirmed finding | Failing cases | Affected implementation | Fix direction |
| --- | --- | --- | --- | --- |
| P2 — medium | Ill-formed Unicode is acknowledged but changes in durable history | 7: 3 service, 3 WebSocket rejection, 1 acknowledgement/history consistency | [private-messages.service.ts](../srcs/nestJS/42chess/src/chat/private-messages.service.ts), validation in `send()` | Reject strings containing unpaired surrogates before persistence, for example with `content.isWellFormed()`. Keep valid emoji and literal U+FFFD accepted. |
| P2 — medium | A pending session validation blocks delivery to other healthy sessions | 1 delivery-isolation case | [private-message-realtime.ts](../srcs/nestJS/42chess/src/chat/private-message-realtime.ts), sequential delivery loop; [realtime.gateway.ts](../srcs/nestJS/42chess/src/realtime/realtime.gateway.ts), awaited send in the socket queue | Schedule delivery independently for each eligible connection and bound validation time. Preserve validation and connectivity checks; keep persistence before notification. |
| P3 — low | Database blank-content constraint accepts whitespace rejected by the service | 3 direct-insert cases | [messages.entity.ts](../srcs/nestJS/42chess/src/messages/messages.entity.ts), `CHK_messages_1`; [CreateMessage migration](../srcs/nestJS/42chess/src/database/migrations/1792000000003-CreateMessage.ts), original constraint | Add a forward migration aligning the constraint with the service's whitespace definition, and update entity metadata. Inspect existing rows first; preserve their data. |

For the Unicode finding, a client sends JSON containing `"before\ud800after"`.
The success event preserves the unpaired U+D800 in JavaScript, while the
PostgreSQL UTF-8 write replaces it with U+FFFD. HTTP history returns
`"before�after"`. A direct comparison of the acknowledgement with subsequent
history fails. The input checks test length, blankness, and NUL but do not check
whether the UTF-16 string is well formed. Rejecting malformed input avoids a
success acknowledgement for content different from durable storage.

For delivery isolation, a controlled promise holds the first recipient's session
validation pending. A second healthy recipient tab and the sender receive
nothing until that promise is released. This reproduces an internal validation
stall, rather than demonstrating that a remote user can directly stall the
validator. The gateway awaits this send before processing the sender's next
command, so a stalled delivery can also hold that socket's command queue.
Parallel delivery alone does not release the queue if it still awaits an
unbounded task; use a bounded validation policy as well.

For database whitespace, `btrim(content)` removes ordinary spaces by default.
Direct inserts containing only tabs/newlines, NBSP (U+00A0), or em-space plus
line-separator (U+2003/U+2028) succeed. The service rejects all these inputs,
so this is a storage invariant gap for other writers, rather than a demonstrated
WebSocket bypass. Any stronger SQL check must explicitly match the intended
Unicode whitespace policy; a locale-dependent whitespace regex alone may differ
from JavaScript `trim()`.

The new files and results are:

| Test file | Passed | Failed | Coverage |
| --- | ---: | ---: | --- |
| [private-message-adversarial.spec.ts](../srcs/nestJS/42chess/src/chat/private-message-adversarial.spec.ts) | 12 | 1 | Stalled validation, replacement connections, disconnect/expiry races, injected fields, malformed data envelopes |
| [private-message-adversarial.integration-spec.ts](../srcs/nestJS/42chess/test/private-message-adversarial.integration-spec.ts) | 21 | 6 | PostgreSQL content checks, foreign keys, self messages, account deletion protection, Unicode boundaries, actor isolation, microsecond ordering, unread counts, maximum offset |
| [private-message-adversarial.e2e-spec.ts](../srcs/nestJS/42chess/test/private-message-adversarial.e2e-spec.ts) | 12 | 4 | Actual authenticated sockets and HTTP, malformed input recovery, escaped control characters, acknowledgement/history agreement, duplicate/structured pagination queries, safe-integer boundaries, injection-shaped peer IDs |

The database suite creates a random test-owned schema, applies the production
migrations there, and rolls back each test's transaction. It drops only that
generated schema during teardown. The end-to-end suite uses unique fixture
accounts in the dedicated `transcendence_test` database and removes its own rows.
No existing source, test, CI, or dependency configuration was modified.

Reproduce from `srcs/nestJS/42chess` with the existing PostgreSQL test fixture
available on `127.0.0.1:55432` (or use `TEST_DATABASE_HOST`/`TEST_DATABASE_PORT`):

```sh
npm run build
npm test -- src/chat src/messages src/common/pagination.spec.ts src/realtime/realtime.gateway.spec.ts
./node_modules/.bin/vitest run --config vitest.config.database.ts test/private-message-adversarial.integration-spec.ts
./node_modules/.bin/vitest run --config vitest.config.e2e.ts test/private-message-history.e2e-spec.ts test/private-message-realtime.e2e-spec.ts test/private-message-adversarial.e2e-spec.ts
npm run test:contracts
./node_modules/.bin/oxlint --type-aware src/chat/private-message-adversarial.spec.ts test/private-message-adversarial.integration-spec.ts test/private-message-adversarial.e2e-spec.ts
git diff --check
```

Build, API contract type checks, lint of the three new test files, formatting, and
diff checks pass. The test commands return failure while the findings above
remain unresolved. No failures were found in tested conversation isolation,
history ordering, pagination boundaries, or unread-count behavior.

The optional broader check `./node_modules/.bin/tsc --noEmit --incremental false`
fails with 23 errors in pre-existing files; none are reported in the new files:

| Existing file(s), relative to the backend root | Errors | Fix direction |
| --- | ---: | --- |
| `src/auth/auth.service.spec.ts`, `src/auth/two-factor-challenge.service.spec.ts` | 4 | Type configuration fixtures correctly and narrow token/challenge response unions before accessing token-only fields. |
| `src/bots/bot-draw.spec.ts`, `src/bots/bot-turn.spec.ts` | 12 | Type mock callback arguments and update inferred mock signatures to match their intended callers. |
| `src/friends/friends-accept.e2e-spec.ts`, `src/friends/friends-send.e2e-spec.ts`, `src/friends/friends.e2e-spec.ts` | 3 | Narrow mocked values to object types before spreading them. |
| `test/matchmaking-join.integration-spec.ts` | 1 | Narrow the `unknown` value before passing it to the exception constructor. |
| `test/oauth.e2e-spec.ts` | 1 | Normalize the header value into a string array before calling `.find()`. |
| `test/private-message-realtime.e2e-spec.ts` | 1 | Narrow WebSocket raw data into Buffer/ArrayBuffer/Buffer-array cases before decoding it, as in the new acceptance suite. |
| `vitest.config.e2e.ts` | 1 | Resolve the duplicate `hookTimeout` object property while retaining the timeout requirement. |

Vite also emits a non-failing notice that native TypeScript path resolution can
replace `vite-tsconfig-paths`. No configuration was changed for that notice.
Socket tests initially failed under sandbox `EPERM`; rerunning with local socket
access succeeded for all existing focused cases. Environment and test setup
failures from preliminary runs are excluded from the final finding counts.

Working tree at completion: four new audit files (three tests and this report),
plus the two pre-existing untracked files `AGENTS.md` and `Proposition spec.md`.
Existing work was preserved. Nothing was committed, pushed, or changed in Jira.
