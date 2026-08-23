import { Link, useSearchParams } from 'react-router-dom'

import { getApiError } from '../api/errors'
import { inquiryStatusLabel } from '../features/inquiries/labels'
import { useAdminInquiriesQuery } from '../features/inquiries/hooks'

function parsePage(value: string | null) {
  const page = Number(value ?? '0')
  return Number.isInteger(page) && page >= 0 ? page : 0
}

export function AdminInquiriesPage() {
  const [search, setSearch] = useSearchParams()
  const page = parsePage(search.get('page'))
  const inquiries = useAdminInquiriesQuery({ page, size: 20, sort: 'updatedAt,desc' })
  const movePage = (nextPage: number) => {
    const params = new URLSearchParams(search)
    if (nextPage === 0) params.delete('page')
    else params.set('page', String(nextPage))
    setSearch(params)
  }

  return <section className="workspace-page inquiry-page">
    <header className="page-heading"><div><h1>문의 관리</h1><p>전체 사용자의 문의를 확인하고 답변합니다.</p></div></header>
    {inquiries.isPending && <p role="status">문의 목록을 불러오는 중입니다.</p>}
    {inquiries.isError && <p role="alert">{getApiError(inquiries.error)?.message ?? '문의 목록을 불러오지 못했습니다.'}</p>}
    {inquiries.data?.content.length === 0 && <p className="empty-state">접수된 문의가 없습니다.</p>}
    <div className="inquiry-list">
      {inquiries.data?.content.map((inquiry) => <Link className="inquiry-list-card" to={`/admin/inquiries/${inquiry.id}`} key={inquiry.id}>
        <div className="inquiry-list-heading"><div><h2>{inquiry.title}</h2><p className="muted">{inquiry.userEmail || inquiry.userName}</p></div><span className="status-badge">{inquiryStatusLabel(inquiry.status)}</span></div>
        <p className="text-block inquiry-preview">{inquiry.content}</p>
        <p className="muted">작성일 {new Date(inquiry.createdAt).toLocaleString('ko-KR')}</p>
      </Link>)}
    </div>
    {inquiries.data && inquiries.data.totalPages > 1 && <div className="pagination"><button type="button" disabled={inquiries.data.first} onClick={() => movePage(page - 1)}>이전</button><span>{inquiries.data.page + 1} / {inquiries.data.totalPages}</span><button type="button" disabled={inquiries.data.last} onClick={() => movePage(page + 1)}>다음</button></div>}
  </section>
}
