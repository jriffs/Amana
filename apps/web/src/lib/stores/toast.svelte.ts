export type ToastKind = 'success' | 'error' | 'info';
export interface ToastData { id: number; kind: ToastKind; message: string; duration: number; }

/** Usage anywhere (client side): `toast.success('Invoice created')`. <ToastHost /> lives once in the root layout. */
class ToastStore {
  items = $state<ToastData[]>([]);
  #n = 0;
  push(kind: ToastKind, message: string, duration = 4500) {
    const id = ++this.#n;
    this.items.push({ id, kind, message, duration });
    return id;
  }
  dismiss(id: number) { this.items = this.items.filter((t) => t.id !== id); }
  success(message: string, duration?: number) { return this.push('success', message, duration); }
  error(message: string, duration?: number) { return this.push('error', message, duration); }
  info(message: string, duration?: number) { return this.push('info', message, duration); }
}
export const toast = new ToastStore();
