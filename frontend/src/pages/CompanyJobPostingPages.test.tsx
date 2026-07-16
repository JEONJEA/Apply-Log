import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { JobPostingForm } from '../features/job-postings/components/JobPostingForm'
import { CompaniesPage } from './CompaniesPage'
import { CompanyDetailPage } from './CompanyDetailPage'
import { JobPostingDetailPage } from './JobPostingDetailPage'

const companyApi = vi.hoisted(() => ({ listCompanies: vi.fn(), getCompany: vi.fn(), createCompany: vi.fn(), updateCompany: vi.fn(), deleteCompany: vi.fn() }))
const postingApi = vi.hoisted(() => ({ listJobPostings: vi.fn(), getJobPosting: vi.fn(), createJobPosting: vi.fn(), updateJobPosting: vi.fn(), deleteJobPosting: vi.fn() }))
vi.mock('../features/companies/api', () => companyApi)
vi.mock('../features/job-postings/api', () => postingApi)
vi.mock('../api/errors', () => ({ getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null }))

const company = { id: 'company-1', name: 'Apply Corp', memo: '지원 예정', createdAt: '2026-07-01T00:00:00Z', updatedAt: '2026-07-16T00:00:00Z' }
const posting = { id: 'posting-1', companyId: company.id, companyName: company.name, title: '백엔드 채용', position: 'Backend',
  recruitmentStartAt: '2026-07-01T00:00:00Z', recruitmentDeadlineAt: '2026-07-31T09:00:00Z', sourceUrl: 'https://example.com/job',
  originalContent: '저장한 공고 원문', createdAt: '2026-07-01T00:00:00Z', updatedAt: '2026-07-16T00:00:00Z' }
const page = <T,>(content: T[]) => ({ content, page: 0, size: 20, totalElements: content.length, totalPages: content.length ? 1 : 0, first: true, last: true })

function renderAt(path: string, element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/companies" element={element} /><Route path="/companies/:companyId" element={element} />
    <Route path="/job-postings/:jobPostingId" element={element} />
  </Routes></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  companyApi.listCompanies.mockResolvedValue(page([company]))
  companyApi.getCompany.mockResolvedValue(company)
  postingApi.listJobPostings.mockResolvedValue(page([posting]))
  postingApi.getJobPosting.mockResolvedValue(posting)
  vi.stubGlobal('confirm', vi.fn(() => true))
})

it('기업 목록의 로딩과 빈 상태를 표시한다', async () => {
  let resolve!: (value: ReturnType<typeof page>) => void
  companyApi.listCompanies.mockReturnValue(new Promise((done) => { resolve = done }))
  renderAt('/companies', <CompaniesPage />)
  expect(screen.getByRole('status')).toHaveTextContent('기업 목록을 불러오는 중')
  resolve(page([]))
  expect(await screen.findByText('등록된 기업이 없습니다.')).toBeInTheDocument()
})

it('기업명을 검색한다', async () => {
  renderAt('/companies', <CompaniesPage />)
  await screen.findByText('Apply Corp')
  fireEvent.change(screen.getByLabelText('기업명 검색'), { target: { value: 'Apply' } })
  fireEvent.click(screen.getByRole('button', { name: '검색' }))
  await waitFor(() => expect(companyApi.listCompanies).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Apply', page: 0 })))
})

it('기업 등록 폼을 검증하고 성공 후 목록을 갱신한다', async () => {
  companyApi.createCompany.mockResolvedValue(company)
  renderAt('/companies', <CompaniesPage />)
  await screen.findByText('Apply Corp')
  fireEvent.click(screen.getByRole('button', { name: '기업 등록' }))
  expect(await screen.findByText('기업명을 입력해 주세요.')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('기업명'), { target: { value: 'New Corp' } })
  fireEvent.click(screen.getByRole('button', { name: '기업 등록' }))
  await waitFor(() => expect(companyApi.createCompany.mock.calls[0][0]).toEqual({ name: 'New Corp', memo: null }))
  await waitFor(() => expect(companyApi.listCompanies.mock.calls.length).toBeGreaterThan(1))
})

it('기업을 수정하고 삭제 전에 확인한다', async () => {
  companyApi.updateCompany.mockResolvedValue({ ...company, name: 'Changed' })
  companyApi.deleteCompany.mockResolvedValue(undefined)
  renderAt('/companies', <CompaniesPage />)
  await screen.findByText('Apply Corp')
  fireEvent.click(screen.getByRole('button', { name: '수정' }))
  fireEvent.change(screen.getAllByLabelText('기업명')[1], { target: { value: 'Changed' } })
  fireEvent.click(screen.getByRole('button', { name: '수정 저장' }))
  await waitFor(() => expect(companyApi.updateCompany.mock.calls[0][0]).toEqual(expect.objectContaining({ companyId: company.id })))
  fireEvent.click(screen.getByRole('button', { name: '삭제' }))
  expect(window.confirm).toHaveBeenCalled()
  await waitFor(() => expect(companyApi.deleteCompany.mock.calls[0][0]).toBe(company.id))
})

it('연결된 공고 때문에 기업을 삭제하지 못하면 409 메시지를 표시한다', async () => {
  companyApi.deleteCompany.mockRejectedValue({ apiError: { code: 'RESOURCE_CONFLICT', message: '연결된 채용공고가 있습니다.', fieldErrors: [] } })
  renderAt('/companies', <CompaniesPage />)
  await screen.findByText('Apply Corp')
  fireEvent.click(screen.getByRole('button', { name: '삭제' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('연결된 채용공고가 있습니다.')
})

it('기업 상세와 해당 기업의 채용공고 목록을 표시한다', async () => {
  renderAt(`/companies/${company.id}`, <CompanyDetailPage />)
  expect(await screen.findByRole('heading', { name: company.name })).toBeInTheDocument()
  expect(screen.getByText(posting.title)).toBeInTheDocument()
  expect(screen.getByText(company.memo)).toBeInTheDocument()
})

it('채용공고 폼의 필수값과 잘못된 모집 기간을 검증한다', async () => {
  const submit = vi.fn()
  render(<JobPostingForm companies={[company]} submitLabel="저장" onSubmit={submit} />)
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  expect(await screen.findByText('기업을 선택해 주세요.')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('기업'), { target: { value: company.id } })
  fireEvent.change(screen.getByLabelText('공고명'), { target: { value: 'Title' } })
  fireEvent.change(screen.getByLabelText('지원 직무'), { target: { value: 'Role' } })
  fireEvent.change(screen.getByLabelText('모집 시작 일시'), { target: { value: '2026-08-01T10:00' } })
  fireEvent.change(screen.getByLabelText('모집 마감 일시'), { target: { value: '2026-07-31T10:00' } })
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  expect(await screen.findByText('모집 시작 일시는 마감 일시보다 빨라야 합니다.')).toBeInTheDocument()
  expect(submit).not.toHaveBeenCalled()
})

it('기업 상세에서 채용공고를 등록한다', async () => {
  postingApi.createJobPosting.mockResolvedValue(posting)
  renderAt(`/companies/${company.id}`, <CompanyDetailPage />)
  fireEvent.click(await screen.findByRole('button', { name: '새 채용공고' }))
  fireEvent.change(screen.getByLabelText('공고명'), { target: { value: 'New posting' } })
  fireEvent.change(screen.getByLabelText('지원 직무'), { target: { value: 'Backend' } })
  fireEvent.change(screen.getByLabelText('모집 마감 일시'), { target: { value: '2026-07-31T18:00' } })
  fireEvent.click(screen.getByRole('button', { name: '채용공고 등록' }))
  await waitFor(() => expect(postingApi.createJobPosting.mock.calls[0][0]).toEqual(expect.objectContaining({ companyId: company.id, title: 'New posting' })))
})

it('채용공고 상세에서 원문을 일반 텍스트로 표시한다', async () => {
  renderAt(`/job-postings/${posting.id}`, <JobPostingDetailPage />)
  expect(await screen.findByText(posting.originalContent)).toBeInTheDocument()
  expect(document.querySelector('[dangerouslySetInnerHTML]')).not.toBeInTheDocument()
})

it('채용공고를 수정하고 삭제한다', async () => {
  postingApi.updateJobPosting.mockResolvedValue({ ...posting, title: 'Changed' })
  postingApi.deleteJobPosting.mockResolvedValue(undefined)
  renderAt(`/job-postings/${posting.id}`, <JobPostingDetailPage />)
  fireEvent.click(await screen.findByRole('button', { name: '수정' }))
  fireEvent.change(screen.getByLabelText('공고명'), { target: { value: 'Changed' } })
  fireEvent.click(screen.getByRole('button', { name: '수정 저장' }))
  await waitFor(() => expect(postingApi.updateJobPosting).toHaveBeenCalled())
  fireEvent.click(await screen.findByRole('button', { name: '삭제' }))
  expect(window.confirm).toHaveBeenCalled()
  await waitFor(() => expect(postingApi.deleteJobPosting.mock.calls[0][0]).toBe(posting.id))
})

it('기업 목록 API 오류를 표시한다', async () => {
  companyApi.listCompanies.mockRejectedValue({ apiError: { message: '목록 오류', fieldErrors: [] } })
  renderAt('/companies', <CompaniesPage />)
  expect(await screen.findByRole('alert')).toHaveTextContent('목록 오류')
})
