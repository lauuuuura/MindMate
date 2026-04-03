'use client'

import type { Message } from '@/lib/storage'

interface MessageBubbleProps {
  message: Message
  isStreaming?: boolean
}

export function MessageBubble({ message, isStreaming }: MessageBubbleProps) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      {!isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center mr-3 mt-1"
          style={{ backgroundColor: '#FFF0F3', border: '1px solid #C8A0A8' }}>
          <span className="text-sm">🌸</span>
        </div>
      )}

      <div className="max-w-[75%] md:max-w-[65%]">
        <div
          className="px-4 py-3 rounded-2xl text-sm leading-relaxed"
          style={{
            backgroundColor: isUser ? '#FFFFFF' : '#FFF0F3',
            color: '#3D2A30',
            boxShadow: '0 2px 16px rgba(139, 94, 106, 0.08)',
            borderRadius: isUser ? '18px 4px 18px 18px' : '4px 18px 18px 18px',
            fontFamily: isUser ? undefined : "'Noto Serif SC', serif",
            lineHeight: 1.8,
          }}
        >
          {message.content}
          {isStreaming && !message.interrupted && (
            <span className="stream-cursor" />
          )}
        </div>

        {message.interrupted && (
          <p className="mt-1 text-xs" style={{ color: '#A08890' }}>
            回复中断
          </p>
        )}
      </div>
    </div>
  )
}

export function TypingIndicator() {
  return (
    <div className="flex justify-start mb-4">
      <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center mr-3"
        style={{ backgroundColor: '#FFF0F3', border: '1px solid #C8A0A8' }}>
        <span className="text-sm">🌸</span>
      </div>
      <div className="px-4 py-3 rounded-2xl flex items-center gap-1"
        style={{
          backgroundColor: '#FFF0F3',
          boxShadow: '0 2px 16px rgba(139, 94, 106, 0.08)',
          borderRadius: '4px 18px 18px 18px',
        }}>
        <span className="typing-dot w-1.5 h-1.5 rounded-full inline-block" style={{ backgroundColor: '#C8A0A8' }} />
        <span className="typing-dot w-1.5 h-1.5 rounded-full inline-block" style={{ backgroundColor: '#C8A0A8' }} />
        <span className="typing-dot w-1.5 h-1.5 rounded-full inline-block" style={{ backgroundColor: '#C8A0A8' }} />
      </div>
    </div>
  )
}
