'use client';

import { useState, useRef, useEffect } from 'react';
import { ChatMessage as ChatMessageType } from '@/types/search';
import ChatMessage from './ChatMessage';
import ChatInput from './ChatInput';
import ExampleQueries from './ExampleQueries';
import { Loader2 } from 'lucide-react';
import LookingForCard from '@/_components/looking-for/LookingForCard';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';

interface ChatInterfaceProps {
  /** Which page this chat is, for analytics: Thrift Buddy or Smart Search / Ask AI. */
  assistant?: 'smart-search' | 'thrift-buddy';
}

export default function ChatInterface({ assistant = 'smart-search' }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (content: string) => {
    setIsLoading(true);

    // Add user message
    const userMessage: ChatMessageType = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMessage]);

    try {
      // Call AI-powered thrift buddy API
      const response = await fetch('/api/thrift-buddy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: content })
      });

      if (!response.ok) {
        throw new Error('Search failed');
      }

      const data = await response.json();

      // Create assistant response with AI-generated reply and emotion
      const assistantMessage: ChatMessageType = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.reply,
        products: data.products,
        emotion: data.emotion,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
      trackClarity(
        assistant === 'thrift-buddy'
          ? ClarityEvents.THRIFT_BUDDY_USED
          : ClarityEvents.SMART_SEARCH_USED
      );

    } catch (error) {
      console.error('Search error:', error);
      trackClarity(ClarityEvents.ERROR_SHOWN);

      // Add error message
      const errorMessage: ChatMessageType = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'Sorry, something went wrong. Please try again.',
        timestamp: new Date(),
        error: true
      };

      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto p-4 sm:p-6">
          {messages.length === 0 ? (
            <ExampleQueries onQueryClick={handleSendMessage} />
          ) : (
            <div className="space-y-6">
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}

              {isLoading && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                    <Loader2 className="w-5 h-5 text-white animate-spin" />
                  </div>
                  <div className="rounded-2xl px-4 py-2.5 bg-neutral-100">
                    <p className="text-sm text-neutral-600">Thinking...</p>
                  </div>
                </div>
              )}

              {/* Once the buddy has answered, a way out if the answer isn't it. */}
              {!isLoading && messages[messages.length - 1]?.role === 'assistant' && (
                <LookingForCard
                  title="Not what you wanted?"
                  body="Tell sellers exactly what you're after and they'll come to you."
                  initialQuery={[...messages].reverse().find((m) => m.role === 'user')?.content ?? ''}
                />
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input area */}
      <ChatInput onSend={handleSendMessage} isLoading={isLoading} />
    </div>
  );
}
