import { Link, useParams } from 'react-router-dom'

import { getApiError } from '../api/errors'
import { InquiryChat } from '../features/inquiries/components/InquiryChat'
import { inquiryStatusLabel } from '../features/inquiries/labels'
import { useInquiryQuery } from '../features/inquiries/hooks'

export function InquiryDetailPage() {
  const { inquiryId = '' } = useParams()
  const inquiry = useInquiryQuery(inquiryId)

  if (inquiry.isPending) return <section className="workspace-page inquiry-page"><p role="status">문의를 불러오는 중입니다.</p></section>
  if (inquiry.isError || !inquiry.data) return <section className="workspace-page inquiry-page"><p role="alert">{getApiError(inquiry.error)?.message ?? '문의를 찾을 수 없습니다.'}</p><Link to="/inquiries">문의 내역으로</Link></section>

  return <section className="workspace-page inquiry-page">
    <div className="document-page-topbar"><Link to="/inquiries">← 문의 내역</Link><Link className="secondary button-like" to="/inquiries/new">새 문의</Link></div>
    <header className="page-heading"><div><h1>{inquiry.data.title}</h1><p>작성일 {new Date(inquiry.data.createdAt).toLocaleString('ko-KR')}</p></div><span className="status-badge">{inquiryStatusLabel(inquiry.data.status)}</span></header>
    <article className="panel inquiry-original"><h2>원본 문의</h2><p className="text-block">{inquiry.data.content}</p></article>
    <InquiryChat inquiryId={inquiry.data.id} status={inquiry.data.status} />
  </section>
}
