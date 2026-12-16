// Every achievement. One is earned when its metric reaches its goal, so each
// has a progress bar for free. Nothing here rewards tokens, cost or hours.

export const TIERS = {
  bronze: { label: 'Bronze', points: 10, color: '#c07a4a', rank: 0 },
  silver: { label: 'Silver', points: 25, color: '#a9b8c6', rank: 1 },
  gold: { label: 'Gold', points: 50, color: '#e6b422', rank: 2 },
  prism: { label: 'Prism', points: 100, color: '#6ad4c8', rank: 3 },
}

export const CATEGORIES = {
  first: 'First steps',
  ship: 'Shipping',
  quality: 'Quality',
  reach: 'Range',
  habit: 'Habit',
  secret: 'Secret',
}

const CODE = { b: 'bronze', s: 'silver', g: 'gold', p: 'prism' }

const row = (category, id, tier, icon, metric, goal, name, how, hint = '') => ({
  id,
  name,
  how,
  metric,
  goal,
  tier: CODE[tier],
  category,
  icon,
  isSecret: category === 'secret',
  hint,
})

export const CATALOG = [
  row('first', 'first-prompt', 'b', 'prompt', 'prompts', 1, 'Hello, World', 'Send your first prompt'),
  row('first', 'first-edit', 'b', 'pencil', 'edits', 1, 'Hands Off the Keyboard', 'Have Claude edit a file'),
  row('first', 'first-green', 'b', 'check', 'greens', 1, 'All Green', 'Finish a test run with everything passing'),
  row('first', 'first-commit', 'b', 'commit', 'commits', 1, 'On the Record', 'Make a commit'),
  row('first', 'first-plan', 'b', 'ruler', 'plans', 1, 'Measure Twice', 'Approve a plan before any code is written'),
  row('first', 'first-agent', 'b', 'agent', 'agents', 1, 'Delegator', 'Hand a task to a subagent'),
  row('first', 'house-rules', 'b', 'scroll', 'houseRules', 1, 'House Rules', 'Write your project’s rules into CLAUDE.md'),
  row('first', 'show-dont-tell', 'b', 'image', 'images', 1, 'Show, Don’t Tell', 'Put an image in a prompt'),

  row('ship', 'commits-10', 'b', 'commit', 'commits', 10, 'Getting Committed', 'Make 10 commits'),
  row('ship', 'commits-50', 's', 'commit', 'commits', 50, 'Commitment Issues', 'Make 50 commits'),
  row('ship', 'commits-250', 'g', 'commit', 'commits', 250, 'Serial Committer', 'Make 250 commits'),
  row('ship', 'commits-1000', 'g', 'commit', 'commits', 1000, 'Carved in Git', 'Make 1,000 commits'),
  row('ship', 'commits-2500', 'p', 'commit', 'commits', 2500, 'Bedrock', 'Make 2,500 commits'),
  row('ship', 'hat-trick', 'b', 'flame', 'bestDayCommits', 3, 'Hat Trick', 'Make 3 commits in one day'),
  row('ship', 'on-a-roll', 's', 'flame', 'bestDayCommits', 12, 'On a Roll', 'Make 12 commits in one day'),
  row('ship', 'pr-1', 'b', 'branch', 'prs', 1, 'Open for Comments', 'Open a pull request'),
  row('ship', 'pr-10', 's', 'branch', 'prs', 10, 'Pull Power', 'Open 10 pull requests'),
  row('ship', 'pr-50', 'g', 'branch', 'prs', 50, 'Merge Machine', 'Open 50 pull requests'),
  row('ship', 'pr-250', 'p', 'branch', 'prs', 250, 'Upstream Force', 'Open 250 pull requests'),
  row('ship', 'deploy-1', 'b', 'rocket', 'deploys', 1, 'Liftoff', 'Deploy or publish something'),
  row('ship', 'deploy-25', 's', 'rocket', 'deploys', 25, 'Frequent Flyer', 'Deploy or publish 25 times'),
  row('ship', 'deploy-100', 'g', 'rocket', 'deploys', 100, 'Space Program', 'Deploy or publish 100 times'),
  row('ship', 'full-send', 's', 'bolt', 'fullSend', 1, 'Full Send', 'Edit, test, commit and push in a single session'),

  row('quality', 'green-25', 'b', 'check', 'greens', 25, 'Test Pilot', 'Finish 25 passing test runs'),
  row('quality', 'green-150', 's', 'check', 'greens', 150, 'Regression Therapy', 'Finish 150 passing test runs'),
  row('quality', 'green-750', 'g', 'check', 'greens', 750, 'Belt and Suspenders', 'Finish 750 passing test runs'),
  row('quality', 'green-3000', 'p', 'check', 'greens', 3000, 'Unbreakable', 'Finish 3,000 passing test runs'),
  row('quality', 'comeback-1', 'b', 'heart', 'comebacks', 1, 'Red to Green', 'Turn a failing test run into a passing one'),
  row('quality', 'comeback-15', 's', 'heart', 'comebacks', 15, 'Comeback Kid', 'Turn red tests green 15 times'),
  row('quality', 'comeback-75', 'g', 'heart', 'comebacks', 75, 'Phoenix', 'Turn red tests green 75 times'),
  row('quality', 'plans-10', 's', 'ruler', 'plans', 10, 'Look Before You Leap', 'Approve 10 plans'),
  row('quality', 'plans-50', 'g', 'ruler', 'plans', 50, 'Grand Architect', 'Approve 50 plans'),
  row('quality', 'review-1', 'b', 'lens', 'reviews', 1, 'Second Opinion', 'Run a review skill on your work'),
  row('quality', 'review-25', 's', 'lens', 'reviews', 25, 'Tough Crowd', 'Run a review skill 25 times'),

  row('reach', 'agents-50', 's', 'agent', 'agents', 50, 'Middle Management', 'Hand 50 tasks to subagents'),
  row('reach', 'agents-500', 'g', 'agent', 'agents', 500, 'Org Chart', 'Hand 500 tasks to subagents'),
  row('reach', 'conductor', 's', 'baton', 'agentsInTurn', 5, 'Conductor', 'Run 5 subagents in one turn'),
  row('reach', 'workflow-1', 's', 'hive', 'workflows', 1, 'Hive Mind', 'Run a multi-agent workflow'),
  row('reach', 'workflow-25', 'g', 'hive', 'workflows', 25, 'Queen Bee', 'Run 25 multi-agent workflows'),
  row('reach', 'skills-1', 'b', 'spark', 'skills', 1, 'New Trick', 'Use a skill'),
  row('reach', 'skills-10', 's', 'spark', 'skills', 10, 'Bag of Tricks', 'Use 10 different skills'),
  row('reach', 'skills-30', 'g', 'spark', 'skills', 30, 'Renaissance', 'Use 30 different skills'),
  row('reach', 'mcp-1', 'b', 'plug', 'servers', 1, 'Plugged In', 'Use a tool from an MCP server'),
  row('reach', 'mcp-8', 's', 'plug', 'servers', 8, 'Switchboard', 'Use 8 different MCP servers'),
  row('reach', 'research-10', 'b', 'book', 'research', 10, 'Field Research', 'Look things up on the web 10 times'),
  row('reach', 'research-1000', 's', 'book', 'research', 1000, 'Librarian', 'Look things up on the web 1,000 times'),
  row('reach', 'browser-1', 'b', 'window', 'browser', 1, 'Seeing Is Believing', 'Have Claude use a browser'),
  row('reach', 'background-1', 'b', 'layers', 'background', 1, 'Multitasker', 'Run something in the background'),
  row('reach', 'worktree-1', 's', 'fork', 'worktrees', 1, 'Parallel Universe', 'Work in a git worktree'),
  row('reach', 'schedule-1', 's', 'clock', 'schedules', 1, 'Set and Forget', 'Schedule Claude to run later'),
  row('reach', 'schedule-10', 's', 'clock', 'schedules', 10, 'Clockwork', 'Schedule Claude to run later 10 times'),
  row('reach', 'languages-5', 'b', 'globe', 'languages', 5, 'Polyglot', 'Edit 5 different file types'),
  row('reach', 'languages-20', 'g', 'globe', 'languages', 20, 'Tower of Babel', 'Edit 20 different file types'),
  row('reach', 'projects-3', 'b', 'map', 'projects', 3, 'Side Quest', 'Work in 3 different projects'),
  row('reach', 'projects-15', 's', 'map', 'projects', 15, 'Open World', 'Work in 15 different projects'),

  row('habit', 'prompts-100', 'b', 'prompt', 'prompts', 100, 'Warmed Up', 'Send 100 prompts'),
  row('habit', 'prompts-1000', 's', 'prompt', 'prompts', 1000, 'A Thousand Asks', 'Send 1,000 prompts'),
  row('habit', 'prompts-5000', 'g', 'prompt', 'prompts', 5000, 'Old Friends', 'Send 5,000 prompts'),
  row('habit', 'prompts-10000', 'p', 'prompt', 'prompts', 10000, 'Finishing Each Other’s Sentences', 'Send 10,000 prompts'),
  row('habit', 'edits-250', 'b', 'pencil', 'edits', 250, 'Red Pen', 'Have Claude edit files 250 times'),
  row('habit', 'edits-2500', 's', 'pencil', 'edits', 2500, 'Rewrite Artist', 'Have Claude edit files 2,500 times'),
  row('habit', 'edits-15000', 'g', 'ship', 'edits', 15000, 'Ship of Theseus', 'Have Claude edit files 15,000 times'),
  row('habit', 'days-7', 'b', 'calendar', 'days', 7, 'Regular', 'Use Claude Code on 7 days'),
  row('habit', 'days-30', 's', 'calendar', 'days', 30, 'Part of the Furniture', 'Use Claude Code on 30 days'),
  row('habit', 'days-100', 'g', 'calendar', 'days', 100, 'Hundred Days', 'Use Claude Code on 100 days'),
  row('habit', 'days-365', 'p', 'calendar', 'days', 365, 'Around the Sun', 'Use Claude Code on 365 days'),
  row('habit', 'streak-5', 'b', 'chain', 'bestStreak', 5, 'Full Week', 'Show up 5 weekdays in a row. Weekends never break it'),
  row('habit', 'streak-20', 's', 'chain', 'bestStreak', 20, 'Month at the Bench', 'Show up 20 weekdays in a row'),
  row('habit', 'streak-60', 'g', 'chain', 'bestStreak', 60, 'Season Ticket', 'Show up 60 weekdays in a row'),
  row('habit', 'week-1', 'b', 'target', 'perfectWeeks', 1, 'Perfect Week', 'Finish all 3 weekly goals'),
  row('habit', 'week-10', 's', 'target', 'perfectWeeks', 10, 'Clean Sweep', 'Finish all 3 weekly goals in 10 different weeks'),
  row('habit', 'week-40', 'g', 'target', 'perfectWeeks', 40, 'Metronome', 'Finish all 3 weekly goals in 40 different weeks'),
  row('habit', 'full-set', 'p', 'crown', 'fullSet', 1, 'The Full Set', 'Earn every bronze, silver and gold that isn’t secret'),

  row('secret', 'night', 'b', 'moon', 'night', 1, 'Night Shift', 'Send a prompt between 2 and 4 in the morning', 'The compiler never sleeps either'),
  row('secret', 'dawn', 'b', 'sun', 'dawn', 1, 'Before the Birds', 'Send a prompt between 5 and 6 in the morning', 'Coffee first'),
  row('secret', 'friday', 's', 'siren', 'friday', 1, 'Famous Last Words', 'Push or deploy after 5 on a Friday', 'What could go wrong?'),
  row('secret', 'force', 'b', 'hammer', 'force', 1, 'Use the Force', 'Force-push a branch', 'History is written by the pushers'),
  row('secret', 'rewind', 'b', 'rewind', 'rewinds', 1, 'Time Traveler', 'Undo work with a git revert or a hard reset', 'It never happened'),
  row('secret', 'bisect', 's', 'lens', 'bisects', 1, 'Binary Search Party', 'Hunt a bug down with git bisect', 'Half of all commits are innocent'),
  row('secret', 'manners', 'b', 'love', 'thanks', 25, 'Good Manners', 'Thank Claude 25 times', 'It costs nothing'),
  row('secret', 'say-less', 'b', 'dot', 'oneWord', 1, 'Say Less', 'Send a one-word prompt', 'Brevity'),
  row('secret', 'wall', 'b', 'wall', 'wall', 1, 'Wall of Text', 'Send a prompt of 1,000 words or more', 'The opposite of brevity'),
  row('secret', 'deja-vu', 'b', 'repeat', 'repeat', 1, 'Déjà Vu', 'Send the same prompt twice in a row', 'Haven’t we met?'),
  row('secret', 'answer', 's', 'spark', 'fortyTwo', 1, 'The Answer', 'Have Claude finish a turn in exactly 42 tool calls', 'Now, what was the question?'),
  row('secret', 'backseat', 'b', 'hand', 'aborts', 25, 'Backseat Driver', 'Interrupt Claude 25 times', 'No, the other left'),
  row('secret', 'long-haul', 's', 'clock', 'turnMinutes', 60, 'Long Haul', 'Let a single turn run for an hour', 'Are we there yet?'),
  row('secret', 'weekend', 'b', 'tent', 'weekends', 1, 'What Weekend?', 'Use Claude Code on a Saturday and the Sunday after', 'Two days, zero days off'),
  row('secret', 'return', 'b', 'door', 'returns', 1, 'We Meet Again', 'Come back after two weeks away', 'Absence makes the diff grow longer'),
  row('secret', 'new-year', 's', 'firework', 'newYear', 1, 'New Year, New Branch', 'Send a prompt on January 1', 'A date to remember'),
  row('secret', 'pi-day', 's', 'pie', 'piDay', 1, 'Irrational Commit', 'Commit on March 14', 'It goes on and on'),
]

export const BY_ID = Object.fromEntries(CATALOG.map(one => [one.id, one]))

// Three goals a week, one from each row below. Ladders slow down for ever;
// these are what keeps a regular's weeks from going quiet. `min` is for someone
// whose pace is not known yet; after that a goal is three quarters of their
// usual week, up to `max`. None asks for agents, searches or anything else that
// only spends tokens.

const many = (n, one, more) => (n === 1 ? one : more.replace('#', n.toLocaleString('en-US')))

export const GOALS = [
  [
    { metric: 'commits', min: 3, max: 100, text: n => many(n, 'Make a commit', 'Make # commits') },
    { metric: 'greens', min: 3, max: 150, text: n => many(n, 'Finish a passing test run', 'Finish # passing test runs') },
    { metric: 'prs', min: 1, max: 20, text: n => many(n, 'Open a pull request', 'Open # pull requests') },
    { metric: 'edits', min: 5, max: 500, text: n => many(n, 'Have Claude make an edit', 'Have Claude make # edits'), isOpenToAll: true },
  ],
  [
    { metric: 'days', min: 3, max: 5, text: n => many(n, 'Show up one day', 'Show up on # days'), isOpenToAll: true },
    { metric: 'comebacks', min: 1, max: 30, text: n => many(n, 'Turn a red test run green', 'Turn red tests green # times') },
    { metric: 'images', min: 1, max: 1, text: () => 'Put an image in a prompt', isOpenToAll: true },
    { metric: 'houseRules', min: 1, max: 1, text: () => 'Add something to a CLAUDE.md', isOpenToAll: true },
  ],
  [
    { metric: 'plans', min: 1, max: 2, text: n => many(n, 'Approve a plan before coding', 'Approve # plans before coding'), isOpenToAll: true },
    { metric: 'reviews', min: 1, max: 2, text: n => many(n, 'Run a review on your work', 'Run # reviews on your work'), isOpenToAll: true },
    { metric: 'skills', min: 1, max: 1, text: () => 'Use a skill you haven’t tried', isOpenToAll: true },
    { metric: 'fullSend', min: 1, max: 1, text: () => 'Edit, test, commit and push in one session' },
    { metric: 'worktrees', min: 1, max: 3, text: n => many(n, 'Work in a git worktree', 'Use a git worktree # times') },
  ],
]

export const GOAL_POINTS = 5
