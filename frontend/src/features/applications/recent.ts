import type { ApplicationDetail } from './types'

const storageKey = 'applylog.recent-applications'
const limit = 5

export interface RecentApplicationVisit {
  id: string
  title: string
  subtitle: string | null
  viewedAt: string
}

function read(): RecentApplicationVisit[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]')
    if (!Array.isArray(value)) return []
    return value.filter((item): item is RecentApplicationVisit => Boolean(
      item && typeof item === 'object' && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.viewedAt === 'string',
    )).slice(0, limit)
  } catch {
    return []
  }
}

export function getRecentApplicationVisits() {
  return read()
}

export function rememberApplicationVisit(application: ApplicationDetail) {
  const visit: RecentApplicationVisit = {
    id: application.id,
    title: application.jobPosting?.companyName ?? application.temporaryTitle ?? '임시 지원 기록',
    subtitle: application.jobPosting?.title ?? null,
    viewedAt: new Date().toISOString(),
  }
  try {
    window.localStorage.setItem(storageKey, JSON.stringify([visit, ...read().filter((item) => item.id !== visit.id)].slice(0, limit)))
  } catch {
    // 최근 본 기록은 보조 UI이므로 저장소 사용 불가 시에도 상세 조회를 막지 않는다.
  }
  return visit
}
