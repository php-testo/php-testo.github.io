import { fileURLToPath } from 'url'
import { defineConfig, HeadConfig } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'
import { generateRss, rssPlugin } from './rss'
import { generateLlms, llmsPlugin } from './llms'
import { isBlogPath } from './locales'
import { faqPlugin } from './faq'
import { infoBlockPlugin } from './info-block'
import { funcBlockPlugin } from './signature'
import { pluginBlockPlugin, preScanPlugins } from './plugin-block'
import { promptsBlockPlugin, preScanPrompts } from './prompts-block'
import { preScanSignatures } from './signature-registry'

const baseUrl = 'https://php-testo.github.io'
const srcDir = fileURLToPath(new URL('..', import.meta.url))

export default withMermaid(defineConfig({
  title: 'Testo',
  description: 'Modern PHP Testing Framework',

  mermaid: {
    fontFamily: "'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif",
    htmlLabels: false,
  },

  lastUpdated: false,
  cleanUrls: true,

  markdown: {
    config: (md) => {
      preScanSignatures(srcDir)
      preScanPlugins(srcDir)
      preScanPrompts(srcDir)
      md.use(faqPlugin)
      md.use(infoBlockPlugin)
      md.use(funcBlockPlugin)
      md.use(pluginBlockPlugin)
      md.use(promptsBlockPlugin, { baseUrl })
    },
  },
  srcExclude: ['AGENTS.md', 'README.md'],
  ignoreDeadLinks: [/feed\.xml$/],

  vite: {
    plugins: [rssPlugin(), llmsPlugin()],
    resolve: {
      alias: [
        {
          find: /.*\/VPLocalNav\.vue$/,
          replacement: fileURLToPath(new URL('./theme/VPLocalNav.vue', import.meta.url)),
        },
      ],
    },
  },

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }],
    ['script', { async: '', src: 'https://www.googletagmanager.com/gtag/js?id=G-VYGDN3X0PR' }],
    ['script', {}, `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-VYGDN3X0PR');`],
    ['script', {
      defer: '',
      src: 'https://context7.com/widget.js',
      'data-library': '/php-testo/php-testo.github.io',
      'data-color': '#d4a574',
      'data-position': 'bottom-right',
    }],
  ],

  buildEnd: async (config) => {
    await generateRss(config)
    await generateLlms(config)
  },

  locales: {
    root: {
      label: 'English',
      lang: 'en',
      head: [
        ['link', { rel: 'alternate', type: 'application/rss+xml', title: 'Testo Blog', href: '/feed.xml' }],
      ],
      themeConfig: {
        nav: [
          { text: 'Docs', link: '/docs/intro/getting-started.md' },
          { text: 'Blog', link: '/blog/' },
          { text: 'Benchmarks', link: '/benchmarks/', activeMatch: '^/benchmarks/' },
        ],
        editLink: {
          pattern: 'https://github.com/php-testo/php-testo.github.io/edit/master/:path',
          text: 'Edit this page',
        },
        sidebar: {
          '/docs/': [
            {
              text: 'Introduction',
              items: [
                { text: 'Why Testo?', link: '/docs/intro/why-testo.md' },
                { text: 'Getting Started', link: '/docs/intro/getting-started.md' },
                { text: 'Configuration', link: '/docs/intro/configuration.md' },
                { text: 'Writing Tests', link: '/docs/intro/writing-tests.md' },
                { text: 'AI Agents', link: '/docs/intro/ai-agents.md' },
                { text: 'Prompts', link: '/docs/intro/prompts.md' },
              ],
            },
            {
              text: 'Plugins',
              link: '/docs/plugins.md',
              items: [
                { text: 'Assert & Expect', link: '/docs/plugins/assert.md' },
                { text: 'Inline Tests', link: '/docs/plugins/inline.md' },
                { text: 'Data Providers', link: '/docs/plugins/data.md' },
                { text: 'Retry', link: '/docs/plugins/retry.md' },
                { text: 'Repeat', link: '/docs/plugins/repeat.md' },
                { text: 'Skip', link: '/docs/plugins/skip.md' },
                { text: 'Fiber', link: '/docs/plugins/fiber.md' },
                { text: 'Bench', link: '/docs/plugins/bench.md' },
                { text: '\#[Test]', link: '/docs/plugins/test.md' },
                { text: 'Lifecycle', link: '/docs/plugins/lifecycle.md' },
                { text: 'Error Handler', link: '/docs/plugins/error-handler.md' },
                { text: 'Codecov', link: '/docs/plugins/codecov.md' },
                { text: 'Convention', link: '/docs/plugins/convention.md' },
                { text: 'Filter', link: '/docs/plugins/filter.md' },
              ],
            },
            {
              text: 'Integrations',
              items: [
                { text: 'Infection', link: '/docs/bridge/infection.md' },
                { text: 'Laravel (Laratesto)', link: '/docs/bridge/laravel.md' },
                { text: 'Mockery', link: '/docs/bridge/mockery.md' },
                { text: 'Rector', link: '/docs/bridge/rector.md' },
                { text: 'Revolt', link: '/docs/bridge/revolt.md' },
              ],
            },
            {
              text: 'Guide',
              items: [
                { text: 'All Attributes', link: '/docs/guide/attributes.md' },
                { text: 'CLI Reference', link: '/docs/guide/cli-reference.md' },
                { text: 'IDE Plugin', link: '/docs/guide/ide-plugin.md' },
                { text: 'VS Code Extension', link: '/docs/guide/vscode-plugin.md' },
                { text: 'Events', link: '/docs/guide/events.md' },
                { text: 'Messages and Channels', link: '/docs/guide/messages.md' },
                { text: 'Interceptors', link: '/docs/guide/interceptors.md' },
              ],
            },
            {
              text: 'Theory',
              items: [
                { text: 'Mutation Testing', link: '/docs/theory/mutation-testing.md' },
              ],
            },
            {
              text: 'Garage',
              items: [],
            },
          ],
          '/benchmarks/': [
            {
              text: 'Benchmarks',
              link: '/benchmarks/',
              items: [
                { text: 'ORM', link: '/benchmarks/orm.md' },
              ],
            },
          ],
        },
      },
    },
    ru: {
      label: 'Русский',
      lang: 'ru',
      link: '/ru/',
      title: 'Testo',
      description: 'Современный PHP-фреймворк для тестирования',
      head: [
        ['link', { rel: 'alternate', type: 'application/rss+xml', title: 'Блог Testo', href: '/ru/feed.xml' }],
      ],
      themeConfig: {
        nav: [
          { text: 'Документация', link: '/ru/docs/intro/getting-started.md' },
          { text: 'Блог', link: '/ru/blog/' },
          { text: 'Бенчмарки', link: '/ru/benchmarks/', activeMatch: '^/ru/benchmarks/' },
        ],
        editLink: {
          pattern: 'https://github.com/php-testo/php-testo.github.io/edit/master/:path',
          text: 'Редактировать эту страницу',
        },
        sidebar: {
          '/ru/docs/': [
            {
              text: 'Введение',
              items: [
                { text: 'Почему Testo?', link: '/ru/docs/intro/why-testo.md' },
                { text: 'Начало работы', link: '/ru/docs/intro/getting-started.md' },
                { text: 'Конфигурация', link: '/ru/docs/intro/configuration.md' },
                { text: 'Пишем тесты', link: '/ru/docs/intro/writing-tests.md' },
                { text: 'AI-агенты', link: '/ru/docs/intro/ai-agents.md' },
                { text: 'Промпты', link: '/ru/docs/intro/prompts.md' },
              ],
            },
            {
              text: 'Плагины',
              link: '/ru/docs/plugins.md',
              items: [
                { text: 'Assert (проверки)', link: '/ru/docs/plugins/assert.md' },
                { text: 'Data (провайдеры данных)', link: '/ru/docs/plugins/data.md' },
                { text: 'Inline (встроенные тесты)', link: '/ru/docs/plugins/inline.md' },
                { text: 'Retry', link: '/ru/docs/plugins/retry.md' },
                { text: 'Repeat', link: '/ru/docs/plugins/repeat.md' },
                { text: 'Skip (пропуск тестов)', link: '/ru/docs/plugins/skip.md' },
                { text: 'Fiber (файберы)', link: '/ru/docs/plugins/fiber.md' },
                { text: 'Bench', link: '/ru/docs/plugins/bench.md' },
                { text: '\#[Test]', link: '/ru/docs/plugins/test.md' },
                { text: 'Lifecycle', link: '/ru/docs/plugins/lifecycle.md' },
                { text: 'Error Handler', link: '/ru/docs/plugins/error-handler.md' },
                { text: 'Codecov', link: '/ru/docs/plugins/codecov.md' },
                { text: 'Convention', link: '/ru/docs/plugins/convention.md' },
                { text: 'Filter', link: '/ru/docs/plugins/filter.md' },
              ],
            },
            {
              text: 'Интеграции',
              items: [
                { text: 'Infection', link: '/ru/docs/bridge/infection.md' },
                { text: 'Laravel (Laratesto)', link: '/ru/docs/bridge/laravel.md' },
                { text: 'Mockery', link: '/ru/docs/bridge/mockery.md' },
                { text: 'Rector', link: '/ru/docs/bridge/rector.md' },
                { text: 'Revolt', link: '/ru/docs/bridge/revolt.md' },
              ],
            },
            {
              text: 'Руководство',
              items: [
                { text: 'Все атрибуты', link: '/ru/docs/guide/attributes.md' },
                { text: 'CLI справка', link: '/ru/docs/guide/cli-reference.md' },
                { text: 'Плагин для IDE', link: '/ru/docs/guide/ide-plugin.md' },
                { text: 'Расширение для VS Code', link: '/ru/docs/guide/vscode-plugin.md' },
                { text: 'События', link: '/ru/docs/guide/events.md' },
                { text: 'Сообщения и каналы', link: '/ru/docs/guide/messages.md' },
                { text: 'Интерцепторы', link: '/ru/docs/guide/interceptors.md' },
              ],
            },
            {
              text: 'Теория',
              items: [
                { text: 'Мутационное тестирование', link: '/ru/docs/theory/mutation-testing.md' },
              ],
            },
            {
              text: 'Гараж',
              items: [],
            },
          ],
          '/ru/benchmarks/': [
            {
              text: 'Бенчмарки',
              link: '/ru/benchmarks/',
              items: [
                { text: 'ORM', link: '/ru/benchmarks/orm.md' },
              ],
            },
          ],
        },
        outline: {
          label: 'На этой странице',
        },
        docFooter: {
          prev: 'Назад',
          next: 'Вперёд',
        },
        lastUpdated: {
          text: 'Обновлено',
        },
        returnToTopLabel: 'Наверх',
        sidebarMenuLabel: 'Меню',
        darkModeSwitchLabel: 'Тема',
      },
    },
  },

  themeConfig: {
    logo: '/logo.svg',

    search: {
      provider: 'local',
    },
  },

  transformPageData(pageData) {
    // Disable lastUpdated and editLink for blog posts
    const pagePath = '/' + pageData.relativePath.replace(/\.md$/, '')
    if (isBlogPath(pagePath) || isBlogPath(pagePath + '/')) {
      pageData.frontmatter.lastUpdated = false
      pageData.frontmatter.editLink = false
    }
  },

  transformHead({ pageData, siteData }) {
    const head: HeadConfig[] = []

    const title = pageData.frontmatter.title || siteData.title
    const description = pageData.frontmatter.description || siteData.description
    const image = pageData.frontmatter.image || '/images/og-image.jpg'
    const pageUrl = baseUrl + '/' + pageData.relativePath.replace(/index\.md$/, '').replace(/\.md$/, '')

    head.push(['meta', { property: 'og:type', content: 'website' }])
    head.push(['meta', { property: 'og:url', content: pageUrl }])

    if (title) {
      head.push(['meta', { property: 'og:title', content: title }])
      head.push(['meta', { name: 'twitter:title', content: title }])
    }

    if (description) {
      head.push(['meta', { property: 'og:description', content: description }])
      head.push(['meta', { name: 'twitter:description', content: description }])
    }

    if (image) {
      head.push(['meta', { property: 'og:image', content: baseUrl + image }])
      head.push(['meta', { name: 'twitter:image', content: baseUrl + image }])
      head.push(['meta', { name: 'twitter:card', content: 'summary_large_image' }])
    }

    return head
  },
}))
