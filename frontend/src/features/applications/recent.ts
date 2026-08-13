import { getApplication } from './api'
import type { ApplicationDetail } from './types'

const legacyStorageKey = 'applylog.recent-applications'
const storageKey = (userId: string) => `applylog:recent-applications:${userId}`
const limit = 5

export interface RecentApplicationVisit {
  id: string
  companyName: string
  title: string
  subtitle: string | null
  viewedAt: string
}

interface StoredRecentApplicationVisit {
  id: string
  viewedAt: string
}

function read(userId: string): StoredRecentApplicationVisit[] {
  try {
    window.localStorage.removeItem(legacyStorageKey)
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey(userId)) ?? '[]')
    if (!Array.isArray(value)) return []
    return value.filter((item): item is StoredRecentApplicationVisit => Boolean(
      item && typeof item === 'object' && typeof item.id === 'string' && typeof item.viewedAt === 'string',
    )).slice(0, limit)
  } catch {
    return []
  }
}

function write(userId: string, visits: StoredRecentApplicationVisit[]) {
  window.localStorage.setItem(storageKey(userId), JSON.stringify(visits.slice(0, limit)))
}

export async function getRecentApplicationVisits(userId: string): Promise<RecentApplicationVisit[]> {
  const stored = read(userId)
  const verified = await Promise.all(stored.map(async (visit) => {
    try {
      const application = await getApplication(visit.id)
      const companyName = application.jobPosting?.companyName
        ?? application.companyNameSnapshot
        ?? application.pageTitle
        ?? application.temporaryTitle
        ?? '기업 미입력'
      return {
        id: application.id,
        companyName,
        title: application.pageTitle ?? application.jobPosting?.companyName ?? application.companyNameSnapshot ?? application.temporaryTitle ?? '제목 없음',
        subtitle: application.jobPosting?.title ?? application.positionSnapshot ?? null,
        viewedAt: visit.viewedAt,
      }
    } catch {
      return null
    }
  }))
  const owned = verified.filter((visit): visit is RecentApplicationVisit => visit !== null)
  try {
    write(userId, owned.map(({ id, viewedAt }) => ({ id, viewedAt })))
  } catch {
    // 최근 본 기록은 보조 UI이므로 저장소 사용 불가 시에도 대시보드를 막지 않는다.
  }
  return owned
}

export function rememberApplicationVisit(userId: string, application: ApplicationDetail) {
  const visit = { id: application.id, viewedAt: new Date().toISOString() }
  try {
    write(userId, [visit, ...read(userId).filter((item) => item.id !== visit.id)])
  } catch {
    // 최근 본 기록은 보조 UI이므로 저장소 사용 불가 시에도 상세 조회를 막지 않는다.
  }
  return visit
}

export async function pruneRecentApplicationVisits(userId: string) {
  await getRecentApplicationVisits(userId)
}
