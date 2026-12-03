<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { isAxiosError } from 'axios'
import api from '@/plugins/axios'
import PaymentMethodModal from '@/components/PaymentMethodModal.vue'

type MetodoPago = 'EFECTIVO' | 'QR'

interface DatosPago {
  metodoPago: MetodoPago
  montoRecibido: number
  cambio: number
}

interface Producto {
  id: number
  codigo: string
  nombre: string
  precioVenta: number | string
  stock: number
  estado: boolean
}

interface PedidoItem {
  productoId: number
  cantidad: number
  producto: Producto
}

const productos = ref<Producto[]>([])
const cantidades = reactive<Record<number, number>>({})
const isLoading = ref(false)
const isSubmitting = ref(false)
const showPaymentModal = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const businessQrUrl = import.meta.env.VITE_BUSINESS_QR_URL || '/qr-negocio.png'

const productosDisponibles = computed(() =>
  productos.value.filter((producto) => producto.estado && producto.stock > 0),
)
const pedidoItems = computed<PedidoItem[]>(() =>
  productosDisponibles.value.flatMap((producto) => {
    const cantidad = Number(cantidades[producto.id] || 0)
    return cantidad > 0 ? [{ productoId: producto.id, cantidad, producto }] : []
  }),
)
const invalidPedidoItem = computed(() =>
  pedidoItems.value.find(
    ({ producto, cantidad }) =>
      !producto.estado ||
      producto.stock <= 0 ||
      !Number.isInteger(cantidad) ||
      cantidad <= 0 ||
      cantidad > producto.stock,
  ),
)
const totalEstimado = computed(() =>
  pedidoItems.value.reduce((sum, item) => {
    const producto = productosDisponibles.value.find(
      (candidate) => candidate.id === item.productoId,
    )
    return sum + Number(producto?.precioVenta || 0) * item.cantidad
  }, 0),
)

function changeQuantity(producto: Producto, delta: number): void {
  const next = Math.max(0, Math.min(producto.stock, Number(cantidades[producto.id] || 0) + delta))
  if (next === 0) {
    delete cantidades[producto.id]
  } else {
    cantidades[producto.id] = next
  }
  updateStockErrorMessage()
}

function clampQuantity(producto: Producto): void {
  const requestedQuantity = Math.floor(Number(cantidades[producto.id] || 0))
  if (requestedQuantity > producto.stock) {
    cantidades[producto.id] = requestedQuantity
    updateStockErrorMessage()
    return
  }

  if (requestedQuantity <= 0) {
    delete cantidades[producto.id]
  } else {
    cantidades[producto.id] = requestedQuantity
  }

  updateStockErrorMessage()
}

function updateStockErrorMessage(): void {
  const invalidItem = invalidPedidoItem.value
  errorMessage.value = invalidItem
    ? `Solo hay ${invalidItem.producto.stock} unidades disponibles de ${invalidItem.producto.nombre}.`
    : ''
}

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message
    return Array.isArray(message)
      ? message.join(', ')
      : message ?? 'No se pudo completar la operación.'
  }
  return 'Ocurrió un error inesperado.'
}

async function loadProducts(): Promise<void> {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const response = await api.get<Producto[]>('/productos')
    productos.value = response.data
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

function openPaymentModal(): void {
  errorMessage.value = ''
  if (pedidoItems.value.length === 0) {
    errorMessage.value = 'Selecciona al menos un producto para continuar.'
    return
  }

  if (invalidPedidoItem.value) {
    errorMessage.value = `Solo hay ${invalidPedidoItem.value.producto.stock} unidades disponibles de ${invalidPedidoItem.value.producto.nombre}.`
    return
  }

  showPaymentModal.value = true
}

async function createPedido(payment: DatosPago): Promise<void> {
  if (pedidoItems.value.length === 0) {
    showPaymentModal.value = false
    errorMessage.value = 'Selecciona al menos un producto para continuar.'
    return
  }

  if (invalidPedidoItem.value) {
    showPaymentModal.value = false
    errorMessage.value = `Solo hay ${invalidPedidoItem.value.producto.stock} unidades disponibles de ${invalidPedidoItem.value.producto.nombre}.`
    return
  }

  showPaymentModal.value = false
  isSubmitting.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const response = await api.post<{ correlativo: string }>('/ventas/pedidos', {
      metodoPago: payment.metodoPago,
      montoRecibido: payment.montoRecibido,
      cambio: payment.cambio,
      items: pedidoItems.value.map(({ productoId, cantidad }) => ({
        productoId,
        cantidad,
      })),
    })
    successMessage.value = `Pedido ${response.data.correlativo} creado y pendiente de aprobación.`
    for (const productoId of Object.keys(cantidades)) {
      delete cantidades[Number(productoId)]
    }
    await loadProducts()
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isSubmitting.value = false
  }
}

function formatCurrency(value: number | string): string {
  return Number(value).toFixed(2)
}

onMounted(loadProducts)
</script>

<template>
  <div class="container-fluid py-4">
    <header class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
      <div>
        <h1 class="h2 fw-bold mb-1">Catálogo y carrito</h1>
        <p class="text-muted mb-0">Elige cantidades, revisa el subtotal y confirma tu pedido.</p>
      </div>
      <button class="btn btn-outline-primary" type="button" @click="loadProducts">
        Actualizar catálogo
      </button>
    </header>

    <div v-if="errorMessage" class="alert alert-danger" role="alert">{{ errorMessage }}</div>
    <div v-if="successMessage" class="alert alert-success" role="status">
      {{ successMessage }}
    </div>

    <section class="card border-0 shadow-sm p-4 mb-4">
      <h2 class="h5 fw-bold">Catálogo</h2>
      <p class="small text-muted">
        El stock disponible se valida y reserva al enviar el pedido. Si se rechaza, el stock se libera.
      </p>
      <div v-if="isLoading" class="text-muted">Cargando catálogo…</div>
      <div v-else-if="productosDisponibles.length === 0" class="text-muted">
        No hay productos disponibles en este momento.
      </div>
      <div v-else class="table-responsive">
        <table class="table align-middle">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Precio</th>
              <th>Stock</th>
              <th style="width: 160px">Cantidad</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="producto in productosDisponibles" :key="producto.id">
              <td>{{ producto.nombre }} <small class="text-muted">({{ producto.codigo }})</small></td>
              <td>Bs. {{ formatCurrency(producto.precioVenta) }}</td>
              <td>{{ producto.stock }}</td>
              <td>
                <div class="d-flex align-items-center gap-2">
                <button class="btn btn-sm btn-outline-secondary" type="button" :disabled="!cantidades[producto.id]" :aria-label="`Quitar una unidad de ${producto.nombre}`" @click="changeQuantity(producto, -1)">−</button>
                <input
                  v-model.number="cantidades[producto.id]"
                  class="form-control form-control-sm text-center"
                  style="max-width: 64px"
                  type="number"
                  min="0"
                  :max="producto.stock"
                  step="1"
                  :aria-label="`Cantidad de ${producto.nombre}`"
                  :aria-invalid="Number(cantidades[producto.id] || 0) > producto.stock"
                  :class="{ 'is-invalid': Number(cantidades[producto.id] || 0) > producto.stock }"
                  @change="clampQuantity(producto)"
                />
                <button class="btn btn-sm btn-outline-secondary" type="button" :disabled="Number(cantidades[producto.id] || 0) >= producto.stock" :aria-label="`Agregar una unidad de ${producto.nombre}`" @click="changeQuantity(producto, 1)">+</button>
                </div>
                <small
                  v-if="Number(cantidades[producto.id] || 0) > producto.stock"
                  class="d-block mt-1 text-danger"
                  role="alert"
                >
                  Solo hay {{ producto.stock }} disponibles.
                </small>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <section class="border rounded p-3 mt-3">
        <h3 class="h6 fw-bold">Carrito</h3>
        <p v-if="pedidoItems.length === 0" class="small text-muted mb-0">Aún no has seleccionado productos.</p>
        <div v-for="item in pedidoItems" :key="item.productoId" class="d-flex justify-content-between gap-3 border-bottom py-2">
          <div>
            <span class="d-block fw-semibold">{{ item.producto.nombre }}</span>
            <small class="text-muted">{{ item.cantidad }} × Bs. {{ formatCurrency(item.producto.precioVenta) }} · stock {{ item.producto.stock }}</small>
          </div>
          <span class="fw-semibold">Bs. {{ formatCurrency(Number(item.producto.precioVenta) * item.cantidad) }}</span>
        </div>
      </section>
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mt-3">
        <strong>Total estimado: Bs. {{ formatCurrency(totalEstimado) }}</strong>
        <button
          class="btn btn-success"
          type="button"
          :disabled="isSubmitting || isLoading || Boolean(invalidPedidoItem)"
          @click="openPaymentModal"
        >
          {{ isSubmitting ? 'Confirmando…' : 'Confirmar compra' }}
        </button>
      </div>
    </section>

    <PaymentMethodModal
      v-model="showPaymentModal"
      :total="totalEstimado"
      :qr-image-url="businessQrUrl"
      :is-submitting="isSubmitting"
      @confirm="createPedido"
    />
  </div>
</template>
