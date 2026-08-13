import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { getApiError } from '../api/errors'
import { usePersistentDisclosure } from '../components/usePersistentDisclosure'
import { useApplicationsQuery } from '../features/applications/hooks'
import {
  applicationHalfLabel, applicationHalfOptions, applicationStatusLabel, applicationStatusOptions,
  employmentTypeLabel, employmentTypeOptions,
} from '../features/applications/labels'
import type { ApplicationHalf, ApplicationListParams, ApplicationStatus, EmploymentType } from '../features/applications/types'

type GroupBy = 'NONE' | 'YEAR' | 'SEASON' | 'STATUS' | 'COMPANY'

const groupLabels: Record<GroupBy, string> = {
  NONE: '그룹 없음', YEAR: '연도별', SEASON: '연도·반기별', STATUS: '지원 상태별', COMPANY: '기업별',
}

const quickFilters: { label: string; statuses?: ApplicationStatus[] }[] = [
  { label: '전체' },
  { label: '지원 예정', statuses: ['PLANNED'] },
  { label: '진행 중', statuses: ['APPLIED', 'IN_PROGRESS'] },
  { label: '최종 합격', statuses: ['PASSED'] },
  { label: '탈락', statuses: ['FAILED'] },
]

function parsePage(value: string | null) { return value && /^\d+$/.test(value) ? Number(value) : 0 }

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
    page: parsePage(search.get('page')), size: 100, sort: 'applicationYear,desc',
  }
}

function groupByFromUrl(search: URLSearchParams): GroupBy {
  const value = search.get('groupBy')
  return value === 'NONE' || value === 'SEASON' || value === 'STATUS' || value === 'COMPANY' ? value : 'YEAR'
}

function toUrl(params: ApplicationListParams, page: number, groupBy: GroupBy) {
  const search = new URLSearchParams()
  if (params.year) search.set('year', String(params.year))
  if (params.half) search.set('half', params.half)
  if (params.companyName) search.set('companyName', params.companyName)
  if (params.position) search.set('position', params.position)
  params.status?.forEach((value) => search.append('status', value))
  params.employmentType?.forEach((value) => search.append('employmentType', value))
  if (groupBy !== 'NONE') search.set('groupBy', groupBy)
  if (page > 0 || search.size > 0) search.set('page', String(page))
  return search
}

function groupName(application: { applicationYear: number | null; half: ApplicationHalf | null; status: ApplicationStatus | null; companyName: string | null; companyNameSnapshot?: string | null; pageTitle?: string | null; temporaryTitle: string | null }, groupBy: GroupBy) {
  if (groupBy === 'YEAR') return application.applicationYear ? `${application.applicationYear}년` : '연도 미등록'
  if (groupBy === 'SEASON') return application.applicationYear && application.half
    ? `${application.applicationYear}년 ${applicationHalfLabel[application.half]}` : '시즌 미등록'
  if (groupBy === 'STATUS') return application.status ? applicationStatusLabel[application.status] : '상태 미등록'
  if (groupBy === 'COMPANY') return applicationCompanyName(application)
  return '전체 지원 기록'
}

function applicationCompanyName(application: { companyName: string | null; companyNameSnapshot?: string | null; pageTitle?: string | null; temporaryTitle: string | null }) {
  return application.companyName || application.companyNameSnapshot || application.pageTitle || application.temporaryTitle || '기업 미등록'
}

export function ApplicationsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryParams = paramsFromUrl(searchParams)
  const groupBy = groupByFromUrl(searchParams)
  const [year, setYear] = useState(queryParams.year ? String(queryParams.year) : '')
  const [half, setHalf] = useState(queryParams.half ?? '')
  const [companyName, setCompanyName] = useState(queryParams.companyName ?? '')
  const [position, setPosition] = useState(queryParams.position ?? '')
  const [statuses, setStatuses] = useState<ApplicationStatus[]>(queryParams.status ?? [])
  const [employmentTypes, setEmploymentTypes] = useState<EmploymentType[]>(queryParams.employmentType ?? [])
  const applications = useApplicationsQuery(queryParams)
  const halfDisclosure = usePersistentDisclosure('applications:halves')
  const companyDisclosure = usePersistentDisclosure('applications:companies')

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
  const navigate = (params: ApplicationListParams, page = 0, nextGroup = groupBy) => setSearchParams(toUrl(params, page, nextGroup))
  const applyFilters = () => navigate({
    year: /^\d{4}$/.test(year.trim()) ? Number(year.trim()) : undefined,
    half: half ? half as ApplicationHalf : undefined,
    companyName: companyName.trim() || undefined, position: position.trim() || undefined,
    status: statuses, employmentType: employmentTypes, page: 0,
  })
  const chooseQuickFilter = (nextStatuses?: ApplicationStatus[]) => navigate({ ...queryParams, status: nextStatuses, page: 0 })

  const activeFilters = [
    queryParams.year && `${queryParams.year}년`, queryParams.half && applicationHalfLabel[queryParams.half],
    queryParams.companyName && `기업: ${queryParams.companyName}`, queryParams.position && `직무: ${queryParams.position}`,
    ...(queryParams.status ?? []).map((value) => applicationStatusLabel[value]),
    ...(queryParams.employmentType ?? []).map((value) => employmentTypeLabel[value]),
  ].filter(Boolean)

  const groups = useMemo(() => {
    const values = applications.data?.content ?? []
    const map = new Map<string, typeof values>()
    values.forEach((application) => {
      const key = groupName(application, groupBy)
      map.set(key, [...(map.get(key) ?? []), application])
    })
    return [...map.entries()]
  }, [applications.data?.content, groupBy])

  const renderRecords = (records: NonNullable<typeof applications.data>['content'], options: { showCompany?: boolean } = {}) => {
    const showCompany = options.showCompany ?? true
    return <div className={`application-record-list${showCompany ? '' : ' without-company'}`}>
      <div className="application-record-table-head" aria-hidden="true">
        {showCompany && <span>기업</span>}
        <span>직무</span><span>상태</span><span>고용 형태</span><span>지원일</span>
      </div>
      {records.map((application) => {
    const recordTitle = application.pageTitle?.trim() || application.temporaryTitle?.trim() || application.jobPostingTitle?.trim() || '지원 기록'
    const companyName = applicationCompanyName(application)
    const position = application.position || application.positionSnapshot || application.jobPostingTitle || '직무 미등록'
    const statusLabel = application.status ? applicationStatusLabel[application.status] : '상태 미등록'
    const statusTone = application.status ? application.status.toLowerCase() : 'unknown'
    const showRecordTitle = recordTitle !== companyName && recordTitle !== position
    const recordLabel = `${companyName} · ${position} 지원 상세`
    return <article className="application-record" key={application.id}>
      <Link className="application-record-link" to={`/applications/${application.id}`} aria-label={recordLabel} />
      <div className="application-record-content">
        {showCompany && <div className="application-record-company" data-label="기업">{companyName}</div>}
        <div className="application-record-position" data-label="직무">
          <strong>{position}</strong>
          {showRecordTitle && <small title={recordTitle}>{recordTitle}</small>}
        </div>
        <div className="application-record-status" data-label="상태">
          <span className={`status-badge status-${statusTone}`}>{statusLabel}</span>
        </div>
        <div className="application-record-employment" data-label="고용 형태">
          {application.employmentType ? employmentTypeLabel[application.employmentType] : '미입력'}
        </div>
        {application.appliedAt
          ? <time className="application-record-date" data-label="지원일" dateTime={application.appliedAt}>{new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(application.appliedAt))}</time>
          : <span className="application-record-date" data-label="지원일">미입력</span>}
      </div>
    </article>
      })}
    </div>
  }

  const renderCompanyGroup = (companyName: string, companyRecords: NonNullable<typeof applications.data>['content'], disclosureId: string) => <details key={companyName} className="application-company-group" aria-label={companyName}
    open={companyDisclosure.isOpen(disclosureId)} onToggle={(event) => companyDisclosure.setOpen(disclosureId, event.currentTarget.open)}>
    <summary className="application-group-header"><h3>{companyName}</h3><span>{companyRecords.length}개</span></summary>
    {renderRecords(companyRecords, { showCompany: false })}
  </details>

  const renderCompanyGroups = (records: NonNullable<typeof applications.data>['content'], groupId: string) => {
    const companyGroups = new Map<string, typeof records>()
    records.forEach((application) => {
      const companyName = applicationCompanyName(application)
      companyGroups.set(companyName, [...(companyGroups.get(companyName) ?? []), application])
    })
    return <div className="application-company-groups">
      {[...companyGroups.entries()].map(([companyName, companyRecords]) => renderCompanyGroup(companyName, companyRecords, `${groupId}:${companyName}`))}
    </div>
  }

  return <section className="workspace-page applications-page">
    <header className="page-heading"><div><h1>{groupBy === 'COMPANY' ? '기업별 보기' : '지원 현황'}</h1><p>{groupBy === 'COMPANY' ? '기업별로 저장한 지원 기록을 모아 봅니다.' : '저장한 지원 기록을 비교하고 빠르게 업데이트하세요.'}</p></div><Link className="link-button" to="/applications/new">새 지원 기록</Link></header>
    <section className="panel application-controls" aria-label="지원 목록 검색과 보기 설정">
      <div className="quick-filter-row" aria-label="빠른 필터">{quickFilters.map((filter) => {
        const selected = (filter.statuses ?? []).join(',') === (queryParams.status ?? []).join(',')
        return <button key={filter.label} type="button" className={selected ? 'quick-filter selected' : 'quick-filter'} aria-pressed={selected}
          onClick={() => chooseQuickFilter(filter.statuses)}>{filter.label}</button>
      })}</div>
      <form className="application-filter" onSubmit={(event) => { event.preventDefault(); applyFilters() }}>
        <div className="filter-grid">
          <label>지원 연도<input aria-label="지원 연도 필터" inputMode="numeric" maxLength={4} value={year} onChange={(event) => setYear(event.target.value)} /></label>
          <label>반기<select aria-label="반기 필터" value={half} onChange={(event) => setHalf(event.target.value)}><option value="">전체</option>{applicationHalfOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
          <label>기업명<input aria-label="기업명 필터" value={companyName} onChange={(event) => setCompanyName(event.target.value)} /></label>
          <label>직무<input aria-label="직무 필터" value={position} onChange={(event) => setPosition(event.target.value)} /></label>
          <label>그룹 보기<select aria-label="그룹 보기" value={groupBy} onChange={(event) => navigate({ ...queryParams, page: 0 }, 0, event.target.value as GroupBy)}>{(Object.keys(groupLabels) as GroupBy[]).map((value) => <option key={value} value={value}>{groupLabels[value]}</option>)}</select></label>
        </div>
        <fieldset><legend>지원 상태</legend><div className="checkbox-row">{applicationStatusOptions.map((option) => <label key={option.value}><input type="checkbox" checked={statuses.includes(option.value)} onChange={() => toggle(option.value, statuses, setStatuses)} />{option.label}</label>)}</div></fieldset>
        <fieldset><legend>고용 형태</legend><div className="checkbox-row">{employmentTypeOptions.map((option) => <label key={option.value}><input type="checkbox" checked={employmentTypes.includes(option.value)} onChange={() => toggle(option.value, employmentTypes, setEmploymentTypes)} />{option.label}</label>)}</div></fieldset>
        <div className="button-row"><button type="submit">필터 적용</button><button type="button" className="secondary" onClick={() => setSearchParams({})}>필터 초기화</button></div>
      </form>
      {activeFilters.length > 0 && <p className="search-condition" aria-live="polite">적용 중: {activeFilters.join(' · ')}</p>}
    </section>
    <section className="panel application-results" aria-live="polite">
      {applications.isPending && <p role="status">지원 기록을 불러오는 중입니다.</p>}
      {!applications.isPending && applications.isFetching && <p role="status" className="muted">조건을 적용하는 중입니다.</p>}
      {applications.isError && <p role="alert">{getApiError(applications.error)?.message ?? '지원 기록을 불러오지 못했습니다.'}</p>}
      {applications.data?.content.length === 0 && (activeFilters.length > 0 ? <div className="empty-state"><p>현재 검색 조건에 해당하는 지원 기록이 없습니다.</p><button type="button" className="secondary" onClick={() => setSearchParams({})}>필터 초기화</button></div> : <div className="empty-state"><p>아직 등록된 지원 기록이 없습니다.</p><Link className="link-button" to="/applications/new">첫 지원 기록 작성하기</Link></div>)}
      <div className="application-groups">{groups.map(([title, records]) => groupBy === 'YEAR' ? <section key={title} className="application-year-section">
        <header className="application-year-header"><h2>{title}</h2><span>{records.length}개 지원 기록</span></header>
        <div className="application-half-groups">
          {[...applicationHalfOptions.map((option) => ({ label: option.label, records: records.filter((record) => record.half === option.value) })), ...(records.some((record) => !record.half) ? [{ label: '반기 미분류', records: records.filter((record) => !record.half) }] : [])]
            .map((group) => {
              const disclosureId = `${title}:${group.label}`
              return <details key={group.label} className="application-group" aria-label={`${title} ${group.label}`}
                open={halfDisclosure.isOpen(disclosureId)} onToggle={(event) => halfDisclosure.setOpen(disclosureId, event.currentTarget.open)}>
              <summary className="application-group-header"><h3>{group.label}</h3><span>{group.records.length}개</span></summary>
              {group.records.length > 0 ? renderCompanyGroups(group.records, disclosureId) : <p className="application-group-empty">해당 반기에 등록된 지원 기록이 없습니다.</p>}
            </details>
            })}
        </div>
      </section> : groupBy === 'COMPANY' ? renderCompanyGroup(title, records, `COMPANY:${title}`) : <section key={title} className="application-group" aria-label={title}>
        <header className="application-group-header"><h2>{groupBy === 'NONE' ? '최근 수정한 지원 기록' : title}</h2><span>{records.length}개</span></header>
        {renderRecords(records)}
      </section>)}</div>
      {applications.data && applications.data.totalPages > 1 && <div className="pagination"><button type="button" disabled={applications.data.first} onClick={() => navigate(queryParams, queryParams.page - 1)}>이전</button><span>{applications.data.page + 1} / {applications.data.totalPages}</span><button type="button" disabled={applications.data.last} onClick={() => navigate(queryParams, queryParams.page + 1)}>다음</button></div>}
    </section>
  </section>
}
