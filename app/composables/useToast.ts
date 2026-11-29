export type Toast = { id: number; message: string; tone: 'info' | 'success' | 'error' }

/** File de notifications globale (remplace les alert()) */
export function useToast() {
  const toasts = useState<Toast[]>('royal-toasts', () => [])

  function dismiss(id: number) {
    toasts.value = toasts.value.filter(t => t.id !== id)
  }

  function show(message: string, tone: Toast['tone'] = 'info', duration = 4500) {
    const id = Date.now() + Math.random()
    toasts.value = [...toasts.value, { id, message, tone }].slice(-3)
    setTimeout(() => dismiss(id), duration)
  }

  return {
    toasts,
    dismiss,
    show,
    success: (m: string) => show(m, 'success'),
    error: (m: string) => show(m, 'error', 6000)
  }
}
