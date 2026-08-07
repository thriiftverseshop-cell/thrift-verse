import FaqAccordion from './FaqAccordion'

interface FaqBlockProps {
  heading?: string
  faqs: Array<{ question: string; answer: string }>
  /** 'accordion' compacts under a product grid; 'prose' shows all answers open. */
  variant?: 'prose' | 'accordion'
}

/**
 * Question-headed FAQ section. Both variants keep every answer in the rendered
 * HTML - see FaqAccordion for why that is non-negotiable with FAQPage schema.
 */
export default function FaqBlock({
  heading = 'Frequently asked questions',
  faqs,
  variant = 'prose',
}: FaqBlockProps) {
  if (faqs.length === 0) return null

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <h2
        className={`font-heading text-primary text-2xl font-bold tracking-tight sm:text-3xl ${
          variant === 'accordion' ? 'mx-auto max-w-3xl text-center' : ''
        }`}
      >
        {heading}
      </h2>

      {variant === 'accordion' ? (
        <div className="mt-7 sm:mt-9">
          <FaqAccordion faqs={faqs} />
        </div>
      ) : (
        <div className="mt-7 grid gap-6 sm:mt-9 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-8">
          {faqs.map((faq) => (
            <div key={faq.question} className="max-w-prose">
              <h3 className="font-heading text-primary text-base font-bold sm:text-lg">
                {faq.question}
              </h3>
              <p className="text-primary/75 mt-2 font-sans text-sm leading-relaxed sm:text-[15px]">
                {faq.answer}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
