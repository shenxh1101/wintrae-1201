import { create } from 'zustand'
import type { Exhibition, Exhibit, RouteItem, WindowType } from './types'

const generateId = () => Math.random().toString(36).substr(2, 9)

const createSampleExhibition = (): Exhibition => {
  const id = generateId()
  return {
    id,
    name: '新展览',
    description: '点击编辑展览描述...',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    exhibits: [],
    route: [],
  }
}

interface Store {
  exhibitions: Exhibition[]
  currentExhibitionId: string | null
  currentWindow: WindowType
  selectedExhibitId: string | null
  isPlaying: boolean
  currentPlayIndex: number

  setCurrentWindow: (window: WindowType) => void
  setCurrentExhibition: (id: string | null) => void
  setSelectedExhibit: (id: string | null) => void
  setPlaying: (playing: boolean) => void
  setCurrentPlayIndex: (index: number) => void

  createExhibition: () => string
  duplicateExhibition: (id: string) => string
  deleteExhibition: (id: string) => void
  updateExhibition: (id: string, updates: Partial<Exhibition>) => void
  loadExhibition: (data: Exhibition) => void
  getCurrentExhibition: () => Exhibition | null

  addExhibit: (exhibitionId: string) => string
  updateExhibit: (exhibitionId: string, exhibitId: string, updates: Partial<Exhibit>) => void
  deleteExhibit: (exhibitionId: string, exhibitId: string) => void

  addRouteItem: (exhibitionId: string, exhibitId: string) => void
  updateRoute: (exhibitionId: string, route: RouteItem[]) => void
  removeRouteItem: (exhibitionId: string, routeItemId: string) => void
  reorderRoute: (exhibitionId: string, fromIndex: number, toIndex: number) => void
}

export const useStore = create<Store>((set, get) => ({
  exhibitions: [createSampleExhibition()],
  currentExhibitionId: null,
  currentWindow: 'overview',
  selectedExhibitId: null,
  isPlaying: false,
  currentPlayIndex: 0,

  setCurrentWindow: (window) => set({ currentWindow: window }),
  setCurrentExhibition: (id) => set({ currentExhibitionId: id }),
  setSelectedExhibit: (id) => set({ selectedExhibitId: id }),
  setPlaying: (playing) => set({ isPlaying: playing }),
  setCurrentPlayIndex: (index) => set({ currentPlayIndex: index }),

  createExhibition: () => {
    const newExhibition = createSampleExhibition()
    set((state) => ({
      exhibitions: [...state.exhibitions, newExhibition],
      currentExhibitionId: newExhibition.id,
    }))
    return newExhibition.id
  },

  duplicateExhibition: (id) => {
    const original = get().exhibitions.find((e) => e.id === id)
    if (!original) return ''

    const newId = generateId()
    const newExhibition: Exhibition = {
      ...original,
      id: newId,
      name: original.name + ' (副本)',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      exhibits: original.exhibits.map((e) => ({ ...e, id: generateId() })),
      route: original.route.map((r) => ({ ...r, id: generateId() })),
    }

    set((state) => ({
      exhibitions: [...state.exhibitions, newExhibition],
    }))
    return newId
  },

  deleteExhibition: (id) => {
    set((state) => ({
      exhibitions: state.exhibitions.filter((e) => e.id !== id),
      currentExhibitionId: state.currentExhibitionId === id ? null : state.currentExhibitionId,
    }))
  },

  updateExhibition: (id, updates) => {
    set((state) => ({
      exhibitions: state.exhibitions.map((e) =>
        e.id === id ? { ...e, ...updates, updatedAt: new Date().toISOString() } : e
      ),
    }))
  },

  loadExhibition: (data) => {
    const newId = generateId()
    const exhibition: Exhibition = {
      ...data,
      id: newId,
      updatedAt: new Date().toISOString(),
    }
    set((state) => ({
      exhibitions: [...state.exhibitions, exhibition],
      currentExhibitionId: newId,
    }))
  },

  getCurrentExhibition: () => {
    const { exhibitions, currentExhibitionId } = get()
    return exhibitions.find((e) => e.id === currentExhibitionId) || null
  },

  addExhibit: (exhibitionId) => {
    const exhibitId = generateId()
    const newExhibit: Exhibit = {
      id: exhibitId,
      code: '',
      title: '新展品',
      description: '',
      hall: '未分配',
      duration: 3,
      scripts: {},
      isKeyExhibit: false,
    }

    set((state) => ({
      exhibitions: state.exhibitions.map((e) =>
        e.id === exhibitionId
          ? {
              ...e,
              exhibits: [...e.exhibits, newExhibit],
              updatedAt: new Date().toISOString(),
            }
          : e
      ),
      selectedExhibitId: exhibitId,
    }))
    return exhibitId
  },

  updateExhibit: (exhibitionId, exhibitId, updates) => {
    set((state) => ({
      exhibitions: state.exhibitions.map((e) =>
        e.id === exhibitionId
          ? {
              ...e,
              exhibits: e.exhibits.map((ex) =>
                ex.id === exhibitId ? { ...ex, ...updates } : ex
              ),
              updatedAt: new Date().toISOString(),
            }
          : e
      ),
    }))
  },

  deleteExhibit: (exhibitionId, exhibitId) => {
    set((state) => ({
      exhibitions: state.exhibitions.map((e) =>
        e.id === exhibitionId
          ? {
              ...e,
              exhibits: e.exhibits.filter((ex) => ex.id !== exhibitId),
              route: e.route.filter((r) => r.exhibitId !== exhibitId),
              updatedAt: new Date().toISOString(),
            }
          : e
      ),
      selectedExhibitId: state.selectedExhibitId === exhibitId ? null : state.selectedExhibitId,
    }))
  },

  addRouteItem: (exhibitionId, exhibitId) => {
    const exhibition = get().exhibitions.find((e) => e.id === exhibitionId)
    if (!exhibition) return
    if (exhibition.route.some((r) => r.exhibitId === exhibitId)) return

    const newRouteItem: RouteItem = {
      id: generateId(),
      exhibitId,
      order: exhibition.route.length,
      type: 'exhibit',
    }

    set((state) => ({
      exhibitions: state.exhibitions.map((e) =>
        e.id === exhibitionId
          ? {
              ...e,
              route: [...e.route, newRouteItem],
              updatedAt: new Date().toISOString(),
            }
          : e
      ),
    }))
  },

  updateRoute: (exhibitionId, route) => {
    set((state) => ({
      exhibitions: state.exhibitions.map((e) =>
        e.id === exhibitionId
          ? { ...e, route, updatedAt: new Date().toISOString() }
          : e
      ),
    }))
  },

  removeRouteItem: (exhibitionId, routeItemId) => {
    set((state) => ({
      exhibitions: state.exhibitions.map((e) =>
        e.id === exhibitionId
          ? {
              ...e,
              route: e.route.filter((r) => r.id !== routeItemId),
              updatedAt: new Date().toISOString(),
            }
          : e
      ),
    }))
  },

  reorderRoute: (exhibitionId, fromIndex, toIndex) => {
    set((state) => ({
      exhibitions: state.exhibitions.map((e) => {
        if (e.id !== exhibitionId) return e
        const newRoute = [...e.route]
        const [removed] = newRoute.splice(fromIndex, 1)
        newRoute.splice(toIndex, 0, removed)
        return {
          ...e,
          route: newRoute.map((r, i) => ({ ...r, order: i })),
          updatedAt: new Date().toISOString(),
        }
      }),
    }))
  },
}))
