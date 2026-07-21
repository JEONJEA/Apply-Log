import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { getApiError } from '../../../api/errors'
import { applicationHalfOptions, applicationStatusOptions, employmentTypeOptions } from '../labels'
import { applicationSchema, type ApplicationFormValues } from '../schemas'
import type { ApplicationCreateInput } from '../types'

interface Props {
  initialValues?: ApplicationFormValues
  jobPostingName?: string
  submitLabel: string
  error?: unknown
  pending?: boolean
  onSubmit: (input: Omit<ApplicationCreateInput, 'jobPostingId'>) => Promise<void>
  secondarySubmitLabel?: string
  onSecondarySubmit?: (input: Omit<ApplicationCreateInput, 'jobPostingId'>) => Promise<void>
  onCancel?: () => void
}

const defaultValues: ApplicationFormValues = {
  jobPostingId: '', applicationYear: '', half: '',
  employmentType: '', appliedAt: '', status: '', memo: '',
}

function toApiDate(value: string) { return value ? new Date(value).toISOString() : null }

export function ApplicationForm({ initialValues, jobPostingName, submitLabel, secondarySubmitLabel,
  error, pending, onSubmit, onSecondarySubmit, onCancel }: Props) {
  const form = useForm<ApplicationFormValues>({ resolver: zodResolver(applicationSchema), defaultValues: initialValues ?? defaultValues })
  useEffect(() => { if (initialValues) form.reset(initialValues) }, [form, initialValues])

  const submit = form.handleSubmit(async (values, event) => {
    try {
      const input = {
        applicationYear: values.applicationYear ? Number(values.applicationYear) : null,
        half: values.half || null,
        employmentType: values.employmentType || null, appliedAt: toApiDate(values.appliedAt),
        status: values.status || null, memo: values.memo || null,
      }
      const submitter = (event?.nativeEvent as SubmitEvent | undefined)?.submitter as HTMLButtonElement | null
      await (submitter?.value === 'all' && onSecondarySubmit ? onSecondarySubmit(input) : onSubmit(input))
    } catch (submitError) {
      getApiError(submitError)?.fieldErrors?.forEach(({ field, reason }) => {
        if (field in values) form.setError(field as keyof ApplicationFormValues, { message: reason })
      })
    }
  })
  const apiError = getApiError(error)

  return <form className="domain-form" onSubmit={submit} noValidate>
    {jobPostingName && <p><strong>채용공고</strong> {jobPostingName}</p>}
    <label>지원 연도<input aria-label="지원 연도" inputMode="numeric" maxLength={4} {...form.register('applicationYear')} /></label>
    {form.formState.errors.applicationYear && <p className="field-error">{form.formState.errors.applicationYear.message}</p>}
    <label>반기<select aria-label="반기" {...form.register('half')}><option value="">미입력</option>{applicationHalfOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
    <label>고용 형태<select aria-label="고용 형태" {...form.register('employmentType')}><option value="">미입력</option>{employmentTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
    <label>실제 지원 일시<input aria-label="실제 지원 일시" type="datetime-local" {...form.register('appliedAt')} /></label>
    <p className="field-help">지원하지 않았거나 정확한 시각을 모르면 비워 둘 수 있습니다.</p>
    <label>지원 상태<select aria-label="지원 상태" {...form.register('status')}><option value="">미입력</option>{applicationStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
    <label>메모<textarea aria-label="메모" rows={6} {...form.register('memo')} /></label>
    {Boolean(error) && !apiError?.fieldErrors?.length && <p role="alert" className="form-error">{apiError?.message ?? '지원 기록 저장에 실패했습니다.'}</p>}
    <div className="button-row"><button value="base" disabled={pending}>{submitLabel}</button>
      {secondarySubmitLabel && <button value="all" disabled={pending}>{secondarySubmitLabel}</button>}
      {onCancel && <button type="button" className="secondary" onClick={onCancel}>취소</button>}</div>
  </form>
}

export function toApplicationFormDate(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}
