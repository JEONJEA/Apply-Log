import type { ReactNode } from 'react'

export function WorkspaceSection({ title, children, open = false, disabled = false }: {
  title: string
  children: ReactNode
  open?: boolean
  disabled?: boolean
}) {
  return <details className="workspace-accordion panel" open={open && !disabled}>
    <summary aria-disabled={disabled}>{title}{disabled && <span className="muted"> · 기본 정보 저장 후 사용 가능</span>}</summary>
    {!disabled && <div className="workspace-accordion-content">{children}</div>}
  </details>
}
