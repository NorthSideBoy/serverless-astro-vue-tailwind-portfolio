import { aiConcepts } from './aiConcepts'
import { aiStackTools } from './aiStack'
import { localizedRole } from './identity'
import type { SiteSections } from './schemas/siteSection'
import type { SectionInlineNode } from './schemas/sectionProse'

const inline = (text: string): SectionInlineNode[] => [{ type: 'text', text }]

const toolId = (name: string) => aiStackTools.find(tool => tool.name === name)!.id
const methodTechIds = [
  [aiConcepts.sdd.id, aiConcepts.acceptance.id],
  [toolId('OpenCode'), toolId('Claude Code'), toolId('Codex'), toolId('DeepSeek Harness')],
  [aiConcepts['context-engineering'].id, aiConcepts['llm-wiki'].id],
  [aiConcepts['agent-skills'].id, toolId('MCP')],
  [aiConcepts['agent-evaluation'].id, aiConcepts['human-in-the-loop'].id],
  [toolId('OpenAI'), toolId('Anthropic'), toolId('Google Gemini'), toolId('DeepSeek'), toolId('OpenRouter'), toolId('Ollama'), toolId('LM Studio')],
] as const
const refs = (index: number) => methodTechIds[index]!.map(id => ({ id }))

export const aiProfile = {
  role: localizedRole,
  es: {
    statement: inline('Desarrollo aplicaciones full stack con foco en backend. Diseño APIs, modelos de datos y sistemas de gestión, e incorporo agentes de IA a mi proceso de desarrollo.'),
    bio: 'Antes de delegar una tarea a un agente de IA, escribo la especificación y decido qué contexto necesita. Creo mis propias skills y mantengo una wiki para que los agentes puedan consultar las decisiones del equipo. Reviso los cambios y compruebo que cumplan los requisitos.',
    service: {
      title: 'Integración de inteligencia artificial',
      description: inline('Podemos incorporar asistentes, búsqueda inteligente y lectura de documentos a tu aplicación. Definimos qué tareas conviene automatizar, qué datos puede consultar el modelo y cuándo debe intervenir una persona.'),
      scope: ['Asistentes', 'Búsqueda', 'Documentos'],
    },
    practice: { label: 'DESARROLLO CON IA', icon: 'code' as const, what: inline('Especificaciones, gestión de contexto y evaluación de agentes.') },
  },
  en: {
    statement: inline('I build full-stack applications with a focus on backend engineering. I design APIs, data models and business systems, and use AI agents in my development workflow.'),
    bio: 'Before handing a task to an AI agent, I write the specification and decide what context it needs. I create my own skills and maintain a wiki so agents can look up team decisions. I review the changes and check them against the requirements.',
    service: {
      title: 'AI integration',
      description: inline('We can add assistants, semantic search and document processing to your application. Together we decide which tasks to automate, what data the model can access and when a person should step in.'),
      scope: ['Assistants', 'Search', 'Documents'],
    },
    practice: { label: 'AI-ASSISTED DEVELOPMENT', icon: 'code' as const, what: inline('Specifications, context engineering and agent evaluation.') },
  },
}

export const aiCopy: SiteSections['ai'] = {
  es: {
    eyebrow: 'INTELIGENCIA ARTIFICIAL',
    title: 'Desarrollo de software con IA',
    lead: inline('Integro agentes de IA en mi trabajo diario, desde la definición de requisitos hasta la implementación, la documentación y la revisión del código. Uso estas herramientas para ampliar lo que puedo construir y mantener, sin delegar la responsabilidad técnica.'),
    methodTitle: 'Cómo trabajo con IA',
    method: [
      {
        title: 'Desarrollo guiado por especificaciones',
        description: inline('Antes de pedir código a un agente, escribo la especificación: alcance, casos límite y criterios de aceptación. Esa definición me sirve para planificar, dividir el trabajo y comprobar el resultado.'),
        tech: refs(0),
      },
      {
        title: 'Agentes especializados',
        description: inline('Trabajo con OpenCode, Claude Code, Codex y DeepSeek Harness. Configuro agentes y subagentes con responsabilidades concretas para investigar, implementar, revisar y ejecutar tareas en paralelo.'),
        tech: refs(1),
      },
      {
        title: 'Contexto y documentación',
        description: inline('Gestiono qué información necesita cada tarea. Mantengo documentación técnica, convenciones de proyecto y una wiki para modelos de lenguaje (LLM) donde los agentes consultan decisiones de arquitectura.'),
        tech: refs(2),
      },
      {
        title: 'Skills y herramientas propias',
        description: inline('Escribo skills reutilizables con instrucciones concretas para tareas recurrentes. Cuando las herramientas disponibles no cubren una necesidad, desarrollo utilidades propias y conecto servicios a través de MCP.'),
        tech: refs(3),
      },
      {
        title: 'Evaluación y revisión humana',
        description: inline('Evalúo agentes y modelos con tareas conocidas, pruebas automatizadas y criterios de aceptación. Reviso los cambios, detecto regresiones y decido qué mejoras aceptar antes de llevarlas al proyecto.'),
        tech: refs(4),
      },
      {
        title: 'Elección de modelos',
        description: inline('Elijo el modelo según la tarea: capacidad de razonamiento, tamaño de contexto, privacidad, latencia y coste. Combino servicios alojados con modelos locales cuando conviene que los datos no salgan de mi equipo.'),
        tech: refs(5),
      },
    ],
    integrationsTitle: 'IA para productos digitales',
    integrationsLead: inline('Además de usarla en mi desarrollo, puedo ayudarte a integrar IA en tu producto. Evaluamos juntos el caso de uso, qué datos necesita el modelo, dónde debe ejecutarse y cuándo conviene mantener una revisión humana.'),
    integrations: [
      { title: 'Asistentes, copilotos y agentes', description: inline('Consultar información, preparar respuestas y ejecutar acciones según los permisos de cada usuario.') },
      { title: 'Búsqueda semántica y RAG', description: inline('Encontrar documentos por su significado y generar respuestas que citen las fuentes consultadas.') },
      { title: 'Generación y edición de texto', description: inline('Redactar, resumir, clasificar y extraer información de textos extensos.') },
      { title: 'Visión artificial y OCR', description: inline('Leer imágenes y documentos escaneados para convertir su contenido en datos estructurados.') },
      { title: 'Generación multimedia', description: inline('Conectar herramientas de creación y edición de imágenes, audio y video a tu aplicación.') },
      { title: 'Analítica predictiva', description: inline('Evaluar si tus datos históricos permiten estimar demanda o detectar patrones de comportamiento.') },
    ],
    contactAction: 'Hablemos de tu proyecto',
  },
  en: {
    eyebrow: 'ARTIFICIAL INTELLIGENCE',
    title: 'Software development with AI',
    lead: inline('I use AI agents in my daily work, from defining requirements through implementation, documentation and code review. They help me build and maintain more without handing off technical responsibility.'),
    methodTitle: 'How I work with AI',
    method: [
      {
        title: 'Spec-driven development',
        description: inline('Before asking an agent for code, I write the specification: scope, edge cases and acceptance criteria. That definition helps me plan the work, split it into tasks and check the result.'),
        tech: refs(0),
      },
      {
        title: 'Specialized agents',
        description: inline('I work with OpenCode, Claude Code, Codex and DeepSeek Harness. I configure agents and subagents with clear responsibilities to research, implement, review and run tasks in parallel.'),
        tech: refs(1),
      },
      {
        title: 'Context and documentation',
        description: inline('I manage what information each task needs. I maintain technical documentation, project conventions and a wiki for large language models (LLMs) where agents look up architecture decisions.'),
        tech: refs(2),
      },
      {
        title: 'Custom skills and tools',
        description: inline('I write reusable skills with concrete instructions for recurring tasks. When available tools do not cover a need, I build custom utilities and connect services through MCP.'),
        tech: refs(3),
      },
      {
        title: 'Evaluation and human review',
        description: inline('I evaluate agents and models on familiar tasks, automated tests and acceptance criteria. I review the changes, catch regressions and decide which improvements to accept before adding them to a project.'),
        tech: refs(4),
      },
      {
        title: 'Model selection',
        description: inline('I choose the model for the task based on reasoning, context size, privacy, latency and cost. I combine hosted services with local models when data should stay on my machine.'),
        tech: refs(5),
      },
    ],
    integrationsTitle: 'AI for digital products',
    integrationsLead: inline('Beyond my own development workflow, I can help you integrate AI into your product. Together we assess the use case, what data the model needs, where it should run and when human review is appropriate.'),
    integrations: [
      { title: 'Assistants, copilots and agents', description: inline('Look up information, draft replies and take actions within each user’s permissions.') },
      { title: 'Semantic search and RAG', description: inline('Find documents by meaning and generate answers that cite their sources.') },
      { title: 'Text generation and editing', description: inline('Draft, summarize, classify and extract information from long texts.') },
      { title: 'Computer vision and OCR', description: inline('Turn images and scanned documents into structured data.') },
      { title: 'Media generation', description: inline('Connect your application to tools for creating and editing images, audio and video.') },
      { title: 'Predictive analytics', description: inline('Assess whether your historical data can support demand forecasts or reveal behavioral patterns.') },
    ],
    contactAction: 'Let’s talk about your project',
  },
}
