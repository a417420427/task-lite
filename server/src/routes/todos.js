const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb, saveDb } = require('../db');

const router = Router();

// 工具函数
function rowsToObjects(result) {
  if (!result || !result.columns) return [];
  const cols = result.columns;
  return result.values.map(row => {
    const obj = {};
    cols.forEach((col, i) => { obj[col] = row[i]; });
    return obj;
  });
}

// 获取清单下的待办
router.get('/:listId', async (req, res) => {
  try {
    const db = await getDb();
    const listR = db.exec(`SELECT * FROM lists WHERE id = '${req.params.listId}' AND user_id = '${req.userId}'`);
    if (!listR.length || !listR[0].values.length) {
      return res.status(404).json({ error: '清单不存在' });
    }

    const result = db.exec(`SELECT * FROM todos WHERE list_id = '${req.params.listId}' ORDER BY sort_order ASC, created_at ASC`);
    const todos = result.length ? rowsToObjects(result[0]) : [];
    res.json({ todos });
  } catch (err) {
    console.error('获取待办失败:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 添加待办
router.post('/:listId', async (req, res) => {
  try {
    const { text, remind_at, created_at } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: '内容不能为空' });
    }

    const db = await getDb();
    const listR = db.exec(`SELECT * FROM lists WHERE id = '${req.params.listId}' AND user_id = '${req.userId}'`);
    if (!listR.length || !listR[0].values.length) {
      return res.status(404).json({ error: '清单不存在' });
    }

    const id = uuidv4();
    const safeText = text.trim().replace(/'/g, "''");
    const maxR = db.exec(`SELECT MAX(sort_order) as m FROM todos WHERE list_id = '${req.params.listId}'`);
    const maxOrder = (maxR.length && maxR[0].values[0][0]) || 0;

    const remindVal = remind_at ? `'${remind_at.replace(/'/g, "''")}'` : 'NULL';
    const createdAtVal = created_at ? `'${created_at.replace(/'/g, "''")}'` : 'NULL';
    if (created_at) {
      db.run(`INSERT INTO todos (id, list_id, text, sort_order, remind_at, created_at) VALUES ('${id}', '${req.params.listId}', '${safeText}', ${maxOrder + 1}, ${remindVal}, ${createdAtVal})`);
    } else {
      db.run(`INSERT INTO todos (id, list_id, text, sort_order, remind_at) VALUES ('${id}', '${req.params.listId}', '${safeText}', ${maxOrder + 1}, ${remindVal})`);
    }
    saveDb();

    const todoR = db.exec(`SELECT * FROM todos WHERE id = '${id}'`);
    const todo = todoR.length ? rowsToObjects(todoR[0])[0] : null;
    res.json({ todo });
  } catch (err) {
    console.error('添加待办失败:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 切换完成状态
router.put('/:listId/toggle/:todoId', async (req, res) => {
  try {
    const db = await getDb();
    const todoR = db.exec(`
      SELECT t.* FROM todos t
      JOIN lists l ON t.list_id = l.id
      WHERE t.id = '${req.params.todoId}' AND t.list_id = '${req.params.listId}' AND l.user_id = '${req.userId}'
    `);

    if (!todoR.length || !todoR[0].values.length) {
      return res.status(404).json({ error: '待办不存在' });
    }

    const current = todoR[0].values[0][3]; // done 列
    const newDone = current === 0 || current === null ? 1 : 0;
    db.run(`UPDATE todos SET done = ${newDone}, updated_at = datetime('now') WHERE id = '${req.params.todoId}'`);
    saveDb();

    const updatedR = db.exec(`SELECT * FROM todos WHERE id = '${req.params.todoId}'`);
    const todo = updatedR.length ? rowsToObjects(updatedR[0])[0] : null;
    res.json({ todo });
  } catch (err) {
    console.error('切换状态失败:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 删除待办
router.delete('/:listId/:todoId', async (req, res) => {
  try {
    const db = await getDb();
    const todoR = db.exec(`
      SELECT t.* FROM todos t
      JOIN lists l ON t.list_id = l.id
      WHERE t.id = '${req.params.todoId}' AND t.list_id = '${req.params.listId}' AND l.user_id = '${req.userId}'
    `);

    if (!todoR.length || !todoR[0].values.length) {
      return res.status(404).json({ error: '待办不存在' });
    }

    db.run(`DELETE FROM todos WHERE id = '${req.params.todoId}'`);
    saveDb();
    res.json({ success: true });
  } catch (err) {
    console.error('删除待办失败:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 批量更新排序
router.post('/:listId/reorder', async (req, res) => {
  try {
    const { order } = req.body;
    if (!Array.isArray(order)) {
      return res.status(400).json({ error: '参数错误' });
    }

    const db = await getDb();
    const transaction = db.run('BEGIN TRANSACTION');
    for (const item of order) {
      db.run(`UPDATE todos SET sort_order = ${item.sort_order} WHERE id = '${item.id}'`);
    }
    db.run('COMMIT');
    saveDb();
    res.json({ success: true });
  } catch (err) {
    console.error('排序失败:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
