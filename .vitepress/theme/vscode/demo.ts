import { onBeforeUnmount, ref } from 'vue'
import { useData } from 'vitepress'

/** Picks the text of the page's locale. */
export function useTr() {
  const { lang } = useData()
  return (en: string, ru: string) => lang.value === 'ru' ? ru : en
}

export interface DemoEvent {
  id: number
  kind: 'ok' | 'error'
  text: string
}

/**
 * The pop-ups that tell the reader what just happened, and the timers of a scripted sequence: a reset or leaving
 * the page cancels both.
 */
export function useDemo() {
  const events = ref<DemoEvent[]>([])
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let generation = 0
  let next = 0

  function later(ms: number, fn: () => void) {
    const timer = setTimeout(() => {
      timers.delete(timer)
      fn()
    }, ms)
    timers.add(timer)
  }

  function say(text: string, kind: DemoEvent['kind'] = 'ok') {
    const id = ++next
    events.value = [...events.value, { id, kind, text }].slice(-3)
    later(3800, () => events.value = events.value.filter(e => e.id !== id))
  }

  /** Waits, and rejects when the demo was reset meanwhile, so a sequence stops where it is. */
  function sleep(ms: number): Promise<void> {
    const mine = generation
    return new Promise((resolve, reject) => later(ms, () => mine === generation ? resolve() : reject(new Error('reset'))))
  }

  /** Runs a sequence; a reset ends it quietly. */
  async function play(script: () => Promise<void>) {
    try {
      await script()
    } catch (e) {
      if ((e as Error).message !== 'reset') throw e
    }
  }

  function reset() {
    generation++
    timers.forEach(clearTimeout)
    timers.clear()
    events.value = []
  }

  onBeforeUnmount(reset)

  return { events, say, sleep, play, reset }
}
