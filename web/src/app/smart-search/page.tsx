import { Metadata } from 'next';
import ChatInterface from '@/_components/smart-search/ChatInterface';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Smart Search - AI-Powered Product Discovery',
  description: 'Find exactly what you\'re looking for using natural language. Our AI understands your needs and finds the perfect products.',
};

export default function SmartSearchPage() {
  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Header */}
      <header className="bg-white border-b border-neutral-200 px-4 py-3 flex-shrink-0">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-neutral-600 hover:text-secondary transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
            <span className="text-sm sm:text-base">Back to Explore</span>
          </Link>

          <h1 className="text-lg sm:text-xl font-bold text-primary">
            Smart Search
          </h1>

          <div className="w-20" /> {/* Spacer for centering */}
        </div>
      </header>

      {/* Chat Interface */}
      <main className="flex-1 overflow-hidden">
        <ChatInterface />
      </main>
    </div>
  );
}
