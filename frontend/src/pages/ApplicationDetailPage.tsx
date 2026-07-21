import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { ApplicationForm, toApplicationFormDate } from '../features/applications/components/ApplicationForm'
import { useApplicationQuery, useDeleteApplicationMutation, useUpdateApplicationMutation } from '../features/applications/hooks'
import { applicationHalfLabel, applicationStatusLabel, employmentTypeLabel } from '../features/applications/labels'
import type { ApplicationFormValues } from '../features/applications/schemas'
import { CoverLettersSection } from '../features/cover-letters/components/CoverLettersSection'
import { RecruitmentStagesSection } from '../features/recruitment-stages/components/RecruitmentStagesSection'
import { SubmissionFilesSection } from '../features/submission-files/components/SubmissionFilesSection'
import { JobPostingAttachmentsSection } from '../features/job-posting-attachments/components/JobPostingAttachmentsSection'
import { JobPostingForm, toFormDate } from '../features/job-postings/components/JobPostingForm'
import { useJobPostingQuery, useUpdateJobPostingMutation } from '../features/job-postings/hooks'
import { useCompaniesQuery } from '../features/companies/hooks'

export function ApplicationDetailPage() {
  const { applicationId = '' } = useParams()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [editingPosting, setEditingPosting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const application = useApplicationQuery(applicationId)
  const update = useUpdateApplicationMutation()
  const remove = useDeleteApplicationMutation()
  const value = application.data
  const posting = useJobPostingQuery(value?.jobPosting?.id ?? '')
  const companies = useCompaniesQuery({ page: 0, size: 100, sort: 'name,asc' })
  const updatePosting = useUpdateJobPostingMutation()
  const initialValues = useMemo<ApplicationFormValues | undefined>(() => value ? ({
    jobPostingId: '', applicationYear: value.applicationYear ? String(value.applicationYear) : '', half: value.half ?? '',
    employmentType: value.employmentType ?? '', appliedAt: toApplicationFormDate(value.appliedAt),
    status: value.status ?? '', memo: value.memo ?? '',
  }) : undefined, [value])

  if (application.isPending) return <p role="status">지원 기록을 불러오는 중입니다.</p>
  if (application.isError || !value || !initialValues) return <p role="alert">{getApiError(application.error)?.message ?? '지원 기록을 불러오지 못했습니다.'}</p>

  const handleDelete = async () => {
    if (!window.confirm(`'${value.jobPosting?.companyName ?? value.temporaryTitle ?? '임시 기록'}' 지원 기록과 연결된 전형, 자기소개서, 제출 파일을 모두 삭제할까요?`)) return
    setDeleteError(null)
    try { await remove.mutateAsync(value.id); navigate('/applications') }
    catch (error) { setDeleteError(getApiError(error)?.message ?? '지원 기록 삭제에 실패했습니다.') }
  }

  return <section className="workspace-page application-workspace">
    <Link to="/applications">← 지원 현황</Link>
    <header className="application-detail-header panel">
      <div><h1>{value.jobPosting?.companyName ?? value.temporaryTitle ?? '임시 지원 기록'}</h1><p>{value.jobPosting ? `${value.jobPosting.title || '공고명 미입력'} · ${value.jobPosting.position || '직무 미입력'}` : '등록된 채용공고 정보가 없습니다.'}</p></div>
      <span className="status-badge">{value.status ? applicationStatusLabel[value.status] : '결과 미입력'}</span>
    </header>
    <div className="panel">
      {editing ? <>
        <p className="field-help">연결된 채용공고는 수정할 수 없습니다. 다른 공고에 지원한 기록은 새로 등록해 주세요.</p>
        <ApplicationForm initialValues={initialValues} jobPostingName={value.jobPosting ? `${value.jobPosting.companyName} · ${value.jobPosting.title || '공고명 미입력'}` : undefined}
          submitLabel="수정 저장" pending={update.isPending} error={update.error} onCancel={() => setEditing(false)} onSubmit={async (input) => {
            if (input.status !== value.status && input.status && !window.confirm(`지원 상태를 '${applicationStatusLabel[input.status]}'(으)로 변경할까요?`)) return
            await update.mutateAsync({ id: value.id, input }); setEditing(false)
          }} />
      </> : <>
        <h2>지원 정보와 결과</h2>
        <p><strong>채용공고</strong> {value.jobPosting ? <Link to={`/job-postings/${value.jobPosting.id}`}>{value.jobPosting.title || '공고명 미입력'}</Link> : '등록된 채용공고 정보가 없습니다.'}</p>
        <p><strong>기업</strong> {value.jobPosting ? <Link to={`/companies/${value.jobPosting.companyId}`}>{value.jobPosting.companyName}</Link> : '미입력'}</p>
        <p><strong>지원 직무</strong> {value.jobPosting?.position || '미입력'}</p>
        <p><strong>채용 시즌</strong> {value.applicationYear ? `${value.applicationYear}년` : '미입력'} {value.half ? applicationHalfLabel[value.half] : ''}</p>
        <p><strong>고용 형태</strong> {value.employmentType ? employmentTypeLabel[value.employmentType] : '미입력'}</p>
        <p><strong>지원 상태</strong> <span className="status-badge">{value.status ? applicationStatusLabel[value.status] : '미입력'}</span></p>
        <p><strong>실제 지원 일시</strong> {value.appliedAt ? new Date(value.appliedAt).toLocaleString('ko-KR') : '미입력'}</p>
        <p className="muted">생성 {new Date(value.createdAt).toLocaleString('ko-KR')} · 수정 {new Date(value.updatedAt).toLocaleString('ko-KR')}</p>
        <h2>메모</h2><p className="text-block">{value.memo || '메모가 없습니다.'}</p>
        <div className="button-row"><button type="button" onClick={() => setEditing(true)}>지원 기록 수정</button><button type="button" className="danger" onClick={handleDelete}>지원 기록 삭제</button></div>
        {deleteError && <p role="alert" className="form-error">{deleteError}</p>}
      </>}
    </div>
    <section className="panel" aria-labelledby="application-posting-title">
      <div className="section-heading-row"><h2 id="application-posting-title">채용공고 정보</h2>
        {!editingPosting && <button type="button" className="secondary" onClick={() => setEditingPosting(true)}>채용공고 정보 수정</button>}</div>
      {!value.jobPosting && <p className="empty-state">등록된 채용공고 정보가 없습니다.</p>}
      {value.jobPosting && posting.isPending && <p role="status">채용공고 정보를 불러오는 중입니다.</p>}
      {posting.isError && <p role="alert" className="form-error">{getApiError(posting.error)?.message ?? '채용공고 정보를 불러오지 못했습니다.'}</p>}
      {posting.data && (editingPosting ? <JobPostingForm companies={companies.data?.content ?? []} submitLabel="채용공고 수정 저장"
        pending={updatePosting.isPending} error={updatePosting.error} onCancel={() => setEditingPosting(false)}
        initialValues={{ companyId: posting.data.companyId, title: posting.data.title ?? '', position: posting.data.position ?? '',
          recruitmentStartAt: toFormDate(posting.data.recruitmentStartAt), recruitmentDeadlineAt: toFormDate(posting.data.recruitmentDeadlineAt),
          sourceUrl: posting.data.sourceUrl ?? '', originalContent: posting.data.originalContent ?? '' }} onSubmit={async (input) => {
          await updatePosting.mutateAsync({ id: posting.data.id, input }); setEditingPosting(false)
        }} /> : <>
        {!posting.data.title && !posting.data.position && !posting.data.recruitmentDeadlineAt && <p className="empty-state">등록된 채용공고 정보가 없습니다.</p>}
        <p><strong>모집 기간</strong> {posting.data.recruitmentStartAt ? new Date(posting.data.recruitmentStartAt).toLocaleString('ko-KR') : '미입력'} ~ {posting.data.recruitmentDeadlineAt ? new Date(posting.data.recruitmentDeadlineAt).toLocaleString('ko-KR') : '미입력'}</p>
        <p><strong>공고 URL</strong> {posting.data.sourceUrl ? <a href={posting.data.sourceUrl} target="_blank" rel="noreferrer">원문 열기</a> : '미입력'}</p>
        <pre className="original-content">{posting.data.originalContent || '저장된 채용공고 원문이 없습니다.'}</pre>
        <Link to={`/job-postings/${posting.data.id}`}>채용공고 관리 화면 보기</Link>
      </>)}
    </section>
    <RecruitmentStagesSection applicationId={value.id} />
    <CoverLettersSection applicationId={value.id} />
    <SubmissionFilesSection applicationId={value.id} />
    {value.jobPosting ? <JobPostingAttachmentsSection jobPostingId={value.jobPosting.id} />
      : <section className="panel"><h2>채용공고 자료</h2><p className="empty-state">등록된 채용공고 자료가 없습니다.</p></section>}
  </section>
}
