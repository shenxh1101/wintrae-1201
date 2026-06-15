import React, { useState, useRef, useEffect, useCallback } from 'react'
import { useStore } from '../store'
import { ipcInvoke } from '../electronApi'
import type { Exhibit, RouteItem } from '../types'

interface CheckResult {
  type: 'missing-audio' | 'missing-script'
  routeIndex: number
  exhibitId: string
  exhibitTitle: string
  message: string
}

const PreviewWindow: React.FC = () => {
  const {
    getCurrentExhibition,
    isPlaying,
    currentPlayIndex,
    setPlaying,
    setCurrentPlayIndex,
  } = useStore()

  const [showCheckPanel, setShowCheckPanel] = useState(false)
  const [checkResults, setCheckResults] = useState<CheckResult[]>([])
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [previewMode, setPreviewMode] = useState<'timeline' | 'visitor'>('timeline')

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const progressIntervalRef = useRef<number | null>(null)

  const currentExhibition = getCurrentExhibition()

  const routeExhibits = React.useMemo(() => {
    if (!currentExhibition) return []
    return currentExhibition.route
      .filter((r) => r.type === 'exhibit')
      .sort((a, b) => a.order - b.order)
      .map((routeItem) => {
        const exhibit = currentExhibition.exhibits.find(
          (e) => e.id === routeItem.exhibitId
        )
        return { routeItem, exhibit }
      })
      .filter((item): item is { routeItem: RouteItem; exhibit: Exhibit } => item.exhibit !== undefined)
  }, [currentExhibition])

  const totalDuration = React.useMemo(() => {
    return routeExhibits.reduce((sum, item) => sum + (item.exhibit.duration || 0), 0)
  }, [routeExhibits])

  const currentExhibit = routeExhibits[currentPlayIndex]?.exhibit || null

  const getExhibitProgress = useCallback((index: number) => {
    if (!currentExhibit || index < currentPlayIndex) return 100
    if (index > currentPlayIndex) return 0
    if (duration === 0) return 0
    return (currentTime / duration) * 100
  }, [currentPlayIndex, currentTime, duration, currentExhibit])

  const playExhibit = useCallback((index: number) => {
    if (index < 0 || index >= routeExhibits.length) return

    const item = routeExhibits[index]
    setCurrentPlayIndex(index)
    setCurrentTime(0)

    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0

      if (item.exhibit.audioFile) {
        audioRef.current.src = item.exhibit.audioFile
        audioRef.current.play().catch(() => {
          setPlaying(false)
        })
        setPlaying(true)
      } else {
        setPlaying(true)
      }
    }
  }, [routeExhibits, setCurrentPlayIndex, setPlaying])

  const togglePlay = useCallback(() => {
    if (routeExhibits.length === 0) return

    if (isPlaying) {
      if (audioRef.current) {
        audioRef.current.pause()
      }
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current)
      }
      setPlaying(false)
    } else {
      if (!currentExhibit) {
        playExhibit(0)
        return
      }

      if (audioRef.current && currentExhibit.audioFile) {
        audioRef.current.play().catch(() => {
          setPlaying(false)
        })
      }
      setPlaying(true)
    }
  }, [isPlaying, currentExhibit, routeExhibits.length, playExhibit, setPlaying])

  const handleSeek = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value)
    setCurrentTime(newTime)
    if (audioRef.current) {
      audioRef.current.currentTime = newTime
    }
  }, [])

  const handleCardClick = useCallback((index: number) => {
    playExhibit(index)
  }, [playExhibit])

  const runBatchCheck = useCallback(() => {
    if (!currentExhibition) return

    const results: CheckResult[] = []

    routeExhibits.forEach((item, index) => {
      const { exhibit } = item

      if (!exhibit.audioFile) {
        results.push({
          type: 'missing-audio',
          routeIndex: index,
          exhibitId: exhibit.id,
          exhibitTitle: exhibit.title,
          message: `展品「${exhibit.title}」缺少音频文件`,
        })
      }

      const hasScript = Object.values(exhibit.scripts).some((s) => s && s.trim().length > 0)
      if (!hasScript) {
        results.push({
          type: 'missing-script',
          routeIndex: index,
          exhibitId: exhibit.id,
          exhibitTitle: exhibit.title,
          message: `展品「${exhibit.title}」缺少讲解词`,
        })
      }
    })

    setCheckResults(results)
    setShowCheckPanel(true)
  }, [currentExhibition, routeExhibits])

  const handleLocateIssue = useCallback((routeIndex: number) => {
    setPreviewMode('timeline')
    playExhibit(routeIndex)
  }, [playExhibit])

  const handleExport = useCallback(async () => {
    if (!currentExhibition) {
      alert('请先选择一个展览')
      return
    }

    const exportData = {
      exhibitionName: currentExhibition.name,
      exportTime: new Date().toISOString(),
      route: routeExhibits.map((item, index) => ({
        order: index + 1,
        exhibitCode: item.exhibit.code,
        exhibitTitle: item.exhibit.title,
        hall: item.exhibit.hall,
        duration: item.exhibit.duration,
        hasAudio: !!item.exhibit.audioFile,
        audioFileName: item.exhibit.audioFileName || '',
        scripts: item.exhibit.scripts,
        isKeyExhibit: item.exhibit.isKeyExhibit,
      })),
    }

    const result = await ipcInvoke('export-list', exportData)
    if (result.success) {
      alert(`讲解清单已导出到：${result.path}`)
    } else {
      alert('导出失败，请重试')
    }
  }, [currentExhibition, routeExhibits])

  const getAudioStatus = useCallback((exhibit: Exhibit) => {
    if (exhibit.audioFile) {
      return { status: 'normal', label: '正常', icon: '✓' }
    }
    return { status: 'missing', label: '缺失', icon: '!' }
  }, [])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  useEffect(() => {
    if (isPlaying && !currentExhibit?.audioFile) {
      progressIntervalRef.current = window.setInterval(() => {
        setCurrentTime((prev) => {
          const exhibitDuration = currentExhibit?.duration || 0
          if (prev >= exhibitDuration) {
            const nextIndex = currentPlayIndex + 1
            if (nextIndex < routeExhibits.length) {
              playExhibit(nextIndex)
            } else {
              setPlaying(false)
              return 0
            }
            return 0
          }
          return prev + 0.1
        })
      }, 100)
    }

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current)
      }
    }
  }, [isPlaying, currentExhibit, currentPlayIndex, routeExhibits.length, playExhibit, setPlaying])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime)
    }

    const handleLoadedMetadata = () => {
      setDuration(audio.duration || currentExhibit?.duration || 0)
    }

    const handleEnded = () => {
      const nextIndex = currentPlayIndex + 1
      if (nextIndex < routeExhibits.length) {
        playExhibit(nextIndex)
      } else {
        setPlaying(false)
      }
    }

    const handlePlay = () => {
      setPlaying(true)
    }

    const handlePause = () => {
      setPlaying(false)
    }

    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('loadedmetadata', handleLoadedMetadata)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
    }
  }, [currentPlayIndex, routeExhibits.length, playExhibit, setPlaying, currentExhibit])

  useEffect(() => {
    if (currentExhibit) {
      setDuration(currentExhibit.audioFile ? 0 : currentExhibit.duration)
    }
  }, [currentExhibit])

  if (!currentExhibition) {
    return (
      <div className="window preview-window">
        <div className="empty-state">
          <p>请先选择一个展览</p>
        </div>
      </div>
    )
  }

  return (
    <div className="window preview-window">
      <audio ref={audioRef} />

      <div className="preview-toolbar">
        <div className="toolbar-left">
          <button className="btn btn-primary" onClick={togglePlay}>
            {isPlaying ? '⏸️ 暂停' : '▶️ 播放'}
          </button>
          <div className="progress-container">
            <span className="time-label">{formatTime(currentTime)}</span>
            <input
              type="range"
              className="progress-slider"
              min="0"
              max={duration || currentExhibit?.duration || 0}
              step="0.1"
              value={currentTime}
              onChange={handleSeek}
            />
            <span className="time-label">{formatTime(duration || currentExhibit?.duration || 0)}</span>
          </div>
        </div>
        <div className="toolbar-right">
          <button
            className={`btn ${showCheckPanel ? 'btn-primary' : 'btn-secondary'}`}
            onClick={runBatchCheck}
          >
            🔍 批量检查
          </button>
          <button className="btn btn-secondary" onClick={handleExport}>
            📤 导出清单
          </button>
        </div>
      </div>

      <div className="preview-tabs">
        <button
          className={`preview-tab ${previewMode === 'timeline' ? 'active' : ''}`}
          onClick={() => setPreviewMode('timeline')}
        >
          📅 时间轴视图
        </button>
        <button
          className={`preview-tab ${previewMode === 'visitor' ? 'active' : ''}`}
          onClick={() => setPreviewMode('visitor')}
        >
          📱 游客端预览
        </button>
      </div>

      {showCheckPanel && (
        <div className="check-panel">
          <div className="check-panel-header">
            <h3>批量检查结果</h3>
            <button
              className="icon-btn"
              onClick={() => setShowCheckPanel(false)}
            >
              ✕
            </button>
          </div>
          {checkResults.length === 0 ? (
            <div className="check-success">
              <span className="success-icon">✓</span>
              <p>所有展品检查通过，音频和讲解词均已配置完成</p>
            </div>
          ) : (
            <div className="check-results">
              <div className="check-summary">
                发现 <strong>{checkResults.length}</strong> 个问题
              </div>
              <div className="check-list">
                {checkResults.map((result, index) => (
                  <div key={index} className={`check-item ${result.type}`}>
                    <div className="check-item-icon">
                      {result.type === 'missing-audio' ? '🔇' : '📝'}
                    </div>
                    <div className="check-item-content">
                      <div className="check-item-message">{result.message}</div>
                      <div className="check-item-type">
                        {result.type === 'missing-audio' ? '缺失音频' : '缺失讲解词'}
                      </div>
                    </div>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => handleLocateIssue(result.routeIndex)}
                    >
                      定位
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {previewMode === 'timeline' ? (
        <div className="timeline-container">
          <div className="timeline-info">
            <span>共 {routeExhibits.length} 个展品</span>
            <span>总时长 {formatTime(totalDuration * 60)}</span>
          </div>
          <div className="timeline-track">
            {routeExhibits.map((item, index) => {
              const progress = getExhibitProgress(index)
              const audioStatus = getAudioStatus(item.exhibit)
              const isActive = index === currentPlayIndex

              return (
                <div
                  key={item.routeItem.id}
                  className={`timeline-card ${isActive ? 'active' : ''} ${audioStatus.status}`}
                  onClick={() => handleCardClick(index)}
                >
                  <div className="card-progress">
                    <div
                      className="card-progress-bar"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="card-content">
                    <div className="card-header">
                      <span className="card-order">{index + 1}</span>
                      <span className={`card-audio-status status-${audioStatus.status}`}>
                        {audioStatus.icon} {audioStatus.label}
                      </span>
                    </div>
                    <div className="card-cover">
                      {item.exhibit.coverImage ? (
                        <img src={item.exhibit.coverImage} alt={item.exhibit.title} />
                      ) : (
                        <div className="cover-placeholder">🖼️</div>
                      )}
                    </div>
                    <div className="card-title">{item.exhibit.title}</div>
                    <div className="card-duration">
                      {item.exhibit.duration} 分钟
                    </div>
                    {isActive && isPlaying && (
                      <div className="card-playing-indicator">
                        <span className="playing-dot" />
                        <span className="playing-dot" />
                        <span className="playing-dot" />
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="visitor-preview">
          <div className="visitor-device">
            {currentExhibit ? (
              <div className="visitor-content">
                <div className="visitor-cover">
                  {currentExhibit.coverImage ? (
                    <img src={currentExhibit.coverImage} alt={currentExhibit.title} />
                  ) : (
                    <div className="cover-placeholder large">🖼️</div>
                  )}
                </div>
                <div className="visitor-info">
                  <div className="visitor-exhibit-code">{currentExhibit.code}</div>
                  <h2 className="visitor-exhibit-title">{currentExhibit.title}</h2>
                  <div className="visitor-exhibit-hall">📍 {currentExhibit.hall}</div>
                </div>
                <div className="visitor-script">
                  <h4>讲解词</h4>
                  <p>
                    {currentExhibit.scripts.zh ||
                      currentExhibit.scripts.en ||
                      '暂无讲解词'}
                  </p>
                </div>
                <div className="visitor-controls">
                  <button
                    className="visitor-btn"
                    onClick={() => playExhibit(currentPlayIndex - 1)}
                    disabled={currentPlayIndex === 0}
                  >
                    ⏮️ 上一个
                  </button>
                  <button className="visitor-btn primary" onClick={togglePlay}>
                    {isPlaying ? '⏸️ 暂停' : '▶️ 播放'}
                  </button>
                  <button
                    className="visitor-btn"
                    onClick={() => playExhibit(currentPlayIndex + 1)}
                    disabled={currentPlayIndex === routeExhibits.length - 1}
                  >
                    下一个 ⏭️
                  </button>
                </div>
                <div className="visitor-progress">
                  <span>{currentPlayIndex + 1} / {routeExhibits.length}</span>
                  <div className="visitor-progress-bar">
                    <div
                      className="visitor-progress-fill"
                      style={{ width: `${((currentPlayIndex + 1) / routeExhibits.length) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="empty-state">
                <p>没有可预览的展品</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default PreviewWindow
