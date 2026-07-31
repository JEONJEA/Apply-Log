import { useQuery } from '@tanstack/react-query'
import { useCurrentUserQuery } from '../features/auth/hooks'
import {
  ApplicationStatusOverview,
  DashboardSummary,
  QuickActions,
  RecentApplications,
  RecentViewedApplications,
  UpcomingDeadlines,
  UpcomingStages,
} from '../features/dashboard/components/DashboardSections'
import { useDashboardQuery } from '../features/dashboard/hooks'
import { getRecentApplicationVisits } from '../features/applications/recent'

export function DashboardPage() {
  const currentUser = useCurrentUserQuery()
  const dashboard = useDashboardQuery()
  const recentViewed = useQuery({
    queryKey: ['recent-application-visits', currentUser.data?.id],
    queryFn: () => getRecentApplicationVisits(currentUser.data!.id),
    enabled: Boolean(currentUser.data?.id),
    retry: false,
  })

  if (dashboard.isPending) {
    return <main className="workspace-page dashboard-page"><p role="status">대시보드를 불러오는 중입니다.</p></main>
  }
  if (dashboard.isError) {
    return (
      <main className="workspace-page dashboard-page">
        <div className="panel dashboard-error" role="alert">
          <h1>대시보드를 불러오지 못했습니다.</h1>
          <p>잠시 후 다시 시도해 주세요.</p>
          <button type="button" onClick={() => dashboard.refetch()}>대시보드 다시 시도</button>
        </div>
      </main>
    )
  }

  const value = dashboard.data
  return (
    <main className="workspace-page dashboard-page">
      <header className="dashboard-header">
        <div>
          <h1>지원 대시보드</h1>
          <p className="muted">
            로그인 사용자: <strong>{currentUser.data?.name || '사용자'}</strong>
            {currentUser.data?.email ? <span> · {currentUser.data.email}</span> : null}
          </p>
        </div>
        <QuickActions />
      </header>
      <DashboardSummary summary={value.summary} />
      <div className="dashboard-two-column">
        <RecentApplications title="진행 중인 지원" applications={value.recentApplications.filter((application) => application.status === 'APPLIED' || application.status === 'IN_PROGRESS')} />
        <UpcomingDeadlines deadlines={value.upcomingDeadlines} />
        <UpcomingStages stages={value.upcomingStages} />
        <RecentViewedApplications applications={recentViewed.data ?? []} />
        <ApplicationStatusOverview counts={value.applicationStatusCounts} />
      </div>
    </main>
  )
}
