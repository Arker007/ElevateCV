import type { SectionDefinition } from './types'
import {
  summaryDefinition,
  experienceDefinition,
  educationDefinition,
  projectsDefinition,
  skillsDefinition,
  languagesDefinition,
  certificatesDefinition,
  awardsDefinition,
  publicationsDefinition,
  volunteerDefinition,
  interestsDefinition,
  referencesDefinition,
  coursesDefinition,
  trainingDefinition,
  membershipsDefinition,
  patentsDefinition,
  conferencesDefinition,
  speakingDefinition,
  teachingDefinition,
  researchDefinition,
  profilesDefinition,
  customDefinition,
} from './definitions'

export const ALL_SECTION_DEFINITIONS: Record<string, SectionDefinition> = {
  summary: summaryDefinition,
  work: experienceDefinition,
  education: educationDefinition,
  projects: projectsDefinition,
  skills: skillsDefinition,
  languages: languagesDefinition,
  certificates: certificatesDefinition,
  awards: awardsDefinition,
  publications: publicationsDefinition,
  volunteer: volunteerDefinition,
  interests: interestsDefinition,
  references: referencesDefinition,
  courses: coursesDefinition,
  training: trainingDefinition,
  memberships: membershipsDefinition,
  patents: patentsDefinition,
  conferences: conferencesDefinition,
  speaking: speakingDefinition,
  teaching: teachingDefinition,
  research: researchDefinition,
  profiles: profilesDefinition,
}

export function getSectionDefinition(key: string): SectionDefinition {
  if (key.startsWith('custom-')) {
    return customDefinition
  }
  return ALL_SECTION_DEFINITIONS[key] || customDefinition
}

export const CATEGORIZED_SECTIONS: Array<{
  category: string
  items: SectionDefinition[]
}> = [
  {
    category: 'Core',
    items: [ALL_SECTION_DEFINITIONS.summary, ALL_SECTION_DEFINITIONS.profiles],
  },
  {
    category: 'Career & Experience',
    items: [ALL_SECTION_DEFINITIONS.work, ALL_SECTION_DEFINITIONS.projects, ALL_SECTION_DEFINITIONS.volunteer],
  },
  {
    category: 'Education & Learning',
    items: [
      ALL_SECTION_DEFINITIONS.education,
      ALL_SECTION_DEFINITIONS.courses,
      ALL_SECTION_DEFINITIONS.training,
    ],
  },
  {
    category: 'Skills & Languages',
    items: [ALL_SECTION_DEFINITIONS.skills, ALL_SECTION_DEFINITIONS.languages],
  },
  {
    category: 'Achievements & Credentials',
    items: [
      ALL_SECTION_DEFINITIONS.certificates,
      ALL_SECTION_DEFINITIONS.awards,
      ALL_SECTION_DEFINITIONS.patents,
    ],
  },
  {
    category: 'Professional & Community',
    items: [
      ALL_SECTION_DEFINITIONS.memberships,
      ALL_SECTION_DEFINITIONS.conferences,
      ALL_SECTION_DEFINITIONS.speaking,
      ALL_SECTION_DEFINITIONS.references,
    ],
  },
  {
    category: 'Academic & Research',
    items: [
      ALL_SECTION_DEFINITIONS.publications,
      ALL_SECTION_DEFINITIONS.research,
      ALL_SECTION_DEFINITIONS.teaching,
    ],
  },
  {
    category: 'Additional',
    items: [ALL_SECTION_DEFINITIONS.interests],
  },
]
