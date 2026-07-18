import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { getApiError } from '../../../api/errors'
import { stageStatusOptions } from '../labels'
import { recruitmentStageSchema, type RecruitmentStageFormValues } from '../schemas'
import type { RecruitmentStageInput } from '../types'

interface Props {
  initialValues?: RecruitmentStageFormValues
  defaultSequence?: number
  submitLabel: string
  error?: unknown
  pending?: boolean
  onSubmit: (input: RecruitmentStageInput) => Promise<void>
  onCancel: () => void
}

const emptyValues = (sequence: number): RecruitmentStageFormValues => ({
  name: '',
  sequence: String(sequence),
  scheduledAt: '',
  completedAt: '',
  status: 'PENDING',
  memo: '',
})

function toApiDate(value: string) {
  return value ? new Date(value).toISOString() : null
}

export function RecruitmentStageForm({
  initialValues,
  defaultSequence = 1,
  submitLabel,
  error,
  pending,
  onSubmit,
  onCancel,
}: Props) {
  const form = useForm<RecruitmentStageFormValues>({
    resolver: zodResolver(recruitmentStageSchema),
    defaultValues: initialValues ?? emptyValues(defaultSequence),
  })

  useEffect(() => {
    form.reset(initialValues ?? emptyValues(defaultSequence))
  }, [defaultSequence, form, initialValues])

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit({
        name: values.name.trim(),
        sequence: Number(values.sequence),
        scheduledAt: toApiDate(values.scheduledAt),
        completedAt: toApiDate(values.completedAt),
        status: values.status,
        memo: values.memo || null,
      })
    } catch (submitError) {
      getApiError(submitError)?.fieldErrors?.forEach(({ field, reason }) => {
        if (field in values) form.setError(field as keyof RecruitmentStageFormValues, { message: reason })
      })
    }
  })
  const apiError = getApiError(error)

  return <form className="domain-form stage-form" onSubmit={submit} noValidate>
    <label>단계명<input aria-label="단계명" maxLength={255} {...form.register('name')} /></label>
    {form.formState.errors.name && <p className="field-error">{form.formState.errors.name.message}</p>}
    <label>전형 순서<input aria-label="전형 순서" type="number" min={1} step={1} {...form.register('sequence')} /></label>
    {form.formState.errors.sequence && <p className="field-error">{form.formState.errors.sequence.message}</p>}
    <label>전형 상태<select aria-label="전형 상태" {...form.register('status')}>
      {stageStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select></label>
    <label>예정 일시<input aria-label="예정 일시" type="datetime-local" {...form.register('scheduledAt')} /></label>
    <label>완료 일시<input aria-label="완료 일시" type="datetime-local" {...form.register('completedAt')} /></label>
    <p className="field-help">예정 일시와 완료 일시는 비워 둘 수 있으며, 두 값의 선후 관계를 제한하지 않습니다.</p>
    <label>전형 메모<textarea aria-label="전형 메모" rows={4} {...form.register('memo')} /></label>
    {Boolean(error) && !apiError?.fieldErrors?.length && <p role="alert" className="form-error">
      {apiError?.message ?? '전형 단계 저장에 실패했습니다.'}
    </p>}
    <div className="button-row">
      <button disabled={pending}>{submitLabel}</button>
      <button type="button" className="secondary" onClick={onCancel}>취소</button>
    </div>
  </form>
}

export function toRecruitmentStageFormDate(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}
