import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import api from '@/services/api'
import FEATURE_RANGES from '@/lib/featureRanges.json'
import { generateManualDraft } from '@/lib/manualGeneration'
import useStore from '@/stores/useStore'

export default function useManualGeneration() {
  const navigate = useNavigate()
  const location = useLocation()
  const [submitting, setSubmitting] = useState(false)
  const request = useRef(0)

  useEffect(() => {
    setSubmitting(false)
    return () => { request.current += 1 }
  }, [location.key])

  async function generate(settings, preserveName = false) {
    const id = ++request.current
    const { draft: originalDraft, authVersion } = useStore.getState()
    const path = window.location.pathname
    const isCurrent = () => id === request.current && window.location.pathname === path && useStore.getState().authVersion === authVersion
    setSubmitting(true)
    try {
      const draft = await generateManualDraft(settings, api, FEATURE_RANGES)
      if (!isCurrent()) return
      if (useStore.getState().draft !== originalDraft) {
        useStore.getState().setError('Your draft changed while the preview was being prepared. Please try again.')
        return
      }
      if (preserveName && originalDraft?.source === 'manual') draft.playlist_name = originalDraft.playlist_name
      useStore.getState().startDraft(draft)
      navigate('/draft')
    } catch (error) {
      if (isCurrent()) useStore.getState().setError(error.message)
    } finally {
      if (isCurrent()) setSubmitting(false)
    }
  }

  return { generate, submitting }
}
