import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { getApiError } from '../api/errors'
import { InquiryChat } from '../features/inquiries/components/InquiryChat'
import { inquiryStatusLabels } from '../features/inquiries/labels'
import { useAdminInquiryQuery, useUpdateAdminInquiryStatusMutation } from '../features/inquiries/hooks'
import type { InquiryStatus } from '../features/inquiries/types'

const editableStatuses: InquiryStatus[] = ['RECEIVED', 'IN_PROGRESS', 'ANSWERED', 'RESOLVED']

export function AdminInquiryDetailPage() {
  const { inquiryId = '' } = useParams()
  const inquiry = useAdminInquiryQuery(inquiryId)
  const updateStatus = useUpdateAdminInquiryStatusMutation()
  const [status, setStatus] = useState<InquiryStatus>('RECEIVED')

  useEffect(() => {
    if (inquiry.data) setStatus(inquiry.data.status)
  }, [inquiry.data])

  if (inquiry.isPending) return <section className="workspace-page inquiry-page"><p role="status">문의를 불러오는 중입니다.</p></section>
  if (inquiry.isError || !inquiry.data) return <section className="workspace-page inquiry-page"><p role="alert">{getApiError(inquiry.error)?.message ?? '문의를 찾을 수 없습니다.'}</p><Link to="/admin/inquiries">문의 관리로</Link></section>

  const changeStatus = async (nextStatus: InquiryStatus) => {
    setStatus(nextStatus)
    try {
      await updateStatus.mutateAsync({ inquiryId: inquiry.data.id, status: nextStatus })
    } catch {
      setStatus(inquiry.data.status)
    }
  }

  return <section className="workspace-page inquiry-page">
    <div className="document-page-topbar"><Link to="/admin/inquiries">← 문의 관리</Link></div>
    <header className="page-heading"><div><h1>{inquiry.data.title}</h1><p>{inquiry.data.userEmail || inquiry.data.userName} · {new Date(inquiry.data.createdAt).toLocaleString('ko-KR')}</p></div><div className="inquiry-header-status"><label htmlFor="admin-inquiry-status">문의 상태</label><select id="admin-inquiry-status" value={status} disabled={updateStatus.isPending} onChange={(event) => { void changeStatus(event.target.value as InquiryStatus) }}>{editableStatuses.map((value) => <option key={value} value={value}>{inquiryStatusLabels[value]}</option>)}</select>{updateStatus.isError && <p role="alert" className="form-error">{getApiError(updateStatus.error)?.message ?? '문의 상태를 변경하지 못했습니다.'}</p>}</div></header>
    <article className="panel inquiry-original"><h2>원본 문의</h2><p className="text-block">{inquiry.data.content}</p></article>
    <InquiryChat inquiryId={inquiry.data.id} admin />
  </section>
}
