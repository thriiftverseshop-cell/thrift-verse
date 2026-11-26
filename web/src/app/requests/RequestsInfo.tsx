import { ChevronDown, MessageCircle, PenLine, ShieldCheck, Tag } from 'lucide-react'

const BUYER_STEPS = [
  {
    icon: PenLine,
    title: 'Tell us what you want',
    body: "Describe the item, set a budget and say how soon you need it. It takes a minute and you don't need an account.",
  },
  {
    icon: Tag,
    title: 'Sellers make offers',
    body: 'Verified sellers who have the item offer their own listings. Thriftverse checks every offer first.',
  },
  {
    icon: MessageCircle,
    title: 'We message you on WhatsApp',
    body: 'Good matches come to you with a link to the listing. Pick the one you like, or pass on the rest.',
  },
] as const

const FAQS = [
  {
    q: 'What is this page?',
    a: "It's where you ask for something you can't find. You describe the item and your budget, and sellers who have it offer their listings. Other shoppers' posts show up on this page too, so sellers can see what people want.",
  },
  {
    q: 'Do I need an account to post?',
    a: 'No. You give your name and WhatsApp number, and an email if you like. We use WhatsApp to send you offers.',
  },
  {
    q: 'Who can see my details?',
    a: 'This page shows your first name, what you want, your budget and your city. Your WhatsApp number and email are never shown to sellers or visitors. Thriftverse stays between you and the seller.',
  },
  {
    q: 'How do I make an offer as a seller?',
    a: 'Tap "Make an offer" on a post. You need the Thriftverse app: list the matching item, copy the listing link with Share, and paste it in the offer form. Each seller can make one offer per post, with up to three items in it.',
  },
  {
    q: 'What happens after a seller makes an offer?',
    a: 'Thriftverse reviews it to make sure it really fits what was asked for. Offers that pass are sent to the buyer on WhatsApp with a link to the listing. The buyer decides, and the seller never gets their contact details.',
  },
  {
    q: 'How long does a post stay up?',
    a: 'It depends on how soon you need the item: from 7 days for "as soon as possible" up to 45 days for "no rush". Before it ends we ask if you are still looking, and you can renew it twice.',
  },
  {
    q: 'I found what I wanted. Can I take my post down?',
    a: 'Yes. The message we send you on WhatsApp has a private link where you can close or renew your post at any time.',
  },
  {
    q: "Why hasn't my post shown up?",
    a: 'Posts normally appear within a minute. If yours looks like spam or shares phone numbers or links in the description, we hold it back until someone has checked it.',
  },
] as const

/** What this board is, how it works, and the questions people ask before posting. */
export default function RequestsInfo() {
  return (
    <>
      <section aria-labelledby="how-requests-work" className="mt-16">
        <h2 id="how-requests-work" className="text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
          How it works
        </h2>
        <p className="text-muted mt-1.5 max-w-2xl text-[15px]">
          Can&apos;t find it on Thriftverse? Ask for it. Sellers come to you with matching pieces, and we check each
          one before it reaches you.
        </p>

        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {BUYER_STEPS.map((step, i) => {
            const Icon = step.icon
            return (
              <li key={step.title} className="border-border bg-surface rounded-3xl border p-5">
                <span className="bg-primary text-surface flex h-10 w-10 items-center justify-center rounded-full">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden />
                </span>
                <p className="text-muted mt-4 text-xs font-semibold tracking-wide uppercase">Step {i + 1}</p>
                <h3 className="mt-0.5 text-base font-bold tracking-tight">{step.title}</h3>
                <p className="text-muted mt-1.5 text-sm leading-relaxed">{step.body}</p>
              </li>
            )
          })}
        </ol>

        <p className="bg-tint-sage mt-4 flex items-start gap-3 rounded-3xl px-5 py-4 text-sm leading-relaxed">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={2} aria-hidden />
          <span>
            <b>Your contact details stay private.</b> Sellers only see what you&apos;re looking for. Thriftverse passes
            on offers, and you decide what to do with them.
          </span>
        </p>
      </section>

      <section aria-labelledby="requests-faq" className="mt-16">
        <h2 id="requests-faq" className="text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
          Questions, answered
        </h2>
        <div className="mt-6 max-w-3xl space-y-3">
          {FAQS.map((item) => (
            <details key={item.q} className="group border-border bg-surface overflow-hidden rounded-2xl border">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 text-left [&::-webkit-details-marker]:hidden">
                <h3 className="text-primary text-base font-semibold">{item.q}</h3>
                <ChevronDown
                  aria-hidden
                  className="text-secondary h-5 w-5 shrink-0 transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="text-primary/70 border-border mx-4 mb-4 border-t pt-3 text-[15px] leading-relaxed">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>
    </>
  )
}
