// ─── Data Types ────────────────────────────────────────────────────────────────

export interface UserProfile {
  nickname: string
  extractedInfo: {
    gender?: string
    ageRange?: string
    occupation?: string
    importantPeople?: Record<string, string>
    preferences?: string[]
    taboos?: string[]
  }
  createdAt: string
  updatedAt: string
}

export interface TopicArchive {
  summary: string
  keyEvents: string[]
  emotionPattern: string
  currentStage: '探索阶段' | '领悟阶段' | '行动阶段'
  unresolved: string
  lastUpdated: string
}

export interface UserData {
  profile: UserProfile
  topicArchives: Record<string, TopicArchive>
}

export interface StorageWrapper {
  schemaVersion: number
  data: UserData
}

export interface Message {
  role: 'user' | 'assistant'
  content: string
  interrupted?: boolean
}

// ─── localStorage Keys ─────────────────────────────────────────────────────────

const STORAGE_KEY = 'mindmate_user_data'
const CURRENT_SCHEMA_VERSION = 1

// ─── Load / Save ──────────────────────────────────────────────────────────────

export function loadUserData(): UserData | null {
  if (typeof window === 'undefined') return null

  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw)

    // Migrate from schema v0 (no version field)
    if (!parsed.schemaVersion) {
      const migrated: StorageWrapper = { schemaVersion: 1, data: parsed }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated))
      return migrated.data
    }

    // Future migrations go here
    // if (parsed.schemaVersion < 2) { ... }

    return parsed.data as UserData
  } catch {
    return null
  }
}

export function saveUserData(data: UserData): void {
  if (typeof window === 'undefined') return

  const wrapper: StorageWrapper = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    data,
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(wrapper))
}

export function clearUserData(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(STORAGE_KEY)
}

export function isFirstVisit(): boolean {
  if (typeof window === 'undefined') return true
  return localStorage.getItem(STORAGE_KEY) === null
}

// ─── Profile Helpers ──────────────────────────────────────────────────────────

export function createInitialUserData(nickname: string): UserData {
  const now = new Date().toISOString()
  return {
    profile: {
      nickname,
      extractedInfo: {},
      createdAt: now,
      updatedAt: now,
    },
    topicArchives: {},
  }
}

/** Deep-merge profile update: new values fill empty slots, existing values preserved */
export function mergeProfile(
  existing: UserProfile,
  update: Partial<UserProfile['extractedInfo']>
): UserProfile {
  const merged = { ...existing }
  const ei = { ...existing.extractedInfo }

  if (update.gender && !ei.gender) ei.gender = update.gender
  if (update.ageRange && !ei.ageRange) ei.ageRange = update.ageRange
  if (update.occupation && !ei.occupation) ei.occupation = update.occupation

  if (update.importantPeople) {
    ei.importantPeople = { ...update.importantPeople, ...ei.importantPeople }
  }
  if (update.preferences?.length) {
    const existing_prefs = new Set(ei.preferences ?? [])
    const new_prefs = update.preferences.filter((p) => !existing_prefs.has(p))
    ei.preferences = [...(ei.preferences ?? []), ...new_prefs]
  }
  if (update.taboos?.length) {
    const existing_taboos = new Set(ei.taboos ?? [])
    const new_taboos = update.taboos.filter((t) => !existing_taboos.has(t))
    ei.taboos = [...(ei.taboos ?? []), ...new_taboos]
  }

  merged.extractedInfo = ei
  merged.updatedAt = new Date().toISOString()
  return merged
}
