import { apiClient } from '../../api/client'
import type { RecruitmentStage, RecruitmentStageInput, RecruitmentStageUpdateInput } from './types'

const stagesPath = (applicationId: string) => `/applications/${applicationId}/stages`

export async function listRecruitmentStages(applicationId: string) {
  const { data } = await apiClient.get<RecruitmentStage[]>(stagesPath(applicationId))
  return data
}

export async function getRecruitmentStage(applicationId: string, stageId: string) {
  const { data } = await apiClient.get<RecruitmentStage>(`${stagesPath(applicationId)}/${stageId}`)
  return data
}

export async function createRecruitmentStage({ applicationId, input }: {
  applicationId: string
  input: RecruitmentStageInput
}) {
  const { data } = await apiClient.post<RecruitmentStage>(stagesPath(applicationId), input)
  return data
}

export async function updateRecruitmentStage({ applicationId, stageId, input }: {
  applicationId: string
  stageId: string
  input: RecruitmentStageUpdateInput
}) {
  const { data } = await apiClient.patch<RecruitmentStage>(`${stagesPath(applicationId)}/${stageId}`, input)
  return data
}

export async function deleteRecruitmentStage({ applicationId, stageId }: {
  applicationId: string
  stageId: string
}) {
  await apiClient.delete(`${stagesPath(applicationId)}/${stageId}`)
}
