'use client'

import { useState } from 'react'
import { X, ChevronDown, ChevronRight, Download, Trash2 } from 'lucide-react'
import type { UserData } from '@/lib/storage'

interface DataPanelProps {
  userData: UserData | null
  onClose: () => void
  onClearData: () => void
}

export function DataPanel({ userData, onClose, onClearData }: DataPanelProps) {
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set())
  const [showClearConfirm, setShowClearConfirm] = useState(false)

  function toggleTopic(key: string) {
    setExpandedTopics((prev) => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  function handleExport() {
    if (!userData) return
    const json = JSON.stringify(userData, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'mindmate-data.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  function handleClear() {
    if (!showClearConfirm) {
      setShowClearConfirm(true)
      return
    }
    onClearData()
  }

  const profile = userData?.profile
  const ei = profile?.extractedInfo
  const topicKeys = userData ? Object.keys(userData.topicArchives) : []

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40"
        style={{ backgroundColor: 'rgba(61, 42, 48, 0.3)' }}
        onClick={onClose}
      />

      {/* Panel */}
      <aside
        className="fixed right-0 top-0 h-full w-full max-w-sm z-50 flex flex-col"
        style={{
          backgroundColor: '#FAF7F4',
          boxShadow: '-4px 0 32px rgba(139, 94, 106, 0.15)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b"
          style={{ borderColor: '#F0E4E8' }}>
          <h2 className="text-base font-medium" style={{ color: '#3D2A30' }}>我的数据</h2>
          <button onClick={onClose} className="p-1 rounded-lg transition-colors"
            style={{ color: '#A08890' }}
            onMouseEnter={(e) => { e.currentTarget.style.color = '#3D2A30' }}
            onMouseLeave={(e) => { e.currentTarget.style.color = '#A08890' }}>
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
          {!userData ? (
            <div className="text-center py-12">
              <p className="text-sm" style={{ color: '#A08890' }}>暂无数据记录</p>
              <p className="text-xs mt-2" style={{ color: '#A08890' }}>开始对话后，梅梅会慢慢了解你</p>
            </div>
          ) : (
            <>
              {/* Profile section */}
              <section>
                <h3 className="text-xs font-medium uppercase tracking-wide mb-3" style={{ color: '#A08890' }}>
                  梅梅了解到的信息
                </h3>
                <div className="rounded-xl p-4 space-y-2"
                  style={{ backgroundColor: '#FFFFFF', boxShadow: '0 2px 16px rgba(139, 94, 106, 0.08)' }}>
                  <ProfileRow label="昵称" value={profile?.nickname} />
                  <ProfileRow label="性别" value={ei?.gender} />
                  <ProfileRow label="年龄段" value={ei?.ageRange} />
                  <ProfileRow label="职业" value={ei?.occupation} />
                  {ei?.importantPeople && Object.keys(ei.importantPeople).length > 0 && (
                    <div>
                      <span className="text-xs" style={{ color: '#A08890' }}>重要关系人</span>
                      <div className="mt-1 space-y-1">
                        {Object.entries(ei.importantPeople).map(([person, desc]) => (
                          <div key={person} className="text-sm" style={{ color: '#3D2A30' }}>
                            <span className="font-medium">{person}</span>
                            <span style={{ color: '#A08890' }}>：{desc}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {ei?.preferences?.length ? (
                    <ProfileRow label="偏好" value={ei.preferences.join('、')} />
                  ) : null}
                  {ei?.taboos?.length ? (
                    <ProfileRow label="禁忌" value={ei.taboos.join('、')} />
                  ) : null}
                </div>
              </section>

              {/* Topics section */}
              {topicKeys.length > 0 && (
                <section>
                  <h3 className="text-xs font-medium uppercase tracking-wide mb-3" style={{ color: '#A08890' }}>
                    话题档案
                  </h3>
                  <div className="space-y-2">
                    {topicKeys.map((key) => {
                      const archive = userData.topicArchives[key]
                      const isExpanded = expandedTopics.has(key)
                      return (
                        <div key={key} className="rounded-xl overflow-hidden"
                          style={{ backgroundColor: '#FFFFFF', boxShadow: '0 2px 16px rgba(139, 94, 106, 0.08)' }}>
                          <button
                            onClick={() => toggleTopic(key)}
                            className="w-full flex items-center justify-between px-4 py-3 text-left transition-colors"
                            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#FFF0F3' }}
                            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent' }}
                          >
                            <div>
                              <span className="text-sm font-medium" style={{ color: '#3D2A30' }}>{key}</span>
                              <span className="ml-2 text-xs px-2 py-0.5 rounded-full"
                                style={{ backgroundColor: '#FFF0F3', color: '#8B5E6A' }}>
                                {archive.currentStage}
                              </span>
                            </div>
                            {isExpanded ? <ChevronDown size={16} style={{ color: '#A08890' }} /> : <ChevronRight size={16} style={{ color: '#A08890' }} />}
                          </button>
                          {isExpanded && (
                            <div className="px-4 pb-4 space-y-2 text-sm border-t"
                              style={{ borderColor: '#F0E4E8' }}>
                              <div className="pt-3">
                                <p className="text-xs mb-1" style={{ color: '#A08890' }}>摘要</p>
                                <p style={{ color: '#3D2A30', lineHeight: 1.7 }}>{archive.summary}</p>
                              </div>
                              {archive.keyEvents.length > 0 && (
                                <div>
                                  <p className="text-xs mb-1" style={{ color: '#A08890' }}>关键事件</p>
                                  <ul className="space-y-1">
                                    {archive.keyEvents.map((ev, i) => (
                                      <li key={i} className="flex items-start gap-1.5" style={{ color: '#3D2A30' }}>
                                        <span style={{ color: '#C8A0A8' }}>·</span>
                                        <span>{ev}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              {archive.emotionPattern && (
                                <div>
                                  <p className="text-xs mb-1" style={{ color: '#A08890' }}>情绪模式</p>
                                  <p style={{ color: '#3D2A30', lineHeight: 1.7 }}>{archive.emotionPattern}</p>
                                </div>
                              )}
                              {archive.unresolved && (
                                <div>
                                  <p className="text-xs mb-1" style={{ color: '#A08890' }}>未解决问题</p>
                                  <p style={{ color: '#3D2A30', lineHeight: 1.7 }}>{archive.unresolved}</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t space-y-3"
          style={{ borderColor: '#F0E4E8' }}>
          {userData && (
            <button
              onClick={handleExport}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium transition-all"
              style={{ backgroundColor: '#FFF0F3', color: '#8B5E6A' }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#F8E0E6' }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#FFF0F3' }}
            >
              <Download size={16} />
              导出数据
            </button>
          )}

          {showClearConfirm ? (
            <div className="rounded-xl p-3" style={{ backgroundColor: '#FFF0F3', border: '1px solid #C8A0A8' }}>
              <p className="text-sm text-center mb-3" style={{ color: '#3D2A30' }}>
                确定清除所有数据吗？此操作不可恢复。
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowClearConfirm(false)}
                  className="flex-1 py-2 rounded-lg text-sm"
                  style={{ backgroundColor: '#FFFFFF', color: '#3D2A30' }}>
                  取消
                </button>
                <button
                  onClick={handleClear}
                  className="flex-1 py-2 rounded-lg text-sm font-medium"
                  style={{ backgroundColor: '#8B5E6A', color: '#FFFFFF' }}>
                  确认清除
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowClearConfirm(true)}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium transition-all"
              style={{ backgroundColor: 'transparent', color: '#A08890', border: '1px solid #F0E4E8' }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#C8A0A8'; e.currentTarget.style.color = '#8B5E6A' }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#F0E4E8'; e.currentTarget.style.color = '#A08890' }}
            >
              <Trash2 size={16} />
              清除所有数据
            </button>
          )}
        </div>
      </aside>
    </>
  )
}

function ProfileRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null
  return (
    <div className="flex justify-between items-start">
      <span className="text-xs flex-shrink-0 mr-3" style={{ color: '#A08890' }}>{label}</span>
      <span className="text-sm text-right" style={{ color: '#3D2A30' }}>{value}</span>
    </div>
  )
}
