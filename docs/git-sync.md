# Git client

`src/git/` is the low-level layer for syncing resumes to any https git host
with isomorphic-git. The connect flow and storage adapter below build on it.

- `remote-config.ts`: `parseRepoUrl` (https only; SSH URLs and URLs with
  embedded credentials are rejected), `detectProvider`, `authFor` (per-host
  Basic credentials for the token) and `corsProxyFor` (the server's
  `/api/git-proxy`, see [Remote storage](remote-storage.md)).
- `git-client.ts`: `GitClient`, built from injected `fs`, `http`, `corsProxy`,
  credentials and author, so tests run on an in-memory fs and a local server.
- `load.ts`: `loadGit()` imports isomorphic-git and LightningFS (IndexedDB)
  on demand, so the code is a separate chunk that loads only when a remote is
  used. It also installs the `Buffer` global that isomorphic-git needs.

## Commit identity

The author is the user (name and email supplied by the caller, falling back
to `CommitCV user <noreply@commitcv.com>`). The committer is always the bot
`CommitCV <commit@commitcv.com>`, defined once in `identity.ts`. Commits also
append a `Co-authored-by` trailer crediting the GitHub App bot when
`VITE_GITHUB_BOT_ID` and `VITE_GITHUB_APP_SLUG` are configured (or
`CommitCV <commit@commitcv.com>` otherwise); history and session views strip
the trailer for display.

## How it works

Clones are shallow, single-branch and have no working tree. Reads use the
object database directly (`readBlob` on a commit). `commitFile` writes the
blob, rebuilds the trees along the path and calls `commit({ tree })`, so no
index or checkout is needed. A new branch starts from the default branch
head. Pushes use isomorphic-git's fast-forward check; a rejected push throws
`GitConflictError`, 401/403 throw `GitAuthError`, transport failures throw
`GitNetworkError`. Error messages never contain the token.

## Shallow history

`log(ref, path)` sees only fetched commits. In a shallow clone the oldest
fetched commit looks like it changed every file, and older edits are missing
until `deepen(n)` fetches more. Tokens stay in the browser; the proxy only
forwards the `Authorization` header.

## Version history

`GitResumeStorage.history(id, { limit, before })` lists the default-branch
commits that changed a file, newest first. Because Commit Changes squashes a
session into one commit, these are the user's meaningful restore points;
session-branch commits are never listed. `loadAt(id, sha)` returns the
validated resume at a commit (legacy files are migrated; an unreadable one
raises a readable error) and caches it per sha. Clones are shallow, so when
fewer than a page of commits is fetched, `history` calls `deepen` first, and
`hasMore` stays true while the clone is still shallow ("Load older" in the
UI). A shallow clone reports its oldest fetched commit as touching every file,
so that entry is withheld until the history behind it is fetched. A deleted or
not-yet-created file has no history, and renames are not followed. Restoring
is an ordinary edit (see [Editor](editor.md#version-history)).

## Connecting a repository

`/connect` (linked from `/signin` via "Use an access token instead") takes a
git https URL, an access token, the author name and email, and an optional
label. **Test connection** runs a
shallow `cloneOrOpen` and reports success, an auth failure or a network
failure; messages never contain the token. **Connect** tests, then saves the
connection. A saved connection's repo lists its root `.json` files; opening
one loads it into the editor, and a new resume can be created and committed
straight into the repo. The library page lists every connected repo.

Tokens are stored only in IndexedDB (`connections` store, database version 5,
shared opener in `src/storage/db.ts`). They never go in localStorage, the
persisted draft or the resume source, which is
`{ kind: "git", connectionId, path }`. Removing a connection deletes its token.

Access and refresh tokens are AES-GCM encrypted at rest with a non-extractable
key kept in the `keys` store, so they are not readable as plain text on disk or
in devtools. That does not stop a script running on the origin, so the server
also sends a strict `Content-Security-Policy` on HTML responses
(`server/csp.ts`): only our own code and the `VITE_UMAMI_URL` (or `UMAMI_URL`)
origin may run.

Create a token with permission to read and write repository contents:

- GitHub: fine-grained token for the repository with Contents: Read and write.
- GitLab: `read_repository` and `write_repository` scopes.
- Bitbucket: repository access token with Repositories: Write.
- Gitea, Forgejo, Codeberg: application token with repository read and write.

## Sign in with a git host

Instead of pasting a token, `/signin` can offer **Sign in with GitHub / GitLab /
Bitbucket / Gitea / Forgejo**. A provider appears only when the operator has
configured an OAuth app for it (Bitbucket is experimental and also requires
`OAUTH_BITBUCKET_ENABLED=true`; `GET /api/oauth/providers` lists the
configured providers and instance hosts, never secrets). The flow is the
authorization code grant with PKCE where the provider supports it (not
Bitbucket). After signing in the page shows a repo picker (first 100 repos
with a search box, or paste a URL, with author name and email prefilled from
the host), then runs the usual test and save. The
saved connection is the same record as a pasted token, so git traffic is
unchanged. The connection is created only once a repo is chosen, because it
is keyed on the repo URL.

### Operator setup

Register an OAuth app per provider with redirect URI
`PUBLIC_URL/api/oauth/callback`, then set the env vars (see `.env.example`).
Set `SESSION_SECRET` (HMAC key for the signed state cookie); production
refuses to offer sign-in without it.

| Provider  | Env                                                                                    | Scopes                                                                             |
| --------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| GitHub    | `OAUTH_GITHUB_CLIENT_ID/SECRET`                                                        | GitHub App: Contents read/write, Metadata read; the user picks repos               |
| GitLab    | `OAUTH_GITLAB_CLIENT_ID/SECRET`, `OAUTH_GITLAB_INSTANCES` for self-hosted              | `read_api read_user read_repository write_repository`                              |
| Bitbucket | `OAUTH_BITBUCKET_CLIENT_ID/SECRET` (plus `OAUTH_BITBUCKET_ENABLED=true`, experimental) | Set on the OAuth consumer: Account read, Repositories write. Needs a callback URL. |
| Gitea     | `OAUTH_GITEA_INSTANCES`                                                                | `write:repository read:user`                                                       |
| Forgejo   | `OAUTH_FORGEJO_INSTANCES` (Codeberg is Forgejo)                                        | `write:repository read:user`                                                       |

**GitHub is a GitHub App**, not an OAuth App, so access is limited to the
repositories the user installs it on. Register it with callback URL
`PUBLIC_URL/api/oauth/callback`, leave device flow off, and set
`VITE_GITHUB_APP_SLUG` (the name in `github.com/apps/<slug>`) so the picker can
link to "Choose which repositories CommitCV can access". User tokens expire
after 8 hours and are renewed through the refresh token.

`OAUTH_<PROVIDER>_INSTANCES` is JSON mapping a host to its app, for example
`{"codeberg.org":{"clientId":"...","clientSecret":"..."}}`.

**Self-hosted limitation:** an OAuth app is registered per instance, so only
instances the operator configured can be signed in to. For any other instance
(and any provider without credentials) use the token flow above.

### Privacy

The server sees the token transiently, during the code exchange and the
handoff, and never stores or logs it. The callback keeps the token in an
in-memory map under a random single-use nonce for 60 seconds (capped at 1000
entries) and redirects to `/signin?signed_in=<provider>` with the nonce in a
short-lived httpOnly cookie. The page POSTs `/api/oauth/handoff` (same-origin
only, `Cache-Control: no-store`), receives the token once and the entry is
deleted. The token never appears in a URL or persistent cookie. The state and
PKCE verifier live in a signed, httpOnly, SameSite=Lax cookie (Secure on an
https `PUBLIC_URL`); `redirect_uri` is built from `PUBLIC_URL` and the return
path must be a same-origin relative path.

One small route exists because provider APIs send no CORS headers:
`GET /api/oauth/repos?provider&host&q`. It takes the token in the
`Authorization` header, only talks to configured hosts and stores nothing.

GitHub Apps, GitLab, Bitbucket, Gitea and Forgejo issue expiring tokens. The connection
then also keeps `oauth: { host, refreshToken, expiresAt }` (IndexedDB only).
When a saved connection is opened with an expired token, the client calls
`POST /api/oauth/refresh` (the client secret stays on the server, nothing is
stored) and saves the new token; if that fails the old token is used and the
git call reports an auth error, so the user reconnects. A mid-session auth
failure is not retried yet.

## Storage adapter

`GitResumeStorage` (`src/storage/git-resume-storage.ts`) implements
`IResumeStorage` over `GitClient`. Each call fetches first, drops unpushed
local commits on the default branch and runs one at a time. `remove` commits a
deletion to the default branch. Entries have no dates: a shallow clone cannot
say when a file last changed. 401/403 become `UnauthorizedError`.

## Sessions and autosave

Editing a git-backed resume happens on a session branch
`commitcv/<file-slug>-<shortid>`, one per file, so the default branch only
sees deliberate commits and history stays clean.

- **Autosave** (`src/store/git-autosave.ts`, started by the editor page):
  while the document is dirty, `saveSession` runs about 30s after the last
  change, never starting closer than 60s to the previous push, and at the
  latest 60s after the first unsaved change. It also flushes when the page is
  hidden or the editor is left. The first autosave creates the branch from
  the default head; each one commits the file (author the user, committer the
  bot, message and body from `generateCommitMessage`/`generateCommitBody`
  against the previous session content) and pushes the branch as a normal
  fast-forward. If the remote branch has commits this browser lacks, the push
  is rejected and `saveSession` throws `SessionDivergedError` (see below).
- **Failures**: the commit stays local and the next attempt only pushes. Retries
  back off 60s, 120s, then 240s (cap). An auth failure stops retrying until
  another document is loaded and the toolbar links to `/signin`.
- **Commit Changes** (`commit`, also what `save` does): exactly one commit on
  the default branch whose parent is the current default head, built with
  plumbing (`GitClient.squashToDefault`, no rebase). The message is
  `generateCommitMessage(defaultContent, final)` with the matching body. Then
  the session branch is deleted remotely and locally and the session cleared.
  Nothing to commit (content equals the default branch) just ends the session.
- **Session state** is stored in IndexedDB (`sessions` store, see
  `src/git/sessions.ts`): connection, path, branch, base sha (the default
  head when the file was loaded), latest local and pushed shas, start time,
  and `lastContent`, the document of a local commit that is not pushed yet.

## Resuming a session

A session outlives the tab: closing the browser or switching devices leaves
`commitcv/<slug>-<id>` on the remote.

- **Detect** (`findSessions(path)`, `listSessions()`): list remote branches
  under `commitcv/`, keep those whose name carries the file's slug (ids have
  no dash, so `a.json` and `a-1.json` stay apart), and read each with
  `GitClient.sessionCommits`, which fetches the branch and the default branch
  and returns the commits not in default history plus the base they branch
  from. A branch counts only if it is ahead of default and changes that file.
  Each result is `{ path, branch, headSha, baseSha, lastCommit, aheadBy,
local? }`, newest activity first; `local` is this browser's record. A local
  record whose first push failed is reported too; a record whose branch is
  gone from the remote (squashed or discarded elsewhere) is dropped.
- **Open flow** (`src/store/open-git-resume.ts`, dialog in
  `src/components/session/`, used by one hook for the connect page and the
  library): a file with a session is not loaded. A dialog offers **Continue
  session**, **Squash it now** (confirm; commits the session, or the unsaved
  local edits when there are some), **Discard session** (confirm; deletes the
  remote and local branch and the record, then opens the default version) or
  Cancel. There is no read-only "open the committed version": while a session
  exists it must be continued, squashed or discarded, so a file never has more
  than one active session. If several exist (two devices), each is listed.
- **Continue** (`inspectSession` then `resolveSession`): if this browser has
  `lastContent` newer than the remote head it asks "Use my unsaved local
  edits" or "Use session as saved". Taking the saved version resets the local
  branch to the remote one; afterwards the session record points at the
  remote head (`lastPushedSha` = head) and autosave fast-forwards the same
  branch. On a device with no record one is created from the remote branch.
- **Divergence**: if the remote head differs from our `lastPushedSha` (another
  device pushed), or an autosave push is rejected, the editor pauses autosave
  ("Sync paused") and asks "This session was updated elsewhere": **Use remote
  version** adopts their head, **Keep my version (overwrite remote)** is the
  only path that force-pushes (`saveSession(..., { force: true })`).
- **Stale sessions**: if the default branch moved, Continue still works and
  squash uses the merge and conflict path above; a conflict opens the session
  in the editor with the usual Keep mine / Take remote prompt.
- **Badges**: the library and connect file lists call `listSessions()` lazily
  per connection after the file list shows, and add "Unsaved session" with the
  last activity age. A failure only shows a note, never blocks the list.

## When the default branch moved

The base is the file at the session's base sha, "ours" is the default head and
"theirs" is the session content.

1. Default unchanged for the file: squash as is (other files may have moved;
   the commit is built on the new head, so they are kept).
2. Otherwise `mergeResume` (`src/resume/merge-resume.ts`) merges top-level
   fields one by one and sections as whole units by index. Edits to different
   sections merge.
3. If both sides touched the same field or section, or the section list
   changed shape while the other side edited it, or the base is unavailable,
   `commit` throws `ConflictError`. The session is kept and the toolbar asks:
   **Keep mine** commits the local content over the new head (`force`),
   **Take remote** discards the session and loads the default branch version.

A push rejected because the default branch moved after the fetch also surfaces
as a conflict; Keep mine then retries on the fresh head.

## Template repository

The repo picker also links every provider's own new-repository page (GitHub,
GitLab, Bitbucket, Codeberg and self-hosted instances), for users with no
repo yet.

Set `VITE_TEMPLATE_REPO_URL` (read from the server's environment at
request time, see below) to offer "Create from the CommitCV template" on
`/connect` and in the repo picker. It only links to the template for fork,
import, or use-template instructions and exists for attribution. Unset, the
option is hidden. In the repo picker:

- GitHub links to the template's `/generate` page ("Use this template"). The
  user creates the repo there, adds it to the CommitCV app's installation, then
  signs in again to pick it.
- Codeberg uses `VITE_CODEBERG_TEMPLATE_URL` when set.
- GitLab and Bitbucket link to their repository import pages with
  `VITE_TEMPLATE_REPO_URL`.

The official template is `https://github.com/CommitCV/resume`.

## Sign-in page

`/signin` is the front door: it lists only the git hosts the server offers,
then the repo picker, then sends the user to `/library`. Entry points (the
library, the resume selector, "Reconnect", and the header's "Sign in with Git")
link there. `/connect` handles pasting an access token directly; saved
connections are viewed and removed from `/library`.

## Remote previews

The library's remote cards show a first-page preview. It is rendered in the
browser when the card scrolls into view, from the file already in the local
clone, and cached in IndexedDB (`remote:<connection>:<path>`) with a hash of
the content, so it refreshes only when the file changes. Nothing is written
to the repository. Previews are not removed when a connection is.

## Card actions

Every library card, local or remote, has a three-dot button (and a right-click
menu) with Open, Download JSON / Typst / PDF, and Delete. Delete asks for
confirmation on the card. For a remote card it commits the deletion to the
default branch and pushes it.

## Runtime settings

The client's public settings (`VITE_UMAMI_*`, `UMAMI_*`, `VITE_GITHUB_BOT_ID`,
`VITE_GITHUB_APP_SLUG`, `VITE_TEMPLATE_REPO_URL`, `VITE_CODEBERG_TEMPLATE_URL`)
are read from the server's environment each time it serves the page, so one
image serves every environment and nothing needs a rebuild. The server writes
them into a `<script type="application/json" id="commitcv-config">` block
(`server/runtime-config.ts`); a JSON block never runs, so the CSP is unchanged.
Only that fixed list is exposed, and none of it is secret. A value set at build
time is still used when the server does not provide one (local development).
