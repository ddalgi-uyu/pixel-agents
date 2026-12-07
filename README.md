<h1 align="center">
  <a href="https://github.com/pixel-agents-hq/pixel-agents/discussions">
    <img src="webview-ui/public/banner.png" alt="Pixel Agents" width="728">
  </a>
</h1>
<div align="center">

[![version](https://img.shields.io/endpoint?url=https%3A%2F%2Fgist.githubusercontent.com%2Fpablodelucca%2F3cd28398fa4a2c0a636e1d51d41aee39%2Fraw%2Fversion.json)](https://github.com/pixel-agents-hq/pixel-agents/releases)
[![marketplaces](https://img.shields.io/endpoint?url=https%3A%2F%2Fgist.githubusercontent.com%2Fpablodelucca%2F3cd28398fa4a2c0a636e1d51d41aee39%2Fraw%2Finstalls.json)](https://marketplace.visualstudio.com/items?itemName=pablodelucca.pixel-agents)
[![npm downloads](https://img.shields.io/endpoint?url=https%3A%2F%2Fgist.githubusercontent.com%2Fpablodelucca%2F3cd28398fa4a2c0a636e1d51d41aee39%2Fraw%2Fnpm-downloads.json)](https://www.npmjs.com/package/pixel-agents)
[![stars](https://img.shields.io/github/stars/pixel-agents-hq/pixel-agents?logo=github&color=0183ff&style=flat)](https://github.com/pixel-agents-hq/pixel-agents/stargazers)
[![license](https://img.shields.io/github/license/pixel-agents-hq/pixel-agents?color=0183ff&style=flat)](https://github.com/pixel-agents-hq/pixel-agents/blob/main/LICENSE)
[![discord](https://img.shields.io/badge/Discord-Join-5865F2?logo=discord&logoColor=white&style=flat)](https://discord.gg/Yk7jXebv9H)

</div>

<div align="center">
<a href="https://pixel-agents.com">🌐 Website</a> • <a href="https://marketplace.visualstudio.com/items?itemName=pablodelucca.pixel-agents">🛒 VS Code</a> • <a href="https://open-vsx.org/extension/pablodelucca/pixel-agents">🛒 Open VSX</a> • <a href="https://www.npmjs.com/package/pixel-agents">📦 npm</a> • <a href="https://discord.gg/Yk7jXebv9H">👾 Discord</a> • <a href="CONTRIBUTING.md">🤝 Contributing</a> • <a href="CHANGELOG.md">📋 Changelog</a>
</div>

<br/>

Pixel Agents turns the AI coding agents running in your terminals into animated pixel-art characters working in a tiny office. They walk to their desks, sit down, type when they're editing files, read when they're searching, and flag you visually when they're stuck waiting for input. The office is also where you run them: launch an agent into a project, pick its character, and see how much context it has left.

It ships in two forms from the same codebase:

- **Standalone CLI** — `npx pixel-agents` starts a local server and serves the same office as a browser app, useful for tmux, remote, and non-VS Code workflows.
- **VS Code extension** — [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=pablodelucca.pixel-agents) and [Open VSX](https://open-vsx.org/extension/pablodelucca/pixel-agents). Agents launch into VS Code terminals; characters render in the panel area.

Claude Code is supported today; Codex, Gemini, Cursor, and others are on the roadmap. Want to add support for your favourite CLI? Join our [Discord](https://discord.gg/Yk7jXebv9H) and let us know!

![Pixel Agents screenshot](webview-ui/public/office.png)

## Features

- **One agent, one character** — every agent terminal gets its own animated character
- **Multi-user office over your LAN** (this fork): everyone runs their own Claude Code on their own machine and joins one shared office. Pick your session, walk, sit, chat with emoji, and watch each agent's work on its desk monitor. [Jump to setup](#multi-user-office-share-one-office-with-your-friends-lan-)
- **Live activity tracking** — characters animate based on what the agent is actually doing (writing, reading, running commands). Sub-agents and teammates show up as their own characters
- **Notifications** — speech bubbles, plus optional chimes, when an agent needs input or permission or finishes its turn
- **Office layout editor** — design your office with floors, walls, furniture, and named Areas; layouts are saved across windows, export as JSON, and take external asset packs
- **Your own team** — design your agents: a wardrobe of bodies, hair, clothes and accessories, colour pickers, a pixel editor, and custom items. The pixel art is based on the amazing work of [JIK-A-4, Metro City](https://jik-a-4.itch.io/metrocity-free-topdown-character-pack).
- **In the browser and on your phone** — the standalone office launches agents into an embedded terminal. On a phone, via Tailscale, it can become an app with the office and the terminal a swipe apart
- **Recent conversations** — past sessions listed per Directory, resumed with one click as the character they had
- **Usage and context bars** — health bars for your plan limits, and one on every agent for the context it has left
- **Office radio** — procedural 8-bit background music with moods and shareable song codes

<p align="center">
  <img src="webview-ui/public/characters.png" alt="Pixel Agents characters" width="600" style="image-rendering: pixelated;">
</p>

## Requirements

- [Claude Code CLI](https://docs.anthropic.com/en/docs/claude-code) installed and configured
- **VS Code extension:** VS Code 1.105.0 or later
- **Standalone CLI:** Node.js 20 or later
- Windows, Linux, or macOS

## Getting Started

The VS Code extension and the standalone CLI can run side by side: both share the office layout but keep separate agents and settings.

### VS Code extension

1. Install Pixel Agents from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=pablodelucca.pixel-agents) or [Open VSX](https://open-vsx.org/extension/pablodelucca/pixel-agents).
2. Open the **Pixel Agents** panel beside the terminal.
3. Click **+** (bottom left) to open its drawer of **Directories**, then click one to launch Claude Code in it. The drawer is empty at first: turn on **Settings → Show Workspace Folders**, or add a folder with **+ Directory** (see [Directories](#directories) below).

To use Claude with `--dangerously-skip-permissions`, turn on **Settings → Skip Permissions**. It stays on for every agent launched from that host until you turn it off. Only use this when you accept the security implications.

Pixel Agents also detects Claude sessions started outside the extension. Turn on **Settings → Watch All Sessions** to include sessions from other workspaces.

### Standalone CLI

Run Pixel Agents from anywhere:

```bash
npx pixel-agents
```

The CLI prints a local URL. Click **+** to open the drawer of Directories: add one with **+ Directory**, or turn on **Settings → Show Start Directory** to list the folder you started in. Pick a Directory to launch Claude Code in the browser's embedded terminal (on a phone, tap the **+** card). Sessions started in your own terminal show up too. To install globally:

```bash
npm install --global pixel-agents
pixel-agents
```

Use a fixed address or port when needed:

```bash
pixel-agents --port 3100
pixel-agents --host 127.0.0.1 --port 3100
pixel-agents --no-terminal
pixel-agents --help
```

The printed URL carries a `?token=`. Without it you can watch the office in a sort of read-only mode: no agents can be launched, terminals are not shown, and layout and settings cannot be edited. The token is kept in `~/.pixel-agents/standalone-token`, so a bookmark keeps working if you also fix `--port`. Treat the URL as a secret: whoever holds it can do all of the above.

### On your phone, via Tailscale

1. Install [Tailscale](https://tailscale.com/download) on the computer running Pixel Agents and on your phone, both signed in to the same tailnet.
2. Start the server on a fixed port, allowing the computer's tailnet name:

   ```bash
   pixel-agents --port 3100 --allowed-host my-computer.my-tailnet.ts.net
   ```

3. Serve it to your tailnet over HTTPS:

   ```bash
   tailscale serve --bg 3100
   ```

4. On your phone, open `https://my-computer.my-tailnet.ts.net/?token=…` (the `?token=` from the URL the CLI printed) and add it to the home screen. The fixed port keeps that shortcut working across restarts.

Only devices on your tailnet can reach it.

## Multi-user office: share one office with your friends (LAN) ✨

> Added in this fork. Everyone runs their **own** Claude Code on their **own** machine, and every session appears as a character in one shared office. **What everyone with the token can see:** for friends' sessions, what each tool was given (the file, command or URL) and whatever they say in the chat. For the **host's** sessions, more: the office reads the host's transcripts, so the host's desk monitors show file contents, command output, and the start of the host's prompts and Claude's replies. Keep anything private in a session on a machine that isn't hosting.

```
 friend A (claude) ──hook──┐
 friend B (claude) ──hook──┼──►  host: office server :3100  ◄── browsers (anyone on the LAN)
 host     (claude) ──hook──┘
```

### 1. Host: start the shared office

Pick one machine that stays on, on the same Wi-Fi/LAN as everyone else. You need git, Node 20+ and Python 3.

```bash
git clone https://github.com/ddalgi-uyu/pixel-agents.git
cd pixel-agents
bash tools/start-office.sh          # PORT=3200 bash tools/start-office.sh for another port
```

The script builds on first run, turns on **Watch All Sessions** so friends' agents are allowed in, starts the server on your LAN IP, and prints:

```
Open it:   http://192.168.x.x:3100/?token=…

Give friends these two lines (privately — the token grants full control):
  PIXEL_AGENTS_OFFICE=http://192.168.x.x:3100
  PIXEL_AGENTS_OFFICE_TOKEN=…
```

Send those two lines to each friend. Re-run the script any time to restart. A restart clears who has claimed which character; each browser re-claims on reload.

**One token for everyone.** There are no per-friend tokens: every friend gets the same two lines, and the token stays the same across restarts, so links keep working. Anyone holding it can join, so treat it like a shared Wi-Fi password.

> ⚠️ **The token is a password for the host machine.** Send it only to people you trust, over a private channel, and never commit or post it. Only run the office on a network you trust (not public Wi-Fi).
>
> To lock everyone out (it leaked, or someone shouldn't have it any more), make a new one. Every old link and token stops working, and you send the new lines to the friends who should stay:
>
> ```bash
> bash tools/start-office.sh --rotate-token
> ```

**Firewall:** friends must be able to reach port 3100 on your machine. On Ubuntu with `ufw` on: `sudo ufw allow 3100/tcp`. On macOS, allow incoming connections for `node` when asked. On Windows, allow Node.js on private networks when asked.

In Claude Code, opened in this repo, you can also type `/start-office` and Claude runs the script for you.

**Day to day (host):**

| To                                | Run                                                                                                              |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| See if the office is running      | `curl http://127.0.0.1:3100/api/health` (prints `{"status":"ok",…}`)                                             |
| Get the token again               | `cat ~/.pixel-agents/standalone-token`                                                                           |
| Restart (also after an IP change) | `bash tools/start-office.sh`                                                                                     |
| Stop                              | `pkill -f dist/cli.js`                                                                                           |
| Read the log                      | `tail -f office.log` (emptied on every start)                                                                    |
| Update to the latest code         | `git pull && npm install && npm run asyncapi:generate && node esbuild.js && npm run build:webview`, then restart |

Open tabs reload themselves when the office restarts on a newer build.

**Show your own screen on your character (optional):** needs Python 3, plus `ffmpeg` on Linux or `pip install pillow` on Windows/macOS.

```bash
PIXEL_AGENTS_OFFICE=http://127.0.0.1:3100 PIXEL_AGENTS_OFFICE_TOKEN="$(cat ~/.pixel-agents/standalone-token)" \
  python3 tools/pixel_screen_capture.py
```

### 2. Friends: join the office

Each friend needs git, Node 20+ and Claude Code on their own machine, on the same network as the host. Do this once:

**a. Check you can reach the host.** This should print `{"status":"ok",…}`. If it doesn't, see Troubleshooting before going on.

```bash
curl http://<host-lan-ip>:3100/api/health
```

**b. Get this fork and build it.**

```bash
git clone https://github.com/ddalgi-uyu/pixel-agents.git
cd pixel-agents
npm install && npm run asyncapi:generate && node esbuild.js && npm run build:webview
```

Use this fork rather than `npx pixel-agents`: the hook from the npm package doesn't know how to report to a remote office.

**c. Install the hook.** Start a local office once:

```bash
node dist/cli.js
```

Open the `http://localhost:…/?token=…` link it prints. The welcome tour asks to install hooks: agree. Then stop it with Ctrl+C. The hook stays installed and reports to the host from now on; you don't need to keep this local office running.

**d. Point your Claude Code at the host.** Put the two lines from the host in your shell profile so every terminal has them.

macOS / Linux (`~/.zshrc` or `~/.bashrc`):

```bash
export PIXEL_AGENTS_OFFICE="http://<host-lan-ip>:3100"
export PIXEL_AGENTS_OFFICE_TOKEN="<token from the host>"
```

Windows (PowerShell, once):

```powershell
setx PIXEL_AGENTS_OFFICE "http://<host-lan-ip>:3100"
setx PIXEL_AGENTS_OFFICE_TOKEN "<token from the host>"
```

**e. Start Claude Code.** Open a **new** terminal (so it picks up the variables) and run `claude` as usual. Your session joins the host's office, labelled with your computer's name, once Claude starts using a tool (send it any prompt that reads or edits something).

**Shortcut:** paste this into your own Claude Code and let it do steps a–d:

```text
Set me up to join a shared Pixel Agents office, following the "Multi-user office" section of
https://github.com/ddalgi-uyu/pixel-agents/blob/main/README.md
  PIXEL_AGENTS_OFFICE=<office URL from my host>
  PIXEL_AGENTS_OFFICE_TOKEN=<token from my host>
Check I can reach the host, clone and build the fork, start the local office and give me its
link so I can approve the hook, then add both variables to my shell profile and tell me to
open a new terminal and run `claude`.
```

### 3. Get in: open the office in a browser

Everyone (host and friends) opens `http://<host-lan-ip>:3100/?token=<token>` in a browser. Phones work too.

1. **Who are you?** Pick your character. The list only offers Claude Code sessions that are running right now; several sessions in the same folder are numbered. Type the name you want shown above your head. The browser remembers your choice.
2. **Walk:** click any floor tile and your character walks there.
3. **Sit:** click a chair (or the tile just above it) to walk over and sit down.
4. **Talk:** type in the chat box at the bottom and press Enter. A speech bubble pops over your character. 😊 opens the emoji picker.
5. **Several sessions? Your character follows the busy one.** With **Follow my busiest session** ticked in the picker (on by default), when the session you picked is resting and another of your sessions on the same computer starts working, your character moves to that one. It keeps its spot, chair and look, so it always shows what you're busy with. While a session is working, its character stays at its desk and doesn't wander. Untick the box to stay on the session you picked.
6. **Change who you are:** the **Me** button next to **Settings** in the bottom toolbar reopens the picker, so you can switch session or rename yourself. On a phone it's the **Edit** button next to the chat box.
7. **Language:** switch between English and 中文 in the top bar. The usage bars are there too.

### What you see in the office

- **Name and usage on one row** above each character.
- **Desk monitors show each agent's work:** the file it is editing or reading, the command it runs and its output, the page it fetches. Between tasks the monitor shows the session's terminal log. Only monitors facing you show this. Click a monitor to read it full size.
- **Nobody's real screen is shown.** The monitor is built from the agent's own activity, never from a screen capture. It is sent only to browsers that opened the office with the token.
- Characters animate as their agents work (typing, reading, waiting for you).

**Everyone sees the same office, like a multiplayer game.** Your browser moves your character: where you click, where it wanders, when it sits and stands. Every other browser follows those moves, so all of you see it in the same place. While your tab is closed, your character sits at its desk when your agent works and doesn't wander, the same in every browser. Pets are shared too: one browser leads them (where they wander, whom they follow) and the others follow, and the lead passes on when that browser closes. Someone who joins later sees everyone, pets included, where they are now.

Known limit: friends' desks show what each tool was asked to do (file, command, URL) but not command output, because only the host can read its own transcripts.

### Say something from the terminal (optional)

```bash
python3 tools/say.py "shipping the demo, back in 20!"
python3 tools/say.py ""      # clear it
```

### Reference

| Env var                     | Used by                 | Meaning                                                      |
| --------------------------- | ----------------------- | ------------------------------------------------------------ |
| `PIXEL_AGENTS_OFFICE`       | hook, say               | The host office URL, e.g. `http://192.168.31.191:3100`       |
| `PIXEL_AGENTS_OFFICE_TOKEN` | hook, say               | The host server's token                                      |
| `PIXEL_AGENTS_SESSION`      | say                     | Claude session id to speak as (default: your newest session) |
| `PORT`                      | `tools/start-office.sh` | Office port (default 3100)                                   |

| Endpoint                            | Purpose                            |
| ----------------------------------- | ---------------------------------- |
| `POST /api/say` `{sessionId, text}` | Custom speech bubble (Bearer auth) |

### Troubleshooting

- **The script says "Server didn't come up".** Read `office.log`. Another program may hold port 3100: try `PORT=3200 bash tools/start-office.sh`.
- **The host's IP changed** (new Wi-Fi, new lease). Re-run `bash tools/start-office.sh` and send friends the new `PIXEL_AGENTS_OFFICE` line.
- **`curl …/api/health` fails or hangs.** You're not reaching the host. Check you're on the same network (not a guest Wi-Fi, which often keeps devices apart), the IP is right, the host's office is running, and the host's firewall allows port 3100.
- **My character doesn't appear.** In the terminal running `claude`, check `echo $PIXEL_AGENTS_OFFICE` prints the host URL (PowerShell: `echo $env:PIXEL_AGENTS_OFFICE`). Open a new terminal after setting the variables, and restart `claude`. Make sure step c installed the hook: `~/.pixel-agents/hooks/claude-hook.js` should exist. Your character appears after Claude's first tool call, not at startup.
- **My session isn't in the "Who are you?" list.** Only sessions that are running right now are listed. Start `claude`, send it a prompt, then reopen the picker with **Me**.
- **The office won't connect or shows no one.** The URL needs `?token=…`. If the host rotated the token, ask for the new lines.
- **The host restarted and I'm a stranger again.** Reload the page; your browser re-claims your character.

## Customizing the Office

### Layout

Click **Layout** to edit the office: paint floors, walls and carpets, place and recolour furniture, add pets you can click on, and paint named **Areas** that a Directory's agents prefer to sit in. Layouts can be exported and imported as JSON.

### Office assets

Use **Settings → Add Asset Directory** to load external characters, pets, and furniture. See [docs/external-assets.md](docs/external-assets.md) for furniture directory structure and manifest details. The visual asset manager at `scripts/asset-manager.html` helps create furniture manifests.

### Directories

A Directory is a folder you launch agents into. Click **+** to open the drawer, then **+ Directory** to add one: a name, a path (suggested from your past Claude Code sessions), and optionally the Areas its agents should sit in and the characters they wear by default. The pencil on a row you added edits or deletes it; on a phone, long-press the row.

Your workspace folders (VS Code) or the directory the CLI started in (standalone) are listed too once you turn on **Settings → Show Workspace Folders** or **Show Start Directory**.

### Characters

Open the roster from the arrow beside **+** and press a character's pencil (or **+ New**) to open the **Characters** view. Dress a character from the wardrobe tabs, recolour any piece, and touch up pixels in the editor; a piece you redraw can be saved as a custom item for the rest of the cast. Nothing changes in the office until you press **Save**. Characters export as a PNG or a config file, and the whole roster as a zip.

Picking a character in the roster and then a Directory launches an agent as that character. In a Directory's settings you can also list its default characters, so its agents are recognisable at a glance.

## Where This Is Going

The vision is to play a game and build a product. Two goals follow from it: to build a familiar, intuitive interface for running and orchestrating a lot of agents; and to make the hours you spend doing it feel less like administration and more like play.

Three things get there, and they are happening in parallel, not in sequence:

- **Actually a game.** Scores for whatever you care about. Furniture that _does_ things. Offices you open like save files, one per project.
- **Expand the orchestration frontier.** Embedded orchestration. Form a team by dragging a box around them. Hand work between agents. Point them at a board and let them pick up tasks themselves.
- **Everywhere, with everything.** Today it's Claude Code in VS Code or the browser. It should be whatever agent you run, wherever you work. A new CLI is a subdirectory, not a rewrite — this is where help is most useful right now.

Most of this is still ahead. See [Issues](https://github.com/pixel-agents-hq/pixel-agents/issues) and [Discussions](https://github.com/pixel-agents-hq/pixel-agents/discussions) for what's open, and [CONTRIBUTING.md](CONTRIBUTING.md) to jump in.

## How It Works

Pixel Agents uses two Claude Code detection paths:

- **Hooks mode** (default) — a hook script receives Claude events such as `SessionStart`, `PreToolUse`, `PermissionRequest`, and `Stop`. It discovers active Pixel Agents servers and sends authenticated events to each one.
- **Heuristic mode** (fallback) — when hooks are unavailable, the runtime infers agent status by scanning Claude's JSONL session transcripts under `~/.claude/projects/`. Transcripts are also read in hooks mode for details not present in an event.

Pixel Agents does not modify Claude Code. Its hook configuration and persistent data live under `~/.claude/` and `~/.pixel-agents/` respectively. The usage bars are opt-in (**Settings → Usage Bars**): Claude Code reports plan limits only to its status line, so turning them on wraps your `statusLine` command in `~/.claude/settings.json` (yours keeps running unchanged), and turning them off restores it.

## Development

To build from source, run the tests, or add support for another agent CLI, see [CONTRIBUTING.md](CONTRIBUTING.md). It covers setup, the project structure, how an event reaches the office, the asset format, and the hosted test reports. The end-to-end suite is described in [e2e/README.md](e2e/README.md).

## Troubleshooting

- **Standalone will not start:** verify Node.js 20+, omit `--port` to choose a free port, or select another fixed port.
- **An agent is missing:** confirm **Settings → Instant Detection (Hooks)** is on and that the session belongs to the current workspace. Enable **Watch All Sessions** if needed.
- **The UI looks disconnected:** open **Settings → Debug View** to inspect the server connection, transcript path, and latest agent data.
- **Extension and standalone are both running:** this is supported. Current versions create separate files under `~/.pixel-agents/servers/`; stopping one does not remove the other.

Still stuck? Ask in [Discord](https://discord.gg/Yk7jXebv9H) or open an [issue](https://github.com/pixel-agents-hq/pixel-agents/issues).

## Community & Contributing

Join the [Discord](https://discord.gg/Yk7jXebv9H) to chat with other users and follow development. Use [Issues](https://github.com/pixel-agents-hq/pixel-agents/issues) to report bugs or request features, and [Discussions](https://github.com/pixel-agents-hq/pixel-agents/discussions) for questions and ideas.

See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request and read our [Code of Conduct](CODE_OF_CONDUCT.md) before participating.

## Supporting the Project

<a href="https://github.com/sponsors/pablodelucca">
  <img src="https://img.shields.io/badge/Sponsor-GitHub-ea4aaa?logo=github" alt="GitHub Sponsors">
</a>
<a href="https://ko-fi.com/pablodelucca">
  <img src="https://img.shields.io/badge/Support-Ko--fi-ff5e5b?logo=ko-fi" alt="Ko-fi">
</a>

## Star History

<a href="https://www.star-history.com/?repos=pixel-agents-hq%2Fpixel-agents&type=date&legend=bottom-right">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=pixel-agents-hq/pixel-agents&type=date&theme=dark&legend=bottom-right&sealed_token=Vn3YGMuZ_HFZAf56zIUQGCBJDYtDq38sOReKlcxWklxR_ilwVLynb7CPraf5uPhnAU7fwHXXoO88tzLkq9tpEYIExl4N8tcXOmu0ehAXPu5DdXNwjixYsxb00LSfeJ25f_jLkcZcTpRKLKYOb9p4_dR1jjAyrWDs7aicdbqejaDtLcVyj-oSoKkBfrS5" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=pixel-agents-hq/pixel-agents&type=date&legend=bottom-right&sealed_token=Vn3YGMuZ_HFZAf56zIUQGCBJDYtDq38sOReKlcxWklxR_ilwVLynb7CPraf5uPhnAU7fwHXXoO88tzLkq9tpEYIExl4N8tcXOmu0ehAXPu5DdXNwjixYsxb00LSfeJ25f_jLkcZcTpRKLKYOb9p4_dR1jjAyrWDs7aicdbqejaDtLcVyj-oSoKkBfrS5" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=pixel-agents-hq/pixel-agents&type=date&legend=bottom-right&sealed_token=Vn3YGMuZ_HFZAf56zIUQGCBJDYtDq38sOReKlcxWklxR_ilwVLynb7CPraf5uPhnAU7fwHXXoO88tzLkq9tpEYIExl4N8tcXOmu0ehAXPu5DdXNwjixYsxb00LSfeJ25f_jLkcZcTpRKLKYOb9p4_dR1jjAyrWDs7aicdbqejaDtLcVyj-oSoKkBfrS5" />
 </picture>
</a>

## License

Pixel Agents is available under the [MIT License](LICENSE).
