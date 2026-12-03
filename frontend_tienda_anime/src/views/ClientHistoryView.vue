<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { isAxiosError } from 'axios'
import api from '@/plugins/axios'

type PedidoEstado = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'COMPLETADA' | 'ANULADA'

interface Pedido {
  id: number
  correlativo: string
  fecha: string
  total: number | string
  estado: PedidoEstado
  detalles: Array<{
    cantidad: number
    precioUnitario: number | string
    subtotal: number | string
    producto?: { nombre: string; codigo?: string }
  }>
}

const pedidos = ref<Pedido[]>([])
const pedidoSeleccionado = ref<Pedido | null>(null)
const isLoading = ref(false)
const errorMessage = ref('')

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message
    return Array.isArray(message)
      ? message.join(', ')
      : message ?? 'No se pudo cargar el historial.'
  }
  return 'Ocurrió un error inesperado.'
}

async function loadPedidos(): Promise<void> {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const response = await api.get<Pedido[]>('/ventas')
    pedidos.value = response.data
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

function statusBadgeClass(estado: PedidoEstado): string {
  if (estado === 'PENDIENTE') return 'bg-warning text-dark'
  if (estado === 'APROBADO' || estado === 'COMPLETADA') return 'bg-success'
  if (estado === 'RECHAZADO' || estado === 'ANULADA') return 'bg-danger'
  return 'bg-secondary'
}

function statusLabel(estado: PedidoEstado): string {
  const labels: Record<PedidoEstado, string> = {
    PENDIENTE: 'Pendiente',
    APROBADO: 'Aprobado',
    RECHAZADO: 'Rechazado',
    COMPLETADA: 'Completado',
    ANULADA: 'Anulado',
  }
  return labels[estado]
}

function formatCurrency(value: number | string): string {
  return Number(value).toFixed(2)
}

onMounted(loadPedidos)
</script>

<template>
  <div class="container-fluid py-4">
    <header class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
      <div>
        <h1 class="h2 fw-bold mb-1">Historial de pedidos</h1>
        <p class="text-muted mb-0">Consulta el estado y el detalle de tus pedidos.</p>
      </div>
      <button
        class="btn btn-outline-primary"
        type="button"
        :disabled="isLoading"
        @click="loadPedidos"
      >
        {{ isLoading ? 'Actualizando…' : 'Actualizar historial' }}
      </button>
    </header>

    <div v-if="errorMessage" class="alert alert-danger" role="alert">{{ errorMessage }}</div>
    <p v-if="isLoading" class="text-muted" role="status">Cargando historial…</p>
    <p v-else-if="!errorMessage && pedidos.length === 0" class="text-muted">
      Aún no tienes pedidos registrados.
    </p>
    <div v-else-if="pedidos.length > 0" class="row g-3">
      <div v-for="pedido in pedidos" :key="pedido.id" class="col-12">
        <article class="card border-0 shadow-sm">
          <div class="card-body">
            <div class="d-flex flex-wrap justify-content-between gap-3">
              <div>
                <h2 class="h5 mb-1">{{ pedido.correlativo }}</h2>
                <small class="text-muted">{{ new Date(pedido.fecha).toLocaleString() }}</small>
              </div>
              <div class="text-md-end">
                <span class="badge" :class="statusBadgeClass(pedido.estado)">
                  {{ statusLabel(pedido.estado) }}
                </span>
                <p class="fw-bold mb-0 mt-2">Bs. {{ formatCurrency(pedido.total) }}</p>
              </div>
            </div>
            <button class="btn btn-sm btn-outline-primary mt-3" type="button" @click="pedidoSeleccionado = pedido">
              Ver detalle
            </button>
          </div>
        </article>
      </div>
    </div>

    <div v-if="pedidoSeleccionado" class="modal-backdrop-custom" role="presentation" @click.self="pedidoSeleccionado = null">
      <section class="modal-card card shadow-lg" role="dialog" aria-modal="true" :aria-label="`Detalle de pedido ${pedidoSeleccionado.correlativo}`">
        <div class="card-header d-flex justify-content-between align-items-center">
          <div>
            <h2 class="h5 mb-1">Pedido {{ pedidoSeleccionado.correlativo }}</h2>
            <small>{{ new Date(pedidoSeleccionado.fecha).toLocaleString() }} · {{ statusLabel(pedidoSeleccionado.estado) }}</small>
          </div>
          <button class="btn-close" type="button" aria-label="Cerrar detalle" @click="pedidoSeleccionado = null" />
        </div>
        <div class="card-body">
          <div class="table-responsive">
            <table class="table">
              <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio unitario</th><th class="text-end">Subtotal</th></tr></thead>
              <tbody>
                <tr v-for="(detalle, index) in pedidoSeleccionado.detalles" :key="`${pedidoSeleccionado.id}-${index}`">
                  <td>{{ detalle.producto?.nombre || 'Producto' }}</td>
                  <td>{{ detalle.cantidad }}</td>
                  <td>Bs. {{ formatCurrency(detalle.precioUnitario) }}</td>
                  <td class="text-end">Bs. {{ formatCurrency(detalle.subtotal) }}</td>
                </tr>
              </tbody>
              <tfoot><tr><th colspan="3" class="text-end">Total</th><th class="text-end">Bs. {{ formatCurrency(pedidoSeleccionado.total) }}</th></tr></tfoot>
            </table>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.modal-backdrop-custom {
  position: fixed;
  inset: 0;
  z-index: 1050;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(0 0 0 / 50%);
}
.modal-card {
  width: min(720px, 100%);
  max-height: 90vh;
  overflow: auto;
}
</style>
