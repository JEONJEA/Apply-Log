import { useQuery } from '@tanstack/react-query'

import { getHealth } from '../api/health'

export function HomePage() {
  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: getHealth,
    retry: false,
  })

  let connectionStatus = '확인 중'
  if (healthQuery.isSuccess) {
    connectionStatus = '연결됨'
  } else if (healthQuery.isError) {
    connectionStatus = '연결 실패'
  }

  return (
    <section className="home-card">
      <h1>ApplyLog</h1>
      <p>취업 지원 관리 서비스</p>
      <p role="status">Backend 연결 상태: {connectionStatus}</p>
    </section>
  )
}
