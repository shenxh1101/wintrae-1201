import React from 'react'
import { useStore } from '../store'

const Sidebar: React.FC = () => {
  const {
    exhibitions,
    currentExhibitionId,
    setCurrentExhibition,
    createExhibition,
    duplicateExhibition,
    deleteExhibition,
    updateExhibition,
  } = useStore()

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm('确定要删除这个展览吗？')) {
      deleteExhibition(id)
    }
  }

  const handleDuplicate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    duplicateExhibition(id)
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h3>展览列表</h3>
        <button className="btn btn-primary btn-sm" onClick={createExhibition}>
          + 新建
        </button>
      </div>

      <div className="exhibition-list">
        {exhibitions.length === 0 ? (
          <div className="empty-state">
            <p>还没有展览</p>
            <p className="hint">点击上方按钮创建第一个展览</p>
          </div>
        ) : (
          exhibitions.map((exhibition) => (
            <div
              key={exhibition.id}
              className={`exhibition-item ${currentExhibitionId === exhibition.id ? 'active' : ''}`}
              onClick={() => setCurrentExhibition(exhibition.id)}
            >
              <div className="exhibition-info">
                {currentExhibitionId === exhibition.id ? (
                  <input
                    type="text"
                    className="exhibition-name-input"
                    value={exhibition.name}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => updateExhibition(exhibition.id, { name: e.target.value })}
                  />
                ) : (
                  <div className="exhibition-name">{exhibition.name}</div>
                )}
                <div className="exhibition-meta">
                  <span>{exhibition.exhibits.length} 件展品</span>
                  <span>{exhibition.route.length} 个节点</span>
                </div>
              </div>
              <div className="exhibition-actions">
                <button
                  className="icon-btn"
                  title="复制为模板"
                  onClick={(e) => handleDuplicate(exhibition.id, e)}
                >
                  📋
                </button>
                <button
                  className="icon-btn"
                  title="删除"
                  onClick={(e) => handleDelete(exhibition.id, e)}
                >
                  🗑️
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="sidebar-footer">
        <div className="stats">
          <div className="stat-item">
            <span className="stat-label">总展览</span>
            <span className="stat-value">{exhibitions.length}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">总展品</span>
            <span className="stat-value">
              {exhibitions.reduce((sum, e) => sum + e.exhibits.length, 0)}
            </span>
          </div>
        </div>
      </div>
    </aside>
  )
}

export default Sidebar
