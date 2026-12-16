// What happened, in one vocabulary. The live hooks and the history scan both
// turn raw activity into the same small events, so an achievement earned last
// month and one earned right now are judged by the same rules.
//
// An event is { t, add?, put?, max? }: counters to raise, set members to add,
// and high-water marks. It never carries prompt text, code, paths or output.

/** Per-session memory: what one event needs to know about the ones before it. */
export function newContext() {
  return {
    isRed: false,
    greenRun: 0,
    lastPrompt: '',
    /** The folder the session was first used in: its project. */
    home: '',
    /** When the session's first prompt came. */
    startedAt: 0,
    turnFiles: new Set(),
    turnTools: 0,
    turnAgents: 0,
    did: { edit: false, test: false, commit: false, push: false },
    isFullSend: false,
    aliveAt: 0,
    activeMs: 0,
  }
}

const AWAY = 20 * 60000

/** Work went on at `t`. A long silence is the person away, not a long turn. */
export function touch(ctx, t) {
  if (ctx.aliveAt > 0) ctx.activeMs += Math.min(Math.max(0, t - ctx.aliveAt), AWAY)
  ctx.aliveAt = t
}

/** A short one-way fingerprint, so a project is counted without being named. */
export function fingerprint(text) {
  let a = 0x811c9dc5
  let b = 0x1000193
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 0x01000193)
    b = Math.imul(b + c, 0x85ebca6b) ^ (b >>> 13)
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}

// A worktree is its project, and a throwaway folder is no project.
const WORKTREE = /[\\/]\.claude[\\/]worktrees[\\/].*$/
const THROWAWAY = /[\\/]scratch-workspaces[\\/]|^(?:\/private)?\/(?:tmp|var\/folders)\/|[\\/]Temp[\\/]/

const THANKS = /\b(thanks|thank you|thx|cheers|much appreciated)\b/i

/** The person sent a prompt: one of its own, or one typed over a running turn. */
export function promptEvent(ctx, { t, text, cwd, hasImage = false, isMidTurn = false }) {
  const at = new Date(t)
  const hour = at.getHours()
  const trimmed = text.trim()
  const words = trimmed === '' ? 0 : trimmed.split(/\s+/).length
  const print = fingerprint(trimmed.toLowerCase())
  const add = { prompts: 1 }

  if (hour >= 2 && hour < 4) add.night = 1
  if (hour === 5) add.dawn = 1
  if (words === 1 && /^[a-z]+[.!?]*$/i.test(trimmed)) add.oneWord = 1
  if (words >= 1000) add.wall = 1
  if (THANKS.test(trimmed)) add.thanks = 1
  if (words > 2 && print === ctx.lastPrompt) add.repeat = 1
  if (hasImage) add.images = 1
  if (at.getMonth() === 0 && at.getDate() === 1) add.newYear = 1
  if (at.getMonth() === 9 && at.getDate() === 31) add.halloween = 1
  if (at.getMonth() === 1 && at.getDate() === 29) add.leapDay = 1
  ctx.startedAt ||= t

  ctx.lastPrompt = print
  if (!isMidTurn) startTurn(ctx, t)
  ctx.home ||= (cwd ?? '').replace(WORKTREE, '')

  return { t, add, put: ctx.home && !THROWAWAY.test(ctx.home) ? { projects: [fingerprint(ctx.home)] } : {} }
}

function startTurn(ctx, t) {
  ctx.turnFiles = new Set()
  ctx.turnTools = 0
  ctx.turnAgents = 0
  ctx.activeMs = 0
  ctx.aliveAt = t
}

// What the app does for itself when its name is typed. Anything else is a skill.
const BUILT_IN = new Set(
  (
    'achievements trophies add-dir agents bashes branch btw bug chrome clear color compact config context copy cost desktop diff doctor ' +
    'effort exit export extra-usage fast feedback files fork help hooks ide install-github-app install-slack-app keybindings login logout ' +
    'mcp memory mobile model output-style passes permissions plan plugin plugins privacy-settings quit rate-limit-options release-notes ' +
    'reload-plugins remote-control remote-env rename resume rewind sandbox session skills stats status statusline stickers tag tasks ' +
    'terminal-setup theme think-back todos tui upgrade usage vim voice'
  ).split(' '),
)
const REVIEW = /(^|[^a-z])review/i

/** The person ran a skill by typing its name: a prompt like any other. */
export function commandEvent(ctx, { t, name }) {
  if (BUILT_IN.has(name)) return undefined
  startTurn(ctx, t)

  return { t, add: { prompts: 1, ...(REVIEW.test(name) ? { reviews: 1 } : {}) }, put: { skills: [fingerprint(name)] } }
}

/** A turn ended, by an answer or by the person stopping it. */
export function turnEvent(ctx, { t, isAborted }) {
  touch(ctx, t)
  const add = {}
  if (isAborted) add.aborts = 1
  if (!isAborted && ctx.turnTools === 42) add.fortyTwo = 1
  const max = { turnMinutes: Math.floor(ctx.activeMs / 60000) }
  ctx.turnFiles = new Set()
  ctx.turnTools = 0
  ctx.turnAgents = 0
  ctx.activeMs = 0
  ctx.aliveAt = 0

  return { t, add, max }
}

const EDITORS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
// Not ScheduleWakeup: that is a loop pacing itself.
const SCHEDULERS = new Set(['CronCreate', 'mcp__scheduled-tasks__create_scheduled_task'])
const BROWSER = /^mcp__(claude_browser|claude-in-chrome|claude_in_chrome|playwright|puppeteer|chrome-devtools)/i
const BUILT_IN_SERVERS = /^(ccd_|claude_browser$|claude-in-chrome$|visualize$|terminal$|computer-use$|mcp-registry$|plugin-authoring$|claude_code_ios)/i
const NOT_A_LANGUAGE = new Set([
  ...['txt', 'log', 'lock', 'tmp', 'bak', 'env', 'out', 'csv', 'tsv', 'svg', 'map', 'example', 'sample', 'orig'],
  ...['gitignore', 'gitattributes', 'gitkeep', 'npmrc', 'nvmrc', 'dockerignore', 'command', 'cnf', 'conf', 'cfg', 'ini', 'service'],
])
const SAME_LANGUAGE = { mjs: 'js', cjs: 'js', jsx: 'js', mts: 'ts', cts: 'ts', tsx: 'ts', yml: 'yaml', h: 'c', hpp: 'cpp', cc: 'cpp', htm: 'html', bash: 'sh', zsh: 'sh', mdx: 'md' }

/** A tool call finished. Answers undefined where nothing worth counting happened. */
export function toolEvent(ctx, { t, name, input, isOk, output = '' }) {
  touch(ctx, t)
  ctx.turnTools += 1
  const add = {}
  const put = {}
  const max = {}

  if (!isOk && name !== 'Bash') return undefined

  if (EDITORS.has(name)) {
    const path = String(input?.file_path ?? input?.notebook_path ?? '')
    add.edits = 1
    ctx.did.edit = true
    const ext = /\.([a-z0-9]{1,10})$/i.exec(path)?.[1]?.toLowerCase()
    if (ext && !NOT_A_LANGUAGE.has(ext)) put.languages = [fingerprint(SAME_LANGUAGE[ext] ?? ext)]
    if (/(^|[\\/])(CLAUDE|AGENTS)\.md$/.test(path)) add.houseRules = 1
    if (TEST_FILE.test(path)) add.testEdits = 1
    const removed = linesRemoved(input)
    if (removed > 0) add.linesRemoved = removed
    if (/[\\/]\.claude[\\/](skills|commands)[\\/]/.test(path)) put.skillsMade = [fingerprint(path.replace(/[\\/][^\\/]*$/, ''))]
    if (/[\\/]\.claude[\\/]agents[\\/][^\\/]+\.md$/.test(path)) put.agentsMade = [fingerprint(path)]
    if (/(^|[\\/])\.claude-plugin[\\/]plugin\.json$/.test(path)) put.modsMade = [fingerprint(path)]
    if (/(^|[\\/])settings(\.local)?\.json$/.test(path) && /"hooks"\s*:/.test(String(input?.new_string ?? input?.content ?? ''))) add.hooksMade = 1
    ctx.turnFiles.add(path)
    max.filesInTurn = ctx.turnFiles.size
  } else if (name === 'Bash') {
    const isBackground = input?.run_in_background === true
    bashSignals(ctx, { t, line: String(input?.command ?? ''), isOk, isBackground, output }, add, max)
    if (isOk && isBackground) add.background = 1
  } else if (name === 'Agent' || name === 'Task') {
    ctx.turnAgents += 1
    add.agents = 1
    max.agentsInTurn = ctx.turnAgents
    if (input?.run_in_background === true) add.background = 1
    if (input?.isolation === 'worktree') add.worktrees = 1
  } else if (name === 'Workflow') {
    add.workflows = 1
  } else if (name === 'Skill') {
    const skill = String(input?.skill ?? input?.command ?? '').replace(/^\//, '')
    if (skill) {
      put.skills = [fingerprint(skill)]
      if (REVIEW.test(skill)) add.reviews = 1
    }
  } else if (name === 'ExitPlanMode') {
    add.plans = 1
  } else if (name === 'EnterWorktree') {
    add.worktrees = 1
  } else if (name === 'WebSearch' || name === 'WebFetch') {
    add.research = 1
  } else if (SCHEDULERS.has(name)) {
    add.schedules = 1
  } else if (name.startsWith('mcp__')) {
    const server = name.split('__')[1] ?? ''
    if (BROWSER.test(name)) add.browser = 1
    if (server && !BUILT_IN_SERVERS.test(server)) put.servers = [fingerprint(server)]
    if (/create_(pull|merge)_request$/.test(name)) add.prs = 1
  }

  if (!ctx.isFullSend && ctx.did.edit && ctx.did.test && ctx.did.commit && ctx.did.push) {
    ctx.isFullSend = true
    add.fullSend = 1
  }

  const isEmpty = !Object.keys(add).length && !Object.keys(put).length && !Object.keys(max).length

  return isEmpty ? undefined : { t, add, put, max }
}

const TEST_FILE = /(^|[\\/])(tests?|specs?|__tests__)[\\/]|[._-](test|spec)\.[a-z0-9]+$|(^|[\\/])test_[^\\/]+\.py$|_test\.(go|py|rb|exs?)$/i

const lineCount = text => (typeof text === 'string' && text !== '' ? text.split('\n').length : 0)

/** Lines an edit took out, past those it put back. A whole new file takes none. */
function linesRemoved(input) {
  const edits = Array.isArray(input?.edits) ? input.edits : [input ?? {}]

  return edits.reduce((sum, one) => sum + Math.max(0, lineCount(one?.old_string) - lineCount(one?.new_string)), 0)
}

const GIT = String.raw`git(?:\s+(?:-[cC]\s+\S+|--?[\w-]+(?:=\S+)?))*\s+`
const IS = {
  commit: new RegExp(`^${GIT}commit\\b(?!.*--(?:amend|dry-run))`),
  push: new RegExp(`^${GIT}push\\b(?!.*--dry-run)`),
  force: new RegExp(`^${GIT}push\\b.*\\s(?:-f\\b|--force)`),
  rewind: new RegExp(`^${GIT}(?:revert\\b|reset\\b.*--hard)`),
  bisect: new RegExp(`^${GIT}bisect\\s+(?:start|good|bad|run)`),
  worktree: new RegExp(`^${GIT}worktree\\s+add\\b`),
  mergeRequest: new RegExp(`^${GIT}push\\b.*merge_request\\.create`),
  pr: /^(?:gh\s+pr\s+create|glab\s+mr\s+create)\b/,
  merge: /^(?:gh\s+pr\s+merge|glab\s+mr\s+merge)\b/,
  peerReview: /^gh\s+pr\s+review\b(?!.*\s--comment\b.*-b\s*""\s*$)/,
  release: new RegExp(`^(?:gh\\s+release\\s+create\\b|${GIT}tag\\s+(?:(?:-a|-s|-f|--annotate|--sign|--force)\\s+)*[^-\\s]|(?:npm|pnpm|yarn)\\s+version\\s+\\S)`),
  check: new RegExp(
    '^(?:(?:npm|pnpm|yarn|bun)\\s+(?:run\\s+)?(?:-\\S+\\s+)*(?:lint|typecheck|type-check|check-types|tsc)(?::\\S+)?|' +
      'eslint|biome\\s+(?:check|lint|ci)|tsc(?=\\s|$)(?!.*--watch)|vue-tsc|ruff(?:\\s+check)?|mypy|pyright|flake8|pylint|' +
      'cargo\\s+clippy|golangci-lint|go\\s+vet|staticcheck|rubocop|stylelint|swiftlint|shellcheck|' +
      'prettier\\s+(?:.*\\s)?--check|black\\s+(?:.*\\s)?--check)(?=\\s|$)',
  ),
  build: new RegExp(
    '^(?:(?:npm|pnpm|yarn|bun)\\s+(?:run\\s+)?(?:-\\S+\\s+)*build(?::\\S+)?|cargo\\s+build|go\\s+build|swift\\s+build|' +
      'xcodebuild\\b(?!.*\\b(?:test|version|list|showsdks|showBuildSettings)\\b)|(?:\\./)?gradlew?\\s+(?:assemble|build)|mvn\\b.*\\b(?:package|install)|' +
      '(?:next|vite|astro|nuxt|turbo\\s+run)\\s+build|make(?:\\s+-j\\S*)?|docker\\s+build|dotnet\\s+build)(?=\\s|$)',
  ),
  migrate: new RegExp(
    '^(?:prisma\\s+(?:migrate\\s+(?:dev|deploy)|db\\s+push)|rails\\s+db:migrate|rake\\s+db:migrate|alembic\\s+upgrade|' +
      'knex\\s+migrate:latest|(?:python3?\\s+)?manage\\.py\\s+migrate|django-admin\\s+migrate|sequelize\\s+db:migrate|' +
      'drizzle-kit\\s+(?:push|migrate)|supabase\\s+(?:db\\s+push|migration\\s+up)|flyway\\s+migrate|goose\\b.*\\bup|dbmate\\s+up|' +
      'mix\\s+ecto\\.migrate|(?:npm|pnpm|yarn|bun)\\s+run\\s+(?:db:)?migrate)(?=\\s|$)',
  ),
  container: /^(?:docker\s+(?:build|run|compose\s+up)|docker-compose\s+up|podman\s+(?:build|run))\b/,
  nodeModules: /^rm\s+-[a-z]*r[a-z]*\s+(?:\S*\/)?node_modules\/?(?:\s|$)/,
  test: new RegExp(
    '^(?:(?:yarn|python3?\\s+-m)\\s+)?' +
      '(?:(?:npm|pnpm|yarn|bun|deno)\\s+(?:run\\s+)?(?:-\\S+\\s+)*test(?::\\S+)?|' +
      'vitest|jest|mocha|ava|pytest|unittest|tox|rspec|phpunit|pest|ctest|' +
      'playwright\\s+test|cypress\\s+run|node\\s+(?:\\S+\\s+)*--test|' +
      'cargo\\s+(?:nextest|test)|go\\s+test|swift\\s+test|xcodebuild\\b.*\\btest|' +
      'dotnet\\s+test|mvn\\b.*\\btest|(?:\\./)?gradlew?\\b.*\\btest|mix\\s+test|' +
      'rails\\s+test|rake\\s+(?:test|spec)|make\\s+(?:test|check)|just\\s+test|claude\\s+plugin\\s+test)(?=\\s|$)',
  ),
  deploy: new RegExp(
    '^(?!.*\\s--dry-run)(?:' +
      'vercel(?=$|\\s+(?:--prod|--yes|-y|deploy))|netlify\\s+deploy|wrangler\\s+(?:pages\\s+)?(?:deploy|publish)|' +
      'fly(?:ctl)?\\s+deploy|firebase\\s+deploy|railway\\s+up|kamal\\s+deploy|(?:sst|cdk|serverless|sls)\\s+deploy|' +
      'kubectl\\s+apply|helm\\s+(?:install|upgrade)|terraform\\s+apply|gcloud\\b.*\\bdeploy|eas\\s+(?:submit|update)|' +
      '(?:npm|pnpm|yarn|bun|cargo)\\s+publish|git\\s+push\\s+heroku)\\b',
  ),
}

// What can stand ahead of the command that does the work: a shell's own words,
// a variable, a runner.
const WRAPPERS = new RegExp(
  '^(?:(?:' +
    [
      'if|then|else|elif|while|until|do|!|\\{',
      'sudo|time|env|command|exec|nohup|nice',
      'g?timeout(?:\\s+-\\S+)*\\s+[\\d.]+[smhd]?',
      '(?:npx|bunx|pnpx|(?:pnpm|yarn|npm)\\s+(?:dlx|exec)|uvx|(?:uv|poetry|pipenv)\\s+run|bundle\\s+exec)(?:\\s+--?[\\w-]+)*',
      '\\w+=\\S*',
    ].join('|') +
    ')\\s+)+',
)

/** A command line as the commands it runs: quoted text and heredocs are not commands. */
export function commandsOf(line) {
  return line
    .replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2\b/g, ' ')
    .replace(/\\\n/g, ' ')
    .replace(/"(?:\\[\s\S]|[^"\\])*"|'[^']*'/g, '""')
    .split(/&&|\|\||[;\n|()]/)
    .map(part => part.trim().replace(WRAPPERS, '').replace(/^([\w./-]+)@[\w.^~-]+(?=\s|$)/, '$1'))
    .filter(part => part !== '')
}

// Test runners say it each their own way: "2 failed", "fail 1", "Failures: 3",
// "FAIL src/x". A count of none is no failure, and no count crosses a line.
const FAILED = new RegExp(
  [
    String.raw`\b[1-9]\d*[ \t]+(?:tests?[ \t]+)?(?:fail|failed|failing|failures?|errors?)\b`,
    String.raw`\bfail(?:ed|ures|ing)?:?[ \t]+[1-9]`,
    String.raw`(?:^|\n)\s*(?:FAIL|FAILED|not ok)\b(?!:?[ \t]+0\b)`,
    'test result: FAILED',
  ].join('|'),
  'i',
)

/** Whether a finished test run was green, going by its exit and what it printed. */
export function isGreen(isOk, output) {
  // npm prints the script it is about to run on a line led by ">".
  return isOk && !FAILED.test(output.slice(-20000).replace(/^>.*$/gm, ''))
}

/** Whether the scan needs this command's output at all (only a test run's is read). */
export function isTestCommand(line) {
  return commandsOf(line).some(one => IS.test.test(one))
}

/** The most tests one run says passed, in any of the usual ways of saying it. */
function passedIn(output) {
  const tail = output.slice(-20000)
  let most = 0
  for (const found of tail.matchAll(/\b(\d[\d,]*)\s+(?:tests?\s+)?(?:passed|passing)\b|\bpass(?:ed)?:?\s+(\d[\d,]*)\b|\bTests:\s+(\d[\d,]*)\s+passed/gi)) {
    most = Math.max(most, Number((found[1] ?? found[2] ?? found[3] ?? '0').replace(/,/g, '')))
  }

  return most
}

function bashSignals(ctx, { t, line, isOk, isBackground, output }, add, max) {
  const commands = commandsOf(line)
  const has = kind => commands.some(one => IS[kind].test(one))

  // Sent to the background, a run has only started: how it went is not known.
  if (has('test') && !isBackground) {
    if (isGreen(isOk, output)) {
      add.greens = 1
      const passed = passedIn(output)
      if (passed > 0) max.testsInRun = passed
      ctx.did.test = true
      ctx.greenRun += 1
      if (ctx.isRed) add.comebacks = 1
      ctx.isRed = false
    } else {
      ctx.isRed = true
      ctx.greenRun = 0
    }
  }

  if (!isOk) return

  const commits = commands.filter(one => IS.commit.test(one)).length
  if (commits > 0) {
    add.commits = commits
    ctx.did.commit = true
    const at = new Date(t)
    if (at.getMonth() === 2 && at.getDate() === 14) add.piDay = 1
  }
  const isDeploy = has('deploy')
  if (has('push') || has('pr')) ctx.did.push = true
  if (has('push') || isDeploy) {
    const at = new Date(t)
    if (at.getDay() === 5 && at.getHours() >= 17) add.friday = 1
  }
  if (has('pr') || has('mergeRequest')) add.prs = 1
  for (const [kind, metric] of [['merge', 'merges'], ['peerReview', 'peerReviews'], ['release', 'releases'], ['check', 'checks'], ['build', 'builds'], ['migrate', 'migrations'], ['container', 'containers'], ['nodeModules', 'freshStarts']]) {
    if (has(kind)) add[metric] = 1
  }
  if (commits > 0 && ctx.did.edit && ctx.did.test && ctx.startedAt > 0 && t - ctx.startedAt <= 5 * 60000) add.speedrun = 1
  if (isDeploy) add.deploys = 1
  if (has('force')) add.force = 1
  if (has('rewind')) add.rewinds = 1
  if (has('bisect')) add.bisects = 1
  if (has('worktree')) add.worktrees = 1
}
