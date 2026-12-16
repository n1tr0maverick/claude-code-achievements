import type { AchievementsCase } from '../types'

export function postText(held: AchievementsCase): string
export function postLink(held: AchievementsCase): string
export function shareText(held: AchievementsCase): string
export function shareCard(held: AchievementsCase, isSized?: boolean): string
export function sharePage(held: AchievementsCase): string
