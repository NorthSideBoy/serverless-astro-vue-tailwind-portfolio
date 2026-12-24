export const aiConcepts = {
  sdd: {
    id: '30dde830-ae72-4763-a354-c07e8944b01c',
    name: 'SDD',
    tag: { es: 'spec-driven development', en: 'spec-driven development' },
    href: 'https://en.wikipedia.org/wiki/Spec-driven_development',
    icon: 'lucide:file-text',
  },
  acceptance: {
    id: 'c9ed09bb-44fe-4cab-a6c8-e1cd98f73ddb',
    name: 'Acceptance criteria',
    tag: { es: 'acceptance testing', en: 'acceptance testing' },
    href: 'https://en.wikipedia.org/wiki/Acceptance_testing',
    icon: 'lucide:check-check',
  },
  'context-engineering': {
    id: 'd7ad52da-4c33-433f-9169-16135f7294dd',
    name: 'Context engineering',
    tag: { es: 'context engineering', en: 'context engineering' },
    href: 'https://www.anthropic.com/research/effective-context-engineering-for-ai-agents',
    icon: 'lucide:layers',
  },
  'llm-wiki': {
    id: 'e63d7c7c-907f-4611-8001-674d14744467',
    name: 'LLM wiki',
    tag: { es: 'documentation', en: 'documentation' },
    href: 'https://llmstxt.org/',
    icon: 'lucide:folder',
  },
  'agent-skills': {
    id: '4aac3205-ecb2-433e-b6b2-ad244ec3470c',
    name: 'Agent skills',
    tag: { es: 'agent skills', en: 'agent skills' },
    href: 'https://agentskills.io/home',
    icon: 'lucide:code',
  },
  'agent-evaluation': {
    id: '9c5f0bab-b6bf-4954-b842-0c90bae0abde',
    name: 'Agent evaluation',
    tag: { es: 'agent evaluation', en: 'agent evaluation' },
    href: 'https://www.anthropic.com/research/demystifying-evals-for-ai-agents',
    icon: 'lucide:shield-check',
  },
  'human-in-the-loop': {
    id: '1371a4d2-d1ab-4e2d-a578-57b7502daccf',
    name: 'Human-in-the-loop',
    tag: { es: 'human review', en: 'human review' },
    href: 'https://en.wikipedia.org/wiki/Human-in-the-loop',
    icon: 'lucide:user',
  },
} as const

export type AiConceptKey = keyof typeof aiConcepts
export const aiConceptList = Object.values(aiConcepts)
