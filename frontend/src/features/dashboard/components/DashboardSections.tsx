import { Link } from 'react-router-dom'

import { usePersistentDisclosure } from '../../../components/usePersistentDisclosure'
import {
  applicationHalfLabel,
  applicationStatusLabel,
  applicationStatusOptions,
  employmentTypeLabel,
} from '../../applications/labels'
import type { RecentApplicationVisit } from '../../applications/recent'
import type {
  ApplicationStatusCount,
  DashboardSummary as DashboardSummaryValue,
  RecentApplication,
  UpcomingDeadline,
} from '../types'

const dateTimeFormatter = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
})

function formatDateTime(value: string) {
  return dateTimeFormatter.format(new Date(value))
}

function formatTimeRemaining(value: string, now = Date.now()) {
  const milliseconds = new Date(value).getTime() - now
  if (milliseconds <= 0) return '마감됨'
  const hours = Math.ceil(milliseconds / 3_600_000)
  if (hours < 24) return `${hours}시간 남음`
  return `${Math.ceil(milliseconds / 86_400_000)}일 남음`
}

const jobSiteLinks = [
  { name: '잡코리아', href: 'https://www.jobkorea.co.kr/' },
  { name: '원티드', href: 'https://www.wanted.co.kr/' },
  { name: '사람인', href: 'https://www.saramin.co.kr/' },
  { name: '점핏', href: 'https://www.jumpit.co.kr/' },
]

export function QuickActions() {
  return (
    <nav className="dashboard-actions" aria-label="빠른 작업">
      <Link className="link-button" to="/applications/new">새 지원 기록</Link>
      <div className="dashboard-job-links" aria-labelledby="dashboard-job-links-label">
        <span id="dashboard-job-links-label" className="dashboard-secondary-label">채용공고 확인</span>
        <div className="dashboard-job-link-list">
          {jobSiteLinks.map((site) => (
            <a
              className="dashboard-secondary-link"
              href={site.href}
              key={site.name}
              rel="noopener noreferrer"
              target="_blank"
            >
              {site.name}
            </a>
          ))}
        </div>
      </div>
    </nav>
  )
}

export function DashboardSummary({ summary }: { summary: DashboardSummaryValue }) {
  const cards = [
    { label: '전체 지원', value: summary.totalApplications, to: '/applications' },
    { label: '지원 예정', value: summary.plannedApplications, to: '/applications?status=PLANNED&page=0' },
    { label: '진행 중', value: summary.activeApplications, to: '/applications?status=APPLIED&status=IN_PROGRESS&page=0' },
    { label: '최종 합격', value: summary.passedApplications, to: '/applications?status=PASSED&page=0' },
  ]
  return (
    <section aria-labelledby="dashboard-summary-heading">
      <h2 id="dashboard-summary-heading">지원 현황 요약</h2>
      <div className="dashboard-summary-grid">
        {cards.map((card) => (
          <Link className="dashboard-summary-card" to={card.to} key={card.label}>
            <span>{card.label}</span>
            <strong>{card.value}</strong>
          </Link>
        ))}
      </div>
    </section>
  )
}

export function ApplicationStatusOverview({ counts }: { counts: ApplicationStatusCount[] }) {
  const byStatus = Object.fromEntries(counts.map((item) => [item.status, item.count]))
  const maximum = Math.max(1, ...counts.map((item) => item.count))
  return (
    <section className="panel dashboard-section" aria-labelledby="status-overview-heading">
      <h2 id="status-overview-heading">지원 상태 현황</h2>
      <ul className="dashboard-status-list">
        {applicationStatusOptions.map(({ value, label }) => {
          const count = byStatus[value] ?? 0
          return (
            <li key={value}>
              <div><span>{label}</span><strong>{count}</strong></div>
              <div className="dashboard-status-track" aria-hidden="true">
                <span style={{ width: `${(count / maximum) * 100}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function UpcomingDeadlines({ deadlines }: { deadlines: UpcomingDeadline[] }) {
  return (
    <section className="panel dashboard-section" aria-labelledby="deadline-heading">
      <div className="section-heading-row"><h2 id="deadline-heading">마감 임박 공고</h2></div>
      {deadlines.length === 0 ? <p className="empty-state">마감이 예정된 채용공고가 없습니다.</p> : (
        <ul className="dashboard-list">
          {deadlines.map((deadline) => (
            <li key={deadline.jobPostingId}>
              <div className="dashboard-list-heading">
                <div>
                  <strong>{deadline.companyName}</strong>
                  <Link to={`/job-postings/${deadline.jobPostingId}`}>{deadline.title}</Link>
                </div>
                <span className="status-badge">{formatTimeRemaining(deadline.deadline)}</span>
              </div>
              <p>{deadline.position}</p>
              <p className="muted">마감 {formatDateTime(deadline.deadline)}</p>
              <p>{deadline.applicationExists ? '지원 기록 있음' : '지원 기록 없음'}</p>
              {!deadline.applicationExists && <Link to="/applications/new">지원 기록 등록</Link>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function RecentApplications({ applications, title = '최근 수정한 지원 기록' }: { applications: RecentApplication[]; title?: string }) {
  return (
    <section className="panel dashboard-section dashboard-recent" aria-labelledby="recent-application-heading">
      <div className="section-heading-row">
        <h2 id="recent-application-heading">{title}</h2>
        <Link to="/applications">전체 보기</Link>
      </div>
      {applications.length === 0 ? (
        <div className="empty-state"><p>{title === '진행 중인 지원' ? '진행 중인 지원 기록이 없습니다.' : '등록된 지원 기록이 없습니다.'}</p><Link to="/applications/new">새 지원 등록</Link></div>
      ) : (
        <ul className="dashboard-list">
          {applications.map((application) => (
            <li key={application.applicationId}>
              <div className="dashboard-list-heading">
                <div><strong>{application.companyName}</strong><Link to={`/applications/${application.applicationId}`}>{application.jobPostingTitle || '공고 정보 미입력'}</Link></div>
                <span className="status-badge">{application.status ? applicationStatusLabel[application.status] : '결과 미입력'}</span>
              </div>
              <p>{application.position || '직무 미입력'} · {application.employmentType ? employmentTypeLabel[application.employmentType] : '고용 형태 미입력'}</p>
              <p>{application.applicationYear ? `${application.applicationYear}년` : '지원 연도 미입력'} {application.half ? applicationHalfLabel[application.half] : ''}</p>
              <p className="muted">최근 수정 {formatDateTime(application.updatedAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function groupRecentViewedApplications(applications: RecentApplicationVisit[]) {
  const groups = new Map<string, { companyName: string; applications: RecentApplicationVisit[] }>()
  applications.forEach((application) => {
    const companyName = application.companyName.trim().replace(/\s+/g, ' ') || '기업 미입력'
    const key = companyName.toLocaleLowerCase('ko-KR')
    const group = groups.get(key)
    if (group) {
      group.applications.push(application)
    } else {
      groups.set(key, { companyName, applications: [application] })
    }
  })
  return [...groups.values()]
}

function recentViewedApplicationLabel(application: RecentApplicationVisit) {
  const subtitle = application.subtitle?.trim()
  if (subtitle) return subtitle
  const title = application.title.trim()
  return title && title !== application.companyName.trim() ? title : '지원 상세 보기'
}

export function RecentViewedApplications({ applications }: { applications: RecentApplicationVisit[] }) {
  const disclosure = usePersistentDisclosure('dashboard:recent-viewed-companies')
  if (applications.length === 0) return null
  const groups = groupRecentViewedApplications(applications)
  return (
    <section className="panel dashboard-section" aria-labelledby="recent-viewed-heading">
      <h2 id="recent-viewed-heading">최근 본 기록</h2>
      <div className="recent-viewed-groups">
        {groups.map((group) => <details className="recent-viewed-group" key={group.companyName}
          open={disclosure.isOpen(group.companyName)} onToggle={(event) => disclosure.setOpen(group.companyName, event.currentTarget.open)}>
          <summary>
            <strong>{group.companyName}</strong>
            <span>{group.applications.length}개</span>
          </summary>
          <ul className="recent-viewed-list">
            {group.applications.map((application) => <li key={application.id}>
              <Link to={`/applications/${application.id}`}>{recentViewedApplicationLabel(application)}</Link>
            </li>)}
          </ul>
        </details>)}
      </div>
    </section>
  )
}
