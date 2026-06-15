import React, { useMemo } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
  MouseSensor,
  TouchSensor,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useStore } from '../store'
import type { Exhibit, RouteItem } from '../types'

interface DraggableExhibitCardProps {
  exhibit: Exhibit
  isInRoute?: boolean
  order?: number
  routeItemId?: string
  onRemove?: () => void
}

const DraggableExhibitCard: React.FC<DraggableExhibitCardProps> = ({
  exhibit,
  isInRoute = false,
  order,
  routeItemId,
  onRemove,
}) => {
  const sortable = isInRoute && routeItemId
    ? useSortable({ id: routeItemId })
    : null

  const attributes = sortable?.attributes || {}
  const listeners = sortable?.listeners || {}
  const setNodeRef = sortable?.setNodeRef || null
  const transform = sortable?.transform || null
  const transition = sortable?.transition || undefined
  const isDragging = sortable?.isDragging || false

  const style: React.CSSProperties = transform
    ? {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
      }
    : {}

  const handleDragStart = (e: React.DragEvent) => {
    if (!isInRoute) {
      e.dataTransfer.setData('exhibitId', exhibit.id)
      e.dataTransfer.effectAllowed = 'copy'
    }
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`exhibit-card ${isInRoute ? 'route-card' : 'pool-card'} ${isDragging ? 'dragging' : ''}`}
      draggable={!isInRoute}
      onDragStart={handleDragStart}
      {...attributes}
      {...listeners}
    >
      <div className="exhibit-cover">
        {exhibit.coverImage ? (
          <img src={exhibit.coverImage} alt={exhibit.title} />
        ) : (
          <div className="cover-placeholder">🖼️</div>
        )}
        {isInRoute && order !== undefined && (
          <div className="order-badge">{order + 1}</div>
        )}
        {exhibit.isKeyExhibit && (
          <div className="key-badge" title="重点展品">⭐</div>
        )}
      </div>
      <div className="exhibit-info">
        <div className="exhibit-code">{exhibit.code || '未编号'}</div>
        <div className="exhibit-title">{exhibit.title}</div>
        <div className="exhibit-meta">
          <span className="duration">⏱️ {exhibit.duration}分钟</span>
          {exhibit.childrenScript && (
            <span className="children-tag" title="儿童版讲解">👶</span>
          )}
        </div>
      </div>
      {isInRoute && onRemove && (
        <button className="remove-btn" onClick={onRemove} title="移除">
          ✕
        </button>
      )}
    </div>
  )
}

interface HallGroupProps {
  hall: string
  exhibits: Exhibit[]
  renderCard: (exhibit: Exhibit) => React.ReactNode
}

const HallGroup: React.FC<HallGroupProps> = ({ hall, exhibits, renderCard }) => {
  if (exhibits.length === 0) return null

  return (
    <div className="hall-group">
      <div className="hall-title">
        <span className="hall-icon">🚪</span>
        <span className="hall-name">{hall}</span>
        <span className="hall-count">({exhibits.length}件)</span>
      </div>
      <div className="hall-exhibits">
        {exhibits.map((exhibit) => renderCard(exhibit))}
      </div>
    </div>
  )
}

const RouteWindow: React.FC = () => {
  const {
    getCurrentExhibition,
    addRouteItem,
    removeRouteItem,
    reorderRoute,
  } = useStore()

  const [activeId, setActiveId] = React.useState<string | null>(null)

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const currentExhibition = getCurrentExhibition()

  const { availableExhibits, routeItemsWithExhibits, totalDuration, groupedAvailable, groupedRoute } = useMemo(() => {
    if (!currentExhibition) {
      return {
        availableExhibits: [] as Exhibit[],
        routeItemsWithExhibits: [] as (RouteItem & { exhibit: Exhibit })[],
        totalDuration: 0,
        groupedAvailable: {} as Record<string, Exhibit[]>,
        groupedRoute: {} as Record<string, (RouteItem & { exhibit: Exhibit })[]>,
      }
    }

    const routeExhibitIds = new Set(currentExhibition.route.map((r) => r.exhibitId))
    const availableExhibits = currentExhibition.exhibits.filter(
      (e) => !routeExhibitIds.has(e.id)
    )

    const routeItemsWithExhibits = currentExhibition.route
      .map((routeItem) => {
        const exhibit = currentExhibition.exhibits.find((e) => e.id === routeItem.exhibitId)
        return exhibit ? { ...routeItem, exhibit } : null
      })
      .filter((item): item is RouteItem & { exhibit: Exhibit } => item !== null)
      .sort((a, b) => a.order - b.order)

    const totalDuration = routeItemsWithExhibits.reduce(
      (sum, item) => sum + item.exhibit.duration,
      0
    )

    const groupedAvailable = availableExhibits.reduce((acc, exhibit) => {
      const hall = exhibit.hall || '未分配'
      if (!acc[hall]) acc[hall] = []
      acc[hall].push(exhibit)
      return acc
    }, {} as Record<string, Exhibit[]>)

    const groupedRoute = routeItemsWithExhibits.reduce((acc, item) => {
      const hall = item.exhibit.hall || '未分配'
      if (!acc[hall]) acc[hall] = []
      acc[hall].push(item)
      return acc
    }, {} as Record<string, (RouteItem & { exhibit: Exhibit })[]>)

    return {
      availableExhibits,
      routeItemsWithExhibits,
      totalDuration,
      groupedAvailable,
      groupedRoute,
    }
  }, [currentExhibition])

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = event

    if (!over || !currentExhibition) return

    if (active.id === over.id) return

    const oldIndex = routeItemsWithExhibits.findIndex(
      (item) => item.id === active.id
    )
    const newIndex = routeItemsWithExhibits.findIndex(
      (item) => item.id === over.id
    )

    if (oldIndex !== -1 && newIndex !== -1) {
      reorderRoute(currentExhibition.id, oldIndex, newIndex)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const exhibitId = e.dataTransfer.getData('exhibitId')
    if (exhibitId && currentExhibition) {
      addRouteItem(currentExhibition.id, exhibitId)
    }
  }

  const handleRemove = (routeItemId: string) => {
    if (currentExhibition) {
      removeRouteItem(currentExhibition.id, routeItemId)
    }
  }

  const handleAddToRoute = (exhibitId: string) => {
    if (currentExhibition) {
      addRouteItem(currentExhibition.id, exhibitId)
    }
  }

  const activeItem = activeId
    ? routeItemsWithExhibits.find((item) => item.id === activeId)
    : null

  if (!currentExhibition) {
    return (
      <div className="route-window">
        <div className="empty-state">
          <p>请先选择一个展览</p>
        </div>
      </div>
    )
  }

  return (
    <div className="route-window">
      <div className="route-header">
        <div className="route-stats">
          <div className="stat-item">
            <span className="stat-icon">🖼️</span>
            <span className="stat-label">总展品</span>
            <span className="stat-value">{routeItemsWithExhibits.length}</span>
          </div>
          <div className="stat-item">
            <span className="stat-icon">⏱️</span>
            <span className="stat-label">预计时长</span>
            <span className="stat-value">{totalDuration}分钟</span>
          </div>
        </div>
        <div className="route-legend">
          <span className="legend-item"><span className="legend-icon">⭐</span> 重点展品</span>
          <span className="legend-item"><span className="legend-icon">👶</span> 儿童版讲解</span>
        </div>
      </div>

      <div className="route-content">
        <div className="exhibit-pool">
          <div className="pool-header">
            <h3>📦 待选展品池</h3>
            <span className="pool-count">{availableExhibits.length} 件可添加</span>
          </div>
          <div className="pool-content">
            {availableExhibits.length === 0 ? (
              <div className="empty-state">
                <p>所有展品已加入路线</p>
              </div>
            ) : (
              Object.keys(groupedAvailable).map((hall) => (
                <HallGroup
                  key={hall}
                  hall={hall}
                  exhibits={groupedAvailable[hall]}
                  renderCard={(exhibit) => (
                    <div key={exhibit.id} className="pool-card-wrapper">
                      <DraggableExhibitCard exhibit={exhibit} />
                      <button
                        className="add-btn"
                        onClick={() => handleAddToRoute(exhibit.id)}
                        title="添加到路线"
                      >
                        +
                      </button>
                    </div>
                  )}
                />
              ))
            )}
          </div>
        </div>

        <div
          className="route-editor"
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          <div className="editor-header">
            <h3>🗺️ 路线编排</h3>
            <span className="editor-hint">拖拽卡片调整顺序，或从左侧拖入添加</span>
          </div>
          <div className="editor-content">
            {routeItemsWithExhibits.length === 0 ? (
              <div className="empty-drop-zone">
                <div className="drop-icon">📥</div>
                <p>将展品拖到此处添加到路线</p>
                <p className="hint">或点击展品卡片右侧的 + 按钮</p>
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={routeItemsWithExhibits.map((item) => item.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {Object.keys(groupedRoute).map((hall) => (
                    <HallGroup
                      key={hall}
                      hall={hall}
                      exhibits={groupedRoute[hall].map((item) => item.exhibit)}
                      renderCard={(exhibit) => {
                        const routeItem = groupedRoute[hall].find(
                          (item) => item.exhibitId === exhibit.id
                        )
                        if (!routeItem) return null
                        return (
                          <DraggableExhibitCard
                            key={routeItem.id}
                            exhibit={exhibit}
                            isInRoute
                            order={routeItem.order}
                            routeItemId={routeItem.id}
                            onRemove={() => handleRemove(routeItem.id)}
                          />
                        )
                      }}
                    />
                  ))}
                </SortableContext>
                <DragOverlay>
                  {activeItem ? (
                    <DraggableExhibitCard
                      exhibit={activeItem.exhibit}
                      isInRoute
                      order={activeItem.order}
                      routeItemId={activeItem.id}
                    />
                  ) : null}
                </DragOverlay>
              </DndContext>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default RouteWindow
