const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb, saveDb } = require('../db');

const router = Router();

// 获取用户的所有清单
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const result = db.exec(`SELECT * FROM lists WHERE user_id = '${req.userId}' ORDER BY sort_order ASC, created_at ASC`);
    const lists = result.length ? rowsToObjects(result[0]) : [];

    // 附带待办统计
    const listsWithCount = lists.map(list => {
      const totalR = db.exec(`SELECT COUNT(*) as c FROM todos WHERE list_id = '${list.id}'`);
      const doneR = db.exec(`SELECT COUNT(*) as c FROM todos WHERE list_id = '${list.id}' AND done = 1`);
      const total = totalR.length ? totalR[0].values[0][0] : 0;
      const done = doneR.length ? doneR[0].values[0][0] : 0;
      return { ...list, total, done };
    });

    res.json({ lists: listsWithCount });
  } catch (err) {
    console.error('获取清单失败:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 创建清单
router.post('/', async (req, res) => {
  try {
    const { title, color } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: '清单名称不能为空' });
    }

    const db = await getDb();
    const id = uuidv4();
    const safeTitle = title.trim().replace(/'/g, "''");
    const safeColor = (color || '#6C5CE7').replace(/'/g, "''");

    const maxR = db.exec(`SELECT MAX(sort_order) as m FROM lists WHERE user_id = '${req.userId}'`);
    const maxOrder = (maxR.length && maxR[0].values[0][0]) || 0;

    db.run(`INSERT INTO lists (id, user_id, title, color, sort_order) VALUES ('${id}', '${req.userId}', '${safeTitle}', '${safeColor}', ${maxOrder + 1})`);
    saveDb();

    const listR = db.exec(`SELECT * FROM lists WHERE id = '${id}'`);
    const list = listR.length ? rowsToObjects(listR[0])[0] : null;
    res.json({ list });
  } catch (err) {
    console.error('创建清单失败:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 更新清单
router.put('/:id', async (req, res) => {
  try {
    const { title, color } = req.body;
    const db = await getDb();

    const checkR = db.exec(`SELECT * FROM lists WHERE id = '${req.params.id}' AND user_id = '${req.userId}'`);
    if (!checkR.length || !checkR[0].values.length) {
      return res.status(404).json({ error: '清单不存在' });
    }

    if (title !== undefined) {
      const safeTitle = title.trim().replace(/'/g, "''");
      db.run(`UPDATE lists SET title = '${safeTitle}', updated_at = datetime('now') WHERE id = '${req.params.id}'`);
    }
    if (color !== undefined) {
      const safeColor = color.replace(/'/g, "''");
      db.run(`UPDATE lists SET color = '${safeColor}', updated_at = datetime('now') WHERE id = '${req.params.id}'`);
    }
    saveDb();

    const updatedR = db.exec(`SELECT * FROM lists WHERE id = '${req.params.id}'`);
    const list = updatedR.length ? rowsToObjects(updatedR[0])[0] : null;
    res.json({ list });
  } catch (err) {
    console.error('更新清单失败:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 删除清单
router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const checkR = db.exec(`SELECT * FROM lists WHERE id = '${req.params.id}' AND user_id = '${req.userId}'`);
    if (!checkR.length || !checkR[0].values.length) {
      return res.status(404).json({ error: '清单不存在' });
    }

    db.run(`DELETE FROM todos WHERE list_id = '${req.params.id}'`);
    db.run(`DELETE FROM lists WHERE id = '${req.params.id}'`);
    saveDb();
    res.json({ success: true });
  } catch (err) {
    console.error('删除清单失败:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 排序
router.put('/:id/order', async (req, res) => {
  try {
    const { sort_order } = req.body;
    const db = await getDb();
    db.run(`UPDATE lists SET sort_order = ${sort_order} WHERE id = '${req.params.id}' AND user_id = '${req.userId}'`);
    saveDb();
    res.json({ success: true });
  } catch (err) {
    console.error('排序失败:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 工具：将 sql.js 查询结果转为对象数组
function rowsToObjects(result) {
  const cols = result.columns;
  return result.values.map(row => {
    const obj = {};
    cols.forEach((col, i) => { obj[col] = row[i]; });
    return obj;
  });
}

module.exports = router;
