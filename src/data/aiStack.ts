export const aiStackGroupId = '714a5781-5e17-4ffe-802c-664c6cad8b5b'

export const aiStackGroup = {
  name: { es: 'INTELIGENCIA ARTIFICIAL', en: 'ARTIFICIAL INTELLIGENCE' },
  description: { es: 'Agentes, modelos y herramientas de IA.', en: 'AI agents, models and tools.' },
} as const

export const aiStackTools = [
  { id: 'b14ed9d0-3c1b-411a-907f-5520dc88ea3e', name: 'OpenCode', icon: 'opencode', href: 'https://opencode.ai/', tag: { es: 'Agente', en: 'Agent' }, hoverColor: { dark: '#e6eef2', light: '#111820' } },
  { id: 'e2bd2f76-fdb2-4eda-8b62-d52c5be20e1f', name: 'Claude Code', icon: 'claudecode', href: 'https://claude.com/product/claude-code', tag: { es: 'Agente', en: 'Agent' }, hoverColor: { dark: '#d97757', light: '#b24d2a' } },
  { id: '51d07ffc-b349-4290-af0b-04ff319c37d3', name: 'Codex', icon: 'lucide:terminal', href: 'https://openai.com/codex/', tag: { es: 'Agente', en: 'Agent' }, hoverColor: { dark: '#e6eef2', light: '#111820' } },
  { id: 'e85939d5-b2b0-4b3b-8ffd-3880de3389aa', name: 'DeepSeek Harness', icon: 'deepseek', href: 'https://www.deepseek.com/en/harness/', tag: { es: 'Agente', en: 'Agent' }, hoverColor: { dark: '#5786fe', light: '#2857c7' } },
  { id: '13845f8c-97f8-47df-a1bb-41c5e8c618c5', name: 'OpenAI', icon: 'lucide:layers', href: 'https://openai.com/', tag: { es: 'Modelos', en: 'Models' }, hoverColor: { dark: '#e6eef2', light: '#111820' } },
  { id: '821bf3c4-6a31-47b2-89ed-9d2c132f5386', name: 'Anthropic', icon: 'anthropic', href: 'https://www.anthropic.com/', tag: { es: 'Modelos', en: 'Models' }, hoverColor: { dark: '#e6ded3', light: '#191919' } },
  { id: '1c1efebf-a70c-4c2f-8032-ca18f8d9d081', name: 'Google Gemini', icon: 'googlegemini', href: 'https://ai.google.dev/', tag: { es: 'Modelos', en: 'Models' }, hoverColor: { dark: '#8e75b2', light: '#65498f' } },
  { id: '383f0f4f-fb50-4ce6-9e7a-12dedf4cc5d6', name: 'DeepSeek', icon: 'deepseek', href: 'https://www.deepseek.com/', tag: { es: 'Modelos', en: 'Models' }, hoverColor: { dark: '#5786fe', light: '#2857c7' } },
  { id: '43e8250d-e6ef-41eb-9888-26170dbe7e06', name: 'OpenRouter', icon: 'openrouter', href: 'https://openrouter.ai/', tag: { es: 'Acceso a modelos', en: 'Model routing' }, hoverColor: { dark: '#94a3b8', light: '#475569' } },
  { id: 'f28dcbdc-da7c-46ba-b238-f2a33f68f499', name: 'Ollama', icon: 'ollama', href: 'https://ollama.com/', tag: { es: 'Inferencia local', en: 'Local inference' }, hoverColor: { dark: '#e6eef2', light: '#111820' } },
  { id: '3f8de369-0d83-4dfa-bf74-04113eba492e', name: 'LM Studio', icon: 'lmstudio', href: 'https://lmstudio.ai/', tag: { es: 'Inferencia local', en: 'Local inference' }, hoverColor: { dark: '#e6eef2', light: '#111820' } },
  { id: '03edc8be-9a19-46b3-9a17-3db973310643', name: 'MCP', icon: 'modelcontextprotocol', href: 'https://modelcontextprotocol.io/', tag: { es: 'Protocolo', en: 'Protocol' }, hoverColor: { dark: '#e6eef2', light: '#111820' } },
] as const
