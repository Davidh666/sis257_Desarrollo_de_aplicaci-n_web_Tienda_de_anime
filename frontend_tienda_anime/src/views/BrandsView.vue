<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { isAxiosError } from 'axios'
import api from '@/plugins/axios'

interface Marca {
  id: number
  nombre: string
  tipo: string
  estado: boolean
}

const marcas = ref<Marca[]>([])
const form = reactive({ nombre: '', tipo: 'FRANQUICIA' })
const editingId = ref<number | null>(null)
const isLoading = ref(false)
const isSaving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message
    return Array.isArray(message) ? message.join(', ') : message ?? 'No se pudo completar la operación.'
  }
  return 'Ocurrió un error inesperado.'
}

async function loadMarcas(): Promise<void> {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const response = await api.get<Marca[]>('/marcas')
    marcas.value = response.data
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

function edit(marca: Marca): void {
  editingId.value = marca.id
  form.nombre = marca.nombre
  form.tipo = marca.tipo
}

function reset(): void {
  editingId.value = null
  form.nombre = ''
  form.tipo = 'FRANQUICIA'
}

async function save(): Promise<void> {
  isSaving.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const payload = { nombre: form.nombre.trim(), tipo: form.tipo }
    if (editingId.value === null) {
      await api.post('/marcas', payload)
      successMessage.value = 'Marca creada correctamente.'
    } else {
      await api.patch(`/marcas/${editingId.value}`, payload)
      successMessage.value = 'Marca actualizada correctamente.'
    }
    reset()
    await loadMarcas()
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isSaving.value = false
  }
}

async function toggle(marca: Marca): Promise<void> {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await api.patch(`/marcas/${marca.id}`, { estado: !marca.estado })
    successMessage.value = marca.estado ? 'Marca desactivada.' : 'Marca activada.'
    await loadMarcas()
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  }
}

onMounted(loadMarcas)
</script>

<template>
  <div class="container-fluid p-4">
    <header class="mb-4">
      <h1 class="h2 fw-bold mb-1">Gestión de marcas</h1>
      <p class="text-muted mb-0">Administra las franquicias y marcas asociadas al catálogo.</p>
    </header>
    <div v-if="errorMessage" class="alert alert-danger" role="alert">{{ errorMessage }}</div>
    <div v-if="successMessage" class="alert alert-success" role="status">{{ successMessage }}</div>
    <div class="row g-4">
      <div class="col-lg-4">
        <form class="card border-0 shadow-sm p-4" @submit.prevent="save">
          <h2 class="h5 fw-bold">{{ editingId === null ? 'Nueva marca' : 'Editar marca' }}</h2>
          <label for="brand-name" class="form-label">Nombre</label>
          <input id="brand-name" v-model="form.nombre" class="form-control mb-3" maxlength="80" required />
          <label for="brand-type" class="form-label">Tipo</label>
          <select id="brand-type" v-model="form.tipo" class="form-select mb-3">
            <option>FRANQUICIA</option>
            <option>FABRICANTE</option>
            <option>OTRO</option>
          </select>
          <div class="d-flex gap-2">
            <button class="btn btn-success" type="submit" :disabled="isSaving">
              {{ isSaving ? 'Guardando…' : editingId === null ? 'Crear' : 'Guardar cambios' }}
            </button>
            <button v-if="editingId !== null" class="btn btn-outline-secondary" type="button" @click="reset">
              Cancelar
            </button>
          </div>
        </form>
      </div>
      <div class="col-lg-8">
        <section class="card border-0 shadow-sm p-4">
          <h2 class="h5 fw-bold mb-3">Marcas registradas</h2>
          <p v-if="isLoading" class="text-muted">Cargando marcas…</p>
          <p v-else-if="marcas.length === 0" class="text-muted">No hay marcas registradas.</p>
          <div v-else class="table-responsive">
            <table class="table align-middle">
              <thead><tr><th>Nombre</th><th>Tipo</th><th>Estado</th><th class="text-end">Acciones</th></tr></thead>
              <tbody>
                <tr v-for="marca in marcas" :key="marca.id">
                  <td class="fw-semibold">{{ marca.nombre }}</td>
                  <td>{{ marca.tipo }}</td>
                  <td><span class="badge" :class="marca.estado ? 'bg-success' : 'bg-secondary'">{{ marca.estado ? 'Activa' : 'Inactiva' }}</span></td>
                  <td class="text-end text-nowrap">
                    <button class="btn btn-sm btn-outline-primary me-2" type="button" @click="edit(marca)">Editar</button>
                    <button class="btn btn-sm btn-outline-secondary" type="button" @click="toggle(marca)">{{ marca.estado ? 'Desactivar' : 'Activar' }}</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
