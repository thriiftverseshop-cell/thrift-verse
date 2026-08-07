'use client';

import PageLayout from '@/_components/common/PageLayout';
import { FAQ_CATEGORIES } from '@/lib/constants/faqs';
import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';

function FAQItem({ question, answer }: { question: string; answer: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  // The answer is always rendered and hidden with CSS rather than mounted only
  // when open. This page carries FAQPage JSON-LD (see ./layout.tsx), and the
  // previous `{isOpen && ...}` shipped HTML containing every question and none
  // of the answers - a structured-data mismatch, and no crawlable answer text.
  return (
    <div className="border-border bg-surface mb-3 overflow-hidden rounded-lg border">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="hover:bg-surface/80 flex w-full cursor-pointer items-center justify-between gap-4 p-4 text-left transition-colors"
        aria-expanded={isOpen}
        aria-controls={panelId}
      >
        <h3 className="font-heading text-primary text-base font-semibold">
          {question}
        </h3>
        <ChevronDown
          aria-hidden
          className={`text-secondary h-5 w-5 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>
      <div
        id={panelId}
        inert={!isOpen}
        className={`grid transition-all duration-300 ease-out ${
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <p className="text-primary/70 border-border mx-4 mb-4 border-t pt-3 leading-relaxed">
            {answer}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function FAQsPage() {
  return (
    <PageLayout
      title="Frequently Asked Questions"
      description="Find answers to common questions about Thriftverse"
    >
      <div className="pb-16">
        <div className="mx-auto max-w-3xl space-y-12">
          {FAQ_CATEGORIES.map((category, index) => (
            <div key={index}>
              <h2 className="font-heading text-primary mb-4 text-xl font-bold">
                {category.category}
              </h2>
              <div>
                {category.questions.map((faq, faqIndex) => (
                  <FAQItem
                    key={faqIndex}
                    question={faq.question}
                    answer={faq.answer}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Contact CTA */}
        <div className="mx-auto mt-16 max-w-3xl text-center">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            Still have questions?
          </h2>
          <p className="text-primary/70 mb-6">
            Our support team is here to help you succeed on your thrift journey
          </p>
          <Link
            href="/contact"
            className="bg-secondary text-surface hover:bg-secondary/90 inline-flex items-center gap-2 rounded-lg px-6 py-3 font-semibold transition-colors"
          >
            Contact Support
          </Link>
        </div>
      </div>
    </PageLayout>
  );
}
