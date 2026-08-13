import { useState } from 'react'
import { getApiError } from '../api/errors'
import { useRestoreTrashCompanyMutation, useTrashCompaniesQuery } from '../features/trash/hooks'
import type { TrashCompany } from '../features/trash/types'
import { useDialogFocus } from '../components/useDialogFocus'

export function TrashPage() {
  const trash = useTrashCompaniesQuery()
  const restore = useRestoreTrashCompanyMutation()
  const [selected, setSelected] = useState<TrashCompany | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const { dialogRef, trapTab } = useDialogFocus<HTMLDivElement>(Boolean(selected))

  const handleRestore = async () => {
    if (!selected) return
    setSuccess(null)
    try {
      const result = await restore.mutateAsync(selected.deletionGroupId)
      setSuccess(result.message)
      setSelected(null)
    } catch {
      // mutation 오류를 복구 대화상자에 표시한다.
    }
  }

  return <section className="workspace-page trash-page">
    <header className="page-heading"><div><h1>휴지통</h1><p>삭제한 기업과 지원 기록은 표시된 영구 삭제 예정일까지 복구할 수 있습니다.</p></div></header>
    {success && <p role="status" className="success-message">{success}</p>}
    <div className="panel">
      {trash.isPending && <p role="status">휴지통을 불러오는 중입니다.</p>}
      {trash.isError && <p role="alert">{getApiError(trash.error)?.message ?? '휴지통을 불러오지 못했습니다.'}</p>}
      {trash.data?.length === 0 && <p className="empty-state">휴지통이 비어 있습니다.</p>}
      <div className="card-list">{trash.data?.map((item) => <article className={`item-card ${item.remainingDays <= 3 ? 'trash-expiring' : ''}`} key={item.deletionGroupId}>
        <h2>{item.companyName}</h2>
        <p className="muted">{item.rootType === 'APPLICATION' ? '지원 기록' : '기업'} 항목</p>
        <p>삭제 시각 {new Date(item.deletedAt).toLocaleString('ko-KR')}</p>
        <p>영구 삭제 예정일 {new Date(item.purgeAt).toLocaleString('ko-KR')}</p>
        <p><strong>{item.remainingDays <= 3 ? `복구 기한 임박: ${item.remainingDays}일 남음` : `${item.remainingDays}일 남음`}</strong></p>
        <p>채용공고 {item.jobPostingCount}개 · 지원 기록 {item.applicationCount}개 · 파일 {item.fileCount}개</p>
        <button type="button" disabled={!item.restorable} onClick={() => setSelected(item)}>복구</button>
      </article>)}</div>
    </div>
    {selected && <div className="modal-backdrop">
      <div className="confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="restore-title" tabIndex={-1}
        ref={dialogRef} onKeyDown={(event) => { trapTab(event); if (event.key === 'Escape' && !restore.isPending) setSelected(null) }}>
        <h2 id="restore-title">{selected.companyName} 복구</h2>
        <p>{selected.rootType === 'APPLICATION' ? '지원 기록과 관련 파일이 함께 복구됩니다.' : '기업과 모든 관련 데이터가 함께 복구됩니다.'}</p>
        {restore.isError && <p role="alert" className="form-error">{getApiError(restore.error)?.message ?? '복구하지 못했습니다.'}</p>}
        <div className="button-row modal-actions">
          <button type="button" className="secondary" disabled={restore.isPending} onClick={() => setSelected(null)}>취소</button>
          <button type="button" disabled={restore.isPending} onClick={handleRestore}>{restore.isPending ? '복구 중…' : '전체 복구'}</button>
        </div>
      </div>
    </div>}
  </section>
}
