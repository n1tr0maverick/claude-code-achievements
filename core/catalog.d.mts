export type Tier = 'bronze' | 'silver' | 'gold' | 'prism' | 'obsidian'
export type Category = 'first' | 'ship' | 'quality' | 'reach' | 'habit' | 'secret'
export type Achievement = {
  id: string
  name: string
  how: string
  metric: string
  goal: number
  tier: Tier
  category: Category
  icon: string
  isSecret: boolean
  hint: string
}
export type GoalKind = { metric: string; min: number; max: number; text: (n: number) => string; isOpenToAll?: boolean }
export const TIERS: Record<Tier, { label: string; points: number; color: string; rank: number }>
export const CATEGORIES: Record<Category, string>
export const CATALOG: readonly Achievement[]
export const CATALOG_VERSION: number
export const BY_ID: Record<string, Achievement | undefined>
export const GOALS: readonly (readonly GoalKind[])[]
export const GOAL_POINTS: number
