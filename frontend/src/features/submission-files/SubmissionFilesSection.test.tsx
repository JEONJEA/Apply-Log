import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SubmissionFilesSection } from './components/SubmissionFilesSection'

const api = vi.hoisted(() => ({ listSubmissionFiles: vi.fn(), downloadSubmissionFile: vi.fn(), uploadSubmissionFile: vi.fn(), updateSubmissionFile: vi.fn(), deleteSubmissionFile: vi.fn() }))
vi.mock('./api', () => api)
vi.mock('../../api/errors', () => ({ getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null }))
const metadata = { id: 'file-1', applicationId: 'application-1', fileType: 'RESUME' as const, originalFileName: '이력서.pdf', contentType: 'application/pdf', fileSize: 2048, description: '최종본', createdAt: '2026-07-19T00:00:00Z', updatedAt: '2026-07-19T00:00:00Z', downloadUrl: '/download' }
const wrapper = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{node}</QueryClientProvider>)

beforeEach(() => { vi.clearAllMocks(); api.listSubmissionFiles.mockResolvedValue([]); Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:test') }); Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() }); vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {}) })
afterEach(() => vi.restoreAllMocks())

it('조회 모드는 목록과 다운로드만 제공한다', async () => {
  api.listSubmissionFiles.mockResolvedValue([metadata]); api.downloadSubmissionFile.mockResolvedValue({ data: new Blob(['pdf']), headers: {} })
  wrapper(<SubmissionFilesSection applicationId="application-1" />)
  expect(await screen.findByText('이력서.pdf')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /수정|삭제|업로드/ })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '다운로드' }))
  await waitFor(() => expect(api.downloadSubmissionFile).toHaveBeenCalledWith('application-1', 'file-1'))
})

it('편집 모드는 신규 파일과 기존 메타데이터 변경을 상위 초안에 전달한다', () => {
  const onAdd = vi.fn(); const onPatch = vi.fn(); const onRemove = vi.fn(); const onRestore = vi.fn()
  wrapper(<SubmissionFilesSection mode="edit" files={[{ key: metadata.id, serverId: metadata.id, originalFileName: metadata.originalFileName, contentType: metadata.contentType, fileSize: metadata.fileSize, fileType: metadata.fileType, description: metadata.description }]} onAdd={onAdd} onPatch={onPatch} onRemove={onRemove} onRestore={onRestore} />)
  const selected = new File(['pdf'], '새파일.pdf', { type: 'application/pdf' })
  const fileInput = screen.getByLabelText('제출 파일 추가')
  expect(fileInput).not.toHaveAttribute('hidden')
  fileInput.focus()
  expect(fileInput).toHaveFocus()
  fireEvent.change(fileInput, { target: { files: [selected] } })
  fireEvent.change(screen.getByLabelText('제출 문서 유형'), { target: { value: 'CERTIFICATE' } })
  fireEvent.change(screen.getByLabelText('설명 (선택)'), { target: { value: '수정 설명' } })
  fireEvent.click(screen.getByRole('button', { name: '삭제 예정' }))
  expect(onAdd).toHaveBeenCalled(); expect(onPatch).toHaveBeenCalledWith(metadata.id, { fileType: 'CERTIFICATE' }); expect(onPatch).toHaveBeenCalledWith(metadata.id, { description: '수정 설명' }); expect(onRemove).toHaveBeenCalledWith(metadata.id)
  expect(api.uploadSubmissionFile).not.toHaveBeenCalled(); expect(api.updateSubmissionFile).not.toHaveBeenCalled(); expect(api.deleteSubmissionFile).not.toHaveBeenCalled()
})

it('삭제 예정 파일은 삭제 취소할 수 있다', () => {
  const onRestore = vi.fn()
  wrapper(<SubmissionFilesSection mode="edit" files={[{ key: metadata.id, serverId: metadata.id, deleted: true, originalFileName: metadata.originalFileName, contentType: metadata.contentType, fileSize: metadata.fileSize, fileType: metadata.fileType, description: metadata.description }]} onAdd={vi.fn()} onPatch={vi.fn()} onRemove={vi.fn()} onRestore={onRestore} />)
  fireEvent.click(screen.getByRole('button', { name: '삭제 취소' })); expect(onRestore).toHaveBeenCalledWith(metadata.id)
})
