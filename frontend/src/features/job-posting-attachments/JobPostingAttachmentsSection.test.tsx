import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { JobPostingAttachmentsSection } from './components/JobPostingAttachmentsSection'

const api = vi.hoisted(() => ({ listJobPostingAttachments: vi.fn(), uploadJobPostingAttachment: vi.fn(), updateJobPostingAttachment: vi.fn(), deleteJobPostingAttachment: vi.fn(), downloadJobPostingAttachment: vi.fn(), previewJobPostingAttachment: vi.fn() }))
vi.mock('./api', () => api)
vi.mock('../../api/errors', () => ({ getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null }))
const attachment = { id: 'attachment-1', jobPostingId: 'posting-1', attachmentType: 'SCREENSHOT' as const, originalFileName: '공고 화면.png', contentType: 'image/png', fileSize: 1024, description: null, createdAt: '2026-07-19T00:00:00Z', updatedAt: '2026-07-19T00:00:00Z', downloadUrl: '/download' }
const wrapper = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{node}</QueryClientProvider>)

beforeEach(() => { vi.clearAllMocks(); api.listJobPostingAttachments.mockResolvedValue([]); api.previewJobPostingAttachment.mockResolvedValue(new Blob(['png'], { type: 'image/png' })); Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:attachment') }); Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() }); vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {}) })
afterEach(() => vi.restoreAllMocks())

it('조회 모드는 서버 미리보기와 다운로드만 제공한다', async () => {
  api.listJobPostingAttachments.mockResolvedValue([attachment]); api.downloadJobPostingAttachment.mockResolvedValue({ data: new Blob(['png']), headers: {} })
  wrapper(<JobPostingAttachmentsSection jobPostingId="posting-1" />)
  expect(await screen.findByRole('img', { name: attachment.originalFileName })).toBeInTheDocument()
  expect(screen.queryByText('image/png')).not.toBeInTheDocument()
  expect(screen.queryByText('1 KB')).not.toBeInTheDocument()
  expect(screen.getByText(attachment.originalFileName)).toBeInTheDocument()
  expect(screen.getByText('화면 캡처')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /정보 수정|삭제|업로드/ })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '다운로드' })); await waitFor(() => expect(api.downloadJobPostingAttachment).toHaveBeenCalled())
})

it('편집 모드는 신규 파일, 메타데이터와 삭제를 상위 초안에만 전달한다', () => {
  const onAdd = vi.fn(); const onPatch = vi.fn(); const onRemove = vi.fn()
  wrapper(<JobPostingAttachmentsSection mode="edit" jobPostingId="posting-1" files={[{ key: attachment.id, serverId: attachment.id, originalFileName: '공고.txt', contentType: 'text/plain', fileSize: attachment.fileSize, attachmentType: attachment.attachmentType, description: null }]} onAdd={onAdd} onPatch={onPatch} onRemove={onRemove} onRestore={vi.fn()} />)
  const pdf = new File(['pdf'], '공고.pdf', { type: 'application/pdf' }); fireEvent.change(screen.getByLabelText('채용공고 자료 추가'), { target: { files: [pdf] } })
  expect(screen.getByLabelText('채용공고 자료 추가')).not.toHaveAttribute('hidden')
  expect(screen.getByText('이미지나 PDF 파일을 추가하거나, 캡처 이미지를 Ctrl+V로 붙여넣으세요.')).toBeInTheDocument()
  const pasteButton = screen.getByRole('button', { name: '캡처 이미지 붙여넣기' })
  expect(pasteButton).toBeEnabled()
  expect(pasteButton.tagName).toBe('BUTTON')
  fireEvent.change(screen.getByLabelText('첨부파일 유형'), { target: { value: 'OTHER' } }); fireEvent.change(screen.getByLabelText('설명 (선택)'), { target: { value: '설명' } }); fireEvent.click(screen.getByRole('button', { name: '삭제 예정' }))
  expect(onAdd).toHaveBeenCalled(); expect(onPatch).toHaveBeenCalledWith(attachment.id, { attachmentType: 'OTHER' }); expect(onRemove).toHaveBeenCalledWith(attachment.id)
  expect(api.uploadJobPostingAttachment).not.toHaveBeenCalled(); expect(api.updateJobPostingAttachment).not.toHaveBeenCalled(); expect(api.deleteJobPostingAttachment).not.toHaveBeenCalled()
})

it('로컬 이미지 미리보기와 삭제 취소를 유지한다', () => {
  const onRestore = vi.fn()
  wrapper(<JobPostingAttachmentsSection mode="edit" jobPostingId="posting-1" files={[{ key: 'new', isNew: true, originalFileName: '붙여넣기.png', contentType: 'image/png', fileSize: 3, attachmentType: 'SCREENSHOT', description: null, previewUrl: 'blob:local' }, { key: attachment.id, serverId: attachment.id, deleted: true, originalFileName: attachment.originalFileName, contentType: attachment.contentType, fileSize: attachment.fileSize, attachmentType: attachment.attachmentType, description: null }]} onAdd={vi.fn()} onPatch={vi.fn()} onRemove={vi.fn()} onRestore={onRestore} />)
  expect(screen.getByRole('img', { name: '붙여넣기.png' })).toHaveAttribute('src', 'blob:local'); fireEvent.click(screen.getByRole('button', { name: '삭제 취소' })); expect(onRestore).toHaveBeenCalledWith(attachment.id)
})
