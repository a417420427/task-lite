// API 封装层
import Taro from '@tarojs/taro'

const BASE_URL = 'http://39.106.172.134:3001/api'

// 用户 ID（简单版本：生成设备 ID）
function getUserId(): string {
  try {
    let id = Taro.getStorageSync('user_id')
    if (!id) {
      id = 'device_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 8)
      Taro.setStorageSync('user_id', id)
    }
    return id
  } catch {
    return 'unknown'
  }
}

async function request<T>(method: string, path: string, data?: any): Promise<T> {
  try {
    const res = await Taro.request({
      url: `${BASE_URL}${path}`,
      method: method as any,
      data,
      header: {
        'Content-Type': 'application/json',
        'x-user-id': getUserId()
      },
      timeout: 10000
    })
    return res.data as T
  } catch (err: any) {
    console.error('API 请求失败:', path, err)
    throw err
  }
}

// ===== 用户 =====

export async function login() {
  return request<{ user: any }>('POST', '/auth/login', {
    userId: getUserId(),
    nickname: '用户'
  })
}

// ===== 清单 =====

export interface ListItem {
  id: string
  user_id: string
  title: string
  color: string
  sort_order: number
  created_at: string
  updated_at: string
  total: number
  done: number
}

export async function getLists() {
  return request<{ lists: ListItem[] }>('GET', '/lists')
}

export async function createList(title: string, color?: string) {
  return request<{ list: ListItem }>('POST', '/lists', { title, color })
}

export async function updateList(id: string, data: { title?: string; color?: string }) {
  return request<{ list: ListItem }>('PUT', `/lists/${id}`, data)
}

export async function deleteList(id: string) {
  return request<{ success: boolean }>('DELETE', `/lists/${id}`)
}

export async function reorderList(id: string, sort_order: number) {
  return request<{ success: boolean }>('PUT', `/lists/${id}/order`, { sort_order })
}

// ===== 待办 =====

export interface TodoItem {
  id: string
  list_id: string
  text: string
  done: number
  sort_order: number
  remind_at: string | null
  created_at: string
  updated_at: string
}

export async function getTodos(listId: string) {
  return request<{ todos: TodoItem[] }>('GET', `/todos/${listId}`)
}

export async function addTodo(listId: string, text: string, remind_at?: string | null, created_at?: string | null) {
  return request<{ todo: TodoItem }>('POST', `/todos/${listId}`, { text, remind_at, created_at })
}

export async function toggleTodo(listId: string, todoId: string) {
  return request<{ todo: TodoItem }>('PUT', `/todos/${listId}/toggle/${todoId}`)
}

export async function deleteTodo(listId: string, todoId: string) {
  return request<{ success: boolean }>('DELETE', `/todos/${listId}/${todoId}`)
}

export async function reorderTodos(listId: string, order: { id: string; sort_order: number }[]) {
  return request<{ success: boolean }>('POST', `/todos/${listId}/reorder`, { order })
}
