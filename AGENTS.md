# AGENTS.md

This repository is a fork of [observer130/dsh-multihost](https://github.com/observer130/dsh-multihost). The code is
upstream's; the plugin ships under the name `dsh-remote` (package name, client bundle id and the cordis patch `name`
all agree).

## What differs from upstream

Only these three commits are ours — the rest of the history is upstream's (`git log upstream/master..master --no-merges`):

- `5286217` fix(remote): 长期凭据改用浏览器会话 cookie — the browser-session cookie replaces the per-session
  `/connect` API cookie as the durable remote credential
- `6b11860` docs(readme): 增加 README 英文翻译版 — adds `README.en.md`
- `97e5a4f` chore(package): 产品标识改为 dsh-remote — package name, bundle id and cordis patch name only; internal
  identifiers (route prefix, virtual IDs, `__multihost*` fields, `dsh-multihost.json`) stay as upstream's, so don't
  align them or every upstream merge turns into a rework

## The codebase

For the plugin contract, code style, self-check loop and boundaries, follow upstream's `AGENTS.md`:

```sh
git show upstream/master:AGENTS.md
```

If this checkout has no upstream remote:

```sh
git remote add upstream https://github.com/observer130/dsh-multihost.git && git fetch upstream
```

Paths in that file (`/opt/dsh-desktop-linux-bin`, `/home/nwj/...`) belong to the Linux host — check per machine.
Host compatibility is declared in one place, `engines.dsh` in `package.json`, currently `^0.2.1-rc.1`.
