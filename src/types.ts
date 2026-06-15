export interface AudioScript {
  zh?: string
  en?: string
  [key: string]: string | undefined
}

export interface Exhibit {
  id: string
  code: string
  title: string
  description: string
  hall: string
  coverImage?: string
  duration: number
  scripts: AudioScript
  childrenScript?: string
  extendedStory?: string
  audioFile?: string
  audioFileName?: string
  isKeyExhibit: boolean
}

export interface RouteItem {
  id: string
  exhibitId: string
  order: number
  type: 'exhibit' | 'transition'
  note?: string
}

export interface Exhibition {
  id: string
  name: string
  description: string
  createdAt: string
  updatedAt: string
  exhibits: Exhibit[]
  route: RouteItem[]
}

export type WindowType = 'overview' | 'exhibit' | 'route' | 'preview'

export interface AppState {
  exhibitions: Exhibition[]
  currentExhibitionId: string | null
  currentWindow: WindowType
  selectedExhibitId: string | null
  isPlaying: boolean
  currentPlayIndex: number
}
