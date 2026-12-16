import { describe, expect, test } from 'claude-code/testing'

import { CATALOG, CATEGORIES, GOALS, TIERS } from '../core/catalog.mjs'
import { apply, closest, dateOf, goalProgress, levelOf, newStats, pointsOf, settle, valueOf } from '../core/engine.mjs'
import { newHistory } from '../core/history.mjs'
import { medal } from '../core/medals.mjs'
import { commandEvent, commandsOf, isGreen, newContext, promptEvent, toolEvent, turnEvent } from '../core/signals.mjs'

const at = (month: number, day: number, hour = 10, minute = 0) => new Date(2026, month - 1, day, hour, minute).getTime()
const say = (t: number, text = 'fix the login page') => promptEvent(newContext(), { t, text, cwd: '/w/app' })

function bash(command: string, more: { isOk?: boolean; output?: string; t?: number; ctx?: ReturnType<typeof newContext> } = {}) {
  const { isOk = true, output = '', t = at(9, 8), ctx = newContext() } = more

  return toolEvent(ctx, { t, name: 'Bash', input: { command }, isOk, output })?.add ?? {}
}

describe('the catalog', () => {
  test('every id is its own, and every medal can be struck', () => {
    expect(new Set(CATALOG.map(one => one.id)).size).toBe(CATALOG.length)
    for (const one of CATALOG) {
      expect(one.category in CATEGORIES).toBe(true)
      expect(one.tier in TIERS).toBe(true)
      for (const isEarned of [true, false]) {
        const drawn = medal(one.id, { isEarned })
        expect(drawn).not.toContain('undefined')
        expect(drawn).not.toContain('NaN')
      }
    }
  })

  test('a ladder climbs: a later rung of one metric is never a lesser metal', () => {
    const last: Record<string, { goal: number; rank: number }> = {}
    for (const one of CATALOG.filter(one => !one.isSecret)) {
      const before = last[one.metric]
      const rank = TIERS[one.tier].rank
      if (before !== undefined && one.goal > before.goal) expect(rank >= before.rank).toBe(true)
      last[one.metric] = { goal: one.goal, rank }
    }
  })
})

describe('reading a command line', () => {
  test('a commit counts however it is wrapped, and not when it is only quoted', () => {
    expect(bash('git commit -m "x"').commits).toBe(1)
    expect(bash('cd app && git add -A && git -c user.name=a commit -m "a && b"').commits).toBe(1)
    expect(bash('git -C /w/app commit -qm x').commits).toBe(1)
    expect(bash(`git commit -m "$(cat <<'EOF'\nfix: git push --force docs\nEOF\n)"`)).toEqual({ commits: 1 })
    expect(bash('echo "git commit"').commits).toBeUndefined()
    expect(bash('git commit --amend --no-edit').commits).toBeUndefined()
    expect(bash('git commit -m x', { isOk: false }).commits).toBeUndefined()
    expect(bash('git log --grep commit').commits).toBeUndefined()
  })

  test('pushes, pull requests and deploys', () => {
    expect(bash('git push --force-with-lease origin x').force).toBe(1)
    expect(bash('git push -u origin feature-f').force).toBeUndefined()
    expect(bash('gh pr create --title "x" --body "y"').prs).toBe(1)
    expect(bash('gh pr view 4').prs).toBeUndefined()
    expect(bash('npx vercel deploy --prod').deploys).toBe(1)
    expect(bash('vercel --prod').deploys).toBe(1)
    expect(bash('vercel env ls').deploys).toBeUndefined()
    expect(bash('npm publish').deploys).toBe(1)
    expect(bash('npx --yes wrangler@4.156.1 deploy 2>&1 | tail -3').deploys).toBe(1)
    expect(bash('npx --yes wrangler@4.156.1 deploy --dry-run').deploys).toBeUndefined()
    expect(bash('vercel ls my-app --prod').deploys).toBeUndefined()
  })

  test('the command inside a loop, a condition or a wrapper', () => {
    expect(bash('for b in a b; do git push --force-with-lease origin $b; done').force).toBe(1)
    expect(bash('if git push; then echo ok; fi', { t: at(9, 11, 18) }).friday).toBe(1)
    expect(bash('CI=1 timeout 60 npm test').greens).toBe(1)
    expect(bash('NODE_ENV=test DATABASE_URL= node --test tests/a.test.js').greens).toBe(1)
    expect(bash('npx -y playwright@1.50 test').greens).toBe(1)
    expect(bash('uv run pytest -q').greens).toBe(1)
  })

  test('Friday after five is its own kind of brave', () => {
    expect(bash('git push', { t: at(9, 11, 18) }).friday).toBe(1)
    expect(bash('git push', { t: at(9, 11, 16) }).friday).toBeUndefined()
    expect(bash('git push', { t: at(9, 10, 18) }).friday).toBeUndefined()
  })

  test('a heredoc and a quoted string are not commands', () => {
    expect(commandsOf(`cat > x.sh <<EOF\nnpm test\nEOF\nls`)).toEqual(['cat > x.sh', 'ls'])
  })

  test('green, red, and back to green', () => {
    const ctx = newContext()
    expect(bash('npm test', { ctx, output: '12 passed, 0 failed' })).toEqual({ greens: 1 })
    expect(bash('npm test', { ctx, isOk: false })).toEqual({})
    expect(bash('npm test -- --watch=false', { ctx, output: '3 failed, 9 passed' })).toEqual({})
    expect(bash('pnpm run test:unit', { ctx, output: '12 passed' })).toEqual({ greens: 1, comebacks: 1 })
    expect(bash('npx vitest run', { ctx })).toEqual({ greens: 1 })
    expect(bash('npm test', { ctx, output: '> app@1 test\n> run || echo 1 failed\n\n3 passed' })).toEqual({ greens: 1 })
    expect(bash('cat test.txt', { ctx })).toEqual({})
  })
})

describe('how a test run went', () => {
  const went = (output: string, isOk = true) => isGreen(isOk, output)

  test('each runner says it its own way', () => {
    for (const red of ['ℹ pass 4\nℹ fail 1', ' 1 fail\n 9 pass', 'Tests: 2 failed, 5 passed', 'Failures: 3', 'FAIL src/a.test.ts', 'not ok 2 - x', 'test result: FAILED. 1 passed']) {
      expect([red, went(red)]).toEqual([red, false])
    }
    for (const green of ['ℹ pass 4\nℹ fail 0', '0 fail\n9 pass', 'Passed: 12\nFailed: 0\n3 suites', 'ok 1 - x', 'test result: ok. 5 passed; 0 failed', '12 passed']) {
      expect([green, went(green)]).toEqual([green, true])
    }
  })

  test('one only started in the background is no result', () => {
    const event = toolEvent(newContext(), { t: at(9, 8), name: 'Bash', input: { command: 'npm test', run_in_background: true }, isOk: true })
    expect(event?.add).toEqual({ background: 1 })
  })
})

describe('what a prompt says of a project and a turn', () => {
  const projects = (ctx: ReturnType<typeof newContext>, cwd: string) => Object.values(promptEvent(ctx, { t: at(9, 8), text: 'go', cwd }).put ?? {}).flat()

  test('a project is where the session began, whatever folder it moves to', () => {
    const ctx = newContext()
    expect(projects(ctx, '/w/app')).toEqual(projects(ctx, '/w/app/src'))
    expect(projects(newContext(), '/w/app/.claude/worktrees/x')).toEqual(projects(newContext(), '/w/app'))
    expect(projects(newContext(), '/tmp/x')).toEqual([])
  })

  test('one typed over a running turn does not start it again', () => {
    const ctx = newContext()
    promptEvent(ctx, { t: at(9, 8, 10), text: 'go' })
    for (let i = 1; i <= 42; i++) toolEvent(ctx, { t: at(9, 8, 10, i * 2), name: 'Read', input: {}, isOk: true })
    promptEvent(ctx, { t: at(9, 8, 11, 25), text: 'also this', isMidTurn: true })
    expect(turnEvent(ctx, { t: at(9, 8, 11, 26), isAborted: false })).toMatchObject({ add: { fortyTwo: 1 }, max: { turnMinutes: 86 } })
  })

  test('a typed skill is a prompt, and a built-in is not', () => {
    expect(commandEvent(newContext(), { t: 1, name: 'deep-research' })?.add).toEqual({ prompts: 1 })
    expect(commandEvent(newContext(), { t: 1, name: 'code-review' })?.add).toEqual({ prompts: 1, reviews: 1 })
    expect(commandEvent(newContext(), { t: 1, name: 'preview' })?.add).toEqual({ prompts: 1 })
    expect(commandEvent(newContext(), { t: 1, name: 'model' })).toBeUndefined()
  })

  test('no name it keeps can be read back', () => {
    const ctx = newContext()
    const events = [
      commandEvent(ctx, { t: 1, name: 'clients/acme:deploy' }),
      toolEvent(ctx, { t: 1, name: 'Skill', input: { skill: 'clients/acme:deploy' }, isOk: true }),
      toolEvent(ctx, { t: 1, name: 'mcp__acme-crm__get', input: {}, isOk: true }),
      toolEvent(ctx, { t: 1, name: 'Edit', input: { file_path: '/w/notes.acme' }, isOk: true }),
      promptEvent(ctx, { t: 1, text: 'acme', cwd: '/w/acme' }),
    ]
    expect(JSON.stringify(events)).not.toContain('acme')
  })
})

describe('the newer counts', () => {
  test('merges, reviews, releases, checks, builds, migrations and containers', () => {
    expect(bash('gh pr merge 12 --squash').merges).toBe(1)
    expect(bash('gh pr review 3 --approve').peerReviews).toBe(1)
    expect(bash('git tag v1.2.0').releases).toBe(1)
    expect(bash('git tag -l').releases).toBeUndefined()
    expect(bash('git tag -n m5').releases).toBeUndefined()
    expect(bash('git tag -a v2.0.0 -m "Two"').releases).toBe(1)
    expect(bash('npx tsc --noEmit').checks).toBe(1)
    expect(bash('tsc --watch').checks).toBeUndefined()
    expect(bash('npm run lint', { isOk: false }).checks).toBeUndefined()
    expect(bash('cargo build --release').builds).toBe(1)
    expect(bash('xcodebuild -version').builds).toBeUndefined()
    expect(bash('python manage.py migrate').migrations).toBe(1)
    expect(bash('docker compose up -d').containers).toBe(1)
    expect(bash('rm -rf node_modules && npm ci').freshStarts).toBe(1)
  })

  test('the most tests one run passed', () => {
    const most = (output: string) => toolEvent(newContext(), { t: 1, name: 'Bash', input: { command: 'npm test' }, isOk: true, output })?.max
    expect(most('Tests: 1,234 passed, 1,234 total')).toEqual({ testsInRun: 1234 })
    expect(most('ℹ pass 87\nℹ fail 0')).toEqual({ testsInRun: 87 })
    expect(most('ok')).toEqual({})
  })

  test('tests written, lines deleted, and files touched in one turn', () => {
    const ctx = newContext()
    promptEvent(ctx, { t: 1, text: 'tidy up' })
    const edit = (file_path: string, old_string = 'a', new_string = 'a') =>
      toolEvent(ctx, { t: 2, name: 'Edit', input: { file_path, old_string, new_string }, isOk: true })
    expect(edit('/w/src/login.test.ts')?.add?.testEdits).toBe(1)
    expect(edit('/w/tests/test_login.py')?.add?.testEdits).toBe(1)
    expect(edit('/w/src/login.ts')?.add?.testEdits).toBeUndefined()
    expect(edit('/w/src/a.ts', 'a\nb\nc', 'a')?.add?.linesRemoved).toBe(2)
    expect(edit('/w/src/b.ts', 'a', 'a\nb')?.add?.linesRemoved).toBeUndefined()
    expect(edit('/w/src/c.ts')?.max).toEqual({ filesInTurn: 6 })
  })

  test('skills, agents, hooks and mods of your own', () => {
    const write = (file_path: string, content = '') => toolEvent(newContext(), { t: 1, name: 'Write', input: { file_path, content }, isOk: true })
    expect(write('/w/.claude/skills/deploy/SKILL.md')?.put?.skillsMade?.length).toBe(1)
    expect(write('/h/.claude/agents/reviewer.md')?.put?.agentsMade?.length).toBe(1)
    expect(write('/h/.claude/settings.json', '{ "hooks": {} }')?.add?.hooksMade).toBe(1)
    expect(write('/w/mod/.claude-plugin/plugin.json')?.put?.modsMade?.length).toBe(1)
  })

  test('a commit inside five minutes of starting, after an edit and a green test', () => {
    const ctx = newContext()
    promptEvent(ctx, { t: at(9, 8, 10), text: 'quick fix' })
    toolEvent(ctx, { t: at(9, 8, 10, 1), name: 'Edit', input: { file_path: '/w/a.ts' }, isOk: true })
    bash('npm test', { ctx, t: at(9, 8, 10, 2) })
    expect(bash('git commit -m x', { ctx, t: at(9, 8, 10, 4) }).speedrun).toBe(1)
  })
})

describe('days and streaks', () => {
  test('a day counted late still joins its streak', () => {
    const stats = newStats()
    for (const day of [7, 8, 9, 10, 14, 11]) apply(stats, say(at(9, day)))
    expect(stats.n).toMatchObject({ streak: 6, bestStreak: 6 })
    expect(stats.week.monday).toBe('2026-09-14')
  })

  test('commits are tallied by their own day', () => {
    const stats = newStats()
    apply(stats, say(at(9, 7)))
    for (const day of [7, 8, 9, 10]) apply(stats, { t: at(9, day, 23), add: { commits: 3 } })
    expect(stats.n.bestDayCommits).toBe(3)
  })

  test('a weekend off keeps a streak; a weekday off ends it', () => {
    const stats = newStats()
    // Monday September 7 to Friday 11, then Monday 14, then Wednesday 16.
    for (const day of [7, 8, 9, 10, 11, 14]) apply(stats, say(at(9, day)))
    expect(stats.n.streak).toBe(6)
    apply(stats, say(at(9, 16)))
    expect(stats.n.streak).toBe(1)
    expect(stats.n.bestStreak).toBe(6)
    expect(valueOf(stats, 'days')).toBe(7)
  })

  test('work left running overnight is no visit', () => {
    const stats = newStats()
    apply(stats, say(at(9, 7, 23)))
    apply(stats, { t: at(9, 8, 3), add: { edits: 1 } })
    expect(valueOf(stats, 'days')).toBe(1)
  })

  test('a streak crosses the hour the clocks change', () => {
    const stats = newStats()
    for (let day = 1; day <= 31; day++) apply(stats, say(at(3, day)))
    expect(stats.n.streak).toBe(22)
  })
})

describe('weekly goals', () => {
  test('three come with the first prompt, and new ones each Monday', () => {
    const stats = newStats()
    for (const { metric } of GOALS.flat()) stats.n[metric] = 1
    apply(stats, say(at(9, 9)))
    expect(stats.week.monday).toBe('2026-09-07')
    expect(stats.week.goals.length).toBe(GOALS.length)
    const first = stats.week.goals.map(goal => goal.metric)
    apply(stats, say(at(9, 14)))
    expect(stats.week.monday).toBe('2026-09-14')
    for (const goal of stats.week.goals) expect(first).not.toContain(goal.metric)
  })

  test('a goal counts from its own Monday and is won once', () => {
    const stats = newStats()
    apply(stats, say(at(9, 7)))
    const goal = { metric: 'commits', goal: 3, text: 'Make 3 commits', doneAt: 0 }
    stats.n.commits = 50
    stats.week.goals = [goal]
    stats.week.base.commits = 50
    apply(stats, { t: at(9, 7, 11), add: { commits: 2 } })
    expect(settle(stats, {}, at(9, 7, 11)).goals.length).toBe(0)
    apply(stats, { t: at(9, 7, 12), add: { commits: 1 } })
    expect(settle(stats, {}, at(9, 7, 12)).goals.length).toBe(1)
    expect(stats.n.perfectWeeks).toBe(1)
    expect(settle(stats, {}, at(9, 7, 13)).goals.length).toBe(0)
  })
})

describe('goals fit the person', () => {
  /** Twelve weeks of `week`, answering every goal set. */
  function live(week: (stats: ReturnType<typeof newStats>, monday: number) => void) {
    const stats = newStats()
    const goals = []
    for (let i = 0; i < 12; i++) {
      week(stats, at(1, 5) + i * 7 * 86400000)
      goals.push(...stats.week.goals.map(goal => ({ ...goal, left: goalProgress(stats, goal) })))
    }

    return goals
  }

  test('someone who never uses git is never asked for a commit', () => {
    const goals = live((stats, monday) => apply(stats, { ...say(monday), add: { prompts: 1, edits: 6 } }))
    expect(goals.some(goal => ['commits', 'prs', 'greens', 'fullSend', 'worktrees'].includes(goal.metric))).toBe(false)
  })

  test('no one is asked to show up on more days than are left', () => {
    for (let day = 7; day <= 13; day++) {
      for (let week = 0; week < 30; week++) {
        const stats = newStats()
        apply(stats, say(at(9, day + week * 7)))
        const goal = stats.week.goals.find(goal => goal.metric === 'days')
        if (goal !== undefined) expect(goal.goal <= 14 - day).toBe(true)
      }
    }
  })

  test('a goal is three quarters of the usual week', () => {
    const goals = live((stats, monday) => apply(stats, { ...say(monday), add: { prompts: 1, commits: 40, greens: 20 } }))
    const commits = goals.filter(goal => goal.metric === 'commits').at(-1)
    expect(commits?.goal).toBe(30)
    expect(commits?.left.part).toBe(1)
  })
})

describe('earning', () => {
  test('an achievement is earned once, and dated', () => {
    const stats = newStats()
    const unlocked = {}
    apply(stats, say(at(9, 7)))
    expect(settle(stats, unlocked, at(9, 7)).achievements).toEqual(['first-prompt'])
    apply(stats, say(at(9, 7, 11)))
    expect(settle(stats, unlocked, at(9, 7, 11)).achievements).toEqual([])
    expect(unlocked).toEqual({ 'first-prompt': at(9, 7) })
  })

  test('levels only climb, and never run out', () => {
    let last = 0
    for (let points = 0; points < 20000; points += 35) {
      const { level, part } = levelOf(points)
      expect(level >= last && part >= 0 && part < 1).toBe(true)
      last = level
    }
    expect(pointsOf(newStats(), { 'first-prompt': 1 })).toBe(10)
  })

  test('within reach shows one rung of a ladder at most', () => {
    const stats = newStats()
    stats.n.commits = 9
    const near = closest(stats, {}, 5).map(({ one }) => one.metric)
    expect(near.filter(metric => metric === 'commits').length).toBe(1)
  })

  test('a long silence is not a long turn', () => {
    const ctx = newContext()
    promptEvent(ctx, { t: at(9, 7, 10), text: 'go' })
    expect(turnEvent(ctx, { t: at(9, 8, 10), isAborted: false }).max).toEqual({ turnMinutes: 20 })
  })
})

describe('the past', () => {
  const row = (type: string, t: number, content: unknown, more = {}) =>
    JSON.stringify({ type, sessionId: 's', uuid: `${type}${t}`, cwd: '/w/app', timestamp: new Date(t).toISOString(), message: { role: type, content }, ...more })
  const commit = (id: string) => [{ type: 'tool_use', id, name: 'Bash', input: { command: 'git commit -m x' } }]
  const result = (id: string) => [{ type: 'tool_result', tool_use_id: id, content: 'ok' }]

  function past(lines: string[], until = at(12, 1)) {
    const found = newHistory({ until })
    for (const line of lines) found.line(line)

    return found.finish()
  }

  test('is dated to when it happened, whatever order it is read in', () => {
    const { stats, unlocked } = past([
      row('assistant', at(9, 8), commit('b')),
      row('user', at(9, 8, 11), result('b')),
      row('user', at(9, 7), 'hello there'),
    ])
    expect(unlocked['first-prompt']).toBe(at(9, 7))
    expect(unlocked['first-commit']).toBe(at(9, 8, 11))
    expect(stats.firstAt).toBe(at(9, 7))
  })

  test('counts a resumed session once', () => {
    const lines = [row('user', at(9, 7), 'hello there'), row('assistant', at(9, 7, 11), commit('a')), row('user', at(9, 7, 12), result('a'))]
    const { stats } = past([...lines, ...lines])
    expect(stats.n).toMatchObject({ prompts: 1, commits: 1 })
  })

  test('finds what was typed behind a reminder, and over a running turn', () => {
    const queued = (t: number, more = {}) =>
      JSON.stringify({ type: 'attachment', sessionId: 's', uuid: `q${t}`, cwd: '/w/app', timestamp: new Date(t).toISOString(), attachment: { type: 'queued_command', commandMode: 'prompt', prompt: 'and this', origin: { kind: 'human' }, ...more } })
    const { stats } = past([
      row('user', at(9, 7, 1), '<system-reminder>be nice</system-reminder>\nhello there', { origin: { kind: 'human' } }),
      row('user', at(9, 7, 2), '<system-reminder>be nice</system-reminder>'),
      queued(at(9, 7, 3)),
      queued(at(9, 7, 4), { commandMode: 'task-notification', origin: { kind: 'task-notification' } }),
      queued(at(9, 7, 5), { origin: { kind: 'peer' } }),
    ])
    expect(stats.n.prompts).toBe(2)
  })

  test('a script’s run earns nothing', () => {
    const script = { entrypoint: 'sdk-cli' }
    const { stats, unlocked } = past([row('assistant', at(9, 8), commit('b'), script), row('user', at(9, 8, 11), result('b'), script)])
    expect(stats.n).toEqual({})
    expect(unlocked).toEqual({})
  })

  test('leaves out what no person typed, and what came after', () => {
    const { stats } = past(
      [
        row('user', at(9, 7, 1), '<task-notification>done</task-notification>'),
        row('user', at(9, 7, 2), 'hi', { isMeta: true }),
        row('user', at(9, 7, 3), 'hi', { isSidechain: true }),
        row('user', at(9, 7, 4), 'hi', { origin: { kind: 'peer' } }),
        row('user', at(9, 7, 5), 'hi', { entrypoint: 'sdk-cli' }),
        row('user', at(9, 9), 'too late'),
        '{"type":"user","timest',
        row('user', at(9, 7, 6), 'the only one', { origin: { kind: 'human' } }),
      ],
      at(9, 8),
    )
    expect(stats.n.prompts).toBe(1)
    expect(dateOf(stats.firstAt)).toBe('2026-09-07')
  })
})
