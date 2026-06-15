import React from 'react'
import { useStore } from '../store'
import { ipcInvoke } from '../electronApi'
import type { WindowType } from '../types'

const Header: React.FC = () => {
  const {
    currentWindow,
    setCurrentWindow,
    getCurrentExhibition,
  } = useStore()

  const currentExhibition = getCurrentExhibition()

  const windows: { key: WindowType; label: string; icon: string }[] = [
    { key: 'overview', label: '展览总览', icon: '📋' },
    { key: 'exhibit', label: '展品编辑', icon: '🖼️' },
    { key: 'route', label: '路线编排', icon: '🗺️' },
    { key: 'preview', label: '试听发布', icon: '🎧' },
  ]

  const handleSave = async () => {
    const exhibition = getCurrentExhibition()
    if (!exhibition) {
      alert('请先选择一个展览')
      return
    }
    const result = await ipcInvoke('save-exhibition', exhibition)
    if (result.success) {
      alert(`展览已保存到：${result.path}`)
    }
  }

  const handleLoad = async () => {
    const result = await ipcInvoke('load-exhibition')
    if (result.success && result.data) {
      useStore.getState().loadExhibition(result.data)
      alert('展览加载成功')
    }
  }

  return (
    <header className="header">
      <div className="header-left">
        <div className="logo">🏛️ 博物馆导览制作工具</div>
        {currentExhibition && (
          <div className="current-exhibition">
            当前展览：<strong>{currentExhibition.name}</strong>
          </div>
        )}
      </div>

      <nav className="window-tabs">
        {windows.map((w) => (
          <button
            key={w.key}
            className={`window-tab ${currentWindow === w.key ? 'active' : ''}`}
            onClick={() => setCurrentWindow(w.key)}
          >
            <span className="tab-icon">{w.icon}</span>
            <span className="tab-label">{w.label}</span>
          </button>
        ))}
      </nav>

      <div className="header-right">
        <button className="btn btn-secondary" onClick={handleLoad}>
          📂 加载
        </button>
        <button className="btn btn-primary" onClick={handleSave}>
          💾 保存
        </button>
      </div>
    </header>
  )
}

export default Header
