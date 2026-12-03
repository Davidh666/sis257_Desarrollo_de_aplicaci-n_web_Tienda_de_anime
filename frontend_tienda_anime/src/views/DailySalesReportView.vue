<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { isAxiosError } from 'axios'
import api from '@/plugins/axios'

interface ResumenDiario {
  fecha: string
  cantidadVentas: number
  totalVendido: number
  totalEfectivo: number
  totalQr: number
  ventasSinMetodo: number
  totalSinMetodo: number
  gananciaTotal: number
  gananciaEfectivo: number
  gananciaQr: number
  gananciaSinMetodo: number
  ventasSinCosto: number
}

interface VentaReporte {
  id: number
  correlativo: string
  fecha: string
  total: number | string
  estado: string
  metodoPago: 'EFECTIVO' | 'QR' | null
  ganancia: number | null
  cliente?: { nombreCompleto: string; usuario: string } | null
  detalles: Array<{
    cantidad: number
    precioUnitario: number | string
    subtotal: number | string
    costoUnitario: number | string | null
    ganancia: number | null
    producto?: { nombre: string; codigo?: string }
  }>
}

interface ReporteDiario {
  fechaInicio: string
  fechaFin: string
  resumenDiario: ResumenDiario[]
  ventas: VentaReporte[]
}

function getLocalDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const today = getLocalDate()
const fechaInicio = ref(today)
const fechaFin = ref(today)
const resumenDiario = ref<ResumenDiario[]>([])
const ventas = ref<VentaReporte[]>([])
const isLoading = ref(false)
const errorMessage = ref('')
const requestedRange = ref({ fechaInicio: today, fechaFin: today })

const totalGeneral = computed(() =>
  resumenDiario.value.reduce((sum, day) => sum + day.totalVendido, 0),
)
const totalEfectivo = computed(() =>
  resumenDiario.value.reduce((sum, day) => sum + day.totalEfectivo, 0),
)
const totalQr = computed(() =>
  resumenDiario.value.reduce((sum, day) => sum + day.totalQr, 0),
)
const cantidadVentas = computed(() =>
  resumenDiario.value.reduce((sum, day) => sum + day.cantidadVentas, 0),
)
const totalSinMetodo = computed(() =>
  resumenDiario.value.reduce((sum, day) => sum + day.totalSinMetodo, 0),
)
const gananciaTotal = computed(() =>
  resumenDiario.value.reduce((sum, day) => sum + day.gananciaTotal, 0),
)
const gananciaEfectivo = computed(() =>
  resumenDiario.value.reduce((sum, day) => sum + day.gananciaEfectivo, 0),
)
const gananciaQr = computed(() =>
  resumenDiario.value.reduce((sum, day) => sum + day.gananciaQr, 0),
)
const ventasSinCosto = computed(() =>
  resumenDiario.value.reduce((sum, day) => sum + day.ventasSinCosto, 0),
)

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message
    return Array.isArray(message)
      ? message.join(', ')
      : message ?? 'No se pudo cargar el reporte de ventas.'
  }
  return 'Ocurrió un error inesperado al cargar el reporte.'
}

async function loadReport(): Promise<void> {
  errorMessage.value = ''
  if (!fechaInicio.value || !fechaFin.value) {
    errorMessage.value = 'Selecciona la fecha inicial y final del reporte.'
    return
  }
  if (fechaInicio.value > fechaFin.value) {
    errorMessage.value = 'La fecha inicial no puede ser posterior a la fecha final.'
    return
  }

  isLoading.value = true
  try {
    const response = await api.get<ReporteDiario>('/ventas/reporte-diario', {
      params: {
        fechaInicio: fechaInicio.value,
        fechaFin: fechaFin.value,
      },
    })
    resumenDiario.value = response.data.resumenDiario
    ventas.value = response.data.ventas
    requestedRange.value = {
      fechaInicio: response.data.fechaInicio,
      fechaFin: response.data.fechaFin,
    }
  } catch (error: unknown) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

function formatCurrency(value: number | string): string {
  return Number(value).toFixed(2)
}

function formatDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString()
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString()
}

const periodLabel = computed(() =>
  requestedRange.value.fechaInicio === requestedRange.value.fechaFin
    ? formatDate(requestedRange.value.fechaInicio)
    : `${formatDate(requestedRange.value.fechaInicio)} – ${formatDate(requestedRange.value.fechaFin)}`,
)

onMounted(loadReport)
</script>

<template>
  <div class="container-fluid py-4">
    <header class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
      <div>
        <h1 class="h2 fw-bold text-success mb-1">Contaduría / Ventas diarias</h1>
        <p class="text-muted mb-0">
          Cierre diario e historial de ventas confirmadas.
        </p>
      </div>
      <span class="badge bg-success-subtle text-success-emphasis px-3 py-2">
        Período: {{ periodLabel }}
      </span>
    </header>

    <div v-if="errorMessage" class="alert alert-danger" role="alert">
      {{ errorMessage }}
    </div>
    <div
      v-if="totalSinMetodo > 0"
      class="alert alert-warning"
      role="status"
    >
      Hay Bs. {{ formatCurrency(totalSinMetodo) }} en ventas históricas sin método de pago registrado.
      Se muestran aparte para no asignarlas incorrectamente a efectivo o QR.
    </div>
    <div
      v-if="ventasSinCosto > 0"
      class="alert alert-warning"
      role="status"
    >
      No se puede calcular la ganancia de {{ ventasSinCosto }}
      {{ ventasSinCosto === 1 ? 'venta' : 'ventas' }} porque falta un costo de compra histórico.
    </div>

    <form class="card border-0 shadow-sm p-3 p-md-4 mb-4" @submit.prevent="loadReport">
      <div class="row align-items-end g-3">
        <div class="col-sm-5 col-lg-4">
          <label for="report-start-date" class="form-label">Desde</label>
          <input
            id="report-start-date"
            v-model="fechaInicio"
            class="form-control"
            type="date"
            required
          />
        </div>
        <div class="col-sm-5 col-lg-4">
          <label for="report-end-date" class="form-label">Hasta</label>
          <input
            id="report-end-date"
            v-model="fechaFin"
            class="form-control"
            type="date"
            required
          />
        </div>
        <div class="col-sm-2 col-lg-4">
          <button class="btn btn-success w-100" type="submit" :disabled="isLoading">
            {{ isLoading ? 'Actualizando…' : 'Actualizar reporte' }}
          </button>
        </div>
      </div>
    </form>

    <div class="row g-3 mb-4">
      <div class="col-sm-6 col-xl-3">
        <article class="card h-100 border-0 border-start border-success border-4 shadow-sm p-3">
          <h2 class="h6 text-muted">Total general</h2>
          <p class="h3 fw-bold text-success mb-0">Bs. {{ formatCurrency(totalGeneral) }}</p>
        </article>
      </div>
      <div class="col-sm-6 col-xl-3">
        <article class="card h-100 border-0 border-start border-success border-4 shadow-sm p-3">
          <h2 class="h6 text-muted">Total en efectivo</h2>
          <p class="h3 fw-bold text-success mb-0">Bs. {{ formatCurrency(totalEfectivo) }}</p>
        </article>
      </div>
      <div class="col-sm-6 col-xl-3">
        <article class="card h-100 border-0 border-start border-success border-4 shadow-sm p-3">
          <h2 class="h6 text-muted">Total por QR</h2>
          <p class="h3 fw-bold text-success mb-0">Bs. {{ formatCurrency(totalQr) }}</p>
        </article>
      </div>
      <div class="col-sm-6 col-xl-3">
        <article class="card h-100 border-0 border-start border-success border-4 shadow-sm p-3">
          <h2 class="h6 text-muted">Cantidad de ventas</h2>
          <p class="h3 fw-bold text-success mb-0">{{ cantidadVentas }}</p>
        </article>
      </div>
      <div class="col-sm-6 col-xl-4">
        <article class="card h-100 border-0 border-start border-success border-4 shadow-sm p-3">
          <h2 class="h6 text-muted">Ganancia total calculable</h2>
          <p class="h3 fw-bold text-success mb-0">Bs. {{ formatCurrency(gananciaTotal) }}</p>
        </article>
      </div>
      <div class="col-sm-6 col-xl-4">
        <article class="card h-100 border-0 border-start border-success border-4 shadow-sm p-3">
          <h2 class="h6 text-muted">Ganancia en efectivo</h2>
          <p class="h3 fw-bold text-success mb-0">Bs. {{ formatCurrency(gananciaEfectivo) }}</p>
        </article>
      </div>
      <div class="col-sm-6 col-xl-4">
        <article class="card h-100 border-0 border-start border-success border-4 shadow-sm p-3">
          <h2 class="h6 text-muted">Ganancia por QR</h2>
          <p class="h3 fw-bold text-success mb-0">Bs. {{ formatCurrency(gananciaQr) }}</p>
        </article>
      </div>
    </div>

    <section class="card border-0 shadow-sm p-3 p-md-4 mb-4">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h2 class="h5 fw-bold mb-0">Cierre diario</h2>
        <span class="small text-muted">{{ resumenDiario.length }} días con ventas</span>
      </div>
      <div v-if="isLoading && resumenDiario.length === 0" class="text-muted">
        Cargando resumen…
      </div>
      <div v-else-if="resumenDiario.length === 0" class="text-muted">
        No hay ventas confirmadas en el período seleccionado.
      </div>
      <div v-else class="table-responsive">
        <table class="table align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Fecha</th>
              <th class="text-end">N.º ventas</th>
              <th class="text-end">Efectivo Bs.</th>
              <th class="text-end">QR Bs.</th>
              <th class="text-end">Sin método Bs.</th>
              <th class="text-end">Total Bs.</th>
              <th class="text-end">Ganancia efectivo Bs.</th>
              <th class="text-end">Ganancia QR Bs.</th>
              <th class="text-end">Ganancia sin método Bs.</th>
              <th class="text-end">Ganancia total Bs.</th>
              <th class="text-end">Ventas sin costo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="dia in resumenDiario" :key="dia.fecha">
              <td>{{ formatDate(dia.fecha) }}</td>
              <td class="text-end">{{ dia.cantidadVentas }}</td>
              <td class="text-end">{{ formatCurrency(dia.totalEfectivo) }}</td>
              <td class="text-end">{{ formatCurrency(dia.totalQr) }}</td>
              <td class="text-end">{{ formatCurrency(dia.totalSinMetodo) }}</td>
              <td class="text-end fw-bold">{{ formatCurrency(dia.totalVendido) }}</td>
              <td class="text-end">{{ formatCurrency(dia.gananciaEfectivo) }}</td>
              <td class="text-end">{{ formatCurrency(dia.gananciaQr) }}</td>
              <td class="text-end">{{ formatCurrency(dia.gananciaSinMetodo) }}</td>
              <td class="text-end fw-bold">{{ formatCurrency(dia.gananciaTotal) }}</td>
              <td class="text-end">{{ dia.ventasSinCosto }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="card border-0 shadow-sm p-3 p-md-4">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h2 class="h5 fw-bold mb-0">Historial detallado de ventas</h2>
        <span class="small text-muted">{{ ventas.length }} ventas confirmadas</span>
      </div>
      <div v-if="isLoading && ventas.length === 0" class="text-muted">
        Cargando historial…
      </div>
      <div v-else-if="ventas.length === 0" class="text-muted">
        No hay ventas confirmadas en el período seleccionado.
      </div>
      <div v-else class="table-responsive">
        <table class="table align-middle">
          <thead class="table-light">
            <tr>
              <th>Código / ID</th>
              <th>Fecha y hora</th>
              <th>Cliente</th>
              <th>Método de pago</th>
              <th class="text-end">Total Bs.</th>
              <th class="text-end">Ganancia Bs.</th>
              <th>Productos</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="venta in ventas" :key="venta.id">
              <td>
                <span class="d-block fw-semibold">{{ venta.correlativo }}</span>
                <small class="text-muted">ID {{ venta.id }}</small>
              </td>
              <td>{{ formatDateTime(venta.fecha) }}</td>
              <td>{{ venta.cliente?.nombreCompleto || 'Venta de mostrador' }}</td>
              <td>
                <span
                  v-if="venta.metodoPago === 'EFECTIVO'"
                  class="badge text-bg-success"
                >
                  EFECTIVO
                </span>
                <span
                  v-else-if="venta.metodoPago === 'QR'"
                  class="badge text-bg-primary"
                >
                  QR
                </span>
                <span v-else class="badge text-bg-warning">SIN REGISTRO</span>
              </td>
              <td class="text-end fw-semibold">{{ formatCurrency(venta.total) }}</td>
              <td class="text-end fw-semibold">
                {{ venta.ganancia === null ? 'No calculable' : formatCurrency(venta.ganancia) }}
              </td>
              <td>
                <ul class="list-unstyled small mb-0">
                  <li
                    v-for="(detalle, index) in venta.detalles"
                    :key="`${venta.id}-${index}`"
                  >
                    {{ detalle.producto?.nombre || 'Producto' }} × {{ detalle.cantidad }}
                  </li>
                </ul>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
