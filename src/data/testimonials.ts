import type { Locale } from './schemas/primitives'
import type { IdentityProvider } from './schemas/review'
import type { ImageFocus } from './imageFocus'
import type { ExperienceEntry } from './experience'
import type { Project } from './projects'

// Minimal relation shapes used by review cards and the composer. The home can
// pass full entries; the panel page passes only these fields.
export type ReviewExperience = Pick<ExperienceEntry, 'id' | 'org' | 'role'>
export type ReviewProject = Pick<Project, 'id' | 'title' | 'context'>

// Public review model. It intentionally publishes the author email, while
// approval flags, ownership UID and editorial ordering stay private.
export type ReviewAuthor = {
  provider: IdentityProvider
  name: string
  email: string
  photo: string | null
  photoFocus?: ImageFocus
  photoZoom?: number
  initials: string
  roles: string[]
}

export type Testimonial = {
  anchorId: string
  locale: Locale
  author: ReviewAuthor
  rating: number
  quote: string
  experienceIds: string[]
  projectIds: string[]
  createdAt: string
}

export type { IdentityProvider } from './schemas/review'
