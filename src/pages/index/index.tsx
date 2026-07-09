import { View, Text, Input, ScrollView, Image } from '@tarojs/components'
import { useLoad, usePullDownRefresh, useDidShow } from '@tarojs/taro'
import Taro from '@tarojs/taro'
import { useState, useCallback, useEffect, useRef } from 'react'
import * as api from '../../services/api'
import CalendarView from './calendar'
import StatsView from './stats'
import { ICON_TODO, ICON_CALENDAR, ICON_STATS } from '../../assets/icons'

// 模拟 undo 暂存（简单方案：本地存最近删除的一条）
const UNDO_CACHE_KEY = 'todo_undo_cache'
import './index.scss'

const THEMES = [
  { color: '#6C5CE7', bg: '#6C5CE7' },
  { color: '#00B894', bg: '#00B894' },
  { color: '#0984E3', bg: '#0984E3' },
  { color: '#E17055', bg: '#E17055' },
  { color: '#D63031', bg: 'linear-gradient(135deg,#FDCB6E,#E17055)' },
]

type TabKey = 'today' | 'tomorrow' | 'overdue' | 'all'
const TAB_LABELS: Record<TabKey, string> = { today: '今天', tomorrow: '明天', overdue: '过期', all: '所有' }

function getDateStr(): string {
  const d = new Date()
  const weekdays = ['日', '一', '二', '三', '四', '五', '六']
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 星期${weekdays[d.getDay()]}`
}

function getTodoTab(todo: api.TodoItem): TabKey | null {
  const createdDate = todo.created_at ? todo.created_at.split(' ')[0] : ''
  if (!createdDate) return null
  const d = new Date(createdDate)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const tomorrow = new Date(today.getTime() + 86400000)
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000)
  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff < 0) return 'overdue'
  return null
}

export default function Index() {
  const [lists, setLists] = useState<api.ListItem[]>([])
  const [currentListId, setCurrentListId] = useState<string>('')
  const [todos, setTodos] = useState<api.TodoItem[]>([])
  const [currentTab, setCurrentTab] = useState<TabKey>('today')
  const [inputValue, setInputValue] = useState('')
  const [currentTheme, setCurrentTheme] = useState('#6C5CE7')
  const [darkMode, setDarkMode] = useState(false)
  const [statusBarHeight, setStatusBarHeight] = useState(44)
  const [dateStr, setDateStr] = useState('')
  const [loading, setLoading] = useState(true)
  const [showListPicker, setShowListPicker] = useState(false)
  const [newListTitle, setNewListTitle] = useState('')
  const [editingListName, setEditingListName] = useState(false)
  const [editNameValue, setEditNameValue] = useState('')
  const [showRemindPicker, setShowRemindPicker] = useState(false)
  const [remindMinutes, setRemindMinutes] = useState<number | null>(null)
  // 视图切换（todo / calendar）
  const [viewMode, setViewMode] = useState<'todo' | 'calendar' | 'stats'>('todo')

  // 批量操作
  const [batchMode, setBatchMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const scrollRef = useRef<any>(null)

  const remindTimerRef = useRef<any>(null)
  const remindedRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    remindTimerRef.current = setInterval(() => {
      const now = Date.now()
      for (const todo of todos) {
        if (todo.done) continue
        if (!todo.remind_at) continue
        if (remindedRef.current.has(todo.id)) continue
        const remindTime = new Date(todo.remind_at).getTime()
        if (remindTime <= now) {
          remindedRef.current.add(todo.id)
          Taro.showModal({ title: '⏰ 提醒', content: todo.text, showCancel: false })
          Taro.vibrateShort({ type: 'medium' }).catch(() => {})
        }
      }
    }, 10000)
    return () => { if (remindTimerRef.current) clearInterval(remindTimerRef.current) }
  }, [todos])

  useLoad(async () => {
    try {
      const sys = Taro.getSystemInfoSync()
      setStatusBarHeight(sys.statusBarHeight || 44)
    } catch {}
    setDateStr(getDateStr())
    try {
      const savedTheme = Taro.getStorageSync('todo_theme') || '#6C5CE7'
      setCurrentTheme(savedTheme)
    } catch {}
    try {
      const dark = Taro.getStorageSync('todo_dark') || false
      setDarkMode(!!dark)
    } catch {}
    await initData()
  })

  // 下拉刷新
  usePullDownRefresh(async () => {
    await initData()
    Taro.stopPullDownRefresh()
  })

  const initData = async () => {
    setLoading(true)
    try {
      await api.login()
      const res = await api.getLists()
      setLists(res.lists)
      if (res.lists.length > 0) {
        const savedListId = Taro.getStorageSync('current_list_id')
        const target = res.lists.find(l => l.id === savedListId) || res.lists[0]
        setCurrentListId(target.id)
        setCurrentTheme(target.color)
        await loadTodos(target.id)
      }
    } catch {
      Taro.showToast({ title: '连接服务器失败', icon: 'none' })
    }
    setLoading(false)
  }

  const loadTodos = async (listId: string) => {
    try {
      const res = await api.getTodos(listId)
      setTodos(res.todos)
    } catch { setTodos([]) }
  }

  const refreshListStats = async () => {
    try {
      const res = await api.getLists()
      setLists(res.lists)
    } catch {}
  }

  const currentList = lists.find(l => l.id === currentListId)
  const displayTodos = currentTab === 'all'
    ? todos
    : todos.filter(t => getTodoTab(t) === currentTab)
  const total = displayTodos.length
  const doneCount = displayTodos.filter(t => t.done).length
  const progress = total > 0 ? (doneCount / total) * 100 : 0

  const switchList = async (list: api.ListItem) => {
    setCurrentListId(list.id)
    setCurrentTheme(list.color)
    Taro.setStorageSync('current_list_id', list.id)
    Taro.setStorageSync('todo_theme', list.color)
    setShowListPicker(false)
    await loadTodos(list.id)
  }

  const createNewList = async () => {
    const title = newListTitle.trim()
    if (!title) return
    try {
      const res = await api.createList(title, currentTheme)
      await refreshListStats()
      setNewListTitle('')
      Taro.showToast({ title: '✅ 清单已创建', icon: 'none' })
    } catch {
      Taro.showToast({ title: '创建失败', icon: 'none' })
    }
  }

  const deleteCurrentList = async () => {
    if (!currentListId) return
    Taro.showModal({
      title: '删除清单',
      content: `确定删除「${currentList?.title}」及其所有待办吗？`,
      success: async (res) => {
        if (res.confirm) {
          await api.deleteList(currentListId)
          const newLists = lists.filter(l => l.id !== currentListId)
          setLists(newLists)
          if (newLists.length > 0) {
            await switchList(newLists[0])
          } else {
            const r = await api.createList('默认清单', '#6C5CE7')
            setLists([r.list])
            setCurrentListId(r.list.id)
            setTodos([])
          }
        }
      }
    })
  }

  const startEditName = () => {
    if (!currentList) return
    setEditNameValue(currentList.title)
    setEditingListName(true)
  }

  const saveListName = async () => {
    const title = editNameValue.trim()
    if (!title || !currentListId) { setEditingListName(false); return }
    try {
      const res = await api.updateList(currentListId, { title })
      setLists(prev => prev.map(l => l.id === currentListId ? { ...l, title: res.list.title } : l))
      setEditingListName(false)
    } catch {
      Taro.showToast({ title: '修改失败', icon: 'none' })
      setEditingListName(false)
    }
  }

  const addTodo = useCallback(async () => {
    const text = inputValue.trim()
    if (!text) { Taro.showToast({ title: '写点内容再添加吧', icon: 'none' }); return }
    if (!currentListId) return
    // 根据当前 tab 计算归属日期
    let created_at: string | null = null
    const now = new Date()
    if (currentTab === 'tomorrow') {
      const d = new Date(now.getTime() + 86400000)
      created_at = `${d.getFullYear()}-${(d.getMonth()+1).toString().padStart(2,'0')}-${d.getDate().toString().padStart(2,'0')}`
    }

    let remindAt: string | null = null
    if (remindMinutes !== null) {
      const d = new Date(Date.now() + remindMinutes * 60000)
      remindAt = d.toISOString()
    }
    try {
      const res = await api.addTodo(currentListId, text, remindAt, created_at)
      setTodos(prev => [...prev, res.todo])
      setInputValue('')
      setRemindMinutes(null)
      setShowRemindPicker(false)
      await refreshListStats()
    } catch {
      Taro.showToast({ title: '添加失败', icon: 'none' })
    }
  }, [inputValue, currentListId, remindMinutes, currentTab])

  const toggleTodo = useCallback(async (todo: api.TodoItem) => {
    try {
      const res = await api.toggleTodo(todo.list_id, todo.id)
      setTodos(prev => prev.map(t => t.id === todo.id ? res.todo : t))
      await refreshListStats()
    } catch { Taro.showToast({ title: '操作失败', icon: 'none' }) }
  }, [])

  const undoRef = useRef<{todo: api.TodoItem; listId: string} | null>(null)

  const deleteTodo = useCallback(async (todo: api.TodoItem) => {
    // 缓存用于撤销
    undoRef.current = { todo, listId: currentListId }
    try {
      // 先从前端移除（乐观更新）
      setTodos(prev => prev.filter(t => t.id !== todo.id))
      await refreshListStats()
    } catch {}
  }, [currentListId])

  // 撤销删除（重新添加）
  const undoDelete = useCallback(async (todo: api.TodoItem) => {
    try {
      const res = await api.addTodo(todo.list_id, todo.text)
      setTodos(prev => [...prev, res.todo])
      await refreshListStats()
    } catch {}
  }, [])

  const clearDone = useCallback(async () => {
    const doneItems = todos.filter(t => t.done)
    if (doneItems.length === 0) { Taro.showToast({ title: '没有已完成的待办', icon: 'none' }); return }
    for (const item of doneItems) { await api.deleteTodo(item.list_id, item.id).catch(() => {}) }
    setTodos(prev => prev.filter(t => !t.done))
    Taro.showToast({ title: `已清除 ${doneItems.length} 项`, icon: 'none', duration: 1500 })
    await refreshListStats()
  }, [todos])

  const switchTheme = useCallback(async (color: string) => {
    setCurrentTheme(color)
    Taro.setStorageSync('todo_theme', color)
    if (currentListId) {
      await api.updateList(currentListId, { color }).catch(() => {})
      setLists(prev => prev.map(l => l.id === currentListId ? { ...l, color } : l))
    }
  }, [currentListId])

  // 批量选择的回调
  const handleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const shareList = useCallback(() => {
    Taro.showActionSheet({
      itemList: ['📋 复制协作链接到剪贴板', '📤 转发小程序卡片给好友'],
      success: (res) => {
        if (res.tapIndex === 0) {
          Taro.setClipboardData({
            data: `📋 和我一起编辑「${currentList?.title || '待办清单'}」
打开小程序即可协作：pages/share/index?listId=${currentListId}`,
            success: () => Taro.showToast({ title: '✅ 协作链接已复制', icon: 'none', duration: 2000 })
          })
        }
      }
    })
  }, [currentList, currentListId])

  const onShareAppMessage = useCallback(() => {
    return {
      title: `📋 和我一起编辑「${currentList?.title || '待办清单'}」`,
      path: `/pages/share/index?listId=${currentListId}`
    }
  }, [currentList, currentListId])

  const getTabLabel = (todo: api.TodoItem): string => {
    const tab = getTodoTab(todo)
    return tab ? TAB_LABELS[tab] : '更早'
  }

  if (loading) {
    return (
      <View className='container' style={{ justifyContent: 'center', alignItems: 'center' }}>
        <View className='loading'>加载中...</View>
      </View>
    )
  }

  const tabs: TabKey[] = ['today', 'tomorrow', 'overdue', 'all']

  return (
    <View className={`container ${darkMode ? 'dark' : ''}`}>
      {/* 视图切换按钮（右上角） */}
  
      <View className='header-row'>
        <View />
        <View className='view-toggle-group'>
          <Image
            className={`view-toggle-icon ${viewMode === 'todo' ? 'active' : ''}`}
            src={ICON_TODO}
            mode='widthFix'
            style={{ width: '36rpx', height: '36rpx' }}
            onClick={() => setViewMode('todo')}
          />
          <Image
            className={`view-toggle-icon ${viewMode === 'calendar' ? 'active' : ''}`}
            src={ICON_CALENDAR}
            mode='widthFix'
            style={{ width: '36rpx', height: '36rpx' }}
            onClick={() => setViewMode('calendar')}
          />
          <Image
            className={`view-toggle-icon ${viewMode === 'stats' ? 'active' : ''}`}
            src={ICON_STATS}
            mode='widthFix'
            style={{ width: '36rpx', height: '36rpx' }}
            onClick={() => setViewMode('stats')}
          />
        </View>
      </View>

      {/* 待办视图 */}
      {viewMode === 'todo' && (
      <View className='todo-wrapper'>
      <View className='header'>
        <View className='list-title-row'>
          {editingListName ? (
            <View className='list-title-edit-row'>
              <Input className='list-title-edit-input' value={editNameValue}
                onInput={(e) => setEditNameValue(e.detail.value)}
                onConfirm={saveListName} onBlur={saveListName} focus confirmType='done' />
              <Text className='list-title-edit-dot' style={{ color: currentTheme, fontSize: '28rpx' }}>✓</Text>
            </View>
          ) : (
            <>
              <Text className='title' onClick={() => setShowListPicker(!showListPicker)}>
                {currentList?.title || '加载中...'}
              </Text>
              <Text className='list-switch-icon' onClick={() => setShowListPicker(!showListPicker)}>
                {showListPicker ? '▲' : '▼'}
              </Text>
              <Text className='list-progress' onClick={startEditName}>
                {currentList ? `(${currentList.done}/${currentList.total})` : ''}
              </Text>
              <Text className='list-edit-icon' onClick={startEditName}>✎</Text>
            </>
          )}
        </View>
        <Text className='date'>{dateStr}</Text>
      </View>

      {/* List picker */}
      {showListPicker && (
        <View className='list-picker'>
          <ScrollView scrollY className='list-picker-scroll'>
            {lists.map(list => (
              <View key={list.id}
                className={`list-picker-item ${list.id === currentListId ? 'active' : ''}`}
                onClick={() => switchList(list)}>
                <View className='list-picker-dot' style={{ background: list.color }}></View>
                <Text className='list-picker-name'>{list.title}</Text>
                <Text className='list-picker-count'>{list.done}/{list.total}</Text>
              </View>
            ))}
          </ScrollView>
          <View className='list-picker-new'>
            <Input className='list-picker-input' placeholder='新建清单...'
              value={newListTitle} onInput={(e) => setNewListTitle(e.detail.value)}
              onConfirm={createNewList} />
            <View className='list-picker-add' onClick={createNewList}>+</View>
          </View>
          <View className='list-picker-delete' onClick={deleteCurrentList}>删除当前清单</View>
        </View>
      )}

      {/* Tabs */}
      <View className='tabs'>
        {tabs.map(tab => (
          <View key={tab} className={`tab ${currentTab === tab ? 'active' : ''}`}
            onClick={() => setCurrentTab(tab)}>{TAB_LABELS[tab]}</View>
        ))}
      </View>

      {/* Stats */}
      <View className='stats'>
        <Text className='count'>{total} 项</Text>
        <Text className='progress-text' style={{ color: currentTheme }}>{doneCount} / {total}</Text>
      </View>
      <View className='progress-bar'>
        <View className='fill' style={{
          width: progress + '%',
          background: `linear-gradient(90deg, ${currentTheme}, ${currentTheme}88)`
        }}></View>
      </View>

      {/* 批量操作栏 */}
      {batchMode && (
        <View className='batch-bar'>
          <View className='batch-select-all' onClick={() => {
            if (selectedIds.size === displayTodos.length) {
              setSelectedIds(new Set())
            } else {
              setSelectedIds(new Set(displayTodos.map(t => t.id)))
            }
          }}>
            {selectedIds.size === displayTodos.length ? '☑ 取消全选' : '☐ 全选'} ({selectedIds.size}/{total})
          </View>
          <View className='batch-actions'>
            <View className='batch-btn done' onClick={async () => {
              for (const id of selectedIds) {
                const todo = todos.find(t => t.id === id)
                if (todo && !todo.done) await toggleTodo(todo)
              }
              setSelectedIds(new Set())
              setBatchMode(false)
            }}>
              ✅ 完成
            </View>
            <View className='batch-btn delete' onClick={async () => {
              if (selectedIds.size === 0) return
              for (const id of selectedIds) {
                const todo = todos.find(t => t.id === id)
                if (todo) await deleteTodo(todo)
              }
              setSelectedIds(new Set())
              setBatchMode(false)
            }}>
              🗑️ 删除
            </View>
          </View>
        </View>
      )}

      {/* Todo list */}
      <ScrollView className='todo-scroll' scrollY showScrollbar={false} ref={scrollRef}>
        <View className='todo-list'>
          {currentTab === 'all' && displayTodos.length > 0 ? (
            (() => {
              const groups: { label: string; items: api.TodoItem[] }[] = []
              const groupMap: Record<string, api.TodoItem[]> = {}
              for (const todo of displayTodos) {
                const label = getTabLabel(todo)
                if (!groupMap[label]) groupMap[label] = []
                groupMap[label].push(todo)
              }
              for (const label of ['今天', '明天', '过期', '更早']) {
                if (groupMap[label]) groups.push({ label, items: groupMap[label] })
              }
              return groups.map(group => (
                <View key={group.label}>
                  <View className='date-group-label'>{group.label}</View>
                  {group.items.map(item => (
                    <TodoItemView key={item.id} item={item} onToggle={toggleTodo} onDelete={deleteTodo} onUndoDelete={undoDelete}
                      batchMode={batchMode} selected={selectedIds.has(item.id)} onSelect={handleSelect} />
                  ))}
                </View>
              ))
            })()
          ) : (
            displayTodos.map(item => (
              <TodoItemView key={item.id} item={item} onToggle={toggleTodo} onDelete={deleteTodo} onUndoDelete={undoDelete}
                batchMode={batchMode} selected={selectedIds.has(item.id)} onSelect={handleSelect} />
            ))
          )}
          {displayTodos.length === 0 && (
            <View className='empty'>
              <View className='empty-icon'>✨</View>
              <Text className='empty-text'>清空的感觉真好{'\n'}写点什么吧</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Remind picker */}
      {showRemindPicker && (
        <View className='remind-picker'>
          <Text className='remind-picker-title'>设置提醒</Text>
          <View className='remind-option' onClick={() => { setRemindMinutes(0); setShowRemindPicker(false) }}>立即</View>
          <View className='remind-option' onClick={() => { setRemindMinutes(15); setShowRemindPicker(false) }}>15 分钟后</View>
          <View className='remind-option' onClick={() => { setRemindMinutes(30); setShowRemindPicker(false) }}>30 分钟后</View>
          <View className='remind-option' onClick={() => { setRemindMinutes(60); setShowRemindPicker(false) }}>1 小时后</View>
          <View className='remind-option' onClick={() => { setRemindMinutes(120); setShowRemindPicker(false) }}>2 小时后</View>
          <View className='remind-option' onClick={() => { setRemindMinutes(1440); setShowRemindPicker(false) }}>明天此时</View>
          <View className='remind-option cancel' onClick={() => { setRemindMinutes(null); setShowRemindPicker(false) }}>取消提醒</View>
        </View>
      )}

      {/* Add：过期 tab 不显示输入框 */}
      {currentTab !== 'overdue' && (
      <View className='add-area'>
        <View className='add-row'>
          <Input className='add-input' type='text' placeholder='写点什么...'
            value={inputValue} onInput={(e) => setInputValue(e.detail.value)}
            onConfirm={addTodo} confirmType='done' />
          <View className={`add-remind-btn ${remindMinutes !== null ? 'active' : ''}`}
            onClick={() => setShowRemindPicker(!showRemindPicker)}>
            {remindMinutes !== null ? `⏰ ${remindMinutes >= 1440 ? '明天' : remindMinutes >= 60 ? remindMinutes/60 + 'h' : remindMinutes + 'm'}` : '🔔'}
          </View>
          <View className='add-btn' style={{ background: currentTheme }} onClick={addTodo}>
            <Text style={{ color: '#fff', fontSize: '36rpx' }}>+</Text>
          </View>
        </View>
      </View>
      )}

      {/* Bottom */}
      <View className='bottom-bar'>
        <View className='theme-row'>
          {THEMES.map(t => (
            <View key={t.color} className={`theme-dot ${currentTheme === t.color ? 'active' : ''}`}
              style={{ background: t.bg }} onClick={() => switchTheme(t.color)}></View>
          ))}
        </View>
        <View className='action-row'>
          <View className='action-btn primary' style={{ background: currentTheme }} onClick={shareList}>📤 分享</View>
          <View className='action-btn secondary' onClick={clearDone}>🗑️</View>
          <View className='action-btn secondary' onClick={() => { setBatchMode(!batchMode); setSelectedIds(new Set()) }}>
            {batchMode ? '✕ 取消' : '☐ 批量'}
          </View>
          <View className='action-btn secondary' onClick={() => {
            const next = !darkMode
            setDarkMode(next)
            Taro.setStorageSync('todo_dark', next)
          }}>
            {darkMode ? '☀️' : '🌙'}
          </View>
        </View>
      </View>
      </View>
      )} {/* end todo view conditional */}

      {/* 日历视图 */}
      {viewMode === 'calendar' && (
        <CalendarView lists={lists} todos={todos} setTodos={setTodos} />
      )}

      {/* 统计视图 */}
      {viewMode === 'stats' && (
        <StatsView lists={lists} todos={todos} />
      )}
    </View>
  )
}

// 滑动状态常量
const SWIPE_THRESHOLD = 50

function TodoItemView({ item, onToggle, onDelete, onUndoDelete, batchMode, selected, onSelect }: {
  item: api.TodoItem
  onToggle: (item: api.TodoItem) => void
  onDelete: (item: api.TodoItem) => void
  onUndoDelete?: (item: api.TodoItem) => void
  batchMode?: boolean
  selected?: boolean
  onSelect?: (id: string) => void
}) {
  const [swiping, setSwiping] = useState(false)
  const [swipeX, setSwipeX] = useState(0)
  const [startX, setStartX] = useState(0)
  const [showUndo, setShowUndo] = useState(false)
  const [deletedText, setDeletedText] = useState('')

  const handleTouchStart = (e: any) => {
    const touch = e.touches[0]
    setStartX(touch.clientX)
    setSwiping(true)
  }

  const handleTouchMove = (e: any) => {
    if (!swiping) return
    const touch = e.touches[0]
    const delta = touch.clientX - startX
    setSwipeX(delta)
  }

  const handleTouchEnd = (e: any) => {
    setSwiping(false)
    const touch = e.changedTouches[0]
    const delta = touch.clientX - startX

    if (delta < -SWIPE_THRESHOLD) {
      // 左滑 → 删除
      setDeletedText(item.text)
      onDelete(item)
      setShowUndo(true)
      setTimeout(() => setShowUndo(false), 3000)
    } else if (delta > SWIPE_THRESHOLD) {
      // 右滑 → 勾选
      onToggle(item)
    }
    setSwipeX(0)
  }

  return (
    <View
      className={`todo-item ${item.done ? 'done' : ''} ${batchMode ? 'batch-mode' : ''}`}
      onTouchStart={!batchMode ? handleTouchStart : undefined}
      onTouchMove={!batchMode ? handleTouchMove : undefined}
      onTouchEnd={!batchMode ? handleTouchEnd : undefined}
      onClick={() => {
        if (batchMode && onSelect) {
          onSelect(item.id)
        } else if (Math.abs(swipeX) < 10) {
          onToggle(item)
        }
      }}
    >
      {batchMode ? (
        <View className={`batch-checkbox ${selected ? 'checked' : ''}`}>
          {selected ? '✓' : ''}
        </View>
      ) : (
        <View className='checkbox' style={{
          borderColor: item.done ? 'var(--done)' : 'var(--border)',
          background: item.done ? 'var(--done)' : 'transparent'
        }}>{item.done ? '✓' : ''}</View>
      )}
      <Text className='todo-text'>{item.text}</Text>
      {!batchMode && (
        <View className='delete-btn' onClick={(e) => {
          e.stopPropagation()
          setDeletedText(item.text)
          onDelete(item)
          setShowUndo(true)
          setTimeout(() => setShowUndo(false), 3000)
        }}>✕</View>
      )}

      {showUndo && (
        <View className='undo-toast' onClick={(e) => {
          e.stopPropagation()
          setShowUndo(false)
          if (onUndoDelete) onUndoDelete(item)
        }}>
          撤销
        </View>
      )}
    </View>
  )
}
