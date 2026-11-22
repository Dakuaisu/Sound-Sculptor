import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { moveStage, updateStage } from '@/lib/journey'

const SLIDER_DEFAULTS = {
  danceability: 50,
  energy: 50,
  loudness: 50,
  acousticness: 50,
  instrumentalness: 50,
  tempo: 50,
  liveness: 50,
}

let toastSeq = 0

const useStore = create(
  persist(
    (set, get) => ({
      // ---- Auth ----
      user: null,
      isAuthenticated: false,
      authReady: false,
      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setAuthReady: (v) => set({ authReady: v }),
      logout: () => set({ user: null, isAuthenticated: false }),

      // ---- Wizard ----
      selectedMoods: [],
      journeyMode: false,
      journeySliders: {},
      sliders: { ...SLIDER_DEFAULTS },
      setJourneyMode: (journeyMode) => set({ journeyMode }),
      setJourneySliders: (mood, sliders) => set((state) => ({ journeySliders: updateStage(state.journeySliders, mood, sliders) })),
      moveMood: (index, direction) => set((state) => ({ selectedMoods: moveStage(state.selectedMoods, index, direction) })),

      toggleMood: (mood) =>
        set((state) => ({
          selectedMoods: state.selectedMoods.includes(mood)
            ? state.selectedMoods.filter((m) => m !== mood)
            : [...state.selectedMoods, mood],
        })),

      setSlider: (key, value) =>
        set((state) => ({ sliders: { ...state.sliders, [key]: value } })),

      resetWizard: () =>
        set({ selectedMoods: [], journeyMode: false, journeySliders: {}, sliders: { ...SLIDER_DEFAULTS } }),

      // ---- Playlist result ----
      draft: null,
      setDraft: (draft) => set({ draft }),
      clearDraft: () => set({ draft: null }),
      playlist: null,
      setPlaylist: (playlist) => set({ playlist }),
      clearPlaylist: () => set({ playlist: null }),

      // ---- Loading ----
      loading: false,
      setLoading: (loading) => set({ loading }),

      // ---- Toasts ----
      toasts: [],
      addToast: ({ type = 'info', title, message, duration = 4500 }) => {
        const id = `${Date.now()}-${++toastSeq}`
        set((state) => ({ toasts: [...state.toasts, { id, type, title, message }] }))
        if (duration) setTimeout(() => get().dismissToast(id), duration)
        return id
      },
      dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

      // Back-compat: existing callers use setError(string)
      setError: (message) => {
        set({ loading: false })
        get().addToast({ type: 'danger', title: 'Something went wrong', message })
      },
    }),
    {
      name: 'sound-sculptor',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        selectedMoods: state.selectedMoods,
        journeyMode: state.journeyMode,
        journeySliders: state.journeySliders,
        sliders: state.sliders,
      }),
    }
  )
)

export default useStore
