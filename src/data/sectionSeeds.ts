import type { SiteSections } from '@/data/schemas/siteSection'
import type { SiteSettings } from '@/data/schemas/siteSettings'
import type { SectionInlineNode, SectionProseBlock } from '@/data/schemas/sectionProse'

const inline = (text: string): SectionInlineNode[] => [{ type: 'text', text }]
const prose = (...paragraphs: string[]): SectionProseBlock[] => paragraphs.map((text) => ({ type: 'paragraph', segments: inline(text) }))

/**
 * Bootstrap copy for the fixed site sections and the singleton settings
 * document. The public build never imports this file: it is used by the
 * idempotent seed script to create missing documents and to initialise a new
 * environment. Existing Firestore copy is preserved.
 */
export const sectionSeeds = {
  hero: {
    es: {
      eyebrow: 'DOSSIER',
      statement: inline('Crearé tu próxima solución tecnológica.'),
      primary: 'Ver proyectos',
      secondary: 'Escríbeme',
      stats: [
        { value: '04', label: 'años construyendo backend' },
        { value: '03', label: 'sistemas en producción' },
      ],
    },
    en: {
      eyebrow: 'DOSSIER',
      statement: inline("I'll build your next tech solution."),
      primary: 'See projects',
      secondary: 'Get in touch',
      stats: [
        { value: '04', label: 'years building backends' },
        { value: '03', label: 'systems in production' },
      ],
    },
  },
  about: {
    es: {
      eyebrow: 'HOLA, SOY SAID',
      title: 'Hola',
      titleAccent: 'soy Said',
      recordLabel: 'FICHA',
      body: prose(
        'Soy desarrollador full stack con foco en backend y más de cuatro años de experiencia. Diseño APIs y organizo la lógica de negocio para que el sistema sea fácil de entender, mantener y ampliar.',
        'Trabajo con bases de datos SQL y NoSQL, contenedores Docker y servidores Linux. He liderado proyectos y equipos de desarrollo, con atención a la calidad, las pruebas automatizadas y la revisión de código.',
        'Trabajo con equipos y clientes que necesitan construir un sistema, ordenar uno que ya existe o mantenerlo en producción. Me interesan los productos donde las decisiones de arquitectura tengan consecuencias reales y el software tenga que sostenerse en producción.',
      ),
      facts: [
        { label: 'Ubicación', value: 'Caracas, Venezuela' },
        { label: 'Zona horaria', value: 'UTC−4 · VET' },
        { label: 'Enfoque', value: 'Backend · Arquitectura · Escalabilidad' },
        { label: 'Stack favorito', value: 'Node · TypeScript · MongoDB · Vue' },
        { label: 'Idiomas', value: 'Español nativo · Inglés A2' },
        { label: 'Estado', value: 'Abierto a proyectos y vacantes' },
      ],
      rolesLabel: 'ROLES DESEMPEÑADOS',
      roles: [
        { title: 'Desarrollador Backend', description: inline('Desarrollo de servicios y lógica de negocio.') },
        { title: 'Desarrollador Full Stack', description: inline('Desarrollo de aplicaciones completas.') },
        { title: 'Modelado de datos', description: inline('Esquemas, relaciones y consultas.') },
        { title: 'Mentoría técnica', description: inline('Revisión de código y acompañamiento técnico.') },
        { title: 'QA y calidad', description: inline('Pruebas automatizadas y revisión de cambios.') },
        { title: 'Integraciones', description: inline('Conexión con servicios y sistemas existentes.') },
      ],
    },
    en: {
      eyebrow: "HI, I'M SAID",
      title: 'Hi',
      titleAccent: "I'm Said",
      recordLabel: 'RECORD',
      body: prose(
        "I'm a full stack developer with a backend focus and more than four years of experience. I design APIs and structure business logic so the system is easy to understand, maintain and extend.",
        "I work with SQL and NoSQL databases, Docker containers and Linux servers. I've led development projects and teams, with attention to quality, automated testing and code review.",
        "I work with teams and clients that need to build a system, organize one that already exists or maintain it in production. I'm interested in products where architecture decisions have real consequences and the software has to hold up in production.",
      ),
      facts: [
        { label: 'Location', value: 'Caracas, Venezuela' },
        { label: 'Timezone', value: 'UTC−4 · VET' },
        { label: 'Focus', value: 'Backend · Architecture · Scalability' },
        { label: 'Favorite stack', value: 'Node · TypeScript · MongoDB · Vue' },
        { label: 'Languages', value: 'Native Spanish · English A2' },
        { label: 'Status', value: 'Open to projects and roles' },
      ],
      rolesLabel: 'ROLES HELD',
      roles: [
        { title: 'Backend Developer', description: inline('Services and business logic.') },
        { title: 'Full Stack Developer', description: inline('Complete application development.') },
        { title: 'Data modeling', description: inline('Schemas, relations and queries.') },
        { title: 'Technical mentoring', description: inline('Code review and technical guidance.') },
        { title: 'QA and quality', description: inline('Automated testing and change review.') },
        { title: 'Integrations', description: inline('Connecting external services and existing systems.') },
      ],
    },
  },
  services: {
    es: {
      eyebrow: 'SERVICIOS',
      title: 'Soluciones digitales para tu negocio',
      lead: inline('Desarrollo soluciones digitales a medida para tu organización, ya sea que necesites crear algo nuevo, mejorar lo que ya utilizas o mantenerlo en funcionamiento.'),
      primaryLabel: 'LO QUE PUEDO CREAR PARA TI',
      complementaryLabel: 'OTRAS FORMAS DE AYUDARTE',
      ctaAction: 'Cuéntame qué necesitas',
      primary: [
        {
          title: 'Sistemas de gestión a medida',
          description: inline('Desarrollo sistemas de gestión adaptados a la forma de trabajar de tu organización, cubriendo distintas áreas y facilitando el trabajo entre ellas. Incorporo la gestión de clientes, inventario, pagos, facturas y reportes según tus necesidades.'),
          scope: [],
        },
        {
          title: 'Sitios web',
          description: inline('Creo un sitio donde puedas presentar tu negocio, mostrar tus productos y facilitar que te contacten. Se verá bien en celular y computadora.'),
          scope: ['Presentación', 'Catálogo', 'Contacto'],
        },
        {
          title: 'Aplicaciones móviles',
          description: inline('Creo una aplicación para que tus clientes o tu equipo puedan consultar información y hacer gestiones desde el celular.'),
          scope: ['Clientes', 'Equipo', 'Gestiones'],
        },
      ],
      complementary: [
        {
          title: 'Conexión y automatización',
          description: inline('Hago que las herramientas que ya usas compartan información y reduzco tareas repetitivas, como copiar datos de un lugar a otro.'),
          scope: [],
        },
        {
          title: 'Mantenimiento y soporte',
          description: inline('Me encargo de los ajustes, las actualizaciones y los problemas del día a día para que tu sitio o aplicación siga funcionando.'),
          scope: [],
        },
        {
          title: 'Revisión y mejora',
          description: inline('Si algo funciona lento, falla o se ha vuelto difícil de usar, reviso qué pasa y te propongo por dónde empezar a mejorarlo.'),
          scope: [],
        },
        {
          title: 'Acompañamiento a tu equipo',
          description: inline('Si tienes un equipo de desarrollo, lo ayudo a resolver dudas, revisar su trabajo y dar continuidad a lo construido.'),
          scope: [],
        },
      ],
    },
    en: {
      eyebrow: 'SERVICES',
      title: 'Digital solutions for your business',
      lead: inline('I develop tailored digital solutions for your organization, whether you need to build something new, improve what you already use or keep it running.'),
      primaryLabel: 'WHAT I CAN BUILD FOR YOU',
      complementaryLabel: 'OTHER WAYS I CAN HELP',
      ctaAction: 'Tell me what you need',
      primary: [
        {
          title: 'Custom management systems',
          description: inline('I develop management systems tailored to how your organization works, covering different areas and helping them work together. I include customer management, inventory, payments, invoicing and reports according to your needs.'),
          scope: [],
        },
        {
          title: 'Websites',
          description: inline('I create a site where you can present your business, show your products and make it easy for people to contact you. It will work on phones and computers.'),
          scope: ['About your business', 'Catalogue', 'Contact'],
        },
        {
          title: 'Mobile apps',
          description: inline('I create an app so your customers or team can find information and get things done from their phones.'),
          scope: ['Customers', 'Team', 'Everyday tasks'],
        },
      ],
      complementary: [
        {
          title: 'Connecting tools and saving time',
          description: inline('I help the tools you already use share information and reduce repetitive work, like copying details from one place to another.'),
          scope: [],
        },
        {
          title: 'Maintenance and support',
          description: inline('I take care of updates, adjustments and day-to-day problems to keep your site or app working.'),
          scope: [],
        },
        {
          title: 'Review and improvement',
          description: inline('If something is slow, breaks or has become hard to use, I look into what is happening and suggest where to start improving it.'),
          scope: [],
        },
        {
          title: 'Support for your team',
          description: inline('If you have a development team, I help them answer questions, review their work and keep things moving.'),
          scope: [],
        },
      ],
    },
  },
  skills: {
    es: {
      eyebrow: 'HABILIDADES TÉCNICAS',
      title: 'Desarrollo de software con foco en backend',
      lead: inline('Trabajo en el desarrollo y la arquitectura de aplicaciones full stack. Me importa que el código sea entendible para el equipo, que los cambios se puedan probar y que el sistema se mantenga en producción.'),
      areasLabel: 'ÁREAS DE TRABAJO',
      areasAction: 'ÁREA SELECCIONADA',
      practicesLabel: 'PRÁCTICAS TRANSVERSALES',
      closeAction: 'Ver proyectos',
      areas: [
        { label: 'INTERFAZ', detail: 'pantallas · flujos', decision: 'Cómo se usa el sistema', what: inline('Construyo las pantallas y los flujos de la aplicación, con sus estados de carga, error y confirmación.') },
        { label: 'API', detail: 'endpoints · permisos', decision: 'Cómo se comunican la interfaz y los servicios', what: inline('Defino las operaciones disponibles, lo que recibe cada una y lo que devuelve, junto con la validación y los permisos.') },
        { label: 'DOMINIO', detail: 'reglas · procesos', decision: 'Dónde vive la lógica de negocio', what: inline('Implemento las reglas y los procesos de la aplicación, separados del transporte y del almacenamiento.') },
        { label: 'DATOS', detail: 'esquemas · consultas', decision: 'Cómo se guarda y se consulta la información', what: inline('Modelo la información y preparo las consultas que necesitan los procesos del sistema.') },
        { label: 'ARQUITECTURA', detail: 'límites · dependencias', decision: 'Cómo se organiza el conjunto', what: inline('Defino qué responsabilidades conviene agrupar o separar, cómo se comunican las partes y qué dependencias pueden dificultar un cambio.') },
      ],
      practices: [
        { label: 'SEGURIDAD', what: inline('Autenticación, permisos y validación de datos.') },
        { label: 'INTEGRACIONES', what: inline('Conexión con servicios externos y sistemas existentes.') },
        { label: 'CALIDAD', what: inline('Pruebas automatizadas y revisión de código.') },
      ],
    },
    en: {
      eyebrow: 'TECHNICAL SKILLS',
      title: 'Software development with a backend focus',
      lead: inline('I work on software development and architecture for full-stack applications. I care that the code stays readable for the team, that changes can be tested, and that the system holds up in production.'),
      areasLabel: 'WORK AREAS',
      areasAction: 'SELECTED AREA',
      practicesLabel: 'CROSS-CUTTING PRACTICES',
      closeAction: 'View projects',
      areas: [
        { label: 'INTERFACE', detail: 'screens · flows', decision: 'How the system is used', what: inline('I build the screens and flows of the application, with their loading, error and confirmation states.') },
        { label: 'API', detail: 'endpoints · permissions', decision: 'How the interface and the services communicate', what: inline('I define the available operations, what each one receives and what it returns, together with validation and permissions.') },
        { label: 'DOMAIN', detail: 'rules · processes', decision: 'Where business logic lives', what: inline('I implement the rules and processes of the application, apart from transport and storage.') },
        { label: 'DATA', detail: 'schemas · queries', decision: 'How information is stored and queried', what: inline('I model the information and prepare the queries the system processes need.') },
        { label: 'ARCHITECTURE', detail: 'boundaries · dependencies', decision: 'How the whole is organised', what: inline('I decide which responsibilities belong together or should be separated, how the parts talk to each other and which dependencies make a change harder.') },
      ],
      practices: [
        { label: 'SECURITY', what: inline('Authentication, permissions and data validation.') },
        { label: 'INTEGRATIONS', what: inline('Connections to external services and existing systems.') },
        { label: 'QUALITY', what: inline('Automated tests and code review.') },
      ],
    },
  },
  stack: {
    es: {
      eyebrow: 'STACK TÉCNICO',
      title: 'Tecnologías con las que trabajo',
      lead: inline('Trabajo principalmente con TypeScript, Node.js y MongoDB. Según el proyecto, sumo herramientas para interfaces, integraciones, infraestructura y pruebas.'),
      technologiesLabel: 'tecnologías',
      areasLabel: 'áreas',
      coreLabel: 'NÚCLEO',
    },
    en: {
      eyebrow: 'TECHNICAL STACK',
      title: 'The technologies I use',
      lead: inline('My core stack is TypeScript, Node.js and MongoDB. Depending on the project, I add tools for interfaces, integrations, infrastructure and testing.'),
      technologiesLabel: 'technologies',
      areasLabel: 'areas',
      coreLabel: 'CORE',
    },
  },
  experience: {
    es: {
      eyebrow: 'EXPERIENCIA LABORAL',
      title: 'Experiencia laboral',
      lead: inline('Donde el código salió a producción.'),
      cv: 'Descargar CV',
      reviewLabel: 'RESEÑA VINCULADA',
      reviewsLabel: 'RESEÑAS VINCULADAS',
      projectLabel: 'PROYECTO VINCULADO',
      projectsLabel: 'PROYECTOS VINCULADOS',
    },
    en: {
      eyebrow: 'WORK EXPERIENCE',
      title: 'Work experience',
      lead: inline('Where the code shipped.'),
      cv: 'Download CV (ES)',
      reviewLabel: 'LINKED REVIEW',
      reviewsLabel: 'LINKED REVIEWS',
      projectLabel: 'LINKED PROJECT',
      projectsLabel: 'LINKED PROJECTS',
    },
  },
  projects: {
    es: {
      eyebrow: 'PROYECTOS PRINCIPALES',
      title: 'Proyectos principales',
      lead: inline('Sistemas que construí de punta a punta y productos en los que participé.'),
      more: {
        eyebrow: 'OTROS PROYECTOS',
        title: 'Otros proyectos',
        lead: inline('Colaboraciones, productos públicos y repositorios.'),
      },
      index: {
        eyebrow: 'PROYECTOS',
        title: 'Todos los proyectos',
        lead: inline('Sistemas que desarrollé directamente, colaboraciones y proyectos públicos.'),
        meta: {
          title: 'Proyectos — Said Lucena',
          description: 'Proyectos de Said Lucena: sistemas en producción, colaboraciones en OrinocoDev y repositorios públicos.',
        },
      },
    },
    en: {
      eyebrow: 'MAIN PROJECTS',
      title: 'Main projects',
      lead: inline('Systems I built end to end and products I helped ship.'),
      more: {
        eyebrow: 'OTHER PROJECTS',
        title: 'More projects',
        lead: inline('Collaborations, public products and repositories.'),
      },
      index: {
        eyebrow: 'PROJECTS',
        title: 'All projects',
        lead: inline('Systems I developed directly, collaborations and public repositories.'),
        meta: {
          title: 'Projects — Said Lucena',
          description: "Said Lucena's projects: production systems, collaborations at OrinocoDev and public repositories.",
        },
      },
    },
  },
  education: {
    es: {
      eyebrow: 'FORMACIÓN',
      title: 'Formación',
      lead: inline('Formación académica.'),
    },
    en: {
      eyebrow: 'EDUCATION',
      title: 'Education',
      lead: inline('Academic background.'),
    },
  },
  certifications: {
    es: {
      eyebrow: 'CERTIFICACIONES',
      title: 'Certificaciones',
      lead: inline('Cursos y credenciales verificables.'),
    },
    en: {
      eyebrow: 'CERTIFICATIONS',
      title: 'Certifications',
      lead: inline('Verifiable courses and credentials.'),
    },
  },
  blog: {
    es: {
      eyebrow: 'BLOG / ARTÍCULOS',
      title: 'Blog / Artículos',
      lead: inline('Notas y artículos sobre tecnología, desde mi experiencia como desarrollador.'),
      index: {
        eyebrow: 'BLOG',
        title: 'Blog',
        lead: inline('Análisis técnico de la industria, escrito desde el trabajo diario con sistemas en producción.'),
        meta: {
          title: 'Blog — Said Lucena',
          description: 'Análisis técnico de la industria: caché e inferencia, plataforma web, seguridad de agentes y el mercado de la IA.',
        },
      },
    },
    en: {
      eyebrow: 'BLOG / ARTICLES',
      title: 'Blog / Articles',
      lead: inline('Notes and articles about technology, from my experience as a developer.'),
      index: {
        eyebrow: 'BLOG',
        title: 'Blog',
        lead: inline('Technical analysis of the industry, written from day-to-day work with production systems.'),
        meta: {
          title: 'Blog — Said Lucena',
          description: 'Technical analysis of the industry: cache and inference, web platform, agent security and the AI market.',
        },
      },
    },
  },
  reviews: {
    es: {
      eyebrow: 'RESEÑAS',
      title: 'Reseñas',
      lead: inline('Perspectivas de clientes y personas con quienes he trabajado.'),
    },
    en: {
      eyebrow: 'REVIEWS',
      title: 'Reviews',
      lead: inline('Perspectives from clients and people I have worked with.'),
    },
  },
  contact: {
    es: {
      eyebrow: 'CONTACTO',
      title: 'Contacto',
      lead: inline('Hablemos de tu proyecto o de la vacante que quieres cubrir.'),
      question: '¿Tienes un sistema que construir, uno que mantener o un equipo al que sumarme?',
      paragraph: inline('Cuéntame el problema, no la solución.'),
      badges: ['PROYECTOS Y VACANTES', 'REMOTO O LOCAL', 'ESPAÑOL NATIVO / INGLÉS A2'],
    },
    en: {
      eyebrow: 'CONTACT',
      title: 'Contact',
      lead: inline('Let’s talk about your project or the role you need to fill.'),
      question: 'Do you have a system to build, one to maintain, or a team I can join?',
      paragraph: inline('Tell me the problem, not the solution.'),
      badges: ['PROJECTS AND ROLES', 'REMOTE OR LOCAL', 'SPANISH NATIVE / ENGLISH A2'],
    },
  },
} satisfies SiteSections

export const settingsSeed = {
  id: 'main',
  identity: {
    personName: 'Said Lucena',
    alternateName: 'NorthSideBoy',
    role: 'BACKEND-LEANING FULL STACK DEVELOPER',
    jobTitle: 'Desarrollador Full Stack con foco en backend',
    availability: {
      es: 'Disponible para proyectos y oportunidades laborales',
      en: 'Available for projects and job opportunities',
    },
  },
  contact: {
    email: 'saidlucena519@gmail.com',
    phone: '+58 424 888 7764',
    whatsapp: '584248887764',
    socials: [{ label: 'GitHub', href: 'https://github.com/NorthSideBoy' }],
  },
  location: {
    label: { es: 'Caracas, Venezuela', en: 'Caracas, Venezuela' },
    short: 'Caracas, VE',
    locality: 'Caracas',
    country: 'VE',
    timezone: 'UTC−4 · VET',
  },
  author: {
    name: 'Said Lucena',
    initials: 'SL',
    note: {
      es: 'Desarrollador full stack con foco en backend. Construyo y mantengo sistemas desde Caracas; escribo sobre lo que rompo, lo que arreglo y lo que el mercado pregunta.',
      en: 'Full-stack developer with a backend focus. I build and maintain systems from Caracas; I write about what I break, what I fix and what the market asks.',
    },
  },
  footer: {
    tagline: {
      es: '«Es el final del camino. Vámonos. No deberíamos hacer esperar a los dioses.»',
      en: '“End of the line. Let’s go. Shouldn’t keep the gods waiting for us.”',
    },
    meta: '2026 · 0417',
    copyright: {
      es: '© 2026 Said Lucena · Caracas, VE',
      en: '© 2026 Said Lucena · Caracas, VE',
    },
  },
  seo: {
    title: {
      es: 'NorthSideBoy (Said Lucena) — Desarrollador Full Stack con foco en backend',
      en: 'NorthSideBoy (Said Lucena) — Full Stack Developer with a backend focus',
    },
    description: {
      es: 'Portfolio de NorthSideBoy, Said Lucena: desarrollo backend y full stack, sistemas en producción y proyectos desde Caracas, Venezuela.',
      en: "NorthSideBoy, Said Lucena's portfolio: backend and full-stack development, production systems and projects from Caracas, Venezuela.",
    },
    ogImageAlt: {
      es: 'NorthSideBoy — portfolio de Said Lucena',
      en: "NorthSideBoy — Said Lucena's portfolio",
    },
  },
} satisfies SiteSettings
