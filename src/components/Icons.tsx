// 内联 SVG 图标组件

export function IconTodo({ size = 32, color = '#6C5CE7' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="20" fill="none" stroke={color} stroke-width="2.5" />
      <polyline points="16,24 22,30 33,19" fill="none" stroke={color} stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  )
}

export function IconCalendar({ size = 32, color = '#6C5CE7' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
      <rect x="8" y="12" width="32" height="28" rx="3" fill="none" stroke={color} stroke-width="2.5" />
      <line x1="8" y1="22" x2="40" y2="22" stroke={color} stroke-width="2" stroke-linecap="round" />
      <line x1="16" y1="6" x2="16" y2="16" stroke={color} stroke-width="2" stroke-linecap="round" />
      <line x1="32" y1="6" x2="32" y2="16" stroke={color} stroke-width="2" stroke-linecap="round" />
      <circle cx="18" cy="30" r="2" fill={color} />
      <circle cx="30" cy="30" r="2" fill={color} />
      <circle cx="24" cy="36" r="2" fill={color} />
    </svg>
  )
}

export function IconStats({ size = 32, color = '#6C5CE7' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
      <rect x="10" y="26" width="6" height="14" rx="1" fill={color} opacity="0.45" />
      <rect x="18" y="18" width="6" height="22" rx="1" fill={color} opacity="0.6" />
      <rect x="26" y="12" width="6" height="28" rx="1" fill={color} opacity="0.8" />
      <rect x="34" y="22" width="6" height="18" rx="1" fill={color} />
    </svg>
  )
}

// Taro 兼容组件（用 View + CSS 模拟，兼容所有小程序基础库）
// 由于 Taro 小程序不支持直接渲染 <svg> 标签，
// 改用纯 CSS 绘制简单图标
// 这里直接用 emoji 替代，等后续需要时再替换为图片方式
