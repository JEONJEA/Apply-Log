import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { getDashboard } from '../features/dashboard/api'
import type { DashboardResponse } from '../features/dashboard/types'
import { DashboardPage } from './DashboardPage'
import '../styles/global.css'

vi.mock('../features/dashboard/api', () => ({ getDashboard: vi.fn() }))
vi.mock('../features/auth/api', () => ({
  getCurrentUser: vi.fn().mockResolvedValue({ id: 'user-1', email: 'user@example.com', role: 'USER' }),
}))

const mockedGetDashboard = vi.mocked(getDashboard)

const dashboard: DashboardResponse = {
  summary: {
    totalApplications: 15, plannedApplications: 3, activeApplications: 5,
    passedApplications: 2, failedApplications: 4, withdrawnApplications: 1,
  },
  applicationStatusCounts: [
    { status: 'PLANNED', count: 3 }, { status: 'APPLIED', count: 2 },
    { status: 'IN_PROGRESS', count: 3 }, { status: 'PASSED', count: 2 },
    { status: 'FAILED', count: 4 }, { status: 'WITHDRAWN', count: 1 },
  ],
  upcomingDeadlines: [
    {
      jobPostingId: 'posting-1', companyId: 'company-1', companyName: 'Apply Corp',
      title: '백엔드 개발자 채용', position: 'Backend', deadline: '2099-07-24T09:00:00Z',
      applicationExists: true,
    },
    {
      jobPostingId: 'posting-2', companyId: 'company-2', companyName: 'Next Corp',
      title: '플랫폼 개발자 채용', position: 'Platform', deadline: '2099-07-25T09:00:00Z',
      applicationExists: false,
    },
  ],
  upcomingStages: [
    {
      stageId: 'stage-1', applicationId: 'application-1', stageName: '1차 면접',
      stageStatus: 'PENDING', scheduledAt: '2099-07-23T01:00:00Z', companyName: 'Apply Corp',
      jobPostingTitle: '백엔드 개발자 채용', position: 'Backend',
    },
  ],
  recentApplications: [
    {
      applicationId: 'application-1', companyName: 'Apply Corp', jobPostingTitle: '백엔드 개발자 채용',
      position: 'Backend', applicationYear: 2026, half: 'SECOND_HALF', employmentType: 'FULL_TIME',
      status: 'IN_PROGRESS', appliedAt: '2026-07-01T00:00:00Z', updatedAt: '2026-07-21T00:00:00Z',
    },
  ],
}

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/applications" element={<h1>지원 목록 화면</h1>} />
          <Route path="/applications/new" element={<h1>새 지원 화면</h1>} />
          <Route path="/applications/:id" element={<h1>지원 상세 화면</h1>} />
          <Route path="/job-postings/:id" element={<h1>공고 상세 화면</h1>} />
          <Route path="/companies" element={<h1>기업 관리 화면</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

it('한 번의 대시보드 Query로 요약, 마감 공고와 최근 지원을 표시한다', async () => {
  mockedGetDashboard.mockResolvedValue(dashboard)
  renderDashboard()

  expect(screen.getByRole('status')).toHaveTextContent('대시보드를 불러오는 중입니다.')
  expect(await screen.findByRole('heading', { name: '지원 대시보드' })).toBeInTheDocument()
  expect(mockedGetDashboard).toHaveBeenCalledTimes(1)

  expect(screen.getByRole('link', { name: /전체 지원 15/ })).toHaveAttribute('href', '/applications')
  expect(screen.getByRole('link', { name: /지원 예정 3/ })).toHaveAttribute('href', '/applications?status=PLANNED&page=0')
  expect(screen.getByRole('link', { name: /진행 중 5/ })).toHaveAttribute('href', '/applications?status=APPLIED&status=IN_PROGRESS&page=0')
  expect(screen.getByRole('link', { name: /최종 합격 2/ })).toHaveAttribute('href', '/applications?status=PASSED&page=0')
  expect(screen.queryByRole('link', { name: /탈락 4/ })).not.toBeInTheDocument()

  const summaryRule = Array.from(document.styleSheets)
    .flatMap((sheet) => Array.from(sheet.cssRules))
    .find((rule) => rule.cssText.startsWith('.dashboard-summary-grid {'))
  expect(summaryRule?.cssText).toContain('display: grid')
  expect(summaryRule?.cssText).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))')

  for (const label of ['지원 예정', '지원 완료', '전형 진행 중', '최종 합격', '탈락', '지원 포기']) {
    expect(screen.getAllByText(label).length).toBeGreaterThan(0)
  }
  expect(document.querySelectorAll('.dashboard-status-list li')).toHaveLength(6)
  expect(screen.getAllByText('Apply Corp')).toHaveLength(2)
  expect(screen.getByText('지원 기록 있음')).toBeInTheDocument()
  expect(screen.getByText('지원 기록 없음')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '플랫폼 개발자 채용' })).toHaveAttribute('href', '/job-postings/posting-2')
  expect(screen.getByRole('link', { name: '전체 보기' })).toHaveAttribute('href', '/applications')
  expect(screen.getByText('2026년 하반기')).toBeInTheDocument()
})

it('요약 카드와 목록 링크가 실제 라우트로 이동한다', async () => {
  mockedGetDashboard.mockResolvedValue(dashboard)
  renderDashboard()
  fireEvent.click(await screen.findByRole('link', { name: /진행 중 5/ }))
  expect(await screen.findByRole('heading', { name: '지원 목록 화면' })).toBeInTheDocument()
  expect(window.location.search).toBe('')
})

it('모든 목록의 빈 상태와 빠른 작업 링크를 표시한다', async () => {
  mockedGetDashboard.mockResolvedValue({
    ...dashboard,
    summary: { totalApplications: 0, plannedApplications: 0, activeApplications: 0, passedApplications: 0, failedApplications: 0, withdrawnApplications: 0 },
    applicationStatusCounts: dashboard.applicationStatusCounts.map((item) => ({ ...item, count: 0 })),
    upcomingDeadlines: [], upcomingStages: [], recentApplications: [],
  })
  renderDashboard()

  expect(await screen.findByText('마감이 예정된 채용공고가 없습니다.')).toBeInTheDocument()
  expect(screen.queryByText('예정된 전형 일정이 없습니다.')).not.toBeInTheDocument()
  expect(screen.getByText('진행 중인 지원 기록이 없습니다.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '새 지원 기록' })).toHaveAttribute('href', '/applications/new')
  expect(screen.queryByRole('link', { name: '기업 관리' })).not.toBeInTheDocument()
  expect(screen.queryByText('채용공고 확인')).not.toBeInTheDocument()
  expect(document.querySelector('.dashboard-job-links')).toBeNull()

  const quickActions = screen.getByRole('navigation', { name: '빠른 작업' })
  expect(quickActions.children).toHaveLength(5)
  expect(quickActions.firstElementChild).toHaveTextContent('새 지원 기록')

  const jobSites = [
    ['잡코리아', 'https://www.jobkorea.co.kr/'],
    ['원티드', 'https://www.wanted.co.kr/'],
    ['사람인', 'https://www.saramin.co.kr/'],
    ['점핏', 'https://www.jumpit.co.kr/'],
  ] as const
  for (const [name, href] of jobSites) {
    const link = screen.getByRole('link', { name })
    expect(link).toHaveAttribute('href', href)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveClass('dashboard-secondary-link')
  }
})

it('API 오류를 표시하고 사용자가 다시 시도할 수 있다', async () => {
  mockedGetDashboard.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(dashboard)
  renderDashboard()

  expect(await screen.findByRole('alert')).toHaveTextContent('대시보드를 불러오지 못했습니다.')
  fireEvent.click(screen.getByRole('button', { name: '대시보드 다시 시도' }))
  expect(await screen.findByRole('heading', { name: '지원 대시보드' })).toBeInTheDocument()
  await waitFor(() => expect(mockedGetDashboard).toHaveBeenCalledTimes(2))
})
