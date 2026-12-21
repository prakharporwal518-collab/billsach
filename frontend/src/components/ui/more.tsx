import type { ReactNode } from "react"
import { ChevronDownIcon } from "lucide-react"
import { cn } from "cn"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

/** "Show more" disclosure used across BillSach: a full-width tap target with a turning chevron. */
export function More({ label, children, className, triggerClassName, defaultOpen }: {
  label: ReactNode; children: ReactNode; className?: string; triggerClassName?: string; defaultOpen?: boolean
}) {
  return <Collapsible className={cn("group/more", className)} defaultOpen={defaultOpen}>
    <CollapsibleTrigger className={cn("flex w-full items-center gap-2 text-left cursor-pointer min-h-11", triggerClassName)}>
      <span className="flex-1">{label}</span>
      <ChevronDownIcon aria-hidden className="size-5 shrink-0 transition-transform group-data-[state=open]/more:rotate-180" />
    </CollapsibleTrigger>
    <CollapsibleContent className="data-open:animate-in data-open:fade-in-0">{children}</CollapsibleContent>
  </Collapsible>
}
