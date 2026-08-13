import { useCallback, useEffect, useState } from 'react'

type DisclosureStates = Record<string, boolean>

const storagePrefix = 'applylog:ui:disclosure:'

function readStates(key: string): DisclosureStates {
  if (typeof window === 'undefined') return {}
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(`${storagePrefix}${key}`) ?? '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    return Object.fromEntries(Object.entries(value).filter(([, open]) => typeof open === 'boolean'))
  } catch {
    return {}
  }
}

function writeStates(key: string, states: DisclosureStates) {
  try {
    window.sessionStorage.setItem(`${storagePrefix}${key}`, JSON.stringify(states))
  } catch {
    // 접힘 상태는 보조 UI 상태이므로 저장소 사용 불가 시 기본 동작을 유지한다.
  }
}

export function usePersistentDisclosure(key: string) {
  const [states, setStates] = useState<DisclosureStates>(() => readStates(key))

  useEffect(() => {
    setStates(readStates(key))
  }, [key])

  useEffect(() => {
    writeStates(key, states)
  }, [key, states])

  const isOpen = useCallback((id: string, defaultOpen = true) => states[id] ?? defaultOpen, [states])
  const setOpen = useCallback((id: string, open: boolean) => {
    setStates((current) => {
      const next = { ...current, [id]: open }
      writeStates(key, next)
      return next
    })
  }, [key])

  return { isOpen, setOpen }
}
