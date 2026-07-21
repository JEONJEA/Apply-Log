import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AttachmentPreview } from './components/AttachmentPreview'
import { ClipboardImagePasteZone } from './components/ClipboardImagePasteZone'
import { previewJobPostingAttachment } from './api'

vi.mock('./api', () => ({ previewJobPostingAttachment: vi.fn() }))
vi.mock('../../api/errors', () => ({ getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null }))
const preview = vi.mocked(previewJobPostingAttachment)
const imageFile = {
  id: 'image-1', jobPostingId: 'posting-1', attachmentType: 'SCREENSHOT' as const,
  originalFileName: '공고 캡처.png', contentType: 'image/png', fileSize: 10, description: null,
  createdAt: '2026-07-21T00:00:00Z', updatedAt: '2026-07-21T00:00:00Z', downloadUrl: '/download',
}

beforeEach(() => {
  vi.clearAllMocks()
  preview.mockResolvedValue(new Blob(['image'], { type: 'image/png' }))
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:preview') })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  vi.stubGlobal('crypto', { randomUUID: vi.fn(() => 'paste-id') })
})

afterEach(() => vi.unstubAllGlobals())

it('인증 Blob 이미지 미리보기를 확대하고 ESC로 닫은 뒤 Object URL을 해제한다', async () => {
  const view = render(<AttachmentPreview jobPostingId="posting-1" file={imageFile} />)
  const image = await screen.findByRole('img', { name: imageFile.originalFileName })
  expect(preview).toHaveBeenCalledWith('posting-1', imageFile.id)
  fireEvent.click(image)
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  view.unmount()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
})

it('PDF Blob을 화면 안의 object 미리보기로 표시한다', async () => {
  preview.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))
  render(<AttachmentPreview jobPostingId="posting-1" file={{ ...imageFile, id: 'pdf-1', originalFileName: '공고.pdf', contentType: 'application/pdf' }} />)
  expect(await screen.findByLabelText('공고.pdf PDF 미리보기')).toHaveAttribute('data', 'blob:preview')
})

it('붙여넣은 이미지를 File로 변환해 미리 보여주고 텍스트 항목은 무시한다', async () => {
  const upload = vi.fn().mockResolvedValue(undefined)
  render(<ClipboardImagePasteZone onUpload={upload} />)
  const zone = screen.getByLabelText('채용공고 캡처 이미지 붙여넣기 영역')
  fireEvent.paste(zone, { clipboardData: { items: [{ kind: 'string', type: 'text/plain', getAsFile: () => null }] } })
  expect(screen.queryByRole('button', { name: '붙여넣은 이미지 저장' })).not.toBeInTheDocument()
  const source = new File(['png'], 'clipboard.png', { type: 'image/png' })
  fireEvent.paste(zone, { clipboardData: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => source }] } })
  expect(await screen.findByRole('img', { name: /채용공고_캡처_/ })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '붙여넣은 이미지 저장' }))
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(1))
  expect(upload.mock.calls[0][0]).toEqual(expect.objectContaining({ type: 'image/png' }))
})
