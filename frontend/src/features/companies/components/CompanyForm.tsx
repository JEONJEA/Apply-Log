import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { getApiError } from '../../../api/errors'
import { companySchema, type CompanyFormValues } from '../schemas'

interface Props {
  initialValues?: CompanyFormValues
  submitLabel: string
  error?: unknown
  pending?: boolean
  onSubmit: (values: CompanyFormValues) => Promise<void>
  onCancel?: () => void
}

export function CompanyForm({ initialValues, submitLabel, error, pending, onSubmit, onCancel }: Props) {
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    defaultValues: initialValues ?? { name: '', memo: '' },
  })
  useEffect(() => { if (initialValues) form.reset(initialValues) }, [form, initialValues])

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(values)
      if (!initialValues) form.reset()
    } catch (submitError) {
      getApiError(submitError)?.fieldErrors?.forEach(({ field, reason }) => {
        if (field === 'name' || field === 'memo') form.setError(field, { message: reason })
      })
    }
  })

  return <form className="domain-form" onSubmit={submit} noValidate>
    <label>기업명<input aria-label="기업명" {...form.register('name')} /></label>
    {form.formState.errors.name && <p className="field-error">{form.formState.errors.name.message}</p>}
    <label>메모<textarea aria-label="메모" rows={3} {...form.register('memo')} /></label>
    {form.formState.errors.memo && <p className="field-error">{form.formState.errors.memo.message}</p>}
    {Boolean(error) && !getApiError(error)?.fieldErrors?.length && <p role="alert" className="form-error">{getApiError(error)?.message ?? '기업 저장에 실패했습니다.'}</p>}
    <div className="button-row"><button disabled={pending}>{submitLabel}</button>{onCancel && <button type="button" className="secondary" onClick={onCancel}>취소</button>}</div>
  </form>
}
