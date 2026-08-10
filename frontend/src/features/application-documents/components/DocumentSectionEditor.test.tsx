import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { DocumentSectionEditor } from './DocumentSectionEditor'
import type { DocumentBlock } from '../types'

function Harness() {
  const [blocks, setBlocks] = useState<DocumentBlock[]>([])
  return <DocumentSectionEditor sectionLabel="기업명" blocks={blocks} onChange={setBlocks} onUpload={async () => ({ id: 'asset-block', type: 'image' })} />
}

it('한글 조합 중 입력 영역을 비우지 않고 한 문단으로 유지한다', () => {
  render(<Harness />)
  const editor = screen.getByLabelText('기업명 내용')
  editor.textContent = '위세아이텍'

  fireEvent.input(editor)

  expect(screen.getByLabelText('기업명 내용')).toHaveTextContent('위세아이텍')
})
