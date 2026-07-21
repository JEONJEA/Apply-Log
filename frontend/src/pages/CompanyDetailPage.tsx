import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { CompanyForm } from '../features/companies/components/CompanyForm'
import { useCompanyQuery, useDeleteCompanyMutation, useUpdateCompanyMutation } from '../features/companies/hooks'
import { JobPostingForm } from '../features/job-postings/components/JobPostingForm'
import { useCreateJobPostingMutation, useJobPostingsQuery } from '../features/job-postings/hooks'

export function CompanyDetailPage() {
  const { companyId = '' } = useParams()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [creatingPosting, setCreatingPosting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const company = useCompanyQuery(companyId)
  const postings = useJobPostingsQuery({ companyId, page: 0, size: 100, sort: 'updatedAt,desc' })
  const update = useUpdateCompanyMutation()
  const remove = useDeleteCompanyMutation()
  const createPosting = useCreateJobPostingMutation()

  if (company.isPending) return <p role="status">기업 정보를 불러오는 중입니다.</p>
  if (company.isError || !company.data) return <p role="alert">{getApiError(company.error)?.message ?? '기업 정보를 불러오지 못했습니다.'}</p>
  const value = company.data

  const handleDelete = async () => {
    if (!window.confirm(`'${value.name}' 기업을 삭제할까요?`)) return
    try { await remove.mutateAsync(value.id); navigate('/companies') }
    catch (error) { setDeleteError(getApiError(error)?.message ?? '기업 삭제에 실패했습니다.') }
  }

  return <section className="workspace-page">
    <Link to="/companies">← 기업 목록</Link>
    <div className="panel">
      {editing ? <CompanyForm initialValues={{ name: value.name, memo: value.memo ?? '' }} submitLabel="수정 저장"
        pending={update.isPending} error={update.error} onCancel={() => setEditing(false)} onSubmit={async (values) => {
          await update.mutateAsync({ companyId, input: { name: values.name, memo: values.memo || null } }); setEditing(false)
        }} /> : <><h1>{value.name}</h1><p>{value.memo || '메모 없음'}</p>
        <p className="muted">생성 {new Date(value.createdAt).toLocaleString('ko-KR')} · 수정 {new Date(value.updatedAt).toLocaleString('ko-KR')}</p>
        <div className="button-row"><button onClick={() => setEditing(true)}>기업 수정</button><button className="danger" onClick={handleDelete}>기업 삭제</button></div></>}
      {deleteError && <p role="alert" className="form-error">{deleteError}</p>}
    </div>
    <div className="panel"><div className="section-heading"><h2>채용공고</h2><button onClick={() => setCreatingPosting((v) => !v)}>새 채용공고</button></div>
      {creatingPosting && <JobPostingForm companies={[value]} defaultCompanyId={companyId} submitLabel="채용공고 등록"
        pending={createPosting.isPending} error={createPosting.error} onCancel={() => setCreatingPosting(false)} onSubmit={async (input) => {
          const created = await createPosting.mutateAsync(input); setCreatingPosting(false); navigate(`/job-postings/${created.id}`)
        }} />}
      {postings.isPending && <p role="status">채용공고를 불러오는 중입니다.</p>}
      {postings.isError && <p role="alert">{getApiError(postings.error)?.message ?? '채용공고를 불러오지 못했습니다.'}</p>}
      {postings.data?.content.length === 0 && <p className="empty-state">등록된 채용공고가 없습니다.</p>}
      <div className="card-list">{postings.data?.content.map((posting) => <article className="item-card" key={posting.id}>
        <h3><Link to={`/job-postings/${posting.id}`}>{posting.title || '공고명 미입력'}</Link></h3><p>{posting.position || '직무 미입력'}</p>
        <p>마감 {posting.recruitmentDeadlineAt ? new Date(posting.recruitmentDeadlineAt).toLocaleString('ko-KR') : '미입력'}</p>
      </article>)}</div>
    </div>
  </section>
}
