<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { isAxiosError } from 'axios'
import api from '@/plugins/axios'

interface Categoria {
  id: number
  nombre: string
  estado: boolean
}

interface Producto {
  id: number
  codigo: string
  nombre: string
  descripcion: string | null
  precioCompra: number | string | null
  precioVenta: number | string
  stock: number
  imagenUrl: string | null
  categoriaId: number
  categoria?: Categoria
  marcaId: number | null
  marca?: Marca | null
  estado: boolean
}

interface Marca {
  id: number
  nombre: string
  estado: boolean
}

interface ProductoForm {
  codigo: string
  nombre: string
  descripcion: string
  precioCompra: number | null
  precioVenta: number
  stock: number
  imagenUrl: string
  categoriaId: number
  marcaId: number | null
  estado: boolean
}

function createEmptyForm(): ProductoForm {
  return {
    codigo: '',
    nombre: '',
    descripcion: '',
    precioCompra: null,
    precioVenta: 0,
    stock: 0,
    imagenUrl: '',
    categoriaId: 0,
    marcaId: null,
    estado: true,
  }
}

const productos = ref<Producto[]>([])
const categorias = ref<Categoria[]>([])
const marcas = ref<Marca[]>([])
const categoriaFilter = ref<number | null>(null)
const marcaFilter = ref<number | null>(null)
const form = reactive<ProductoForm>(createEmptyForm())
const editingId = ref<number | null>(null)
const isFormOpen = ref(false)
const isLoading = ref(false)
const isSaving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const filteredProducts = computed(() =>
  productos.value.filter(
    (producto) =>
      (categoriaFilter.value === null ||
        producto.categoriaId === categoriaFilter.value) &&
      (marcaFilter.value === null || producto.marcaId === marcaFilter.value),
  ),
)

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message
    return Array.isArray(message)
      ? message.join(', ')
      : message ?? 'No se pudo completar la operación.'
  }
  return 'Ocurrió un error inesperado.'
}

async function loadData(): Promise<void> {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const [productResponse, categoryResponse, brandResponse] = await Promise.all([
      api.get<Producto[]>('/productos'),
      api.get<Categoria[]>('/categorias'),
      api.get<Marca[]>('/marcas'),
    ])
    productos.value = productResponse.data
    categorias.value = categoryResponse.data
    marcas.value = brandResponse.data
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

function editProducto(producto: Producto): void {
  editingId.value = producto.id
  isFormOpen.value = true
  errorMessage.value = ''
  Object.assign(form, {
    codigo: producto.codigo,
    nombre: producto.nombre,
    descripcion: producto.descripcion ?? '',
    precioCompra:
      producto.precioCompra === null ? null : Number(producto.precioCompra),
    precioVenta: Number(producto.precioVenta),
    stock: producto.stock,
    imagenUrl: producto.imagenUrl ?? '',
    categoriaId: producto.categoriaId,
    marcaId: producto.marcaId ?? null,
    estado: producto.estado,
  })
  successMessage.value = ''
}

function openCreateForm(): void {
  editingId.value = null
  Object.assign(form, createEmptyForm())
  errorMessage.value = ''
  successMessage.value = ''
  isFormOpen.value = true
}

function resetForm(): void {
  editingId.value = null
  isFormOpen.value = false
  errorMessage.value = ''
  Object.assign(form, createEmptyForm())
}

async function saveProducto(): Promise<void> {
  if (
    form.precioCompra === null ||
    !Number.isFinite(form.precioCompra) ||
    form.precioCompra < 0
  ) {
    errorMessage.value = 'Ingresa un precio de compra válido para el producto.'
    return
  }

  isSaving.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const payload = {
      ...form,
      codigo: form.codigo.trim(),
      nombre: form.nombre.trim(),
      descripcion: form.descripcion.trim() || undefined,
      imagenUrl: form.imagenUrl.trim() || undefined,
    }

    if (editingId.value === null) {
      await api.post('/productos', payload)
      successMessage.value = 'Producto creado correctamente.'
    } else {
      await api.patch(`/productos/${editingId.value}`, payload)
      successMessage.value = 'Producto actualizado correctamente.'
    }
    resetForm()
    await loadData()
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isSaving.value = false
  }
}

async function toggleEstado(producto: Producto): Promise<void> {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await api.patch(`/productos/${producto.id}`, { estado: !producto.estado })
    successMessage.value = producto.estado
      ? 'Producto desactivado.'
      : 'Producto activado.'
    await loadData()
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  }
}

onMounted(loadData)
</script>

<template>
  <div class="container-fluid p-4">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
      <div>
        <h1 class="h2 fw-bold text-dark mb-1">Gestión de productos</h1>
        <p class="text-muted mb-0">Administra el catálogo, precios y existencias.</p>
      </div>
      <button class="btn btn-success" type="button" @click="openCreateForm">
        <i class="bi bi-plus-lg me-2" aria-hidden="true"></i>
        Nuevo producto
      </button>
    </div>

    <div
      v-if="errorMessage && !isFormOpen"
      class="alert alert-danger"
      role="alert"
    >
      {{ errorMessage }}
    </div>
    <div v-if="successMessage" class="alert alert-success" role="status">{{ successMessage }}</div>

    <div class="row g-4">
      <div
        v-if="isFormOpen"
        class="product-edit-backdrop"
        @click.self="!isSaving && resetForm()"
      >
        <form
          class="card border-0 shadow-sm p-4 product-edit-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-form-title"
          @submit.prevent="saveProducto"
          @keydown.esc.prevent="!isSaving && resetForm()"
        >
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h2 id="product-form-title" class="h5 fw-bold mb-0">
              {{ editingId === null ? 'Nuevo producto' : 'Editar producto' }}
            </h2>
            <button
              class="btn-close"
              type="button"
              aria-label="Cerrar formulario de producto"
              :disabled="isSaving"
              @click="resetForm"
            />
          </div>
          <div
            v-if="errorMessage && isFormOpen"
            class="alert alert-danger"
            role="alert"
          >
            {{ errorMessage }}
          </div>
          <label for="product-code" class="form-label">Código</label>
          <input
            id="product-code"
            v-model="form.codigo"
            class="form-control mb-3"
            maxlength="30"
            required
          />
          <label for="product-name" class="form-label">Nombre</label>
          <input
            id="product-name"
            v-model="form.nombre"
            class="form-control mb-3"
            maxlength="100"
            required
          />
          <label for="product-description" class="form-label">Descripción</label>
          <textarea
            id="product-description"
            v-model="form.descripcion"
            class="form-control mb-3"
            rows="2"
          />
          <div class="row">
            <div class="col-sm-6">
              <label for="product-purchase-price" class="form-label">
                Precio de compra (Bs.)
              </label>
              <input
                id="product-purchase-price"
                v-model.number="form.precioCompra"
                class="form-control mb-3"
                type="number"
                min="0"
                step="0.01"
                required
              />
            </div>
            <div class="col-sm-6">
              <label for="product-sale-price" class="form-label">
                Precio de venta (Bs.)
              </label>
              <input
                id="product-sale-price"
                v-model.number="form.precioVenta"
                class="form-control mb-3"
                type="number"
                min="0"
                step="0.01"
                required
              />
            </div>
            <div class="col-sm-6">
              <label for="product-stock" class="form-label">Stock</label>
              <input
                id="product-stock"
                v-model.number="form.stock"
                class="form-control mb-3"
                type="number"
                min="0"
                step="1"
                required
              />
            </div>
          </div>
          <label for="product-category" class="form-label">Categoría</label>
          <select
            id="product-category"
            v-model.number="form.categoriaId"
            class="form-select mb-3"
            required
          >
            <option :value="0" disabled>Selecciona una categoría</option>
            <option
              v-for="categoria in categorias.filter((item) => item.estado)"
              :key="categoria.id"
              :value="categoria.id"
            >
              {{ categoria.nombre }}
            </option>
          </select>
          <label for="product-brand" class="form-label">Marca (opcional)</label>
          <select
            id="product-brand"
            v-model="form.marcaId"
            class="form-select mb-3"
          >
            <option :value="null">Sin marca</option>
            <option
              v-for="marca in marcas.filter((item) => item.estado)"
              :key="marca.id"
              :value="marca.id"
            >
              {{ marca.nombre }}
            </option>
          </select>
          <label for="product-image" class="form-label">URL de imagen (opcional)</label>
          <input
            id="product-image"
            v-model="form.imagenUrl"
            class="form-control mb-3"
            maxlength="255"
            type="url"
          />
          <div class="d-flex gap-2">
            <button class="btn btn-success" type="submit" :disabled="isSaving">
              {{ isSaving ? 'Guardando…' : editingId === null ? 'Crear producto' : 'Guardar cambios' }}
            </button>
            <button
              class="btn btn-outline-secondary"
              type="button"
              :disabled="isSaving"
              @click="resetForm"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>

      <div class="col-12">
        <div class="card border-0 shadow-sm p-4">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <h2 class="h5 fw-bold mb-0">Catálogo</h2>
            <div class="d-flex gap-2">
              <select v-model.number="categoriaFilter" class="form-select form-select-sm" aria-label="Filtrar por categoría">
                <option :value="null">Todas las categorías</option>
                <option v-for="categoria in categorias" :key="categoria.id" :value="categoria.id">
                  {{ categoria.nombre }}
                </option>
              </select>
              <select v-model.number="marcaFilter" class="form-select form-select-sm" aria-label="Filtrar por marca">
                <option :value="null">Todas las marcas</option>
                <option v-for="marca in marcas" :key="marca.id" :value="marca.id">
                  {{ marca.nombre }}
                </option>
              </select>
            </div>
          </div>
          <div v-if="isLoading" class="text-muted">Cargando productos…</div>
          <div v-else-if="filteredProducts.length === 0" class="text-muted">
            No hay productos registrados.
          </div>
          <div v-else class="table-responsive">
            <table class="table align-middle">
              <thead class="table-light">
                <tr>
                  <th>Código / Producto</th>
                  <th>Categoría / marca</th>
                  <th>Compra / venta / margen</th>
                  <th>Stock</th>
                  <th>Estado</th>
                  <th class="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="producto in filteredProducts" :key="producto.id">
                  <td>
                    <span class="d-block text-muted small">{{ producto.codigo }}</span>
                    <span class="fw-semibold">{{ producto.nombre }}</span>
                  </td>
                  <td>
                    {{ producto.categoria?.nombre || producto.categoriaId }}
                    <small class="d-block text-muted">{{ producto.marca?.nombre || 'Sin marca' }}</small>
                  </td>
                  <td>
                    <small class="d-block text-muted">
                      Compra:
                      {{
                        producto.precioCompra === null
                          ? 'Sin registrar'
                          : `Bs. ${Number(producto.precioCompra).toFixed(2)}`
                      }}
                    </small>
                    <span class="d-block">
                      Venta: Bs. {{ Number(producto.precioVenta).toFixed(2) }}
                    </span>
                    <small v-if="producto.precioCompra !== null" class="d-block text-success">
                      Margen: Bs.
                      {{
                        (
                          Number(producto.precioVenta) -
                          Number(producto.precioCompra)
                        ).toFixed(2)
                      }}
                    </small>
                  </td>
                  <td>{{ producto.stock }}</td>
                  <td>
                    <span class="badge" :class="producto.estado ? 'bg-success' : 'bg-secondary'">
                      {{ producto.estado ? 'Activo' : 'Inactivo' }}
                    </span>
                  </td>
                  <td class="text-end text-nowrap">
                    <button
                      class="btn btn-sm btn-outline-primary me-2"
                      type="button"
                      @click="editProducto(producto)"
                    >
                      Editar
                    </button>
                    <button
                      class="btn btn-sm btn-outline-secondary"
                      type="button"
                      @click="toggleEstado(producto)"
                    >
                      {{ producto.estado ? 'Desactivar' : 'Activar' }}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.product-edit-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1080;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(0 0 0 / 55%);
}

.product-edit-modal {
  width: min(600px, 100%);
  max-height: calc(100dvh - 2rem);
  overflow-y: auto;
}

@media (max-width: 576px) {
  .product-edit-backdrop {
    padding: 0.5rem;
  }

  .product-edit-modal {
    max-height: calc(100dvh - 1rem);
  }
}
</style>