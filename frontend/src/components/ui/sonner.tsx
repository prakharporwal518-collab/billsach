import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

// BillSach toasts: light theme only, top-centre so the bottom nav never hides them, 16px text.
const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    theme="light"
    position="top-center"
    className="toaster group"
    icons={{
      success: <CircleCheckIcon className="size-5 text-ok" />,
      info: <InfoIcon className="size-5 text-teal-800" />,
      warning: <TriangleAlertIcon className="size-5 text-high" />,
      error: <OctagonXIcon className="size-5 text-alarm" />,
      loading: <Loader2Icon className="size-5 animate-spin" />,
    }}
    style={
      {
        "--normal-bg": "#fff",
        "--normal-text": "var(--color-ink)",
        "--normal-border": "var(--color-rule)",
        "--border-radius": "0.75rem",
      } as React.CSSProperties
    }
    toastOptions={{ classNames: { toast: "cn-toast !text-base !font-semibold !border-l-4 !border-l-saffron", description: "!text-black/65 !font-normal" } }}
    {...props}
  />
)

export { Toaster }
