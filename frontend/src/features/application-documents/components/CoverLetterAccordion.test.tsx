import { fireEvent, render, screen } from '@testing-library/react'
import { CoverLetterAccordion } from './CoverLetterAccordion'

beforeEach(() => {
  sessionStorage.clear()
})

function closeDetails(details: HTMLDetailsElement) {
  details.open = false
  fireEvent(details, new Event('toggle'))
}

it('자기소개서 문항 안에 눈에 보이는 답변 입력 박스를 표시한다', () => {
  render(<CoverLetterAccordion
    blocks={[{ id: 'question-1', type: 'cover_question', question: '지원 동기', answerBlocks: [], collapsed: false }]}
    onChange={() => undefined}
    onUpload={(file) => Promise.resolve({ id: 'asset-1', type: 'file', assetName: file.name })}
  />)

  expect(screen.getByText('답변')).toHaveClass('cover-letter-answer-label')
  const answerEditor = document.querySelector('.cover-letter-answer-editor')
  expect(answerEditor).toBeInTheDocument()
  expect(answerEditor).toContainElement(screen.getByLabelText('자기소개서 1 답변 내용'))
})

it('제출 완료 전환을 확인하고 문서 블록에 상태와 시각을 저장한다', () => {
  const onChange = vi.fn()
  vi.stubGlobal('confirm', vi.fn(() => true))
  render(<CoverLetterAccordion
    blocks={[{ id: 'question-1', type: 'cover_question', question: '지원 동기', answerBlocks: [], collapsed: false }]}
    onChange={onChange}
    onUpload={(file) => Promise.resolve({ id: 'asset-1', type: 'file', assetName: file.name })}
  />)

  fireEvent.change(screen.getByLabelText('자기소개서 1 답변 상태'), { target: { value: 'SUBMITTED' } })

  expect(window.confirm).toHaveBeenCalled()
  expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ answerStatus: 'SUBMITTED', submittedAt: expect.any(String) })])
})

it('자기소개서 문항의 접힘 상태를 다시 마운트해도 유지한다', () => {
  const blocks = [{ id: 'question-1', type: 'cover_question' as const, question: '지원 동기', answerBlocks: [], collapsed: false }]
  const props = {
    blocks,
    applicationId: 'application-1',
    onChange: () => undefined,
    onUpload: (file: File) => Promise.resolve({ id: 'asset-1', type: 'file' as const, assetName: file.name }),
  }
  const view = render(<CoverLetterAccordion {...props} />)
  closeDetails(document.querySelector('.cover-letter-accordion') as HTMLDetailsElement)
  view.unmount()

  render(<CoverLetterAccordion {...props} />)
  expect((document.querySelector('.cover-letter-accordion summary')!.parentElement as HTMLDetailsElement).open).toBe(false)
})
