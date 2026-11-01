"use client"

import * as React from "react"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

export interface FieldProps {
  label?: React.ReactNode
  /** Helper text shown under the control. Replaced by `error` when present. */
  hint?: React.ReactNode
  /** Validation message. Replaces the hint. */
  error?: React.ReactNode
  /** Id applied to the control; generated when omitted. */
  id?: string
  className?: string
  /** Render-prop receives ARIA wiring to spread on `Input` / `Textarea`. */
  children: (control: {
    id: string
    "aria-invalid": boolean | undefined
    "aria-describedby": string | undefined
  }) => React.ReactNode
}

/**
 * Canonical form-field wrapper: label, control, then ONE line of hint that is swapped
 * for the validation error when invalid. Placeholders should show a realistic sample value.
 *
 * <Field label={t('notes')} hint={t('notesHint')} error={errors.notes}>
 *   {(c) => <Textarea {...c} placeholder={t('notesPlaceholder')} />}
 * </Field>
 */
function Field({ label, hint, error, id, className, children }: FieldProps) {
  const autoId = React.useId()
  const controlId = id ?? autoId
  const messageId = `${controlId}-message`
  const message = error ?? hint
  return (
    <div data-slot="field" className={cn("flex flex-col gap-1.5 min-w-0", className)}>
      {label ? <Label htmlFor={controlId}>{label}</Label> : null}
      {children({
        id: controlId,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": message ? messageId : undefined,
      })}
      {message ? (
        <p
          id={messageId}
          role={error ? "alert" : undefined}
          className={cn(
            "text-xs leading-snug",
            error ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {message}
        </p>
      ) : null}
    </div>
  )
}

export { Field }
