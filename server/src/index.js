const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3001;

// 确保 data 目录存在
const dataDir = path.join(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 中间件
app.use(cors());
app.use(express.json());

// 请求日志
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// 路由
const { auth } = require('./middleware/auth');
const indexRoutes = require('./routes/index');
const listsRoutes = require('./routes/lists');
const todosRoutes = require('./routes/todos');

app.use('/api', indexRoutes);
app.use('/api/lists', auth, listsRoutes);
app.use('/api/todos', auth, todosRoutes);

// 错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).json({ error: '服务器内部错误' });
});

// 启动
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ 待办服务已启动，端口: ${PORT}`);
  console.log(`   本地: http://localhost:${PORT}`);
  console.log(`   健康检查: http://localhost:${PORT}/api/health`);
});
