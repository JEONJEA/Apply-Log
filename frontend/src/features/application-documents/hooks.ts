import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { deleteApplicationAsset, getApplicationDocument, listApplicationAssets, updateApplicationDocument, uploadApplicationAsset } from './api'
import type { ApplicationAsset, ApplicationDocumentContent } from './types'

export const applicationDocumentKeys = {
  all: ['application-documents'] as const,
  document: (id: string) => [...applicationDocumentKeys.all, 'document', id] as const,
  assets: (id: string) => [...applicationDocumentKeys.all, 'assets', id] as const,
}

export function useApplicationDocumentQuery(applicationId: string) {
  return useQuery({
    queryKey: applicationDocumentKeys.document(applicationId),
    queryFn: () => getApplicationDocument(applicationId),
    enabled: Boolean(applicationId),
    retry: false,
  })
}

export function useApplicationAssetsQuery(applicationId: string) {
  return useQuery({
    queryKey: applicationDocumentKeys.assets(applicationId),
    queryFn: () => listApplicationAssets(applicationId),
    enabled: Boolean(applicationId),
    retry: false,
  })
}

export function useUpdateApplicationDocumentMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: updateApplicationDocument,
    onSuccess: (document, variables) => {
      client.setQueryData(applicationDocumentKeys.document(variables.applicationId), document)
    },
  })
}

export function useUploadApplicationAssetMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: uploadApplicationAsset,
    onSuccess: (asset, variables) => {
      client.setQueryData<ApplicationAsset[]>(applicationDocumentKeys.assets(variables.applicationId), (current) => [asset, ...(current ?? [])])
    },
  })
}

export function useDeleteApplicationAssetMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ applicationId, assetId }: { applicationId: string; assetId: string }) => deleteApplicationAsset(applicationId, assetId),
    onSuccess: (_, variables) => client.invalidateQueries({ queryKey: applicationDocumentKeys.assets(variables.applicationId) }),
  })
}

export function createDocumentDraft(content?: ApplicationDocumentContent) {
  return content ?? {
    schemaVersion: 1 as const,
    sections: {
      COMPANY_NAME: [], COMPANY_INFO: [], APPLICATION_PERIOD: [], RECRUITMENT_STAGE: [],
      COVER_LETTER: [], JOB_POSTING: [], SUBMISSION: [],
    },
  }
}
