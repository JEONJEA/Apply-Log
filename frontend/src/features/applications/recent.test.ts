import { getRecentApplicationVisits, rememberApplicationVisit } from './recent'

const api = vi.hoisted(() => ({ getApplication: vi.fn() }))
vi.mock('./api', () => api)

const detail = (id: string, companyName: string) => ({
  id,
  jobPosting: { id: `posting-${id}`, companyId: `company-${id}`, companyName, title: `${companyName} 공고`, position: 'Backend' },
  temporaryTitle: null,
  applicationYear: 2026,
  half: 'FIRST_HALF' as const,
  employmentType: 'FULL_TIME' as const,
  appliedAt: null,
  status: 'APPLIED' as const,
  memo: null,
  createdAt: '2026-07-23T00:00:00Z',
  updatedAt: '2026-07-23T00:00:00Z',
})

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
})

it('최근 본 기록을 사용자별 키에 최소 정보로 분리한다', async () => {
  const userA = 'user-a'
  const userB = 'user-b'
  const applicationA = detail('application-a', 'A 기업')
  const applicationB = detail('application-b', 'B 기업')
  rememberApplicationVisit(userA, applicationA)
  rememberApplicationVisit(userB, applicationB)

  const storedA = localStorage.getItem(`applylog:recent-applications:${userA}`) ?? ''
  expect(storedA).toContain(applicationA.id)
  expect(storedA).not.toContain('A 기업')
  expect(localStorage.getItem(`applylog:recent-applications:${userB}`)).toContain(applicationB.id)

  api.getApplication.mockImplementation((id: string) => Promise.resolve(id === applicationA.id ? applicationA : applicationB))
  expect((await getRecentApplicationVisits(userA)).map((item) => item.id)).toEqual([applicationA.id])
  expect((await getRecentApplicationVisits(userB)).map((item) => item.id)).toEqual([applicationB.id])
})

it('접근 불가능한 기록을 제거하고 이전 공용 키의 메타데이터를 무시한다', async () => {
  localStorage.setItem('applylog.recent-applications', JSON.stringify([
    { id: 'other-user', title: '다른 계정 기업', subtitle: '비밀 공고', viewedAt: '2026-07-23T00:00:00Z' },
  ]))
  localStorage.setItem('applylog:recent-applications:user-b', JSON.stringify([
    { id: 'owned', viewedAt: '2026-07-23T01:00:00Z' },
    { id: 'forbidden', viewedAt: '2026-07-23T00:00:00Z' },
  ]))
  api.getApplication.mockImplementation((id: string) => id === 'owned'
    ? Promise.resolve(detail('owned', '내 기업'))
    : Promise.reject({ apiError: { status: 404 } }))

  const visits = await getRecentApplicationVisits('user-b')
  expect(visits.map((item) => item.id)).toEqual(['owned'])
  expect(localStorage.getItem('applylog.recent-applications')).toBeNull()
  expect(localStorage.getItem('applylog:recent-applications:user-b')).not.toContain('forbidden')
  expect(JSON.stringify(visits)).not.toContain('다른 계정 기업')
})

it('문서형 지원 기록은 페이지 제목과 직무 스냅샷으로 최근 본 목록을 구성한다', async () => {
  const documentApplication = {
    ...detail('document-application', '사용하지 않는 기업'),
    jobPosting: null,
    pageTitle: '문서형 지원 기록',
    companyNameSnapshot: 'ApplyLog',
    positionSnapshot: 'Frontend Engineer',
  }
  rememberApplicationVisit('user-a', documentApplication)
  api.getApplication.mockResolvedValue(documentApplication)

  await expect(getRecentApplicationVisits('user-a')).resolves.toEqual([
    expect.objectContaining({ companyName: 'ApplyLog', title: '문서형 지원 기록', subtitle: 'Frontend Engineer' }),
  ])
})
