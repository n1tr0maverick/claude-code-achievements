# Claude Code achievements

![All 90 badges](assets/badges.png)

Track your Claude Code achievements, and share where you are with friends.

**[See all the badges and hear the chimes](https://n1tr0maverick.github.io/claude-code-achievements/)**

A quiet label by the prompt shows your level. Pass a milestone and it briefly says what you won, with a chime. Your past counts too: the first time it runs, it credits what you had already earned, dated to the day you earned it.

## Everything stays on your device

This mod never calls home. It has no server, no account, no analytics and no telemetry, and there is no network code in it.

- **It reads** the Claude Code transcripts already on your computer, to count things like commits and passing test runs.
- **It keeps** counts and dates, in `~/.claude`. Projects, skills, MCP servers and file types are kept only as one-way fingerprints, so each is counted once. Your prompts, code, commands and file paths are never saved.
- **It shares** only when you press Share on X. That opens X in your browser with your level, badge count and up to three totals, such as commits, filled in. Nothing is posted until you press Post. The picture comes from a page on GitHub that knows the level and nothing else about you.

You can check: this searches the code for anything that could reach the network, and finds nothing.

```
grep -rnE "http\.|fetch\(|WebSocket|XMLHttpRequest|sendBeacon" core hooks
```

## What you get

- **90 badges** in six categories: bronze, silver, gold and prism. 17 of them are secret.
- **One small label** at the right of the prompt's footer: your level, or what you just won until your next prompt. Click it on the desktop to open the case.
- **Three weekly goals**, each about three quarters of your usual week. New ones come every Monday.
- **A trophy case**: type `/achievements`.
- **Share on X**: one press opens X with the post written and a picture of your level on it.
- **A trophy page** with a picture card to save or paste: type `/achievements share`.

| Command | What it does |
| --- | --- |
| `/achievements` | Opens the trophy case |
| `/achievements share` | Opens your trophy page in the browser, and prints a version to paste |
| `/achievements x` | Opens X with a post about where you are, picture included |
| `/achievements mute`, `unmute` | Turns the chimes off or on |
| `/achievements pace calm` | Waits at least an hour between wins. `normal` waits ten minutes, `lively` doesn't wait |
| `/achievements rescan` | Looks through your transcripts again for anything missed |

Wins are told only when a turn ends. Those that land close together come as one, and each one in a day doubles the wait for the next. Gold and prism never wait.

## What it doesn't reward

Tokens, cost and hours. Weekends never break a streak. Runs nobody watches, such as `claude -p` in a script, earn nothing.

## Keeping your progress

A copy of your progress is in `~/.claude/achievements/profile.json`, so it survives a reinstall. Delete that folder after uninstalling to remove it.

## Install

At the prompt of a Claude Code terminal session, then answer `y` to add the marketplace and pick a scope:

```
/plugin install achievements --marketplace n1tr0maverick/claude-code-achievements
```

From a shell:

```
claude plugin install achievements --marketplace n1tr0maverick/claude-code-achievements
```

In the desktop app, click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `n1tr0maverick/claude-code-achievements`, then **Add plugin**.

The history scan is quickest with Node, Bun or Deno installed. Without one, it reads your most recent transcripts itself.

Needs Claude Code 2.1.345 or newer. Where there is no prompt footer, a win shows as a plain toast.

## Changing it

- `core/catalog.mjs` holds every badge and weekly goal. A new one needs a line there.
- `core/medals.mjs` draws the badges.
- `core/signals.mjs` decides what counts as a commit, a passing test run and so on.
- `tools/make-sounds.mjs` writes the chimes.
- `tools/make-pages.mjs` writes the website in `docs/`: the front page in `tools/home.mjs`, and a page and picture for each level.

Run the tests with `claude plugin test .`

## License

MIT. This is a personal project and isn't made by Anthropic.
