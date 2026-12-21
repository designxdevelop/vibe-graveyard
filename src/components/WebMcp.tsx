import { useRouterState } from '@tanstack/react-router'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { publicPage, registerWebMcp } from '@/lib/webmcp-register'
import { submitGrave } from '@/server/graves'

const WebMcpReady = createContext<boolean | null>(null)

export function useWebMcpReady() {
  return useContext(WebMcpReady)
}

export function WebMcp({ children }: { children: ReactNode }) {
  const enabled = useRouterState({ select: state => publicPage(state.location.pathname) })
  const [ready, setReady] = useState<boolean | null>(null)
  useEffect(() => {
    if (enabled) return registerWebMcp(window, submitGrave, setReady)
    setReady(null)
  }, [enabled])
  return <WebMcpReady.Provider value={ready}>{children}</WebMcpReady.Provider>
}
