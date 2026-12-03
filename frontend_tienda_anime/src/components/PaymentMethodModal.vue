<script setup lang="ts">
import { computed, ref, watch } from 'vue'

type MetodoPago = 'EFECTIVO' | 'QR'

interface DatosPago {
  metodoPago: MetodoPago
  montoRecibido: number
  cambio: number
}

const props = defineProps<{
  modelValue: boolean
  total: number
  qrImageUrl?: string
  isSubmitting?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  confirm: [payment: DatosPago]
}>()

const metodoPago = ref<MetodoPago>('EFECTIVO')
const montoRecibido = ref<number | null>(null)

const cambio = computed(() => {
  const recibidoEnCentavos = Math.round(Number(montoRecibido.value ?? 0) * 100)
  const totalEnCentavos = Math.round(props.total * 100)
  return Math.max(0, recibidoEnCentavos - totalEnCentavos) / 100
})

const puedeConfirmar = computed(() => {
  if (props.isSubmitting) return false
  if (metodoPago.value === 'QR') return true
  return (
    montoRecibido.value !== null &&
    Number.isFinite(montoRecibido.value) &&
    Math.round(montoRecibido.value * 100) >= Math.round(props.total * 100)
  )
})

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) {
      metodoPago.value = 'EFECTIVO'
      montoRecibido.value = null
    }
  },
)

function closeModal(): void {
  if (!props.isSubmitting) emit('update:modelValue', false)
}

function confirmPayment(): void {
  if (!puedeConfirmar.value) return

  const isQrPayment = metodoPago.value === 'QR'
  const amountReceived = isQrPayment ? props.total : Number(montoRecibido.value)
  emit('confirm', {
    metodoPago: metodoPago.value,
    montoRecibido: Number(amountReceived.toFixed(2)),
    cambio: isQrPayment ? 0 : cambio.value,
  })
}
</script>

<template>
  <div
    v-if="modelValue"
    class="payment-modal-overlay"
    role="presentation"
    @click.self="closeModal"
    @keydown.esc="closeModal"
  >
    <section
      class="payment-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <header class="payment-modal-header">
        <div>
          <p class="payment-eyebrow mb-1">AKIBA STORE</p>
          <h2 id="payment-modal-title" class="h4 mb-0">Selecciona cómo pagar</h2>
        </div>
        <button
          class="payment-close"
          type="button"
          aria-label="Cerrar selección de pago"
          :disabled="isSubmitting"
          @click="closeModal"
        >
          &times;
        </button>
      </header>

      <div class="payment-modal-body">
        <div class="payment-options" role="group" aria-label="Método de pago">
          <button
            class="payment-option"
            :class="{ 'payment-option-selected': metodoPago === 'EFECTIVO' }"
            type="button"
            :aria-pressed="metodoPago === 'EFECTIVO'"
            :disabled="isSubmitting"
            @click="metodoPago = 'EFECTIVO'"
          >
            <span class="payment-option-icon" aria-hidden="true">$</span>
            <span>
              <strong class="d-block">Efectivo</strong>
              <small>Pago en caja</small>
            </span>
          </button>
          <button
            class="payment-option"
            :class="{ 'payment-option-selected': metodoPago === 'QR' }"
            type="button"
            :aria-pressed="metodoPago === 'QR'"
            :disabled="isSubmitting"
            @click="metodoPago = 'QR'"
          >
            <span class="payment-option-icon" aria-hidden="true">QR</span>
            <span>
              <strong class="d-block">QR</strong>
              <small>Pago mediante código</small>
            </span>
          </button>
        </div>

        <div class="payment-total">
          <span>Total a pagar</span>
          <strong>Bs. {{ total.toFixed(2) }}</strong>
        </div>

        <div v-if="metodoPago === 'EFECTIVO'" class="payment-details">
          <label for="payment-amount-received" class="form-label">Monto recibido</label>
          <div class="input-group">
            <span class="input-group-text">Bs.</span>
            <input
              id="payment-amount-received"
              v-model.number="montoRecibido"
              class="form-control"
              type="number"
              min="0"
              step="0.01"
              inputmode="decimal"
              placeholder="0.00"
              :disabled="isSubmitting"
              autofocus
            />
          </div>
          <div class="payment-change">
            <span>Cambio</span>
            <strong>Bs. {{ cambio.toFixed(2) }}</strong>
          </div>
          <p
            v-if="montoRecibido !== null && !puedeConfirmar"
            class="payment-error mb-0"
            role="alert"
          >
            El monto recibido debe ser igual o mayor al total.
          </p>
        </div>

        <div v-else class="payment-details">
          <div class="qr-display">
            <img
              v-if="qrImageUrl"
              :src="qrImageUrl"
              alt="Código QR de pago de Akiba Store"
              class="qr-image"
            />
            <div v-else class="qr-placeholder">
              <span class="qr-placeholder-mark" aria-hidden="true">QR</span>
              <strong>Código QR del negocio</strong>
              <small>Configura VITE_BUSINESS_QR_URL para mostrar la imagen.</small>
            </div>
            <p class="qr-payment-demo-total">
              Total de demostración: Bs. {{ total.toFixed(2) }}
            </p>
          </div>
          <p class="qr-instructions">
            Modo demostración: no requiere escaneo ni validación externa. Confirma para registrar el pago QR.
          </p>
        </div>
      </div>

      <footer class="payment-modal-footer">
        <button
          class="btn payment-cancel"
          type="button"
          :disabled="isSubmitting"
          @click="closeModal"
        >
          Cancelar
        </button>
        <button
          class="btn payment-confirm"
          type="button"
          :disabled="!puedeConfirmar"
          @click="confirmPayment"
        >
          {{ isSubmitting ? 'Procesando…' : 'Confirmar pago' }}
        </button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.payment-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(5 7 15 / 78%);
  backdrop-filter: blur(5px);
}

.payment-modal {
  width: min(480px, 100%);
  max-height: 92vh;
  overflow: auto;
  color: #f5f3ff;
  background: #171522;
  border: 1px solid #343044;
  border-radius: 1rem;
  box-shadow: 0 1.5rem 5rem rgb(0 0 0 / 45%);
}

.payment-modal-header,
.payment-modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.25rem 1.5rem;
}

.payment-modal-header {
  border-bottom: 1px solid #343044;
}

.payment-modal-footer {
  border-top: 1px solid #343044;
}

.payment-modal-body {
  padding: 1.5rem;
}

.payment-eyebrow {
  color: #86efac;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.payment-modal-header h2 {
  color: #f5f3ff;
}

.payment-close {
  color: #c7c2d5;
  font-size: 1.75rem;
  line-height: 1;
  background: transparent;
  border: 0;
}

.payment-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  margin-bottom: 1.25rem;
}

.payment-option {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.9rem;
  color: #f5f3ff;
  text-align: left;
  background: #211e2c;
  border: 1px solid #3b374a;
  border-radius: 0.75rem;
}

.payment-option-selected {
  background: #1d3025;
  border-color: #4ade80;
  box-shadow: 0 0 0 1px #4ade80;
}

.payment-option small,
.qr-placeholder small {
  color: #aaa4b9;
}

.payment-option-icon {
  display: grid;
  width: 2.5rem;
  height: 2.5rem;
  flex: 0 0 auto;
  place-items: center;
  color: #86efac;
  font-size: 0.85rem;
  font-weight: 700;
  background: #263b2d;
  border-radius: 0.65rem;
}

.payment-total,
.payment-change {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.payment-total {
  padding: 1rem;
  color: #d9d4e4;
  background: #211e2c;
  border-radius: 0.75rem;
}

.payment-total strong {
  color: #b6f2c4;
  font-size: 1.25rem;
}

.payment-details {
  margin-top: 1.25rem;
}

.payment-details .form-label {
  color: #e6e1ef;
}

.payment-details .input-group-text,
.payment-details .form-control {
  color: #f5f3ff;
  background: #211e2c;
  border-color: #3b374a;
}

.payment-details .form-control::placeholder {
  color: #8d879a;
}

.payment-change {
  padding-top: 0.85rem;
  color: #c7c2d5;
}

.payment-change strong {
  color: #b6f2c4;
}

.payment-error {
  margin-top: 0.65rem;
  color: #ff9a9a;
  font-size: 0.875rem;
}

.qr-display {
  display: grid;
  min-height: 220px;
  place-items: center;
  padding: 1rem;
  background: #fff;
  border-radius: 0.75rem;
}

.qr-image {
  display: block;
  width: min(220px, 100%);
  max-height: 260px;
  object-fit: contain;
}

.qr-payment-demo-total {
  margin: 0.75rem 0 0;
  color: #0b4f2c;
  font-weight: 700;
  text-align: center;
}

.qr-placeholder {
  display: grid;
  max-width: 260px;
  justify-items: center;
  gap: 0.65rem;
  color: #211e2c;
  text-align: center;
}

.qr-placeholder-mark {
  display: grid;
  width: 120px;
  height: 120px;
  place-items: center;
  color: #211e2c;
  font-size: 1.25rem;
  font-weight: 800;
  border: 3px dashed #0b4f2c;
  border-radius: 0.5rem;
}

.qr-placeholder small {
  color: #625c69;
}

.qr-instructions {
  margin: 0.85rem 0;
  color: #c7c2d5;
  font-size: 0.9rem;
}

.payment-cancel {
  color: #ddd8e8;
  border: 1px solid #555064;
}

.payment-cancel:hover:not(:disabled) {
  color: #fff;
  background: #302c3b;
}

.payment-confirm {
  color: #fff;
  font-weight: 700;
  background: #0b4f2c;
}

.payment-confirm:hover:not(:disabled) {
  background: #0f6538;
}

.payment-confirm:disabled,
.payment-cancel:disabled,
.payment-close:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

@media (max-width: 420px) {
  .payment-modal-header,
  .payment-modal-footer,
  .payment-modal-body {
    padding: 1rem;
  }
}
</style>
