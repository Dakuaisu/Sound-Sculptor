import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { moveStage } from '../lib/journey.js'

const DRAFT_STORAGE_KEY = 'sound-sculptor-draft'

function restoreDraft() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_STORAGE_KEY))
    if (saved?.draft) return { draft: saved.draft, resumeDraft: saved.resumeDraft === true }
  } catch {
    // Storage may be unavailable in this browser; the in-memory draft still works.
  }
  return { draft: null, resumeDraft: false }
}

let toastSeq = 0

const useStore = create(
  persist(
    (set, get) => ({
      // ---- Auth ----
      user: null,
      isAuthenticated: false,
      authReady: false,
      authError: null,
      authVersion: 0,
      reconnectRequired: false,
      setUser: (user) => set({ user, isAuthenticated: !!user, authError: null }),
      setAuthReady: (v) => set({ authReady: v }),
      setAuthError: (authError) => set({ authError }),
      logout: () => set((state) => ({
        user: null, isAuthenticated: false, authReady: true, authError: null,
        authVersion: state.authVersion + 1, reconnectRequired: false,
        draft: null, resumeDraft: false, draftVersion: state.draftVersion + 1, playlist: null,
      })),
      requireReconnect: () => set((state) => ({
        user: null,
        isAuthenticated: false,
        authError: null,
        reconnectRequired: true,
        resumeDraft: !!state.draft,
      })),
      acknowledgeReconnect: () => set({ reconnectRequired: false }),
      acknowledgeDraftResume: () => set({ resumeDraft: false }),

      // ---- Wizard ----
      selectedMoods: [],
      journeyMode: false,
      setJourneyMode: (journeyMode) => set({ journeyMode }),
      moveMood: (index, direction) => set((state) => ({ selectedMoods: moveStage(state.selectedMoods, index, direction) })),

      toggleMood: (mood) =>
        set((state) => ({
          selectedMoods: state.selectedMoods.includes(mood)
            ? state.selectedMoods.filter((m) => m !== mood)
            : [...state.selectedMoods, mood],
        })),

      // ---- Playlist result ----
      ...restoreDraft(),
      draftVersion: 0,
      startDraft: (draft) => set((state) => ({ draft, resumeDraft: false, draftVersion: state.draftVersion + 1 })),
      setDraft: (draft) => set({ draft }),
      playlist: null,
      // Kept here, not in the page, so leaving and returning mid-save cannot start a second one.
      savingVersion: null,
      beginSave: (version) => {
        if (get().savingVersion === version) return false
        set({ savingVersion: version })
        return true
      },
      endSave: (version) => set((state) => (state.savingVersion === version ? { savingVersion: null } : {})),
      completeSave: (version, savedDraft, playlist) => {
        // The save can finish after another draft has been generated.
        if (get().draftVersion !== version) return false
        const unchanged = get().draft === savedDraft
        set({
          playlist: { ...savedDraft, ...playlist, playlist_name: savedDraft.playlist_name.trim(), total_matched: savedDraft.tracks.length },
          ...(unchanged ? { draft: null, resumeDraft: false, draftVersion: version + 1 } : {}),
        })
        return unchanged
      },
      startOver: () => set((state) => ({
        selectedMoods: [], journeyMode: false, draft: null, resumeDraft: false,
        draftVersion: state.draftVersion + 1, playlist: null,
      })),

      // ---- Toasts ----
      toasts: [],
      addToast: ({ type = 'info', title, message, duration = 4500 }) => {
        const id = `${Date.now()}-${++toastSeq}`
        set((state) => ({ toasts: [...state.toasts, { id, type, title, message }] }))
        if (duration) setTimeout(() => get().dismissToast(id), duration)
        return id
      },
      dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

      setError: (message) => get().addToast({ type: 'danger', title: 'Something went wrong', message }),
    }),
    {
      name: 'sound-sculptor',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        selectedMoods: state.selectedMoods,
        journeyMode: state.journeyMode,
      }),
      // Ignore unwritten slider state left by older builds.
      merge: (stored, initial) => ({
        ...initial,
        selectedMoods: stored?.selectedMoods ?? initial.selectedMoods,
        journeyMode: stored?.journeyMode ?? initial.journeyMode,
      }),
    }
  )
)

// Unlike wizard preferences, a draft belongs only to this tab. Keep it across OAuth redirects.
useStore.subscribe(({ draft, resumeDraft }, previous) => {
  if (draft === previous.draft && resumeDraft === previous.resumeDraft) return
  try {
    if (draft) sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ draft, resumeDraft }))
    else sessionStorage.removeItem(DRAFT_STORAGE_KEY)
  } catch {
    // A blocked or full storage must not break editing or saving in the current page.
  }
})

export default useStore
