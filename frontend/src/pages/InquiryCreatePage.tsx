import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'

import { getApiError } from '../api/errors'
import { useCreateInquiryMutation } from '../features/inquiries/hooks'
import { inquirySchema, type InquiryFormValues } from '../features/inquiries/schemas'

export function InquiryCreatePage() {
  const navigate = useNavigate()
  const create = useCreateInquiryMutation()
  const form = useForm<InquiryFormValues>({ resolver: zodResolver(inquirySchema), defaultValues: { title: '', content: '' } })
  const apiError = getApiError(create.error)

  const submit = form.handleSubmit(async (values) => {
    const inquiry = await create.mutateAsync(values)
    navigate(`/inquiries/${inquiry.id}`)
  })

  return <section className="workspace-page narrow-workspace inquiry-page">
    <header className="page-heading"><div><h1>문의하기</h1><p>서비스 이용 중 궁금한 점이나 불편한 점을 남겨 주세요.</p></div><Link className="secondary button-like" to="/inquiries">문의 내역</Link></header>
    <form className="panel domain-form" onSubmit={(event) => { void submit(event) }}>
      <label>문의 제목<input maxLength={100} {...form.register('title')} /></label>
      {form.formState.errors.title && <p role="alert" className="field-error">{form.formState.errors.title.message}</p>}
      <label>문의 내용<textarea rows={12} maxLength={5000} {...form.register('content')} /></label>
      {form.formState.errors.content && <p role="alert" className="field-error">{form.formState.errors.content.message}</p>}
      {apiError && !apiError.fieldErrors.length && <p role="alert" className="form-error">{apiError.message}</p>}
      <div className="button-row"><button type="submit" disabled={create.isPending}>{create.isPending ? '등록 중…' : '문의 등록'}</button><Link className="secondary button-like" to="/inquiries">취소</Link></div>
    </form>
  </section>
}
