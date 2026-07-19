import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { ApplicationForm, toApplicationFormDate } from '../features/applications/components/ApplicationForm'
import { useApplicationQuery, useDeleteApplicationMutation, useUpdateApplicationMutation } from '../features/applications/hooks'
import { applicationHalfLabel, applicationStatusLabel, employmentTypeLabel } from '../features/applications/labels'
import { CoverLettersSection } from '../features/cover-letters/components/CoverLettersSection'
import { RecruitmentStagesSection } from '../features/recruitment-stages/components/RecruitmentStagesSection'
import { SubmissionFilesSection } from '../features/submission-files/components/SubmissionFilesSection'

export function ApplicationDetailPage() {
  const { applicationId = '' } = useParams()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const application = useApplicationQuery(applicationId)
  const update = useUpdateApplicationMutation()
  const remove = useDeleteApplicationMutation()
  const value = application.data
  const initialValues = useMemo(() => value ? ({
    jobPostingId: '', applicationYear: String(value.applicationYear), half: value.half,
    employmentType: value.employmentType, appliedAt: toApplicationFormDate(value.appliedAt),
    status: value.status, memo: value.memo ?? '',
  }) : undefined, [value])

  if (application.isPending) return <p role="status">지원 기록을 불러오는 중입니다.</p>
  if (application.isError || !value || !initialValues) return <p role="alert">{getApiError(application.error)?.message ?? '지원 기록을 불러오지 못했습니다.'}</p>

  const handleDelete = async () => {
    if (!window.confirm(`'${value.jobPosting.companyName}' 지원 기록과 연결된 전형, 자기소개서, 제출 파일을 모두 삭제할까요?`)) return
    setDeleteError(null)
    try { await remove.mutateAsync(value.id); navigate('/applications') }
    catch (error) { setDeleteError(getApiError(error)?.message ?? '지원 기록 삭제에 실패했습니다.') }
  }

  return <section className="workspace-page narrow-workspace">
    <Link to="/applications">← 지원 현황</Link>
    <div className="panel">
      {editing ? <>
        <p className="field-help">연결된 채용공고는 수정할 수 없습니다. 다른 공고에 지원한 기록은 새로 등록해 주세요.</p>
        <ApplicationForm initialValues={initialValues} jobPostingName={`${value.jobPosting.companyName} · ${value.jobPosting.title}`}
          submitLabel="수정 저장" pending={update.isPending} error={update.error} onCancel={() => setEditing(false)} onSubmit={async (input) => {
            if (input.status !== value.status && !window.confirm(`지원 상태를 '${applicationStatusLabel[input.status]}'(으)로 변경할까요?`)) return
            await update.mutateAsync({ id: value.id, input }); setEditing(false)
          }} />
      </> : <>
        <h1>{value.jobPosting.companyName}</h1>
        <p><strong>채용공고</strong> <Link to={`/job-postings/${value.jobPosting.id}`}>{value.jobPosting.title}</Link></p>
        <p><strong>기업</strong> <Link to={`/companies/${value.jobPosting.companyId}`}>{value.jobPosting.companyName}</Link></p>
        <p><strong>지원 직무</strong> {value.jobPosting.position}</p>
        <p><strong>채용 시즌</strong> {value.applicationYear}년 {applicationHalfLabel[value.half]}</p>
        <p><strong>고용 형태</strong> {employmentTypeLabel[value.employmentType]}</p>
        <p><strong>지원 상태</strong> <span className="status-badge">{applicationStatusLabel[value.status]}</span></p>
        <p><strong>실제 지원 일시</strong> {value.appliedAt ? new Date(value.appliedAt).toLocaleString('ko-KR') : '미입력'}</p>
        <p className="muted">생성 {new Date(value.createdAt).toLocaleString('ko-KR')} · 수정 {new Date(value.updatedAt).toLocaleString('ko-KR')}</p>
        <h2>메모</h2><p className="text-block">{value.memo || '메모가 없습니다.'}</p>
        <div className="button-row"><button type="button" onClick={() => setEditing(true)}>지원 기록 수정</button><button type="button" className="danger" onClick={handleDelete}>지원 기록 삭제</button></div>
        {deleteError && <p role="alert" className="form-error">{deleteError}</p>}
      </>}
    </div>
    <RecruitmentStagesSection applicationId={value.id} />
    <CoverLettersSection applicationId={value.id} />
    <SubmissionFilesSection applicationId={value.id} />
  </section>
}
