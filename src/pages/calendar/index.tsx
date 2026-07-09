import { View, Text, ScrollView } from '@tarojs/components'
import { useLoad } from '@tarojs/taro'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import * as api from '../../services/api'
import './index.scss'

// 月份名称
const MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月']
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

function getFirstDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay()
}

export default function CalendarPage() {
  const [lists, setLists] = useState<api.ListItem[]>([])
  const [todos, setTodos] = useState<api.TodoItem[]>([])
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear())
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth())
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  useLoad(async () => {
    setLoading(true)
    try {
      await api.login()
      const listRes = await api.getLists()
      setLists(listRes.lists)

      // 加载所有清单的待办
      const allTodos: api.TodoItem[] = []
      for (const list of listRes.lists) {
        const res = await api.getTodos(list.id)
        allTodos.push(...res.todos)
      }
      setTodos(allTodos)
    } catch {
      Taro.showToast({ title: '加载失败', icon: 'none' })
    }
    setLoading(false)
  })

  // 有待办的日期
  const todoDates = new Set<string>()
  for (const todo of todos) {
    if (todo.created_at) {
      const date = todo.created_at.split(' ')[0]
      todoDates.add(date)
    }
  }

  // 当天选中
  const today = new Date()
  const todayStr = `${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, '0')}-${today.getDate().toString().padStart(2, '0')}`
  const selectedDayStr = selectedDay
    ? `${currentYear}-${(currentMonth + 1).toString().padStart(2, '0')}-${selectedDay.toString().padStart(2, '0')}`
    : todayStr

  if (!selectedDay) {
    setSelectedDay(today.getDate())
  }

  // 选中日期的待办
  const dayTodos = todos.filter(t => {
    return t.created_at && t.created_at.startsWith(selectedDayStr)
  })

  // 按清单分组
  const dayTodosByList: { list: api.ListItem; items: api.TodoItem[] }[] = []
  for (const list of lists) {
    const items = dayTodos.filter(t => t.list_id === list.id)
    if (items.length > 0) {
      dayTodosByList.push({ list, items })
    }
  }

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentYear(currentYear - 1)
      setCurrentMonth(11)
    } else {
      setCurrentMonth(currentMonth - 1)
    }
    setSelectedDay(null)
  }

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentYear(currentYear + 1)
      setCurrentMonth(0)
    } else {
      setCurrentMonth(currentMonth + 1)
    }
    setSelectedDay(null)
  }

  const daysInMonth = getDaysInMonth(currentYear, currentMonth)
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth)

  // 构建日历网格
  const cells: (number | null)[] = []
  // 空白占位
  for (let i = 0; i < firstDay; i++) cells.push(null)
  // 日期
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)

  // 是否是今天
  const isToday = (d: number) => {
    return currentYear === today.getFullYear() && currentMonth === today.getMonth() && d === today.getDate()
  }

  return (
    <View className='cal-container'>
      {/* 月份导航 */}
      <View className='cal-nav'>
        <Text className='cal-nav-btn' onClick={prevMonth}>‹</Text>
        <Text className='cal-nav-title'>{currentYear}年 {MONTHS[currentMonth]}</Text>
        <Text className='cal-nav-btn' onClick={nextMonth}>›</Text>
      </View>

      {/* 星期 */}
      <View className='cal-weekdays'>
        {WEEKDAYS.map(w => (
          <Text key={w} className='cal-weekday'>{w}</Text>
        ))}
      </View>

      {/* 日历网格 */}
      <View className='cal-grid'>
        {cells.map((d, i) => {
          if (d === null) return <View key={`e-${i}`} className='cal-cell cal-empty' />
          const dateStr = `${currentYear}-${(currentMonth + 1).toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`
          const hasTodo = todoDates.has(dateStr)
          const sel = selectedDay === d

          return (
            <View
              key={d}
              className={`cal-cell ${isToday(d) ? 'today' : ''} ${sel ? 'selected' : ''} ${hasTodo && !sel ? 'has-todo' : ''}`}
              onClick={() => setSelectedDay(d)}
            >
              <Text className='cal-day-num'>{d}</Text>
              {hasTodo && <View className='cal-dot' />}
            </View>
          )
        })}
      </View>

      {/* 选中日期的待办 */}
      <View className='cal-day-todos'>
        <Text className='cal-day-title'>{selectedDayStr.replace(/-/g, '/')} 的待办</Text>

        {dayTodosByList.length === 0 && (
          <View className='cal-empty-text'>暂无待办</View>
        )}

        <ScrollView scrollY className='cal-todo-scroll' showScrollbar={false}>
          {dayTodosByList.map(({ list, items }) => (
            <View key={list.id} className='cal-list-group'>
              <View className='cal-list-dot' style={{ background: list.color }} />
              <Text className='cal-list-name'>{list.title}</Text>
              {items.map(todo => (
                <View key={todo.id} className={`cal-todo-item ${todo.done ? 'done' : ''}`} onClick={async () => {
                  try {
                    const res = await api.toggleTodo(todo.list_id, todo.id)
                    setTodos(prev => prev.map(t => t.id === todo.id ? res.todo : t))
                  } catch {}
                }}>
                  <View className='cal-todo-checkbox' style={{
                    borderColor: todo.done ? 'var(--done)' : 'var(--border)',
                    background: todo.done ? 'var(--done)' : 'transparent',
                    borderRadius: '50%',
                    width: '36rpx',
                    height: '36rpx',
                    border: '3rpx solid',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '18rpx',
                    color: '#fff'
                  }}>{todo.done ? '✓' : ''}</View>
                  <Text className='cal-todo-text'>{todo.text}</Text>
                </View>
              ))}
            </View>
          ))}
        </ScrollView>

        {/* 添加待办 */}
        <CalendarAddTodo lists={lists} selectedDay={selectedDayStr} onAdd={(todo: api.TodoItem) => setTodos(prev => [...prev, todo])} />
      </View>
    </View>
  )
}

// 添加待办组件（独立避免 JSX 内联嵌套报错）
function CalendarAddTodo({ lists, selectedDay, onAdd }: { lists: api.ListItem[]; selectedDay: string; onAdd: (todo: api.TodoItem) => void }) {
  const handleAdd = () => {
    const items = lists.map(l => l.title)
    Taro.showActionSheet({
      itemList: items,
      success: async (res) => {
        const listId = lists[res.tapIndex]?.id
        if (!listId) return
        Taro.showModal({
          title: '添加待办',
          content: '',
          placeholderText: '写点什么...',
          editable: true,
          success: async (modalRes) => {
            if (modalRes.confirm && modalRes.content?.trim()) {
              const added = await api.addTodo(listId, modalRes.content.trim(), null, selectedDay)
              onAdd(added.todo)
              Taro.showToast({ title: '✅ 已添加', icon: 'none' })
            }
          }
        })
      }
    })
  }

  return (
    <View className='cal-add-area'>
      <View className='cal-add-row'>
        <Text className='cal-add-label'>添加到</Text>
        <Text className='cal-list-select' onClick={handleAdd}>
          {lists[0]?.title || '选择清单'} ▼
        </Text>
      </View>
    </View>
  )
}
