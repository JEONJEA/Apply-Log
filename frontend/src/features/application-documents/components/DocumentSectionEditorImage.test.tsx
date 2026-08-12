import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DocumentSectionEditor } from './DocumentSectionEditor'
import { downloadApplicationAsset, previewApplicationAsset } from '../api'
import { saveBlobResponse } from '../../../utils/files'

vi.mock('../api', () => ({
  downloadApplicationAsset: vi.fn(),
  previewApplicationAsset: vi.fn(),
}))
vi.mock('../../../utils/files', () => ({ saveBlobResponse: vi.fn() }))

it('저장된 이미지가 임시 미리보기 대신 서버 미리보기로 다시 표시된다', async () => {
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:server-preview'), revokeObjectURL: vi.fn() })
  vi.mocked(previewApplicationAsset).mockResolvedValue(new Blob(['image'], { type: 'image/jpeg' }))

  render(<DocumentSectionEditor
    sectionLabel="기업정보"
    applicationId="application-1"
    blocks={[{ id: 'image-1', type: 'image', assetId: 'asset-1', assetName: 'image.jpg', previewUrl: 'blob:stale-preview' }]}
    onChange={() => undefined}
    onUpload={async () => ({ id: 'asset-2', type: 'image' })}
  />)

  expect(await screen.findByRole('img', { name: 'image.jpg' })).toHaveAttribute('src', 'blob:server-preview')
  expect(previewApplicationAsset).toHaveBeenCalledWith('application-1', 'asset-1')
})

it('저장된 파일을 Asset 다운로드 API로 내려받는다', async () => {
  const response = { data: new Blob(['file']), headers: {} }
  vi.mocked(downloadApplicationAsset).mockResolvedValue(response as never)

  render(<DocumentSectionEditor
    sectionLabel="제출물"
    applicationId="application-1"
    blocks={[{ id: 'file-1', type: 'file', assetId: 'asset-1', assetName: 'resume.pdf' }]}
    onChange={() => undefined}
    onUpload={async () => ({ id: 'asset-2', type: 'file' })}
  />)

  fireEvent.click(screen.getByRole('button', { name: '다운로드' }))

  await waitFor(() => expect(downloadApplicationAsset).toHaveBeenCalledWith('application-1', 'asset-1'))
  expect(saveBlobResponse).toHaveBeenCalledWith(response, 'resume.pdf')
})
