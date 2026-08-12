import { useMemo, useState } from 'react'
import { getApiError } from '../../../api/errors'
import {
  useCreateRecruitmentStageMutation,
  useDeleteRecruitmentStageMutation,
  useRecruitmentStagesQuery,
  useUpdateRecruitmentStageMutation,
} from '../hooks'
import { stageStatusLabel } from '../labels'
import type { RecruitmentStage } from '../types'
import { RecruitmentStageForm, toRecruitmentStageFormDate } from './RecruitmentStageForm'

interface Props {
  applicationId: string
  embedded?: boolean
}

function displayDate(value: string | null) {
  return value ? new Date(value).toLocaleString('ko-KR') : '미입력'
}

function toInitialValues(stage: RecruitmentStage) {
  return {
    name: stage.name,
    sequence: String(stage.sequence),
    scheduledAt: toRecruitmentStageFormDate(stage.scheduledAt),
    completedAt: toRecruitmentStageFormDate(stage.completedAt),
    status: stage.status,
    memo: stage.memo ?? '',
  }
}

export function RecruitmentStagesSection({ applicationId, embedded = false }: Props) {
  const stages = useRecruitmentStagesQuery(applicationId)
  const create = useCreateRecruitmentStageMutation()
  const update = useUpdateRecruitmentStageMutation()
  const remove = useDeleteRecruitmentStageMutation()
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const defaultSequence = useMemo(
    () => Math.max(0, ...(stages.data ?? []).map((stage) => stage.sequence)) + 1,
    [stages.data],
  )

  const handleDelete = async (stage: RecruitmentStage) => {
    if (!window.confirm(`'${stage.name}' 전형 단계를 삭제할까요? 남은 단계의 순서는 변경되지 않습니다.`)) return
    setDeleteError(null)
    try {
      await remove.mutateAsync({ applicationId, stageId: stage.id })
    } catch (error) {
      setDeleteError(getApiError(error)?.message ?? '전형 단계 삭제에 실패했습니다.')
    }
  }

  const content = <>
    <div className="section-heading-row">
      <div>
        {!embedded && <h2 id="recruitment-stages-title">전형 절차</h2>}
        <p className="field-help">전체 지원 상태와 각 전형 단계 상태는 별도로 관리되며 자동 변경되지 않습니다.</p>
      </div>
      {!adding && <button type="button" onClick={() => {
        create.reset()
        setEditingId(null)
        setAdding(true)
      }}>전형 단계 추가</button>}
    </div>

    {adding && <RecruitmentStageForm
      defaultSequence={defaultSequence}
      submitLabel="전형 단계 등록"
      pending={create.isPending}
      error={create.error}
      onCancel={() => { create.reset(); setAdding(false) }}
      onSubmit={async (input) => {
        await create.mutateAsync({ applicationId, input })
        setAdding(false)
      }}
    />}

    {stages.isPending && <p role="status">전형 절차를 불러오는 중입니다.</p>}
    {stages.isError && <p role="alert" className="form-error">
      {getApiError(stages.error)?.message ?? '전형 절차를 불러오지 못했습니다.'}
    </p>}
    {stages.isSuccess && stages.data.length === 0 && <p className="empty-state">등록된 전형 절차가 없습니다.</p>}
    {stages.isSuccess && stages.data.length > 0 && <ol className="stage-list">
      {stages.data.map((stage) => <li key={stage.id} className="stage-card">
        {editingId === stage.id ? <RecruitmentStageForm
          initialValues={toInitialValues(stage)}
          submitLabel="전형 단계 수정"
          pending={update.isPending}
          error={update.error}
          onCancel={() => { update.reset(); setEditingId(null) }}
          onSubmit={async (input) => {
            await update.mutateAsync({ applicationId, stageId: stage.id, input })
            setEditingId(null)
          }}
        /> : <>
          <div className="stage-card-heading">
            <h3><span className="stage-sequence">{stage.sequence}</span>{stage.name}</h3>
            <span className="status-badge">{stageStatusLabel[stage.status]}</span>
          </div>
          <dl className="stage-dates">
            <div><dt>예정 일시</dt><dd>{displayDate(stage.scheduledAt)}</dd></div>
            <div><dt>완료 일시</dt><dd>{displayDate(stage.completedAt)}</dd></div>
          </dl>
          <p className="text-block">{stage.memo || '메모가 없습니다.'}</p>
          <div className="button-row">
            <button type="button" className="secondary" onClick={() => {
              update.reset()
              setAdding(false)
              setEditingId(stage.id)
            }}>전형 단계 수정</button>
            <button type="button" className="danger" disabled={remove.isPending}
              onClick={() => handleDelete(stage)}>전형 단계 삭제</button>
          </div>
        </>}
      </li>)}
    </ol>}
    {deleteError && <p role="alert" className="form-error">{deleteError}</p>}
  </>

  if (embedded) return <div className="recruitment-stages document-recruitment-stages">{content}</div>
  return <section className="panel recruitment-stages" aria-labelledby="recruitment-stages-title">{content}</section>
}
