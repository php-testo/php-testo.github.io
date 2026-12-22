import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/**
 * The open menu of a scene. Its buttons and popups carry `data-menu`: a click on anything else, or Esc, closes it.
 */
export function useMenu<Name extends string>(scene: Ref<Element | undefined>) {
  const menu = ref(null) as Ref<Name | null>

  function close(event: MouseEvent | KeyboardEvent) {
    if (event instanceof KeyboardEvent) {
      if (event.key !== 'Escape') return
    } else {
      const owner = (event.target as Element).closest('[data-menu]')
      if (owner && scene.value?.contains(owner)) return
    }
    menu.value = null
  }

  onMounted(() => {
    document.addEventListener('click', close)
    document.addEventListener('keydown', close)
  })

  onBeforeUnmount(() => {
    document.removeEventListener('click', close)
    document.removeEventListener('keydown', close)
  })

  return {
    menu,
    toggleMenu: (name: Name) => { menu.value = menu.value === name ? null : name },
  }
}

/** Calls `play` once, when most of the scene is on the screen. Never for a reader who asked for no motion. */
export function playWhenVisible(scene: Ref<Element | undefined>, play: () => void) {
  let observer: IntersectionObserver | undefined

  onMounted(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer?.disconnect()
      play()
    }, { threshold: 0.6 })
    observer.observe(scene.value!)
  })

  onBeforeUnmount(() => observer?.disconnect())
}
