import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { getApiError } from '../api/errors'
import { InquiryChat } from '../features/inquiries/components/InquiryChat'
import { inquiryStatusLabels, inquiryStatusLabel } from '../features/inquiries/labels'
import { useAdminInquiryQuery, useUpdateAdminInquiryStatusMutation } from '../features/inquiries/hooks'
import type { InquiryStatus } from '../features/inquiries/types'

const editableStatuses: InquiryStatus[] = ['RECEIVED', 'IN_PROGRESS', 'RESOLVED']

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
      await updateStatus.mutateAsync({ inquiryId: inquiry.data.id, status: nextStatus as Exclude<InquiryStatus, 'ANSWERED'> })
    } catch {
      setStatus(inquiry.data.status)
    }
  }

  return <section className="workspace-page inquiry-page">
    <div className="document-page-topbar"><Link to="/admin/inquiries">← 문의 관리</Link></div>
    <header className="page-heading"><div><h1>{inquiry.data.title}</h1><p>{inquiry.data.userEmail || inquiry.data.userName} · {new Date(inquiry.data.createdAt).toLocaleString('ko-KR')}</p></div><span className="status-badge">{inquiryStatusLabel(inquiry.data.status)}</span></header>
    <article className="panel inquiry-original"><h2>원본 문의</h2><p className="text-block">{inquiry.data.content}</p></article>
    <section className="panel inquiry-status-panel"><label>문의 상태<select value={status} disabled={updateStatus.isPending} onChange={(event) => { void changeStatus(event.target.value as InquiryStatus) }}>{status === 'ANSWERED' && <option value="ANSWERED" disabled>{inquiryStatusLabels.ANSWERED}</option>}{editableStatuses.map((value) => <option key={value} value={value}>{inquiryStatusLabels[value]}</option>)}</select></label>{updateStatus.isError && <p role="alert" className="form-error">{getApiError(updateStatus.error)?.message ?? '문의 상태를 변경하지 못했습니다.'}</p>}</section>
    <InquiryChat inquiryId={inquiry.data.id} status={status} admin />
  </section>
}
