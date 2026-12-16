// The trophy case. Where there are pictures it is one page: what is next, then
// every badge in a grid, with the one picked named above it. The terminal has
// no pictures, so there it is a list, a page to a category.

import { BY_ID, CATALOG, CATEGORIES, TIERS } from '../core/catalog.mjs'
import { medal, swatch } from '../core/medals.mjs'
import type { AchievementsCase } from '../types'

// The surfaces' tables differ only in `Svg`, so one loose set of tags will do;
// the engine checks every tree it is given.
type Tag = (props: Record<string, unknown>) => JSX.Element
export type Table = { Box: Tag; Text: Tag; Button: Tag; Progress: Tag; Svg: Tag; Link: Tag }
export type Acts = {
  onPage: (page: string) => void
  onPick: (id: string) => void
  onShare: () => void
  onPost: () => void
  onSound: () => void
  onPace: () => void
  onGitHub: () => void
}

export const SOUND_NAMES = { bells: 'Bells', marimba: 'Marimba', arcade: 'Arcade', minimal: 'Minimal' } as const

const count = (n: number) => n.toLocaleString('en-US')
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function dayOf(t: number) {
  const at = new Date(t)

  return `${MONTHS[at.getMonth()]} ${at.getDate()}, ${at.getFullYear()}`
}

/** What can be said of a badge: a secret keeps its name until it is earned. */
function wordsOf(held: AchievementsCase, id: string) {
  const one = BY_ID[id]
  const at = held.unlocked[id]
  const { value, goal } = held.progress[id] ?? { value: 0, goal: 1 }
  const isHidden = one?.isSecret === true && at === undefined
  const side = at !== undefined ? dayOf(at) : goal > 1 && !isHidden ? `${count(value)} of ${count(goal)}` : ''

  return {
    name: isHidden ? 'Secret' : (one?.name ?? ''),
    how: isHidden ? one.hint : (one?.how ?? ''),
    side,
    isEarned: at !== undefined,
    tier: isHidden || one === undefined ? '' : TIERS[one.tier].label,
  }
}

// Easiest to rarest: what the colours mean.
const LEGEND = Object.entries(TIERS).map(([tier, { label, color }]) => ({ tier: tier as keyof typeof TIERS, label, color }))

const headOf = (held: AchievementsCase) => ({
  title: `Level ${held.level.level}, ${held.level.title}`,
  sub: `${held.earned} of ${held.total} badges. ${count(held.level.next - held.points)} points to level ${held.level.level + 1}.`,
})

/** The case as pictures. */
export function drawWall(
  { Box, Button, Link, Svg, Text }: Table,
  columns: number,
  held: AchievementsCase,
  picked: string,
  // Set where the app is not on the machine this runs on: it opens a link itself.
  post: string | undefined,
  acts: Acts,
  // Where a pointer can hover, a badge says what it is above itself; elsewhere a tap names it.
  hasHover = true,
) {
  const across = Math.max(5, Math.min(12, Math.floor(columns / 6)))
  const now = BY_ID[picked] === undefined ? (held.latest[0] ?? CATALOG[0]?.id ?? '') : picked
  const about = wordsOf(held, now)
  const { title, sub } = headOf(held)

  const Line = (lead: JSX.Element | null, name: string, side: string, isDim = false) => (
    <Box gap="sm" alignItems="center">
      {lead}
      <Box flexGrow={1} flexShrink={1}>
        <Text dimColor={isDim} wrap="truncate-end">
          {name}
        </Text>
      </Box>
      <Box flexShrink={0}>
        <Text dimColor tabular size="footnote">
          {side}
        </Text>
      </Box>
    </Box>
  )

  return (
    <Box flexDirection="column" gap="lg">
      <Box flexDirection="column">
        <Text size="heading" weight="semibold">
          {title}
        </Text>
        <Text dimColor size="footnote">
          {sub}
        </Text>
      </Box>

      <Box flexDirection="column" gap="xs">
        <Text weight="semibold" size="footnote">
          This week
        </Text>
        {held.goals.map(goal =>
          Line(null, goal.text, goal.isDone ? 'Done' : `${count(goal.value)} of ${count(goal.goal)}`, goal.isDone),
        )}
      </Box>

      <Box flexDirection="column" gap="xs">
        <Text weight="semibold" size="footnote">
          Nearly there
        </Text>
        {held.closest.map(id =>
          Line(<Svg source={medal(id, { isEarned: true, size: 20 })} alt="" width={20} height={20} />, wordsOf(held, id).name, wordsOf(held, id).side),
        )}
      </Box>

      <Box flexDirection="column" gap="sm">
        {!hasHover && (
          <Box flexDirection="column">
            <Text weight="semibold" size="footnote">
              {about.name}
            </Text>
            <Text dimColor size="footnote">
              {[about.tier, [about.how, about.side].filter(Boolean).join('. ')].filter(Boolean).join(' · ')}
            </Text>
          </Box>
        )}
        <Box flexDirection="column" gap="xs">
          {Array.from({ length: Math.ceil(CATALOG.length / across) }, (_, y) => (
            <Box gap="xs">
              {CATALOG.slice(y * across, (y + 1) * across).map(({ id }, x) => {
                const words = wordsOf(held, id)
                // Toward the middle, so a badge at either edge keeps its tip inside the pane.
                const side = x < across / 2 ? { left: 0 } : { right: 0 }

                return (
                  <Box key={`over-${id}`}>
                    <Button key={`badge-${id}`} label={words.name} plain onPress={() => acts.onPick(id)}>
                      <Svg source={medal(id, { isEarned: held.unlocked[id] !== undefined, size: 34 })} alt="" width={34} height={34} />
                    </Button>
                    {hasHover && (
                      <Box
                        position="absolute"
                        top={-3.4}
                        {...side}
                        display="none"
                        hover={{ display: 'flex' }}
                        flexDirection="column"
                        paddingX={1}
                        backgroundColor="#2a2926"
                      >
                        <Text color="#f2f0ea" weight="semibold" size="footnote" wrap="truncate-end">
                          {words.name}
                        </Text>
                        <Text color="#b8b5ad" size="footnote" wrap="truncate-end">
                          {[words.tier, words.how, words.side].filter(Boolean).join(' · ')}
                        </Text>
                      </Box>
                    )}
                  </Box>
                )
              })}
            </Box>
          ))}
        </Box>
        <Box columnGap="md" rowGap="xs" flexWrap="wrap" alignItems="center">
          {[...LEGEND, { tier: 'slot' as const, label: 'Not yet' }].map(({ tier, label }) => (
            <Box gap="xs" alignItems="center">
              <Svg source={swatch(tier, 12)} alt="" width={12} height={12} />
              <Text dimColor size="footnote">
                {label}
              </Text>
            </Box>
          ))}
        </Box>
      </Box>

      <Box gap="sm" alignItems="center" flexWrap="wrap">
        {post === undefined ? <Button key="post" label="Share on X" onPress={acts.onPost} /> : <Link href={post} label="Share on X" />}
        <Button key="share" label="Trophy page" onPress={acts.onShare} />
        {!held.isOnGitHub && <Button key="github" label="Add to GitHub" onPress={acts.onGitHub} />}
        <Button key="sound" label={`Sound: ${held.isMuted ? 'off' : SOUND_NAMES[held.sound]}`} onPress={acts.onSound} />
        <Button key="pace" label={`Pace: ${held.pace}`} onPress={acts.onPace} />
      </Box>
    </Box>
  )
}

/** The case as text. Only the list scrolls: what is above and below it stays. */
export function drawList({ Box, Button, Progress, Text }: Table, held: AchievementsCase, page: string, acts: Acts) {
  const { title, sub } = headOf(held)

  const Row = (id: string, isBrief = false) => {
    const { name, how, side, isEarned } = wordsOf(held, id)

    return (
      <Box gap={1}>
        <Box width={1} flexShrink={0}>
          <Text color={isEarned ? TIERS[BY_ID[id]?.tier ?? 'bronze'].color : undefined} dimColor={!isEarned}>
            {isEarned ? '◆' : '◇'}
          </Text>
        </Box>
        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          <Text weight="semibold" dimColor={!isEarned}>
            {name}
          </Text>
          {!isBrief && <Text dimColor>{how}</Text>}
        </Box>
        <Box flexShrink={0}>
          <Text dimColor>{side}</Text>
        </Box>
      </Box>
    )
  }

  const Section = (name: string, ...rows: unknown[]) => (
    <Box flexDirection="column">
      <Text weight="bold">{name}</Text>
      {rows}
    </Box>
  )

  const overview = () => [
    held.goals.length > 0 &&
      Section(
        'This week',
        ...held.goals.map(goal => (
          <Box justifyContent="space-between">
            <Text dimColor={goal.isDone}>{goal.text}</Text>
            <Text dimColor>{goal.isDone ? 'Done' : `${count(goal.value)} of ${count(goal.goal)}`}</Text>
          </Box>
        )),
      ),
    held.closest.length > 0 &&
      Section(
        'Nearly there',
        ...held.closest.map(id => (
          <Progress
            label={wordsOf(held, id).name}
            value={held.progress[id]?.part ?? 0}
            valueText={wordsOf(held, id).side}
            color={TIERS[BY_ID[id]?.tier ?? 'bronze'].color}
          />
        )),
      ),
    held.latest.length > 0 && Section('Latest', ...held.latest.map(id => Row(id, true))),
  ]

  const category = () => {
    const all = CATALOG.filter(one => one.category === page).map(one => one.id)
    const won = all.filter(id => held.unlocked[id] !== undefined)
    const left = all.filter(id => held.unlocked[id] === undefined)

    return [
      won.length > 0 && Section(`Earned, ${won.length} of ${all.length}`, ...won.map(id => Row(id))),
      left.length > 0 && Section('Still to earn', ...left.map(id => Row(id))),
    ]
  }

  return (
    <Box flexDirection="column" gap={1}>
      <Box flexDirection="column">
        <Text weight="bold">{title}</Text>
        <Text dimColor>{sub}</Text>
      </Box>
      <Box columnGap={2} flexWrap="wrap">
        {Object.entries({ overview: 'Overview', ...CATEGORIES }).map(([id, name]) => (
          <Button key={`page-${id}`} label={name} plain dimColor={page !== id} onPress={() => acts.onPage(id)} />
        ))}
      </Box>
      <Box flexDirection="column" gap={1} overflowY="scroll">
        {page in CATEGORIES ? category() : overview()}
      </Box>
      <Text>
        {LEGEND.map(({ tier, label, color }) => (
          <Text key={tier} color={color}>
            ◆ <Text dimColor>{label}</Text>
            {'  '}
          </Text>
        ))}
      </Text>
      <Box columnGap={2} flexWrap="wrap">
        <Button key="post" label="Share on X" plain onPress={acts.onPost} />
        <Button key="share" label="Trophy page" plain dimColor onPress={acts.onShare} />
        {!held.isOnGitHub && <Button key="github" label="Add to GitHub" plain dimColor onPress={acts.onGitHub} />}
        <Button key="sound" label={`Sound: ${held.isMuted ? 'off' : SOUND_NAMES[held.sound]}`} plain dimColor onPress={acts.onSound} />
        <Button key="pace" label={`Pace ${held.pace}`} plain dimColor onPress={acts.onPace} />
      </Box>
    </Box>
  )
}
