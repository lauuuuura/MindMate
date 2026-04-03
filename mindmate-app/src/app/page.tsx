'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Settings, PlusSquare, Send, RefreshCw } from 'lucide-react'
import {
  loadUserData,
  saveUserData,
  clearUserData,
  isFirstVisit,
  mergeProfile,
  type Message,
  type UserData,
} from '@/lib/storage'
import { buildSystemPrompt } from '@/lib/prompts'
import { MessageBubble, TypingIndicator } from '@/components/MessageBubble'
import { DataPanel } from '@/components/DataPanel'

const MAX_INPUT = 500
const MAX_TURNS = 30

export default function ChatPage() {
  const router = useRouter()
  const [userData, setUserData] = useState<UserData | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [showTyping, setShowTyping] = useState(false)
  const [showPanel, setShowPanel] = useState(false)
  const [showNewConvoConfirm, setShowNewConvoConfirm] = useState(false)
  const [isArchiving, setIsArchiving] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [lastFailedMessages, setLastFailedMessages] = useState<Message[] | null>(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const messagesRef = useRef<Message[]>([])
  messagesRef.current = messages
  // Guard against React StrictMode double-invoke in development
  const welcomeFiredRef = useRef(false)

  // ── Init: redirect to onboarding if first visit ─────────────────────────────
  useEffect(() => {
    if (welcomeFiredRef.current) return
    welcomeFiredRef.current = true

    if (isFirstVisit()) {
      router.replace('/onboarding')
      return
    }
    const data = loadUserData()
    setUserData(data)

    // Build initial welcome message
    const systemPrompt = buildSystemPrompt(data)
    const hasHistory = data && Object.keys(data.topicArchives).length > 0
    const welcomePrompt = hasHistory
      ? `请用一句温柔的话欢迎${data!.profile.nickname}回来，自然地提及你们聊过的内容，保持简短。`
      : data
        ? `请用一句温柔的话向${data.profile.nickname}打招呼，询问今天有什么想聊的，保持简短。`
        : '请用一句温柔的话欢迎用户，询问今天有什么想聊的，保持简短。'

    fetchWelcomeMessage(systemPrompt, welcomePrompt)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Auto scroll ──────────────────────────────────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, showTyping])

  // ── beforeunload: beacon archive ────────────────────────────────────────────
  useEffect(() => {
    function handleUnload() {
      const currentMessages = messagesRef.current
      if (currentMessages.length < 2) return
      const payload = JSON.stringify({
        messages: currentMessages,
        existingUserData: loadUserData(),
      })
      // Only send if within sendBeacon size limit (~64KB)
      if (payload.length < 60000) {
        navigator.sendBeacon('/api/archive', new Blob([payload], { type: 'application/json' }))
      }
    }
    window.addEventListener('beforeunload', handleUnload)
    return () => window.removeEventListener('beforeunload', handleUnload)
  }, [])

  // ── Welcome message (non-interactive, first AI greeting) ─────────────────────
  async function fetchWelcomeMessage(systemPrompt: string, userPrompt: string) {
    setShowTyping(true)
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: userPrompt }],
          systemPrompt,
        }),
      })
      if (!response.ok) throw new Error('API error')

      const welcomeMsg: Message = { role: 'assistant', content: '' }
      setMessages([welcomeMsg])
      setShowTyping(false)
      setIsStreaming(true)

      await streamResponse(response, 0)
    } catch {
      setShowTyping(false)
      setMessages([{ role: 'assistant', content: '你好，很高兴见到你。今天有什么想聊的吗？' }])
    }
  }

  // ── Stream response into messages[index] ─────────────────────────────────────
  async function streamResponse(response: Response, messageIndex: number) {
    const reader = response.body!.getReader()
    // stream: true is required so multi-byte UTF-8 chars spanning chunk boundaries decode correctly
    const decoder = new TextDecoder('utf-8', { fatal: false })

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        // Pass `stream: true` so the decoder buffers incomplete multi-byte sequences
        const chunk = decoder.decode(value, { stream: true })
        setMessages((prev) => {
          const updated = [...prev]
          updated[messageIndex] = {
            ...updated[messageIndex],
            content: (updated[messageIndex]?.content ?? '') + chunk,
          }
          return updated
        })
      }
      // Flush the decoder's internal buffer on stream end
      const remainder = decoder.decode()
      if (remainder) {
        setMessages((prev) => {
          const updated = [...prev]
          updated[messageIndex] = {
            ...updated[messageIndex],
            content: (updated[messageIndex]?.content ?? '') + remainder,
          }
          return updated
        })
      }
    } catch {
      setMessages((prev) => {
        const updated = [...prev]
        if (updated[messageIndex]) {
          updated[messageIndex] = { ...updated[messageIndex], interrupted: true }
        }
        return updated
      })
    } finally {
      setIsStreaming(false)
    }
  }

  // ── Send message ──────────────────────────────────────────────────────────────
  const sendMessage = useCallback(async (overrideMessages?: Message[]) => {
    const content = input.trim()
    if (!content && !overrideMessages) return
    if (isStreaming) return
    if (!overrideMessages && input.length > MAX_INPUT) return

    setApiError(null)
    setLastFailedMessages(null)

    const userMsg: Message = { role: 'user', content: content || '' }
    const currentMessages = overrideMessages ?? [...messages, userMsg]

    if (!overrideMessages) {
      setInput('')
      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
      }
      setMessages(currentMessages)
    }

    // Enforce turn limit
    const turnCount = currentMessages.filter((m) => m.role === 'user').length
    if (turnCount > MAX_TURNS) {
      const limitMsg: Message = {
        role: 'assistant',
        content: '我们已经聊了很久了，你想继续还是先休息一下？',
      }
      setMessages([...currentMessages, limitMsg])
      return
    }

    setShowTyping(true)
    abortControllerRef.current = new AbortController()

    try {
      const systemPrompt = buildSystemPrompt(userData)
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: currentMessages, systemPrompt }),
        signal: abortControllerRef.current.signal,
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const aiMsg: Message = { role: 'assistant', content: '' }
      const updatedMessages = [...currentMessages, aiMsg]
      setMessages(updatedMessages)
      setShowTyping(false)
      setIsStreaming(true)

      await streamResponse(response, updatedMessages.length - 1)
    } catch (err: unknown) {
      setShowTyping(false)
      setIsStreaming(false)
      if (err instanceof Error && err.name === 'AbortError') return

      setLastFailedMessages(currentMessages)
      setApiError('网络不太稳定，请稍后再试')
    }
  }, [input, messages, isStreaming, userData])

  // ── Retry last failed request ─────────────────────────────────────────────────
  function handleRetry() {
    if (!lastFailedMessages) return
    setApiError(null)
    sendMessage(lastFailedMessages)
  }

  // ── New conversation ──────────────────────────────────────────────────────────
  async function handleNewConversation() {
    setShowNewConvoConfirm(false)
    setIsArchiving(true)

    try {
      const currentMessages = messagesRef.current
      if (currentMessages.length >= 2) {
        const response = await fetch('/api/archive', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: currentMessages,
            existingUserData: loadUserData(),
          }),
        })

        if (response.ok) {
          const result = await response.json()
          if (result.hasValue) {
            const existing = loadUserData()!
            const mergedArchives = { ...existing.topicArchives, ...result.updatedArchives }
            const mergedProfile = mergeProfile(existing.profile, result.updatedProfile ?? {})
            const updated: UserData = {
              profile: mergedProfile,
              topicArchives: mergedArchives,
            }
            saveUserData(updated)
            setUserData(updated)
          }
        }
      }
    } catch (err) {
      console.error('[archive] failed:', err)
    } finally {
      setIsArchiving(false)
    }

    // Clear and show fresh welcome
    setMessages([])
    setInput('')
    setApiError(null)

    const freshData = loadUserData()
    const systemPrompt = buildSystemPrompt(freshData)
    const welcomePrompt = freshData
      ? `请用一句温柔的话欢迎${freshData.profile.nickname}开始新的对话，保持简短。`
      : '请用一句温柔的话欢迎用户开始新的对话，保持简短。'

    fetchWelcomeMessage(systemPrompt, welcomePrompt)
  }

  // ── Clear all data ────────────────────────────────────────────────────────────
  function handleClearData() {
    clearUserData()
    setShowPanel(false)
    router.replace('/onboarding')
  }

  // ── Input auto-resize ─────────────────────────────────────────────────────────
  function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value)
    const el = e.target
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const inputOverLimit = input.length > MAX_INPUT
  const canSend = input.trim().length > 0 && !isStreaming && !inputOverLimit && !isArchiving

  return (
    <div className="flex flex-col" style={{ backgroundColor: '#FAF7F4', position: 'fixed', top: 0, left: 0, width: '100%', height: '100%' }}>

      {/* ── Top bar ── */}
      <header className="flex-shrink-0 flex items-center justify-between px-4 py-3 border-b overflow-hidden"
        style={{ backgroundColor: '#FFFFFF', borderColor: '#F0E4E8', boxShadow: '0 1px 8px rgba(139, 94, 106, 0.06)' }}>
        <h1 className="text-lg font-serif font-medium" style={{ color: '#3D2A30' }}>MindMate</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPanel(true)}
            className="p-2 rounded-lg transition-colors"
            style={{ color: '#A08890' }}
            onMouseEnter={(e) => { e.currentTarget.style.color = '#3D2A30' }}
            onMouseLeave={(e) => { e.currentTarget.style.color = '#A08890' }}
            aria-label="数据管理"
          >
            <Settings size={20} />
          </button>
          <button
            onClick={() => setShowNewConvoConfirm(true)}
            disabled={isArchiving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all"
            style={{
              backgroundColor: '#FFF0F3',
              color: '#8B5E6A',
              opacity: isArchiving ? 0.5 : 1,
            }}
            onMouseEnter={(e) => { if (!isArchiving) e.currentTarget.style.backgroundColor = '#F8E0E6' }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#FFF0F3' }}
          >
            <PlusSquare size={16} />
            {isArchiving ? '归档中…' : '新对话'}
          </button>
        </div>
      </header>

      {/* ── New conversation confirm dialog ── */}
      {showNewConvoConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-6"
          style={{ backgroundColor: 'rgba(61, 42, 48, 0.4)' }}>
          <div className="w-full max-w-xs rounded-2xl p-6"
            style={{ backgroundColor: '#FFFFFF', boxShadow: '0 4px 32px rgba(139, 94, 106, 0.2)' }}>
            <h3 className="text-base font-medium mb-2" style={{ color: '#3D2A30' }}>开始新对话？</h3>
            <p className="text-sm mb-6" style={{ color: '#A08890' }}>
              当前对话内容会被自动保存。
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowNewConvoConfirm(false)}
                className="flex-1 py-2.5 rounded-xl text-sm"
                style={{ backgroundColor: '#FAF7F4', color: '#3D2A30' }}>
                取消
              </button>
              <button
                onClick={handleNewConversation}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium"
                style={{ backgroundColor: '#C8A0A8', color: '#FFFFFF' }}>
                确定
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Messages area ── */}
      <main className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-4 py-6">
          {messages.map((msg, i) => (
            <MessageBubble
              key={i}
              message={msg}
              isStreaming={isStreaming && i === messages.length - 1 && msg.role === 'assistant'}
            />
          ))}

          {showTyping && <TypingIndicator />}

          {/* API error */}
          {apiError && (
            <div className="flex justify-center mb-4">
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm"
                style={{ backgroundColor: '#FFF0F3', border: '1px solid #C8A0A8' }}>
                <span style={{ color: '#8B5E6A' }}>{apiError}</span>
                <button
                  onClick={handleRetry}
                  className="flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg transition-colors"
                  style={{ backgroundColor: '#C8A0A8', color: '#FFFFFF' }}>
                  <RefreshCw size={12} />
                  重试
                </button>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* ── Input area ── */}
      <footer className="flex-shrink-0 border-t px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]"
        style={{ backgroundColor: '#FFFFFF', borderColor: '#F0E4E8' }}>
        <div className="max-w-2xl mx-auto">
          {/* Textarea and button in the same flex row — no wrapper div around textarea */}
          <div className="flex items-center gap-3">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="有什么想说的…"
              rows={1}
              className="flex-1 resize-none appearance-none px-4 py-3 rounded-xl outline-none transition-all"
              style={{
                backgroundColor: '#FAF7F4',
                color: '#3D2A30',
                border: '1.5px solid #E8D8DC',
                lineHeight: 1.6,
                fontSize: '16px',
                maxHeight: '120px',
                overflow: 'hidden',
                fontFamily: "'Noto Sans SC', sans-serif",
                display: 'block',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = '#C8A0A8'
                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(200, 160, 168, 0.15)'
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = '#E8D8DC'
                e.currentTarget.style.boxShadow = 'none'
              }}
            />

            <button
              onClick={() => sendMessage()}
              disabled={!canSend}
              className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-all"
              style={{
                backgroundColor: canSend ? '#C8A0A8' : '#F0E4E8',
                color: canSend ? '#FFFFFF' : '#C8A0A8',
              }}
              onMouseEnter={(e) => { if (canSend) e.currentTarget.style.backgroundColor = '#8B5E6A' }}
              onMouseLeave={(e) => { if (canSend) e.currentTarget.style.backgroundColor = '#C8A0A8' }}
              aria-label="发送"
            >
              <Send size={16} />
            </button>
          </div>

          {/* Character count — outside the flex row so it doesn't affect button alignment */}
          {input.length > 450 && (
            <div className="flex justify-end mt-1">
              <span className="text-xs" style={{ color: inputOverLimit ? '#8B5E6A' : '#A08890' }}>
                {input.length}/{MAX_INPUT}
                {inputOverLimit && ' — 超出字数限制'}
              </span>
            </div>
          )}
        </div>
      </footer>

      {/* ── Data panel ── */}
      {showPanel && (
        <DataPanel
          userData={userData}
          onClose={() => setShowPanel(false)}
          onClearData={handleClearData}
        />
      )}
    </div>
  )
}
