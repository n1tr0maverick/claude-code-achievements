# Claude Code achievements

![All the badges](assets/badges.png)

Badges for what you do in Claude Code, a quiet level by the prompt, and a chime when you pass a milestone.

**[See it](https://n1tr0maverick.github.io/claude-code-achievements/)**

## Install

In a Claude Code terminal session:

```
/plugin install achievements --marketplace n1tr0maverick/claude-code-achievements
```

In the desktop app: **+** → **Plugins** → **Add marketplace** → `n1tr0maverick/claude-code-achievements`.

Needs Claude Code 2.1.345 or newer.

## Use

| Command | |
| --- | --- |
| `/achievements` | Your badges, level and weekly goals |
| `/achievements x` | Share your level on X |
| `/achievements share` | A page with a picture card to save |
| `/achievements readme` | Your card on your GitHub profile, kept up to date (`readme off` stops it) |
| `/achievements sound arcade` | How a win sounds: `bells`, `marimba`, `arcade`, `minimal` or `off` |
| `/achievements pace calm` | Fewer interruptions (`normal`, `lively`) |
| `/achievements rescan` | Look through old transcripts again |

## Everything stays on your device

It never calls home: no server, no account, no analytics, no network code. It reads your Claude Code transcripts to count things, keeps counts and dates in `~/.claude/achievements`, and never saves prompts, code or paths. Sharing on X sends only what you post. Add to GitHub sends only your card, to your own profile, with the GitHub CLI.

Check for yourself:

```
grep -rnE "http\.|fetch\(|WebSocket|XMLHttpRequest|sendBeacon" core hooks
```

## Changing it

Badges and weekly goals are in `core/catalog.mjs`, what counts is in `core/signals.mjs`, and the website is built by `tools/make-pages.mjs`. Run the tests with `claude plugin test .`

MIT license. Not made by Anthropic.
