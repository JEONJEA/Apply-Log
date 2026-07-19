import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { CoverLettersSection } from './components/CoverLettersSection'

const coverLetterApi = vi.hoisted(() => ({
  listCoverLetterQuestions: vi.fn(),
  createCoverLetterQuestion: vi.fn(),
  updateCoverLetterQuestion: vi.fn(),
  deleteCoverLetterQuestion: vi.fn(),
  upsertCoverLetterAnswer: vi.fn(),
  deleteCoverLetterAnswer: vi.fn(),
}))

vi.mock('./api', () => coverLetterApi)
vi.mock('../../api/errors', () => ({
  getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null,
}))

const applicationId = 'application-1'
const draftAnswer = {
  id: 'answer-1', content: '첫 줄\n  둘째 줄 😀', characterCount: 12,
  status: 'DRAFT' as const, submittedAt: null,
  createdAt: '2026-07-01T00:00:00Z', updatedAt: '2026-07-01T00:00:00Z',
}
const firstQuestion = {
  id: 'question-1', applicationId, content: '지원 동기를 작성해 주세요.', sequence: 1,
  characterLimit: 1_000, answer: draftAnswer,
  createdAt: '2026-07-01T00:00:00Z', updatedAt: '2026-07-01T00:00:00Z',
}
const thirdQuestion = {
  ...firstQuestion, id: 'question-3', content: '입사 후 포부를 작성해 주세요.', sequence: 3,
  characterLimit: null, answer: null,
}

function renderSection() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>
    <CoverLettersSection applicationId={applicationId} />
  </QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  coverLetterApi.listCoverLetterQuestions.mockResolvedValue([])
  vi.stubGlobal('confirm', vi.fn(() => true))
})

it('문항 영역의 로딩, 빈 상태와 API 오류를 표시한다', async () => {
  let resolve!: (value: never[]) => void
  coverLetterApi.listCoverLetterQuestions.mockReturnValue(new Promise((done) => { resolve = done }))
  const loading = renderSection()
  expect(screen.getByRole('status')).toHaveTextContent('자기소개서 문항을 불러오는 중')
  resolve([])
  expect(await screen.findByText('등록된 자기소개서 문항이 없습니다.')).toBeInTheDocument()
  loading.unmount()

  coverLetterApi.listCoverLetterQuestions.mockRejectedValue({ apiError: { message: '문항 조회 오류' } })
  renderSection()
  expect(await screen.findByRole('alert')).toHaveTextContent('문항 조회 오류')
})

it('서버 순서대로 문항, 답변 상태, 글자 수와 보존된 줄바꿈을 표시한다', async () => {
  coverLetterApi.listCoverLetterQuestions.mockResolvedValue([firstQuestion, thirdQuestion])
  renderSection()
  const cards = await screen.findAllByRole('listitem')
  expect(within(cards[0]).getByText(firstQuestion.content)).toBeInTheDocument()
  expect(within(cards[1]).getByText(thirdQuestion.content)).toBeInTheDocument()
  expect(within(cards[0]).getByText('임시 저장')).toBeInTheDocument()
  expect(within(cards[0]).getByText((_, element) =>
    element?.classList.contains('cover-letter-answer-content') === true
      && element.textContent === draftAnswer.content)).toHaveClass('text-block')
  expect(within(cards[1]).getByText('저장된 답변이 없습니다.')).toBeInTheDocument()
  expect(screen.getByText(/문항마다 현재 답변 하나만 유지/)).toBeInTheDocument()
})

it('문항 폼을 코드 포인트 기준으로 검증하고 등록 후 목록을 갱신한다', async () => {
  coverLetterApi.listCoverLetterQuestions.mockResolvedValueOnce([]).mockResolvedValue([firstQuestion])
  coverLetterApi.createCoverLetterQuestion.mockResolvedValue(firstQuestion)
  renderSection()
  fireEvent.click(await screen.findByRole('button', { name: '문항 추가' }))
  fireEvent.change(screen.getByLabelText('문항 순서'), { target: { value: '0' } })
  fireEvent.change(screen.getByLabelText('답변 글자 수 제한'), { target: { value: '20001' } })
  fireEvent.click(screen.getByRole('button', { name: '문항 등록' }))
  expect(await screen.findByText('자기소개서 문항을 입력해 주세요.')).toBeInTheDocument()
  expect(screen.getByText('문항 순서는 1 이상이어야 합니다.')).toBeInTheDocument()
  expect(screen.getByText('답변 글자 수 제한은 1자 이상 20,000자 이하여야 합니다.')).toBeInTheDocument()

  fireEvent.change(screen.getByLabelText('문항 내용'), { target: { value: '  지원 동기 😀  ' } })
  fireEvent.change(screen.getByLabelText('문항 순서'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('답변 글자 수 제한'), { target: { value: '1000' } })
  fireEvent.click(screen.getByRole('button', { name: '문항 등록' }))
  await waitFor(() => expect(coverLetterApi.createCoverLetterQuestion.mock.calls[0][0]).toEqual({
    applicationId,
    input: { content: '지원 동기 😀', sequence: 1, characterLimit: 1_000 },
  }))
  await waitFor(() => expect(coverLetterApi.listCoverLetterQuestions).toHaveBeenCalledTimes(2))
})

it('문항 순서 중복 409를 표시하고 입력값을 유지한다', async () => {
  coverLetterApi.createCoverLetterQuestion.mockRejectedValue({ apiError: {
    status: 409, code: 'RESOURCE_CONFLICT',
    message: '같은 지원 기록에 동일한 자기소개서 문항 순서를 사용할 수 없습니다.', fieldErrors: [],
  } })
  renderSection()
  fireEvent.click(await screen.findByRole('button', { name: '문항 추가' }))
  fireEvent.change(screen.getByLabelText('문항 내용'), { target: { value: '중복 문항' } })
  fireEvent.click(screen.getByRole('button', { name: '문항 등록' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('동일한 자기소개서 문항 순서')
  expect(screen.getByLabelText('문항 내용')).toHaveValue('중복 문항')
})

it('문항을 수정하고 서버에서 갱신한 순서와 제한을 표시한다', async () => {
  const changed = { ...firstQuestion, content: '수정 문항', sequence: 4, characterLimit: 500 }
  coverLetterApi.listCoverLetterQuestions.mockResolvedValueOnce([firstQuestion]).mockResolvedValue([changed])
  coverLetterApi.updateCoverLetterQuestion.mockResolvedValue(changed)
  renderSection()
  const card = (await screen.findByText(firstQuestion.content)).closest('li') as HTMLElement
  fireEvent.click(within(card).getByRole('button', { name: '문항 수정' }))
  fireEvent.change(screen.getByLabelText('문항 내용'), { target: { value: '수정 문항' } })
  fireEvent.change(screen.getByLabelText('문항 순서'), { target: { value: '4' } })
  fireEvent.change(screen.getByLabelText('답변 글자 수 제한'), { target: { value: '500' } })
  fireEvent.click(screen.getByRole('button', { name: '문항 수정' }))
  await waitFor(() => expect(coverLetterApi.updateCoverLetterQuestion.mock.calls[0][0]).toEqual({
    applicationId, questionId: firstQuestion.id,
    input: { content: '수정 문항', sequence: 4, characterLimit: 500 },
  }))
  expect(await screen.findByText('수정 문항')).toBeInTheDocument()
  expect(screen.getByText('답변 제한 500자')).toBeInTheDocument()
})

it('답변 글자 수를 이모지 코드 포인트로 표시하고 제한을 검증하며 공백을 보존해 저장한다', async () => {
  const limitedQuestion = { ...thirdQuestion, characterLimit: 3 }
  const saved = { ...draftAnswer, content: '😀\n ', characterCount: 3 }
  coverLetterApi.listCoverLetterQuestions.mockResolvedValueOnce([limitedQuestion]).mockResolvedValue([
    { ...limitedQuestion, answer: saved },
  ])
  coverLetterApi.upsertCoverLetterAnswer.mockResolvedValue(saved)
  renderSection()
  fireEvent.click(await screen.findByRole('button', { name: '답변 작성' }))
  fireEvent.change(screen.getByLabelText('답변 내용'), { target: { value: '😀😀😀😀' } })
  expect(screen.getByText('4 / 3')).toHaveClass('over-limit')
  fireEvent.click(screen.getByRole('button', { name: '답변 저장' }))
  expect(await screen.findByText('답변은 최대 3자까지 작성할 수 있습니다.')).toBeInTheDocument()
  expect(coverLetterApi.upsertCoverLetterAnswer).not.toHaveBeenCalled()

  fireEvent.change(screen.getByLabelText('답변 내용'), { target: { value: '😀\n ' } })
  expect(screen.getByText('3 / 3')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '답변 저장' }))
  await waitFor(() => expect(coverLetterApi.upsertCoverLetterAnswer.mock.calls[0][0]).toEqual({
    applicationId, questionId: limitedQuestion.id,
    input: { content: '😀\n ', status: 'DRAFT' },
  }))
})

it('제출 완료와 다시 임시 저장 전환을 각각 확인하고 제출 시각을 표시한다', async () => {
  const submitted = { ...draftAnswer, status: 'SUBMITTED' as const, submittedAt: '2026-07-10T01:00:00Z' }
  const submittedQuestion = { ...firstQuestion, answer: submitted }
  coverLetterApi.listCoverLetterQuestions.mockResolvedValueOnce([firstQuestion]).mockResolvedValue([submittedQuestion])
  coverLetterApi.upsertCoverLetterAnswer.mockResolvedValue(submitted)
  renderSection()
  const card = (await screen.findByText(firstQuestion.content)).closest('li') as HTMLElement
  fireEvent.click(within(card).getByRole('button', { name: '답변 수정' }))
  fireEvent.change(screen.getByLabelText('답변 상태'), { target: { value: 'SUBMITTED' } })
  fireEvent.click(screen.getByRole('button', { name: '답변 저장' }))
  await waitFor(() => expect(window.confirm).toHaveBeenCalledWith('이 답변을 제출 완료 상태로 변경하시겠습니까?'))
  expect(await screen.findByText('제출 완료', { selector: '.status-badge' })).toBeInTheDocument()
  expect(screen.getByText(/제출 완료 후에도 답변을 수정/)).toBeInTheDocument()
  expect(screen.getByText(new RegExp(`제출 완료 ${new Date(submitted.submittedAt).toLocaleString('ko-KR')}`))).toBeInTheDocument()

  coverLetterApi.listCoverLetterQuestions.mockResolvedValue([firstQuestion])
  coverLetterApi.upsertCoverLetterAnswer.mockResolvedValue(draftAnswer)
  fireEvent.click(screen.getByRole('button', { name: '답변 수정' }))
  fireEvent.change(screen.getByLabelText('답변 상태'), { target: { value: 'DRAFT' } })
  fireEvent.click(screen.getByRole('button', { name: '답변 저장' }))
  await waitFor(() => expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('다시 임시 저장 상태')))
})

it('답변과 문항 삭제의 영향을 확인하고 목록을 갱신한다', async () => {
  coverLetterApi.listCoverLetterQuestions
    .mockResolvedValueOnce([firstQuestion, thirdQuestion])
    .mockResolvedValueOnce([{ ...firstQuestion, answer: null }, thirdQuestion])
    .mockResolvedValue([thirdQuestion])
  coverLetterApi.deleteCoverLetterAnswer.mockResolvedValue(undefined)
  coverLetterApi.deleteCoverLetterQuestion.mockResolvedValue(undefined)
  renderSection()
  let firstCard = (await screen.findByText(firstQuestion.content)).closest('li') as HTMLElement
  fireEvent.click(within(firstCard).getByRole('button', { name: '답변 삭제' }))
  expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('문항은 유지됩니다'))
  await waitFor(() => expect(coverLetterApi.deleteCoverLetterAnswer.mock.calls[0][0]).toEqual({
    applicationId, questionId: firstQuestion.id,
  }))

  firstCard = (await screen.findByText(firstQuestion.content)).closest('li') as HTMLElement
  fireEvent.click(within(firstCard).getByRole('button', { name: '문항 삭제' }))
  expect(window.confirm).toHaveBeenLastCalledWith(expect.stringContaining('남은 문항의 순서는 변경되지 않습니다'))
  await waitFor(() => expect(coverLetterApi.deleteCoverLetterQuestion.mock.calls[0][0]).toEqual({
    applicationId, questionId: firstQuestion.id,
  }))
  expect(await screen.findByText(thirdQuestion.content)).toBeInTheDocument()
  expect(screen.getByText('3', { selector: '.stage-sequence' })).toBeInTheDocument()
})
