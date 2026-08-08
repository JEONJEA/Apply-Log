import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { CompanyForm } from '../features/companies/components/CompanyForm'
import { CompanyTrashDialog } from '../features/companies/components/CompanyTrashDialog'
import { useCompanyQuery, useUpdateCompanyMutation } from '../features/companies/hooks'
import { useJobPostingAttachmentDraft } from '../features/job-posting-attachments/useJobPostingAttachmentDraft'
import { JobPostingForm } from '../features/job-postings/components/JobPostingForm'
import { useJobPostingsQuery } from '../features/job-postings/hooks'
import { useJobPostingCreateFlow } from '../features/job-postings/useJobPostingCreateFlow'
import { useApplicationsQuery } from '../features/applications/hooks'
import { applicationHalfLabel, applicationStatusLabel } from '../features/applications/labels'

export function CompanyDetailPage() {
  const { companyId = '' } = useParams()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [creatingPosting, setCreatingPosting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const company = useCompanyQuery(companyId)
  const postings = useJobPostingsQuery({ companyId, page: 0, size: 100, sort: 'updatedAt,desc' })
  const applications = useApplicationsQuery({
    companyName: company.data?.name,
    page: 0,
    size: 100,
    sort: 'updatedAt,desc',
  }, Boolean(company.data?.name))
  const update = useUpdateCompanyMutation()
  const postingSource = useJobPostingAttachmentDraft()
  const createPosting = useJobPostingCreateFlow(postingSource)

  if (company.isPending) return <p role="status">기업 정보를 불러오는 중입니다.</p>
  if (company.isError || !company.data) return <p role="alert">{getApiError(company.error)?.message ?? '기업 정보를 불러오지 못했습니다.'}</p>
  const value = company.data

  return <section className="workspace-page">
    <Link to="/companies">← 기업 목록</Link>
    <div className="panel">
      {editing ? <CompanyForm initialValues={{ name: value.name, memo: value.memo ?? '' }} submitLabel="수정 저장"
        pending={update.isPending} error={update.error} onCancel={() => setEditing(false)} onSubmit={async (values) => {
          await update.mutateAsync({ companyId, input: { name: values.name, memo: values.memo || null } }); setEditing(false)
        }} /> : <><h1>{value.name}</h1><p>{value.memo || '메모 없음'}</p>
        <p className="muted">생성 {new Date(value.createdAt).toLocaleString('ko-KR')} · 수정 {new Date(value.updatedAt).toLocaleString('ko-KR')}</p>
        <div className="button-row"><button onClick={() => setEditing(true)}>기업 수정</button><button className="danger" onClick={() => setDeleting(true)}>기업 삭제</button></div></>}
    </div>
    <div className="panel"><div className="section-heading"><h2>채용공고</h2><button disabled={creatingPosting} onClick={() => { createPosting.reset(); setCreatingPosting(true) }}>새 채용공고</button></div>
      {createPosting.messages.length > 0 && <div role="alert" className="workspace-feedback">{createPosting.messages.map((message) => <p key={message}>{message}</p>)}</div>}
      {creatingPosting && <JobPostingForm companies={[value]} defaultCompanyId={companyId} submitLabel="채용공고 등록"
        pending={createPosting.pending} error={createPosting.error} jobPostingId={createPosting.createdPosting?.id}
        sourceDraft={postingSource} onCancel={() => {
          const createdId = createPosting.createdPosting?.id
          createPosting.reset(); setCreatingPosting(false)
          if (createdId) navigate(`/job-postings/${createdId}`)
        }} onSubmit={async (input) => {
          const result = await createPosting.save(input)
          if (result.complete) { createPosting.reset(); setCreatingPosting(false); navigate(`/job-postings/${result.posting.id}`) }
        }} />}
      {postings.isPending && <p role="status">채용공고를 불러오는 중입니다.</p>}
      {postings.isError && <p role="alert">{getApiError(postings.error)?.message ?? '채용공고를 불러오지 못했습니다.'}</p>}
      {postings.data?.content.length === 0 && <p className="empty-state">등록된 채용공고가 없습니다.</p>}
      <div className="card-list">{postings.data?.content.map((posting) => <article className="item-card" key={posting.id}>
        <h3><Link to={`/job-postings/${posting.id}`}>{posting.title || '공고명 미입력'}</Link></h3><p>{posting.position || '직무 미입력'}</p>
        <p>마감 {posting.recruitmentDeadlineAt ? new Date(posting.recruitmentDeadlineAt).toLocaleString('ko-KR') : '미입력'}</p>
      </article>)}</div>
    </div>
    <div className="panel"><h2>지원 기록</h2>
      {applications.isPending && <p role="status">지원 기록을 불러오는 중입니다.</p>}
      {applications.isError && <p role="alert">{getApiError(applications.error)?.message ?? '지원 기록을 불러오지 못했습니다.'}</p>}
      {applications.data?.content.filter((application) => application.companyId === companyId).length === 0 && <p className="empty-state">이 기업의 지원 기록이 없습니다.</p>}
      <div className="card-list">{applications.data?.content.filter((application) => application.companyId === companyId).map((application) => <article className="item-card" key={application.id}>
        <h3>{application.jobPostingTitle ?? application.temporaryTitle ?? '부분 작성 지원 기록'}</h3>
        <p>{application.position ?? '직무 미입력'} · {application.status ? applicationStatusLabel[application.status] : '상태 미입력'}</p>
        <p>{application.applicationYear ? `${application.applicationYear}년` : '연도 미입력'} {application.half ? applicationHalfLabel[application.half] : ''} · 지원일 {application.appliedAt ? new Date(application.appliedAt).toLocaleString('ko-KR') : '미입력'}</p>
        <Link className="link-button" to={`/applications/${application.id}`}>지원 상세 보기</Link>
      </article>)}</div>
    </div>
    {deleting && <CompanyTrashDialog company={value} onClose={() => setDeleting(false)} onTrashed={() => navigate('/companies')} />}
  </section>
}
