<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { isAxiosError } from 'axios'
import api from '@/plugins/axios'

interface Proveedor {
  id: number
  nombre: string
  nitRuc: string | null
  telefono: string | null
  email: string | null
  direccion: string | null
  estado: boolean
}

const proveedores = ref<Proveedor[]>([])
const form = reactive({ nombre: '', nitRuc: '', telefono: '', email: '', direccion: '' })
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

async function loadProveedores(): Promise<void> {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const response = await api.get<Proveedor[]>('/proveedores')
    proveedores.value = response.data
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

function edit(proveedor: Proveedor): void {
  editingId.value = proveedor.id
  Object.assign(form, {
    nombre: proveedor.nombre,
    nitRuc: proveedor.nitRuc ?? '',
    telefono: proveedor.telefono ?? '',
    email: proveedor.email ?? '',
    direccion: proveedor.direccion ?? '',
  })
}

function reset(): void {
  editingId.value = null
  Object.assign(form, { nombre: '', nitRuc: '', telefono: '', email: '', direccion: '' })
}

async function save(): Promise<void> {
  isSaving.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const payload = {
      nombre: form.nombre.trim(),
      nitRuc: form.nitRuc.trim() || undefined,
      telefono: form.telefono.trim() || undefined,
      email: form.email.trim() || undefined,
      direccion: form.direccion.trim() || undefined,
    }
    if (editingId.value === null) {
      await api.post('/proveedores', payload)
      successMessage.value = 'Proveedor creado correctamente.'
    } else {
      await api.patch(`/proveedores/${editingId.value}`, payload)
      successMessage.value = 'Proveedor actualizado correctamente.'
    }
    reset()
    await loadProveedores()
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isSaving.value = false
  }
}

async function toggle(proveedor: Proveedor): Promise<void> {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await api.patch(`/proveedores/${proveedor.id}`, { estado: !proveedor.estado })
    successMessage.value = proveedor.estado ? 'Proveedor desactivado.' : 'Proveedor activado.'
    await loadProveedores()
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  }
}

onMounted(loadProveedores)
</script>

<template>
  <div class="container-fluid p-4">
    <header class="mb-4">
      <h1 class="h2 fw-bold mb-1">Gestión de proveedores</h1>
      <p class="text-muted mb-0">Mantén los datos de las empresas que abastecen el inventario.</p>
    </header>
    <div v-if="errorMessage" class="alert alert-danger" role="alert">{{ errorMessage }}</div>
    <div v-if="successMessage" class="alert alert-success" role="status">{{ successMessage }}</div>
    <div class="row g-4">
      <div class="col-lg-4">
        <form class="card border-0 shadow-sm p-4" @submit.prevent="save">
          <h2 class="h5 fw-bold">{{ editingId === null ? 'Nuevo proveedor' : 'Editar proveedor' }}</h2>
          <label for="supplier-name" class="form-label">Nombre</label>
          <input id="supplier-name" v-model="form.nombre" class="form-control mb-3" maxlength="120" required />
          <label for="supplier-tax-id" class="form-label">NIT / RUC</label>
          <input id="supplier-tax-id" v-model="form.nitRuc" class="form-control mb-3" maxlength="30" />
          <label for="supplier-phone" class="form-label">Teléfono</label>
          <input id="supplier-phone" v-model="form.telefono" class="form-control mb-3" maxlength="30" />
          <label for="supplier-email" class="form-label">Correo</label>
          <input id="supplier-email" v-model="form.email" class="form-control mb-3" type="email" maxlength="120" />
          <label for="supplier-address" class="form-label">Dirección</label>
          <input id="supplier-address" v-model="form.direccion" class="form-control mb-3" maxlength="255" />
          <div class="d-flex gap-2">
            <button class="btn btn-success" type="submit" :disabled="isSaving">
              {{ isSaving ? 'Guardando…' : editingId === null ? 'Crear' : 'Guardar cambios' }}
            </button>
            <button v-if="editingId !== null" class="btn btn-outline-secondary" type="button" @click="reset">Cancelar</button>
          </div>
        </form>
      </div>
      <div class="col-lg-8">
        <section class="card border-0 shadow-sm p-4">
          <h2 class="h5 fw-bold mb-3">Proveedores registrados</h2>
          <p v-if="isLoading" class="text-muted">Cargando proveedores…</p>
          <p v-else-if="proveedores.length === 0" class="text-muted">No hay proveedores registrados.</p>
          <div v-else class="table-responsive">
            <table class="table align-middle">
              <thead><tr><th>Proveedor</th><th>NIT / RUC</th><th>Contacto</th><th>Estado</th><th class="text-end">Acciones</th></tr></thead>
              <tbody>
                <tr v-for="proveedor in proveedores" :key="proveedor.id">
                  <td><span class="d-block fw-semibold">{{ proveedor.nombre }}</span><small class="text-muted">{{ proveedor.direccion || 'Sin dirección' }}</small></td>
                  <td>{{ proveedor.nitRuc || '—' }}</td>
                  <td><span class="d-block">{{ proveedor.telefono || '—' }}</span><small>{{ proveedor.email || '' }}</small></td>
                  <td><span class="badge" :class="proveedor.estado ? 'bg-success' : 'bg-secondary'">{{ proveedor.estado ? 'Activo' : 'Inactivo' }}</span></td>
                  <td class="text-end text-nowrap">
                    <button class="btn btn-sm btn-outline-primary me-2" type="button" @click="edit(proveedor)">Editar</button>
                    <button class="btn btn-sm btn-outline-secondary" type="button" @click="toggle(proveedor)">{{ proveedor.estado ? 'Desactivar' : 'Activar' }}</button>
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
