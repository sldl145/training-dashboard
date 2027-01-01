# withings-mcp (Cloudflare Worker)

The service that stands between this repo and Withings. It holds the OAuth tokens, refreshes
them itself, and exposes the readings over a small REST API and an MCP endpoint. **It stores
no readings** — Withings remains the source, this repo remains the record.

`worker.js` here is a **mirror of what is deployed**, kept for review and history. Editing it
here changes nothing that runs. See *Deploying* below.

Consumers: `scripts/withings-preflight.sh` (SessionStart probe) and the ingestion rule in
`docs/WITHINGS_SPEC.md`. Live at `https://withings-mcp.paul-rucki.workers.dev`.

## Deploying

**Deployed by hand from the Cloudflare dashboard — Workers & Pages → `withings-mcp` → Edit
code → Deploy.** Not with `wrangler`, and not through Workers Builds. There is no CI, no
`wrangler.toml`, and no deploy step in this repo. A change to `worker.js` here is not live
until it is pasted into the dashboard editor and deployed there.

**A changed secret does not take effect until you redeploy.** Setting or rotating a secret in
Settings → Variables saves the value but does not rebind it to the running Worker: you must go
back to Edit code and hit Deploy for the new value to be picked up. (Learned the hard way on
05/09/2026 — a correct, freshly-set `MCP_TOKEN` kept returning 401 until a redeploy bound it.)

## Configuration

| Kind | Name | What it is |
|---|---|---|
| Secret | `WITHINGS_CLIENT_ID` | Withings developer app, client id |
| Secret | `WITHINGS_CLIENT_SECRET` | Withings developer app, client secret |
| Secret | `MCP_TOKEN` | Shared secret this repo authenticates with; the value of `WITHINGS_TOKEN` in the Claude Code environment |
| KV namespace | `TOKENS` | Stores the OAuth token pair and the short-lived `oauth_state` nonce |

`MCP_TOKEN` and `WITHINGS_TOKEN` are the same string in two places. If they drift, the probe
reports HTTP 401 — a credential fault, not a network one.

## The (rarely) yearly chore

Withings refresh tokens expire after 12 months, but every refresh issues a new one with a
fresh year, and the Worker's counter restarts with it. In regular use this chore therefore
never comes due; it does after about a year without a single pull, or if the stored tokens
are lost. When `/status` reports
`refresh_token_days_left_est` under 30, the preflight surfaces it and the fix is one browser
visit: open `https://withings-mcp.paul-rucki.workers.dev/auth` while logged into Withings,
paste the shared secret (`MCP_TOKEN`, the same string as `WITHINGS_TOKEN`) into the form, and
approve on the Withings page. Tokens rotate on every refresh and the Worker persists the new pair itself; nothing
else needs touching, and weigh-ins taken while it was lapsed arrive with the next pull.

Only Withings user `17888711` may bind tokens (`ALLOWED_USERID` in `worker.js`) — approving
from any other account is refused with a 403.

## Routes

| Route | Auth | Purpose |
|---|---|---|
| `GET /auth` | none | Shows a one-field form asking for the shared secret. Writes nothing. |
| `POST /auth` | secret in the form body | Starts OAuth: stores the state nonce, redirects to Withings. |
| `GET /callback` | state nonce | Withings redirects here; exchanges the code, stores the tokens. |
| `GET /status` | yes | Token health: authorised, access-token minutes left, refresh-token days left. |
| `GET /api/measures` | yes | Weigh-ins, newest first, one row per weigh-in. **The route this dashboard uses.** |
| `GET /api/activity` | yes | Daily steps, distance, active minutes, calories, HR zones. Not yet consumed. |
| `GET /api/sleep` | yes | Nightly summaries. Empty — no Withings sleep device. |
| `GET /api/all` | yes | The three above in one call. |
| `POST /mcp` | yes | MCP Streamable-HTTP endpoint (5 tools). |

Authentication is `Authorization: Bearer <MCP_TOKEN>`, **header only**. Until 01/2027 the
Worker also accepted the token as the final path segment (`/api/all/<token>`); that was removed
because Cloudflare's request logs keep URLs, so a token sent that way was written to the logs.
For the same reason `/auth` takes the secret in a form body, not in the address. `/auth` is
protected at all because an open one let anyone spend KV writes and overwrite the state nonce
of a sign-in in progress.

A client that cannot set headers (a claude.ai custom connector pointed at `/mcp`, say) can no
longer authenticate. That is deliberate; give such a client its own mechanism if one is ever
needed.

**Concurrent refresh.** Withings rotates the refresh token on every refresh. If two requests
refresh at the same moment, the loser re-reads KV and uses the pair the winner stored. KV has
no locks, so this narrows the window, it does not close it; the fallback is `/auth`.

Range: `?days=N` (default 30) or `?start=YYYY-MM-DD&end=YYYY-MM-DD`. Dates are
Copenhagen-local (`TZ` in `worker.js`) - genuinely so since 01/2027; before that the Worker
read them as UTC days, 1-2 hours late.

## Behaviour worth knowing before reading a payload

- **Groups are merged on timestamp.** Withings splits one weigh-in across several measurement
  groups (composition, water, heart rate); the Worker folds everything sharing a timestamp
  into a single row, so one row means one time on the scale.
- **`complete: false` means the impedance measurement failed** — weight was recorded, body
  composition was not. The ingestion rule drops these. In practice it shows up as a failed
  attempt followed by a good one a minute or so later.
- **`algo` is the scale's composition-model version**, carried through from the segmental
  measurements. A step in any composition series that coincides with an `algo` change is the
  scale, not the body. The dashboard marks these and restarts its rolling mean there.
- **Unrecognised measurement types pass through as `undocumented_<N>`** rather than being
  dropped. They are deliberately not copied into `index.html`: this is a public repo and
  unnamed physiological data has no business in it.
- **Rate limit.** Withings returns `601 Same arguments in less than 10 seconds` on an
  identical repeated request. Do not retry the same call inside 10 s. Slice backfills longer
  than about a year by year.
