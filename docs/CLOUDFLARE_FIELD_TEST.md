# Field installation validation — 2026-10-15

Production promotion remains conditional on a complete real installation, admin login, and all three real protocol connections. Those gates have not passed yet.

## Confirmed installer runtime defect

The recovered installer served its UI and `/api/health`, but the first real token installation failed before creating resources. The token could read Cloudflare account metadata directly; the public installer's `/api/token/verify` returned HTTP 502 with `stage=token`, `code=cloudflare-api-failed` (Ray `a4af90649f6caf16-ATL`).

Cloudflare's workerd rejects `redirect: 'error'` in Request construction. Its implementation accepts only `follow` and `manual`: <https://github.com/cloudflare/workerd/blob/main/src/workerd/api/http.c%2B%2B>. The installer used the unsupported value in API requests, receiver health checks, and admin login verification.

All three requests now use `manual`. API 3xx responses are explicitly rejected and their bodies canceled. Health and login continue to reject non-success responses. Credentials are never forwarded to redirect targets.

## Verification

- New regression test bundles the actual API/provisioning functions into real local workerd through Wrangler's installed Miniflare. Before the fix, `/verify` returned 502 before reaching the mocked upstream (expected 200). After the fix, verification, account discovery, health and login all reach upstream; all four reject a redirect without fetching its target.
- Full `pnpm@10.15.1 check`: format, lint, all workspace typechecks, complete build and **50 files / 265 tests passed**. An initial sandbox run failed on Vitest temporary module files; the unchanged command passed outside that sandbox.
- Full `test:installer-runtime`: API runtime regression plus default and binding-free staging UI/API checks passed, exit 0.
- Source commit `34bfd745927a441e0f79dfff231408465213c9f0` also passed every [CI job in run 38772987749](https://github.com/tehrannetwork021/FreePanel-VPN/actions/runs/38772987749): quality, browser-e2e and protocol-e2e (including the new real-workerd regression).
- Tested binding-free installer bundle: **872755 bytes**, SHA-256 `69191cee155e527b1bf3476e111dad97f1adcdcbefd09a94182c3353eb747edb`.
- Uploaded to approved `freepanel-installer-recovery-20261015`; editor copy-back matched the exact bundle SHA. Active version prefix `bb4c719f`.
- Same real scoped token then passed public `/api/token/verify` with HTTP 200, `ok=true` (Ray `a4afa1d86953f3b1-ATL`). This confirms the installer outbound-request failure was fixed on Cloudflare.
- Receiver artifact remains version 0.3.1, SHA-256 `acbd3946eb12397187bd5ea69584c3ec3b6f0b4e6b9bbadbf17e5c76fcf086dc`; receiver code did not change in this patch.

## Real receiver installation: not yet healthy

Before installation, Honored Feather had only its original installer and installer-staging Workers, zero KV namespaces and zero D1 databases. The owner explicitly approved a temporary token scoped only to this account, Workers Scripts/KV/D1 Edit and Account Settings Read, ending October 16 at 20:00 Tehran.

After the runtime fix, the public one-token UI created:

- `tehran-network-edge`, active version prefix `5f79c84c` (API deployment, 100% Ready in the dashboard).
- KV `tehran-network-edge-config`, bound as `C`.
- D1 `tehran-network-edge-control`, bound as `DB`.

The receiver's `/health` still returned Cloudflare's generic HTTP 500 / 1101 page (Ray `a4b05427aab5adfe-ATL`). A real-time log session connected but delivered no invocation or exception for the health probe. The same account had previously failed the small-worker control. This does not establish the internal Cloudflare cause, and a generic 1101 must not be reported as a passing installation.

The browser environment reset during the test and cleared its transient key and tab state. No plaintext API token was saved in files, commands, chat or logs. Temporary cross-tool handoff used one-use RSA-OAEP ciphertext with the private key only in process memory; the ciphertext and public-key files were removed after use.

## Personal-account field test

The owner approved and manually created/rolled a token restricted to the personal account, Workers Scripts/KV/D1 Edit and Account Settings Read. The token table showed no expiry, despite the intended date. Its one-time secret was captured directly from the visible result into memory, verified active, and never printed or saved as plaintext. Account discovery returned only the approved personal account. After the checks, the owner explicitly approved deletion of this exact temporary token. The token was deleted through the dashboard; its filtered table then showed no results, and the transient key variable was cleared.

The preflight confirmed that `freepanel-edge-field-20261015`, its KV namespace and D1 database were absent. The existing personal `tehran-network-edge` was present and was never modified. The isolated installer bundle (872765 bytes, SHA-256 `33dc2a43d869be6a7a60341d50d5073d2e85d3ca8dd63c603f8e80b5e600207e`) changed only the destination Worker-name literal. Reversing that replacement reproduced the normal installer byte-for-byte.

After publishing the isolated bundle to the existing recovery installer, public `/api/health` and `/api/token/verify` both returned HTTP 200 (verification Ray `a4b089e26cc2bf9a-ATL`). The actual browser one-token install created the isolated Worker, KV and D1, but failed its receiver-health gate. Initial receiver version: `8d0f2abe-9be8-431f-b864-7800885c7bf1`.

The receiver's `/health` and `/api/status` returned Cloudflare's generic HTTP 500 / 1101 page. The deployed module read back from Cloudflare was 436597 UTF-8 bytes and matched the exact expected SHA-256 `acbd3946eb12397187bd5ea69584c3ec3b6f0b4e6b9bbadbf17e5c76fcf086dc`. Settings confirmed the correct KV namespace, D1 database, `ADMIN_PASSWORD` secret and `INSTALL_GENERATION`, compatibility date `2026-09-19`, and no flags. Its workers.dev route was enabled. Dashboard real-time Tail connected but delivered no event or exception for the failing health request (Ray `a4b09397aca8de55-ATL`). A failed CLI WebSocket transport is not evidence that Worker invocation logging succeeded.

## Controlled isolation and restoration

Only the new isolated receiver was used for these reversible controls. A minimal module with a fixed response first failed with the original bindings. A second minimal control removed KV/D1 and plain-text bindings while retaining the existing secret binding. After ten seconds, the deployments API confirmed control version `9bdaa08e-c5f1-435f-b076-671f59a87168` at 100%; its public health URL still returned HTTP 500 / 1101 instead of the fixed marker (Ray `a4b09eab7f25dce5-ATL`). The original receiver source and storage bindings were restored immediately; the restored health check remained 1101 (Ray `a4b09ec1bf76dce5-ATL`). No KV/D1 data was deleted.

This control establishes that replacing code and removing storage bindings did not restore this already-failing Worker. It does not exclude persistent Worker or account state triggered by an earlier deployment, and does not establish the internal platform cause or prove a repair. No speculative receiver code change was made on that evidence.

The recovery installer was restored to the normal destination and exact normal bundle SHA-256 `69191cee155e527b1bf3476e111dad97f1adcdcbefd09a94182c3353eb747edb`. Active restored version: `3f7c0d22-1190-4e68-afd8-aea1f846eab4`. Final checks:

- Recovery installer `/api/health`: HTTP 200, `ok=true`, edge version 0.3.1 (Ray `a4b0a07e5efcf5f5-ATL`).
- Preserved personal `tehran-network-edge` `/health`: HTTP 200, `ok=true`, version 0.2.0 (Ray `a4b0a085a9b3293e-ATL`).
- Isolated `freepanel-edge-field-20261015` `/health`: HTTP 500 / 1101 (Ray `a4b0a091e9c73ebb-ATL`).

The prepared Xray harness uses the already installed official Xray 26.3.27 Windows binary and configuration through `stdin:`. Admin login, private subscription and real VLESS-WS, Trojan-WS and VLESS-XHTTP field tests remain unexecuted because receiver health failed. No test user was created. Local protocol/CI success does not substitute for these field gates.

No production update, PR merge or stable release has been performed on the strength of these incomplete field results. No support or community message was sent.

## Comparison with original projects — 2026-10-15

The earlier comparison was incomplete: the BPB packaging pattern was applied to the installer's embedded receiver payload, while the receiver's own generated HTML/JS/CSS remain raw string literals. The following original implementations were now compared directly; these are source observations, not successful field tests of those projects in this account.

| Reference and pinned local source                                                                                                                | Observed implementation                                                                                                                                          | Relevance to this failure                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BPB Worker Panel `9b2e33e8470b9c5de03a30592e99c640e7b1ae71`, `scripts/build.js:24–53`                                                            | HTML assets are compressed with gzip and stored as Base64.                                                                                                       | This pattern has not been applied to FreePanel receiver assets (`scripts/build-panel-assets.mjs:54–63`). The installer-only change did not cover this layer.                              |
| [BPB issue #940](https://github.com/bia-pain-bache/BPB-Worker-Panel/issues/940), closing build change `4cb9c9e6cd8d60f102b25cf348ad024525646327` | Build/asset packaging was revised; users reported different results on new versus previously failing Workers.                                                    | A minimal response on the same already-failing Worker is insufficient to rule out a persistent deployment/resource condition. These user reports do not prove that condition exists here. |
| BPB Wizard `31f7ac353107b4fe4dd305f786795ceac18c1e59`, `internal/api.go:171–202`                                                                 | SDK script upload, matching `worker.js` module name/MIME, KV binding, current compatibility date, `nodejs_compat`; no separate deployment call in that function. | FreePanel uses the same script-upload/module pattern. Different flags/date alone do not establish a defect.                                                                               |
| CFnew deployer `424d6ce1701ce60fad9cc09939f999c8fd5afd94`, `server.mjs:261–277,307–330`                                                          | Multipart module upload to the scripts endpoint; updates preserve existing compatibility metadata and bindings.                                                  | No evidence of a missing activation step or need for `body_part` in FreePanel. Preserving metadata remains essential when updating existing installations.                                |
| Nahan installer `4d1b56ae302b49841218ba744aa7ba57718c2440`, `proxy/src/index.js:20–30,88–105`                                                    | Restricted Cloudflare API proxy permits script/deployment/D1 endpoints and forwards multipart bodies.                                                            | This proxy layer is not evidence of a particular D1 upload field or a 1101 repair.                                                                                                        |

BPB's own `docs/en/docs/faq.md:41–43` also attributes some 1101 cases to a possibly flagged account and recommends its Wizard. That is the maintainer's diagnosis for BPB, not a confirmed diagnosis for this installation. No account was created, Worker deleted, or token recreated on the strength of that advice.

The next discriminating comparison would require a fresh isolated Worker with a proven healthy baseline before any receiver upload, then one receiver-asset packaging change while retaining exact served UTF-8 bytes and security headers. Packaging parity tests would protect behavior but would not reproduce or prove the live 1101 fix. Until an actual receiver health/admin/protocol run passes, the production gate remains closed. This comparison did not change runtime code or deploy another candidate.

## Packed receiver and fresh baseline comparison

The proposed comparison above has now been performed. Following BPB's gzip/Base64 asset packaging, the candidate packs the receiver's HTML, JavaScript and CSS as deterministic gzip/Base64 data and creates a separate decompression stream per response. Exact UTF-8 bytes, CSP, cache rules and HEAD behavior are preserved. This is a packaging improvement, **not a verified public 1101 repair**.

- Previous receiver: 436597 bytes, SHA-256 `acbd3946eb12397187bd5ea69584c3ec3b6f0b4e6b9bbadbf17e5c76fcf086dc`.
- Packed candidate: 262158 bytes, SHA-256 `287a8f1796e45b06fad304c4f3c1fc172d4ca2eb09a72f3c531f942de9ec76e5`.
- Normal installer bundle: SHA-256 `e62138f6c8c669abad6dfa3c6850d8b766e62c5cf489dcfbfdae3214ffd02fc9`.
- Prepared isolated installer bundle: 640163 bytes, SHA-256 `e0a66029ee260277ddb2ec008f5c4a454e6a97e1222db26b3238ac928e42ab27`. Its only change from the normal bundle is the destination literal `rapid-wind-4395`; reversing it reproduces the normal bundle exactly. This bundle has not been promoted publicly or submitted with a real token.

The new personal-account Worker `rapid-wind-4395` first served the dashboard's unchanged Hello World module with HTTP 200 and exact `Hello World!` body (Ray `a4b0e9172fa14c85-ATL`, version `4c785e52-65b1-4e34-84e6-47dc9e528555`). Only after recording that baseline was the packed receiver uploaded. Its public `/health` returned generic HTTP 500 / 1101. Thus packing assets did not by itself resolve the public failure.

The owner subsequently approved the temporary token `FreePanel repair validation 20261015`, scoped only to the personal account with Workers Scripts/KV/D1 Edit and Account Settings Read. The dashboard verified that the newly created token expires October 16; unlike the earlier deleted token, this expiry is persisted. Its value was captured directly from the visible one-time result into memory and was not printed or saved as plaintext. Handoffs used one-use RSA-OAEP ciphertext; password results used a separate one-use public key. The token remains active with that expiry and has not been deleted. A later browser-tool session reset cleared the transient browser bindings and one-time credential value; it cannot be recovered from the saved reports or patch.

The actual production `uploadWorkerModule` function then deployed the exact packed artifact to this test Worker with compatibility date `2026-09-19`, no flags, its own `rapid-wind-4395-config` KV and `rapid-wind-4395-control` D1, an admin secret and an installation generation. API source read-back matched the exact packed SHA. Public `/health` and `/api/status` still returned generic 1101 (health Ray `a4b11da4f954e5e1-ATL`). Existing live `tehran-network-edge` and its storage were not modified.

### Discriminating controls and cloud preview

| Check                                                                              | Observed result                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Literal `/diagnostic` response before dynamically importing the application module | Public HTTP 500 / 1101, Ray `a4b125812c74aa3d-ATL`. The original single-module receiver was restored.                                                                                                   |
| Pure single-module fixed response with current bindings and no application imports | Public HTTP 500 / 1101, Ray `a4b128739cb73ebb-ATL`. Original source restored.                                                                                                                           |
| Reactivate the exact original healthy Hello World version                          | Deployments API confirmed the original version at 100%. After 25 seconds, public HTTP 500 / 1101, Ray `a4b12de24a383123-ATL`. Receiver version `d4539e52-3e70-4176-a420-097a6ad8c834` restored at 100%. |
| Cloudflare Quick Edit HTTP cloud preview of that restored receiver, `/`            | HTTP 200, expected Tehran Network HTML, Ray `a4b12f0b1e5a6867-ATL`.                                                                                                                                     |
| Same cloud preview, `/health`                                                      | **HTTP 200**, `ok=true`, version `0.3.1`, `d1=true`, schemaVersion `1`, Ray `a4b130ad4dc46867-ATL`.                                                                                                     |
| Concurrent public `/health` probe                                                  | HTTP 500 / 1101, Ray `a4b130e4a9977c24-ATL`. Preview success is not public success.                                                                                                                     |
| Disable/re-enable only this Worker's workers.dev route                             | API confirmed enabled=true, previews_enabled=false; public health still 1101, Ray `a4b132cd3bbbb07a-ATL`.                                                                                               |
| Temporarily enable and probe the same version's public preview URL                 | `d4539e52-rapid-wind-4395.golamirreza19954312.workers.dev/health` also returned 1101, Ray `a4b1384389ba38be-ATL`. Original route settings were restored.                                                |

The application and its real test D1 can execute successfully in Cloudflare's cloud preview. The same Worker's public path also fails with the exact formerly healthy Hello World version. These facts narrow the remaining failure to behavior that differs between cloud preview and public serving of this Worker; they do not establish an internal Cloudflare cause or prove an account flag. Additional speculative route-handler edits are not justified by these observations.

Logs require care: the default relative range used local wall time inconsistently with the displayed GMT+3:30 timezone. An explicit whole-day range revealed earlier events. One earlier packed-receiver invocation returned a handled HTTP 500 with outcome `ok`; it was not an uncaught exception. Those old events do not correspond to the later failing probes. API live Tail creation and WebSocket connection succeeded for the new probe, but no invocation or exception arrived. Absence of a matching event is not a diagnosis by itself.

### Candidate verification and remaining gates

- Full pinned `pnpm@10.15.1 check`: **50 files / 267 tests passed**, format/lint/typechecks/build/dry-run passed, exit 0, using writable workspace TMP/TEMP and Wrangler log paths.
- Actual compiled receiver assets in real local workerd: exact HTML/JS/CSS bytes, independent concurrent streams, CSP and HEAD assertions passed; test exited 0.
- Fresh final checks: the three changed generator/route/artifact test files passed all eight tests; real-workerd asset verification passed again with exit 0; formatting passed for all changed handwritten code, the runtime test and this report.
- Installer API real-workerd regression passed. Default and staging UI/API assertions each passed. The Windows Wrangler subprocess cleanup hung under the sandbox and was interrupted; the combined runtime command must not be reported as a successful exit in this candidate run.
- Admin login, a public one-token install of this packed candidate and all three real Xray connections remain **unexecuted**, because public receiver health is still failing. No test user has been created by this workflow.
- Preserved live personal receiver `/health`: HTTP 200, version `0.2.0`, Ray `a4b12650ed8eb31d-ATL`. Recovery installer `/health`: HTTP 200, Ray `a4b1265efbd3ba35-ATL`.

No production promotion, PR merge, stable release, support submission or Community post was performed. The new token is temporary and expiring; the isolated Worker, KV and D1 remain available for authorized diagnosis.
