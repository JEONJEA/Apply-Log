import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { TrashPage } from './TrashPage'

const trashApi = vi.hoisted(() => ({ listTrashCompanies: vi.fn(), restoreTrashCompany: vi.fn() }))
vi.mock('../features/trash/api', () => trashApi)
vi.mock('../api/errors', () => ({ getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null }))

const item = { deletionGroupId: 'group-1', companyId: 'company-1', companyName: 'Apply Corp',
  deletedAt: '2026-07-20T00:00:00Z', purgeAt: '2026-07-30T00:00:00Z', remainingDays: 2,
  jobPostingCount: 2, applicationCount: 3, recruitmentStageCount: 4,
  coverLetterQuestionCount: 1, coverLetterAnswerCount: 1, submissionFileCount: 2,
  jobPostingAttachmentCount: 1, fileCount: 3, restorable: true }

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter><TrashPage /></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  trashApi.listTrashCompanies.mockResolvedValue([item])
  trashApi.restoreTrashCompany.mockResolvedValue({ deletionGroupId: item.deletionGroupId, companyId: item.companyId,
    companyName: item.companyName, message: '삭제한 항목과 관련 데이터가 복구되었습니다.' })
})

it('휴지통 항목은 기업명과 남은 일수 중심으로 표시한다', async () => {
  renderPage()
  expect(await screen.findByRole('heading', { name: item.companyName })).toBeInTheDocument()
  const card = screen.getByRole('article')
  expect(screen.getByText('2일 남음')).toBeInTheDocument()
  expect(within(card).queryByText('복구 기한 임박: 2일 남음')).not.toBeInTheDocument()
  expect(within(card).queryByText(/채용공고 2개 · 지원 기록 3개 · 파일 3개/)).not.toBeInTheDocument()
  expect(within(card).queryByText(/삭제 시각/)).not.toBeInTheDocument()
  expect(within(card).queryByText(/영구 삭제 예정일/)).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '복구' })).toBeInTheDocument()
})

it('전체 복구를 확인하고 성공 후 휴지통을 갱신한다', async () => {
  trashApi.listTrashCompanies.mockResolvedValueOnce([item]).mockResolvedValueOnce([])
  renderPage()
  fireEvent.click(await screen.findByRole('button', { name: '복구' }))
  const dialog = screen.getByRole('dialog', { name: `${item.companyName} 복구` })
  expect(dialog).toHaveTextContent('모든 관련 데이터가 함께 복구')
  expect(dialog).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: '전체 복구' }))
  await waitFor(() => expect(trashApi.restoreTrashCompany.mock.calls[0][0]).toBe(item.deletionGroupId))
  expect(await screen.findByText('삭제한 항목과 관련 데이터가 복구되었습니다.')).toBeInTheDocument()
})

it('빈 상태와 복구 실패를 표시한다', async () => {
  trashApi.listTrashCompanies.mockResolvedValueOnce([])
  const empty = renderPage()
  expect(await screen.findByText('휴지통이 비어 있습니다.')).toBeInTheDocument()
  empty.unmount()

  trashApi.listTrashCompanies.mockResolvedValue([item])
  trashApi.restoreTrashCompany.mockRejectedValue({ apiError: { message: '파일이 누락되었습니다.' } })
  renderPage()
  fireEvent.click(await screen.findByRole('button', { name: '복구' }))
  fireEvent.click(screen.getByRole('button', { name: '전체 복구' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('파일이 누락되었습니다.')
})
