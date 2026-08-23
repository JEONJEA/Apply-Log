import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { listApplications } from '../features/applications/api'
import type { ApplicationSummary } from '../features/applications/types'
import { ApplicationsPage } from './ApplicationsPage'

vi.mock('../features/applications/api', () => ({ listApplications: vi.fn() }))

const mockedListApplications = vi.mocked(listApplications)

function closeDetails(details: HTMLDetailsElement) {
  details.open = false
  fireEvent(details, new Event('toggle'))
}

const records: ApplicationSummary[] = [
  {
    id: 'application-1', jobPostingId: null, companyId: null, companyName: 'Apply Corp',
    temporaryTitle: null, pageTitle: 'Apply Corp', companyNameSnapshot: null, positionSnapshot: null,
    jobPostingTitle: '백엔드 개발자', position: 'Backend', applicationYear: 2026, half: 'SECOND_HALF',
    employmentType: 'FULL_TIME', appliedAt: '2026-08-14T09:00:00Z', status: 'PLANNED',
    recruitmentStartAt: null, recruitmentDeadlineAt: null, nextStage: null,
    createdAt: '2026-08-01T09:00:00Z', updatedAt: '2026-08-01T09:00:00Z',
  },
  {
    id: 'application-2', jobPostingId: null, companyId: null, companyName: 'Next Corp',
    temporaryTitle: null, pageTitle: '플랫폼 엔지니어 지원', companyNameSnapshot: null, positionSnapshot: null,
    jobPostingTitle: '플랫폼 엔지니어', position: 'Platform', applicationYear: 2026, half: 'SECOND_HALF',
    employmentType: 'INTERN', appliedAt: null, status: 'IN_PROGRESS',
    recruitmentStartAt: null, recruitmentDeadlineAt: null, nextStage: null,
    createdAt: '2026-08-02T09:00:00Z', updatedAt: '2026-08-02T09:00:00Z',
  },
]

function renderApplications(path = '/applications') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/applications" element={<ApplicationsPage />} />
          <Route path="/applications/:id" element={<h1>지원 상세 화면</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
  mockedListApplications.mockResolvedValue({
    content: records, page: 0, size: 100, totalElements: records.length, totalPages: 1, first: true, last: true,
  })
})

it('연도·반기 헤더 아래 compact 행으로 지원 기록을 표시하고 회사명을 중복하지 않는다', async () => {
  renderApplications()

  expect(await screen.findByRole('heading', { name: '지원 현황' })).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: '2026년' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '상반기' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '하반기' })).toBeInTheDocument()
  expect(screen.getByText('해당 반기에 등록된 지원 기록이 없습니다.')).toBeInTheDocument()
  expect(screen.getAllByText('Apply Corp')).toHaveLength(1)
  expect(screen.getByText('Backend')).toBeInTheDocument()
  expect(document.querySelector('.application-record-employment')).toHaveTextContent('정규직')
  expect(screen.getByText('2026년 8월 14일')).toBeInTheDocument()
  expect(document.querySelector('.status-badge.status-planned')).toHaveTextContent('지원 예정')
  expect(screen.getAllByText('지원일')).toHaveLength(2)
  const supportCompanyGroup = screen.getByText('Apply Corp').closest('details')
  expect(supportCompanyGroup).toHaveClass('application-company-group')
  const supportCompanySummary = supportCompanyGroup!.querySelector('summary')
  fireEvent.click(supportCompanySummary!)
  expect((supportCompanyGroup as HTMLDetailsElement).open).toBe(false)
  fireEvent.click(supportCompanySummary!)
  expect((supportCompanyGroup as HTMLDetailsElement).open).toBe(true)

  const halfSummary = screen.getByRole('heading', { name: '하반기' }).closest('summary')
  expect(halfSummary).toBeInTheDocument()
  const halfDetails = halfSummary!.parentElement as HTMLDetailsElement
  fireEvent.click(halfSummary!)
  expect(halfDetails.open).toBe(false)
  fireEvent.click(halfSummary!)
  expect(halfDetails.open).toBe(true)
})

it('지원 기록 행을 클릭하면 지원 상세로 이동한다', async () => {
  renderApplications()

  fireEvent.click(await screen.findByRole('link', { name: 'Apply Corp · Backend 지원 상세' }))

  expect(await screen.findByRole('heading', { name: '지원 상세 화면' })).toBeInTheDocument()
})

it('지원 현황의 기업별 그룹에서 기업과 직무를 하나의 박스 안에 묶는다', async () => {
  renderApplications('/applications?groupBy=COMPANY')

  expect(await screen.findByRole('heading', { name: '지원 현황' })).toBeInTheDocument()
  const companyGroup = (await screen.findByText('Apply Corp')).closest('details') as HTMLDetailsElement
  expect(companyGroup).toHaveClass('application-company-group')
  expect(companyGroup).toContainElement(screen.getByText('Apply Corp'))
  expect(companyGroup).toContainElement(screen.getByText('Backend'))
  expect(companyGroup.querySelectorAll('.application-record')).toHaveLength(1)
  const companySummary = companyGroup!.querySelector('summary')
  fireEvent.click(companySummary!)
  expect((companyGroup as HTMLDetailsElement).open).toBe(false)
  fireEvent.click(companySummary!)
  expect((companyGroup as HTMLDetailsElement).open).toBe(true)
})

it('지원 현황의 기본·기업별 보기 접힘 상태를 다시 방문해도 유지한다', async () => {
  const view = renderApplications()
  const supportCompanyGroup = (await screen.findByText('Apply Corp')).closest('details') as HTMLDetailsElement
  closeDetails(supportCompanyGroup)
  const halfDetails = screen.getByRole('heading', { name: '하반기' }).closest('summary')!.parentElement as HTMLDetailsElement
  closeDetails(halfDetails)
  view.unmount()

  const restoredSupportView = renderApplications()
  const restoredSupportCompanyGroup = (await screen.findByText('Apply Corp')).closest('details') as HTMLDetailsElement
  expect(restoredSupportCompanyGroup.open).toBe(false)
  expect((screen.getByRole('heading', { name: '하반기' }).closest('summary')!.parentElement as HTMLDetailsElement).open).toBe(false)
  restoredSupportView.unmount()

  const companyView = renderApplications('/applications?groupBy=COMPANY')
  const companyViewGroup = (await screen.findByText('Apply Corp')).closest('details') as HTMLDetailsElement
  closeDetails(companyViewGroup)
  companyView.unmount()
  renderApplications('/applications?groupBy=COMPANY')
  expect(((await screen.findByText('Apply Corp')).closest('details') as HTMLDetailsElement).open).toBe(false)
})
