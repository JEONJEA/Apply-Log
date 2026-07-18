import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { ApplicationForm } from '../features/applications/components/ApplicationForm'
import { useCreateApplicationMutation } from '../features/applications/hooks'
import { useCompaniesQuery } from '../features/companies/hooks'
import { useJobPostingsQuery } from '../features/job-postings/hooks'

function JobPostingSelect({ companyId, value, onChange }: {
  companyId: string
  value: string
  onChange: (id: string, name: string) => void
}) {
  const postings = useJobPostingsQuery({ companyId, page: 0, size: 100, sort: 'updatedAt,desc' })
  return <>
    <label>채용공고<select aria-label="채용공고" value={value} disabled={postings.isPending} onChange={(event) => {
      const option = event.currentTarget.selectedOptions[0]
      onChange(event.currentTarget.value, option?.textContent ?? '')
    }}><option value="">선택</option>{postings.data?.content.map((posting) => <option key={posting.id} value={posting.id}>{posting.title} · {posting.position}</option>)}</select></label>
    {postings.isPending && <p role="status">채용공고를 불러오는 중입니다.</p>}
    {postings.isError && <p role="alert">{getApiError(postings.error)?.message ?? '채용공고를 불러오지 못했습니다.'}</p>}
    {postings.data?.content.length === 0 && <p className="empty-state">이 기업에 등록된 채용공고가 없습니다. <Link to={`/companies/${companyId}`}>기업 상세에서 공고 등록</Link></p>}
  </>
}

export function ApplicationCreatePage() {
  const navigate = useNavigate()
  const [companyId, setCompanyId] = useState('')
  const [jobPostingId, setJobPostingId] = useState('')
  const [jobPostingName, setJobPostingName] = useState('')
  const [selectionError, setSelectionError] = useState<string | null>(null)
  const companies = useCompaniesQuery({ page: 0, size: 100, sort: 'name,asc' })
  const create = useCreateApplicationMutation()

  return <section className="workspace-page narrow-workspace">
    <Link to="/applications">← 지원 현황</Link>
    <header className="page-heading"><div><h1>새 지원 등록</h1><p>기업과 기존 채용공고를 선택한 뒤 지원 정보를 기록합니다.</p></div></header>
    <div className="panel">
      <div className="selection-fields">
        <label>기업<select aria-label="기업" value={companyId} onChange={(event) => {
          setCompanyId(event.target.value); setJobPostingId(''); setJobPostingName(''); setSelectionError(null)
        }}><option value="">선택</option>{companies.data?.content.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
        {companies.isPending && <p role="status">기업 목록을 불러오는 중입니다.</p>}
        {companies.isError && <p role="alert">{getApiError(companies.error)?.message ?? '기업 목록을 불러오지 못했습니다.'}</p>}
        {companies.data?.content.length === 0 && <p className="empty-state">등록된 기업이 없습니다. <Link to="/companies">기업 관리에서 먼저 등록</Link></p>}
        {companyId ? <JobPostingSelect companyId={companyId} value={jobPostingId} onChange={(id, name) => {
          setJobPostingId(id); setJobPostingName(name); setSelectionError(null)
        }} /> : <label>채용공고<select aria-label="채용공고" disabled><option>기업을 먼저 선택해 주세요.</option></select></label>}
        {selectionError && <p className="field-error">{selectionError}</p>}
      </div>
      <ApplicationForm jobPostingName={jobPostingName || undefined}
        submitLabel="지원 기록 등록" pending={create.isPending} error={create.error} onSubmit={async (input) => {
          if (!companyId) { setSelectionError('기업을 선택해 주세요.'); throw new Error('company required') }
          if (!jobPostingId) { setSelectionError('채용공고를 선택해 주세요.'); throw new Error('job posting required') }
          const created = await create.mutateAsync({ jobPostingId, ...input })
          navigate(`/applications/${created.id}`)
        }} />
    </div>
  </section>
}
