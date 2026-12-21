<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { Article } from '@/data/schemas/article'
import {
  articleReadTime,
  articlesForLocale,
  buildArticleIndex,
  findAdjacentArticles,
  formatArticleDate,
  resolveArticleTranslation,
} from '@/data/articleUtils'
import { toHref } from '@/router/astroRouter'
import ArticleBlock from './ArticleBlock.vue'
import ArticleCover from './ArticleCover.vue'
import ArticleLanguageBadges from './ArticleLanguageBadges.vue'
import ArticleToc from './ArticleToc.vue'
import ArticleAuthorCard from './ArticleAuthorCard.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  locale: Locale
  article: Article
  items: Article[]
  showNeighbors?: boolean
}>(), { showNeighbors: true })
const copy = computed(() => content[props.locale])
const translation = computed(() =>
  resolveArticleTranslation(props.article, props.locale),
)
const index = computed(() => buildArticleIndex(translation.value))
const footnotes = computed(() =>
  Object.fromEntries(index.value.footnoteNumbers),
)
const neighbors = computed(() =>
  findAdjacentArticles(
    articlesForLocale(props.items, props.locale),
    props.article.slug,
  ),
)
const blog = computed(() => toHref({ name: 'blog' }, props.locale, ''))
const homeHref = computed(() => toHref({ name: 'home' }, props.locale, ''))
const blogLabel = computed(
  () => copy.value.nav.links.find((link) => link.id === 'blog')?.label ?? 'Blog',
)
const articleUrl = (slug: string) =>
  toHref({ name: 'article', slug }, props.locale, '')
const neighborViews = computed(() => {
  const resolve = (item: Article | null) => (item
    ? { item, translation: resolveArticleTranslation(item, props.locale) }
    : null)
  return {
    prev: resolve(neighbors.value.prev),
    next: resolve(neighbors.value.next),
  }
})
</script>

<template>
  <component :is="showNeighbors ? 'main' : 'div'" :id="showNeighbors ? 'main' : undefined" class="@container">
    <section class="border-b border-line bg-page">
      <div class="shell page-intro-pad pt-12 @md:pt-16 @xl:pt-20">
        <nav :aria-label="copy.nav.breadcrumbLabel">
          <ol
            class="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-[0.08em] text-muted"
          >
            <li>
              <a
                :href="homeHref"
                class="inline-flex min-h-11 items-center transition hover:text-soft"
                >{{ copy.nav.homeBreadcrumb }}</a
              >
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <a
                :href="blog"
                class="inline-flex min-h-11 items-center transition hover:text-soft"
                >{{ blogLabel }}</a
              >
            </li>
            <li aria-hidden="true">/</li>
            <li
              aria-current="page"
              class="max-w-[60ch] truncate text-soft"
            >
              {{ translation.title }}
            </li>
          </ol>
        </nav>
        <div data-reveal="header" class="section-marker mt-8 max-w-[860px]">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p :lang="translation.lang" class="mono-label text-muted">
              {{ translation.category }}
            </p>
            <span
              v-if="article.featured"
              class="border border-soft/40 bg-soft/[0.04] px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-soft"
              >{{ copy.blogPage.highlighted }}</span
            ><ArticleLanguageBadges :article="article" :locale="locale" />
          </div>
          <h1
            :lang="translation.lang"
            class="type-article mt-5 font-display font-bold leading-[1.08] tracking-[-0.03em] text-ink"
          >
            {{ translation.title }}
          </h1>
          <p
            :lang="translation.lang"
            class="section-header__lead section-lead text-muted"
          >
            {{ translation.excerpt }}
          </p>
          <dl
            class="mt-9 flex flex-wrap gap-x-8 gap-y-3 border-y border-line py-4"
            :aria-label="copy.articlePage.metaLabel"
          >
            <div class="relative flex flex-col justify-center pl-[42px]">
              <dt
                class="font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted"
              >
                <span
                  class="absolute left-0 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center border border-line font-display text-[11px] font-bold tracking-[-0.02em] text-soft"
                  aria-hidden="true"
                  >{{ article.author.initials }}</span
                >{{ copy.articlePage.authorLabel }}
              </dt>
              <dd class="type-action font-semibold text-ink">
                {{ article.author.name }}
              </dd>
            </div>
            <div>
              <dt
                class="font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted"
              >
                {{ copy.articlePage.published }}
              </dt>
              <dd
                class="font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink"
              >
                {{ formatArticleDate(article.publishedAt, locale) }}
              </dd>
            </div>
            <div>
              <dt
                class="font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted"
              >
                {{ copy.articlePage.updated }}
              </dt>
              <dd
                class="font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink"
              >
                {{ formatArticleDate(article.contentUpdatedAt, locale) }}
              </dd>
            </div>
            <div>
              <dt
                class="font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted"
              >
                {{ copy.articlePage.readTime }}
              </dt>
              <dd
                class="font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink"
              >
                {{ articleReadTime(translation) }}
                {{ copy.articlePage.readTimeUnit }}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
    <section class="page-content-pad bg-section">
      <div class="shell">
        <div
          class="mx-auto grid max-w-[1100px] grid-cols-[minmax(0,1fr)] gap-12 @xl:grid-cols-[minmax(0,1fr)_210px] @xl:gap-16"
        >
          <article
            class="min-w-0 w-full max-w-[860px] justify-self-center @xl:justify-self-start"
          >
            <figure class="overflow-hidden border border-line bg-sunken">
              <ArticleCover :cover="article.cover" :lang="translation.lang" loading="eager" />
            </figure>
            <ArticleToc
              v-if="index.toc.length"
              :items="index.toc"
              :label="copy.articlePage.toc"
              :lang="translation.lang"
              variant="inline"
            />
            <div class="article-body mt-10 max-w-full" :lang="translation.lang">
              <ArticleBlock
                v-for="(block, blockIndex) in translation.blocks"
                :key="block.id ?? blockIndex"
                :block="block"
                :block-index="blockIndex"
                :locale="locale"
                :footnotes="footnotes"
              />
            </div>
            <ArticleAuthorCard :author="article.author" :locale="locale" />
            <nav
              v-if="showNeighbors"
              class="mt-6 grid gap-4 @sm:grid-cols-2"
              :aria-label="copy.articlePage.navLabel"
            >
              <a
                v-if="neighborViews.prev"
                :href="articleUrl(neighborViews.prev.item.slug)"
                class="group border border-line p-5 transition-colors hover:border-line-strong"
                ><p
                  class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted"
                >
                  ← {{ copy.articlePage.prev }}
                </p>
                <p
                   class="mt-2.5 font-display text-base font-semibold leading-[1.4] tracking-[-0.01em] text-ink transition group-hover:text-soft"
                >
                  <span :lang="neighborViews.prev.translation.lang">{{
                    neighborViews.prev.translation.title
                  }}</span>
                </p></a
              ><span v-else aria-hidden="true" /><a
                v-if="neighborViews.next"
                :href="articleUrl(neighborViews.next.item.slug)"
                class="group border border-line p-5 text-right transition-colors hover:border-line-strong"
                ><p
                  class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted"
                >
                  {{ copy.articlePage.next }} →
                </p>
                <p
                   class="mt-2.5 font-display text-base font-semibold leading-[1.4] tracking-[-0.01em] text-ink transition group-hover:text-soft"
                >
                  <span :lang="neighborViews.next.translation.lang">{{
                    neighborViews.next.translation.title
                  }}</span>
                </p></a
              ><span v-else aria-hidden="true" />
            </nav>
          </article>
          <aside v-if="index.toc.length" class="hidden @xl:block">
            <ArticleToc
              :items="index.toc"
              :label="copy.articlePage.toc"
              :lang="translation.lang"
              variant="aside"
            />
          </aside>
        </div>
      </div>
    </section>
  </component>
</template>
