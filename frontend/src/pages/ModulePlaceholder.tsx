import { useLocation } from 'react-router-dom'
import { Construction } from 'lucide-react'

export default function ModulePlaceholder() {
  const location = useLocation()
  const title = location.pathname
    .split('/')
    .filter(Boolean)[0]
    ?.replace(/^\w/, letter => letter.toUpperCase()) || 'Module'

  return (
    <div className="placeholder-card">
      <div className="placeholder-icon"><Construction size={28} /></div>
      <h2>{title} Management</h2>
      <p>This module will be connected to the Laravel API in the next development step.</p>
    </div>
  )
}