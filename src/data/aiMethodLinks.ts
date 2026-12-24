import type { Locale } from './content'

export type AiConceptLink = {
  label: Record<Locale, string>
  href: string
  icon: string
  hoverColor: { dark: string; light: string }
}

export const aiConceptLinks: Record<string, AiConceptLink> = {
  sdd: {
    label: { es: 'SDD', en: 'SDD' },
    href: 'https://en.wikipedia.org/wiki/Spec-driven_development',
    icon: 'lucide:file-text',
    hoverColor: { dark: '#9ef0ff', light: '#005574' },
  },
  acceptance: {
    label: { es: 'Criterios de aceptación', en: 'Acceptance criteria' },
    href: 'https://en.wikipedia.org/wiki/Acceptance_testing',
    icon: 'lucide:check-check',
    hoverColor: { dark: '#58e1ff', light: '#0068a8' },
  },
  'context-engineering': {
    label: { es: 'Ingeniería de contexto', en: 'Context engineering' },
    href: 'https://www.anthropic.com/research/effective-context-engineering-for-ai-agents',
    icon: 'lucide:layers',
    hoverColor: { dark: '#58e1ff', light: '#0068a8' },
  },
  'llm-wiki': {
    label: { es: 'Wiki para LLM', en: 'LLM wiki' },
    href: 'https://llmstxt.org/',
    icon: 'lucide:folder',
    hoverColor: { dark: '#7dd3fc', light: '#0369a1' },
  },
  'agent-skills': {
    label: { es: 'Skills de agente', en: 'Agent skills' },
    href: 'https://agentskills.io/home',
    icon: 'lucide:code',
    hoverColor: { dark: '#5eead4', light: '#0f766e' },
  },
  'agent-evaluation': {
    label: { es: 'Evaluación de agentes', en: 'Agent evaluation' },
    href: 'https://www.anthropic.com/research/demystifying-evals-for-ai-agents',
    icon: 'lucide:shield-check',
    hoverColor: { dark: '#9ef0ff', light: '#005574' },
  },
  'human-in-the-loop': {
    label: { es: 'Revisión humana', en: 'Human-in-the-loop' },
    href: 'https://en.wikipedia.org/wiki/Human-in-the-loop',
    icon: 'lucide:user',
    hoverColor: { dark: '#e6eef2', light: '#111820' },
  },
}

/** Link keys for each method block, combining stack tools and authored concepts. */
export const aiMethodLinkPlan: readonly (readonly string[])[] = [
  ['sdd', 'acceptance'],
  ['OpenCode', 'Claude Code', 'Codex', 'DeepSeek Harness'],
  ['context-engineering', 'llm-wiki'],
  ['agent-skills', 'MCP'],
  ['agent-evaluation', 'human-in-the-loop'],
  ['OpenAI', 'Anthropic', 'Google Gemini', 'DeepSeek', 'OpenRouter', 'Ollama', 'LM Studio'],
]
