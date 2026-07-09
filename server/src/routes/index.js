const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const https = require('https');
const { getDb, saveDb } = require('../db');

const router = Router();

// 健康检查
router.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// 匿名登录（设备 ID / 兼容旧版）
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

// 微信静默登录 — 用 code 换 openid，自动创建用户
router.post('/auth/wx-login', async (req, res) => {
  try {
    const { code } = req.query;
    if (!code) {
      return res.status(400).json({ error: '缺少 code' });
    }

    const APPID = process.env.WX_APPID || 'wx91ab130a04745bd8';
    const SECRET = process.env.WX_SECRET;

    if (!SECRET) {
      return res.status(500).json({ error: '微信登录未配置(WX_SECRET)' });
    }

    const url = 'https://api.weixin.qq.com/sns/jscode2session?appid=' + APPID +
      '&secret=' + SECRET + '&js_code=' + encodeURIComponent(code) + '&grant_type=authorization_code';

    https.get(url, (response) => {
      let data = '';
      response.on('data', (chunk) => { data += chunk; });
      response.on('end', async () => {
        try {
          const result = JSON.parse(data);
          if (result.errcode) {
            console.error('微信 API 错误:', result);
            return res.status(400).json({ error: '微信登录失败', detail: result.errmsg });
          }
          const openid = result.openid;
          if (!openid) {
            return res.status(400).json({ error: '未获取到 openid' });
          }

          const db = await getDb();
          let user = db.exec('SELECT * FROM users WHERE id = ?', [openid]);

          if (!user.length || user[0].values.length === 0) {
            db.run('INSERT INTO users (id, nickname) VALUES (?, ?)', [openid, '微信用户']);
            const listId = uuidv4();
            db.run('INSERT INTO lists (id, user_id, title, color) VALUES (?, ?, ?, ?)', [
              listId, openid, '默认清单', '#6C5CE7'
            ]);
            saveDb();
            user = db.exec('SELECT * FROM users WHERE id = ?', [openid]);
          }

          const rows = user[0].values;
          const cols = user[0].columns;
          const userObj = {};
          cols.forEach((col, i) => { userObj[col] = rows[0][i]; });

          res.json({ openid, user: userObj });
        } catch (e) {
          console.error('解析微信登录响应失败:', e);
          res.status(500).json({ error: '服务器错误' });
        }
      });
    }).on('error', (e) => {
      console.error('请求微信 API 失败:', e);
      res.status(500).json({ error: '网络错误' });
    });
  } catch (err) {
    console.error('微信登录错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
