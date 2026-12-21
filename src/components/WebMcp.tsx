import { useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'
import { publicPage, registerWebMcp } from '@/lib/webmcp-register'
import { submitGrave } from '@/server/graves'

export function WebMcp() {
  const enabled = useRouterState({ select: state => publicPage(state.location.pathname) })
  useEffect(() => {
    if (enabled) return registerWebMcp(window, submitGrave)
  }, [enabled])
  return null
}
