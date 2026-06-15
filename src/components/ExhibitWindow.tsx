import React, { useState, useMemo, useRef } from 'react'
import { useStore } from '../store'
import { ipcInvoke } from '../electronApi'
import type { Exhibit } from '../types'

const ExhibitWindow: React.FC = () => {
  const {
    currentExhibitionId,
    selectedExhibitId,
    getCurrentExhibition,
    setSelectedExhibit,
    addExhibit,
    updateExhibit,
    deleteExhibit,
  } = useStore()

  const [searchKeyword, setSearchKeyword] = useState('')
  const [activeTab, setActiveTab] = useState<'zh' | 'en'>('zh')
  const [isPlaying, setIsPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)

  const currentExhibition = getCurrentExhibition()
  const exhibits = currentExhibition?.exhibits || []
  const selectedExhibit = exhibits.find((e) => e.id === selectedExhibitId) || null

  const halls = useMemo(() => {
    const hallSet = new Set(exhibits.map((e) => e.hall))
    return Array.from(hallSet).sort()
  }, [exhibits])

  const filteredExhibits = useMemo(() => {
    if (!searchKeyword.trim()) return exhibits
    const keyword = searchKeyword.toLowerCase()
    return exhibits.filter(
      (e) =>
        e.title.toLowerCase().includes(keyword) ||
        e.code.toLowerCase().includes(keyword) ||
        e.description.toLowerCase().includes(keyword)
    )
  }, [exhibits, searchKeyword])

  const groupedExhibits = useMemo(() => {
    const groups: Record<string, Exhibit[]> = {}
    filteredExhibits.forEach((exhibit) => {
      const hall = exhibit.hall || '未分配'
      if (!groups[hall]) {
        groups[hall] = []
      }
      groups[hall].push(exhibit)
    })
    return groups
  }, [filteredExhibits])

  const handleAddExhibit = () => {
    if (!currentExhibitionId) return
    addExhibit(currentExhibitionId)
  }

  const handleDeleteExhibit = () => {
    if (!currentExhibitionId || !selectedExhibitId) return
    if (confirm('确定要删除这个展品吗？')) {
      deleteExhibit(currentExhibitionId, selectedExhibitId)
    }
  }

  const handleUpdateExhibit = (updates: Partial<Exhibit>) => {
    if (!currentExhibitionId || !selectedExhibitId) return
    updateExhibit(currentExhibitionId, selectedExhibitId, updates)
  }

  const handleSelectCoverImage = async () => {
    const result = await ipcInvoke('select-image')
    if (result.success && result.dataUrl) {
      handleUpdateExhibit({ coverImage: result.dataUrl })
    }
  }

  const handleSelectAudio = async () => {
    const result = await ipcInvoke('select-audio')
    if (result.success && result.dataUrl) {
      handleUpdateExhibit({
        audioFile: result.dataUrl,
        audioFileName: result.fileName,
      })
    }
  }

  const handlePlayAudio = () => {
    if (!audioRef.current || !selectedExhibit?.audioFile) return
    if (isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
    } else {
      audioRef.current.play()
      setIsPlaying(true)
    }
  }

  const handleScriptChange = (lang: 'zh' | 'en', value: string) => {
    const scripts = { ...selectedExhibit?.scripts }
    scripts[lang] = value
    handleUpdateExhibit({ scripts })
  }

  const handleSave = async () => {
    if (!currentExhibition) {
      alert('请先选择一个展览')
      return
    }
    const result = await ipcInvoke('save-exhibition', currentExhibition)
    if (result.success) {
      alert(`展览已保存到：${result.path}`)
    }
  }

  return (
    <div className="exhibit-window">
      <div className="exhibit-sidebar">
        <div className="exhibit-sidebar-header">
          <h3>展品列表</h3>
          <button className="btn btn-primary btn-sm" onClick={handleAddExhibit}>
            + 添加
          </button>
        </div>

        <div className="search-box">
          <input
            type="text"
            className="search-input"
            placeholder="搜索展品编号、标题..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
          />
        </div>

        <div className="exhibit-list">
          {Object.keys(groupedExhibits).length === 0 ? (
            <div className="empty-state">
              <p>还没有展品</p>
              <p className="hint">点击上方按钮添加第一个展品</p>
            </div>
          ) : (
            Object.entries(groupedExhibits).map(([hall, hallExhibits]) => (
              <div key={hall} className="hall-group">
                <div className="hall-title">
                  <span className="hall-icon">🏛️</span>
                  <span className="hall-name">{hall}</span>
                  <span className="hall-count">({hallExhibits.length})</span>
                </div>
                <div className="hall-exhibits">
                  {hallExhibits.map((exhibit) => (
                    <div
                      key={exhibit.id}
                      className={`exhibit-item ${selectedExhibitId === exhibit.id ? 'active' : ''}`}
                      onClick={() => setSelectedExhibit(exhibit.id)}
                    >
                      {exhibit.coverImage && (
                        <div
                          className="exhibit-thumb"
                          style={{ backgroundImage: `url(${exhibit.coverImage})` }}
                        />
                      )}
                      <div className="exhibit-item-info">
                        <div className="exhibit-item-title">
                          {exhibit.title || '未命名展品'}
                          {exhibit.isKeyExhibit && <span className="key-badge">★</span>}
                        </div>
                        {exhibit.code && (
                          <div className="exhibit-item-code">#{exhibit.code}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="exhibit-sidebar-footer">
          <div className="stats">
            <div className="stat-item">
              <span className="stat-label">展品总数</span>
              <span className="stat-value">{exhibits.length}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">展厅数</span>
              <span className="stat-value">{halls.length}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="exhibit-editor">
        {!selectedExhibit ? (
          <div className="editor-empty">
            <div className="empty-icon">🖼️</div>
            <p>请从左侧选择一个展品进行编辑</p>
            <p className="hint">或点击"添加"按钮创建新展品</p>
          </div>
        ) : (
          <div className="editor-content">
            <div className="editor-header">
              <h2>编辑展品</h2>
              <div className="editor-actions">
                <button className="btn btn-danger" onClick={handleDeleteExhibit}>
                  🗑️ 删除
                </button>
                <button className="btn btn-primary" onClick={handleSave}>
                  💾 保存
                </button>
              </div>
            </div>

            <div className="editor-body">
              <div className="form-section">
                <h3 className="section-title">基础信息</h3>
                <div className="form-row">
                  <div className="form-group">
                    <label>展品编号</label>
                    <input
                      type="text"
                      className="form-input"
                      value={selectedExhibit.code}
                      onChange={(e) => handleUpdateExhibit({ code: e.target.value })}
                      placeholder="例如：EX001"
                    />
                  </div>
                  <div className="form-group">
                    <label>所属展厅</label>
                    <select
                      className="form-select"
                      value={selectedExhibit.hall}
                      onChange={(e) => handleUpdateExhibit({ hall: e.target.value })}
                    >
                      <option value="未分配">未分配</option>
                      {halls
                        .filter((h) => h !== '未分配')
                        .map((hall) => (
                          <option key={hall} value={hall}>
                            {hall}
                          </option>
                        ))}
                      <option value="__new__">+ 新建展厅...</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label>展品标题</label>
                  <input
                    type="text"
                    className="form-input"
                    value={selectedExhibit.title}
                    onChange={(e) => handleUpdateExhibit({ title: e.target.value })}
                    placeholder="请输入展品标题"
                  />
                </div>

                <div className="form-group">
                  <label>展品简介</label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    value={selectedExhibit.description}
                    onChange={(e) => handleUpdateExhibit({ description: e.target.value })}
                    placeholder="请输入展品简介"
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>停留时长（分钟）</label>
                    <input
                      type="number"
                      className="form-input"
                      min={1}
                      max={60}
                      value={selectedExhibit.duration}
                      onChange={(e) =>
                        handleUpdateExhibit({ duration: parseInt(e.target.value) || 1 })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        className="form-checkbox"
                        checked={selectedExhibit.isKeyExhibit}
                        onChange={(e) =>
                          handleUpdateExhibit({ isKeyExhibit: e.target.checked })
                        }
                      />
                      <span>设为重点展品</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="form-section">
                <h3 className="section-title">封面图</h3>
                <div className="cover-image-section">
                  {selectedExhibit.coverImage ? (
                    <div className="cover-image-preview">
                      <img
                        src={selectedExhibit.coverImage}
                        alt="封面图预览"
                        className="cover-image"
                      />
                      <button
                        className="btn btn-secondary btn-sm cover-image-btn"
                        onClick={handleSelectCoverImage}
                      >
                        更换封面
                      </button>
                    </div>
                  ) : (
                    <div className="cover-image-placeholder">
                      <div className="placeholder-icon">📷</div>
                      <p>暂无封面图</p>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={handleSelectCoverImage}
                      >
                        选择封面图
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="form-section">
                <h3 className="section-title">讲解词</h3>
                <div className="tabs">
                  <button
                    className={`tab-btn ${activeTab === 'zh' ? 'active' : ''}`}
                    onClick={() => setActiveTab('zh')}
                  >
                    🇨🇳 中文
                  </button>
                  <button
                    className={`tab-btn ${activeTab === 'en' ? 'active' : ''}`}
                    onClick={() => setActiveTab('en')}
                  >
                    🇬🇧 English
                  </button>
                </div>
                <div className="tab-content">
                  {activeTab === 'zh' && (
                    <textarea
                      className="form-textarea"
                      rows={6}
                      value={selectedExhibit.scripts.zh || ''}
                      onChange={(e) => handleScriptChange('zh', e.target.value)}
                      placeholder="请输入中文讲解词..."
                    />
                  )}
                  {activeTab === 'en' && (
                    <textarea
                      className="form-textarea"
                      rows={6}
                      value={selectedExhibit.scripts.en || ''}
                      onChange={(e) => handleScriptChange('en', e.target.value)}
                      placeholder="Please enter English narration..."
                    />
                  )}
                </div>
              </div>

              <div className="form-section">
                <h3 className="section-title">儿童版讲解</h3>
                <textarea
                  className="form-textarea"
                  rows={4}
                  value={selectedExhibit.childrenScript || ''}
                  onChange={(e) =>
                    handleUpdateExhibit({ childrenScript: e.target.value })
                  }
                  placeholder="请输入适合儿童的简化版讲解词..."
                />
              </div>

              {selectedExhibit.isKeyExhibit && (
                <div className="form-section">
                  <h3 className="section-title">
                    <span className="key-icon">★</span>
                    延伸故事（重点展品）
                  </h3>
                  <textarea
                    className="form-textarea"
                    rows={5}
                    value={selectedExhibit.extendedStory || ''}
                    onChange={(e) =>
                      handleUpdateExhibit({ extendedStory: e.target.value })
                    }
                    placeholder="请输入重点展品的延伸故事、背景知识等..."
                  />
                </div>
              )}

              <div className="form-section">
                <h3 className="section-title">音频文件</h3>
                <div className="audio-section">
                  {selectedExhibit.audioFile ? (
                    <div className="audio-player">
                      <audio
                        ref={audioRef}
                        src={selectedExhibit.audioFile}
                        onEnded={() => setIsPlaying(false)}
                      />
                      <div className="audio-info">
                        <span className="audio-icon">🎵</span>
                        <span className="audio-name">
                          {selectedExhibit.audioFileName || '已上传音频'}
                        </span>
                      </div>
                      <div className="audio-controls">
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={handlePlayAudio}
                        >
                          {isPlaying ? '⏸️ 暂停' : '▶️ 播放'}
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={handleSelectAudio}
                        >
                          更换音频
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="audio-placeholder">
                      <div className="placeholder-icon">🎵</div>
                      <p>暂无音频文件</p>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={handleSelectAudio}
                      >
                        选择音频文件
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default ExhibitWindow
