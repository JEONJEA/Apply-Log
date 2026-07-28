import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { applicationKeys } from '../applications/hooks'
import { companyKeys } from '../companies/hooks'
import { dashboardKeys } from '../dashboard/hooks'
import { jobPostingKeys } from '../job-postings/hooks'
import { listTrashCompanies, restoreTrashCompany } from './api'
import { trashKeys } from './keys'

export { trashKeys } from './keys'

export function useTrashCompaniesQuery() {
  return useQuery({ queryKey: trashKeys.companies(), queryFn: listTrashCompanies, retry: false })
}

export function useRestoreTrashCompanyMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: restoreTrashCompany, onSuccess: async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: trashKeys.all }),
      client.invalidateQueries({ queryKey: companyKeys.all }),
      client.invalidateQueries({ queryKey: jobPostingKeys.all }),
      client.invalidateQueries({ queryKey: applicationKeys.all }),
      client.invalidateQueries({ queryKey: dashboardKeys.all }),
    ])
  } })
}
