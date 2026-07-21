import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { JobPostingAttachmentsSection } from './components/JobPostingAttachmentsSection'

const api = vi.hoisted(() => ({
  listJobPostingAttachments: vi.fn(), uploadJobPostingAttachment: vi.fn(), updateJobPostingAttachment: vi.fn(),
  deleteJobPostingAttachment: vi.fn(), downloadJobPostingAttachment: vi.fn(), previewJobPostingAttachment: vi.fn(),
}))
vi.mock('./api', () => api)
vi.mock('../../api/errors', () => ({ getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null }))

const attachment = {
  id: 'attachment-1', jobPostingId: 'posting-1', attachmentType: 'SCREENSHOT' as const,
  originalFileName: '공고 화면.png', contentType: 'image/png', fileSize: 1024, description: null,
  createdAt: '2026-07-19T00:00:00Z', updatedAt: '2026-07-19T00:00:00Z',
  downloadUrl: '/api/v1/job-postings/posting-1/attachments/attachment-1/download',
}

function renderSection() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={client}><JobPostingAttachmentsSection jobPostingId="posting-1" /></QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  api.listJobPostingAttachments.mockResolvedValue([])
  api.previewJobPostingAttachment.mockResolvedValue(new Blob(['preview'], { type: 'image/png' }))
  vi.stubGlobal('confirm', vi.fn(() => true))
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:attachment') })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('빈 상태를 표시하고 허용된 첨부파일을 업로드한다', async () => {
  api.uploadJobPostingAttachment.mockResolvedValue(attachment)
  renderSection()
  expect(await screen.findByText('등록된 채용공고 자료가 없습니다.')).toBeInTheDocument()
  const selected = new File(['png'], 'posting.png', { type: 'image/png' })
  fireEvent.change(screen.getByLabelText('파일'), { target: { files: [selected] } })
  fireEvent.click(screen.getByRole('button', { name: '파일 업로드' }))
  await waitFor(() => expect(api.uploadJobPostingAttachment.mock.calls[0][0]).toEqual(expect.objectContaining({
    jobPostingId: 'posting-1', file: selected, attachmentType: 'SCREENSHOT',
  })))
})

it('첨부 목록의 한글 유형, 메타데이터 수정과 삭제를 처리한다', async () => {
  api.listJobPostingAttachments.mockResolvedValue([attachment])
  api.updateJobPostingAttachment.mockResolvedValue({ ...attachment, attachmentType: 'PDF' })
  api.deleteJobPostingAttachment.mockResolvedValue(undefined)
  api.downloadJobPostingAttachment.mockResolvedValue({ data: new Blob(['png']), headers: {} })
  renderSection()
  expect(await screen.findByText('공고 화면.png')).toBeInTheDocument()
  expect(screen.getByText('화면 캡처', { selector: '.status-badge' })).toBeInTheDocument()
  expect(screen.getByText('1.0 KB · image/png')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: '다운로드' }))
  await waitFor(() => expect(api.downloadJobPostingAttachment).toHaveBeenCalledWith('posting-1', 'attachment-1'))

  fireEvent.click(screen.getByRole('button', { name: '정보 수정' }))
  fireEvent.change(screen.getAllByLabelText('첨부파일 유형').at(-1)!, { target: { value: 'PDF' } })
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  await waitFor(() => expect(api.updateJobPostingAttachment.mock.calls[0][0]).toEqual(expect.objectContaining({
    jobPostingId: 'posting-1', attachmentId: 'attachment-1', update: expect.objectContaining({ attachmentType: 'PDF' }),
  })))
  fireEvent.click(await screen.findByRole('button', { name: '삭제' }))
  await waitFor(() => expect(api.deleteJobPostingAttachment.mock.calls[0][0]).toEqual({ jobPostingId: 'posting-1', attachmentId: 'attachment-1' }))
})

it('첨부파일 목록 오류와 업로드 오류를 표시한다', async () => {
  api.listJobPostingAttachments.mockRejectedValue({ apiError: { message: '첨부 목록 실패' } })
  const first = renderSection()
  expect(await screen.findByRole('alert')).toHaveTextContent('첨부 목록 실패')
  first.unmount()

  api.listJobPostingAttachments.mockResolvedValue([])
  api.uploadJobPostingAttachment.mockRejectedValue({ apiError: { message: '업로드 실패' } })
  renderSection()
  fireEvent.change(await screen.findByLabelText('파일'), { target: { files: [new File(['x'], 'posting.txt', { type: 'text/plain' })] } })
  fireEvent.click(screen.getByRole('button', { name: '파일 업로드' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('업로드 실패')
})
