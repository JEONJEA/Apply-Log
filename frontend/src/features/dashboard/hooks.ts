import { useQuery } from '@tanstack/react-query'
import { getDashboard } from './api'

export const dashboardKeys = {
  all: ['dashboard'] as const,
  detail: () => [...dashboardKeys.all, 'detail'] as const,
}

export function useDashboardQuery() {
  return useQuery({ queryKey: dashboardKeys.detail(), queryFn: getDashboard })
}
