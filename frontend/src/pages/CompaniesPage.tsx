import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { CompanyForm } from '../features/companies/components/CompanyForm'
import { useCompaniesQuery, useCreateCompanyMutation, useDeleteCompanyMutation, useUpdateCompanyMutation } from '../features/companies/hooks'
import type { Company } from '../features/companies/types'

export function CompaniesPage() {
  const [searchInput, setSearchInput] = useState('')
  const [name, setName] = useState('')
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<Company | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const companies = useCompaniesQuery({ name: name || undefined, page, size: 20, sort: 'updatedAt,desc' })
  const create = useCreateCompanyMutation()
  const update = useUpdateCompanyMutation()
  const remove = useDeleteCompanyMutation()

  const handleDelete = async (company: Company) => {
    if (!window.confirm(`'${company.name}' 기업을 삭제할까요?`)) return
    setDeleteError(null)
    try { await remove.mutateAsync(company.id) } catch (error) { setDeleteError(getApiError(error)?.message ?? '기업 삭제에 실패했습니다.') }
  }

  return <section className="workspace-page">
    <header className="page-heading"><div><h1>기업 관리</h1><p>지원할 기업과 메모를 관리합니다.</p></div></header>
    <div className="panel"><h2>기업 등록</h2><CompanyForm submitLabel="기업 등록" pending={create.isPending} error={create.error}
      onSubmit={async (values) => { await create.mutateAsync({ name: values.name, memo: values.memo || null }) }} /></div>
    <div className="panel">
      <form className="search-row" onSubmit={(event) => { event.preventDefault(); setName(searchInput.trim()); setPage(0) }}>
        <input aria-label="기업명 검색" placeholder="기업명 검색" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} />
        <button>검색</button>
      </form>
      {deleteError && <p role="alert" className="form-error">{deleteError}</p>}
      {companies.isPending && <p role="status">기업 목록을 불러오는 중입니다.</p>}
      {companies.isError && <p role="alert">{getApiError(companies.error)?.message ?? '기업 목록을 불러오지 못했습니다.'}</p>}
      {companies.data?.content.length === 0 && <p className="empty-state">등록된 기업이 없습니다.</p>}
      <div className="card-list">{companies.data?.content.map((company) => <article className="item-card" key={company.id}>
        {editing?.id === company.id ? <CompanyForm initialValues={{ name: company.name, memo: company.memo ?? '' }} submitLabel="수정 저장"
          pending={update.isPending} error={update.error} onCancel={() => setEditing(null)} onSubmit={async (values) => {
            await update.mutateAsync({ companyId: company.id, input: { name: values.name, memo: values.memo || null } }); setEditing(null)
          }} /> : <>
          <h3><Link to={`/companies/${company.id}`}>{company.name}</Link></h3><p>{company.memo || '메모 없음'}</p>
          <p className="muted">수정 {new Date(company.updatedAt).toLocaleString('ko-KR')}</p>
          <div className="button-row"><button type="button" onClick={() => setEditing(company)}>수정</button><button type="button" className="danger" onClick={() => handleDelete(company)}>삭제</button></div>
        </>}
      </article>)}</div>
      {companies.data && companies.data.totalPages > 1 && <div className="pagination">
        <button type="button" disabled={companies.data.first} onClick={() => setPage((p) => p - 1)}>이전</button>
        <span>{companies.data.page + 1} / {companies.data.totalPages}</span>
        <button type="button" disabled={companies.data.last} onClick={() => setPage((p) => p + 1)}>다음</button>
      </div>}
    </div>
  </section>
}
