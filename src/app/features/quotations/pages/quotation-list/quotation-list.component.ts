import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { QuotationsService } from '../../services/quotations.service';
import { Quotation } from '../../models/quotation.model';
import { ToastService } from '../../../../core/services/toast.service';
import { ProductsService } from '../../../products/services/products.service';
import { Product, ProductQuotationRequest } from '../../../products/models/product.model';
import { User, UsersService } from '../../../users/services/users.service';

interface QuoteLine {
  product: Product;
  quantity: number;
}

@Component({
  selector: 'app-quotation-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="p-4 md:p-6">
      <div class="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div>
          <h1 class="text-2xl font-bold text-gray-800">Gestión de Cotizaciones</h1>
          <p class="text-sm text-gray-500 mt-1">Crea, consulta, descarga y administra las cotizaciones generadas.</p>
        </div>
        <div class="w-full md:w-auto flex flex-col sm:flex-row gap-3">
          <button (click)="loadQuotations()" [disabled]="isLoading()" class="w-full md:w-auto px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 disabled:opacity-50 flex items-center justify-center">
            <span class="mr-2">🔄</span> Actualizar
          </button>
          <button (click)="openQuoteModal()" class="w-full md:w-auto px-4 py-2 bg-amber-600 text-white rounded-md hover:bg-amber-700 flex items-center justify-center">
            + Nueva Cotización
          </button>
        </div>
      </div>

      <!-- Filters -->
      <div class="bg-white rounded-lg shadow p-4 mb-6">
        <div class="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Buscar</label>
            <input type="text" [ngModel]="searchTerm()" (ngModelChange)="searchTerm.set($event)" placeholder="Cliente o emisor" class="w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Fecha Inicio</label>
            <input type="date" [ngModel]="startDate()" (ngModelChange)="startDate.set($event)" class="w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Fecha Fin</label>
            <input type="date" [ngModel]="endDate()" (ngModelChange)="endDate.set($event)" class="w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Estado</label>
            <select [ngModel]="estadoFilter()" (ngModelChange)="estadoFilter.set($event)" class="w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2">
              <option value="">Todos</option>
              <option value="emitida">Emitida</option>
              <option value="anulada">Anulada</option>
            </select>
          </div>
          <div class="flex gap-2">
            <button (click)="applyFilters()" class="flex-1 bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 text-sm font-medium">Filtrar</button>
            <button (click)="clearFilters()" class="px-4 py-2 bg-white border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 text-sm font-medium">Limpiar</button>
          </div>
        </div>
      </div>

      <!-- Loading -->
      <div *ngIf="isLoading()" class="bg-white rounded-lg shadow p-10 text-center text-gray-500">Cargando cotizaciones...</div>

      <!-- Empty -->
      <div *ngIf="!isLoading() && quotations().length === 0" class="bg-white rounded-lg shadow p-10 text-center text-gray-500">
        No hay cotizaciones registradas.
      </div>

      <ng-container *ngIf="!isLoading() && quotations().length > 0">
        <!-- Desktop -->
        <div class="hidden md:block bg-white rounded-lg shadow overflow-hidden">
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-gray-200">
              <thead class="bg-gray-50">
                <tr>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">N°</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cliente</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Ítems</th>
                  <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fecha</th>
                  <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                </tr>
              </thead>
              <tbody class="bg-white divide-y divide-gray-200">
                <ng-container *ngFor="let quotation of quotations()">
                  <tr class="hover:bg-gray-50">
                    <td class="px-4 py-3 whitespace-nowrap text-sm font-semibold text-gray-900">#{{ quotation.numero }}</td>
                    <td class="px-4 py-3 text-sm text-gray-800">
                      <div class="font-medium">{{ quotation.cliente_nombre }}</div>
                      <div class="text-xs text-gray-500" *ngIf="quotation.cliente_email">{{ quotation.cliente_email }}</div>
                    </td>
                    <td class="px-4 py-3 text-sm text-gray-700">
                      {{ quotation.items?.length || 0 }} producto(s) · {{ totalUnits(quotation) }} und.
                    </td>
                    <td class="px-4 py-3 text-sm text-right font-semibold text-gray-900">S/. {{ formatMoney(quotation.total) }}</td>
                    <td class="px-4 py-3 text-sm">
                      <span class="inline-flex px-2 py-1 rounded-full text-xs font-medium"
                        [ngClass]="quotation.estado === 'emitida' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'">
                        {{ quotation.estado === 'emitida' ? 'Emitida' : 'Anulada' }}
                      </span>
                    </td>
                    <td class="px-4 py-3 text-sm text-gray-600">{{ formatDate(quotation.createdAt) }}</td>
                    <td class="px-4 py-3 text-right whitespace-nowrap">
                      <button (click)="toggleExpand(quotation.id_cotizacion)" class="text-gray-500 hover:text-gray-700 px-2 py-1 text-sm">
                        {{ expandedId() === quotation.id_cotizacion ? 'Ocultar' : 'Ver' }}
                      </button>
                      <button (click)="editQuotation(quotation)" class="text-indigo-600 hover:text-indigo-700 px-2 py-1 text-sm font-medium">
                        Editar
                      </button>
                      <button (click)="downloadPdf(quotation)" [disabled]="downloadingId() === quotation.id_cotizacion" class="text-amber-600 hover:text-amber-700 px-2 py-1 text-sm font-medium disabled:opacity-50">
                        {{ downloadingId() === quotation.id_cotizacion ? 'Generando...' : 'PDF' }}
                      </button>
                      <button (click)="removeQuotation(quotation)" [disabled]="deletingId() === quotation.id_cotizacion" class="text-red-600 hover:text-red-700 px-2 py-1 text-sm font-medium disabled:opacity-50">
                        Eliminar
                      </button>
                    </td>
                  </tr>
                  <tr *ngIf="expandedId() === quotation.id_cotizacion" class="bg-gray-50">
                    <td colspan="7" class="px-4 py-4">
                      <div class="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">Detalle de la cotización</div>
                      <div class="overflow-x-auto rounded-md border border-gray-200 bg-white">
                        <table class="min-w-full text-sm">
                          <thead class="bg-gray-100">
                            <tr>
                              <th class="px-3 py-2 text-left font-medium text-gray-600">Producto</th>
                              <th class="px-3 py-2 text-left font-medium text-gray-600">SKU</th>
                              <th class="px-3 py-2 text-center font-medium text-gray-600">Cant.</th>
                              <th class="px-3 py-2 text-right font-medium text-gray-600">P. Unit.</th>
                              <th class="px-3 py-2 text-right font-medium text-gray-600">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody class="divide-y divide-gray-100">
                            <tr *ngFor="let item of quotation.items">
                              <td class="px-3 py-2 text-gray-800">{{ item.product?.nombre || 'Producto' }}</td>
                              <td class="px-3 py-2 text-gray-500">{{ item.product?.codigo_sku || '—' }}</td>
                              <td class="px-3 py-2 text-center text-gray-700">{{ item.cantidad }}</td>
                              <td class="px-3 py-2 text-right text-gray-700">S/. {{ formatMoney(item.precio_unitario) }}</td>
                              <td class="px-3 py-2 text-right font-semibold text-gray-900">S/. {{ formatMoney(item.subtotal) }}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      <div *ngIf="quotation.notas" class="mt-3 text-sm text-gray-600"><span class="font-semibold">Observaciones:</span> {{ quotation.notas }}</div>
                      <div *ngIf="quotation.generado_por" class="mt-1 text-xs text-gray-500">Generado por: {{ quotation.generado_por }}</div>
                    </td>
                  </tr>
                </ng-container>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Mobile -->
        <div class="md:hidden space-y-3">
          <div *ngFor="let quotation of quotations()" class="bg-white rounded-lg shadow p-4">
            <div class="flex justify-between items-start">
              <div>
                <div class="font-semibold text-gray-900">Cotización #{{ quotation.numero }}</div>
                <div class="text-sm text-gray-700">{{ quotation.cliente_nombre }}</div>
                <div class="text-xs text-gray-500">{{ formatDate(quotation.createdAt) }}</div>
              </div>
              <span class="inline-flex px-2 py-1 rounded-full text-xs font-medium"
                [ngClass]="quotation.estado === 'emitida' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'">
                {{ quotation.estado === 'emitida' ? 'Emitida' : 'Anulada' }}
              </span>
            </div>
            <div class="mt-2 text-sm text-gray-600">{{ quotation.items?.length || 0 }} producto(s) · {{ totalUnits(quotation) }} und.</div>
            <div class="mt-1 text-lg font-bold text-gray-900">S/. {{ formatMoney(quotation.total) }}</div>
            <div class="mt-3 flex flex-wrap gap-2">
              <button (click)="toggleExpand(quotation.id_cotizacion)" class="px-3 py-1.5 rounded-md bg-gray-100 text-gray-700 text-sm">
                {{ expandedId() === quotation.id_cotizacion ? 'Ocultar' : 'Ver detalle' }}
              </button>
              <button (click)="editQuotation(quotation)" class="px-3 py-1.5 rounded-md bg-indigo-50 text-indigo-600 text-sm">Editar</button>
              <button (click)="downloadPdf(quotation)" [disabled]="downloadingId() === quotation.id_cotizacion" class="px-3 py-1.5 rounded-md bg-amber-600 text-white text-sm disabled:opacity-50">
                {{ downloadingId() === quotation.id_cotizacion ? 'Generando...' : 'Descargar PDF' }}
              </button>
              <button (click)="removeQuotation(quotation)" [disabled]="deletingId() === quotation.id_cotizacion" class="px-3 py-1.5 rounded-md bg-red-50 text-red-600 text-sm disabled:opacity-50">Eliminar</button>
            </div>
            <div *ngIf="expandedId() === quotation.id_cotizacion" class="mt-3 border-t pt-3">
              <div *ngFor="let item of quotation.items" class="flex justify-between text-sm py-1">
                <span class="text-gray-700">{{ item.cantidad }}x {{ item.product?.nombre || 'Producto' }}</span>
                <span class="text-gray-900 font-medium">S/. {{ formatMoney(item.subtotal) }}</span>
              </div>
              <div *ngIf="quotation.notas" class="mt-2 text-xs text-gray-600"><span class="font-semibold">Observaciones:</span> {{ quotation.notas }}</div>
            </div>
          </div>
        </div>

        <!-- Pagination -->
        <div *ngIf="totalPages() > 1" class="flex items-center justify-between mt-4">
          <div class="text-sm text-gray-600">Página {{ currentPage() }} de {{ totalPages() }} · {{ total() }} cotización(es)</div>
          <div class="flex gap-2">
            <button (click)="goToPage(currentPage() - 1)" [disabled]="currentPage() <= 1" class="px-3 py-1.5 rounded-md border border-gray-300 text-sm text-gray-700 disabled:opacity-40">Anterior</button>
            <button (click)="goToPage(currentPage() + 1)" [disabled]="currentPage() >= totalPages()" class="px-3 py-1.5 rounded-md border border-gray-300 text-sm text-gray-700 disabled:opacity-40">Siguiente</button>
          </div>
        </div>
      </ng-container>
    </div>

    <!-- Quote Modal -->
    <div *ngIf="isQuoteModalOpen" class="fixed inset-0 z-[108] overflow-y-auto" aria-modal="true" role="dialog">
      <div class="flex min-h-screen items-center justify-center p-4 text-center sm:p-0">
        <div class="fixed inset-0 transition-opacity" style="background-color: rgba(0, 0, 0, 0.5);" (click)="closeQuoteModal()"></div>
        <div class="relative transform overflow-hidden rounded-lg bg-white text-left shadow-xl transition-all w-full sm:my-8 sm:w-full sm:max-w-5xl">
          <div class="bg-white px-4 pt-5 pb-4 sm:p-6">
            <div class="flex justify-between items-start gap-4 mb-5">
              <div>
                <h3 class="text-lg font-medium text-gray-900">{{ editingQuotationId ? 'Editar cotización N° ' + editingQuotationNumero : 'Generar cotización' }}</h3>
                <p class="text-sm text-gray-600 mt-1">Agrega los productos y cantidades que deseas incluir en una sola cotización.</p>
              </div>
              <button (click)="closeQuoteModal()" class="text-gray-400 hover:text-gray-500">
                <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div class="lg:col-span-1 rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
                <div>
                  <div class="text-xs font-semibold uppercase tracking-wider text-gray-500">Ítems</div>
                  <div class="text-lg font-bold text-gray-900 mt-1">{{ quoteItems().length }}</div>
                </div>
                <div>
                  <div class="text-xs font-semibold uppercase tracking-wider text-gray-500">Total cotizado</div>
                  <div class="text-lg font-bold text-gray-900 mt-1">S/. {{ quoteTotal() }}</div>
                </div>
                <div class="text-xs text-gray-500 leading-relaxed">
                  Esta cotización es informativa. No crea pedido ni descuenta stock.
                </div>
              </div>

              <div class="lg:col-span-2 space-y-4">
                <div>
                  <label class="block text-sm font-medium text-gray-700 mb-1">Agregar producto</label>
                  <div class="relative">
                    <input
                      type="text"
                      [ngModel]="quoteProductSearch()"
                      (ngModelChange)="quoteProductSearch.set($event)"
                      (focus)="openProductDropdown()"
                      (blur)="closeProductDropdown()"
                      placeholder="Buscar y seleccionar producto por nombre o SKU..."
                      autocomplete="off"
                      class="w-full rounded-md border border-gray-300 p-2 pr-8 text-sm bg-white"
                    >
                    <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">▾</span>

                    <div
                      *ngIf="isProductDropdownOpen"
                      class="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border border-gray-200 bg-white shadow-lg"
                    >
                      <button
                        type="button"
                        *ngFor="let product of filteredAvailableQuoteProducts()"
                        (mousedown)="$event.preventDefault()"
                        (click)="selectQuoteProduct(product)"
                        class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-indigo-50"
                      >
                        <span class="text-gray-800">
                          {{ product.nombre }}
                          <span class="text-xs text-gray-400" *ngIf="product.codigo_sku">· {{ product.codigo_sku }}</span>
                        </span>
                        <span class="text-gray-500 whitespace-nowrap">S/. {{ product.precio }}</span>
                      </button>
                      <div *ngIf="filteredAvailableQuoteProducts().length === 0" class="px-3 py-2 text-sm text-gray-500">
                        No se encontraron productos.
                      </div>
                    </div>
                  </div>
                </div>

                <div *ngIf="quoteItems().length > 0" class="overflow-x-auto rounded-md border border-gray-200">
                  <table class="min-w-full text-sm">
                    <thead class="bg-gray-50">
                      <tr>
                        <th class="px-3 py-2 text-left font-medium text-gray-500">Producto</th>
                        <th class="px-3 py-2 text-center font-medium text-gray-500">Cantidad</th>
                        <th class="px-3 py-2 text-right font-medium text-gray-500">P. Unit.</th>
                        <th class="px-3 py-2 text-right font-medium text-gray-500">Subtotal</th>
                        <th class="px-3 py-2"></th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-200">
                      <tr *ngFor="let line of quoteItems(); let i = index">
                        <td class="px-3 py-2">
                          <div class="font-medium text-gray-900">{{ line.product.nombre }}</div>
                          <div class="text-xs text-gray-500">{{ line.product.codigo_sku || 'Sin SKU' }}</div>
                        </td>
                        <td class="px-3 py-2 text-center">
                          <input
                            type="number"
                            min="1"
                            [ngModel]="line.quantity"
                            (ngModelChange)="setQuoteItemQuantity(i, $event)"
                            class="w-20 rounded-md border border-gray-300 p-1 text-sm text-center"
                          >
                        </td>
                        <td class="px-3 py-2 text-right">S/. {{ resolveQuoteUnitPrice(line.product, line.quantity) }}</td>
                        <td class="px-3 py-2 text-right font-semibold">S/. {{ quoteLineTotal(line) }}</td>
                        <td class="px-3 py-2 text-right">
                          <button type="button" (click)="removeQuoteItem(i)" class="text-red-500 hover:text-red-700" title="Quitar">
                            <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div *ngIf="quoteItems().length === 0" class="rounded-md border border-dashed border-gray-300 p-4 text-center text-sm text-gray-500">
                  Agrega al menos un producto a la cotización.
                </div>

                <div>
                  <label class="block text-sm font-medium text-gray-700 mb-1">Cliente</label>
                  <select
                    [ngModel]="quoteCustomerSelection"
                    (ngModelChange)="onQuoteCustomerChange($event)"
                    class="w-full rounded-md border border-gray-300 p-2 text-sm bg-white"
                  >
                    <option value="occasional">Cliente ocasional</option>
                    <option *ngFor="let user of quoteUsers()" [value]="user.id_usuario">
                      {{ formatQuoteUserLabel(user) }}
                    </option>
                  </select>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">Nombre cliente</label>
                    <input
                      type="text"
                      [(ngModel)]="quoteForm.customer_name"
                      [disabled]="quoteCustomerSelection !== 'occasional'"
                      class="w-full rounded-md border border-gray-300 p-2 text-sm disabled:bg-gray-100"
                    >
                  </div>
                  <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">Correo</label>
                    <input
                      type="email"
                      [(ngModel)]="quoteForm.customer_email"
                      [disabled]="quoteCustomerSelection !== 'occasional'"
                      class="w-full rounded-md border border-gray-300 p-2 text-sm disabled:bg-gray-100"
                    >
                  </div>
                  <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
                    <input
                      type="text"
                      [(ngModel)]="quoteForm.customer_phone"
                      [disabled]="quoteCustomerSelection !== 'occasional'"
                      class="w-full rounded-md border border-gray-300 p-2 text-sm disabled:bg-gray-100"
                    >
                  </div>
                  <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">Dirección</label>
                    <input
                      type="text"
                      [(ngModel)]="quoteForm.customer_address"
                      [disabled]="quoteCustomerSelection !== 'occasional'"
                      class="w-full rounded-md border border-gray-300 p-2 text-sm disabled:bg-gray-100"
                    >
                  </div>
                  <div class="md:col-span-2">
                    <label class="block text-sm font-medium text-gray-700 mb-1">Observaciones</label>
                    <textarea rows="3" [(ngModel)]="quoteForm.notes" class="w-full rounded-md border border-gray-300 p-2 text-sm" placeholder="Observaciones internas o comerciales para esta cotización"></textarea>
                  </div>
                </div>

                <div class="rounded-md border border-indigo-100 bg-indigo-50 p-3 text-sm text-indigo-900">
                  Por defecto queda seleccionado <span class="font-semibold">Cliente ocasional</span>. Si eliges un cliente registrado, el PDF toma automáticamente sus datos guardados.
                </div>
              </div>
            </div>
          </div>
          <div class="bg-gray-50 px-4 py-3 sm:px-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
            <button type="button" (click)="closeQuoteModal()" class="inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50">
              Cancelar
            </button>
            <button type="button" (click)="downloadQuotationPdf()" [disabled]="isGeneratingQuote || quoteItems().length === 0" class="inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-amber-600 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50">
              {{ isGeneratingQuote ? 'Generando PDF...' : (editingQuotationId ? 'Guardar y descargar PDF' : 'Generar y descargar PDF') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class QuotationListComponent {
  private quotationsService = inject(QuotationsService);
  private productsService = inject(ProductsService);
  private usersService = inject(UsersService);
  private toastService = inject(ToastService);

  quotations = signal<Quotation[]>([]);
  isLoading = signal(false);
  currentPage = signal(1);
  totalPages = signal(1);
  total = signal(0);
  itemsPerPage = 10;

  searchTerm = signal('');
  startDate = signal('');
  endDate = signal('');
  estadoFilter = signal('');

  expandedId = signal<number | null>(null);
  downloadingId = signal<number | null>(null);
  deletingId = signal<number | null>(null);

  // Quote creation state
  products = signal<Product[]>([]);
  isQuoteModalOpen = false;
  isGeneratingQuote = false;
  quoteItems = signal<QuoteLine[]>([]);
  isProductDropdownOpen = false;
  availableQuoteProducts = computed(() => {
    const used = new Set(this.quoteItems().map(line => line.product.id_producto));
    return this.products().filter(product => !used.has(product.id_producto));
  });
  quoteProductSearch = signal('');
  filteredAvailableQuoteProducts = computed(() => {
    const term = this.quoteProductSearch().trim().toLowerCase();
    const base = this.availableQuoteProducts();
    if (!term) return base;
    return base.filter(product => {
      const name = String(product.nombre || '').toLowerCase();
      const sku = String(product.codigo_sku || '').toLowerCase();
      return name.includes(term) || sku.includes(term);
    });
  });
  editingQuotationId: number | null = null;
  editingQuotationNumero: number | null = null;
  quoteTotal = computed(() =>
    Number(this.quoteItems().reduce((acc, line) => acc + this.resolveQuoteUnitPrice(line.product, line.quantity) * line.quantity, 0).toFixed(2))
  );
  quoteUsers = signal<User[]>([]);
  hasLoadedQuoteUsers = false;
  quoteCustomerSelection = 'occasional';
  quoteForm: ProductQuotationRequest = {
    customer_type: 'occasional',
    customer_name: 'Cliente ocasional',
    customer_email: '',
    customer_phone: '',
    customer_address: '',
    items: [],
    notes: ''
  };

  constructor() {
    this.loadQuotations();
    this.loadProducts();
  }

  loadQuotations() {
    this.isLoading.set(true);
    this.quotationsService.getAll({
      page: this.currentPage(),
      limit: this.itemsPerPage,
      search: this.searchTerm(),
      startDate: this.startDate(),
      endDate: this.endDate(),
      estado: this.estadoFilter()
    }).subscribe({
      next: (response) => {
        this.quotations.set(response.quotations || []);
        this.total.set(response.total || 0);
        this.totalPages.set(response.totalPages || 1);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error(err);
        this.isLoading.set(false);
        this.quotations.set([]);
        this.toastService.show('No se pudieron cargar las cotizaciones', 'error');
      }
    });
  }

  loadProducts() {
    this.productsService.getAll({ page: 1, limit: 1000 }).subscribe({
      next: (res: any) => {
        const list = Array.isArray(res?.products) ? res.products : (Array.isArray(res) ? res : []);
        this.products.set(list);
      },
      error: (err) => {
        console.error(err);
        this.products.set([]);
      }
    });
  }

  loadQuoteUsers() {
    this.usersService.getUsers().subscribe({
      next: (users) => {
        const filteredUsers = (users || []).filter(user => {
          const roleName = String(user.role?.nombre || '').toLowerCase();
          return user.estado === 'activo' && !['admin', 'trabajador', 'supervisor'].includes(roleName);
        });

        this.quoteUsers.set(filteredUsers);
        this.hasLoadedQuoteUsers = true;
      },
      error: (err) => {
        console.error(err);
        this.quoteUsers.set([]);
        this.toastService.show('No se pudieron cargar los clientes para cotización', 'error');
      }
    });
  }

  openQuoteModal() {
    this.quoteItems.set([]);
    this.quoteProductSearch.set('');
    this.isProductDropdownOpen = false;
    this.editingQuotationId = null;
    this.editingQuotationNumero = null;
    this.isQuoteModalOpen = true;
    this.quoteCustomerSelection = 'occasional';
    this.quoteForm = {
      customer_type: 'occasional',
      customer_name: 'Cliente ocasional',
      customer_email: '',
      customer_phone: '',
      customer_address: '',
      items: [],
      notes: ''
    };

    if (!this.hasLoadedQuoteUsers) {
      this.loadQuoteUsers();
    }
  }

  editQuotation(quotation: Quotation) {
    this.quoteItems.set(this.mapQuotationItemsToLines(quotation));
    this.quoteProductSearch.set('');
    this.isProductDropdownOpen = false;
    this.editingQuotationId = quotation.id_cotizacion;
    this.editingQuotationNumero = quotation.numero;

    const isRegistered = quotation.cliente_tipo === 'registered' && !!quotation.usuario_id;
    this.quoteCustomerSelection = isRegistered ? String(quotation.usuario_id) : 'occasional';
    this.quoteForm = {
      customer_type: isRegistered ? 'registered' : 'occasional',
      user_id: isRegistered ? Number(quotation.usuario_id) : undefined,
      customer_name: quotation.cliente_nombre || 'Cliente ocasional',
      customer_email: quotation.cliente_email || '',
      customer_phone: quotation.cliente_telefono || '',
      customer_address: quotation.cliente_direccion || '',
      items: [],
      notes: quotation.notas || ''
    };

    this.isQuoteModalOpen = true;

    if (!this.hasLoadedQuoteUsers) {
      this.loadQuoteUsers();
    }
  }

  private mapQuotationItemsToLines(quotation: Quotation): QuoteLine[] {
    return (quotation.items || []).map(item => {
      const fullProduct = this.products().find(product => product.id_producto === item.producto_id);
      const product = fullProduct || ({
        id_producto: item.producto_id,
        nombre: item.product?.nombre || 'Producto',
        codigo_sku: item.product?.codigo_sku || '',
        precio: Number(item.precio_unitario || 0)
      } as Product);

      return { product, quantity: Number(item.cantidad || 1) };
    });
  }

  closeQuoteModal() {
    this.isQuoteModalOpen = false;
    this.isGeneratingQuote = false;
    this.quoteItems.set([]);
    this.isProductDropdownOpen = false;
    this.quoteCustomerSelection = 'occasional';
    this.editingQuotationId = null;
    this.editingQuotationNumero = null;
    this.quoteProductSearch.set('');
  }

  openProductDropdown() {
    this.isProductDropdownOpen = true;
  }

  closeProductDropdown() {
    this.isProductDropdownOpen = false;
  }

  selectQuoteProduct(product: Product) {
    if (!this.quoteItems().some(line => line.product.id_producto === product.id_producto)) {
      this.quoteItems.update(lines => [...lines, { product, quantity: 1 }]);
    }
    this.quoteProductSearch.set('');
    this.isProductDropdownOpen = false;
  }

  removeQuoteItem(index: number) {
    this.quoteItems.update(lines => lines.filter((_, position) => position !== index));
  }

  setQuoteItemQuantity(index: number, value: number | string) {
    const parsed = Math.max(1, Number.parseInt(String(value), 10) || 1);
    this.quoteItems.update(lines => lines.map((line, position) => (
      position === index ? { ...line, quantity: parsed } : line
    )));
  }

  resolveQuoteUnitPrice(product: Product, quantity: number): number {
    const basePrice = Number(product.precio || 0);
    const tiers = Array.isArray(product.precios_volumen) ? product.precios_volumen : [];

    if (tiers.length > 0) {
      const matchingTier = [...tiers]
        .filter(tier => Number.isFinite(Number(tier?.min)) && Number.isFinite(Number(tier?.precio)))
        .sort((a, b) => Number(b.min) - Number(a.min))
        .find(tier => quantity >= Number(tier.min));

      if (matchingTier) {
        return Number(matchingTier.precio);
      }
    }

    return Number.isFinite(basePrice) ? basePrice : 0;
  }

  quoteLineTotal(line: QuoteLine): number {
    return Number((this.resolveQuoteUnitPrice(line.product, line.quantity) * line.quantity).toFixed(2));
  }

  formatQuoteUserLabel(user: User): string {
    const fullName = `${user.nombre || ''} ${user.apellidos || ''}`.trim();
    return fullName ? `${fullName} · ${user.email}` : user.email;
  }

  onQuoteCustomerChange(value: string | number) {
    const normalizedValue = String(value);
    this.quoteCustomerSelection = normalizedValue;

    if (normalizedValue === 'occasional') {
      this.quoteForm = {
        ...this.quoteForm,
        customer_type: 'occasional',
        user_id: undefined,
        customer_name: 'Cliente ocasional',
        customer_email: '',
        customer_phone: '',
        customer_address: ''
      };
      return;
    }

    const selectedUser = this.quoteUsers().find(user => String(user.id_usuario) === normalizedValue);
    if (!selectedUser) {
      return;
    }

    this.quoteForm = {
      ...this.quoteForm,
      customer_type: 'registered',
      user_id: selectedUser.id_usuario,
      customer_name: `${selectedUser.nombre || ''} ${selectedUser.apellidos || ''}`.trim() || selectedUser.email,
      customer_email: selectedUser.email || '',
      customer_phone: selectedUser.telefono || '',
      customer_address: selectedUser.direccion || ''
    };
  }

  downloadQuotationPdf() {
    const items = this.quoteItems()
      .filter(line => line.product.id_producto !== undefined)
      .map(line => ({
        product_id: line.product.id_producto as number,
        quantity: Number(line.quantity)
      }));

    if (items.length === 0) {
      this.toastService.show('Agrega al menos un producto a la cotización', 'error');
      return;
    }

    if (items.some(item => !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      this.toastService.show('Cada producto debe tener una cantidad mayor a cero', 'error');
      return;
    }

    const payload: ProductQuotationRequest = {
      customer_type: this.quoteCustomerSelection === 'occasional' ? 'occasional' : 'registered',
      items,
      notes: this.quoteForm.notes || ''
    };

    if (payload.customer_type === 'registered') {
      if (!this.quoteForm.user_id) {
        this.toastService.show('Selecciona un cliente registrado para continuar', 'error');
        return;
      }
      payload.user_id = this.quoteForm.user_id;
    } else {
      payload.customer_name = (this.quoteForm.customer_name || '').trim() || 'Cliente ocasional';
      payload.customer_email = (this.quoteForm.customer_email || '').trim();
      payload.customer_phone = (this.quoteForm.customer_phone || '').trim();
      payload.customer_address = (this.quoteForm.customer_address || '').trim();
    }

    const isEditing = this.editingQuotationId !== null;
    this.isGeneratingQuote = true;
    const request$ = isEditing
      ? this.quotationsService.update(this.editingQuotationId as number, payload)
      : this.quotationsService.create(payload);
    request$.subscribe({
      next: (quotation) => {
        this.quotationsService.downloadPDF(quotation.id_cotizacion).subscribe({
          next: (blob) => {
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `Cotizacion-${quotation.numero}.pdf`;
            link.click();
            window.URL.revokeObjectURL(url);
            this.isGeneratingQuote = false;
            this.toastService.show(`Cotización N° ${quotation.numero} ${isEditing ? 'actualizada' : 'generada'} correctamente`, 'success');
            this.closeQuoteModal();
            this.currentPage.set(1);
            this.loadQuotations();
          },
          error: (err) => {
            console.error(err);
            this.isGeneratingQuote = false;
            this.toastService.show(`Cotización N° ${quotation.numero} guardada, pero no se pudo descargar el PDF`, 'error');
            this.closeQuoteModal();
            this.currentPage.set(1);
            this.loadQuotations();
          }
        });
      },
      error: (err) => {
        console.error(err);
        this.isGeneratingQuote = false;
        const message = err?.error?.message || 'No se pudo generar la cotización';
        this.toastService.show(message, 'error');
      }
    });
  }

  applyFilters() {
    this.currentPage.set(1);
    this.loadQuotations();
  }

  clearFilters() {
    this.searchTerm.set('');
    this.startDate.set('');
    this.endDate.set('');
    this.estadoFilter.set('');
    this.currentPage.set(1);
    this.loadQuotations();
  }

  goToPage(page: number) {
    if (page < 1 || page > this.totalPages()) return;
    this.currentPage.set(page);
    this.loadQuotations();
  }

  toggleExpand(id: number) {
    this.expandedId.update(current => (current === id ? null : id));
  }

  downloadPdf(quotation: Quotation) {
    this.downloadingId.set(quotation.id_cotizacion);
    this.quotationsService.downloadPDF(quotation.id_cotizacion).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Cotizacion-${quotation.numero}.pdf`;
        link.click();
        window.URL.revokeObjectURL(url);
        this.downloadingId.set(null);
      },
      error: (err) => {
        console.error(err);
        this.downloadingId.set(null);
        this.toastService.show('No se pudo descargar el PDF de la cotización', 'error');
      }
    });
  }

  removeQuotation(quotation: Quotation) {
    if (!confirm(`¿Eliminar la cotización N° ${quotation.numero}? Esta acción no se puede deshacer.`)) {
      return;
    }
    this.deletingId.set(quotation.id_cotizacion);
    this.quotationsService.delete(quotation.id_cotizacion).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.toastService.show(`Cotización N° ${quotation.numero} eliminada`, 'success');
        this.loadQuotations();
      },
      error: (err) => {
        console.error(err);
        this.deletingId.set(null);
        this.toastService.show('No se pudo eliminar la cotización', 'error');
      }
    });
  }

  totalUnits(quotation: Quotation): number {
    return (quotation.items || []).reduce((acc, item) => acc + Number(item.cantidad || 0), 0);
  }

  formatMoney(value: string | number): string {
    return Number(value || 0).toFixed(2);
  }

  formatDate(value?: string): string {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('es-PE');
  }
}
