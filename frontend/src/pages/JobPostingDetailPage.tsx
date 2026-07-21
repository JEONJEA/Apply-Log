import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { useCompaniesQuery } from '../features/companies/hooks'
import { JobPostingForm, toFormDate } from '../features/job-postings/components/JobPostingForm'
import { useDeleteJobPostingMutation, useJobPostingQuery, useUpdateJobPostingMutation } from '../features/job-postings/hooks'
import { JobPostingAttachmentsSection } from '../features/job-posting-attachments/components/JobPostingAttachmentsSection'

export function JobPostingDetailPage() {
  const { jobPostingId = '' } = useParams()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const posting = useJobPostingQuery(jobPostingId)
  const companies = useCompaniesQuery({ page: 0, size: 100, sort: 'name,asc' })
  const update = useUpdateJobPostingMutation()
  const remove = useDeleteJobPostingMutation()

  if (posting.isPending) return <p role="status">채용공고를 불러오는 중입니다.</p>
  if (posting.isError || !posting.data) return <p role="alert">{getApiError(posting.error)?.message ?? '채용공고를 불러오지 못했습니다.'}</p>
  const value = posting.data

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
    <div className="panel">
      {editing ? <JobPostingForm companies={companies.data?.content ?? []} submitLabel="수정 저장" pending={update.isPending} error={update.error}
        initialValues={{ companyId: value.companyId, title: value.title ?? '', position: value.position ?? '',
          recruitmentStartAt: toFormDate(value.recruitmentStartAt), recruitmentDeadlineAt: toFormDate(value.recruitmentDeadlineAt),
          sourceUrl: value.sourceUrl ?? '', originalContent: value.originalContent ?? '' }} onCancel={() => setEditing(false)} onSubmit={async (input) => {
          await update.mutateAsync({ id: value.id, input }); setEditing(false)
        }} /> : <>
        <h1>{value.title || '등록된 채용공고 정보가 없습니다.'}</h1><p><strong>기업</strong> {value.companyName}</p><p><strong>지원 직무</strong> {value.position || '미입력'}</p>
        <p><strong>모집 시작</strong> {value.recruitmentStartAt ? new Date(value.recruitmentStartAt).toLocaleString('ko-KR') : '미입력'}</p>
        <p><strong>모집 마감</strong> {value.recruitmentDeadlineAt ? new Date(value.recruitmentDeadlineAt).toLocaleString('ko-KR') : '미입력'}</p>
        <p><strong>공고 URL</strong> {value.sourceUrl ? <a href={value.sourceUrl} target="_blank" rel="noreferrer">원문 열기</a> : '미입력'}</p>
        <h2>저장한 채용공고 원문</h2><pre className="original-content">{value.originalContent || '저장된 원문이 없습니다.'}</pre>
        <div className="button-row"><button onClick={() => setEditing(true)}>수정</button><button className="danger" onClick={handleDelete}>삭제</button></div>
        {deleteError && <p role="alert" className="form-error">{deleteError}</p>}
      </>}
    </div>
    <JobPostingAttachmentsSection jobPostingId={value.id} />
  </section>
}
