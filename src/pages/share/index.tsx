import { View, Text, Input, ScrollView } from '@tarojs/components'
import { useLoad } from '@tarojs/taro'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import * as api from '../../services/api'
import './index.scss'

export default function SharePage() {
  const [listTitle, setListTitle] = useState('加载中...')
  const [todos, setTodos] = useState<api.TodoItem[]>([])
  const [inputValue, setInputValue] = useState('')
  const [listId, setListId] = useState('')
  const [loading, setLoading] = useState(true)

  useLoad(async (opt) => {
    const id = (opt as any)?.listId || ''
    if (!id) {
      setLoading(false)
      return
    }
    setListId(id)
    try {
      await api.login()
      const listRes = await api.getLists()
      const list = listRes.lists.find(l => l.id === id)
      if (list) setListTitle(list.title)
      const todoRes = await api.getTodos(id)
      setTodos(todoRes.todos)
    } catch {
      Taro.showToast({ title: '加载失败', icon: 'none' })
    }
    setLoading(false)
  })

  const addSharedTodo = async () => {
    const text = inputValue.trim()
    if (!text || !listId) return
    try {
      const res = await api.addTodo(listId, text)
      setTodos(prev => [...prev, res.todo])
      setInputValue('')
    } catch {}
  }

  const toggleShared = async (todo: api.TodoItem) => {
    try {
      const res = await api.toggleTodo(todo.list_id, todo.id)
      setTodos(prev => prev.map(t => t.id === todo.id ? res.todo : t))
    } catch {}
  }

  if (loading) {
    return (
      <View className='share-container'>
        <Text className='share-loading'>加载中...</Text>
      </View>
    )
  }

  if (!listId) {
    return (
      <View className='share-container'>
        <View className='share-empty'>
          <Text className='share-empty-icon'>📋</Text>
          <Text className='share-empty-title'>暂无共享清单</Text>
          <Text className='share-empty-desc'>在首页创建一个清单，分享给好友即可协作编辑</Text>
        </View>
      </View>
    )
  }

  return (
    <View className='share-container'>
      <View className='share-header'>
        <Text className='share-title'>{listTitle}</Text>
        <Text className='share-subtitle'>共享协作清单 · 所有人可编辑</Text>
      </View>

      <ScrollView className='share-scroll' scrollY showScrollbar={false}>
        {todos.map(item => (
          <View
            key={item.id}
            className={`share-item ${item.done ? 'done' : ''}`}
            onClick={() => toggleShared(item)}
          >
            <View className='share-checkbox' style={{
              borderColor: item.done ? 'var(--done)' : 'var(--border)',
              background: item.done ? 'var(--done)' : 'transparent'
            }}>
              {item.done ? '✓' : ''}
            </View>
            <Text className='share-text'>{item.text}</Text>
          </View>
        ))}
        {todos.length === 0 && (
          <View className='share-empty-items'>
            <Text>暂无待办，添加一条吧</Text>
          </View>
        )}
      </ScrollView>

      <View className='share-add'>
        <Input
          className='share-input'
          placeholder='添加待办...'
          value={inputValue}
          onInput={(e) => setInputValue(e.detail.value)}
          onConfirm={addSharedTodo}
          confirmType='done'
        />
        <View className='share-add-btn' onClick={addSharedTodo}>+</View>
      </View>
    </View>
  )
}
