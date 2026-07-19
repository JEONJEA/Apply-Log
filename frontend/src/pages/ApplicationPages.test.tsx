import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { ApplicationCreatePage } from './ApplicationCreatePage'
import { ApplicationDetailPage } from './ApplicationDetailPage'
import { ApplicationsPage } from './ApplicationsPage'

const applicationApi = vi.hoisted(() => ({
  listApplications: vi.fn(), getApplication: vi.fn(), createApplication: vi.fn(),
  updateApplication: vi.fn(), deleteApplication: vi.fn(),
}))
const companyApi = vi.hoisted(() => ({ listCompanies: vi.fn() }))
const postingApi = vi.hoisted(() => ({ listJobPostings: vi.fn() }))
const stageApi = vi.hoisted(() => ({
  listRecruitmentStages: vi.fn(), getRecruitmentStage: vi.fn(), createRecruitmentStage: vi.fn(),
  updateRecruitmentStage: vi.fn(), deleteRecruitmentStage: vi.fn(),
}))
const coverLetterApi = vi.hoisted(() => ({
  listCoverLetterQuestions: vi.fn(), createCoverLetterQuestion: vi.fn(), updateCoverLetterQuestion: vi.fn(),
  deleteCoverLetterQuestion: vi.fn(), upsertCoverLetterAnswer: vi.fn(), deleteCoverLetterAnswer: vi.fn(),
}))
const submissionFileApi = vi.hoisted(() => ({
  listSubmissionFiles: vi.fn(), uploadSubmissionFile: vi.fn(), updateSubmissionFile: vi.fn(),
  deleteSubmissionFile: vi.fn(), downloadSubmissionFile: vi.fn(),
}))

vi.mock('../features/applications/api', () => applicationApi)
vi.mock('../features/companies/api', () => companyApi)
vi.mock('../features/job-postings/api', () => postingApi)
vi.mock('../features/recruitment-stages/api', () => stageApi)
vi.mock('../features/cover-letters/api', () => coverLetterApi)
vi.mock('../features/submission-files/api', () => submissionFileApi)
vi.mock('../api/errors', () => ({ getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null }))

const company = { id: 'company-1', name: 'Apply Corp', memo: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }
const secondCompany = { ...company, id: 'company-2', name: 'Second Corp' }
const posting = { id: 'posting-1', companyId: company.id, companyName: company.name, title: '백엔드 채용', position: 'Backend',
  recruitmentStartAt: null, recruitmentDeadlineAt: '2026-12-31T00:00:00Z', sourceUrl: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }
const secondPosting = { ...posting, id: 'posting-2', companyId: secondCompany.id, companyName: secondCompany.name, title: '프론트엔드 채용', position: 'Frontend' }
const summary = { id: 'application-1', jobPostingId: posting.id, companyId: company.id, companyName: company.name,
  jobPostingTitle: posting.title, position: posting.position, applicationYear: 2026, half: 'FIRST_HALF' as const,
  employmentType: 'FULL_TIME' as const, appliedAt: '2026-03-01T00:00:00Z', status: 'APPLIED' as const,
  createdAt: '2026-03-01T00:00:00Z', updatedAt: '2026-03-02T00:00:00Z' }
const detail = { id: summary.id, jobPosting: { id: posting.id, companyId: company.id, companyName: company.name, title: posting.title, position: posting.position },
  applicationYear: 2026, half: 'FIRST_HALF' as const, employmentType: 'FULL_TIME' as const,
  appliedAt: summary.appliedAt, status: 'APPLIED' as const, memo: '지원 메모', createdAt: summary.createdAt, updatedAt: summary.updatedAt }
const page = <T,>(content: T[], pageNumber = 0, totalPages = content.length ? 1 : 0) => ({
  content, page: pageNumber, size: 20, totalElements: content.length, totalPages, first: pageNumber === 0, last: pageNumber + 1 >= totalPages,
})

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="current-location">{location.pathname}{location.search}</div>
}

function renderRoutes(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/applications" element={<><ApplicationsPage /><LocationProbe /></>} />
    <Route path="/applications/new" element={<><ApplicationCreatePage /><LocationProbe /></>} />
    <Route path="/applications/:applicationId" element={<><ApplicationDetailPage /><LocationProbe /></>} />
    <Route path="/companies/:companyId" element={<h1>기업 상세</h1>} />
    <Route path="/job-postings/:jobPostingId" element={<h1>채용공고 상세</h1>} />
  </Routes></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  applicationApi.listApplications.mockResolvedValue(page([summary]))
  applicationApi.getApplication.mockResolvedValue(detail)
  companyApi.listCompanies.mockResolvedValue(page([company, secondCompany]))
  postingApi.listJobPostings.mockImplementation(({ companyId }: { companyId?: string }) =>
    Promise.resolve(page(companyId === secondCompany.id ? [secondPosting] : [posting])))
  stageApi.listRecruitmentStages.mockResolvedValue([])
  coverLetterApi.listCoverLetterQuestions.mockResolvedValue([])
  submissionFileApi.listSubmissionFiles.mockResolvedValue([])
  vi.stubGlobal('confirm', vi.fn(() => true))
})

it('지원 목록의 로딩, 빈 데이터와 오류 상태를 표시한다', async () => {
  let resolve!: (value: ReturnType<typeof page>) => void
  applicationApi.listApplications.mockReturnValue(new Promise((done) => { resolve = done }))
  const loading = renderRoutes('/applications')
  expect(screen.getByRole('status')).toHaveTextContent('지원 기록을 불러오는 중')
  resolve(page([]))
  expect(await screen.findByText('조건에 맞는 지원 기록이 없습니다.')).toBeInTheDocument()
  loading.unmount()

  applicationApi.listApplications.mockRejectedValue({ apiError: { message: '목록 오류' } })
  renderRoutes('/applications')
  expect(await screen.findByRole('alert')).toHaveTextContent('목록 오류')
})

it('지원 목록에 한글 라벨과 상세 링크를 표시한다', async () => {
  renderRoutes('/applications')
  expect(await screen.findByRole('link', { name: company.name })).toHaveAttribute('href', `/applications/${summary.id}`)
  expect(screen.getByText(/2026년 상반기/)).toBeInTheDocument()
  expect(screen.getByText('정규직')).toBeInTheDocument()
  expect(screen.getByText('지원 완료', { selector: '.status-badge' })).toBeInTheDocument()
})

it('복수 상태와 고용 형태 필터를 URL에 동기화하고 새 검색을 첫 페이지로 조회한다', async () => {
  renderRoutes('/applications?page=3')
  await screen.findByText(company.name)
  fireEvent.change(screen.getByLabelText('지원 연도 필터'), { target: { value: '2026' } })
  fireEvent.change(screen.getByLabelText('반기 필터'), { target: { value: 'SECOND_HALF' } })
  fireEvent.change(screen.getByLabelText('기업명 필터'), { target: { value: 'Apply' } })
  fireEvent.change(screen.getByLabelText('직무 필터'), { target: { value: 'Backend' } })
  fireEvent.click(screen.getByLabelText('지원 완료'))
  fireEvent.click(screen.getByLabelText('전형 진행 중'))
  fireEvent.click(screen.getByLabelText('정규직'))
  fireEvent.click(screen.getByLabelText('인턴'))
  fireEvent.click(screen.getByRole('button', { name: '필터 적용' }))

  await waitFor(() => expect(applicationApi.listApplications).toHaveBeenLastCalledWith(expect.objectContaining({
    year: 2026, half: 'SECOND_HALF', companyName: 'Apply', position: 'Backend',
    status: ['APPLIED', 'IN_PROGRESS'], employmentType: ['FULL_TIME', 'INTERN'], page: 0,
  })))
  const location = screen.getByTestId('current-location').textContent ?? ''
  expect(location).toContain('status=APPLIED')
  expect(location).toContain('status=IN_PROGRESS')
  expect(location).toContain('employmentType=FULL_TIME')
  expect(location).toContain('page=0')
})

it('필터 초기화 시 전체 목록 첫 페이지를 조회한다', async () => {
  renderRoutes('/applications?year=2026&status=FAILED&page=2')
  await waitFor(() => expect(applicationApi.listApplications).toHaveBeenCalledWith(expect.objectContaining({ year: 2026, page: 2 })))
  fireEvent.click(screen.getByRole('button', { name: '필터 초기화' }))
  await waitFor(() => expect(applicationApi.listApplications).toHaveBeenLastCalledWith(expect.objectContaining({ year: undefined, page: 0 })))
  expect(screen.getByTestId('current-location')).toHaveTextContent('/applications')
})

it('등록 폼의 지원 연도를 검증한다', async () => {
  renderRoutes('/applications/new')
  fireEvent.change(await screen.findByLabelText('지원 연도'), { target: { value: '26' } })
  fireEvent.click(screen.getByRole('button', { name: '지원 기록 등록' }))
  expect(await screen.findByText('지원 연도는 4자리로 입력해 주세요.')).toBeInTheDocument()
  expect(applicationApi.createApplication).not.toHaveBeenCalled()
})

it('기업 변경 시 채용공고 선택을 초기화하고 선택한 공고로 등록한다', async () => {
  applicationApi.createApplication.mockResolvedValue(detail)
  renderRoutes('/applications/new')
  await screen.findByRole('option', { name: company.name })
  fireEvent.change(screen.getByLabelText('기업'), { target: { value: company.id } })
  await waitFor(() => expect(postingApi.listJobPostings).toHaveBeenCalledWith(expect.objectContaining({ companyId: company.id })))
  await screen.findByRole('option', { name: /백엔드 채용/ })
  fireEvent.change(screen.getByLabelText('채용공고'), { target: { value: posting.id } })
  fireEvent.change(screen.getByLabelText('기업'), { target: { value: secondCompany.id } })
  expect(screen.getByLabelText('채용공고')).toHaveValue('')
  await screen.findByRole('option', { name: /프론트엔드 채용/ })
  fireEvent.change(screen.getByLabelText('채용공고'), { target: { value: secondPosting.id } })
  fireEvent.click(screen.getByRole('button', { name: '지원 기록 등록' }))

  await waitFor(() => expect(applicationApi.createApplication.mock.calls[0][0]).toEqual(expect.objectContaining({
    jobPostingId: secondPosting.id, applicationYear: new Date().getFullYear(), status: 'PLANNED',
  })))
  await waitFor(() => expect(screen.getByTestId('current-location')).toHaveTextContent(`/applications/${detail.id}`))
})

it('지원 상세에서 연결 자원, 메모, 전형 절차, 자기소개서와 제출 파일 영역을 표시한다', async () => {
  renderRoutes(`/applications/${detail.id}`)
  expect(await screen.findByRole('heading', { name: company.name })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: posting.title })).toHaveAttribute('href', `/job-postings/${posting.id}`)
  expect(screen.getByRole('link', { name: company.name })).toHaveAttribute('href', `/companies/${company.id}`)
  expect(screen.getByText(detail.memo)).toBeInTheDocument()
  expect(screen.getByText(/생성 .* · 수정/)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '전형 절차' })).toBeInTheDocument()
  expect(await screen.findByText('등록된 전형 절차가 없습니다.')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '자기소개서' })).toBeInTheDocument()
  expect(await screen.findByText('등록된 자기소개서 문항이 없습니다.')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '제출 파일' })).toBeInTheDocument()
  expect(await screen.findByText('등록된 제출 파일이 없습니다.')).toBeInTheDocument()
})

it('상태 변경을 확인한 뒤 수정하고 지원 기록을 삭제한다', async () => {
  const changed = { ...detail, status: 'PASSED' as const }
  applicationApi.updateApplication.mockResolvedValue(changed)
  applicationApi.deleteApplication.mockResolvedValue(undefined)
  renderRoutes(`/applications/${detail.id}`)
  fireEvent.click(await screen.findByRole('button', { name: '지원 기록 수정' }))
  expect(screen.getByText(/연결된 채용공고는 수정할 수 없습니다/)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('지원 상태'), { target: { value: 'PASSED' } })
  fireEvent.click(screen.getByRole('button', { name: '수정 저장' }))
  await waitFor(() => expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('합격')))
  await waitFor(() => expect(applicationApi.updateApplication.mock.calls[0][0]).toEqual(expect.objectContaining({ id: detail.id })))
  fireEvent.click(await screen.findByRole('button', { name: '지원 기록 삭제' }))
  await waitFor(() => expect(applicationApi.deleteApplication.mock.calls[0][0]).toBe(detail.id))
  expect(screen.getByTestId('current-location')).toHaveTextContent('/applications')
})
