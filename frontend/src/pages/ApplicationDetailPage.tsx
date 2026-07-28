import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { useApplicationQuery, useDeleteApplicationMutation } from '../features/applications/hooks'
import { applicationHalfLabel, applicationHalfOptions, applicationStatusLabel, applicationStatusOptions, employmentTypeLabel, employmentTypeOptions } from '../features/applications/labels'
import type { ApplicationHalf, ApplicationStatus, EmploymentType } from '../features/applications/types'
import { useApplicationEditor } from '../features/application-workspace/hooks/useApplicationEditor'
import { CoverLettersSection } from '../features/cover-letters/components/CoverLettersSection'
import { useCoverLetterQuestionsQuery } from '../features/cover-letters/hooks'
import { JobPostingSourceSection } from '../features/job-posting-attachments/components/JobPostingSourceSection'
import { useJobPostingAttachmentsQuery } from '../features/job-posting-attachments/hooks'
import { useJobPostingQuery } from '../features/job-postings/hooks'
import { useRecruitmentStagesQuery } from '../features/recruitment-stages/hooks'
import { stageStatusLabel, stageStatusOptions } from '../features/recruitment-stages/labels'
import { SubmissionFilesSection } from '../features/submission-files/components/SubmissionFilesSection'
import { useSubmissionFilesQuery } from '../features/submission-files/hooks'
import { rememberApplicationVisit } from '../features/applications/recent'
import { useCurrentUserQuery } from '../features/auth/hooks'

const localDate = (value: string | null) => value ? new Date(value).toLocaleString('ko-KR') : '미입력'
const inputDate = (value: string | null) => value ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''
const toIso = (value: string) => value ? new Date(value).toISOString() : null

export function ApplicationDetailPage() {
  const { applicationId = '' } = useParams(); const navigate = useNavigate(); const location = useLocation()
  const creationMessage = (location.state as { successMessage?: string } | null)?.successMessage
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const application = useApplicationQuery(applicationId); const value = application.data
  const currentUser = useCurrentUserQuery()
  const posting = useJobPostingQuery(value?.jobPosting?.id ?? ''); const stages = useRecruitmentStagesQuery(applicationId)
  const coverLetters = useCoverLetterQuestionsQuery(applicationId)
  const submissionFiles = useSubmissionFilesQuery(applicationId)
  const attachments = useJobPostingAttachmentsQuery(value?.jobPosting?.id ?? '')
  const remove = useDeleteApplicationMutation()
  const editor = useApplicationEditor({ application: value, posting: posting.data, stages: stages.data ?? [], questions: coverLetters.data ?? [], files: submissionFiles.data ?? [], attachments: attachments.data ?? [] })
  useEffect(() => { if (value && currentUser.data) rememberApplicationVisit(currentUser.data.id, value) }, [currentUser.data, value])
  if (application.isPending || stages.isPending || coverLetters.isPending || submissionFiles.isPending || (value?.jobPosting && (posting.isPending || attachments.isPending))) return <p role="status">지원 기록을 불러오는 중입니다.</p>
  if (application.isError || !value) return <p role="alert">{getApiError(application.error)?.message ?? '지원 기록을 불러오지 못했습니다.'}</p>
  const cancel = () => { if (editor.dirty && !window.confirm('저장하지 않은 변경사항이 있습니다. 취소하시겠습니까?')) return; editor.cancel() }
  const save = async () => { await editor.save() }
  const handleDelete = async () => { if (!window.confirm('지원 기록을 삭제할까요?')) return; try { await remove.mutateAsync(value.id); navigate('/applications') } catch (error) { setDeleteError(getApiError(error)?.message ?? '지원 기록 삭제에 실패했습니다.') } }
  return <section className="workspace-page application-workspace"><Link to="/applications">← 지원 현황</Link>
    <header className="application-detail-header panel"><div><h1>{value.jobPosting?.companyName ?? value.temporaryTitle ?? '임시 지원 기록'}</h1><p>{value.jobPosting?.title ?? '등록된 채용공고 정보가 없습니다.'}</p></div><span className="status-badge">{value.status ? applicationStatusLabel[value.status] : '미입력'}</span>
      <div className="button-row">{editor.editing ? <><button type="button" onClick={() => void save()}>전체 저장</button><button type="button" className="secondary" onClick={cancel}>취소</button></> : <><button type="button" onClick={editor.begin}>전체 수정</button><button type="button" className="danger" onClick={() => void handleDelete()}>지원 기록 삭제</button></>}</div></header>
    {creationMessage && <div className="panel" role="status"><p>{creationMessage}</p></div>}
    {editor.results.length > 0 && <div className="panel" role={editor.results.some((item) => item.includes('실패')) ? 'alert' : 'status'}>{editor.results.map((item) => <p key={item}>{item}</p>)}</div>}
    {editor.editing ? <EditSections editor={editor} /> : <ViewSections value={value} posting={posting.data} stages={stages.data ?? []} questions={coverLetters.data ?? []} />}
    {!editor.editing && <SubmissionFilesSection applicationId={value.id} />}
    {deleteError && <p role="alert" className="form-error">{deleteError}</p>}
  </section>
}

function EditSections({ editor }: { editor: ReturnType<typeof useApplicationEditor> }) {
  const application = editor.application; const posting = editor.posting
  if (!application) return null
  return <>{posting && <section className="panel"><h2>채용공고 정보</h2><div className="filter-grid"><label>공고명<input value={posting.title ?? ''} onChange={(e) => editor.setPosting({ ...posting, title: e.target.value || null })} /></label><label>지원 직무<input value={posting.position ?? ''} onChange={(e) => editor.setPosting({ ...posting, position: e.target.value || null })} /></label><label>모집 시작<input type="datetime-local" value={inputDate(posting.recruitmentStartAt)} onChange={(e) => editor.setPosting({ ...posting, recruitmentStartAt: toIso(e.target.value) })} /></label><label>모집 마감<input type="datetime-local" value={inputDate(posting.recruitmentDeadlineAt)} onChange={(e) => editor.setPosting({ ...posting, recruitmentDeadlineAt: toIso(e.target.value) })} /></label><label>공고 URL<input value={posting.sourceUrl ?? ''} onChange={(e) => editor.setPosting({ ...posting, sourceUrl: e.target.value || null })} /></label></div></section>}
  {posting && <JobPostingSourceSection mode="edit" jobPostingId={posting.id} originalContent={posting.originalContent}
    onOriginalContentChange={(originalContent) => editor.setPosting({ ...posting, originalContent })}
    files={editor.attachments} onAdd={editor.addAttachments} onPatch={editor.patchAttachment}
    onRemove={editor.removeAttachment} onRestore={editor.restoreAttachment} />}
  <section className="panel"><h2>지원 정보와 결과</h2><div className="filter-grid"><label>지원 연도<input value={application.applicationYear ?? ''} onChange={(e) => editor.setApplication({ ...application, applicationYear: e.target.value ? Number(e.target.value) : null })} /></label><label>반기<select value={application.half ?? ''} onChange={(e) => editor.setApplication({ ...application, half: (e.target.value || null) as ApplicationHalf | null })}><option value="">미입력</option>{applicationHalfOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label><label>고용 형태<select value={application.employmentType ?? ''} onChange={(e) => editor.setApplication({ ...application, employmentType: (e.target.value || null) as EmploymentType | null })}><option value="">미입력</option>{employmentTypeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label><label>지원 상태<select value={application.status ?? ''} onChange={(e) => editor.setApplication({ ...application, status: (e.target.value || null) as ApplicationStatus | null })}><option value="">미입력</option>{applicationStatusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label><label>실제 지원 일시<input type="datetime-local" value={inputDate(application.appliedAt)} onChange={(e) => editor.setApplication({ ...application, appliedAt: toIso(e.target.value) })} /></label></div><label>메모<textarea value={application.memo ?? ''} onChange={(e) => editor.setApplication({ ...application, memo: e.target.value || null })} /></label></section>
  <section className="panel"><div className="section-heading-row"><h2>전형 절차</h2><button type="button" onClick={editor.addStage}>전형 절차 추가</button></div>{editor.stages.filter((s) => !s.deleted).map((stage) => <div className="stage-card" key={stage.key}><div className="filter-grid"><label>단계명<input value={stage.name} onChange={(e) => editor.patchStage(stage.key, { name: e.target.value })} /></label><label>순서<input type="number" min="1" value={stage.sequence} onChange={(e) => editor.patchStage(stage.key, { sequence: Number(e.target.value) })} /></label><label>상태<select value={stage.status} onChange={(e) => editor.patchStage(stage.key, { status: e.target.value as typeof stage.status })}>{stageStatusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label><label>예정<input type="datetime-local" value={inputDate(stage.scheduledAt)} onChange={(e) => editor.patchStage(stage.key, { scheduledAt: toIso(e.target.value) })} /></label></div><label>메모<textarea value={stage.memo ?? ''} onChange={(e) => editor.patchStage(stage.key, { memo: e.target.value || null })} /></label><button type="button" className="danger" onClick={() => editor.removeStage(stage.key)}>삭제 예정</button></div>)}{editor.stages.some((s) => s.deleted) && <p className="field-help">삭제 예정 전형은 전체 저장 시 삭제됩니다.</p>}</section>
  <CoverLettersSection mode="edit" questions={editor.questions} onAdd={editor.addQuestion} onPatch={editor.patchQuestion} onPatchAnswer={editor.patchQuestionAnswer} onRemove={editor.removeQuestion} onRestore={editor.restoreQuestion} />
  <SubmissionFilesSection mode="edit" files={editor.files} onAdd={editor.addFiles} onPatch={editor.patchFile} onRemove={editor.removeFile} onRestore={editor.restoreFile} />
  <div className="button-row"><button type="button" onClick={() => void editor.save()}>전체 저장</button></div></>
}

function ViewSections({ value, posting, stages, questions }: { value: NonNullable<ReturnType<typeof useApplicationQuery>['data']>; posting: ReturnType<typeof useJobPostingQuery>['data']; stages: ReturnType<typeof useRecruitmentStagesQuery>['data']; questions: NonNullable<ReturnType<typeof useCoverLetterQuestionsQuery>['data']> }) { return <><section className="panel"><h2>채용공고 정보</h2>{posting ? <><p><Link to={`/companies/${posting.companyId}`}>{posting.companyName}</Link> · <Link to={`/job-postings/${posting.id}`}>{posting.title ?? '공고명 없음'}</Link> · {posting.position ?? '미입력'}</p><p>{localDate(posting.recruitmentStartAt)} ~ {localDate(posting.recruitmentDeadlineAt)}</p><p><strong>공고 URL</strong> {posting.sourceUrl ? <a href={posting.sourceUrl} target="_blank" rel="noreferrer">원본 페이지 열기</a> : '미입력'}</p></> : <p>등록된 채용공고 정보가 없습니다.</p>}</section>{posting && <JobPostingSourceSection jobPostingId={posting.id} originalContent={posting.originalContent} />}<section className="panel"><h2>지원 정보와 결과</h2><p>지원 직무 {value.jobPosting?.position ?? '미입력'}</p><p>지원 상태 {value.status ? applicationStatusLabel[value.status] : '미입력'} · 실제 지원 {localDate(value.appliedAt)}</p><p className="text-block">{value.memo ?? '메모가 없습니다.'}</p><p className="field-help">생성 {localDate(value.createdAt)} · 수정 {localDate(value.updatedAt)}</p></section><section className="panel"><h2>전형 절차</h2>{stages?.length ? stages.map((stage) => <p key={stage.id}>{stage.sequence}. {stage.name} · {stageStatusLabel[stage.status]}</p>) : <p className="empty-state">등록된 전형 절차가 없습니다.</p>}</section><CoverLettersSection mode="view" questions={questions} /></> }
