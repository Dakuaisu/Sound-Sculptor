import { useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Shuffle } from 'lucide-react'
import Button from '@/components/ui/Button'
import Chip from '@/components/ui/Chip'
import Landscape from '@/components/Landscape'
import { GenerationLoader } from '@/components/ui/Loader'
import useStore from '@/stores/useStore'
import api from '@/services/api'
import { isCurrentGeneration, shouldSubmitPrompt } from '@/lib/aiPrompt'
import { SCENES } from '@/lib/scenes'

const SUGGESTIONS = [
  'Chill lo-fi beats for coding at 2am',
  'Road trip anthems for the open highway',
  'Late night jazz with a glass of wine',
  'Morning coffee acoustic, soft and warm',
  'High-energy workout power mix',
  '90s nostalgia, windows down',
  'Dark academia study focus',
  'Sunset beach party, golden hour',
  'Dreamy shoegaze to disappear into',
  'Heartbreak anthems for the drive home',
]

export default function AiStep() {
  const navigate = useNavigate()
  const { startDraft, setError } = useStore()
  const [prompt, setPrompt] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const pending = useRef(null)

  useLayoutEffect(() => () => {
    pending.current?.abort()
    pending.current = null
  }, [])

  const shown = SUGGESTIONS.slice(0, 5)

  function surprise() {
    const pool = SUGGESTIONS.filter((s) => s !== prompt)
    setPrompt(pool[Math.floor(Math.random() * pool.length)])
  }

  async function handleSubmit() {
    const value = prompt.trim()
    if (!value || pending.current) return
    const request = new AbortController()
    const path = window.location.pathname
    const { authVersion } = useStore.getState()
    const isCurrent = () => isCurrentGeneration(request, pending.current, path, window.location.pathname) && useStore.getState().authVersion === authVersion
    pending.current = request
    setSubmitting(true)
    try {
      const result = await api.generateAiPlaylist(value, request.signal)
      if (!isCurrent()) return
      startDraft({ ...result, source: 'ai' })
      navigate('/draft')
    } catch (err) {
      if (isCurrent() && err.status !== 401) setError(err.message)
    } finally {
      if (isCurrent()) setSubmitting(false)
      if (pending.current === request) pending.current = null
    }
  }

  if (submitting) {
    return <GenerationLoader title="Building your draft…" message={`“${prompt.trim()}”`} scene={SCENES.Reflective} />
  }

  return (
    <div className="relative flex flex-1 flex-col">
      <Landscape scene={SCENES.Calm} className="absolute inset-0" />
      <div className="relative mx-auto w-full max-w-measure px-5 pb-24 pt-8 sm:px-6 md:pt-12">
        <button onClick={() => navigate('/choice')} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-pill px-2 text-body-sm font-medium text-text-1">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <h1 className="mt-4 text-h1 text-text-1">What’s the moment?</h1>
        <p className="mt-3 text-body-lg text-text-1">A feeling, a place, something you’re doing. Details help.</p>

        <div className="mt-8 rounded-xl bg-surface-1 p-5 shadow-e3 sm:p-6">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (shouldSubmitPrompt(e)) {
                e.preventDefault()
                handleSubmit()
              }
            }}
            rows={3}
            maxLength={500}
            autoFocus
            placeholder="Warm acoustic songs for a rainy train ride"
            aria-label="Describe the playlist you want"
            className="field resize-none text-body-lg"
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="tnum text-caption text-text-3">{prompt.length}/500</span>
            <Button onClick={handleSubmit} disabled={!prompt.trim()}>Generate draft</Button>
          </div>
          <div className="mt-6 border-t border-line pt-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-body-sm font-semibold text-text-1">Need an idea?</p>
              <Button size="sm" variant="ghost" onClick={surprise}><Shuffle className="h-4 w-4" /> Surprise me</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {shown.map((s) => <Chip key={s} selected={prompt === s} onClick={() => setPrompt(s)}>{s}</Chip>)}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
