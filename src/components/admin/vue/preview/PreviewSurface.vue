<script setup lang="ts">
import { computed, toRef } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import type { Locale } from '@/data/content'
import type { Theme } from '@/stores/theme'
import { sectionIds, type SectionId } from '@/data/schemas/siteSection'
import { homePath, projectsPath, blogPath, articlePath } from '@/data/paths'
import { projectOnHome } from '@/data/projects'
import { providePreferences } from '@/composables/usePreferences'
import { provideTechnologyCatalog } from '@/composables/useTechnologyCatalog'
import TechReference from '@/components/ui/vue/TechReference.vue'
import { provideSurfaceContext } from '@/composables/useSurfaceContext'
import { provideRoute } from '@/router/astroRouter'
import type { PreviewContentModel } from './previewModel'
import PreviewNotice from './PreviewNotice.vue'
import PreviewSeoPage from './PreviewSeoPage.vue'
import SiteHeaderView from '@/components/chrome/vue/SiteHeaderView.vue'
import SiteFooterView from '@/components/chrome/vue/SiteFooterView.vue'
import HeroSectionView from '@/components/home/vue/HeroSectionView.vue'
import StatsSectionView from '@/components/home/vue/StatsSectionView.vue'
import AboutSectionView from '@/components/home/vue/AboutSectionView.vue'
import ServicesSectionView from '@/components/home/vue/ServicesSectionView.vue'
import SkillsSectionView from '@/components/home/vue/SkillsSectionView.vue'
import StackSection from '@/components/home/vue/StackSection.vue'
import AiSection from '@/components/home/vue/AiSection.vue'
import StackGroupView from '@/components/home/vue/StackGroupView.vue'
import StackTileView from '@/components/home/vue/StackTileView.vue'
import ExperienceSection from '@/components/home/vue/ExperienceSection.vue'
import ExperienceEntryView from '@/components/home/vue/ExperienceEntryView.vue'
import EducationSection from '@/components/home/vue/EducationSection.vue'
import EducationItemView from '@/components/home/vue/EducationItemView.vue'
import CertificationsSection from '@/components/home/vue/CertificationsSection.vue'
import CertificationItemView from '@/components/home/vue/CertificationItemView.vue'
import TestimonialsSection from '@/components/home/vue/TestimonialsSection.vue'
import ContactSection from '@/components/home/vue/ContactSection.vue'
import ProjectsSection from '@/components/projects/vue/ProjectsSection.vue'
import FeaturedProjectView from '@/components/projects/vue/FeaturedProjectView.vue'
import ProjectTile from '@/components/projects/vue/ProjectTile.vue'
import ProjectsIndexIntro from '@/components/projects/vue/ProjectsIndexIntro.vue'
import BlogSection from '@/components/blog/vue/BlogSection.vue'
import BlogIndexIntro from '@/components/blog/vue/BlogIndexIntro.vue'
import ArticleView from '@/components/blog/vue/ArticleView.vue'
import ArticleAuthorCard from '@/components/blog/vue/ArticleAuthorCard.vue'
import ReviewCard from '@/components/reviews/vue/ReviewCard.vue'
import ReviewsIndex from '@/components/reviews/vue/ReviewsIndex.vue'

const props = defineProps<{
  model: PreviewContentModel
  collection: CollectionName
  collectionId: string
  data: Record<string, unknown>
  locale: Locale
  theme: Theme
  surface: string
}>()

provideSurfaceContext({ mode: 'preview' })
provideTechnologyCatalog(() => props.model.stackTechnologies)
providePreferences(() => props.locale, { theme: toRef(props, 'theme') })

const sectionId = computed<SectionId | null>(() => {
  const raw = String(props.data.sectionId ?? props.data.slug ?? '')
  return (sectionIds as readonly string[]).includes(raw) ? raw as SectionId : null
})

const article = computed(() =>
  props.model.articles.find((entry) => entry.id === props.collectionId) ?? null)
const project = computed(() =>
  props.model.projects.find((entry) => entry.id === props.collectionId) ?? null)
const projectInHome = computed(() =>
  project.value ? projectOnHome(project.value, props.model.projects) : false)
const featuredProjects = computed(() => props.model.projects.filter((entry) => entry.featured))
const featuredCount = computed(() => featuredProjects.value.length)
const featuredIndex = computed(() => Math.max(0, featuredProjects.value.findIndex((entry) => entry.id === props.collectionId)))
const reviewIndex = computed(() =>
  props.model.reviews.findIndex((entry) => entry.anchorId === String(props.data.anchorId ?? '')))
const review = computed(() => reviewIndex.value >= 0 ? props.model.reviews[reviewIndex.value]! : null)
const reviewFeatured = computed(() =>
  reviewIndex.value === 0 && props.model.reviews.length !== 2)
const experience = computed(() =>
  props.model.experience.find((entry) => entry.id === props.collectionId) ?? null)
const latestExperienceId = computed(() => {
  const latest = props.model.experience.reduce<typeof props.model.experience[number] | null>(
    (current, entry) => (!current || entry.startMonth > current.startMonth ? entry : current),
    null,
  )
  return latest?.id ?? null
})
const education = computed(() =>
  props.model.education.find((entry) => entry.id === props.collectionId) ?? null)
const educationIndex = computed(() =>
  props.model.education.findIndex((entry) => entry.id === props.collectionId))
const certification = computed(() =>
  props.model.certifications.find((entry) => entry.id === props.collectionId) ?? null)
const certificationIndex = computed(() =>
  props.model.certifications.findIndex((entry) => entry.id === props.collectionId))
const technology = computed(() =>
  props.model.stackTechnologies.find((entry) => entry.id === props.collectionId) ?? null)
const technologyInStack = computed(() =>
  Boolean(technology.value && technology.value.type === 'technology' && technology.value.stackGroupId))
const technologyPosition = computed(() => {
  const selected = technology.value
  if (!selected?.stackGroupId) return null
  const groups = [...props.model.groups].sort((a, b) => a.order - b.order)
  const stack = [...props.model.stackTechnologies]
    .filter((entry) => entry.stackGroupId !== null)
    .sort((a, b) => a.order - b.order)
  const groupIndex = groups.findIndex((group) => group.id === selected.stackGroupId)
  if (groupIndex < 0) return null
  const items = stack.filter((entry) => entry.stackGroupId === selected.stackGroupId)
  const itemIndex = items.findIndex((entry) => entry.id === selected.id)
  if (itemIndex < 0) return null
  return { groupIndex, itemIndex }
})
const stackGroup = computed(() => {
  const groups = [...props.model.groups].sort((a, b) => a.order - b.order)
  const groupIndex = groups.findIndex((group) => group.id === props.collectionId)
  if (groupIndex < 0) return null
  const items = [...props.model.stackTechnologies]
    .filter((entry) => entry.stackGroupId === props.collectionId)
    .sort((a, b) => a.order - b.order)
  return { group: groups[groupIndex]!, items, groupIndex }
})

const page = computed<'home' | 'projects' | 'blog' | 'article'>(() => {
  if (props.collection === 'articles') return 'article'
  if (props.collection === 'projects' && props.surface !== 'home') return 'projects'
  if (props.collection === 'siteSections' && props.surface === 'projects') return 'projects'
  if (props.collection === 'siteSections' && props.surface === 'blog') return 'blog'
  return 'home'
})
const path = computed(() => {
  switch (page.value) {
    case 'projects': return projectsPath(props.locale)
    case 'blog': return blogPath(props.locale)
    case 'article': return articlePath(props.locale, article.value?.slug || 'slug')
    default: return homePath(props.locale)
  }
})
provideRoute(() => page.value, () => props.locale, () => path.value)
</script>

<template>
  <!-- Articles: only the article document, without site chrome or adjacent cards. -->
  <template v-if="collection === 'articles'">
    <ArticleView
      v-if="article"
      :key="article.id"
      :locale="locale"
      :article="article"
      :items="model.articles"
      :show-neighbors="false"
    />
    <PreviewNotice v-else message="No se pudo construir el artículo para la vista previa." />
  </template>

  <!-- Projects: only the selected project card. -->
  <template v-else-if="collection === 'projects'">
    <template v-if="project">
      <div v-if="surface === 'home'" class="p-4 @md:p-5">
        <template v-if="projectInHome">
          <div v-if="project.featured" class="mx-auto w-full max-w-[1100px]">
            <FeaturedProjectView
              :project="project"
              :experiences="model.experience"
              :reviews="model.reviews"
              :index="featuredIndex"
              :count="featuredCount"
              standalone
            />
          </div>
          <div v-else class="mx-auto w-full max-w-[360px]">
            <ProjectTile
              :project="project"
              :experiences="model.experience"
              :reviews="model.reviews"
              variant="preview"
              :heading-level="3"
            />
          </div>
        </template>
        <PreviewNotice
          v-else
          message="Este proyecto no entra en la portada pública: no está destacado y queda fuera del cupo de cinco proyectos del carrusel."
        />
      </div>
      <div v-else class="mx-auto w-full max-w-[420px] p-4 @md:p-5">
        <ProjectTile
          :project="project"
          :experiences="model.experience"
          :reviews="model.reviews"
          variant="index"
          :heading-level="2"
        />
      </div>
    </template>
    <PreviewNotice v-else message="No se pudo construir el proyecto para la vista previa." />
  </template>

  <!-- Reviews: only the selected review card. -->
  <template v-else-if="collection === 'reviews'">
    <div v-if="review" class="mx-auto w-full max-w-[760px] p-4 @md:p-5">
      <ReviewCard
        :review="review"
        :experiences="model.experience"
        :projects="model.projects"
        :featured="reviewFeatured"
      />
    </div>
    <PreviewNotice v-else message="No se pudo construir la reseña para la vista previa." />
  </template>

  <!-- Experience: only the selected entry. -->
  <template v-else-if="collection === 'experience'">
    <div v-if="experience" class="mx-auto w-full max-w-[980px] px-4 pb-4 @md:px-6 @md:pb-5">
      <ExperienceEntryView
        :entry="experience"
        :projects="model.projects"
        :reviews="model.reviews"
        :locale="locale"
        :latest-entry-id="latestExperienceId"
        :index="0"
      />
    </div>
    <PreviewNotice v-else message="No se pudo construir la experiencia para la vista previa." />
  </template>

  <!-- Education: only the selected item. -->
  <template v-else-if="collection === 'education'">
    <div v-if="education" class="mx-auto w-full max-w-[980px] px-4 pb-2 @md:px-6 @md:pb-4">
      <EducationItemView
        :item="education"
        :locale="locale"
        :index="Math.max(0, educationIndex)"
      />
    </div>
    <PreviewNotice v-else message="No se pudo construir la formación para la vista previa." />
  </template>

  <!-- Certifications: only the selected certificate. -->
  <template v-else-if="collection === 'certifications'">
    <div v-if="certification" class="mx-auto w-full max-w-[980px] px-4 pb-2 @md:px-6 @md:pb-4">
      <CertificationItemView
        :item="certification"
        :locale="locale"
        :index="Math.max(0, certificationIndex)"
      />
    </div>
    <PreviewNotice v-else message="No se pudo construir la certificación para la vista previa." />
  </template>

  <!-- Technologies: only the selected public stack tile. -->
  <template v-else-if="collection === 'technologies'">
    <div v-if="technology && technologyInStack && technologyPosition" class="mx-auto w-full max-w-[420px] p-4 @md:p-5">
      <ul class="grid grid-cols-2 gap-2 @sm:grid-cols-3">
        <li class="stack-tile-cell">
          <StackTileView
            :item="technology"
            :locale="locale"
            :dot-corner="technologyPosition.groupIndex === 0 && technologyPosition.itemIndex === 0"
          />
        </li>
      </ul>
    </div>
    <div v-else-if="technology" class="p-5">
      <TechReference :technology="technology" :locale="locale" />
      <PreviewNotice message="Esta referencia no se muestra en el stack público." />
    </div>
    <PreviewNotice v-else message="No se pudo construir la referencia para la vista previa." />
  </template>

  <!-- Stack groups: only the selected group with its technologies. -->
  <template v-else-if="collection === 'stackGroups'">
    <div v-if="stackGroup" class="mx-auto w-full max-w-[1100px] p-4 @md:p-6">
      <StackGroupView
        :group="stackGroup.group"
        :items="stackGroup.items"
        :group-index="stackGroup.groupIndex"
        :locale="locale"
      />
    </div>
    <PreviewNotice v-else message="No se pudo construir el grupo del stack para la vista previa." />
  </template>

  <!-- Fixed chapters: only the selected section or its index intro. -->
  <template v-else-if="collection === 'siteSections'">
    <PreviewSeoPage v-if="surface === 'seo' && (sectionId === 'projects' || sectionId === 'blog' || sectionId === 'reviews')" :section="sectionId" :model="model" :locale="locale" />
    <template v-else-if="sectionId === 'hero'">
      <HeroSectionView :locale="locale" :section="model.sections.hero" :settings="model.settings" />
      <StatsSectionView :locale="locale" :section="model.sections.hero" />
    </template>
    <AboutSectionView v-else-if="sectionId === 'about'" :locale="locale" :section="model.sections.about" :settings="model.settings" />
    <ServicesSectionView v-else-if="sectionId === 'services'" :locale="locale" :section="model.sections.services" />
    <SkillsSectionView v-else-if="sectionId === 'skills'" :locale="locale" :section="model.sections.skills" />
    <StackSection v-else-if="sectionId === 'stack'" :locale="locale" :groups="model.groups" :technologies="model.stackTechnologies" :section="model.sections.stack" />
    <AiSection v-else-if="sectionId === 'ai'" :locale="locale" :section="model.sections.ai" :technologies="model.stackTechnologies" />
    <ExperienceSection v-else-if="sectionId === 'experience'" :locale="locale" :entries="model.experience" :technologies="model.stackTechnologies" :projects="model.projects" :reviews="model.reviews" :section="model.sections.experience" />
    <template v-else-if="sectionId === 'projects'">
      <ProjectsSection
        v-if="surface === 'home'"
        :projects="model.projects"
        :technologies="model.stackTechnologies"
        :experiences="model.experience"
        :reviews="model.reviews"
        :section="model.sections.projects"
      />
      <ProjectsIndexIntro v-else :locale="locale" :index="model.sections.projects[locale].index" />
    </template>
    <EducationSection v-else-if="sectionId === 'education'" :locale="locale" :items="model.education" :section="model.sections.education" />
    <CertificationsSection v-else-if="sectionId === 'certifications'" :locale="locale" :items="model.certifications" :section="model.sections.certifications" />
    <template v-else-if="sectionId === 'blog'">
      <BlogSection v-if="surface === 'home'" :locale="locale" :articles="model.articles" :section="model.sections.blog" />
      <BlogIndexIntro v-else :locale="locale" :index="model.sections.blog[locale].index" />
    </template>
    <template v-else-if="sectionId === 'reviews'">
      <TestimonialsSection
        v-if="surface === 'home'"
        :items="model.reviews"
        :experiences="model.experience"
        :projects="model.projects"
        :section="model.sections.reviews"
      />
      <ReviewsIndex
        v-else
        :reviews="model.reviews"
        :experiences="model.experience"
        :projects="model.projects"
        :section="model.sections.reviews"
        :index="model.sections.reviews[locale].index!"
      />
    </template>
    <ContactSection v-else-if="sectionId === 'contact'" :section="model.sections.contact" :settings="model.settings" />
    <PreviewNotice v-else message="Sección desconocida para la vista previa." />
  </template>

  <!-- Settings: only the affected public component. -->
  <template v-else-if="collection === 'siteSettings'">
    <SiteHeaderView v-if="surface === 'header'" :locale="locale" page="home" :path="homePath(locale)" :settings="model.settings" />
    <HeroSectionView v-else-if="surface === 'hero'" :locale="locale" :section="model.sections.hero" :settings="model.settings" />
    <ContactSection v-else-if="surface === 'contact'" :section="model.sections.contact" :settings="model.settings" />
    <SiteFooterView v-else-if="surface === 'footer'" :locale="locale" page="home" :path="homePath(locale)" :settings="model.settings" />
    <div v-else-if="surface === 'author'" class="mx-auto w-full max-w-[860px] px-4 pb-6 @md:px-6">
      <ArticleAuthorCard :author="model.settings.author" :locale="locale" />
    </div>
    <PreviewSeoPage v-else-if="surface === 'seo'" :model="model" :locale="locale" />
    <PreviewNotice v-else message="Superficie de ajustes desconocida." />
  </template>

  <PreviewNotice v-else message="Este módulo no tiene una vista pública para previsualizar." />
</template>
