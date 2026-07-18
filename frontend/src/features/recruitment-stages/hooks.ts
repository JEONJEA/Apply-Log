import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createRecruitmentStage,
  deleteRecruitmentStage,
  listRecruitmentStages,
  updateRecruitmentStage,
} from './api'

export const recruitmentStageKeys = {
  all: ['recruitment-stages'] as const,
  list: (applicationId: string) => [...recruitmentStageKeys.all, 'list', applicationId] as const,
  detail: (applicationId: string, stageId: string) =>
    [...recruitmentStageKeys.all, 'detail', applicationId, stageId] as const,
}

export function useRecruitmentStagesQuery(applicationId: string) {
  return useQuery({
    queryKey: recruitmentStageKeys.list(applicationId),
    queryFn: () => listRecruitmentStages(applicationId),
    enabled: Boolean(applicationId),
    retry: false,
  })
}

export function useCreateRecruitmentStageMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: createRecruitmentStage,
    onSuccess: (_, variables) => client.invalidateQueries({
      queryKey: recruitmentStageKeys.list(variables.applicationId),
    }),
  })
}

export function useUpdateRecruitmentStageMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: updateRecruitmentStage,
    onSuccess: (stage) => {
      client.setQueryData(recruitmentStageKeys.detail(stage.applicationId, stage.id), stage)
      return client.invalidateQueries({ queryKey: recruitmentStageKeys.list(stage.applicationId) })
    },
  })
}

export function useDeleteRecruitmentStageMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: deleteRecruitmentStage,
    onSuccess: (_, variables) => {
      client.removeQueries({ queryKey: recruitmentStageKeys.detail(variables.applicationId, variables.stageId) })
      return client.invalidateQueries({ queryKey: recruitmentStageKeys.list(variables.applicationId) })
    },
  })
}
