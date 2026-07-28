import { useState } from 'react'
import { getApiError } from '../../../api/errors'
import { useDialogFocus } from '../../../components/useDialogFocus'
import { useCompanyDeletionPreviewQuery, useDeleteCompanyMutation } from '../hooks'
import type { Company } from '../types'

interface Props {
  company: Company
  onClose: () => void
  onTrashed: () => void
}

export function CompanyTrashDialog({ company, onClose, onTrashed }: Props) {
  const [confirmationName, setConfirmationName] = useState('')
  const { dialogRef, trapTab } = useDialogFocus<HTMLDivElement>()
  const preview = useCompanyDeletionPreviewQuery(company.id)
  const trash = useDeleteCompanyMutation()

  const submit = async () => {
    try {
      await trash.mutateAsync({ companyId: company.id, confirmationName })
      onTrashed()
    } catch {
      // mutation 오류는 대화상자 안에서 표시한다.
    }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !trash.isPending) onClose() }}>
    <div className="confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="company-trash-title" tabIndex={-1} ref={dialogRef}
      onKeyDown={(event) => { trapTab(event); if (event.key === 'Escape' && !trash.isPending) onClose() }}>
      <h2 id="company-trash-title">기업 삭제</h2>
      {preview.isPending && <p role="status">삭제될 데이터를 확인하는 중입니다.</p>}
      {preview.isError && <p role="alert" className="form-error">{getApiError(preview.error)?.message ?? '삭제 영향도를 불러오지 못했습니다.'}</p>}
      {preview.data && <>
        <p><strong>{preview.data.companyName}</strong>를 삭제하면 다음 데이터가 함께 휴지통으로 이동합니다.</p>
        <ul className="deletion-counts">
          <li>채용공고 {preview.data.jobPostingCount}개</li>
          <li>지원 기록 {preview.data.applicationCount}개</li>
          <li>전형 절차 {preview.data.recruitmentStageCount}개</li>
          <li>자기소개서 문항·답변 {preview.data.coverLetterQuestionCount + preview.data.coverLetterAnswerCount}개</li>
          <li>제출 파일 {preview.data.submissionFileCount}개</li>
          <li>채용공고 원본 파일 {preview.data.jobPostingAttachmentCount}개</li>
        </ul>
        <p>삭제된 데이터는 {preview.data.retentionDays}일 동안 휴지통에서 복구할 수 있으며, {preview.data.retentionDays}일 이후에는 영구 삭제됩니다.</p>
        <label className="confirmation-field">확인을 위해 ‘{company.name}’을 입력해 주세요.
          <input aria-label="확인할 기업명" value={confirmationName} autoComplete="off" onChange={(event) => setConfirmationName(event.target.value)} />
        </label>
      </>}
      {trash.isError && <p role="alert" className="form-error">{getApiError(trash.error)?.message ?? '기업을 휴지통으로 이동하지 못했습니다.'}</p>}
      <div className="button-row modal-actions">
        <button type="button" className="secondary" onClick={onClose} disabled={trash.isPending}>취소</button>
        <button type="button" className="danger" onClick={submit}
          disabled={!preview.data || confirmationName !== company.name || trash.isPending}>
          {trash.isPending ? '이동 중…' : '휴지통으로 이동'}
        </button>
      </div>
    </div>
  </div>
}
