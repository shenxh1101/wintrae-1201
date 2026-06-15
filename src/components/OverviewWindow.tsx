import React, { useMemo } from 'react'
import { useStore } from '../store'
import type { Exhibit } from '../types'

const OverviewWindow: React.FC = () => {
  const {
    currentExhibitionId,
    getCurrentExhibition,
    updateExhibition,
    addExhibit,
    setCurrentWindow,
    setSelectedExhibit,
  } = useStore()

  const currentExhibition = getCurrentExhibition()

  const stats = useMemo(() => {
    if (!currentExhibition) return null

    const exhibits = currentExhibition.exhibits
    const route = currentExhibition.route

    const exhibitCount = exhibits.length
    const routeNodeCount = route.length
    const totalDuration = exhibits.reduce((sum, e) => sum + e.duration, 0)

    const routeExhibitIds = route.filter(r => r.type === 'exhibit').map(r => r.exhibitId)
    const inRouteExhibits = exhibits.filter(e => routeExhibitIds.includes(e.id))
    const inRouteDuration = inRouteExhibits.reduce((sum, e) => sum + e.duration, 0)

    let totalChecks = 0
    let completedChecks = 0

    exhibits.forEach(exhibit => {
      totalChecks += 5
      if (exhibit.title && exhibit.title !== '新展品') completedChecks++
      if (exhibit.code) completedChecks++
      if (exhibit.description) completedChecks++
      if (exhibit.scripts.zh || exhibit.scripts.en) completedChecks++
      if (exhibit.audioFile) completedChecks++
    })

    const completionRate = totalChecks > 0 ? Math.round((completedChecks / totalChecks) * 100) : 0

    return {
      exhibitCount,
      routeNodeCount,
      totalDuration,
      inRouteDuration,
      completionRate,
    }
  }, [currentExhibition])

  const hallStats = useMemo(() => {
    if (!currentExhibition) return []

    const hallMap = new Map<string, { exhibits: Exhibit[]; duration: number }>()

    currentExhibition.exhibits.forEach(exhibit => {
      const hall = exhibit.hall || '未分配'
      if (!hallMap.has(hall)) {
        hallMap.set(hall, { exhibits: [], duration: 0 })
      }
      const hallData = hallMap.get(hall)!
      hallData.exhibits.push(exhibit)
      hallData.duration += exhibit.duration
    })

    return Array.from(hallMap.entries())
      .map(([name, data]) => ({
        name,
        count: data.exhibits.length,
        duration: data.duration,
        exhibits: data.exhibits,
      }))
      .sort((a, b) => b.count - a.count)
  }, [currentExhibition])

  const completionChecks = useMemo(() => {
    if (!currentExhibition) return []

    const exhibits = currentExhibition.exhibits

    const missingTitle = exhibits.filter(e => !e.title || e.title === '新展品')
    const missingCode = exhibits.filter(e => !e.code)
    const missingDescription = exhibits.filter(e => !e.description)
    const missingScript = exhibits.filter(e => !e.scripts.zh && !e.scripts.en)
    const missingAudio = exhibits.filter(e => !e.audioFile)
    const missingFromRoute = exhibits.filter(e => !currentExhibition.route.some(r => r.exhibitId === e.id))

    const checks = [
      {
        id: 'title',
        icon: '📝',
        title: '展品标题',
        desc: '所有展品应有清晰的标题',
        missing: missingTitle,
        severity: missingTitle.length === 0 ? 'success' : missingTitle.length <= 3 ? 'warning' : 'danger',
      },
      {
        id: 'code',
        icon: '🔢',
        title: '展品编号',
        desc: '展品编号用于快速识别',
        missing: missingCode,
        severity: missingCode.length === 0 ? 'success' : missingCode.length <= 3 ? 'warning' : 'danger',
      },
      {
        id: 'description',
        icon: '📄',
        title: '展品描述',
        desc: '展品描述提供基础信息',
        missing: missingDescription,
        severity: missingDescription.length === 0 ? 'success' : missingDescription.length <= 3 ? 'warning' : 'danger',
      },
      {
        id: 'script',
        icon: '📖',
        title: '导览文稿',
        desc: '中文或英文导览文稿',
        missing: missingScript,
        severity: missingScript.length === 0 ? 'success' : missingScript.length <= 3 ? 'warning' : 'danger',
      },
      {
        id: 'audio',
        icon: '🎵',
        title: '音频文件',
        desc: '已录制的导览音频',
        missing: missingAudio,
        severity: missingAudio.length === 0 ? 'success' : missingAudio.length <= 3 ? 'warning' : 'danger',
      },
      {
        id: 'route',
        icon: '🗺️',
        title: '路线编排',
        desc: '展品已加入导览路线',
        missing: missingFromRoute,
        severity: missingFromRoute.length === 0 ? 'success' : missingFromRoute.length <= 3 ? 'warning' : 'danger',
      },
    ]

    return checks
  }, [currentExhibition])

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (currentExhibitionId) {
      updateExhibition(currentExhibitionId, { name: e.target.value })
    }
  }

  const handleDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (currentExhibitionId) {
      updateExhibition(currentExhibitionId, { description: e.target.value })
    }
  }

  const handleAddExhibit = () => {
    if (currentExhibitionId) {
      const exhibitId = addExhibit(currentExhibitionId)
      setSelectedExhibit(exhibitId)
      setCurrentWindow('exhibit')
    }
  }

  const handleEditRoute = () => {
    setCurrentWindow('route')
  }

  const handlePreview = () => {
    setCurrentWindow('preview')
  }

  const formatDuration = (minutes: number) => {
    if (minutes < 60) {
      return `${minutes} 分钟`
    }
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return mins > 0 ? `${hours} 小时 ${mins} 分钟` : `${hours} 小时`
  }

  const getProgressColorClass = (rate: number) => {
    if (rate >= 80) return 'success'
    if (rate >= 50) return 'warning'
    return 'danger'
  }

  if (!currentExhibition) {
    return (
      <div className="overview-window">
        <div className="empty-state">
          <p style={{ fontSize: '18px', marginBottom: '8px' }}>👈 请从左侧选择一个展览</p>
          <p className="hint">或者点击"新建"按钮创建新展览</p>
        </div>
      </div>
    )
  }

  return (
    <div className="overview-window">
      <section className="overview-section">
        <div className="overview-section-header">
          <h2 className="overview-section-title">
            <span className="icon">📝</span>
            展览基本信息
          </h2>
          <span style={{ fontSize: '12px', color: '#6b7280' }}>
            更新于 {new Date(currentExhibition.updatedAt).toLocaleString('zh-CN')}
          </span>
        </div>
        <div className="info-edit-section">
          <div className="form-group">
            <label className="form-label">展览名称</label>
            <input
              type="text"
              className="form-input"
              value={currentExhibition.name}
              onChange={handleNameChange}
              placeholder="输入展览名称"
            />
          </div>
          <div className="form-group">
            <label className="form-label">展览描述</label>
            <textarea
              className="form-textarea"
              value={currentExhibition.description}
              onChange={handleDescriptionChange}
              placeholder="输入展览描述，介绍展览主题和特色..."
            />
          </div>
        </div>
      </section>

      <section className="overview-section">
        <div className="overview-section-header">
          <h2 className="overview-section-title">
            <span className="icon">📊</span>
            展览统计
          </h2>
        </div>
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-card-icon">🖼️</div>
            <div className="stat-card-label">展品数量</div>
            <div className="stat-card-value primary">{stats?.exhibitCount || 0}</div>
            <div className="stat-card-subtext">件展品</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-icon">📍</div>
            <div className="stat-card-label">路线节点</div>
            <div className="stat-card-value success">{stats?.routeNodeCount || 0}</div>
            <div className="stat-card-subtext">个节点</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-icon">⏱️</div>
            <div className="stat-card-label">总时长</div>
            <div className="stat-card-value warning">{formatDuration(stats?.totalDuration || 0)}</div>
            <div className="stat-card-subtext">
              路线内 {formatDuration(stats?.inRouteDuration || 0)}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-card-icon">✅</div>
            <div className="stat-card-label">完成度</div>
            <div className={`stat-card-value ${getProgressColorClass(stats?.completionRate || 0)}`}>
              {stats?.completionRate || 0}%
            </div>
            <div className="progress-bar">
              <div
                className={`progress-bar-fill ${getProgressColorClass(stats?.completionRate || 0)}`}
                style={{ width: `${stats?.completionRate || 0}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="overview-section">
        <div className="overview-section-header">
          <h2 className="overview-section-title">
            <span className="icon">⚡</span>
            快速操作
          </h2>
        </div>
        <div className="quick-actions">
          <button className="quick-action-btn" onClick={handleAddExhibit}>
            <div className="quick-action-icon">➕</div>
            <div className="quick-action-text">
              <div className="quick-action-title">添加展品</div>
              <div className="quick-action-desc">创建新的展品条目</div>
            </div>
          </button>
          <button className="quick-action-btn" onClick={handleEditRoute}>
            <div className="quick-action-icon">🗺️</div>
            <div className="quick-action-text">
              <div className="quick-action-title">编辑路线</div>
              <div className="quick-action-desc">编排导览参观顺序</div>
            </div>
          </button>
          <button className="quick-action-btn" onClick={handlePreview}>
            <div className="quick-action-icon">🎧</div>
            <div className="quick-action-text">
              <div className="quick-action-title">预览试听</div>
              <div className="quick-action-desc">预览导览效果</div>
            </div>
          </button>
        </div>
      </section>

      <section className="overview-section">
        <div className="overview-section-header">
          <h2 className="overview-section-title">
            <span className="icon">🏛️</span>
            展品分类统计
          </h2>
          <span style={{ fontSize: '12px', color: '#6b7280' }}>
            按展厅分组
          </span>
        </div>
        {hallStats.length === 0 ? (
          <div className="empty-state" style={{ padding: '32px 16px' }}>
            <p>还没有展品</p>
            <p className="hint">点击上方"添加展品"按钮开始创建</p>
          </div>
        ) : (
          <div className="hall-stats-grid">
            {hallStats.map((hall) => (
              <div key={hall.name} className="hall-stat-card">
                <div className="hall-stat-header">
                  <span className="hall-stat-name">{hall.name}</span>
                  <span className="hall-stat-count">{hall.count}</span>
                </div>
                <div className="hall-stat-duration">
                  预计时长：{formatDuration(hall.duration)}
                </div>
                <div className="hall-exhibit-list">
                  {hall.exhibits.map((exhibit) => (
                    <span
                      key={exhibit.id}
                      className={`hall-exhibit-tag ${exhibit.isKeyExhibit ? 'key' : ''}`}
                      title={exhibit.title}
                    >
                      {exhibit.isKeyExhibit && <span className="star">⭐</span>}
                      {exhibit.title || '未命名'}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="overview-section">
        <div className="overview-section-header">
          <h2 className="overview-section-title">
            <span className="icon">🔍</span>
            导览完成度检查
          </h2>
          <span style={{ fontSize: '12px', color: '#6b7280' }}>
            共 {currentExhibition.exhibits.length} 件展品
          </span>
        </div>
        <div className="completion-check-section">
          <div className="completion-summary">
            <div className="completion-summary-item">
              <div className="completion-summary-icon">✅</div>
              <div className="completion-summary-label">已完成</div>
              <div className="completion-summary-value ok">
                {completionChecks.filter(c => c.severity === 'success').length}
              </div>
            </div>
            <div className="completion-summary-item">
              <div className="completion-summary-icon">⚠️</div>
              <div className="completion-summary-label">需注意</div>
              <div className="completion-summary-value warning">
                {completionChecks.filter(c => c.severity === 'warning').length}
              </div>
            </div>
            <div className="completion-summary-item">
              <div className="completion-summary-icon">❌</div>
              <div className="completion-summary-label">需修复</div>
              <div className="completion-summary-value danger">
                {completionChecks.filter(c => c.severity === 'danger').length}
              </div>
            </div>
          </div>

          <div className="completion-details">
            {completionChecks.map((check) => (
              <div
                key={check.id}
                className={`completion-detail-item ${check.severity}`}
              >
                <div className="completion-detail-left">
                  <div className="completion-detail-icon">
                    {check.severity === 'success' ? '✅' : check.severity === 'warning' ? '⚠️' : '❌'}
                  </div>
                  <div className="completion-detail-info">
                    <div className="completion-detail-title">
                      {check.icon} {check.title}
                    </div>
                    <div className="completion-detail-desc">{check.desc}</div>
                    {check.missing.length > 0 && (
                      <div className="missing-items-list">
                        {check.missing.slice(0, 5).map((exhibit) => (
                          <span key={exhibit.id} className="missing-item-tag">
                            {exhibit.title || '未命名'}
                          </span>
                        ))}
                        {check.missing.length > 5 && (
                          <span className="missing-item-tag">
                            +{check.missing.length - 5} 更多
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="completion-detail-right">
                  <span className={`completion-detail-count ${check.severity}`}>
                    {check.missing.length === 0 ? '全部完成' : `${check.missing.length} 项缺失`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

export default OverviewWindow
