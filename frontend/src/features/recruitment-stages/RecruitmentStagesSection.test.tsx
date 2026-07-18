import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { RecruitmentStagesSection } from './components/RecruitmentStagesSection'

const stageApi = vi.hoisted(() => ({
  listRecruitmentStages: vi.fn(),
  getRecruitmentStage: vi.fn(),
  createRecruitmentStage: vi.fn(),
  updateRecruitmentStage: vi.fn(),
  deleteRecruitmentStage: vi.fn(),
}))

vi.mock('./api', () => stageApi)
vi.mock('../../api/errors', () => ({
  getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null,
}))

const applicationId = 'application-1'
const firstStage = {
  id: 'stage-1', applicationId, name: '서류 전형', sequence: 1,
  scheduledAt: '2026-08-10T01:00:00Z', completedAt: null, status: 'PASSED' as const,
  memo: '통과', createdAt: '2026-07-01T00:00:00Z', updatedAt: '2026-07-01T00:00:00Z',
}
const thirdStage = {
  ...firstStage, id: 'stage-3', name: '최종 면접', sequence: 3,
  scheduledAt: null, completedAt: null, status: 'PENDING' as const, memo: null,
}

function renderSection() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>
    <RecruitmentStagesSection applicationId={applicationId} />
  </QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  stageApi.listRecruitmentStages.mockResolvedValue([])
  vi.stubGlobal('confirm', vi.fn(() => true))
})

it('전형 영역의 로딩, 빈 상태와 API 오류를 표시한다', async () => {
  let resolve!: (value: never[]) => void
  stageApi.listRecruitmentStages.mockReturnValue(new Promise((done) => { resolve = done }))
  const loading = renderSection()
  expect(screen.getByRole('status')).toHaveTextContent('전형 절차를 불러오는 중')
  resolve([])
  expect(await screen.findByText('등록된 전형 절차가 없습니다.')).toBeInTheDocument()
  loading.unmount()

  stageApi.listRecruitmentStages.mockRejectedValue({ apiError: { message: '전형 조회 오류' } })
  renderSection()
  expect(await screen.findByRole('alert')).toHaveTextContent('전형 조회 오류')
})

it('서버 순서대로 상태 라벨과 지역 날짜를 표시하고 전체 지원 상태와 구분한다', async () => {
  stageApi.listRecruitmentStages.mockResolvedValue([firstStage, thirdStage])
  renderSection()

  const firstHeading = await screen.findByRole('heading', { name: /서류 전형/ })
  const thirdHeading = screen.getByRole('heading', { name: /최종 면접/ })
  expect(firstHeading.compareDocumentPosition(thirdHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(screen.getByText('합격', { selector: '.status-badge' })).toBeInTheDocument()
  expect(screen.getByText('예정', { selector: '.status-badge' })).toBeInTheDocument()
  expect(screen.getByText(new Date(firstStage.scheduledAt).toLocaleString('ko-KR'))).toBeInTheDocument()
  expect(screen.getByText(/전체 지원 상태와 각 전형 단계 상태는 별도로 관리/)).toBeInTheDocument()
})

it('등록 폼을 검증하고 오프셋 포함 날짜로 생성한 뒤 목록을 갱신한다', async () => {
  stageApi.listRecruitmentStages.mockResolvedValueOnce([]).mockResolvedValue([firstStage])
  stageApi.createRecruitmentStage.mockResolvedValue(firstStage)
  renderSection()

  fireEvent.click(await screen.findByRole('button', { name: '전형 단계 추가' }))
  fireEvent.change(screen.getByLabelText('전형 순서'), { target: { value: '0' } })
  fireEvent.click(screen.getByRole('button', { name: '전형 단계 등록' }))
  expect(await screen.findByText('단계명을 입력해 주세요.')).toBeInTheDocument()
  expect(screen.getByText('전형 순서는 1 이상이어야 합니다.')).toBeInTheDocument()
  expect(stageApi.createRecruitmentStage).not.toHaveBeenCalled()

  fireEvent.change(screen.getByLabelText('단계명'), { target: { value: '  서류 전형  ' } })
  fireEvent.change(screen.getByLabelText('전형 순서'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('예정 일시'), { target: { value: '2026-08-10T10:00' } })
  fireEvent.click(screen.getByRole('button', { name: '전형 단계 등록' }))

  await waitFor(() => expect(stageApi.createRecruitmentStage.mock.calls[0][0]).toEqual({
    applicationId,
    input: expect.objectContaining({
      name: '서류 전형', sequence: 1,
      scheduledAt: new Date('2026-08-10T10:00').toISOString(), status: 'PENDING',
    }),
  }))
  await waitFor(() => expect(stageApi.listRecruitmentStages).toHaveBeenCalledTimes(2))
})

it('순서 중복 409를 표시하고 입력값을 유지한다', async () => {
  stageApi.createRecruitmentStage.mockRejectedValue({
    apiError: { status: 409, code: 'RESOURCE_CONFLICT', message: '같은 지원 기록에 동일한 전형 순서를 사용할 수 없습니다.', fieldErrors: [] },
  })
  renderSection()
  fireEvent.click(await screen.findByRole('button', { name: '전형 단계 추가' }))
  fireEvent.change(screen.getByLabelText('단계명'), { target: { value: '면접' } })
  fireEvent.click(screen.getByRole('button', { name: '전형 단계 등록' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('같은 지원 기록에 동일한 전형 순서를 사용할 수 없습니다.')
  expect(screen.getByLabelText('단계명')).toHaveValue('면접')
})

it('단계 수정으로 순서와 상태를 바꾸고 갱신된 순서를 표시한다', async () => {
  const moved = { ...firstStage, sequence: 4, status: 'FAILED' as const }
  stageApi.listRecruitmentStages
    .mockResolvedValueOnce([firstStage, thirdStage])
    .mockResolvedValue([thirdStage, moved])
  stageApi.updateRecruitmentStage.mockResolvedValue(moved)
  renderSection()

  const firstCard = (await screen.findByRole('heading', { name: /서류 전형/ })).closest('li') as HTMLElement
  fireEvent.click(within(firstCard).getByRole('button', { name: '전형 단계 수정' }))
  fireEvent.change(screen.getByLabelText('전형 순서'), { target: { value: '4' } })
  fireEvent.change(screen.getByLabelText('전형 상태'), { target: { value: 'FAILED' } })
  const editForm = screen.getByLabelText('전형 순서').closest('form') as HTMLElement
  fireEvent.click(within(editForm).getByRole('button', { name: '전형 단계 수정' }))

  await waitFor(() => expect(stageApi.updateRecruitmentStage.mock.calls[0][0]).toEqual({
    applicationId, stageId: firstStage.id,
    input: expect.objectContaining({ sequence: 4, status: 'FAILED' }),
  }))
  expect(await screen.findByText('불합격', { selector: '.status-badge' })).toBeInTheDocument()
  const thirdHeading = screen.getByRole('heading', { name: /최종 면접/ })
  const movedHeading = screen.getByRole('heading', { name: /서류 전형/ })
  expect(thirdHeading.compareDocumentPosition(movedHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

it('확인 후 단계만 삭제하고 남은 순서를 재정렬하지 않은 채 목록을 갱신한다', async () => {
  stageApi.listRecruitmentStages
    .mockResolvedValueOnce([firstStage, thirdStage])
    .mockResolvedValue([thirdStage])
  stageApi.deleteRecruitmentStage.mockResolvedValue(undefined)
  renderSection()

  const firstCard = (await screen.findByRole('heading', { name: /서류 전형/ })).closest('li') as HTMLElement
  fireEvent.click(within(firstCard).getByRole('button', { name: '전형 단계 삭제' }))

  expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('남은 단계의 순서는 변경되지 않습니다.'))
  await waitFor(() => expect(stageApi.deleteRecruitmentStage.mock.calls[0][0]).toEqual({
    applicationId, stageId: firstStage.id,
  }))
  await waitFor(() => expect(stageApi.listRecruitmentStages).toHaveBeenCalledTimes(2))
  expect(await screen.findByRole('heading', { name: /최종 면접/ })).toBeInTheDocument()
  expect(screen.getByText('3', { selector: '.stage-sequence' })).toBeInTheDocument()
})
