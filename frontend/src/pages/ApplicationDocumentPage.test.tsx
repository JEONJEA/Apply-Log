import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { ApplicationDocumentPage } from './ApplicationDocumentPage'

const applicationApi = vi.hoisted(() => ({
  getApplication: vi.fn(), createApplication: vi.fn(), updateApplication: vi.fn(), deleteApplication: vi.fn(),
}))
const documentApi = vi.hoisted(() => ({
  getApplicationDocument: vi.fn(), updateApplicationDocument: vi.fn(), uploadApplicationAsset: vi.fn(), deleteApplicationAsset: vi.fn(),
  previewApplicationAsset: vi.fn(), downloadApplicationAsset: vi.fn(), listApplicationAssets: vi.fn(),
}))
const authApi = vi.hoisted(() => ({ getCurrentUser: vi.fn() }))
const jobPostingApi = vi.hoisted(() => ({ listJobPostings: vi.fn() }))
const stageApi = vi.hoisted(() => ({ listRecruitmentStages: vi.fn(), createRecruitmentStage: vi.fn(), updateRecruitmentStage: vi.fn(), deleteRecruitmentStage: vi.fn() }))

vi.mock('../features/applications/api', () => applicationApi)
vi.mock('../features/application-documents/api', () => documentApi)
vi.mock('../features/auth/api', () => authApi)
vi.mock('../features/job-postings/api', () => jobPostingApi)
vi.mock('../features/recruitment-stages/api', () => stageApi)
vi.mock('../api/errors', () => ({ getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null }))

const application = {
  id: 'application-1', jobPosting: null, temporaryTitle: null, pageTitle: '기존 지원', companyNameSnapshot: 'ApplyLog', positionSnapshot: 'Backend',
  applicationYear: 2026, half: 'SECOND_HALF' as const, employmentType: 'FULL_TIME' as const, appliedAt: null, status: 'APPLIED' as const,
  memo: null, createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z',
}

const emptyContent = {
  schemaVersion: 1 as const,
  sections: {
    COMPANY_NAME: [], COMPANY_INFO: [], APPLICATION_PERIOD: [], RECRUITMENT_STAGE: [], COVER_LETTER: [], JOB_POSTING: [], SUBMISSION: [],
  },
}

function LocationProbe() {
  const location = useLocation()
  return <p data-testid="location">{location.pathname}</p>
}

function renderPage(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/applications/new" element={<><ApplicationDocumentPage /><LocationProbe /></>} />
    <Route path="/applications/:applicationId" element={<><ApplicationDocumentPage /><LocationProbe /></>} />
    <Route path="/applications" element={<LocationProbe />} />
  </Routes></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  authApi.getCurrentUser.mockResolvedValue({ id: 'user-1', name: '사용자', email: null, profileImageUrl: null })
  applicationApi.getApplication.mockResolvedValue(application)
  applicationApi.createApplication.mockResolvedValue(application)
  applicationApi.updateApplication.mockResolvedValue(application)
  applicationApi.deleteApplication.mockResolvedValue(undefined)
  documentApi.getApplicationDocument.mockResolvedValue({ schemaVersion: 1, content: emptyContent, revision: 0 })
  documentApi.updateApplicationDocument.mockResolvedValue({ schemaVersion: 1, content: emptyContent, revision: 1 })
  documentApi.uploadApplicationAsset.mockResolvedValue({
    id: 'asset-1', purpose: 'ATTACHMENT', originalFileName: '첨부.pdf', contentType: 'application/pdf', fileSize: 10,
    description: null, createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z',
  })
  documentApi.deleteApplicationAsset.mockResolvedValue(undefined)
  jobPostingApi.listJobPostings.mockResolvedValue({ content: [], page: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true })
  stageApi.listRecruitmentStages.mockResolvedValue([])
  vi.stubGlobal('confirm', vi.fn(() => true))
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:local-preview'), revokeObjectURL: vi.fn() })
})

it('실제 새 지원 라우트에서 문서와 검색 메타데이터를 함께 저장한다', async () => {
  renderPage('/applications/new')

  fireEvent.change(screen.getByLabelText('페이지 제목'), { target: { value: 'ApplyLog 백엔드 지원' } })
  fireEvent.change(screen.getByLabelText('지원 직무'), { target: { value: 'Backend Engineer' } })
  fireEvent.change(screen.getByLabelText('고용 형태'), { target: { value: 'FULL_TIME' } })
  const companyEditor = screen.getByLabelText('기업명 내용')
  companyEditor.textContent = 'ApplyLog'
  fireEvent.input(companyEditor)
  fireEvent.click(screen.getAllByRole('button', { name: '저장' })[0])

  await waitFor(() => expect(applicationApi.createApplication.mock.calls[0]?.[0]).toEqual(expect.objectContaining({
    jobPostingId: null,
    pageTitle: 'ApplyLog 백엔드 지원',
    companyNameSnapshot: 'ApplyLog',
    positionSnapshot: 'Backend Engineer',
    employmentType: 'FULL_TIME',
  })))
  await waitFor(() => expect(documentApi.updateApplicationDocument.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ applicationId: application.id })))
  await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(`/applications/${application.id}`))
})

it('지원서 저장 중에는 저장 작업의 현재 단계를 안내한다', async () => {
  let resolveDocument: (value: { schemaVersion: 1; content: typeof emptyContent; revision: number }) => void = () => undefined
  documentApi.updateApplicationDocument.mockImplementationOnce(() => new Promise((resolve) => {
    resolveDocument = resolve
  }))
  renderPage(`/applications/${application.id}`)

  await screen.findByLabelText('페이지 제목')
  fireEvent.click(screen.getAllByRole('button', { name: '저장' })[0])

  expect(await screen.findByRole('list', { name: '저장 진행' })).toBeInTheDocument()
  expect(screen.getByText('지원 정보')).toBeInTheDocument()
  expect(screen.getByText('첨부 파일')).toBeInTheDocument()
  expect(screen.getByText('문서 내용')).toBeInTheDocument()
  expect(screen.getByText('정리')).toBeInTheDocument()

  resolveDocument({ schemaVersion: 1, content: emptyContent, revision: 1 })
  expect(await screen.findByText('지원 기록이 저장되었습니다.')).toBeInTheDocument()
})

it('문서 저장 실패 뒤 재시도해도 이미 업로드한 Asset을 중복 업로드하지 않는다', async () => {
  documentApi.updateApplicationDocument
    .mockRejectedValueOnce({ apiError: { message: '문서 저장 실패' } })
    .mockResolvedValueOnce({ schemaVersion: 1, content: emptyContent, revision: 1 })
  renderPage('/applications/new')

  fireEvent.drop(screen.getByLabelText('기업정보 내용'), {
    dataTransfer: { files: [new File(['pdf'], '첨부.pdf', { type: 'application/pdf' })] },
  })
  await screen.findByText('첨부 파일: 첨부.pdf')
  fireEvent.click(screen.getAllByRole('button', { name: '저장' })[0])
  expect(await screen.findByText('문서 저장 실패')).toBeInTheDocument()

  fireEvent.click(screen.getAllByRole('button', { name: '저장' })[0])
  await waitFor(() => expect(documentApi.updateApplicationDocument).toHaveBeenCalledTimes(2))
  expect(documentApi.uploadApplicationAsset).toHaveBeenCalledTimes(1)
})

it('실제 상세 라우트에서 확인 후 지원 기록을 휴지통으로 이동한다', async () => {
  renderPage(`/applications/${application.id}`)

  fireEvent.click(await screen.findByRole('button', { name: '삭제' }))

  await waitFor(() => expect(applicationApi.deleteApplication.mock.calls[0]?.[0]).toBe(application.id))
  expect(screen.getByTestId('location')).toHaveTextContent('/applications')
})

it('실제 상세 라우트의 전형절차 섹션에서 구조화 전형을 추가한다', async () => {
  const stage = {
    id: 'stage-1', applicationId: application.id, name: '1차 면접', sequence: 1, scheduledAt: null, completedAt: null,
    status: 'PENDING', memo: null, createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z',
  }
  stageApi.createRecruitmentStage.mockResolvedValue(stage)
  renderPage(`/applications/${application.id}`)

  fireEvent.click(await screen.findByRole('button', { name: '전형 단계 추가' }))
  fireEvent.change(screen.getByLabelText('단계명'), { target: { value: stage.name } })
  fireEvent.click(screen.getByRole('button', { name: '전형 단계 등록' }))

  await waitFor(() => expect(stageApi.createRecruitmentStage.mock.calls[0]?.[0]).toEqual(expect.objectContaining({
    applicationId: application.id,
    input: expect.objectContaining({ name: stage.name }),
  })))
})
