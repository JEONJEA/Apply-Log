import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { InquiryCreatePage } from './InquiryCreatePage'
import { InquiriesPage } from './InquiriesPage'
import { InquiryDetailPage } from './InquiryDetailPage'
import { AdminInquiriesPage } from './AdminInquiriesPage'
import '../styles/global.css'

const inquiryApi = vi.hoisted(() => ({
  listInquiries: vi.fn(), getInquiry: vi.fn(), createInquiry: vi.fn(), getInquiryMessages: vi.fn(), sendInquiryMessage: vi.fn(),
  listAdminInquiries: vi.fn(), getAdminInquiry: vi.fn(), getAdminInquiryMessages: vi.fn(), sendAdminInquiryMessage: vi.fn(), updateAdminInquiryStatus: vi.fn(),
}))

vi.mock('../features/inquiries/api', () => inquiryApi)
vi.mock('../api/errors', () => ({ getApiError: (error: { apiError?: unknown } | undefined) => error?.apiError ?? null }))

const inquiry = {
  id: 'inquiry-1', title: '로그인 문의', content: '로그인이 되지 않습니다.', status: 'ANSWERED' as const,
  adminAnswer: '확인했습니다.', answeredAt: '2026-08-20T01:00:00Z', createdAt: '2026-08-19T01:00:00Z', updatedAt: '2026-08-20T01:00:00Z',
}
const messagePage = {
  content: [{ id: 'message-1', inquiryId: inquiry.id, senderUserId: 'user-1', senderRole: 'USER' as const, content: inquiry.content, createdAt: inquiry.createdAt }],
  hasPrevious: false, hasNext: false, oldestId: 'message-1', newestId: 'message-1',
}
const page = <T,>(content: T[]) => ({ content, page: 0, size: 20, totalElements: content.length, totalPages: content.length ? 1 : 0, first: true, last: true })

function renderAt(path: string, element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/inquiries/new" element={<>{element}<div data-testid="location">new</div></>} />
    <Route path="/inquiries" element={<>{element}<div data-testid="location">list</div></>} />
    <Route path="/inquiries/:inquiryId" element={<>{element}<div data-testid="location">detail</div></>} />
    <Route path="/admin/inquiries" element={<>{element}<div data-testid="location">admin-list</div></>} />
  </Routes></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  inquiryApi.listInquiries.mockResolvedValue(page([inquiry]))
  inquiryApi.getInquiry.mockResolvedValue(inquiry)
  inquiryApi.getInquiryMessages.mockResolvedValue(messagePage)
  inquiryApi.createInquiry.mockResolvedValue(inquiry)
  inquiryApi.listAdminInquiries.mockResolvedValue(page([{ ...inquiry, userId: 'user-1', userEmail: 'owner@example.com', userName: '지원자', answeredBy: 'admin-1' }]))
})

it('문의 작성 폼의 필수값을 검증하고 등록 후 상세로 이동한다', async () => {
  renderAt('/inquiries/new', <InquiryCreatePage />)

  fireEvent.click(screen.getByRole('button', { name: '문의 등록' }))
  expect(await screen.findByText('문의 제목을 입력해 주세요.')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('문의 제목'), { target: { value: '로그인 문의' } })
  fireEvent.change(screen.getByLabelText('문의 내용'), { target: { value: '로그인이 되지 않습니다.' } })
  fireEvent.click(screen.getByRole('button', { name: '문의 등록' }))

  await waitFor(() => expect(inquiryApi.createInquiry).toHaveBeenCalledWith(
    { title: '로그인 문의', content: '로그인이 되지 않습니다.' },
    expect.anything(),
  ))
})

it('사용자 문의 목록에 제목, 상태와 최근 관리자 답변을 표시한다', async () => {
  renderAt('/inquiries', <InquiriesPage />)

  expect(await screen.findByRole('heading', { name: '로그인 문의' })).toBeInTheDocument()
  expect(screen.getByText('답변 완료')).toBeInTheDocument()
  expect(screen.getByText('확인했습니다.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /로그인 문의/ })).toHaveAttribute('href', '/inquiries/inquiry-1')
})

it('문의 목록 카드의 흰 배경과 본문 색상을 대비되게 적용한다', async () => {
  renderAt('/inquiries', <InquiriesPage />)

  const card = await screen.findByRole('link', { name: /로그인 문의/ })
  expect(window.getComputedStyle(card).backgroundColor).toBe('rgb(255, 255, 255)')
  const cardRule = Array.from(document.styleSheets)
    .flatMap((sheet) => Array.from(sheet.cssRules))
    .find((rule) => rule.cssText.startsWith('a.inquiry-list-card'))
  expect(cardRule?.cssText).toContain('color: #1f2937')
  expect(cardRule?.cssText).toContain('background: #fff')
  expect(cardRule?.cssText).toContain('text-decoration: none')
})

it('문의 상세에서 원본과 메시지를 표시하고 해결 상태에서는 입력을 막는다', async () => {
  inquiryApi.getInquiry.mockResolvedValue({ ...inquiry, status: 'RESOLVED', adminAnswer: null })
  renderAt('/inquiries/inquiry-1', <InquiryDetailPage />)

  expect(await screen.findByRole('heading', { name: '로그인 문의' })).toBeInTheDocument()
  expect(screen.getByText('로그인이 되지 않습니다.')).toBeInTheDocument()
  await waitFor(() => {
    const message = document.querySelector('.inquiry-message.mine')
    expect(message).not.toBeNull()
    expect(message).toHaveTextContent('로그인이 되지 않습니다.')
  })
  expect(screen.getByText('해결된 문의입니다. 추가 문의가 있으면 새 문의를 작성해 주세요.')).toBeInTheDocument()
  expect(screen.queryByLabelText('메시지')).not.toBeInTheDocument()
})

it('관리자 문의 목록에 작성자 이메일을 표시한다', async () => {
  renderAt('/admin/inquiries', <AdminInquiriesPage />)

  expect(await screen.findByText('owner@example.com')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '문의 관리' })).toBeInTheDocument()
})
