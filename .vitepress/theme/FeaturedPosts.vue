<script setup lang="ts">
import { computed } from 'vue'
import { data as posts, type Post } from './posts.data'
import { getLocaleByPath } from '../locales'

const props = defineProps<{
  folder: string
}>()

const pinnedLabel = computed(() => getLocaleByPath(props.folder).pinnedLabel)

// Two or more pinned posts fill the block on their own; a single one goes on top of the latest post.
const featured = computed<Post[]>(() => {
  const local = posts.filter((post) => post.url.startsWith(props.folder))
  const pinned = local.filter((post) => post.pinned)
  if (pinned.length >= 2) return pinned
  const latest = local.filter((post) => !post.pinned)
  return [...pinned, ...latest].slice(0, 2)
})

function onImageError(event: Event, fallback: string | undefined) {
  const img = event.target as HTMLImageElement
  if (fallback && img.src !== fallback) {
    img.src = fallback
  }
}
</script>

<template>
  <div class="featured-post">
    <a v-for="post in featured" :key="post.url" :href="post.url" class="featured-post-card">
      <div class="featured-post-image">
        <img
          v-if="post.thumb || post.image"
          :src="post.thumb || post.image"
          :alt="post.title"
          @error="onImageError($event, post.image)"
        />
      </div>
      <div class="featured-post-body">
        <span class="featured-post-title">
          <svg
            v-if="post.pinned"
            class="featured-post-pin"
            viewBox="0 0 24 24"
            role="img"
            :aria-label="pinnedLabel"
          >
            <title>{{ pinnedLabel }}</title>
            <path d="M12 17v5" />
            <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
          </svg>{{ post.title }}
        </span>
        <p class="featured-post-description">{{ post.description }}</p>
      </div>
    </a>
  </div>
</template>
