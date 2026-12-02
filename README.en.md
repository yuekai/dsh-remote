# dsh-peerbar

Aggregate several dsh instances into **a single frontend**: the workspaces/sessions of this machine plus those of each remote are gathered into the same official sidebar, while execution always stays on the remote. It connects directly over HTTP/TLS; no SSH tunnel is needed.

## What it can do

- **Unified sidebar**: workspaces/sessions of this machine and of each remote are interleaved in the **official sidebar**
- **Grouped by host**: the top level of the sidebar is several collapsible rows (a monitor icon for this machine, a cloud icon for a remote); expanding one shows that host's workspaces
- **"Remote hosts" settings**: a heading + one card per host (red/green/yellow status dot, "Online / Offline / Token required" badge, Refresh / Token / Delete) + "Add" below the cards
- **Visible status**: whether each Host is online and how much latency it has, all clear at a glance in one column of the settings page; when reading workspace information fails, the cached title is kept
- **Subagents and background tasks work as usual**: "N subagents" in a remote session's title bar carries each row's title, token usage and elapsed time, and clicking a row opens the sub-session directly; "N background tasks running" and the task output panel work just the same
- **Team collaboration works as usual**: the "Enable agent team collaboration" switch in a remote session's model menu is available, and Team mode and the shared task board are still executed on the remote and projected back
- **The official VS Code item reaches the remote directly**: "…" → **Open in** → VS Code in a remote session's title bar opens `vscode://vscode-remote/ssh-remote+<host name>/<path>` on this machine, and this machine's VS Code Remote-SSH connects to the remote. The official menus/buttons are unchanged; only this one request is intercepted

## Supported versions

| Item | Requirement |
| --- | --- |
| DeepSeek Harness | `^0.2.1-rc.1` (equivalent to `>=0.2.1-rc.1 <0.3.0-0`, including `-rc` prereleases) |
| Host form | DSH Desktop and `dsh web` |
| Remote | A running dsh whose address is directly reachable (a LAN is enough); the remote does not need this plugin installed |

## Installation

### Install from GitHub (recommended)

1. Open DSH Desktop → **Plugins** in the sidebar → **Add plugin** at the top right
2. Enter the repository address `https://github.com/observer130/dsh-peerbar` and click **Install**
3. When installation finishes, click **Enable now** (the switch on the plugin card works too); "This machine / Remote hosts" groups appearing in the sidebar means it has taken effect

### From the repository directory (for development)

1. **Plugins** in the sidebar → **Add plugin** at the top right
2. Fill in the absolute path of this repository
3. When installation finishes, click **Enable now**

### Release notes

The repository root is itself a directly installable **composite package**; the installer packages it by commit.

## Usage

1. **Settings → Remote hosts**, add a Host: name, address (e.g. `https://10.0.0.10:3080`), access token
2. The token is the string after `?token=` in the URL printed when the remote dsh starts. It is only used to **exchange for a long-lived credential** once:
   the plugin exchanges it with `GET /?token=…` for a browser session cookie signed by the remote, and stores it in `~/.dsh/dsh-peerbar.json`
3. That cookie's lifetime is decided by the remote's `cookieMaxAgeDays` (30 days by default), and **restarting the remote process does not affect it**
   — after restarting the remote you do not have to paste the token again. Only three cases need it pasted again: the cookie expired, the remote was switched to a different instance,
   or the remote deleted its `client-connection/browser-session` credential record (which is the global revocation method)
4. If the remote uses a self-signed certificate, tick "Skip certificate check" (intranet only)

## Notes

- **Write operations are executed on the remote**: sending messages, stopping, renaming, archiving/pinning, forking, creating/deleting workspaces, terminating background tasks, toggling agent team collaboration (all triggered only by your own clicks).
- **File contents are not carried over**: a file reference in a remote session is only a hint and will not open a file of the same name on this machine; to see the contents, use the "Files" panel on the right (read-only, reads the remote directly)
- **Only VS Code goes through this machine's Remote-SSH**: **Open in** → VS Code in a remote session opens this machine's VS Code (Remote-SSH required; the host name is best written as a Host alias in `~/.ssh/config`). Other official items such as the file manager and Konsole remain the official Host-side behavior; they will not succeed when the remote has no desktop, and this plugin does not adapt terminals or file managers in their place.
- **Remote localhost links**: when opened via "Open in sidebar" from the chat area, they are intercepted and the address is copied.
- **Credentials stay on this machine only**: the token and the cookie exchanged for it are stored in `~/.dsh/dsh-peerbar.json` (mode 0600), and plaintext is never sent back in responses. The long-lived credential is that **browser session cookie** (valid across remote restarts), not the token itself; the one-off API cookie from `/connect` only serves as a fallback on remotes with no browser sign-in entry point
- **Self-signed certificates**: untrusted certificates are rejected by default. For a self-signed LAN certificate, turn on "Skip certificate check" for that Host individually; recommended for intranet use only.
- **Direct reachability is required**: no relay, no NAT traversal; only same-subnet or directly reachable addresses are supported
