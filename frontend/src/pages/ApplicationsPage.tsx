import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { useApplicationsQuery } from '../features/applications/hooks'
import { applicationHalfLabel, applicationHalfOptions, applicationStatusLabel, applicationStatusOptions, employmentTypeLabel, employmentTypeOptions } from '../features/applications/labels'
import type { ApplicationHalf, ApplicationListParams, ApplicationStatus, EmploymentType } from '../features/applications/types'

function parsePage(value: string | null) {
  return value && /^\d+$/.test(value) ? Number(value) : 0
}

function parseEnumList<T extends string>(values: string[], allowed: readonly T[]) {
  return values.filter((value): value is T => allowed.includes(value as T))
}

function paramsFromUrl(search: URLSearchParams): ApplicationListParams {
  const yearText = search.get('year')
  const half = search.get('half')
  return {
    year: yearText && /^\d{4}$/.test(yearText) ? Number(yearText) : undefined,
    half: applicationHalfOptions.some((option) => option.value === half) ? half as ApplicationHalf : undefined,
    companyName: search.get('companyName')?.trim() || undefined,
    position: search.get('position')?.trim() || undefined,
    status: parseEnumList(search.getAll('status'), applicationStatusOptions.map((option) => option.value)),
    employmentType: parseEnumList(search.getAll('employmentType'), employmentTypeOptions.map((option) => option.value)),
    page: parsePage(search.get('page')),
    size: 20,
    sort: 'updatedAt,desc',
  }
}

function toUrl(params: ApplicationListParams, page: number) {
  const search = new URLSearchParams()
  if (params.year) search.set('year', String(params.year))
  if (params.half) search.set('half', params.half)
  if (params.companyName) search.set('companyName', params.companyName)
  if (params.position) search.set('position', params.position)
  params.status?.forEach((value) => search.append('status', value))
  params.employmentType?.forEach((value) => search.append('employmentType', value))
  if (page > 0 || search.size > 0) search.set('page', String(page))
  return search
}

export function ApplicationsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryParams = paramsFromUrl(searchParams)
  const [year, setYear] = useState(queryParams.year ? String(queryParams.year) : '')
  const [half, setHalf] = useState(queryParams.half ?? '')
  const [companyName, setCompanyName] = useState(queryParams.companyName ?? '')
  const [position, setPosition] = useState(queryParams.position ?? '')
  const [statuses, setStatuses] = useState<ApplicationStatus[]>(queryParams.status ?? [])
  const [employmentTypes, setEmploymentTypes] = useState<EmploymentType[]>(queryParams.employmentType ?? [])
  const applications = useApplicationsQuery(queryParams)

  useEffect(() => {
    setYear(queryParams.year ? String(queryParams.year) : '')
    setHalf(queryParams.half ?? '')
    setCompanyName(queryParams.companyName ?? '')
    setPosition(queryParams.position ?? '')
    setStatuses(queryParams.status ?? [])
    setEmploymentTypes(queryParams.employmentType ?? [])
  }, [searchParams.toString()])

  const toggle = <T extends string>(value: T, selected: T[], setSelected: (next: T[]) => void) => {
    setSelected(selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value])
  }

  const applyFilters = () => {
    const next: ApplicationListParams = {
      year: /^\d{4}$/.test(year.trim()) ? Number(year.trim()) : undefined,
      half: half ? half as ApplicationHalf : undefined,
      companyName: companyName.trim() || undefined,
      position: position.trim() || undefined,
      status: statuses,
      employmentType: employmentTypes,
      page: 0,
    }
    setSearchParams(toUrl(next, 0))
  }

  return <section className="workspace-page">
    <header className="page-heading"><div><h1>지원 현황</h1><p>채용 시즌과 지원 상태별로 지원 기록을 관리합니다.</p></div><Link className="link-button" to="/applications/new">새 지원 등록</Link></header>
    <div className="panel">
      <form className="application-filter" onSubmit={(event) => { event.preventDefault(); applyFilters() }}>
        <div className="filter-grid">
          <label>지원 연도<input aria-label="지원 연도 필터" inputMode="numeric" maxLength={4} value={year} onChange={(event) => setYear(event.target.value)} /></label>
          <label>반기<select aria-label="반기 필터" value={half} onChange={(event) => setHalf(event.target.value)}><option value="">전체</option>{applicationHalfOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
          <label>기업명<input aria-label="기업명 필터" value={companyName} onChange={(event) => setCompanyName(event.target.value)} /></label>
          <label>직무<input aria-label="직무 필터" value={position} onChange={(event) => setPosition(event.target.value)} /></label>
        </div>
        <fieldset><legend>지원 상태</legend><div className="checkbox-row">{applicationStatusOptions.map((option) => <label key={option.value}><input type="checkbox" checked={statuses.includes(option.value)} onChange={() => toggle(option.value, statuses, setStatuses)} />{option.label}</label>)}</div></fieldset>
        <fieldset><legend>고용 형태</legend><div className="checkbox-row">{employmentTypeOptions.map((option) => <label key={option.value}><input type="checkbox" checked={employmentTypes.includes(option.value)} onChange={() => toggle(option.value, employmentTypes, setEmploymentTypes)} />{option.label}</label>)}</div></fieldset>
        <div className="button-row"><button type="submit">필터 적용</button><button type="button" className="secondary" onClick={() => setSearchParams({})}>필터 초기화</button></div>
      </form>
    </div>
    <div className="panel">
      {applications.isPending && <p role="status">지원 기록을 불러오는 중입니다.</p>}
      {applications.isError && <p role="alert">{getApiError(applications.error)?.message ?? '지원 기록을 불러오지 못했습니다.'}</p>}
      {applications.data?.content.length === 0 && <p className="empty-state">조건에 맞는 지원 기록이 없습니다.</p>}
      <div className="card-list">{applications.data?.content.map((application) => <article className="item-card" key={application.id}>
        <h2><Link to={`/applications/${application.id}`}>{application.companyName ?? application.temporaryTitle ?? '임시 지원 기록'}</Link></h2>
        <p><strong>{application.jobPostingTitle || '등록된 채용공고 정보가 없습니다.'}</strong>{application.position ? ` · ${application.position}` : ''}</p>
        <p>{application.applicationYear ? `${application.applicationYear}년` : '지원 연도 미입력'} {application.half ? applicationHalfLabel[application.half] : ''} · {application.employmentType ? employmentTypeLabel[application.employmentType] : '고용 형태 미입력'}</p>
        <p><span className="status-badge">{application.status ? applicationStatusLabel[application.status] : '결과 미입력'}</span></p>
        <p className="muted">실제 지원 {application.appliedAt ? new Date(application.appliedAt).toLocaleString('ko-KR') : '미입력'}</p>
        <p className="muted">최근 수정 {new Date(application.updatedAt).toLocaleString('ko-KR')}</p>
      </article>)}</div>
      {applications.data && applications.data.totalPages > 1 && <div className="pagination">
        <button type="button" disabled={applications.data.first} onClick={() => setSearchParams(toUrl(queryParams, queryParams.page - 1))}>이전</button>
        <span>{applications.data.page + 1} / {applications.data.totalPages}</span>
        <button type="button" disabled={applications.data.last} onClick={() => setSearchParams(toUrl(queryParams, queryParams.page + 1))}>다음</button>
      </div>}
    </div>
  </section>
}
