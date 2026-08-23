import { getAdminInquiryMessages, getInquiryMessages } from './api'

const client = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('../../api/client', () => ({ apiClient: client }))

beforeEach(() => {
  vi.clearAllMocks()
  client.get.mockResolvedValue({ data: { content: [], hasPrevious: false, hasNext: false, oldestId: null, newestId: null } })
})

it('신규 사용자 메시지 polling은 afterId와 background 헤더를 함께 보낸다', async () => {
  await getInquiryMessages('inquiry-1', { afterId: 'message-1', limit: 50 }, true)

  expect(client.get).toHaveBeenCalledWith('/inquiries/inquiry-1/messages', {
    params: { afterId: 'message-1', limit: 50 },
    headers: { 'X-ApplyLog-Background': 'true' },
  })
})

it('관리자 메시지의 최초 조회는 일반 인증 요청으로 보낸다', async () => {
  await getAdminInquiryMessages('inquiry-1', { limit: 50 })

  expect(client.get).toHaveBeenCalledWith('/admin/inquiries/inquiry-1/messages', {
    params: { limit: 50 },
    headers: undefined,
  })
})
