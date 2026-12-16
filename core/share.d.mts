import type { AchievementsCase } from '../types'

export const PAGES: number
export function postText(held: AchievementsCase): string
export function postLink(held: AchievementsCase): string
export function shareText(held: AchievementsCase): string
export const PROFILE_CARD: string
export function profileCard(held: AchievementsCase): string
export function withProfileBlock(readme: string, snippet: string): string
export function profileSnippet(held: AchievementsCase, size?: number): string
export function shareCard(held: AchievementsCase): string
export function sharePage(held: AchievementsCase): string
