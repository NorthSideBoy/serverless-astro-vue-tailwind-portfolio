import type { ReviewDraftIssue } from '@/data/reviews'
import type { ContactFieldIssue } from '@/data/contact'
import type { ContactSubmitErrorKey } from '@/lib/forms/errors'
import type { AuthErrorKey, PublishErrorKey } from '@/lib/reviews/errors'

export type Locale = 'es' | 'en'

interface NavLink {
  id: string
  label: string
}

export interface SiteContent {
  nav: {
    links: NavLink[]
    navLabel: string
    openMenu: string
    closeMenu: string
    themeToggle: string
    languageLabel: string
    homeBreadcrumb: string
    breadcrumbLabel: string
  }
  hero: {
    imageAlt: string
    primaryAction: string
    secondaryAction: string
  }
  about: {
    recordLabel: string
    rolesLabel: string
    plate: {
      header: string
      structure: string
      design: string
    }
  }
  skills: {
    areasKeys: string
    areasLabel: string
    areasAction: string
    practicesLabel: string
    aiAction: string
    closeAction: string
  }
  stack: {
    technologiesLabel: string
    areasLabel: string
    coreLabel: string
  }
  experience: {
    downloadCv: string
  }
  projects: {
    projectLabel: string
    projectsLabel: string
    reviewLabel: string
    reviewsLabel: string
    experienceLabel: string
    experiencesLabel: string
    viewAll: string
    viewProject: string
    linksLabel: string
    repositoriesLabel: string
    relationsLabel: string
    viewSnippet: string
    hideSnippet: string
    codeLabel: string
    privateCode: string
    privateLabel: string
    publicLabel: string
    collaborationLabel: string
    featuredLabel: string
  }
  projectsPage: {
    back: string
    filterLabel: string
    filters: {
      all: string
      own: string
      collaborations: string
    }
    countLabel: string
    empty: string
  }
  blog: {
    minLabel: string
    readMore: string
    viewAll: string
  }
  blogPage: {
    back: string
    countLabel: string
    featured: string
    highlighted: string
    readMore: string
    minLabel: string
  }
  articlePage: {
    back: string
    metaLabel: string
    authorLabel: string
    authorCta: string
    published: string
    updated: string
    readTime: string
    readTimeUnit: string
    toc: string
    navLabel: string
    prev: string
    next: string
    notFound: string
    notFoundHint: string
    backToBlog: string
    footnoteRef: string
    footnotesTitle: string
    backToReference: string
    galleryLabel: string
    tableLabel: string
    embedFallback: string
    unsupportedBlock: string
    calloutTones: {
      note: string
      tip: string
      warning: string
      important: string
    }
  }
  testimonials: {
    rolesLabel: string
    relatedProject: string
    relatedProjects: string
    relatedExperience: string
    relatedExperiences: string
    generalReview: string
    viewAll: string
    ratingLabel: string
  }
  reviews: {
    meta: {
      accessTitle: string
      accessDescription: string
      panelTitle: string
      panelDescription: string
    }
    index: {
      back: string
      countLabel: string
      countLabelSingle: string
      ratingSummary: string
    }
    invite: {
      eyebrow: string
      emptyEyebrow: string
      emptyTitle: string
      emptyBody: string
    }
    access: {
      eyebrow: string
      title: string
      lead: string
      back: string
      steps: { index: string; title: string; body: string }[]
      cardLabel: string
      cardTitle: string
      cardBody: string
      google: string
      googleLoading: string
      signingIn: string
      redirecting: string
      note: string
      noscript: string
    }
    panel: {
      eyebrow: string
      title: string
      lead: string
      back: string
      checking: string
      redirecting: string
      noscript: string
      sessionLabel: string
      switchAccount: string
      signOut: { title: string; body: string; cancel: string; confirm: string }
      sections: { relations: string; testimonial: string; publish: string }
      fields: {
        rolesLabel: string
        rolesHint: string
        rolesPlaceholder: string
        rolesRemove: string
        rolesFull: string
        rolesInvalid: string
        relationLabel: string
        relationHint: string
        relationOptional: string
        experienceGroup: string
        projectGroup: string
        relationMax: string
        ratingLabel: string
        ratingHint: string
        ratingOption: string
        quoteLabel: string
        quoteHint: string
        quotePlaceholder: string
      }
      actions: {
        publish: string
        publishing: string
        save: string
        saving: string
        discard: string
        edit: string
        home: string
      }
      preview: {
        title: string
        note: string
        pending: string
        placeholder: string
        rolesPlaceholder: string
        jump: string
      }
      status: {
        pendingTitle: string
        pendingBody: string
        approvedTitle: string
        approvedBody: string
        approvedAction: string
        submittedTitle: string
        submittedBody: string
        invalidTitle: string
        errorTitle: string
      }
      errors: {
        auth: Record<AuthErrorKey, string>
        publish: Record<PublishErrorKey, string>
        validation: Record<ReviewDraftIssue, string>
      }
      consent: string
      contact: string
    }
  }
  contact: {
    form: {
      eyebrow: string
      sessionLabel: string
      sessionLoading: string
      sessionGuest: string
      signIn: string
      signingIn: string
      changeAccount: string
      authErrors: Record<AuthErrorKey, string>
      subjectLabel: string
      subjectPlaceholder: string
      messageLabel: string
      messagePlaceholder: string
      submit: string
      sending: string
      copyEmail: string
      copied: string
      copyFailed: string
      successTitle: string
      successBody: string
      sendAnother: string
      errorTitle: string
      noscript: string
      errors: Record<ContactFieldIssue, string>
      submitErrors: Record<ContactSubmitErrorKey, string>
    }
  }
  footer: {
    sectionsLabel: string
    contactLabel: string
    reviewsLabel: string
  }
  notFound: {
    title: string
    home: string
  }
  ui: {
    skipToContent: string
    opensInNewTab: string
    showMoreTechnologies: string
    showLess: string
    carouselPrev: string
    carouselNext: string
    loadingContent: string
    errorContent: string
    retryContent: string
    emptyContent: string
    availableLanguages: string
    mainServicesLabel: string
    additionalServicesLabel: string
    contactCta: string
    writeEmailPrefix: string
    whatsappMessagePrefix: string
    openLinkPrefix: string
    whatsappLink: string
    emailChannelLabel: string
    whatsappChannelLabel: string
    whatsappGreeting: string
    copyLabel: string
    credentialLabel: string
    viewCvLabel: string
    identityPlate: {
      header: string
      since: string
      languages: string
      status: string
      availableShort: string
      dossier: string
      base: string
    }
  }
}

export const content: Record<Locale, SiteContent> = {
  es: {
    nav: {
      links: [
        { id: 'experience', label: 'Experiencia' },
        { id: 'projects', label: 'Proyectos' },
        { id: 'contact', label: 'Contacto' },
        { id: 'about', label: 'Sobre mí' },
        { id: 'services', label: 'Servicios' },
        { id: 'skills', label: 'Habilidades' },
        { id: 'stack', label: 'Stack' },
        { id: 'ai', label: 'IA' },
        { id: 'blog', label: 'Blog' },
      ],
      navLabel: 'Navegación principal',
      openMenu: 'Abrir menú',
      closeMenu: 'Cerrar menú',
      themeToggle: 'Cambiar tema',
      languageLabel: 'Idioma',
      homeBreadcrumb: 'Inicio',
      breadcrumbLabel: 'Ruta de navegación',
    },
    hero: {
      imageAlt: 'Placa de identidad con las iniciales NSB en cian, retícula y marcas de registro',
      primaryAction: 'Ver proyectos',
      secondaryAction: 'Escríbeme',
    },
    about: {
      recordLabel: 'FICHA',
      rolesLabel: 'ROLES DESEMPEÑADOS',
      plate: {
        header: 'PLACA 01 // PERSONA',
        structure: 'Estructura',
        design: 'Diseño',
      },
    },
    skills: {
      areasKeys: 'Usa las flechas, Inicio y Fin para cambiar de área.',
      areasLabel: 'ÁREAS DE TRABAJO',
      areasAction: 'ÁREA SELECCIONADA',
      practicesLabel: 'PRÁCTICAS TRANSVERSALES',
      aiAction: 'Cómo desarrollo con IA',
      closeAction: 'Ver proyectos',
    },
    stack: {
      technologiesLabel: 'tecnologías',
      areasLabel: 'áreas',
      coreLabel: 'NÚCLEO',
    },
    experience: {
      downloadCv: 'Descargar CV',
    },
    projects: {
      projectLabel: 'PROYECTO VINCULADO',
      projectsLabel: 'PROYECTOS VINCULADOS',
      reviewLabel: 'RESEÑA VINCULADA',
      reviewsLabel: 'RESEÑAS VINCULADAS',
      experienceLabel: 'EXPERIENCIA VINCULADA',
      experiencesLabel: 'EXPERIENCIAS VINCULADAS',
      viewAll: 'Ver todos los proyectos',
      viewProject: 'Ver proyecto',
      linksLabel: 'ENLACES',
      repositoriesLabel: 'REPOSITORIOS',
      relationsLabel: 'VÍNCULOS',
      viewSnippet: 'Ver fragmento',
      hideSnippet: 'Ocultar fragmento',
      codeLabel: 'CÓDIGO',
      privateCode: 'CÓDIGO PRIVADO',
      privateLabel: 'PRIVADO',
      publicLabel: 'PÚBLICO',
      collaborationLabel: 'COLABORACIÓN',
      featuredLabel: 'PRINCIPAL',
    },
    projectsPage: {
      back: 'Volver al portfolio',
      filterLabel: 'Filtrar proyectos',
      filters: {
        all: 'Todos',
        own: 'Directos',
        collaborations: 'Colaboraciones',
      },
      countLabel: 'proyectos',
      empty: 'No hay proyectos en esta categoría.',
    },
    blog: {
      minLabel: 'MIN',
      readMore: 'LEER ARTÍCULO',
      viewAll: 'Ver todos los artículos',
    },
    blogPage: {
      back: 'Volver al inicio',
      countLabel: 'ARTÍCULOS PUBLICADOS',
      featured: 'MÁS RECIENTE',
      highlighted: 'DESTACADO',
      readMore: 'Leer artículo',
      minLabel: 'MIN',
    },
    articlePage: {
      back: 'Volver al blog',
      metaLabel: 'Metadatos del artículo',
      authorLabel: 'AUTOR',
      authorCta: 'Trabajemos juntos',
      published: 'PUBLICADO',
      updated: 'ÚLTIMA EDICIÓN',
      readTime: 'LECTURA',
      readTimeUnit: 'MIN',
      toc: 'EN ESTE ARTÍCULO',
      navLabel: 'Artículos adyacentes',
      prev: 'ANTERIOR',
      next: 'SIGUIENTE',
      notFound: 'Este artículo no existe o fue movido.',
      notFoundHint: 'Vuelve al índice para leer lo último publicado.',
      backToBlog: 'Ir al blog',
      footnoteRef: 'Nota',
      footnotesTitle: 'NOTAS',
      backToReference: 'Volver a la referencia',
      galleryLabel: 'Galería de imágenes',
      tableLabel: 'Tabla',
      embedFallback: 'Abrir contenido incrustado',
      unsupportedBlock: 'Este bloque de contenido no es compatible con esta versión del sitio.',
      calloutTones: {
        note: 'NOTA',
        tip: 'CONSEJO',
        warning: 'ADVERTENCIA',
        important: 'IMPORTANTE',
      },
    },
    testimonials: {
      rolesLabel: 'Roles',
      relatedProject: 'PROYECTO',
      relatedProjects: 'PROYECTOS',
      relatedExperience: 'EXPERIENCIA',
      relatedExperiences: 'EXPERIENCIAS',
      generalReview: 'EXPERIENCIA GENERAL',
      viewAll: 'Ver todas las reseñas',
      ratingLabel: 'Valoración: {n} de 5 estrellas',
    },
    reviews: {
      meta: {
        accessTitle: 'Deja tu reseña',
        accessDescription:
          'Inicia sesión con Google y deja una reseña.',
        panelTitle: 'Tu reseña',
        panelDescription:
          'Escribe y envía una reseña de tu trabajo.',
      },
      index: {
        back: 'Volver al inicio',
        countLabel: 'reseñas publicadas',
        countLabelSingle: 'reseña publicada',
        ratingSummary: 'valoración media',
      },
      invite: {
        eyebrow: 'RESEÑAS ABIERTAS',
        emptyEyebrow: 'AÚN NO HAY RESEÑAS',
        emptyTitle: 'Tu reseña puede ser la primera.',
        emptyBody: 'Cuéntame en qué trabajamos y qué cambió.',
      },
      access: {
        eyebrow: 'RESEÑAS',
        title: 'Deja tu reseña',
        lead: 'Cuéntame qué hicimos juntos y qué cambió.',
        back: 'Volver a las reseñas',
        steps: [
          {
            index: '01',
            title: 'Entra con Google',
            body: 'Tu información viene de Google.',
          },
          {
            index: '02',
            title: 'Escribe y revisa',
            body: 'Cuéntame qué problema resolvimos y qué cambió.',
          },
          {
            index: '03',
            title: 'Envíala',
            body: 'Envía tu reseña cuando estés conforme.',
          },
        ],
        cardLabel: 'ACCESO · GOOGLE',
        cardTitle: 'Cuéntame tu experiencia.',
        cardBody: 'Solo te tomará un minuto.',
        google: 'Continuar con Google',
        googleLoading: 'Preparando acceso…',
        signingIn: 'Esperando a Google…',
        redirecting: 'Ya iniciaste sesión. Abriendo tu reseña…',
        note: 'Al continuar, aceptas que tu información se muestre en el portfolio.',
        noscript: 'Activa JavaScript para iniciar sesión con Google.',
      },
      panel: {
        eyebrow: 'RESEÑAS',
        title: 'Tu reseña',
        lead: 'Escribe tu reseña, revísala en la vista previa y envíala.',
        back: 'Volver a las reseñas',
        checking: 'Comprobando sesión…',
        redirecting: 'Redirigiendo al acceso…',
        noscript:
          'Activa JavaScript para comprobar tu sesión y enviar la reseña.',
        sessionLabel: 'SESIÓN DE GOOGLE',
        switchAccount: 'Cambiar cuenta',
        signOut: {
          title: '¿Salir de esta cuenta?',
          body: 'Si tienes cambios sin enviar, se perderán.',
          cancel: 'Seguir editando',
          confirm: 'Salir de todos modos',
        },
        sections: {
          relations: 'CONTEXTO',
          testimonial: 'SOBRE TU EXPERIENCIA',
          publish: 'ENVIAR',
        },
        fields: {
          rolesLabel: 'TUS ROLES',
          rolesHint: 'Por ejemplo: cliente, colega o líder de proyecto.',
          rolesPlaceholder: 'Añade un rol y pulsa Enter',
          rolesRemove: 'Eliminar rol',
          rolesFull: 'Puedes añadir hasta 3 roles.',
          rolesInvalid: 'Cada rol debe tener entre 2 y 60 caracteres.',
          relationLabel: 'EXPERIENCIA O PROYECTO',
          relationHint: 'Opcional. Selecciona el trabajo que quieres mencionar.',
          relationOptional: 'También puedes dejar una reseña general.',
          experienceGroup: 'Experiencia laboral',
          projectGroup: 'Proyectos',
          relationMax: 'Puedes seleccionar hasta 3.',
          ratingLabel: 'TU VALORACIÓN',
          ratingHint: 'Elige de 1 a 5 estrellas.',
          ratingOption: '{n} de 5 estrellas',
          quoteLabel: 'TU RESEÑA',
          quoteHint: 'Entre 40 y 400 caracteres.',
          quotePlaceholder:
            '¿Qué problema resolvimos? ¿Qué cambió? ¿Cómo fue trabajar juntos?',
        },
        actions: {
          publish: 'Enviar reseña',
          publishing: 'Enviando…',
          save: 'Guardar cambios',
          saving: 'Guardando…',
          discard: 'Descartar cambios',
          edit: 'Editar reseña',
          home: 'Volver al inicio',
        },
        preview: {
          title: 'VISTA PREVIA',
          note: 'Así se verá tu reseña en el portfolio.',
          pending: 'BORRADOR',
          placeholder: 'Tu reseña aparecerá aquí.',
          rolesPlaceholder: 'Tu rol',
          jump: 'Ver vista previa',
        },
        status: {
          pendingTitle: 'Reseña recibida',
          pendingBody: 'La revisaré en breve. Mientras tanto, puedes editarla.',
          approvedTitle: 'Tu reseña ya está publicada.',
          approvedBody: 'Si necesitas corregir algo, escríbeme y lo actualizo.',
          approvedAction: 'Ver las reseñas',
          submittedTitle: 'Reseña enviada',
          submittedBody: 'Gracias. La revisaré en breve.',
          invalidTitle: 'Revisa los campos marcados.',
          errorTitle: 'No pudimos enviar tu reseña.',
        },
        errors: {
          auth: {
            cancelled: '',
            'popup-blocked':
              'Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.',
            'unauthorized-domain':
              'El inicio de sesión no está disponible en este dominio.',
            network:
              'No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.',
            'unsupported-environment':
              'Este navegador no permite el inicio de sesión. Abre el enlace en un navegador estándar.',
            'storage-unsupported':
              'Tu navegador bloqueó el almacenamiento necesario. Activa las cookies o usa una ventana normal.',
            'provider-disabled': 'El acceso con Google no está habilitado.',
            'email-missing': 'No pudimos obtener tu correo de Google.',
            unknown: 'No pudimos iniciar sesión con Google. Inténtalo de nuevo.',
          },
          publish: {
            'permission-denied': 'Inténtalo de nuevo.',
            network:
              'No pudimos conectar. Tu texto sigue aquí. Inténtalo de nuevo.',
            quota:
              'Hay demasiadas solicitudes ahora. Inténtalo en unos minutos.',
            'invalid-document':
              'No pudimos leer tu reseña guardada. Recarga la página o escríbeme.',
            unknown:
              'Tu texto sigue aquí. Inténtalo de nuevo.',
          },
          validation: {
            'roles-required': 'Añade al menos un rol.',
            'roles-max': 'Puedes añadir hasta 3 roles.',
            'role-length': 'Cada rol debe tener entre 2 y 60 caracteres.',
            'quote-min': 'Escribe al menos 40 caracteres.',
            'quote-max': 'La reseña no puede superar los 400 caracteres.',
            'relations-max': 'Puedes seleccionar hasta 3.',
            'anchor-invalid': 'No pudimos preparar la reseña. Recarga la página.',
            'locale-invalid': 'Elige un idioma para la reseña.',
            'rating-required': 'Elige una valoración de 1 a 5 estrellas.',
            'rating-invalid': 'La valoración debe ser un número entero entre 1 y 5.',
          },
        },
        consent:
          'Al enviar, aceptas que tu información se muestre en el portfolio.',
        contact: 'Escríbeme',
      },
    },
    contact: {
      form: {
        eyebrow: 'FORMULARIO',
        sessionLabel: 'SESIÓN DE GOOGLE',
        sessionLoading: 'Comprobando tu sesión…',
        sessionGuest:
          'Para enviar el formulario, inicia sesión con Google. Usaremos el nombre y el correo de tu cuenta para responderte.',
        signIn: 'Continuar con Google',
        signingIn: 'Conectando…',
        changeAccount: 'Cambiar cuenta',
        authErrors: {
          cancelled: '',
          'popup-blocked':
            'Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.',
          'unauthorized-domain': 'El inicio de sesión no está disponible en este dominio.',
          network: 'No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.',
          'unsupported-environment':
            'Este navegador no permite el inicio de sesión. Abre el enlace en un navegador estándar.',
          'storage-unsupported':
            'Tu navegador bloqueó el almacenamiento necesario. Activa las cookies o usa una ventana normal.',
          'provider-disabled': 'El acceso con Google no está habilitado.',
          'email-missing': 'No pudimos obtener tu correo de Google.',
          unknown: 'No pudimos iniciar sesión con Google. Inténtalo de nuevo.',
        },
        subjectLabel: 'ASUNTO',
        subjectPlaceholder: 'De qué quieres hablar',
        messageLabel: 'MENSAJE',
        messagePlaceholder: 'Qué necesitas construir, mantener o resolver',
        submit: 'Enviar mensaje',
        sending: 'Enviando…',
        copyEmail: 'Copiar correo',
        copied: 'Correo copiado al portapapeles.',
        copyFailed: 'Tu navegador no permitió copiar. Escríbelo a mano.',
        successTitle: 'Mensaje enviado',
        successBody: 'Gracias. Te responderé al correo de tu cuenta de Google.',
        sendAnother: 'Enviar otro mensaje',
        errorTitle: 'No se pudo enviar',
        noscript:
          'El formulario necesita JavaScript. Escríbeme por correo o por WhatsApp.',
        errors: {
          'subject-required': 'Escribe el asunto.',
          'subject-min': 'El asunto es demasiado corto.',
          'subject-max': 'El asunto admite hasta 120 caracteres.',
          'message-required': 'Escribe tu mensaje.',
          'message-min': 'El mensaje debe tener al menos 10 caracteres.',
          'message-max': 'El mensaje admite hasta 2000 caracteres.',
        },
        submitErrors: {
          'permission-denied':
            'El envío no está disponible ahora. Escríbeme directo por correo.',
          network: 'No hay conexión. Revisa tu red e inténtalo de nuevo.',
          quota: 'El formulario está recibiendo demasiados mensajes. Escríbeme por correo.',
          unknown: 'Algo falló al enviar. Inténtalo de nuevo o escríbeme por correo.',
        },
      },
    },
    footer: {
      sectionsLabel: 'SECCIONES',
      contactLabel: 'CONTACTO',
      reviewsLabel: 'Reseñas',
    },
    notFound: {
      title: 'Página no encontrada',
      home: 'Volver al inicio',
    },
    ui: {
      skipToContent: 'Saltar al contenido',
      opensInNewTab: 'Se abre en una pestaña nueva',
      showMoreTechnologies: 'Mostrar más tecnologías y conceptos',
      showLess: 'Mostrar menos',
      carouselPrev: 'Proyecto anterior',
      carouselNext: 'Proyecto siguiente',
      loadingContent: 'Cargando contenido…',
      errorContent: 'No se pudo cargar este contenido.',
      retryContent: 'Reintentar',
      emptyContent: 'Todavía no hay contenido disponible.',
      availableLanguages: 'Idiomas disponibles',
      mainServicesLabel: 'Servicios principales',
      additionalServicesLabel: 'Servicios complementarios',
      contactCta: 'Contacto',
      writeEmailPrefix: 'Escribir un correo a',
      whatsappMessagePrefix: 'Escribir por WhatsApp al',
      openLinkPrefix: 'Abrir',
      whatsappLink: 'WhatsApp',
      emailChannelLabel: 'Correo',
      whatsappChannelLabel: 'WhatsApp',
      whatsappGreeting: 'Hola Said, me gustaría conversar sobre un proyecto.',
      copyLabel: 'Copiar',
      credentialLabel: 'Ver credencial',
      viewCvLabel: 'Ver CV (PDF)',
      identityPlate: {
        header: 'PLACA 00 // IDENTIDAD',
        since: 'Desde 2022',
        languages: 'Español / Inglés',
        status: 'ESTADO',
        availableShort: 'Disponible',
        dossier: 'EXPEDIENTE',
        base: 'BASE',
      },
    },
  },
  en: {
    nav: {
      links: [
        { id: 'experience', label: 'Experience' },
        { id: 'projects', label: 'Projects' },
        { id: 'contact', label: 'Contact' },
        { id: 'about', label: 'About' },
        { id: 'services', label: 'Services' },
        { id: 'skills', label: 'Skills' },
        { id: 'stack', label: 'Stack' },
        { id: 'ai', label: 'AI' },
        { id: 'blog', label: 'Blog' },
      ],
      navLabel: 'Main navigation',
      openMenu: 'Open menu',
      closeMenu: 'Close menu',
      themeToggle: 'Change theme',
      languageLabel: 'Language',
      homeBreadcrumb: 'Home',
      breadcrumbLabel: 'Breadcrumb',
    },
    hero: {
      imageAlt: 'Identity plate with the initials NSB in cyan, a grid and registration marks',
      primaryAction: 'See projects',
      secondaryAction: 'Get in touch',
    },
    about: {
      recordLabel: 'RECORD',
      rolesLabel: 'ROLES HELD',
      plate: {
        header: 'PLATE 01 // PERSONNEL',
        structure: 'Structure',
        design: 'Design',
      },
    },
    skills: {
      areasKeys: 'Use the arrow keys, Home and End to change areas.',
      areasLabel: 'WORK AREAS',
      areasAction: 'SELECTED AREA',
      practicesLabel: 'CROSS-CUTTING PRACTICES',
      aiAction: 'How I develop with AI',
      closeAction: 'View projects',
    },
    stack: {
      technologiesLabel: 'technologies',
      areasLabel: 'areas',
      coreLabel: 'CORE',
    },
    experience: {
      downloadCv: 'Download CV (ES)',
    },
    projects: {
      projectLabel: 'LINKED PROJECT',
      projectsLabel: 'LINKED PROJECTS',
      reviewLabel: 'LINKED REVIEW',
      reviewsLabel: 'LINKED REVIEWS',
      experienceLabel: 'LINKED EXPERIENCE',
      experiencesLabel: 'LINKED EXPERIENCES',
      viewAll: 'View all projects',
      viewProject: 'View project',
      linksLabel: 'LINKS',
      repositoriesLabel: 'REPOSITORIES',
      relationsLabel: 'RELATIONS',
      viewSnippet: 'View snippet',
      hideSnippet: 'Hide snippet',
      codeLabel: 'CODE',
      privateCode: 'PRIVATE CODE',
      privateLabel: 'PRIVATE',
      publicLabel: 'PUBLIC',
      collaborationLabel: 'COLLABORATION',
      featuredLabel: 'FEATURED',
    },
    projectsPage: {
      back: 'Back to portfolio',
      filterLabel: 'Filter projects',
      filters: {
        all: 'All',
        own: 'Direct',
        collaborations: 'Collaborations',
      },
      countLabel: 'projects',
      empty: 'No projects in this category.',
    },
    blog: {
      minLabel: 'MIN',
      readMore: 'READ ARTICLE',
      viewAll: 'View all articles',
    },
    blogPage: {
      back: 'Back to home',
      countLabel: 'PUBLISHED ARTICLES',
      featured: 'LATEST',
      highlighted: 'FEATURED',
      readMore: 'Read article',
      minLabel: 'MIN',
    },
    articlePage: {
      back: 'Back to blog',
      metaLabel: 'Article metadata',
      authorLabel: 'AUTHOR',
      authorCta: 'Work with me',
      published: 'PUBLISHED',
      updated: 'LAST EDITED',
      readTime: 'READING',
      readTimeUnit: 'MIN',
      toc: 'IN THIS ARTICLE',
      navLabel: 'Adjacent articles',
      prev: 'PREVIOUS',
      next: 'NEXT',
      notFound: 'This article does not exist or was moved.',
      notFoundHint: 'Head back to the index to read the latest published piece.',
      backToBlog: 'Go to blog',
      footnoteRef: 'Note',
      footnotesTitle: 'NOTES',
      backToReference: 'Back to reference',
      galleryLabel: 'Image gallery',
      tableLabel: 'Table',
      embedFallback: 'Open embedded content',
      unsupportedBlock: 'This content block is not supported by this version of the site.',
      calloutTones: {
        note: 'NOTE',
        tip: 'TIP',
        warning: 'WARNING',
        important: 'IMPORTANT',
      },
    },
    testimonials: {
      rolesLabel: 'Roles',
      relatedProject: 'PROJECT',
      relatedProjects: 'PROJECTS',
      relatedExperience: 'EXPERIENCE',
      relatedExperiences: 'EXPERIENCES',
      generalReview: 'GENERAL EXPERIENCE',
      viewAll: 'View all reviews',
      ratingLabel: 'Rating: {n} out of 5 stars',
    },
    reviews: {
      meta: {
        accessTitle: 'Leave a review',
        accessDescription:
          'Sign in with Google and leave a review.',
        panelTitle: 'Your review',
        panelDescription: 'Write and send a review of your work.',
      },
      index: {
        back: 'Back to home',
        countLabel: 'published reviews',
        countLabelSingle: 'published review',
        ratingSummary: 'average rating',
      },
      invite: {
        eyebrow: 'REVIEWS OPEN',
        emptyEyebrow: 'NO REVIEWS YET',
        emptyTitle: 'Your review can be the first.',
        emptyBody: 'Tell me what we worked on and what changed.',
      },
      access: {
        eyebrow: 'REVIEWS',
        title: 'Leave your review',
        lead: 'Tell me what we built together and what changed.',
        back: 'Back to reviews',
        steps: [
          {
            index: '01',
            title: 'Sign in with Google',
            body: 'Your information comes from Google.',
          },
          {
            index: '02',
            title: 'Write and review',
            body: 'Tell me what problem we solved and what changed.',
          },
          {
            index: '03',
            title: 'Send it',
            body: 'Send your review when you are happy with it.',
          },
        ],
        cardLabel: 'ACCESS · GOOGLE',
        cardTitle: 'Share your experience.',
        cardBody: 'It will only take a minute.',
        google: 'Continue with Google',
        googleLoading: 'Preparing access…',
        signingIn: 'Waiting for Google…',
        redirecting: 'You are signed in. Opening your review…',
        note: 'By continuing, you agree that your information will be shown on the portfolio.',
        noscript: 'Enable JavaScript to sign in with Google.',
      },
      panel: {
        eyebrow: 'REVIEWS',
        title: 'Your review',
        lead: 'Write your review, check the preview and send it.',
        back: 'Back to reviews',
        checking: 'Checking session…',
        redirecting: 'Redirecting to sign-in…',
        noscript:
          'Enable JavaScript to check your session and send the review.',
        sessionLabel: 'GOOGLE SESSION',
        switchAccount: 'Switch account',
        signOut: {
          title: 'Sign out of this account?',
          body: 'If you have unsent changes, they will be lost.',
          cancel: 'Keep editing',
          confirm: 'Sign out anyway',
        },
        sections: {
          relations: 'CONTEXT',
          testimonial: 'ABOUT YOUR EXPERIENCE',
          publish: 'SEND',
        },
        fields: {
          rolesLabel: 'YOUR ROLES',
          rolesHint: 'For example: client, colleague or project lead.',
          rolesPlaceholder: 'Add a role and press Enter',
          rolesRemove: 'Remove role',
          rolesFull: 'You can add up to 3 roles.',
          rolesInvalid: 'Each role must be between 2 and 60 characters.',
          relationLabel: 'EXPERIENCE OR PROJECT',
          relationHint: 'Optional. Select the work you want to mention.',
          relationOptional: 'You can also leave a general review.',
          experienceGroup: 'Work experience',
          projectGroup: 'Projects',
          relationMax: 'You can select up to 3.',
          ratingLabel: 'YOUR RATING',
          ratingHint: 'Choose from 1 to 5 stars.',
          ratingOption: '{n} out of 5 stars',
          quoteLabel: 'YOUR REVIEW',
          quoteHint: 'Between 40 and 400 characters.',
          quotePlaceholder:
            'What problem did we solve? What changed? What was it like to work together?',
        },
        actions: {
          publish: 'Send review',
          publishing: 'Sending…',
          save: 'Save changes',
          saving: 'Saving…',
          discard: 'Discard changes',
          edit: 'Edit review',
          home: 'Back to home',
        },
        preview: {
          title: 'PREVIEW',
          note: 'This is how your review will look on the portfolio.',
          pending: 'DRAFT',
          placeholder: 'Your review will appear here.',
          rolesPlaceholder: 'Your role',
          jump: 'View preview',
        },
        status: {
          pendingTitle: 'Review received',
          pendingBody: 'I will review it shortly. In the meantime, you can edit it.',
          approvedTitle: 'Your review is published.',
          approvedBody: 'If you need to correct something, write to me and I will update it.',
          approvedAction: 'View reviews',
          submittedTitle: 'Review sent',
          submittedBody: 'Thank you. I will review it shortly.',
          invalidTitle: 'Check the highlighted fields.',
          errorTitle: 'We could not send your review.',
        },
        errors: {
          auth: {
            cancelled: '',
            'popup-blocked':
              'Your browser blocked the Google window. Allow pop-ups and try again.',
            'unauthorized-domain': 'Sign-in is not available on this domain.',
            network: 'We could not connect. Check your connection and try again.',
            'unsupported-environment':
              'This browser does not support sign-in. Open the link in a standard browser.',
            'storage-unsupported':
              'Your browser blocked the required storage. Enable cookies or use a normal window.',
            'provider-disabled': 'Google sign-in is not enabled.',
            'email-missing': 'We could not get your Google email.',
            unknown: 'We could not sign in with Google. Please try again.',
          },
          publish: {
            'permission-denied': 'Please try again.',
            network:
              'We could not connect. Your text is still here. Please try again.',
            quota: 'There are too many requests right now. Try again in a few minutes.',
            'invalid-document':
              'We could not read your saved review. Reload the page or write to me.',
            unknown:
              'Your text is still here. Please try again.',
          },
          validation: {
            'roles-required': 'Add at least one role.',
            'roles-max': 'You can add up to 3 roles.',
            'role-length': 'Each role must be between 2 and 60 characters.',
            'quote-min': 'Write at least 40 characters.',
            'quote-max': 'The review cannot exceed 400 characters.',
            'relations-max': 'You can select up to 3.',
            'anchor-invalid': 'We could not prepare the review. Reload the page.',
            'locale-invalid': 'Choose a language for the review.',
            'rating-required': 'Choose a rating from 1 to 5 stars.',
            'rating-invalid': 'The rating must be a whole number between 1 and 5.',
          },
        },
        consent:
          'By sending, you agree that your information will be shown on the portfolio.',
        contact: 'Write to me',
      },
    },
    contact: {
      form: {
        eyebrow: 'FORM',
        sessionLabel: 'GOOGLE SESSION',
        sessionLoading: 'Checking your session…',
        sessionGuest:
          'Sign in with Google to send the form. We will use your account name and email to reply.',
        signIn: 'Continue with Google',
        signingIn: 'Connecting…',
        changeAccount: 'Switch account',
        authErrors: {
          cancelled: '',
          'popup-blocked':
            'Your browser blocked the Google window. Allow pop-ups and try again.',
          'unauthorized-domain': 'Sign-in is not available on this domain.',
          network: 'We could not connect. Check your connection and try again.',
          'unsupported-environment':
            'This browser does not support sign-in. Open the link in a standard browser.',
          'storage-unsupported':
            'Your browser blocked the required storage. Enable cookies or use a normal window.',
          'provider-disabled': 'Google sign-in is not enabled.',
          'email-missing': 'We could not get your Google email.',
          unknown: 'We could not sign in with Google. Please try again.',
        },
        subjectLabel: 'SUBJECT',
        subjectPlaceholder: 'What this is about',
        messageLabel: 'MESSAGE',
        messagePlaceholder: 'What you need to build, maintain or solve',
        submit: 'Send message',
        sending: 'Sending…',
        copyEmail: 'Copy email',
        copied: 'Email copied to clipboard.',
        copyFailed: 'Your browser did not allow copying. Write it down manually.',
        successTitle: 'Message sent',
        successBody: 'Thank you. I will reply to the email on your Google account.',
        sendAnother: 'Send another message',
        errorTitle: 'Could not send',
        noscript:
          'This form needs JavaScript. Write to me by email or send a WhatsApp message.',
        errors: {
          'subject-required': 'Enter a subject.',
          'subject-min': 'The subject is too short.',
          'subject-max': 'The subject accepts up to 120 characters.',
          'message-required': 'Write your message.',
          'message-min': 'The message must be at least 10 characters.',
          'message-max': 'The message accepts up to 2000 characters.',
        },
        submitErrors: {
          'permission-denied':
            'Sending is unavailable right now. Write to me directly by email.',
          network: 'There is no connection. Check your network and try again.',
          quota: 'The form is receiving too many messages. Write to me by email.',
          unknown: 'Something failed while sending. Try again or write to me by email.',
        },
      },
    },
    footer: {
      sectionsLabel: 'SECTIONS',
      contactLabel: 'CONTACT',
      reviewsLabel: 'Reviews',
    },
    notFound: {
      title: 'Page not found',
      home: 'Back to home',
    },
    ui: {
      skipToContent: 'Skip to content',
      opensInNewTab: 'Opens in a new tab',
      showMoreTechnologies: 'Show more technologies and concepts',
      showLess: 'Show less',
      carouselPrev: 'Previous project',
      carouselNext: 'Next project',
      loadingContent: 'Loading content…',
      errorContent: 'This content could not be loaded.',
      retryContent: 'Try again',
      emptyContent: 'No content is available yet.',
      availableLanguages: 'Available languages',
      mainServicesLabel: 'Main services',
      additionalServicesLabel: 'Additional services',
      contactCta: 'Contact',
      writeEmailPrefix: 'Write an email to',
      whatsappMessagePrefix: 'Message',
      openLinkPrefix: 'Open',
      whatsappLink: 'WhatsApp',
      emailChannelLabel: 'Email',
      whatsappChannelLabel: 'WhatsApp',
      whatsappGreeting: 'Hi Said, I would like to talk about a project.',
      copyLabel: 'Copy',
      credentialLabel: 'View credential',
      viewCvLabel: 'View CV (PDF)',
      identityPlate: {
        header: 'PLATE 00 // IDENTITY',
        since: 'Since 2022',
        languages: 'Spanish / English',
        status: 'STATUS',
        availableShort: 'Available',
        dossier: 'DOSSIER',
        base: 'BASE',
      },
    },
  },
}
