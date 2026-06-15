import React from 'react'
import { useStore } from './store'
import Header from './components/Header'
import Sidebar from './components/Sidebar'
import OverviewWindow from './components/OverviewWindow'
import ExhibitWindow from './components/ExhibitWindow'
import RouteWindow from './components/RouteWindow'
import PreviewWindow from './components/PreviewWindow'

const App: React.FC = () => {
  const currentWindow = useStore((state) => state.currentWindow)

  const renderWindow = () => {
    switch (currentWindow) {
      case 'overview':
        return <OverviewWindow />
      case 'exhibit':
        return <ExhibitWindow />
      case 'route':
        return <RouteWindow />
      case 'preview':
        return <PreviewWindow />
      default:
        return <OverviewWindow />
    }
  }

  return (
    <div className="app">
      <Header />
      <div className="main-content">
        <Sidebar />
        <div className="window-container">{renderWindow()}</div>
      </div>
    </div>
  )
}

export default App
