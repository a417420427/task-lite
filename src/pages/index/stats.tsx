import { View, Text, ScrollView } from '@tarojs/components'
import * as api from '../../services/api'

export default function StatsView({ lists, todos }: { lists: api.ListItem[]; todos: api.TodoItem[] }) {
  const now = new Date()
  const today = now.toISOString().split('T')[0]
  const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString().split('T')[0]

  // 总数
  const total = todos.length
  const done = todos.filter(t => t.done).length
  const rate = total > 0 ? Math.round((done / total) * 100) : 0

  // 今日
  const todayTodos = todos.filter(t => t.created_at && t.created_at.startsWith(today))
  const todayDone = todayTodos.filter(t => t.done).length

  // 本周完成
  const weekDone = todos.filter(t => t.done && t.updated_at && t.updated_at >= weekAgo).length

  // 连续打卡（最近连续有完成的 days）
  let streak = 0
  const d = new Date()
  for (let i = 0; i < 365; i++) {
    const dateStr = `${d.getFullYear()}-${(d.getMonth()+1).toString().padStart(2,'0')}-${d.getDate().toString().padStart(2,'0')}`
    const dayTodos = todos.filter(t => t.created_at && t.created_at.startsWith(dateStr))
    if (dayTodos.some(t => t.done)) {
      streak++
      d.setDate(d.getDate() - 1)
    } else {
      break
    }
  }

  // 按清单统计
  const listStats = lists.map(list => {
    const listTodos = todos.filter(t => t.list_id === list.id)
    const listDone = listTodos.filter(t => t.done).length
    return { ...list, total: listTodos.length, done: listDone }
  }).filter(l => l.total > 0)
  .sort((a, b) => b.total - a.total)

  // 最近 7 天完成趋势
  const dayLabels: string[] = []
  const dayCounts: number[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000)
    const dateStr = `${d.getFullYear()}-${(d.getMonth()+1).toString().padStart(2,'0')}-${d.getDate().toString().padStart(2,'0')}`
    dayLabels.push(`${d.getMonth()+1}/${d.getDate()}`)
    dayCounts.push(todos.filter(t => t.done && t.updated_at && t.updated_at.startsWith(dateStr)).length)
  }
  const maxCount = Math.max(...dayCounts, 1)

  return (
    <View className='stats-wrapper'>
      <ScrollView scrollY className='stats-scroll' showScrollbar={false}>
        {/* 概览卡片 */}
        <View className='stats-overview'>
          <View className='stats-card'>
            <Text className='stats-num'>{done}</Text>
            <Text className='stats-label'>已完成</Text>
          </View>
          <View className='stats-card'>
            <Text className='stats-num'>{total}</Text>
            <Text className='stats-label'>总待办</Text>
          </View>
          <View className='stats-card'>
            <Text className='stats-num'>{rate}%</Text>
            <Text className='stats-label'>完成率</Text>
          </View>
          <View className='stats-card'>
            <Text className='stats-num'>{streak}</Text>
            <Text className='stats-label'>连续打卡</Text>
          </View>
        </View>

        {/* 今日 */}
        <View className='stats-section'>
          <Text className='stats-section-title'>今日</Text>
          <View className='stats-row'>
            <Text className='stats-row-label'>待办</Text>
            <Text className='stats-row-value'>{todayTodos.length}</Text>
          </View>
          <View className='stats-row'>
            <Text className='stats-row-label'>已完成</Text>
            <Text className='stats-row-value'>{todayDone}</Text>
          </View>
          <View className='stats-row'>
            <Text className='stats-row-label'>本周完成</Text>
            <Text className='stats-row-value'>{weekDone}</Text>
          </View>
        </View>

        {/* 近 7 天趋势 */}
        <View className='stats-section'>
          <Text className='stats-section-title'>近 7 天完成趋势</Text>
          <View className='stats-chart'>
            {dayLabels.map((label, i) => (
              <View key={i} className='stats-bar-col'>
                <View className='stats-bar-wrap'>
                  <View className='stats-bar' style={{
                    height: (dayCounts[i] / maxCount) * 100 + '%',
                    background: 'var(--primary)'
                  }}></View>
                </View>
                <Text className='stats-bar-label'>{label}</Text>
                <Text className='stats-bar-num'>{dayCounts[i]}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 按清单统计 */}
        {listStats.length > 0 && (
          <View className='stats-section'>
            <Text className='stats-section-title'>各清单统计</Text>
            {listStats.map(ls => (
              <View key={ls.id} className='stats-list-row'>
                <View className='stats-list-dot' style={{ background: ls.color }} />
                <Text className='stats-list-name'>{ls.title}</Text>
                <View className='stats-list-bar-bg'>
                  <View className='stats-list-bar-fill' style={{
                    width: (ls.total > 0 ? (ls.done / ls.total) * 100 : 0) + '%',
                    background: ls.color
                  }} />
                </View>
                <Text className='stats-list-num'>{ls.done}/{ls.total}</Text>
              </View>
            ))}
          </View>
        )}

        {/* 底部历史 */}
        <View className='stats-section'>
          <Text className='stats-section-title'>历史汇总</Text>
          <View className='stats-row'>
            <Text className='stats-row-label'>总待办</Text>
            <Text className='stats-row-value'>{total}</Text>
          </View>
          <View className='stats-row'>
            <Text className='stats-row-label'>未完成</Text>
            <Text className='stats-row-value'>{total - done}</Text>
          </View>
          <View className='stats-row'>
            <Text className='stats-row-label'>累计完成</Text>
            <Text className='stats-row-value'>{done}</Text>
          </View>
        </View>

        <View style={{ height: '40rpx' }} />
      </ScrollView>
    </View>
  )
}
