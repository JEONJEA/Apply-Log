import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SubmissionFilesSection } from './components/SubmissionFilesSection'

const api = vi.hoisted(() => ({
  listSubmissionFiles: vi.fn(), uploadSubmissionFile: vi.fn(), updateSubmissionFile: vi.fn(),
  deleteSubmissionFile: vi.fn(), downloadSubmissionFile: vi.fn(),
}))
vi.mock('./api', () => api)
vi.mock('../../api/errors', () => ({ getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null }))

const fileMetadata = {
  id: 'file-1', applicationId: 'application-1', fileType: 'RESUME' as const,
  originalFileName: '이력서.pdf', contentType: 'application/pdf', fileSize: 2048,
  description: '최종본', createdAt: '2026-07-19T00:00:00Z', updatedAt: '2026-07-19T00:00:00Z',
  downloadUrl: '/api/v1/applications/application-1/files/file-1/download',
}

function renderSection() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={client}><SubmissionFilesSection applicationId="application-1" /></QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  api.listSubmissionFiles.mockResolvedValue([])
  vi.stubGlobal('confirm', vi.fn(() => true))
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:test') })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('빈 상태와 업로드 전 선택 파일 정보를 표시하고 업로드 후 입력을 초기화한다', async () => {
  api.uploadSubmissionFile.mockResolvedValue(fileMetadata)
  renderSection()
  expect(await screen.findByText('등록된 제출 파일이 없습니다.')).toBeInTheDocument()
  const upload = screen.getByLabelText('파일')
  const selected = new File(['%PDF-1.4'], 'resume.pdf', { type: 'application/pdf' })
  fireEvent.change(upload, { target: { files: [selected] } })
  expect(screen.getByText(/선택: resume.pdf/)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('설명 (선택)'), { target: { value: '최종본' } })
  fireEvent.click(screen.getByRole('button', { name: '파일 업로드' }))

  await waitFor(() => expect(api.uploadSubmissionFile.mock.calls[0][0]).toEqual(expect.objectContaining({
    applicationId: 'application-1', file: selected, fileType: 'RESUME', description: '최종본',
  })))
  await waitFor(() => expect(screen.queryByText(/선택: resume.pdf/)).not.toBeInTheDocument())
})

it('클라이언트에서 허용하지 않는 확장자와 20MB 초과 파일을 거부한다', async () => {
  renderSection()
  await screen.findByText('등록된 제출 파일이 없습니다.')
  fireEvent.change(screen.getByLabelText('파일'), { target: { files: [new File(['x'], 'run.exe')] } })
  fireEvent.click(screen.getByRole('button', { name: '파일 업로드' }))
  expect(await screen.findByText('허용되지 않은 파일 확장자입니다.')).toBeInTheDocument()

  const tooLarge = new File([new Uint8Array(20 * 1024 * 1024 + 1)], 'large.pdf', { type: 'application/pdf' })
  fireEvent.change(screen.getByLabelText('파일'), { target: { files: [tooLarge] } })
  fireEvent.click(screen.getByRole('button', { name: '파일 업로드' }))
  expect(await screen.findByText('파일은 20MB 이하여야 합니다.')).toBeInTheDocument()
  expect(api.uploadSubmissionFile).not.toHaveBeenCalled()
})

it('목록, 다운로드, 메타데이터 수정과 삭제를 처리한다', async () => {
  api.listSubmissionFiles.mockResolvedValue([fileMetadata])
  api.downloadSubmissionFile.mockResolvedValue({ data: new Blob(['pdf']), headers: { 'content-disposition': "attachment; filename*=UTF-8''server.pdf" } })
  api.updateSubmissionFile.mockResolvedValue({ ...fileMetadata, fileType: 'CERTIFICATE' })
  api.deleteSubmissionFile.mockResolvedValue(undefined)
  renderSection()
  expect(await screen.findByText('이력서.pdf')).toBeInTheDocument()
  expect(screen.getByText('2.0 KB · application/pdf')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: '다운로드' }))
  await waitFor(() => expect(api.downloadSubmissionFile).toHaveBeenCalledWith('application-1', 'file-1'))
  expect(URL.createObjectURL).toHaveBeenCalled()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test')

  fireEvent.click(screen.getByRole('button', { name: '정보 수정' }))
  fireEvent.change(screen.getAllByLabelText('제출 문서 유형').at(-1)!, { target: { value: 'CERTIFICATE' } })
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  await waitFor(() => expect(api.updateSubmissionFile.mock.calls[0][0]).toEqual(expect.objectContaining({
    applicationId: 'application-1', fileId: 'file-1', update: expect.objectContaining({ fileType: 'CERTIFICATE' }),
  })))

  fireEvent.click(await screen.findByRole('button', { name: '삭제' }))
  expect(window.confirm).toHaveBeenCalled()
  await waitFor(() => expect(api.deleteSubmissionFile.mock.calls[0][0]).toEqual({ applicationId: 'application-1', fileId: 'file-1' }))
})

it('목록 오류와 다운로드 오류를 표시한다', async () => {
  api.listSubmissionFiles.mockRejectedValue({ apiError: { message: '목록 실패' } })
  const first = renderSection()
  expect(await screen.findByRole('alert')).toHaveTextContent('목록 실패')
  first.unmount()

  api.listSubmissionFiles.mockResolvedValue([fileMetadata])
  api.downloadSubmissionFile.mockRejectedValue({ apiError: { message: '다운로드 실패' } })
  renderSection()
  fireEvent.click(await screen.findByRole('button', { name: '다운로드' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('다운로드 실패')
})
