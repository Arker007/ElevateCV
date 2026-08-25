import type { ResumeContent } from '@/core/types/document'

/**
 * A rich, realistic sample resume. Shown on first run and used as the
 * "live preview" data in the template gallery so every template renders
 * against identical, believable content.
 */
export const SAMPLE_CONTENT: ResumeContent = {
  basics: {
    name: 'Raj Pal',
    label: 'Senior Formulation & Analytical Chemist',
    // No baked-in avatar: identity marks (photo/monogram) are strictly the
    // user's choice — sample docs must never ship a placeholder-looking "dp".
    image: '',
    email: 'raj.pal@email.com',
    phone: '+91 98765 43210',
    url: 'https://rajpal.dev',
    summary:
      '<p>Research Chemist with <strong>6+ years</strong> of expertise in pharmaceutical R&D, analytical method development (HPLC, GC-MS, LC-MS), and formulation chemistry. Proven track record in API characterization, cGMP compliance, stability testing, and tech transfer. Dedicated to quality by design (QbD) and scalable chemical processes.</p>',
    location: { city: 'Hyderabad', region: 'Telangana', countryCode: 'IN' },
    profiles: [
      { network: 'LinkedIn', username: 'rajpal', url: 'https://linkedin.com/in/rajpal' },
    ],
  },
  work: [
    {
      id: 'w1',
      name: "Dr. Reddy's Laboratories",
      position: 'Senior Research Scientist — Analytical R&D',
      location: 'Hyderabad, Telangana',
      url: 'https://drreddys.com',
      startDate: '2021-06',
      endDate: '',
      summary: '',
      highlights: [
        'Led analytical method development and validation (ICH Q2) for <strong>4 novel oral solid formulations</strong>, expediting ANDA filing timelines by 3 months.',
        'Spearheaded impurity profiling and forced degradation studies using <strong>UPLC/Q-ToF LC-MS</strong>, identifying trace genotoxic impurities down to 0.02 ppm.',
        'Supervised a team of 5 analytical chemists; ensured 100% compliance with US-FDA and cGMP regulatory audit guidelines.',
      ],
    },
    {
      id: 'w2',
      name: 'Cipla Research Centre',
      position: 'Formulation & Analytical Chemist',
      location: 'Mumbai, Maharashtra',
      url: 'https://cipla.com',
      startDate: '2018-07',
      endDate: '2021-05',
      summary: '',
      highlights: [
        'Developed and optimized reverse-phase HPLC and dissolution test methods for complex release dosage forms.',
        'Executed accelerated and real-time stability protocols (ICH Q1A) across multiple pilot batches with zero compliance deviations.',
        'Authored Standard Operating Procedures (SOPs), Analytical Validation Protocols, and Method Transfer Reports for manufacturing scale-up.',
      ],
    },
  ],
  volunteer: [],
  education: [
    {
      id: 'e1',
      institution: 'Institute of Chemical Technology (ICT) Mumbai',
      area: 'Pharmaceutical Chemistry',
      studyType: 'M.Sc.',
      location: 'Mumbai, Maharashtra',
      startDate: '2016-08',
      endDate: '2018-05',
      score: '9.2 CGPA (Gold Medalist)',
      url: '',
      summary: '',
      courses: ['Advanced Organic Chemistry', 'Spectroscopy & Chromatography', 'Quality Assurance & Regulatory Affairs', 'Biopharmaceutics'],
    },
  ],
  awards: [
    { id: 'a1', title: 'Scientific Excellence & Innovation Award', date: '2023', awarder: "Dr. Reddy's Laboratories", summary: 'Recognized for pioneering high-resolution impurity separation methods.' },
  ],
  certificates: [
    { id: 'c1', name: 'Certified Quality Chemist (CQC) & cGMP Specialist', date: '2022', issuer: 'Indian Pharmaceutical Association (IPA)', url: '' },
  ],
  publications: [
    {
      id: 'pub1',
      name: 'Development and Validation of Stability-Indicating RP-HPLC Method for API Formulation',
      publisher: 'Journal of Pharmaceutical & Biomedical Analysis',
      releaseDate: '2022',
      url: '',
      summary: 'Peer-reviewed research on novel gradient elution profiles for active pharmaceutical ingredients.',
    },
  ],
  skills: [
    { id: 's1', name: 'Analytical Instrumentation', level: '', keywords: ['HPLC / UPLC', 'GC-MS', 'LC-MS/MS', 'FTIR', 'UV-Vis Spectroscopy', 'NMR'] },
    { id: 's2', name: 'Formulation & Wet Chemistry', level: '', keywords: ['Preformulation', 'Dissolution Testing', 'Titrimetry', 'Solid-State Characterization', 'Solubility Enhancement'] },
    { id: 's3', name: 'Regulatory & Quality Standards', level: '', keywords: ['cGMP / GLP', 'ICH Guidelines (Q1-Q14)', 'US-FDA / EMA Audits', 'Method Validation (Q2(R1))', 'SOP Writing'] },
    { id: 's4', name: 'Data Analysis & Tools', level: '', keywords: ['Empower 3', 'ChemStation', 'Minitab (DOE / QbD)', 'LIMS', 'MS Excel'] },
  ],
  languages: [
    { id: 'l1', language: 'English', fluency: 'Fluent', rating: 5 },
    { id: 'l2', language: 'Hindi', fluency: 'Native', rating: 5 },
  ],
  interests: [],
  references: [],
  projects: [
    {
      id: 'p1',
      name: 'Green Chemistry Solvents Optimization',
      description: 'Research initiative to substitute toxic mobile phase organic modifiers with eco-friendly bio-derived solvents in chromatography.',
      url: '',
      startDate: '2022',
      endDate: '2023',
      highlights: ['Reduced laboratory organic solvent hazardous waste by 42% while retaining chromatographic peak resolution > 2.0.'],
      keywords: ['Green Chemistry', 'Method Validation', 'HPLC'],
    },
  ],
  custom: [],
}

/** A blank-but-valid resume for "Start from scratch". */
export const BLANK_CONTENT: ResumeContent = {
  basics: {
    name: '',
    label: '',
    image: '',
    email: '',
    phone: '',
    url: '',
    summary: '',
    location: {},
    profiles: [],
  },
  work: [],
  volunteer: [],
  education: [],
  awards: [],
  certificates: [],
  publications: [],
  skills: [],
  languages: [],
  interests: [],
  references: [],
  projects: [],
  custom: [],
}
