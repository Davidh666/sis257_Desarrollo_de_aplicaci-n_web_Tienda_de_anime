<template>
  <div class="layout-wrapper">
    <header v-if="mostrarSidebar" class="mobile-app-header">
      <button
        class="app-mobile-menu-button"
        type="button"
        :aria-expanded="mobileMenuOpen"
        aria-controls="app-sidebar"
        :aria-label="mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'"
        @click="mobileMenuOpen = !mobileMenuOpen"
      >
        <i :class="mobileMenuOpen ? 'bi bi-x-lg' : 'bi bi-list'" aria-hidden="true"></i>
      </button>
      <span class="mobile-app-brand">Akiba Store</span>
    </header>

    <button
      v-if="mostrarSidebar && mobileMenuOpen"
      class="app-sidebar-backdrop"
      type="button"
      aria-label="Cerrar menú"
      @click="mobileMenuOpen = false"
    />

    <Sidebar
      v-if="mostrarSidebar"
      id="app-sidebar"
      :class="{ show: mobileMenuOpen }"
    />

    <main class="content-area" :class="{ 'full-width': !mostrarSidebar }">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Sidebar from './components/Sidebar.vue'

const route = useRoute()
const mobileMenuOpen = ref(false)

const mostrarSidebar = computed(() => Boolean(route.meta.requiresAuth))

watch(
  () => route.fullPath,
  () => {
    mobileMenuOpen.value = false
  },
)
</script>

<style scoped>
.layout-wrapper {
  display: flex;
  min-height: 100vh;
  width: 100%;
  min-width: 0;
  background-color: #f8fafc;
}

.content-area {
  flex: 1;
  min-width: 0;
  margin-left: var(--sidebar-width, 280px);
  min-height: 100vh;
  padding: 2rem;
  transition: all 0.3s ease;
}

.content-area.full-width {
  margin-left: 0;
  padding: 0;
}

.mobile-app-header {
  display: none;
}

@media (max-width: 1200px) {
  .layout-wrapper {
    flex-direction: column;
  }

  .content-area {
    width: 100%;
    margin-left: 0;
    padding: 1rem;
  }

  .mobile-app-header {
    position: sticky;
    top: 0;
    z-index: 1010;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    min-height: 3.75rem;
    padding: 0.5rem 1rem;
    background: #fff;
    border-bottom: 1px solid #e9efef;
  }

  .mobile-app-brand {
    color: #051c12;
    font-size: 1.05rem;
    font-weight: 700;
  }

  .app-mobile-menu-button {
    display: inline-flex;
    width: 2.75rem;
    height: 2.75rem;
    align-items: center;
    justify-content: center;
    color: #051c12;
    background: #fff;
    border: 1px solid #e9efef;
    border-radius: 0.75rem;
    font-size: 1.35rem;
  }

  .app-sidebar-backdrop {
    position: fixed;
    inset: 0;
    z-index: 1025;
    background: rgb(5 28 18 / 45%);
    border: 0;
  }
}

@media (max-width: 576px) {
  .content-area {
    padding: 0.5rem;
  }
}
</style>