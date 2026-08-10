import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
const storedFile = { id: 'file-existing', applicationId: 'application-1', fileType: 'RESUME' as const, originalFileName: '이력서.pdf', contentType: 'application/pdf', fileSize: 100, description: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', downloadUrl: '/download' }
const storedAttachment = { id: 'attachment-existing', jobPostingId: posting.id, attachmentType: 'SCREENSHOT' as const, originalFileName: '공고.png', contentType: 'image/png', fileSize: 100, description: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', downloadUrl: '/download' }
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
  attachmentApi.previewJobPostingAttachment.mockResolvedValue(new Blob(['preview'], { type: 'image/png' }))
  stageApi.listRecruitmentStages.mockResolvedValue([])
  coverLetterApi.listCoverLetterQuestions.mockResolvedValue([])
  submissionFileApi.listSubmissionFiles.mockResolvedValue([])
  companyApi.createCompany.mockResolvedValue(company)
  postingApi.createJobPosting.mockResolvedValue({ ...posting, title: null, position: null, recruitmentDeadlineAt: null })
  applicationApi.createApplication.mockResolvedValue(detail)
  stageApi.createRecruitmentStage.mockResolvedValue({ id: 'stage-1' })
  coverLetterApi.createCoverLetterQuestion.mockResolvedValue({ id: 'question-1' })
  coverLetterApi.upsertCoverLetterAnswer.mockResolvedValue({ id: 'answer-1' })
  submissionFileApi.uploadSubmissionFile.mockImplementation(({ file, fileType, description }: { file: File; fileType: string; description: string | null }) => Promise.resolve({ ...storedFile, id: `saved-${file.name}`, originalFileName: file.name, contentType: file.type, fileSize: file.size, fileType, description }))
  attachmentApi.uploadJobPostingAttachment.mockImplementation(({ file, attachmentType, description }: { file: File; attachmentType: string; description: string | null }) => Promise.resolve({ ...storedAttachment, id: `saved-${file.name}`, originalFileName: file.name, contentType: file.type, fileSize: file.size, attachmentType, description }))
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
  expect(await screen.findByText('아직 등록된 지원 기록이 없습니다.')).toBeInTheDocument()
  loading.unmount()

  applicationApi.listApplications.mockRejectedValue({ apiError: { message: '목록 오류' } })
  renderRoutes('/applications')
  expect(await screen.findByRole('alert')).toHaveTextContent('목록 오류')
})

it('지원 목록에 한글 라벨과 상세 링크를 표시한다', async () => {
  renderRoutes('/applications')
  expect(await screen.findByRole('link', { name: company.name })).toHaveAttribute('href', `/applications/${summary.id}`)
  expect(screen.getByText('2026년')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '상반기' })).toBeInTheDocument()
  const record = screen.getByRole('article')
  expect(within(record).queryByText('정규직')).not.toBeInTheDocument()
  expect(within(record).queryByText('지원 완료', { selector: '.status-badge' })).not.toBeInTheDocument()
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

it('지원 연도를 직접 입력하지 않고 연도 목록에서 선택해 저장한다', async () => {
  renderRoutes('/applications/new')
  fireEvent.change(screen.getByLabelText('기업명'), { target: { value: '연도 선택 기업' } })
  const year = screen.getByRole('combobox', { name: '지원 연도' })
  const currentYear = new Date().getFullYear()
  expect(screen.getByRole('option', { name: `${currentYear + 1}년` })).toBeInTheDocument()
  expect(screen.getByRole('option', { name: '2000년' })).toBeInTheDocument()
  fireEvent.change(year, { target: { value: String(currentYear) } })
  fireEvent.click(screen.getByRole('button', { name: '입력한 항목 저장' }))

  await waitFor(() => expect(applicationApi.createApplication).toHaveBeenCalledWith(expect.objectContaining({ applicationYear: currentYear })))
})

it('새 지원 화면에서 채용공고 원본 텍스트와 이미지·PDF·붙여넣기 파일을 한 영역에서 저장한다', async () => {
  renderRoutes('/applications/new')
  expect(screen.getByRole('heading', { name: '채용공고 원본' })).toBeInTheDocument()
  expect(screen.queryByLabelText('공고 원문')).not.toBeInTheDocument()
  expect(screen.queryByText('채용공고 자료', { selector: 'summary' })).not.toBeInTheDocument()
  const sourceText = screen.getByLabelText('채용공고 원본 텍스트')
  fireEvent.change(sourceText, { target: { value: '여러 줄 JD\nSpring 개발' } })
  fireEvent.change(screen.getByLabelText('기업명'), { target: { value: '원본 통합 기업' } })
  const image = new File(['image'], '공고.png', { type: 'image/png' })
  const pdf = new File(['pdf'], '공고.pdf', { type: 'application/pdf' })
  fireEvent.change(screen.getByLabelText('원본 파일 추가'), { target: { files: [image, pdf] } })
  fireEvent.change(screen.getAllByLabelText('파일 설명 (선택)')[1], { target: { value: 'PDF 원본' } })
  expect(screen.getByRole('img', { name: '공고.png' })).toHaveAttribute('src', 'blob:preview')
  expect(screen.getByLabelText('공고.pdf PDF 미리보기')).toHaveAttribute('data', 'blob:preview')
  const pasted = new File(['clipboard'], 'clipboard.png', { type: 'image/png' })
  fireEvent.paste(screen.getByLabelText('캡처 이미지 붙여넣기'), { clipboardData: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => pasted }] } })
  fireEvent.click(screen.getByRole('button', { name: '입력한 항목 저장' }))

  await waitFor(() => expect(postingApi.createJobPosting).toHaveBeenCalledWith(expect.objectContaining({ originalContent: '여러 줄 JD\nSpring 개발' })))
  await waitFor(() => expect(attachmentApi.uploadJobPostingAttachment).toHaveBeenCalledTimes(3))
  expect(attachmentApi.uploadJobPostingAttachment).toHaveBeenCalledWith(expect.objectContaining({ file: pdf, description: 'PDF 원본' }))
  expect(await screen.findByText('지원 기록이 저장되었습니다.')).toBeInTheDocument()
})

it('기본 정보 전에 붙여넣은 공고 캡처의 미리보기를 유지하고 저장한다', async () => {
  renderRoutes('/applications/new')
  const image = new File(['image'], 'clipboard.png', { type: 'image/png' })
  fireEvent.paste(screen.getByLabelText('캡처 이미지 붙여넣기'), { clipboardData: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => image }] } })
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
  fireEvent.change(screen.getByLabelText('제출 파일 추가'), { target: { files: [submission] } })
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
  expect(screen.getByRole('heading', { name: '채용공고 원본' })).toBeInTheDocument()
  expect(await screen.findByText('저장된 채용공고 원본이 없습니다.')).toBeInTheDocument()
})

it('지원 상세에서 저장된 원본 텍스트와 파일을 표시하고 공백뿐인 텍스트를 null로 저장한다', async () => {
  postingApi.getJobPosting.mockResolvedValue({ ...posting, originalContent: '저장된 JD\n두 번째 줄' })
  attachmentApi.listJobPostingAttachments.mockResolvedValue([storedAttachment])
  postingApi.updateJobPosting.mockResolvedValue({ ...posting, originalContent: null })
  renderRoutes(`/applications/${detail.id}`)

  expect(await screen.findByText(/저장된 JD/, { selector: '.original-content' })).toHaveTextContent('저장된 JD 두 번째 줄')
  expect(screen.getByText(storedAttachment.originalFileName)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '전체 수정' }))
  fireEvent.change(screen.getByLabelText('채용공고 원본 텍스트'), { target: { value: '   ' } })
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])

  await waitFor(() => expect(postingApi.updateJobPosting).toHaveBeenCalledWith({ id: posting.id, input: { originalContent: null } }))
  expect(attachmentApi.updateJobPostingAttachment).not.toHaveBeenCalled()
  expect(attachmentApi.deleteJobPostingAttachment).not.toHaveBeenCalled()
  expect(await screen.findByText('지원 기록이 저장되었습니다.')).toBeInTheDocument()
})

it('상세 화면은 단일 전체 수정 모드에서 지원·공고·신규 전형을 함께 저장한다', async () => {
  applicationApi.updateApplication.mockResolvedValue({ ...detail, status: 'PASSED' })
  postingApi.updateJobPosting.mockResolvedValue({ ...posting, title: '수정 공고' })
  stageApi.createRecruitmentStage.mockResolvedValue({ id: 'stage-1', name: '서류 전형' })
  renderRoutes(`/applications/${detail.id}`)

  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  expect(screen.queryByRole('button', { name: '지원 기록 수정' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '채용공고 정보 수정' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '전형 절차 추가' })).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('지원 상태'), { target: { value: 'PASSED' } })
  fireEvent.change(screen.getByLabelText('공고명'), { target: { value: '수정 공고' } })
  fireEvent.click(screen.getByRole('button', { name: '전형 절차 추가' }))
  fireEvent.change(screen.getByLabelText('단계명'), { target: { value: '서류 전형' } })
  expect(stageApi.createRecruitmentStage).not.toHaveBeenCalled()

  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  await waitFor(() => expect(postingApi.updateJobPosting).toHaveBeenCalledWith(expect.objectContaining({ id: posting.id })))
  expect(applicationApi.updateApplication).toHaveBeenCalledWith(expect.objectContaining({ id: detail.id }))
  expect(stageApi.createRecruitmentStage).toHaveBeenCalledWith(expect.objectContaining({ applicationId: detail.id }))
  expect(await screen.findByText('지원 기록이 저장되었습니다.')).toBeInTheDocument()
  expect(screen.queryByText('지원 정보 저장 완료')).not.toBeInTheDocument()
  expect(screen.queryByText('채용공고 정보 저장 완료')).not.toBeInTheDocument()
  expect(screen.queryByText('전형 절차 저장 완료')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '전체 수정' })).toBeInTheDocument()
})

it('전체 저장 후 전형 목록을 다시 조회하면 새 전형을 상세 화면에 표시한다', async () => {
  const created = {
    id: 'stage-created', applicationId: detail.id, name: '서류 전형', sequence: 1,
    scheduledAt: null, completedAt: null, status: 'PENDING' as const, memo: null,
    createdAt: '2026-07-23T00:00:00Z', updatedAt: '2026-07-23T00:00:00Z',
  }
  stageApi.createRecruitmentStage.mockResolvedValue(created)
  stageApi.listRecruitmentStages
    .mockResolvedValueOnce([])
    .mockResolvedValue([created])
  renderRoutes(`/applications/${detail.id}`)

  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.click(screen.getByRole('button', { name: '전형 절차 추가' }))
  fireEvent.change(screen.getByLabelText('단계명'), { target: { value: created.name } })
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])

  expect(await screen.findByText('지원 기록이 저장되었습니다.')).toBeInTheDocument()
  expect(await screen.findByText(/1\. 서류 전형/)).toBeInTheDocument()
  expect(stageApi.listRecruitmentStages).toHaveBeenCalledTimes(2)
})

it('전형 생성 성공 응답을 저장 직후 상세 목록 캐시에도 반영한다', async () => {
  const created = {
    id: 'stage-created', applicationId: detail.id, name: '서류 전형', sequence: 1,
    scheduledAt: null, completedAt: null, status: 'PENDING' as const, memo: null,
    createdAt: '2026-07-23T00:00:00Z', updatedAt: '2026-07-23T00:00:00Z',
  }
  stageApi.createRecruitmentStage.mockResolvedValue(created)
  renderRoutes(`/applications/${detail.id}`)

  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.click(screen.getByRole('button', { name: '전형 절차 추가' }))
  fireEvent.change(screen.getByLabelText('단계명'), { target: { value: created.name } })
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])

  expect(await screen.findByText(/1\. 서류 전형/)).toBeInTheDocument()
})

it('기존 전형 수정·삭제 예정과 신규 전형 삭제는 전체 저장 전 서버에 반영하지 않는다', async () => {
  const existing = { id: 'stage-existing', applicationId: detail.id, name: '1차 면접', sequence: 1, scheduledAt: null, completedAt: null, status: 'PENDING' as const, memo: null, createdAt: detail.createdAt, updatedAt: detail.updatedAt }
  stageApi.listRecruitmentStages.mockResolvedValue([existing])
  stageApi.updateRecruitmentStage.mockResolvedValue({ ...existing, name: '실무 면접' })
  stageApi.deleteRecruitmentStage.mockResolvedValue(undefined)
  renderRoutes(`/applications/${detail.id}`)

  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.change(screen.getByLabelText('단계명'), { target: { value: '실무 면접' } })
  fireEvent.click(screen.getByRole('button', { name: '전형 절차 추가' }))
  fireEvent.click(screen.getAllByRole('button', { name: '삭제 예정' })[1])
  expect(stageApi.updateRecruitmentStage).not.toHaveBeenCalled()
  expect(stageApi.deleteRecruitmentStage).not.toHaveBeenCalled()
  expect(stageApi.createRecruitmentStage).not.toHaveBeenCalled()

  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  await waitFor(() => expect(stageApi.updateRecruitmentStage).toHaveBeenCalledWith(expect.objectContaining({ stageId: existing.id })))
  expect(stageApi.deleteRecruitmentStage).not.toHaveBeenCalled()
  expect(stageApi.createRecruitmentStage).not.toHaveBeenCalled()
})

it('삭제 예정 기존 전형은 전체 저장 시에만 삭제하고, 취소는 로컬 변경을 폐기한다', async () => {
  const existing = { id: 'stage-existing', applicationId: detail.id, name: '1차 면접', sequence: 1, scheduledAt: null, completedAt: null, status: 'PENDING' as const, memo: null, createdAt: detail.createdAt, updatedAt: detail.updatedAt }
  stageApi.listRecruitmentStages.mockResolvedValue([existing])
  stageApi.deleteRecruitmentStage.mockResolvedValue(undefined)
  renderRoutes(`/applications/${detail.id}`)

  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.click(screen.getByRole('button', { name: '삭제 예정' }))
  fireEvent.click(screen.getByRole('button', { name: '취소' }))
  expect(window.confirm).toHaveBeenCalledWith('저장하지 않은 변경사항이 있습니다. 취소하시겠습니까?')
  expect(stageApi.deleteRecruitmentStage).not.toHaveBeenCalled()
  expect(await screen.findByText(/1\. 1차 면접/)).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: '전체 수정' }))
  fireEvent.click(screen.getByRole('button', { name: '삭제 예정' }))
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  await waitFor(() => expect(stageApi.deleteRecruitmentStage).toHaveBeenCalledWith({ applicationId: detail.id, stageId: existing.id }))
})

it('부분 실패에서는 수정 모드와 실패한 전형 입력을 유지하고 성공한 요청을 반복하지 않는다', async () => {
  applicationApi.updateApplication.mockResolvedValue({ ...detail, memo: '변경 메모' })
  stageApi.createRecruitmentStage.mockRejectedValueOnce({ apiError: { message: '순서가 중복되었습니다.' } })
  renderRoutes(`/applications/${detail.id}`)

  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.change(screen.getByLabelText('메모'), { target: { value: '변경 메모' } })
  fireEvent.click(screen.getByRole('button', { name: '전형 절차 추가' }))
  fireEvent.change(screen.getByLabelText('단계명'), { target: { value: '재시도 전형' } })
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  expect(await screen.findByRole('alert')).toHaveTextContent('순서가 중복되었습니다.')
  expect(screen.queryByText(/저장 완료/)).not.toBeInTheDocument()
  expect(screen.getByLabelText('단계명')).toHaveValue('재시도 전형')
  expect(screen.getAllByRole('button', { name: '전체 저장' })).toHaveLength(2)

  stageApi.createRecruitmentStage.mockResolvedValueOnce({ id: 'stage-retry', name: '재시도 전형' })
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  await waitFor(() => expect(stageApi.createRecruitmentStage).toHaveBeenCalledTimes(2))
  expect(applicationApi.updateApplication).toHaveBeenCalledTimes(1)
})

it('빈 자기소개서도 전체 수정에서 문항과 답변을 추가해 한 번에 저장한다', async () => {
  const createdQuestion = { id: 'question-new', applicationId: detail.id, content: '지원 동기', sequence: 1, characterLimit: 10, answer: null, createdAt: detail.createdAt, updatedAt: detail.updatedAt }
  const savedAnswer = { id: 'answer-new', content: '답변 내용', characterCount: 5, status: 'DRAFT' as const, submittedAt: null, createdAt: detail.createdAt, updatedAt: detail.updatedAt }
  coverLetterApi.listCoverLetterQuestions.mockResolvedValueOnce([]).mockResolvedValue([{ ...createdQuestion, answer: savedAnswer }])
  coverLetterApi.createCoverLetterQuestion.mockResolvedValue(createdQuestion)
  coverLetterApi.upsertCoverLetterAnswer.mockResolvedValue(savedAnswer)
  renderRoutes(`/applications/${detail.id}`)

  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.click(screen.getByRole('button', { name: '자기소개서 문항 추가' }))
  fireEvent.change(screen.getByLabelText('문항'), { target: { value: '지원 동기' } })
  fireEvent.change(screen.getByLabelText('권장 글자 수'), { target: { value: '10' } })
  fireEvent.change(screen.getByLabelText('답변 내용'), { target: { value: '답변 내용' } })
  expect(coverLetterApi.createCoverLetterQuestion).not.toHaveBeenCalled()
  expect(coverLetterApi.upsertCoverLetterAnswer).not.toHaveBeenCalled()

  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  await waitFor(() => expect(coverLetterApi.createCoverLetterQuestion).toHaveBeenCalledWith({ applicationId: detail.id, input: { content: '지원 동기', sequence: 1, characterLimit: 10 } }))
  expect(coverLetterApi.upsertCoverLetterAnswer).toHaveBeenCalledWith({ applicationId: detail.id, questionId: createdQuestion.id, input: { content: '답변 내용', status: 'DRAFT' } })
  expect(await screen.findByText('지원 동기')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '문항 저장' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '답변 저장' })).not.toBeInTheDocument()
})

it('자기소개서의 문항과 답변 변경은 각각 필요한 API만 호출한다', async () => {
  const question = { id: 'question-1', applicationId: detail.id, content: '기존 문항', sequence: 1, characterLimit: 10, answer: { id: 'answer-1', content: '기존 답변', characterCount: 5, status: 'DRAFT' as const, submittedAt: null, createdAt: detail.createdAt, updatedAt: detail.updatedAt }, createdAt: detail.createdAt, updatedAt: detail.updatedAt }
  coverLetterApi.listCoverLetterQuestions.mockResolvedValue([question])
  coverLetterApi.updateCoverLetterQuestion.mockResolvedValue({ ...question, content: '수정 문항' })
  renderRoutes(`/applications/${detail.id}`)
  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.change(screen.getByLabelText('문항'), { target: { value: '수정 문항' } })
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  await waitFor(() => expect(coverLetterApi.updateCoverLetterQuestion).toHaveBeenCalledWith(expect.objectContaining({ questionId: question.id })))
  expect(coverLetterApi.upsertCoverLetterAnswer).not.toHaveBeenCalled()
})

it('문항 생성 후 답변 실패는 실제 questionId를 유지해 재시도 시 문항을 중복 생성하지 않는다', async () => {
  const createdQuestion = { id: 'question-retry', applicationId: detail.id, content: '재시도 문항', sequence: 1, characterLimit: null, answer: null, createdAt: detail.createdAt, updatedAt: detail.updatedAt }
  coverLetterApi.createCoverLetterQuestion.mockResolvedValue(createdQuestion)
  coverLetterApi.upsertCoverLetterAnswer.mockRejectedValueOnce({ apiError: { message: '답변 저장 오류' } })
  renderRoutes(`/applications/${detail.id}`)
  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.click(screen.getByRole('button', { name: '자기소개서 문항 추가' }))
  fireEvent.change(screen.getByLabelText('문항'), { target: { value: '재시도 문항' } })
  fireEvent.change(screen.getByLabelText('답변 내용'), { target: { value: '실패 답변' } })
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  expect(await screen.findByRole('alert')).toHaveTextContent('답변 저장 오류')
  expect(screen.getByLabelText('답변 내용')).toHaveValue('실패 답변')
  expect(coverLetterApi.createCoverLetterQuestion).toHaveBeenCalledTimes(1)

  coverLetterApi.upsertCoverLetterAnswer.mockResolvedValueOnce({ id: 'answer-retry', content: '실패 답변', characterCount: 5, status: 'DRAFT', submittedAt: null, createdAt: detail.createdAt, updatedAt: detail.updatedAt })
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  await waitFor(() => expect(coverLetterApi.upsertCoverLetterAnswer).toHaveBeenCalledTimes(2))
  expect(coverLetterApi.createCoverLetterQuestion).toHaveBeenCalledTimes(1)
})

it('자기소개서 답변의 20,000 코드 포인트 초과는 전체 저장을 막고 초안에 유지한다', async () => {
  renderRoutes(`/applications/${detail.id}`)
  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.click(screen.getByRole('button', { name: '자기소개서 문항 추가' }))
  fireEvent.change(screen.getByLabelText('문항'), { target: { value: '긴 답변 문항' } })
  fireEvent.change(screen.getByLabelText('답변 내용'), { target: { value: '😀'.repeat(20_001) } })
  expect(screen.getByText('답변은 최대 20,000자까지 작성할 수 있습니다.')).toBeInTheDocument()
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  expect(await screen.findByRole('alert')).toHaveTextContent('최대 20,000자')
  expect(coverLetterApi.createCoverLetterQuestion).toHaveBeenCalledTimes(1)
  expect(coverLetterApi.upsertCoverLetterAnswer).not.toHaveBeenCalled()
  expect(screen.getByLabelText('답변 내용')).toHaveValue('😀'.repeat(20_001))
})

it('전체 저장으로 제출 파일과 채용공고 원본 파일의 수정·업로드·삭제를 순서대로 반영한다', async () => {
  const deleteFile = { ...storedFile, id: 'file-delete', originalFileName: '삭제.pdf' }
  const deleteAttachment = { ...storedAttachment, id: 'attachment-delete', originalFileName: '삭제.png' }
  submissionFileApi.listSubmissionFiles.mockResolvedValue([storedFile, deleteFile])
  attachmentApi.listJobPostingAttachments.mockResolvedValue([storedAttachment, deleteAttachment])
  submissionFileApi.updateSubmissionFile.mockResolvedValue({ ...storedFile, fileType: 'CERTIFICATE' })
  submissionFileApi.deleteSubmissionFile.mockResolvedValue(undefined)
  attachmentApi.updateJobPostingAttachment.mockResolvedValue({ ...storedAttachment, description: '수정 설명' })
  attachmentApi.deleteJobPostingAttachment.mockResolvedValue(undefined)
  renderRoutes(`/applications/${detail.id}`)
  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))

  fireEvent.change(screen.getByLabelText('채용공고 원본 텍스트'), { target: { value: '수정한 원본 텍스트' } })
  fireEvent.change(screen.getAllByLabelText('제출 문서 유형')[0], { target: { value: 'CERTIFICATE' } })
  fireEvent.click(screen.getAllByRole('button', { name: '삭제 예정' })[1])
  fireEvent.change(screen.getByLabelText('제출 파일 추가'), { target: { files: [new File(['new'], '경력.pdf', { type: 'application/pdf' })] } })
  fireEvent.change(screen.getAllByLabelText('원본 파일 유형')[0], { target: { value: 'OTHER' } })
  fireEvent.click(screen.getAllByRole('button', { name: '삭제 예정' })[2])
  fireEvent.change(screen.getByLabelText('원본 파일 추가'), { target: { files: [new File(['pdf'], '공고.pdf', { type: 'application/pdf' })] } })
  expect(submissionFileApi.uploadSubmissionFile).not.toHaveBeenCalled()
  expect(attachmentApi.uploadJobPostingAttachment).not.toHaveBeenCalled()
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])

  await waitFor(() => expect(submissionFileApi.updateSubmissionFile).toHaveBeenCalledWith(expect.objectContaining({ fileId: storedFile.id })))
  expect(postingApi.updateJobPosting).toHaveBeenCalledWith({ id: posting.id, input: { originalContent: '수정한 원본 텍스트' } })
  expect(submissionFileApi.uploadSubmissionFile).toHaveBeenCalledWith(expect.objectContaining({ applicationId: detail.id }))
  expect(submissionFileApi.deleteSubmissionFile).toHaveBeenCalledWith({ applicationId: detail.id, fileId: deleteFile.id })
  expect(attachmentApi.updateJobPostingAttachment).toHaveBeenCalledWith(expect.objectContaining({ attachmentId: storedAttachment.id }))
  expect(attachmentApi.uploadJobPostingAttachment).toHaveBeenCalledWith(expect.objectContaining({ jobPostingId: posting.id }))
  expect(attachmentApi.deleteJobPostingAttachment).toHaveBeenCalledWith({ jobPostingId: posting.id, attachmentId: deleteAttachment.id })
  expect(submissionFileApi.updateSubmissionFile.mock.invocationCallOrder[0]).toBeLessThan(submissionFileApi.uploadSubmissionFile.mock.invocationCallOrder[0])
  expect(submissionFileApi.uploadSubmissionFile.mock.invocationCallOrder[0]).toBeLessThan(submissionFileApi.deleteSubmissionFile.mock.invocationCallOrder[0])
  expect(postingApi.updateJobPosting.mock.invocationCallOrder[0]).toBeLessThan(attachmentApi.uploadJobPostingAttachment.mock.invocationCallOrder[0])
})

it('일부 파일 업로드 실패 후 성공 항목은 중복 업로드하지 않고 실패 초안을 재시도한다', async () => {
  let attempts = 0
  submissionFileApi.uploadSubmissionFile.mockImplementation(({ file }: { file: File }) => {
    attempts += 1
    if (file.name === '실패.pdf' && attempts < 3) return Promise.reject({ apiError: { message: '업로드 실패' } })
    return Promise.resolve({ ...storedFile, id: `saved-${file.name}`, originalFileName: file.name, fileSize: file.size })
  })
  renderRoutes(`/applications/${detail.id}`)
  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.change(screen.getByLabelText('제출 파일 추가'), { target: { files: [new File(['a'], '성공.pdf', { type: 'application/pdf' }), new File(['b'], '실패.pdf', { type: 'application/pdf' })] } })
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  expect(await screen.findByText("제출 파일 '실패.pdf' 저장 실패: 업로드 실패")).toBeInTheDocument()
  expect(screen.getByText('실패.pdf')).toBeInTheDocument()
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  await waitFor(() => expect(submissionFileApi.uploadSubmissionFile).toHaveBeenCalledTimes(3))
  expect(submissionFileApi.uploadSubmissionFile.mock.calls.filter(([input]) => input.file.name === '성공.pdf')).toHaveLength(1)
})

it('붙여넣은 이미지를 로컬 미리보기로 유지하고 제거·취소 때 Object URL을 해제한다', async () => {
  renderRoutes(`/applications/${detail.id}`)
  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  const zone = screen.getByLabelText('캡처 이미지 붙여넣기')
  const image = new File(['png'], 'clipboard.png', { type: 'image/png' })
  fireEvent.paste(zone, { clipboardData: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => image }] } })
  expect(screen.getByRole('img', { name: /채용공고_캡처_/ })).toHaveAttribute('src', 'blob:preview')
  expect(attachmentApi.uploadJobPostingAttachment).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: '신규 원본 파일 제거' }))
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
  fireEvent.paste(zone, { clipboardData: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => image }] } })
  fireEvent.click(screen.getByRole('button', { name: '취소' }))
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  expect(attachmentApi.uploadJobPostingAttachment).not.toHaveBeenCalled()
})

it('신규 원본 파일이 남은 채 상세 화면을 닫으면 Object URL을 해제한다', async () => {
  const view = renderRoutes(`/applications/${detail.id}`)
  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.change(screen.getByLabelText('원본 파일 추가'), {
    target: { files: [new File(['png'], '종료.png', { type: 'image/png' })] },
  })
  expect(screen.getByRole('img', { name: '종료.png' })).toHaveAttribute('src', 'blob:preview')
  view.unmount()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
})

it('원본 파일 일부 업로드 실패 후 성공 이미지는 중복 업로드하지 않고 실패 PDF를 유지한다', async () => {
  attachmentApi.uploadJobPostingAttachment.mockImplementation(({ file }: { file: File }) => file.name === '실패.pdf'
    ? Promise.reject({ apiError: { message: 'PDF 업로드 실패' } })
    : Promise.resolve({ ...storedAttachment, id: `saved-${file.name}`, originalFileName: file.name, contentType: file.type, fileSize: file.size }))
  renderRoutes(`/applications/${detail.id}`)
  fireEvent.click(await screen.findByRole('button', { name: '전체 수정' }))
  fireEvent.change(screen.getByLabelText('원본 파일 추가'), { target: { files: [new File(['png'], '성공.png', { type: 'image/png' }), new File(['pdf'], '실패.pdf', { type: 'application/pdf' })] } })
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  expect(await screen.findByText("채용공고 원본 파일 '실패.pdf' 업로드 실패: PDF 업로드 실패")).toBeInTheDocument()
  expect(screen.getByText('실패.pdf')).toBeInTheDocument()
  expect(screen.getByLabelText('실패.pdf PDF 미리보기')).toHaveAttribute('data', 'blob:preview')
  attachmentApi.uploadJobPostingAttachment.mockImplementation(({ file }: { file: File }) => Promise.resolve({ ...storedAttachment, id: `saved-${file.name}`, originalFileName: file.name, contentType: file.type, fileSize: file.size }))
  fireEvent.click(screen.getAllByRole('button', { name: '전체 저장' })[0])
  await waitFor(() => expect(attachmentApi.uploadJobPostingAttachment).toHaveBeenCalledTimes(3))
  expect(attachmentApi.uploadJobPostingAttachment.mock.calls.filter(([input]) => input.file.name === '성공.png')).toHaveLength(1)
})
