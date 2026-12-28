import { computed, defineAsyncComponent, defineComponent, h, provide } from 'vue'
import type { Theme } from 'vitepress'
import { useRoute } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import BlogSponsor from './BlogSponsor.vue'
import GitHubStars from './GitHubStars.vue'
import CodeTabs from './CodeTabs.vue'
import HomeBench from './HomeBench.vue'
import OrmBenchmarks from './OrmBenchmarks.vue'
import ParrotInfo from './ParrotInfo.vue'
import JetBrainsPluginButton from './JetBrainsPluginButton.vue'
import JetBrainsPlugin from './JetBrainsPlugin.vue'
import OpenIdePluginButton from './OpenIdePluginButton.vue'
import OpenIdePlugin from './OpenIdePlugin.vue'
import VsCodePluginButton from './VsCodePluginButton.vue'
import VsCodePlugin from './VsCodePlugin.vue'
import IdeTourCard from './IdeTourCard.vue'
import BlogPosts from './BlogPosts.vue'
import FeaturedPosts from './FeaturedPosts.vue'
import BlogPostHeader from './BlogPostHeader.vue'
import Tweet from './Tweet.vue'
import { isBlogPath, getBlogBackLink, localNavBackKey } from '../locales'
import './fonts.css'
import './style.css'

function setupSortableTable() {
  document.addEventListener('click', (e) => {
    const th = (e.target as Element).closest?.('th[data-sort]') as HTMLElement | null
    if (!th) return

    const table = th.closest('table.attr-sortable')
    if (!table) return

    const tbody = table.querySelector('tbody')
    if (!tbody) return

    const key = th.dataset.sort!
    const asc = th.dataset.dir !== 'asc'

    table.querySelectorAll('th[data-sort]').forEach(h => delete (h as HTMLElement).dataset.dir)
    th.dataset.dir = asc ? 'asc' : 'desc'

    const rows = [...tbody.querySelectorAll('tr')]
    rows.sort((a, b) => {
      const va = (a as HTMLElement).dataset[key] || ''
      const vb = (b as HTMLElement).dataset[key] || ''
      return asc ? va.localeCompare(vb) : vb.localeCompare(va)
    })

    rows.forEach(r => tbody.appendChild(r))
  })
}

function setupPromptCopy() {
  document.addEventListener('click', async (e) => {
    const btn = (e.target as Element).closest?.('.prompt-card-copy') as HTMLElement | null
    if (!btn || btn.classList.contains('is-copied')) return

    try {
      await navigator.clipboard.writeText(btn.dataset.url!)
    } catch {
      return
    }

    const label = btn.textContent!
    btn.textContent = btn.dataset.copied!
    btn.classList.add('is-copied')

    setTimeout(() => {
      btn.textContent = label
      btn.classList.remove('is-copied')
    }, 2000)
  })
}

function setupFuncRefTooltips() {
  let activeTooltip: HTMLElement | null = null
  let activeRef: Element | null = null

  function hideTooltip() {
    if (activeTooltip && activeRef) {
      activeTooltip.classList.remove('is-visible')
      activeRef.appendChild(activeTooltip)
      activeTooltip = null
      activeRef = null
    }
  }

  document.addEventListener('mouseenter', (e) => {
    const ref = (e.target as Element).closest?.('.func-ref')
    if (!ref) return

    // Clean up previous tooltip if any
    hideTooltip()

    const tip = ref.querySelector('.func-ref-tooltip') as HTMLElement
    if (!tip) return

    // Move tooltip to body to avoid inheriting parent background opacity
    activeTooltip = tip
    activeRef = ref
    document.body.appendChild(tip)

    const rect = ref.getBoundingClientRect()
    const gap = 8

    // Reset and show with default max-width for measuring
    tip.style.left = '0'
    tip.style.top = '0'
    tip.style.maxWidth = ''
    tip.classList.add('is-visible')

    // If signature overflows at 480px, expand to fit it
    const sig = tip.querySelector('.func-ref-tooltip-sig') as HTMLElement
    if (sig && sig.scrollWidth > sig.clientWidth) {
      const needed = sig.scrollWidth + 28  // 14px padding * 2
      tip.style.maxWidth = Math.min(needed, window.innerWidth - 16) + 'px'
    }

    // Measure tooltip after adjustment
    const tipRect = tip.getBoundingClientRect()

    // Vertical: above if fits, below otherwise
    let top = rect.top - tipRect.height - gap
    if (top < 0) top = rect.bottom + gap
    tip.style.top = top + 'px'

    // Horizontal: center on the func element, clamp to viewport
    const refCenter = rect.left + rect.width / 2
    let left = refCenter - tipRect.width / 2
    if (left + tipRect.width > window.innerWidth - 8) {
      left = window.innerWidth - tipRect.width - 8
    }
    if (left < 8) left = 8
    tip.style.left = left + 'px'
  }, true)

  document.addEventListener('mouseleave', (e) => {
    const ref = (e.target as Element).closest?.('.func-ref')
    if (!ref || ref !== activeRef) return
    hideTooltip()
  }, true)
}

export default {
  extends: DefaultTheme,
  Layout: defineComponent({
    setup() {
      const route = useRoute()

      const isBlog = computed(() => isBlogPath(route.path))

      provide(localNavBackKey, computed(() => getBlogBackLink(route.path)))

      return () => h(DefaultTheme.Layout, null, {
        'doc-before': () => isBlog.value ? h(BlogPostHeader) : null,
        'doc-after': () => h(BlogSponsor),
        'nav-bar-content-after': () => h(GitHubStars),
      })
    },
  }),
  enhanceApp({ app, router }) {
    app.component('CodeTabs', CodeTabs)
    app.component('HomeBench', HomeBench)
    app.component('OrmBenchmarks', OrmBenchmarks)
    app.component('ParrotInfo', ParrotInfo)
    app.component('JetBrainsPluginButton', JetBrainsPluginButton)
    app.component('JetBrainsPlugin', JetBrainsPlugin)
    app.component('OpenIdePluginButton', OpenIdePluginButton)
    app.component('OpenIdePlugin', OpenIdePlugin)
    app.component('VsCodePluginButton', VsCodePluginButton)
    app.component('VsCodePlugin', VsCodePlugin)
    app.component('IdeTourCard', IdeTourCard)
    app.component('BlogPosts', BlogPosts)
    app.component('FeaturedPosts', FeaturedPosts)
    app.component('Tweet', Tweet)
    // Async: the pictures of the IDE carry its icons, which only one page needs.
    app.component('IdeMutations', defineAsyncComponent(() => import('./ide/IdeMutations.vue')))
    app.component('IdeReports', defineAsyncComponent(() => import('./ide/IdeReports.vue')))
    app.component('IdeHistory', defineAsyncComponent(() => import('./ide/IdeHistory.vue')))
    app.component('HomeIde', defineAsyncComponent(() => import('./ide/HomeIde.vue')))
    app.component('IdeHtmlReport', defineAsyncComponent(() => import('./ide/IdeHtmlReport.vue')))
    app.component('IdeMutationReport', defineAsyncComponent(() => import('./ide/IdeMutationReport.vue')))
    app.component('IdeButton', defineAsyncComponent(() => import('./ide/IdeButton.vue')))
    app.component('VsButton', defineAsyncComponent(() => import('./vscode/VsButton.vue')))
    app.component('IdeTour', defineAsyncComponent(() => import('./ide/IdeTour.vue')))
    app.component('VsTour', defineAsyncComponent(() => import('./vscode/VsTour.vue')))
    app.component('IdeRun', defineAsyncComponent(() => import('./ide/IdeRun.vue')))
    app.component('IdeStatuses', defineAsyncComponent(() => import('./ide/IdeStatuses.vue')))
    app.component('IdeCoverage', defineAsyncComponent(() => import('./ide/IdeCoverage.vue')))
    app.component('IdeConfig', defineAsyncComponent(() => import('./ide/IdeConfig.vue')))
    // The VS Code demos of the extension's panels, for its blog post and its guide.
    app.component('VsTests', defineAsyncComponent(() => import('./vscode/VsTests.vue')))
    app.component('VsMutationSetup', defineAsyncComponent(() => import('./vscode/VsMutationSetup.vue')))
    app.component('VsMutations', defineAsyncComponent(() => import('./vscode/VsMutations.vue')))
    app.component('VsCoverage', defineAsyncComponent(() => import('./vscode/VsCoverage.vue')))
    app.component('VsHistory', defineAsyncComponent(() => import('./vscode/VsHistory.vue')))
    app.component('VsSettings', defineAsyncComponent(() => import('./vscode/VsSettings.vue')))
    app.component('VsInfectionOptions', defineAsyncComponent(() => import('./vscode/VsInfectionOptions.vue')))

    if (typeof window !== 'undefined') {
      setupFuncRefTooltips()
      setupSortableTable()
      setupPromptCopy()
    }
  },
} satisfies Theme
