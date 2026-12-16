/** What was just won, told in the footer until the person's next prompt. */
export type AchievementsNews = {
  tone: 'goal' | 'bronze' | 'silver' | 'gold' | 'prism' | 'obsidian' | 'reveal'
  /** The badge to draw beside it, if one was won. */
  badge: string
  text: string
}

export type AchievementsProgress = { value: number; goal: number; part: number }

/** What the trophy case draws from: the profile, boiled down. */
/** How a win sounds. */
export type SoundStyle = 'bells' | 'marimba' | 'arcade' | 'minimal'

export type AchievementsCase = {
  points: number
  level: { level: number; title: string; next: number; part: number }
  earned: number
  total: number
  since: number
  unlocked: Record<string, number>
  progress: Record<string, AchievementsProgress>
  closest: string[]
  latest: string[]
  goals: (AchievementsProgress & { text: string; isDone: boolean })[]
  totals: Record<string, number>
  isMuted: boolean
  sound: SoundStyle
  pace: 'calm' | 'normal' | 'lively'
  /** Whether the card keeps itself up to date on the person's GitHub profile. */
  isOnGitHub: boolean
}

declare module 'claude-code' {
  interface PluginState {
    achievements: {
      news: Shaped<AchievementsNews | null>
      case: Shaped<AchievementsCase | null>
      page: Shaped<string>
      picked: Shaped<string>
    }
  }
}
