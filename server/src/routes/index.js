const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb, saveDb } = require('../db');

const router = Router();

// 健康检查
router.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// 用户注册/登录
router.post('/auth/login', async (req, res) => {
  try {
    const { userId, nickname } = req.body;
    if (!userId) {
      return res.status(400).json({ error: '缺少用户标识' });
    }

    const db = await getDb();
    let user = db.exec(`SELECT * FROM users WHERE id = '${userId}'`);

    if (!user.length || user[0].values.length === 0) {
      const safeNick = (nickname || '用户').replace(/'/g, "''");
      db.run(`INSERT INTO users (id, nickname) VALUES ('${userId}', '${safeNick}')`);

      // 为新用户创建默认清单
      const listId = uuidv4();
      db.run(`INSERT INTO lists (id, user_id, title, color) VALUES ('${listId}', '${userId}', '默认清单', '#6C5CE7')`);
      saveDb();

      user = db.exec(`SELECT * FROM users WHERE id = '${userId}'`);
    }

    const rows = user[0].values;
    const cols = user[0].columns;
    const userObj = {};
    cols.forEach((col, i) => { userObj[col] = rows[0][i]; });

    res.json({ user: userObj });
  } catch (err) {
    console.error('登录错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
