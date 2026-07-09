import { View, Text, ScrollView, Input } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState, useRef, Dispatch, SetStateAction } from 'react'
import * as api from '../../services/api'

const MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月']
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}
function getFirstDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay()
}

export default function CalendarView({ lists, todos, setTodos }: {
  lists: api.ListItem[]
  todos: api.TodoItem[]
  setTodos: Dispatch<SetStateAction<api.TodoItem[]>>
}) {
  const now = new Date()
  const [currentYear, setCurrentYear] = useState(now.getFullYear())
  const [currentMonth, setCurrentMonth] = useState(now.getMonth())
  const [selectedDay, setSelectedDay] = useState(now.getDate())
  const [calInput, setCalInput] = useState('')
  const [selectedListId, setSelectedListId] = useState<string | null>(null)
  const calInputRef = useRef<any>(null)

  const todoDates = new Set<string>()
  for (const todo of todos) {
    if (todo.created_at) todoDates.add(todo.created_at.split(' ')[0])
  }

  const today = new Date()
  const todayStr = `${today.getFullYear()}-${(today.getMonth()+1).toString().padStart(2,'0')}-${today.getDate().toString().padStart(2,'0')}`
  const selectedDayStr = `${currentYear}-${(currentMonth+1).toString().padStart(2,'0')}-${selectedDay.toString().padStart(2,'0')}`

  const dayTodos = todos.filter(t => t.created_at && t.created_at.startsWith(selectedDayStr))

  const dayTodosByList: { list: api.ListItem; items: api.TodoItem[] }[] = []
  for (const list of lists) {
    const items = dayTodos.filter(t => t.list_id === list.id)
    if (items.length > 0) dayTodosByList.push({ list, items })
  }

  const daysInMonth = getDaysInMonth(currentYear, currentMonth)
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth)
  const cells: (number | null)[] = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)

  return (
    <View className='cal-wrapper'>
      {/* 月份导航 */}
      <View className='cal-nav'>
        <Text className='cal-nav-btn' onClick={() => {
          if (currentMonth === 0) { setCurrentYear(currentYear - 1); setCurrentMonth(11) }
          else setCurrentMonth(currentMonth - 1)
        }}>‹</Text>
        <Text className='cal-nav-title'>{currentYear}年 {MONTHS[currentMonth]}</Text>
        <Text className='cal-nav-btn' onClick={() => {
          if (currentMonth === 11) { setCurrentYear(currentYear + 1); setCurrentMonth(0) }
          else setCurrentMonth(currentMonth + 1)
        }}>›</Text>
      </View>

      {/* 星期 */}
      <View className='cal-weekdays'>
        {WEEKDAYS.map(w => <Text key={w} className='cal-weekday'>{w}</Text>)}
      </View>

      {/* 网格 */}
      <View className='cal-grid'>
        {cells.map((d, i) => {
          if (d === null) return <View key={`e-${i}`} className='cal-cell cal-empty' />
          const dateStr = `${currentYear}-${(currentMonth+1).toString().padStart(2,'0')}-${d.toString().padStart(2,'0')}`
          const hasTodo = todoDates.has(dateStr)
          const sel = selectedDay === d
          const isT = currentYear === today.getFullYear() && currentMonth === today.getMonth() && d === today.getDate()
          return (
            <View key={d} className={`cal-cell ${isT ? 'today' : ''} ${sel ? 'selected' : ''}`}
              onClick={() => setSelectedDay(d)}>
              <Text className='cal-day-num' style={{ color: sel ? '#fff' : isT ? undefined : undefined }}>{d}</Text>
              {hasTodo && <View className='cal-dot' style={{ background: sel ? '#fff' : undefined }} />}
            </View>
          )
        })}
      </View>

      {/* 日期待办 */}
      <View className='cal-day-todos'>
        <Text className='cal-day-title'>{selectedDayStr} 的待办</Text>
        {dayTodosByList.length === 0 && <View className='cal-empty-text'>暂无待办</View>}
        <ScrollView scrollY className='cal-todo-scroll' showScrollbar={false}>
          {dayTodosByList.map(({ list, items }) => (
            <View key={list.id} className='cal-list-group'>
              <View className='cal-list-dot' style={{ background: list.color }} />
              <Text className='cal-list-name'>{list.title}</Text>
              {items.map(todo => (
                <View key={todo.id} className={`cal-todo-item ${todo.done ? 'done' : ''}`}
                  onClick={async () => {
                    try {
                      const res = await api.toggleTodo(todo.list_id, todo.id)
                      setTodos(prev => prev.map(t => t.id === todo.id ? res.todo : t))
                    } catch {}
                  }}>
                  <View className='cal-todo-checkbox' style={{
                    borderColor: todo.done ? 'var(--done)' : 'var(--border)',
                    background: todo.done ? 'var(--done)' : 'transparent'
                  }}>{todo.done ? '✓' : ''}</View>
                  <Text className='cal-todo-text'>{todo.text}</Text>
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      </View>

      {/* 添加：左边输入框，右边选清单 */}
      <View className='cal-add-area'>
        <View className='cal-add-row'>
          <Input className='cal-add-input' type='text' placeholder='添加待办...'
            value={calInput}
            onInput={(e) => setCalInput(e.detail.value)}
            onConfirm={async () => {
              const text = calInput.trim()
              const listId = selectedListId || lists[0]?.id
              if (!text || !listId) return
              try {
                const added = await api.addTodo(listId, text, null, selectedDayStr)
                setTodos(prev => [...prev, added.todo])
                setCalInput('')
                Taro.showToast({ title: '✅ 已添加', icon: 'none' })
              } catch {}
            }}
            confirmType='done'
          />
          <Text className='cal-list-pick' onClick={() => {
            if (lists.length === 0) {
              Taro.showToast({ title: '暂无清单', icon: 'none' })
              return
            }
            const names = lists.map(l => l.title)
            Taro.showActionSheet({ itemList: names, success: (res) => {
              if (lists[res.tapIndex]) setSelectedListId(lists[res.tapIndex].id)
            }})
          }}>
            {lists.find(l => l.id === selectedListId)?.title || lists[0]?.title || '清单'} ▼
          </Text>
        </View>
      </View>
    </View>
  )
}
