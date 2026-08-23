import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import { getApiError } from '../../../api/errors'
import {
  useInquiryMessagesQuery,
  useLoadPreviousInquiryMessagesMutation,
  useSendInquiryMessageMutation,
} from '../hooks'
import { inquiryMessageSchema, type InquiryMessageFormValues } from '../schemas'
import type { InquiryStatus } from '../types'

interface InquiryChatProps {
  inquiryId: string
  status: InquiryStatus
  admin?: boolean
}

export function InquiryChat({ inquiryId, status, admin = false }: InquiryChatProps) {
  const messages = useInquiryMessagesQuery(inquiryId, admin)
  const loadPrevious = useLoadPreviousInquiryMessagesMutation(inquiryId, admin)
  const send = useSendInquiryMessageMutation(admin)
  const form = useForm<InquiryMessageFormValues>({ resolver: zodResolver(inquiryMessageSchema), defaultValues: { content: '' } })
  const apiError = getApiError(send.error)
  const isResolved = status === 'RESOLVED'

  const submit = form.handleSubmit(async (values) => {
    await send.mutateAsync({ inquiryId, content: values.content })
    form.reset()
  })

  return <section className="inquiry-chat panel" aria-label="문의 대화">
    <div className="inquiry-chat-heading">
      <div><h2>대화 내역</h2><p className="muted">새 메시지는 5초마다 확인합니다.</p></div>
      {messages.isFetching && !messages.isPending && <span className="muted">새 메시지 확인 중…</span>}
    </div>
    {messages.isPending && <p role="status">대화 내역을 불러오는 중입니다.</p>}
    {messages.isError && <p role="alert">{getApiError(messages.error)?.message ?? '대화 내역을 불러오지 못했습니다.'}</p>}
    {messages.data?.hasPrevious && <button
      type="button"
      className="secondary inquiry-previous-button"
      disabled={loadPrevious.isPending || !messages.data.oldestId}
      onClick={() => messages.data?.oldestId && loadPrevious.mutate(messages.data.oldestId)}
    >{loadPrevious.isPending ? '불러오는 중…' : '이전 대화 불러오기'}</button>}
    {loadPrevious.isError && <p role="alert" className="form-error">{getApiError(loadPrevious.error)?.message ?? '이전 대화를 불러오지 못했습니다.'}</p>}
    <div className="inquiry-message-list" aria-live="polite">
      {messages.data?.content.length === 0 && <p className="empty-state">아직 대화 메시지가 없습니다.</p>}
      {messages.data?.content.map((message) => {
        const mine = admin ? message.senderRole === 'ADMIN' : message.senderRole === 'USER'
        return <article className={`inquiry-message ${mine ? 'mine' : 'theirs'}`} key={message.id}>
          <div className="inquiry-message-meta"><strong>{message.senderRole === 'ADMIN' ? '관리자' : '나'}</strong><time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString('ko-KR')}</time></div>
          <p className="text-block">{message.content}</p>
        </article>
      })}
    </div>
    {isResolved
      ? <p className="inquiry-resolved-notice">해결된 문의입니다. 추가 문의가 있으면 새 문의를 작성해 주세요.</p>
      : <form className="inquiry-message-form" onSubmit={(event) => { void submit(event) }}>
        <label>메시지<textarea rows={4} maxLength={5000} {...form.register('content')} disabled={send.isPending} /></label>
        {form.formState.errors.content && <p role="alert" className="field-error">{form.formState.errors.content.message}</p>}
        {apiError && !apiError.fieldErrors.length && <p role="alert" className="form-error">{apiError.message}</p>}
        <div className="button-row"><button type="submit" disabled={send.isPending}>{send.isPending ? '전송 중…' : admin ? '답변 보내기' : '메시지 보내기'}</button></div>
      </form>}
  </section>
}
