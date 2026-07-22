import { fireEvent, render, screen } from '@testing-library/react'
import { CoverLettersSection } from './components/CoverLettersSection'

const applicationId = 'application-1'
const answer = { id: 'answer-1', content: '첫 줄\n둘째 줄 😀', characterCount: 10, status: 'DRAFT' as const, submittedAt: null, createdAt: '2026-07-01T00:00:00Z', updatedAt: '2026-07-01T00:00:00Z' }
const question = { id: 'question-1', applicationId, content: '지원 동기를 작성해 주세요.', sequence: 1, characterLimit: 3, answer, createdAt: '2026-07-01T00:00:00Z', updatedAt: '2026-07-01T00:00:00Z' }

it('조회 모드에서는 문항과 보존된 답변만 표시한다', () => {
  render(<CoverLettersSection mode="view" questions={[question]} />)
  expect(screen.getByText(question.content)).toBeInTheDocument()
  expect(screen.getByText((_, element) => element?.classList.contains('cover-letter-answer-content') === true && element.textContent === answer.content)).toBeInTheDocument()
  expect(screen.getByText('임시 저장')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /저장|수정/ })).not.toBeInTheDocument()
})

it('수정 모드에서 추가와 삭제는 호출자 로컬 상태만 변경한다', () => {
  const onAdd = vi.fn(); const onPatch = vi.fn(); const onPatchAnswer = vi.fn(); const onRemove = vi.fn(); const onRestore = vi.fn()
  render(<CoverLettersSection mode="edit" questions={[{ key: question.id, serverId: question.id, content: question.content!, sequence: 1, characterLimit: 3, answer: { content: answer.content, status: 'DRAFT' } }]} onAdd={onAdd} onPatch={onPatch} onPatchAnswer={onPatchAnswer} onRemove={onRemove} onRestore={onRestore} />)
  fireEvent.click(screen.getByRole('button', { name: '자기소개서 문항 추가' }))
  fireEvent.change(screen.getByLabelText('문항'), { target: { value: '수정 문항' } })
  fireEvent.change(screen.getByLabelText('답변 내용'), { target: { value: '새 답변' } })
  fireEvent.click(screen.getByRole('button', { name: '항목 삭제' }))
  expect(onAdd).toHaveBeenCalledOnce()
  expect(onPatch).toHaveBeenCalledWith(question.id, { content: '수정 문항' })
  expect(onPatchAnswer).toHaveBeenCalledWith(question.id, { content: '새 답변' })
  expect(onRemove).toHaveBeenCalledWith(question.id)
})

it('권장 글자 수 초과는 경고하지만 최대 20,000자 전까지 입력을 막지 않는다', () => {
  render(<CoverLettersSection mode="edit" questions={[{ key: question.id, serverId: question.id, content: question.content!, sequence: 1, characterLimit: 3, answer: { content: '😀😀😀😀', status: 'DRAFT' } }]} onAdd={vi.fn()} onPatch={vi.fn()} onPatchAnswer={vi.fn()} onRemove={vi.fn()} onRestore={vi.fn()} />)
  expect(screen.getByText('4 / 3')).toHaveClass('over-limit')
  expect(screen.getByText('1자 초과했지만 저장할 수 있습니다.')).toBeInTheDocument()
})
