# Resume library

`/library` lists both resumes saved in this browser and resumes from connected
git repositories, reached from the header's Resume Library link.

## Local resume library

Local cards are sorted by last edit and show a first-page preview, the
filename, a local badge, and "Last edited ...".

- **New resume**: creates and saves a new local resume and opens it in the
  editor (also offered when the library is empty).
- **Import JSON**: reads a resume file (current or legacy CommitCV format, the
  same parser the home page uses), saves it as a new library entry, and opens it.
- **Download all**: saves every local resume as one `commitcv-library.json`
  array. It is a backup, not an import format; import resumes one file at a time.

Local previews come from the `thumbnails` cache in IndexedDB. A card without
one shows a placeholder while it renders in the background, then swaps it in.

## Remote resume library

Connected git repositories appear below the local library, grouped by
repository.

- **Connect a repository**: links to `/signin` to sign in with a git host or
  connect with an access token.
- **Refresh**: re-fetches the repository's file list.
- **Remove**: disconnects the repository from this browser (deleting its stored
  token, not the remote repository). If the repository has unsynced local edits,
  the confirmation warns that they will be lost.
- **Unsaved session badge**: files with an open session branch show
  "Unsaved session" with the last activity age; opening one shows the session
  resume dialog (see [Git client](git-sync.md#resuming-a-session)).

Remote previews render lazily in the browser as cards scroll into view and are
cached in IndexedDB without writing to the repository.

## Card actions

Every card, local or remote, opens on click and provides a three-dot actions
menu (and right-click menu) with:

- **Open**: loads the resume into the editor.
- **Download JSON / Typst / PDF**: exports the resume directly from the card.
- **Delete**: asks for confirmation on the card, then deletes the local resume
  and its preview, or commits a deletion to the default branch for a remote
  resume.

## Backup warning

A dismissible banner says the local library lives only in this browser and that
clearing site data or cache deletes it. Dismissal is remembered in
`localStorage`. Below it the page shows whether storage is protected from
automatic cleanup, offers to request that when it is not, and shows how much
storage is used. Protection does not stop manual clearing of site data, so
download files you care about or connect a git repository.

## Version history

Local resumes keep no history. Connect a git repository to get a per-file
history with restore (see [Editor](editor.md#version-history)).
