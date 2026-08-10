import { render, screen } from '@testing-library/react'
import { DocumentSectionEditor } from './DocumentSectionEditor'
import { previewApplicationAsset } from '../api'

vi.mock('../api', () => ({
  previewApplicationAsset: vi.fn(),
}))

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
