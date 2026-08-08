import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { JobPostingForm } from '../features/job-postings/components/JobPostingForm'
import { CompaniesPage } from './CompaniesPage'
import { CompanyDetailPage } from './CompanyDetailPage'
import { JobPostingDetailPage } from './JobPostingDetailPage'

const companyApi = vi.hoisted(() => ({
  listCompanies: vi.fn(), getCompany: vi.fn(), createCompany: vi.fn(), updateCompany: vi.fn(), deleteCompany: vi.fn(),
  getCompanyDeletionPreview: vi.fn(), moveCompanyToTrash: vi.fn(),
}))
const postingApi = vi.hoisted(() => ({ listJobPostings: vi.fn(), getJobPosting: vi.fn(), createJobPosting: vi.fn(), updateJobPosting: vi.fn(), deleteJobPosting: vi.fn() }))
const applicationApi = vi.hoisted(() => ({ listApplications: vi.fn() }))
const authApi = vi.hoisted(() => ({ getCurrentUser: vi.fn() }))
const attachmentApi = vi.hoisted(() => ({
  listJobPostingAttachments: vi.fn(), uploadJobPostingAttachment: vi.fn(), updateJobPostingAttachment: vi.fn(),
  deleteJobPostingAttachment: vi.fn(), downloadJobPostingAttachment: vi.fn(), previewJobPostingAttachment: vi.fn(),
}))
vi.mock('../features/companies/api', () => companyApi)
vi.mock('../features/job-postings/api', () => postingApi)
vi.mock('../features/applications/api', () => applicationApi)
vi.mock('../features/auth/api', () => authApi)
vi.mock('../features/job-posting-attachments/api', () => attachmentApi)
vi.mock('../api/errors', () => ({ getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null }))

const company = { id: 'company-1', name: 'Apply Corp', memo: '지원 예정', createdAt: '2026-07-01T00:00:00Z', updatedAt: '2026-07-16T00:00:00Z' }
const posting = { id: 'posting-1', companyId: company.id, companyName: company.name, title: '백엔드 채용', position: 'Backend',
  recruitmentStartAt: '2026-07-01T00:00:00Z', recruitmentDeadlineAt: '2026-07-31T09:00:00Z', sourceUrl: 'https://example.com/job',
  originalContent: '저장한 원본 텍스트', createdAt: '2026-07-01T00:00:00Z', updatedAt: '2026-07-16T00:00:00Z' }
const postingAttachment = (id: string, name: string, contentType: string, description: string | null = null) => ({
  id, jobPostingId: posting.id, attachmentType: contentType === 'application/pdf' ? 'PDF' as const : 'SCREENSHOT' as const,
  originalFileName: name, contentType, fileSize: 1024, description,
  createdAt: '2026-07-19T00:00:00Z', updatedAt: '2026-07-19T00:00:00Z', downloadUrl: `/download/${id}`,
})
const application = { id: 'application-1', jobPostingId: posting.id, companyId: company.id, companyName: company.name,
  temporaryTitle: null, jobPostingTitle: posting.title, position: posting.position, applicationYear: 2026, half: 'FIRST_HALF' as const,
  employmentType: 'FULL_TIME' as const, appliedAt: '2026-07-10T00:00:00Z', status: 'APPLIED' as const,
  recruitmentStartAt: posting.recruitmentStartAt, recruitmentDeadlineAt: posting.recruitmentDeadlineAt, nextStage: null,
  createdAt: posting.createdAt, updatedAt: posting.updatedAt }
const page = <T,>(content: T[]) => ({ content, page: 0, size: 20, totalElements: content.length, totalPages: content.length ? 1 : 0, first: true, last: true })
const emptySourceDraft = () => ({ files: [], dirty: false, add: vi.fn(), patch: vi.fn(), remove: vi.fn(), restore: vi.fn() })

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="current-location">{location.pathname}{location.search}</div>
}

function renderAt(path: string, element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/companies" element={<>{element}<LocationProbe /></>} /><Route path="/companies/:companyId" element={<>{element}<LocationProbe /></>} />
    <Route path="/job-postings/:jobPostingId" element={<>{element}<LocationProbe /></>} />
    <Route path="/applications/:applicationId" element={<><h1>지원 상세</h1><LocationProbe /></>} />
  </Routes></MemoryRouter></QueryClientProvider>)
}

function renderPageFlow(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/companies" element={<CompaniesPage />} />
    <Route path="/companies/:companyId" element={<CompanyDetailPage />} />
    <Route path="/job-postings/:jobPostingId" element={<JobPostingDetailPage />} />
    <Route path="/applications/:applicationId" element={<h1>지원 상세</h1>} />
  </Routes></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  companyApi.listCompanies.mockResolvedValue(page([company]))
  companyApi.getCompany.mockResolvedValue(company)
  companyApi.getCompanyDeletionPreview.mockResolvedValue({ companyId: company.id, companyName: company.name,
    jobPostingCount: 1, applicationCount: 1, recruitmentStageCount: 2, coverLetterQuestionCount: 1,
    coverLetterAnswerCount: 1, submissionFileCount: 1, jobPostingAttachmentCount: 2,
    retentionDays: 30, purgeAt: '2026-08-27T00:00:00Z' })
  companyApi.moveCompanyToTrash.mockResolvedValue({ deletionGroupId: 'group-1', companyId: company.id,
    companyName: company.name, deletedAt: '2026-07-28T00:00:00Z', purgeAt: '2026-08-27T00:00:00Z', retentionDays: 30 })
  postingApi.listJobPostings.mockResolvedValue(page([posting]))
  postingApi.getJobPosting.mockResolvedValue(posting)
  postingApi.updateJobPosting.mockResolvedValue(posting)
  applicationApi.listApplications.mockResolvedValue(page([application]))
  authApi.getCurrentUser.mockResolvedValue({ id: 'user-1', email: 'owner@example.com' })
  attachmentApi.listJobPostingAttachments.mockResolvedValue([])
  attachmentApi.updateJobPostingAttachment.mockImplementation(async ({ attachmentId, update }: { attachmentId: string; update: { description?: string | null } }) => ({
    ...postingAttachment(attachmentId, '기존 공고.png', 'image/png'), ...update,
  }))
  attachmentApi.deleteJobPostingAttachment.mockResolvedValue(undefined)
  attachmentApi.uploadJobPostingAttachment.mockImplementation(async ({ file, description }: { file: File; description: string | null }) => postingAttachment(`saved-${file.name}`, file.name, file.type, description))
  attachmentApi.previewJobPostingAttachment.mockResolvedValue(new Blob(['preview'], { type: 'image/png' }))
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => `blob:${crypto.randomUUID()}`) })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  vi.stubGlobal('confirm', vi.fn(() => true))
})

it('기업 목록의 로딩과 빈 상태를 표시한다', async () => {
  let resolve!: (value: ReturnType<typeof page>) => void
  companyApi.listCompanies.mockReturnValue(new Promise((done) => { resolve = done }))
  renderAt('/companies', <CompaniesPage />)
  expect(screen.getByRole('status')).toHaveTextContent('기업 목록을 불러오는 중')
  resolve(page([]))
  expect(await screen.findByText('등록된 기업이 없습니다.')).toBeInTheDocument()
})

it('기업명을 검색하면 첫 페이지 조건을 URL과 조회에 반영한다', async () => {
  renderAt('/companies', <CompaniesPage />)
  await screen.findByText('Apply Corp')
  fireEvent.change(screen.getByLabelText('기업명 검색'), { target: { value: 'Apply' } })
  fireEvent.click(screen.getByRole('button', { name: '검색' }))
  await waitFor(() => expect(companyApi.listCompanies).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Apply', page: 0 })))
  expect(screen.getByTestId('current-location')).toHaveTextContent('/companies?name=Apply&page=0')
  expect(screen.getByText('검색 조건:', { exact: false })).toHaveTextContent('Apply')
})

it('새 검색을 실행하면 기존 페이지를 0으로 초기화한다', async () => {
  renderAt('/companies?name=Old&page=3', <CompaniesPage />)
  await waitFor(() => expect(companyApi.listCompanies).toHaveBeenCalledWith(expect.objectContaining({ name: 'Old', page: 3 })))
  fireEvent.change(screen.getByLabelText('기업명 검색'), { target: { value: 'Apply' } })
  fireEvent.click(screen.getByRole('button', { name: '검색' }))

  await waitFor(() => expect(companyApi.listCompanies).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Apply', page: 0 })))
  expect(screen.getByTestId('current-location')).toHaveTextContent('/companies?name=Apply&page=0')
})

it('검색 초기화 시 입력과 URL을 비우고 전체 기업 첫 페이지를 조회한다', async () => {
  renderAt('/companies?name=Apply&page=2', <CompaniesPage />)
  await waitFor(() => expect(companyApi.listCompanies).toHaveBeenCalledWith(expect.objectContaining({ name: 'Apply', page: 2 })))
  fireEvent.click(screen.getByRole('button', { name: '검색 초기화' }))

  await waitFor(() => expect(companyApi.listCompanies).toHaveBeenLastCalledWith(expect.objectContaining({ name: undefined, page: 0 })))
  expect(screen.getByLabelText('기업명 검색')).toHaveValue('')
  expect(screen.queryByRole('button', { name: '검색 초기화' })).not.toBeInTheDocument()
  expect(screen.getByTestId('current-location')).toHaveTextContent('/companies')
})

it('검색 입력을 지운 뒤 검색하면 전체 기업을 조회한다', async () => {
  renderAt('/companies?name=Apply&page=0', <CompaniesPage />)
  await screen.findByDisplayValue('Apply')
  fireEvent.change(screen.getByLabelText('기업명 검색'), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: '검색' }))

  await waitFor(() => expect(companyApi.listCompanies).toHaveBeenLastCalledWith(expect.objectContaining({ name: undefined, page: 0 })))
  expect(screen.getByTestId('current-location')).toHaveTextContent('/companies')
})

it('기업 검색 결과가 없으면 검색 빈 상태를 표시한다', async () => {
  companyApi.listCompanies.mockResolvedValue(page([]))
  renderAt('/companies?name=없는기업&page=0', <CompaniesPage />)
  expect(await screen.findByText('검색 결과가 없습니다.')).toBeInTheDocument()
})

it('기업 등록 폼을 검증하고 성공 후 목록을 갱신한다', async () => {
  companyApi.createCompany.mockResolvedValue(company)
  renderAt('/companies', <CompaniesPage />)
  await screen.findByText('Apply Corp')
  fireEvent.click(screen.getByRole('button', { name: '기업 등록' }))
  expect(await screen.findByText('기업명을 입력해 주세요.')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('기업명'), { target: { value: 'New Corp' } })
  fireEvent.click(screen.getByRole('button', { name: '기업 등록' }))
  await waitFor(() => expect(companyApi.createCompany.mock.calls[0][0]).toEqual({ name: 'New Corp', memo: null }))
  await waitFor(() => expect(companyApi.listCompanies.mock.calls.length).toBeGreaterThan(1))
})

it('기업을 수정하고 삭제 영향도와 기업명 확인 후 휴지통으로 이동한다', async () => {
  companyApi.updateCompany.mockResolvedValue({ ...company, name: 'Changed' })
  renderAt('/companies', <CompaniesPage />)
  await screen.findByText('Apply Corp')
  fireEvent.click(screen.getByRole('button', { name: '수정' }))
  fireEvent.change(screen.getAllByLabelText('기업명')[1], { target: { value: 'Changed' } })
  fireEvent.click(screen.getByRole('button', { name: '수정 저장' }))
  await waitFor(() => expect(companyApi.updateCompany.mock.calls[0][0]).toEqual(expect.objectContaining({ companyId: company.id })))
  fireEvent.click(screen.getByRole('button', { name: '삭제' }))
  expect(await screen.findByRole('dialog', { name: '기업 삭제' })).toBeInTheDocument()
  expect(await screen.findByText('채용공고 1개')).toBeInTheDocument()
  const dialog = screen.getByRole('dialog', { name: '기업 삭제' })
  expect(dialog).toHaveFocus()
  expect(screen.getByText('지원 기록 1개')).toBeInTheDocument()
  expect(screen.getByText(/30일 동안 휴지통에서 복구/)).toBeInTheDocument()
  const moveButton = screen.getByRole('button', { name: '휴지통으로 이동' })
  expect(moveButton).toBeDisabled()
  fireEvent.change(screen.getByLabelText('확인할 기업명'), { target: { value: company.name } })
  expect(moveButton).toBeEnabled()
  moveButton.focus()
  fireEvent.keyDown(moveButton, { key: 'Tab' })
  expect(screen.getByLabelText('확인할 기업명')).toHaveFocus()
  fireEvent.click(moveButton)
  await waitFor(() => expect(companyApi.moveCompanyToTrash.mock.calls[0][0]).toEqual({ companyId: company.id, confirmationName: company.name }))
})

it('기업 휴지통 이동 요청 중 중복 제출을 막는다', async () => {
  let resolve!: (value: unknown) => void
  companyApi.moveCompanyToTrash.mockReturnValue(new Promise((done) => { resolve = done }))
  renderAt('/companies', <CompaniesPage />)
  await screen.findByText('Apply Corp')
  fireEvent.click(screen.getByRole('button', { name: '삭제' }))
  fireEvent.change(await screen.findByLabelText('확인할 기업명'), { target: { value: company.name } })
  const move = screen.getByRole('button', { name: '휴지통으로 이동' })
  fireEvent.click(move)
  expect(await screen.findByRole('button', { name: '이동 중…' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: '이동 중…' }))
  expect(companyApi.moveCompanyToTrash).toHaveBeenCalledTimes(1)
  resolve({ deletionGroupId: 'group-1' })
})

it('기업 휴지통 이동 실패 메시지를 모달에 표시한다', async () => {
  companyApi.moveCompanyToTrash.mockRejectedValue({ apiError: { code: 'RESOURCE_CONFLICT', message: '휴지통 이동 충돌', fieldErrors: [] } })
  renderAt('/companies', <CompaniesPage />)
  await screen.findByText('Apply Corp')
  fireEvent.click(screen.getByRole('button', { name: '삭제' }))
  await screen.findByRole('dialog', { name: '기업 삭제' })
  fireEvent.change(await screen.findByLabelText('확인할 기업명'), { target: { value: company.name } })
  fireEvent.click(screen.getByRole('button', { name: '휴지통으로 이동' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('휴지통 이동 충돌')
})

it('기업 상세와 해당 기업의 채용공고 목록을 표시한다', async () => {
  renderAt(`/companies/${company.id}`, <CompanyDetailPage />)
  expect(await screen.findByRole('heading', { name: company.name })).toBeInTheDocument()
  expect(screen.getByText(posting.title)).toBeInTheDocument()
  expect(screen.getByText(company.memo)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /기업 목록/ })).toHaveAttribute('href', '/companies')
  expect(screen.getByRole('link', { name: posting.title })).toHaveAttribute('href', `/job-postings/${posting.id}`)
})

it('기업 상세에서 기업 정보와 지원 상세 링크를 구분해 제공한다', async () => {
  renderAt(`/companies/${company.id}`, <CompanyDetailPage />)
  expect(await screen.findByRole('heading', { name: '지원 기록' })).toBeInTheDocument()
  const detailLink = await screen.findByRole('link', { name: '지원 상세 보기' })
  expect(screen.getByText(/Backend · 지원 완료/)).toBeInTheDocument()
  expect(detailLink).toHaveAttribute('href', `/applications/${application.id}`)
  fireEvent.click(detailLink)
  expect(await screen.findByRole('heading', { name: '지원 상세' })).toBeInTheDocument()
})

it('채용공고 폼의 필수값과 잘못된 모집 기간을 검증한다', async () => {
  const submit = vi.fn()
  render(<JobPostingForm companies={[company]} submitLabel="저장" sourceDraft={emptySourceDraft()} onSubmit={submit} />)
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  expect(await screen.findByText('기업을 선택해 주세요.')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('기업'), { target: { value: company.id } })
  fireEvent.change(screen.getByLabelText('공고명'), { target: { value: 'Title' } })
  fireEvent.change(screen.getByLabelText('지원 직무'), { target: { value: 'Role' } })
  fireEvent.change(screen.getByLabelText('모집 시작 일시'), { target: { value: '2026-08-01T10:00' } })
  fireEvent.change(screen.getByLabelText('모집 마감 일시'), { target: { value: '2026-07-31T10:00' } })
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  expect(await screen.findByText('모집 시작 일시는 마감 일시보다 빨라야 합니다.')).toBeInTheDocument()
  expect(submit).not.toHaveBeenCalled()
})

it('기업 상세에서 채용공고를 등록한다', async () => {
  postingApi.createJobPosting.mockResolvedValue(posting)
  renderAt(`/companies/${company.id}`, <CompanyDetailPage />)
  fireEvent.click(await screen.findByRole('button', { name: '새 채용공고' }))
  fireEvent.change(screen.getByLabelText('공고명'), { target: { value: 'New posting' } })
  fireEvent.change(screen.getByLabelText('지원 직무'), { target: { value: 'Backend' } })
  fireEvent.change(screen.getByLabelText('모집 마감 일시'), { target: { value: '2026-07-31T18:00' } })
  fireEvent.click(screen.getByRole('button', { name: '채용공고 등록' }))
  await waitFor(() => expect(postingApi.createJobPosting.mock.calls[0][0]).toEqual(expect.objectContaining({ companyId: company.id, title: 'New posting' })))
})

it('채용공고 단독 생성에서 원본 텍스트, 파일 선택과 이미지 붙여넣기를 생성된 공고 ID로 저장한다', async () => {
  const created = { ...posting, title: '원본 포함 공고', originalContent: '단독 생성 원본' }
  const saved: ReturnType<typeof postingAttachment>[] = []
  postingApi.createJobPosting.mockResolvedValue(created)
  postingApi.getJobPosting.mockResolvedValue(created)
  attachmentApi.uploadJobPostingAttachment.mockImplementation(async ({ jobPostingId, file, description }: { jobPostingId: string; file: File; description: string | null }) => {
    const response = { ...postingAttachment(`saved-${saved.length + 1}`, file.name, file.type, description), jobPostingId }
    saved.push(response)
    return response
  })
  attachmentApi.listJobPostingAttachments.mockImplementation(async () => saved)

  renderPageFlow(`/companies/${company.id}`)
  fireEvent.click(await screen.findByRole('button', { name: '새 채용공고' }))
  expect(screen.getByRole('heading', { name: '채용공고 원본' })).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('공고명'), { target: { value: created.title } })
  fireEvent.change(screen.getByLabelText('채용공고 원본 텍스트'), { target: { value: created.originalContent } })

  const pdf = new File(['pdf'], '공고.pdf', { type: 'application/pdf' })
  const image = new File(['png'], '공고.png', { type: 'image/png' })
  fireEvent.change(screen.getByLabelText('원본 파일 추가'), { target: { files: [pdf, image] } })
  fireEvent.change(screen.getAllByLabelText('파일 설명 (선택)')[0], { target: { value: 'PDF 보관본' } })
  const pasted = new File(['pasted'], 'clipboard.png', { type: 'image/png' })
  fireEvent.paste(screen.getByRole('button', { name: '캡처 이미지 붙여넣기' }), { clipboardData: { items: [
    { kind: 'file', type: 'image/png', getAsFile: () => pasted },
  ] } })

  expect(screen.getByLabelText('공고.pdf PDF 미리보기')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: '공고.png' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '채용공고 등록' }))

  await waitFor(() => expect(postingApi.createJobPosting.mock.calls[0][0]).toEqual(expect.objectContaining({ originalContent: created.originalContent })))
  await waitFor(() => expect(attachmentApi.uploadJobPostingAttachment).toHaveBeenCalledTimes(3))
  expect(attachmentApi.uploadJobPostingAttachment.mock.calls.every(([input]) => input.jobPostingId === posting.id)).toBe(true)
  expect(attachmentApi.uploadJobPostingAttachment.mock.calls[0][0]).toEqual(expect.objectContaining({ description: 'PDF 보관본' }))
  expect(await screen.findByText(created.originalContent)).toBeInTheDocument()
  expect(await screen.findByText('공고.pdf')).toBeInTheDocument()
})

it('채용공고 생성 후 일부 업로드 실패 시 실패 파일만 재시도하고 공고를 중복 생성하지 않는다', async () => {
  postingApi.createJobPosting.mockResolvedValue(posting)
  postingApi.updateJobPosting.mockResolvedValue(posting)
  let failingAttempts = 0
  attachmentApi.uploadJobPostingAttachment.mockImplementation(async ({ file }: { file: File }) => {
    if (file.name === '실패.pdf' && failingAttempts++ === 0) throw { apiError: { message: '일시적인 업로드 오류' } }
    return postingAttachment(`saved-${file.name}`, file.name, file.type)
  })

  renderAt(`/companies/${company.id}`, <CompanyDetailPage />)
  fireEvent.click(await screen.findByRole('button', { name: '새 채용공고' }))
  fireEvent.change(screen.getByLabelText('원본 파일 추가'), { target: { files: [
    new File(['ok'], '성공.png', { type: 'image/png' }),
    new File(['fail'], '실패.pdf', { type: 'application/pdf' }),
  ] } })
  fireEvent.click(screen.getByRole('button', { name: '채용공고 등록' }))

  expect(await screen.findByText('채용공고 기본 정보는 저장되었습니다. 실패한 원본 파일만 다시 저장해 주세요.')).toBeInTheDocument()
  expect(screen.getByText('일시적인 업로드 오류')).toBeInTheDocument()
  expect(postingApi.createJobPosting).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: '채용공고 등록' }))

  await waitFor(() => expect(failingAttempts).toBe(2))
  expect(postingApi.createJobPosting).toHaveBeenCalledTimes(1)
  expect(attachmentApi.uploadJobPostingAttachment.mock.calls.filter(([input]) => input.file.name === '성공.png')).toHaveLength(1)
  expect(attachmentApi.uploadJobPostingAttachment.mock.calls.filter(([input]) => input.file.name === '실패.pdf')).toHaveLength(2)
})

it('채용공고 생성 저장 중에는 제출 버튼을 비활성화해 중복 생성을 막는다', async () => {
  let resolve!: (value: typeof posting) => void
  postingApi.createJobPosting.mockReturnValue(new Promise((done) => { resolve = done }))
  renderPageFlow(`/companies/${company.id}`)
  fireEvent.click(await screen.findByRole('button', { name: '새 채용공고' }))
  fireEvent.click(screen.getByRole('button', { name: '채용공고 등록' }))

  const saving = await screen.findByRole('button', { name: '저장 중…' })
  expect(saving).toBeDisabled()
  fireEvent.click(saving)
  expect(postingApi.createJobPosting).toHaveBeenCalledTimes(1)
  resolve(posting)
  expect(await screen.findByRole('heading', { name: posting.title })).toBeInTheDocument()
})

it('채용공고 상세에서 원문을 일반 텍스트로 표시한다', async () => {
  renderAt(`/job-postings/${posting.id}`, <JobPostingDetailPage />)
  expect(await screen.findByText(posting.originalContent)).toBeInTheDocument()
  expect(document.querySelector('[dangerouslySetInnerHTML]')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: new RegExp(company.name) })).toHaveAttribute('href', `/companies/${company.id}`)
  expect(screen.getByRole('heading', { name: '채용공고 원본' })).toBeInTheDocument()
  expect(await screen.findByText('저장된 원본 파일이 없습니다.')).toBeInTheDocument()
})

it('기업 목록, 기업 상세, 채용공고 상세 사이를 명시적 링크로 이동한다', async () => {
  renderPageFlow(`/companies/${company.id}`)
  fireEvent.click(await screen.findByRole('link', { name: posting.title }))
  expect(await screen.findByText(posting.originalContent)).toBeInTheDocument()

  fireEvent.click(screen.getByRole('link', { name: new RegExp(company.name) }))
  expect(await screen.findByRole('heading', { name: company.name })).toBeInTheDocument()

  fireEvent.click(screen.getByRole('link', { name: /기업 목록/ }))
  expect(await screen.findByRole('heading', { name: '기업 관리' })).toBeInTheDocument()
})

it('채용공고를 수정하고 삭제한다', async () => {
  postingApi.updateJobPosting.mockResolvedValue({ ...posting, title: 'Changed' })
  postingApi.deleteJobPosting.mockResolvedValue(undefined)
  renderAt(`/job-postings/${posting.id}`, <JobPostingDetailPage />)
  fireEvent.click(await screen.findByRole('button', { name: '수정' }))
  fireEvent.change(screen.getByLabelText('공고명'), { target: { value: 'Changed' } })
  fireEvent.change(screen.getByLabelText('채용공고 원본 텍스트'), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: '수정 저장' }))
  await waitFor(() => expect(postingApi.updateJobPosting.mock.calls[0][0]).toEqual(expect.objectContaining({
    input: expect.objectContaining({ originalContent: null }),
  })))
  fireEvent.click(await screen.findByRole('button', { name: '삭제' }))
  expect(window.confirm).toHaveBeenCalled()
  await waitFor(() => expect(postingApi.deleteJobPosting.mock.calls[0][0]).toBe(posting.id))
})

it('채용공고 수정에서 기존 파일 정보·삭제와 신규 선택·붙여넣기를 함께 저장하고 재조회한다', async () => {
  const first = postingAttachment('attachment-1', '기존 공고.png', 'image/png', '기존 설명')
  const second = postingAttachment('attachment-2', '삭제할 공고.pdf', 'application/pdf')
  const uploaded: ReturnType<typeof postingAttachment>[] = []
  let saved = false
  attachmentApi.listJobPostingAttachments.mockImplementation(async () => saved
    ? [{ ...first, description: '변경된 설명' }, ...uploaded]
    : [first, second])
  attachmentApi.updateJobPostingAttachment.mockResolvedValue({ ...first, description: '변경된 설명' })
  attachmentApi.uploadJobPostingAttachment.mockImplementation(async ({ file, description }: { file: File; description: string | null }) => {
    const saved = postingAttachment(`new-${uploaded.length + 1}`, file.name, file.type, description)
    uploaded.push(saved)
    return saved
  })
  attachmentApi.deleteJobPostingAttachment.mockImplementation(async () => { saved = true })
  postingApi.updateJobPosting.mockResolvedValue({ ...posting, originalContent: '수정된 원본' })

  renderAt(`/job-postings/${posting.id}`, <JobPostingDetailPage />)
  fireEvent.click(await screen.findByRole('button', { name: '수정' }))
  expect(await screen.findByText('기존 공고.png')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('채용공고 원본 텍스트'), { target: { value: '수정된 원본' } })
  fireEvent.change(screen.getAllByLabelText('파일 설명 (선택)')[0], { target: { value: '변경된 설명' } })
  fireEvent.click(screen.getAllByRole('button', { name: '삭제 예정' })[1])
  fireEvent.change(screen.getByLabelText('원본 파일 추가'), { target: { files: [new File(['pdf'], '신규.pdf', { type: 'application/pdf' })] } })
  fireEvent.paste(screen.getByRole('button', { name: '캡처 이미지 붙여넣기' }), { clipboardData: { items: [
    { kind: 'file', type: 'image/webp', getAsFile: () => new File(['webp'], '붙여넣기.webp', { type: 'image/webp' }) },
  ] } })
  fireEvent.click(screen.getByRole('button', { name: '수정 저장' }))

  await waitFor(() => expect(postingApi.updateJobPosting.mock.calls[0][0]).toEqual(expect.objectContaining({ input: expect.objectContaining({ originalContent: '수정된 원본' }) })))
  await waitFor(() => expect(attachmentApi.updateJobPostingAttachment).toHaveBeenCalledWith(expect.objectContaining({ attachmentId: first.id, update: expect.objectContaining({ description: '변경된 설명' }) })))
  expect(attachmentApi.deleteJobPostingAttachment).toHaveBeenCalledWith({ jobPostingId: posting.id, attachmentId: second.id })
  expect(attachmentApi.uploadJobPostingAttachment).toHaveBeenCalledTimes(2)
  await waitFor(() => expect(attachmentApi.listJobPostingAttachments.mock.calls.length).toBeGreaterThan(1))
  expect(await screen.findByText('채용공고가 저장되었습니다.')).toBeInTheDocument()
  expect(await screen.findByText('변경된 설명')).toBeInTheDocument()
  expect(screen.queryByText(second.originalFileName)).not.toBeInTheDocument()
})

it('채용공고 수정 취소 시 파일 초안을 폐기하고 다시 열면 서버 기준으로 복원한다', async () => {
  const existing = postingAttachment('attachment-1', '기존 공고.png', 'image/png', '원래 설명')
  attachmentApi.listJobPostingAttachments.mockResolvedValue([existing])
  renderAt(`/job-postings/${posting.id}`, <JobPostingDetailPage />)

  fireEvent.click(await screen.findByRole('button', { name: '수정' }))
  fireEvent.change(await screen.findByLabelText('파일 설명 (선택)'), { target: { value: '취소할 설명' } })
  fireEvent.change(screen.getByLabelText('원본 파일 추가'), { target: { files: [new File(['pdf'], '취소.pdf', { type: 'application/pdf' })] } })
  fireEvent.click(screen.getByRole('button', { name: '취소' }))
  expect(window.confirm).toHaveBeenCalledWith('저장하지 않은 채용공고 변경사항이 있습니다. 취소하시겠습니까?')

  fireEvent.click(await screen.findByRole('button', { name: '수정' }))
  expect(await screen.findByLabelText('파일 설명 (선택)')).toHaveValue('원래 설명')
  expect(screen.queryByText('취소.pdf')).not.toBeInTheDocument()
})

it('채용공고 수정의 일부 업로드 실패 재시도에서 성공 파일을 중복 업로드하지 않는다', async () => {
  attachmentApi.listJobPostingAttachments.mockResolvedValue([])
  postingApi.updateJobPosting.mockResolvedValue(posting)
  let failedAttempts = 0
  attachmentApi.uploadJobPostingAttachment.mockImplementation(async ({ file }: { file: File }) => {
    if (file.name === '재시도.pdf' && failedAttempts++ === 0) throw { apiError: { message: '업로드 재시도 필요' } }
    return postingAttachment(`saved-${file.name}`, file.name, file.type)
  })
  renderAt(`/job-postings/${posting.id}`, <JobPostingDetailPage />)

  fireEvent.click(await screen.findByRole('button', { name: '수정' }))
  fireEvent.change(screen.getByLabelText('원본 파일 추가'), { target: { files: [
    new File(['ok'], '저장됨.png', { type: 'image/png' }), new File(['retry'], '재시도.pdf', { type: 'application/pdf' }),
  ] } })
  fireEvent.click(screen.getByRole('button', { name: '수정 저장' }))
  expect(await screen.findByText('성공한 변경사항은 저장되었습니다. 실패한 원본 파일만 다시 저장해 주세요.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '수정 저장' }))

  await waitFor(() => expect(failedAttempts).toBe(2))
  expect(attachmentApi.uploadJobPostingAttachment.mock.calls.filter(([input]) => input.file.name === '저장됨.png')).toHaveLength(1)
  expect(attachmentApi.uploadJobPostingAttachment.mock.calls.filter(([input]) => input.file.name === '재시도.pdf')).toHaveLength(2)
})

it('지원 기록이 연결된 채용공고 삭제의 409 메시지를 그대로 표시한다', async () => {
  postingApi.deleteJobPosting.mockRejectedValue({ apiError: {
    code: 'RESOURCE_CONFLICT', message: '연결된 지원 기록이 있어 채용공고를 삭제할 수 없습니다.', fieldErrors: [],
  } })
  renderAt(`/job-postings/${posting.id}`, <JobPostingDetailPage />)
  fireEvent.click(await screen.findByRole('button', { name: '삭제' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('연결된 지원 기록이 있어 채용공고를 삭제할 수 없습니다.')
})

it('기업 목록 API 오류를 표시한다', async () => {
  companyApi.listCompanies.mockRejectedValue({ apiError: { message: '목록 오류', fieldErrors: [] } })
  renderAt('/companies', <CompaniesPage />)
  expect(await screen.findByRole('alert')).toHaveTextContent('목록 오류')
})
