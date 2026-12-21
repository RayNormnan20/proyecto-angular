export interface QuotationItemProduct {
  id_producto: number;
  nombre: string;
  codigo_sku?: string | null;
  precio?: number;
}

export interface QuotationItem {
  id_detalle_cotizacion?: number;
  cotizacion_id?: number;
  producto_id: number;
  cantidad: number;
  precio_unitario: string | number;
  subtotal: string | number;
  product?: QuotationItemProduct;
}

export interface Quotation {
  id_cotizacion: number;
  numero: number;
  cliente_tipo: 'occasional' | 'registered';
  usuario_id?: number | null;
  cliente_nombre: string;
  cliente_email?: string | null;
  cliente_telefono?: string | null;
  cliente_direccion?: string | null;
  total: string | number;
  notas?: string | null;
  generado_por?: string | null;
  estado: 'emitida' | 'anulada';
  createdAt?: string;
  updatedAt?: string;
  items?: QuotationItem[];
  user?: {
    id_usuario: number;
    nombre: string;
    email: string;
  } | null;
}

export interface QuotationListResponse {
  total: number;
  totalPages: number;
  currentPage: number;
  quotations: Quotation[];
}
