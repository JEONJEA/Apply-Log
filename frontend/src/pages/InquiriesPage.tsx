import { Link, useSearchParams } from 'react-router-dom'

import { getApiError } from '../api/errors'
import { inquiryStatusLabel } from '../features/inquiries/labels'
import { useInquiriesQuery } from '../features/inquiries/hooks'

function parsePage(value: string | null) {
  const page = Number(value ?? '0')
  return Number.isInteger(page) && page >= 0 ? page : 0
}

export function InquiriesPage() {
  const [search, setSearch] = useSearchParams()
  const page = parsePage(search.get('page'))
  const inquiries = useInquiriesQuery({ page, size: 20, sort: 'updatedAt,desc' })
  const movePage = (nextPage: number) => {
    const params = new URLSearchParams(search)
    if (nextPage === 0) params.delete('page')
    else params.set('page', String(nextPage))
    setSearch(params)
  }

  return <section className="workspace-page inquiry-page">
    <header className="page-heading"><div><h1>문의 내역</h1><p>작성한 문의와 관리자 답변을 확인합니다.</p></div><Link className="link-button" to="/inquiries/new">문의하기</Link></header>
    {inquiries.isPending && <p role="status">문의 내역을 불러오는 중입니다.</p>}
    {inquiries.isError && <p role="alert">{getApiError(inquiries.error)?.message ?? '문의 내역을 불러오지 못했습니다.'}</p>}
    {inquiries.data?.content.length === 0 && <p className="empty-state">작성한 문의가 없습니다. 문의하기를 통해 새 문의를 작성해 주세요.</p>}
    <div className="inquiry-list">
      {inquiries.data?.content.map((inquiry) => <Link className="inquiry-list-card" to={`/inquiries/${inquiry.id}`} key={inquiry.id}>
        <div className="inquiry-list-heading"><h2>{inquiry.title}</h2><span className="status-badge">{inquiryStatusLabel(inquiry.status)}</span></div>
        <p className="text-block inquiry-preview">{inquiry.content}</p>
        <dl><div><dt>작성일</dt><dd>{new Date(inquiry.createdAt).toLocaleString('ko-KR')}</dd></div><div><dt>최근 관리자 답변</dt><dd>{inquiry.adminAnswer || '아직 답변이 없습니다.'}</dd></div></dl>
      </Link>)}
    </div>
    {inquiries.data && inquiries.data.totalPages > 1 && <div className="pagination"><button type="button" disabled={inquiries.data.first} onClick={() => movePage(page - 1)}>이전</button><span>{inquiries.data.page + 1} / {inquiries.data.totalPages}</span><button type="button" disabled={inquiries.data.last} onClick={() => movePage(page + 1)}>다음</button></div>}
  </section>
}
