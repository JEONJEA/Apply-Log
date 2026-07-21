import { useCurrentUserQuery } from '../features/auth/hooks'
import {
  ApplicationStatusOverview,
  DashboardSummary,
  QuickActions,
  RecentApplications,
  UpcomingDeadlines,
  UpcomingStages,
} from '../features/dashboard/components/DashboardSections'
import { useDashboardQuery } from '../features/dashboard/hooks'

export function DashboardPage() {
  const currentUser = useCurrentUserQuery()
  const dashboard = useDashboardQuery()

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
          <p className="muted">로그인 사용자: <strong>{currentUser.data?.email}</strong></p>
        </div>
        <QuickActions />
      </header>
      <DashboardSummary summary={value.summary} />
      <div className="dashboard-two-column">
        <ApplicationStatusOverview counts={value.applicationStatusCounts} />
        <UpcomingDeadlines deadlines={value.upcomingDeadlines} />
        <UpcomingStages stages={value.upcomingStages} />
        <RecentApplications applications={value.recentApplications} />
      </div>
    </main>
  )
}
