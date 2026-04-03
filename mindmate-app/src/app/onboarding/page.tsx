'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createInitialUserData, saveUserData } from '@/lib/storage'

export default function OnboardingPage() {
  const router = useRouter()
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = nickname.trim()
    if (!trimmed) {
      setError('请输入你的昵称')
      return
    }
    const userData = createInitialUserData(trimmed)
    saveUserData(userData)
    router.replace('/')
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-12"
      style={{ backgroundColor: '#FAF7F4' }}>

      {/* Decorative plum branch — subtle */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
        <svg
          className="absolute -top-10 -right-10 w-80 h-80 opacity-[0.06]"
          viewBox="0 0 200 200"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M100 180 Q80 140 60 100 Q40 60 80 40 Q120 20 140 60 Q160 100 130 140 Z" stroke="#8B5E6A" strokeWidth="2" fill="none"/>
          <circle cx="80" cy="40" r="8" fill="#C8A0A8"/>
          <circle cx="60" cy="70" r="6" fill="#C8A0A8"/>
          <circle cx="140" cy="60" r="9" fill="#C8A0A8"/>
          <circle cx="130" cy="100" r="7" fill="#C8A0A8"/>
          <circle cx="90" cy="120" r="8" fill="#C8A0A8"/>
        </svg>
      </div>

      <div className="w-full max-w-sm relative">
        {/* Logo */}
        <div className="text-center mb-10">
          <h1 className="text-3xl font-serif font-medium mb-2" style={{ color: '#3D2A30' }}>
            MindMate
          </h1>
          <p className="text-sm" style={{ color: '#A08890' }}>
            你的情绪倾听伙伴
          </p>
        </div>

        {/* Welcome card */}
        <div className="rounded-2xl p-8"
          style={{
            backgroundColor: '#FFFFFF',
            boxShadow: '0 4px 32px rgba(139, 94, 106, 0.12)',
          }}>

          <p className="text-base leading-relaxed mb-6" style={{ color: '#3D2A30', lineHeight: 1.8 }}>
            嗨，欢迎来到 MindMate 🌸
          </p>
          <p className="text-sm leading-relaxed mb-8" style={{ color: '#A08890', lineHeight: 1.8 }}>
            这里是一个安全、私密的空间，你可以随时倾诉心里话。
            梅梅会陪着你，静静地听。
          </p>

          <form onSubmit={handleSubmit}>
            <label className="block text-sm font-medium mb-2" style={{ color: '#3D2A30' }}>
              你想让我怎么称呼你？
            </label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => { setNickname(e.target.value); setError('') }}
              placeholder="输入你的昵称"
              maxLength={20}
              className="w-full px-4 py-3 rounded-xl text-base outline-none transition-all"
              style={{
                backgroundColor: '#FAF7F4',
                color: '#3D2A30',
                border: '1.5px solid #C8A0A8',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = '#8B5E6A'
                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(200, 160, 168, 0.2)'
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = '#C8A0A8'
                e.currentTarget.style.boxShadow = 'none'
              }}
              autoFocus
            />
            {error && (
              <p className="mt-2 text-xs" style={{ color: '#8B5E6A' }}>{error}</p>
            )}

            <button
              type="submit"
              className="w-full mt-6 py-3 rounded-xl text-base font-medium transition-all"
              style={{
                backgroundColor: '#C8A0A8',
                color: '#FFFFFF',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#8B5E6A'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#C8A0A8'
              }}
            >
              开始陪伴
            </button>
          </form>
        </div>

        {/* Disclaimer */}
        <p className="mt-6 text-center text-xs leading-relaxed px-2" style={{ color: '#A08890' }}>
          MindMate 是 AI 情感陪伴工具，不提供专业心理咨询或医疗建议。
          <br />
          如有紧急情况，请联系专业机构或拨打心理援助热线。
        </p>
      </div>
    </main>
  )
}
