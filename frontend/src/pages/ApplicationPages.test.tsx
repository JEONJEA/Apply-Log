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
const companyApi = vi.hoisted(() => ({ listCompanies: vi.fn(), createCompany: vi.fn() }))
const postingApi = vi.hoisted(() => ({
  listJobPostings: vi.fn(), getJobPosting: vi.fn(), createJobPosting: vi.fn(), updateJobPosting: vi.fn(),
}))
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
const attachmentApi = vi.hoisted(() => ({
  listJobPostingAttachments: vi.fn(), uploadJobPostingAttachment: vi.fn(), updateJobPostingAttachment: vi.fn(),
  deleteJobPostingAttachment: vi.fn(), downloadJobPostingAttachment: vi.fn(), previewJobPostingAttachment: vi.fn(),
}))

vi.mock('../features/applications/api', () => applicationApi)
vi.mock('../features/companies/api', () => companyApi)
vi.mock('../features/job-postings/api', () => postingApi)
vi.mock('../features/recruitment-stages/api', () => stageApi)
vi.mock('../features/cover-letters/api', () => coverLetterApi)
vi.mock('../features/submission-files/api', () => submissionFileApi)
vi.mock('../features/job-posting-attachments/api', () => attachmentApi)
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
  postingApi.getJobPosting.mockResolvedValue({ ...posting, originalContent: null })
  attachmentApi.listJobPostingAttachments.mockResolvedValue([])
  stageApi.listRecruitmentStages.mockResolvedValue([])
  coverLetterApi.listCoverLetterQuestions.mockResolvedValue([])
  submissionFileApi.listSubmissionFiles.mockResolvedValue([])
  companyApi.createCompany.mockResolvedValue(company)
  postingApi.createJobPosting.mockResolvedValue({ ...posting, title: null, position: null, recruitmentDeadlineAt: null })
  applicationApi.createApplication.mockResolvedValue(detail)
  stageApi.createRecruitmentStage.mockResolvedValue({ id: 'stage-1' })
  coverLetterApi.createCoverLetterQuestion.mockResolvedValue({ id: 'question-1' })
  coverLetterApi.upsertCoverLetterAnswer.mockResolvedValue({ id: 'answer-1' })
  submissionFileApi.uploadSubmissionFile.mockResolvedValue({ id: 'file-1' })
  attachmentApi.uploadJobPostingAttachment.mockResolvedValue({ id: 'attachment-1' })
  vi.stubGlobal('crypto', { randomUUID: vi.fn(() => `draft-${Math.random()}`) })
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:preview'), revokeObjectURL: vi.fn() })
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

it('기업명만 입력하면 빈 선택 섹션을 건너뛰고 최소 지원 기록을 저장한다', async () => {
  renderRoutes('/applications/new')
  fireEvent.change(screen.getByLabelText('기업명'), { target: { value: '최소 기업' } })
  fireEvent.click(screen.getByRole('button', { name: '입력한 항목 저장' }))
  await waitFor(() => expect(companyApi.createCompany).toHaveBeenCalledWith({ name: '최소 기업', memo: null }))
  expect(postingApi.createJobPosting).toHaveBeenCalledWith(expect.objectContaining({ title: null, position: null, recruitmentDeadlineAt: null }))
  expect(applicationApi.createApplication).toHaveBeenCalledWith(expect.objectContaining({ applicationYear: null, half: null, status: null }))
  expect(stageApi.createRecruitmentStage).not.toHaveBeenCalled()
  expect(coverLetterApi.createCoverLetterQuestion).not.toHaveBeenCalled()
})

it('기본 정보 전에 붙여넣은 공고 캡처의 미리보기를 유지하고 저장한다', async () => {
  renderRoutes('/applications/new')
  const image = new File(['image'], 'clipboard.png', { type: 'image/png' })
  fireEvent.paste(screen.getByLabelText('채용공고 캡처 이미지 붙여넣기 영역'), { clipboardData: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => image }] } })
  expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:preview')
  fireEvent.change(screen.getByLabelText('기업명'), { target: { value: '캡처 기업' } })
  fireEvent.click(screen.getByRole('button', { name: '입력한 항목 저장' }))
  await waitFor(() => expect(attachmentApi.uploadJobPostingAttachment).toHaveBeenCalledWith(expect.objectContaining({ jobPostingId: posting.id })))
})

it('기업명과 자기소개서 또는 전형만 입력해 각각 저장한다', async () => {
  const first = renderRoutes('/applications/new')
  fireEvent.change(screen.getByLabelText('기업명'), { target: { value: '자소서 기업' } })
  fireEvent.change(screen.getByLabelText('자기소개서 1 문항'), { target: { value: '지원 동기' } })
  fireEvent.change(screen.getByLabelText('자기소개서 1 답변'), { target: { value: '답변 내용' } })
  fireEvent.click(screen.getByRole('button', { name: '입력한 항목 저장' }))
  await waitFor(() => expect(coverLetterApi.upsertCoverLetterAnswer).toHaveBeenCalled())
  first.unmount(); vi.clearAllMocks()
  companyApi.listCompanies.mockResolvedValue(page([company])); companyApi.createCompany.mockResolvedValue(company)
  postingApi.createJobPosting.mockResolvedValue(posting); applicationApi.createApplication.mockResolvedValue(detail)
  stageApi.createRecruitmentStage.mockResolvedValue({ id: 'stage-1' })
  renderRoutes('/applications/new')
  fireEvent.change(screen.getByLabelText('임시 기록 제목'), { target: { value: '기업 미정 전형 기록' } })
  fireEvent.change(screen.getByLabelText('전형 1 단계명'), { target: { value: '서류 전형' } })
  fireEvent.click(screen.getByRole('button', { name: '입력한 항목 저장' }))
  await waitFor(() => expect(stageApi.createRecruitmentStage).toHaveBeenCalledWith(expect.objectContaining({ applicationId: detail.id })))
  expect(applicationApi.createApplication).toHaveBeenCalledWith(expect.objectContaining({ jobPostingId: null, temporaryTitle: '기업 미정 전형 기록' }))
  expect(companyApi.createCompany).not.toHaveBeenCalled()
  expect(postingApi.createJobPosting).not.toHaveBeenCalled()
})

it('모든 항목을 입력하고 작성 순서와 무관하게 순차 저장한다', async () => {
  renderRoutes('/applications/new')
  const submission = new File(['resume'], 'resume.pdf', { type: 'application/pdf' })
  fireEvent.change(screen.getByLabelText('제출 파일 선택'), { target: { files: [submission] } })
  fireEvent.change(screen.getByLabelText('전형 1 단계명'), { target: { value: '면접' } })
  fireEvent.change(screen.getByLabelText('자기소개서 1 문항'), { target: { value: '문항' } })
  fireEvent.change(screen.getByLabelText('자기소개서 1 답변'), { target: { value: '답변' } })
  fireEvent.change(screen.getByLabelText('공고명'), { target: { value: '신입 채용' } })
  fireEvent.change(screen.getByLabelText('기업명'), { target: { value: '전체 기업' } })
  fireEvent.change(screen.getByLabelText('지원 연도'), { target: { value: '2026' } })
  fireEvent.click(screen.getByRole('button', { name: '입력한 항목 저장' }))
  await waitFor(() => expect(submissionFileApi.uploadSubmissionFile).toHaveBeenCalled())
  expect(stageApi.createRecruitmentStage).toHaveBeenCalled()
  expect(coverLetterApi.upsertCoverLetterAnswer).toHaveBeenCalled()
})

it('후속 저장 일부가 실패해도 기본 기록과 성공한 항목을 유지한다', async () => {
  stageApi.createRecruitmentStage.mockRejectedValue(new Error('stage failed'))
  renderRoutes('/applications/new')
  fireEvent.change(screen.getByLabelText('기업명'), { target: { value: '부분 성공 기업' } })
  fireEvent.change(screen.getByLabelText('전형 1 단계명'), { target: { value: '실패 전형' } })
  fireEvent.change(screen.getByLabelText('자기소개서 1 문항'), { target: { value: '성공 문항' } })
  fireEvent.click(screen.getByRole('button', { name: '입력한 항목 저장' }))
  expect(await screen.findByText(/기본 지원 기록과 성공한 항목은 저장되었습니다/)).toBeInTheDocument()
  expect(applicationApi.createApplication).toHaveBeenCalled()
  expect(coverLetterApi.createCoverLetterQuestion).toHaveBeenCalled()
  expect(screen.getByTestId('current-location')).toHaveTextContent('/applications/new')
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
  expect(await screen.findByText('등록된 자기소개서가 없습니다.')).toBeInTheDocument()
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
