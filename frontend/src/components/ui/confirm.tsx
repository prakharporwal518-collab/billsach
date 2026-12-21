import { useState, type ReactNode } from "react"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

/** A button that asks first. Replaces window.confirm with an accessible, bilingual BillSach dialog. */
export function ConfirmButton({ className, children, title, body, confirmLabel, cancelLabel, danger = true, onConfirm, label }: {
  className?: string; children: ReactNode; title: string; body?: string; confirmLabel: string; cancelLabel: string
  danger?: boolean; onConfirm: () => unknown | Promise<unknown>; label?: string
}) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false)
  const go = async () => { setBusy(true); try { await onConfirm() } finally { setBusy(false); setOpen(false) } }
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><button type="button" className={className} aria-label={label}>{children}</button></DialogTrigger>
    <DialogContent>
      <DialogHeader><DialogTitle>{title}</DialogTitle>{body && <DialogDescription>{body}</DialogDescription>}</DialogHeader>
      <DialogFooter>
        <DialogClose asChild><button type="button" className="btn-ghost sm:w-auto w-full">{cancelLabel}</button></DialogClose>
        <button type="button" className={`${danger ? 'btn bg-alarm text-white hover:bg-alarm/90' : 'btn-primary'} sm:w-auto w-full`} disabled={busy} onClick={go}>{confirmLabel}</button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
