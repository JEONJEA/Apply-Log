import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { useCompaniesQuery } from '../features/companies/hooks'
import { useJobPostingAttachmentsQuery } from '../features/job-posting-attachments/hooks'
import { useJobPostingAttachmentDraft } from '../features/job-posting-attachments/useJobPostingAttachmentDraft'
import { JobPostingForm, toFormDate } from '../features/job-postings/components/JobPostingForm'
import { useDeleteJobPostingMutation, useJobPostingQuery, useUpdateJobPostingMutation } from '../features/job-postings/hooks'
import { JobPostingSourceSection } from '../features/job-posting-attachments/components/JobPostingSourceSection'

export function JobPostingDetailPage() {
  const { jobPostingId = '' } = useParams()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [saveMessages, setSaveMessages] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const posting = useJobPostingQuery(jobPostingId)
  const attachments = useJobPostingAttachmentsQuery(jobPostingId)
  const sourceDraft = useJobPostingAttachmentDraft()
  const companies = useCompaniesQuery({ page: 0, size: 100, sort: 'name,asc' })
  const update = useUpdateJobPostingMutation()
  const remove = useDeleteJobPostingMutation()

  if (posting.isPending) return <p role="status">채용공고를 불러오는 중입니다.</p>
  if (posting.isError || !posting.data) return <p role="alert">{getApiError(posting.error)?.message ?? '채용공고를 불러오지 못했습니다.'}</p>
  const value = posting.data

  const beginEdit = () => {
    if (attachments.isError) {
      setSaveMessages([getApiError(attachments.error)?.message ?? '채용공고 원본 파일을 불러오지 못했습니다.'])
      return
    }
    sourceDraft.reset(attachments.data ?? [])
    setSaveMessages([])
    setEditing(true)
  }

  const handleDelete = async () => {
    if (!window.confirm(`'${value.title}' 채용공고와 연결된 첨부파일을 모두 삭제할까요?`)) return
    setDeleteError(null)
    try {
      await remove.mutateAsync(value.id)
      navigate(`/companies/${value.companyId}`)
    } catch (error) {
      setDeleteError(getApiError(error)?.message ?? '채용공고 삭제에 실패했습니다.')
    }
  }

  return <section className="workspace-page">
    <Link to={`/companies/${value.companyId}`}>← {value.companyName}</Link>
    {saveMessages.length > 0 && <div className="panel" role={saveMessages.some((message) => message.includes('실패') || message.includes('못했습니다')) ? 'alert' : 'status'}>{saveMessages.map((message) => <p key={message}>{message}</p>)}</div>}
    <div className="panel">
      {editing ? <JobPostingForm companies={companies.data?.content ?? []} submitLabel="수정 저장" pending={saving} error={update.error}
        jobPostingId={value.id} sourceDraft={sourceDraft}
        initialValues={{ companyId: value.companyId, title: value.title ?? '', position: value.position ?? '',
          recruitmentStartAt: toFormDate(value.recruitmentStartAt), recruitmentDeadlineAt: toFormDate(value.recruitmentDeadlineAt),
          sourceUrl: value.sourceUrl ?? '', originalContent: value.originalContent ?? '' }} onCancel={() => { sourceDraft.clear(); setSaveMessages([]); setEditing(false) }} onSubmit={async (input) => {
          setSaving(true)
          setSaveMessages([])
          try {
            await update.mutateAsync({ id: value.id, input })
            const attachmentResult = await sourceDraft.save(value.id)
            if (attachmentResult.failures.length) {
              setSaveMessages(['성공한 변경사항은 저장되었습니다. 실패한 원본 파일만 다시 저장해 주세요.', ...attachmentResult.failures])
              return
            }
            await Promise.all([posting.refetch(), attachments.refetch()])
            setSaveMessages(['채용공고가 저장되었습니다.'])
            setEditing(false)
          } finally {
            setSaving(false)
          }
        }} /> : <>
        <h1>{value.title || '등록된 채용공고 정보가 없습니다.'}</h1><p><strong>기업</strong> {value.companyName}</p><p><strong>지원 직무</strong> {value.position || '미입력'}</p>
        <p><strong>모집 시작</strong> {value.recruitmentStartAt ? new Date(value.recruitmentStartAt).toLocaleString('ko-KR') : '미입력'}</p>
        <p><strong>모집 마감</strong> {value.recruitmentDeadlineAt ? new Date(value.recruitmentDeadlineAt).toLocaleString('ko-KR') : '미입력'}</p>
        <p><strong>공고 URL</strong> {value.sourceUrl ? <a href={value.sourceUrl} target="_blank" rel="noreferrer">원문 열기</a> : '미입력'}</p>
        <div className="button-row"><button disabled={attachments.isPending} onClick={beginEdit}>{attachments.isPending ? '원본 파일 확인 중…' : '수정'}</button><button className="danger" onClick={handleDelete}>삭제</button></div>
        {deleteError && <p role="alert" className="form-error">{deleteError}</p>}
      </>}
    </div>
    {!editing && <JobPostingSourceSection jobPostingId={value.id} originalContent={value.originalContent} />}
  </section>
}
