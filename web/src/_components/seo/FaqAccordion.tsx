'use client'

import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'

interface FaqAccordionProps {
  faqs: Array<{ question: string; answer: string }>
  /** Expands the first item on load so the section never reads as empty. */
  defaultOpenFirst?: boolean
}

/**
 * Accordion FAQ list.
 *
 * Critical detail: the answers are ALWAYS rendered and hidden with CSS, never
 * conditionally mounted. An accordion is fine for FAQPage structured data -
 * Google's requirement is that a user can reach the content, not that it is
 * expanded by default - but that only holds if the text is actually in the
 * document. `{open && <p>…</p>}` would ship a page whose HTML contains the
 * questions and none of the answers while the JSON-LD claims both, which is
 * exactly the mismatch that invalidates the rich result.
 *
 * The 0fr/1fr grid row is what lets the panel animate to its natural height
 * without ever leaving the DOM.
 */
export default function FaqAccordion({
  faqs,
  defaultOpenFirst = true,
}: FaqAccordionProps) {
  const baseId = useId()
  const [openIndex, setOpenIndex] = useState<number | null>(
    defaultOpenFirst ? 0 : null
  )

  if (faqs.length === 0) return null

  return (
    <div className="mx-auto max-w-3xl">
      {faqs.map((faq, i) => {
        const open = openIndex === i
        const buttonId = `${baseId}-q-${i}`
        const panelId = `${baseId}-a-${i}`

        return (
          <div
            key={faq.question}
            className="border-border/70 bg-surface mb-2.5 overflow-hidden rounded-2xl border transition-colors duration-200"
          >
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex(open ? null : i)}
                className="text-primary hover:bg-secondary/5 flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors sm:px-5 sm:py-4"
              >
                <span className="font-heading text-[15px] font-bold sm:text-base">
                  {faq.question}
                </span>
                <ChevronDown
                  aria-hidden
                  className={`text-secondary h-4.5 w-4.5 shrink-0 transition-transform duration-300 ${
                    open ? 'rotate-180' : ''
                  }`}
                  strokeWidth={2.4}
                />
              </button>
            </h3>

            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              inert={!open}
              className={`grid transition-all duration-300 ease-out ${
                open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <p className="text-primary/75 border-border/50 mx-4 mb-4 border-t pt-3 font-sans text-sm leading-relaxed sm:mx-5 sm:mb-5 sm:text-[15px]">
                  {faq.answer}
                </p>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
