import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createInquiry,
  getAdminInquiry,
  getAdminInquiryMessages,
  getInquiry,
  getInquiryMessages,
  listAdminInquiries,
  listInquiries,
  sendAdminInquiryMessage,
  sendInquiryMessage,
  updateAdminInquiryStatus,
} from './api'
import type { AdminInquiry, Inquiry, InquiryListParams, InquiryMessagePage } from './types'

export const inquiryKeys = {
  all: ['inquiries'] as const,
  lists: () => [...inquiryKeys.all, 'list'] as const,
  list: (params: InquiryListParams) => [...inquiryKeys.lists(), params] as const,
  detail: (id: string) => [...inquiryKeys.all, 'detail', id] as const,
  messages: (id: string, admin: boolean) => [...inquiryKeys.all, 'messages', admin ? 'admin' : 'user', id] as const,
  admin: () => [...inquiryKeys.all, 'admin'] as const,
  adminLists: () => [...inquiryKeys.admin(), 'list'] as const,
  adminList: (params: InquiryListParams) => [...inquiryKeys.adminLists(), params] as const,
  adminDetail: (id: string) => [...inquiryKeys.admin(), 'detail', id] as const,
}

function mergeMessages(current: InquiryMessagePage | undefined, incoming: InquiryMessagePage, prepend = false) {
  if (!current) return incoming
  const messages = new Map(current.content.map((message) => [message.id, message]))
  incoming.content.forEach((message) => messages.set(message.id, message))
  const content = [...messages.values()].sort((left, right) => {
    const dateOrder = left.createdAt.localeCompare(right.createdAt)
    return dateOrder || left.id.localeCompare(right.id)
  })
  return {
    content,
    hasPrevious: prepend ? incoming.hasPrevious : current.hasPrevious || incoming.hasPrevious,
    hasNext: prepend ? current.hasNext : incoming.hasNext,
    oldestId: content[0]?.id ?? null,
    newestId: content.at(-1)?.id ?? null,
  }
}

export function useInquiriesQuery(params: InquiryListParams) {
  return useQuery({ queryKey: inquiryKeys.list(params), queryFn: () => listInquiries(params) })
}

export function useInquiryQuery(id: string) {
  return useQuery({ queryKey: inquiryKeys.detail(id), queryFn: () => getInquiry(id), enabled: Boolean(id), retry: false })
}

export function useAdminInquiriesQuery(params: InquiryListParams, enabled = true) {
  return useQuery({ queryKey: inquiryKeys.adminList(params), queryFn: () => listAdminInquiries(params), enabled })
}

export function useAdminInquiryQuery(id: string) {
  return useQuery({ queryKey: inquiryKeys.adminDetail(id), queryFn: () => getAdminInquiry(id), enabled: Boolean(id), retry: false })
}

export function useInquiryMessagesQuery(id: string, admin = false, enabled = true) {
  const client = useQueryClient()
  const key = inquiryKeys.messages(id, admin)
  return useQuery({
    queryKey: key,
    enabled: enabled && Boolean(id),
    queryFn: () => {
      const current = client.getQueryData<InquiryMessagePage>(key)
      const params = current?.newestId ? { afterId: current.newestId, limit: 50 } : { limit: 50 }
      const background = Boolean(current?.newestId)
      const request = admin ? getAdminInquiryMessages(id, params, background) : getInquiryMessages(id, params, background)
      return request.then((incoming) => mergeMessages(current, incoming))
    },
    refetchInterval: enabled ? 5000 : false,
    retry: false,
  })
}

export function useLoadPreviousInquiryMessagesMutation(id: string, admin = false) {
  const client = useQueryClient()
  const key = inquiryKeys.messages(id, admin)
  return useMutation({
    mutationFn: (beforeId: string) => admin
      ? getAdminInquiryMessages(id, { beforeId, limit: 50 })
      : getInquiryMessages(id, { beforeId, limit: 50 }),
    onSuccess: (data) => {
      const current = client.getQueryData<InquiryMessagePage>(key)
      client.setQueryData(key, mergeMessages(current, data, true))
    },
  })
}

export function useCreateInquiryMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: createInquiry,
    onSuccess: () => client.invalidateQueries({ queryKey: inquiryKeys.lists() }),
  })
}

export function useSendInquiryMessageMutation(admin = false) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ inquiryId, content }: { inquiryId: string; content: string }) => admin
      ? sendAdminInquiryMessage(inquiryId, content)
      : sendInquiryMessage(inquiryId, content),
    onSuccess: (_, variables) => {
      client.invalidateQueries({ queryKey: inquiryKeys.messages(variables.inquiryId, admin) })
      client.invalidateQueries({ queryKey: admin ? inquiryKeys.adminDetail(variables.inquiryId) : inquiryKeys.detail(variables.inquiryId) })
      client.invalidateQueries({ queryKey: admin ? inquiryKeys.adminLists() : inquiryKeys.lists() })
    },
  })
}

export function useUpdateAdminInquiryStatusMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ inquiryId, status }: { inquiryId: string; status: Exclude<AdminInquiry['status'], 'ANSWERED'> }) => updateAdminInquiryStatus(inquiryId, status),
    onSuccess: (inquiry) => {
      client.setQueryData(inquiryKeys.adminDetail(inquiry.id), inquiry)
      client.invalidateQueries({ queryKey: inquiryKeys.adminLists() })
    },
  })
}
