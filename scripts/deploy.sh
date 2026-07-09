#!/bin/bash
# 部署待办小程序后端到服务器
# 使用: bash scripts/deploy.sh

SERVER="root@39.106.172.134"
SERVER_PORT="22"
REMOTE_DIR="~/workspace/todo-weapp-server"
LOCAL_SERVER_DIR="server"

set -e

echo "📦 同步后端代码到服务器..."
rsync -avz --delete \
  -e "ssh -p $SERVER_PORT" \
  --exclude "node_modules" \
  --exclude "data" \
  "$LOCAL_SERVER_DIR/" "$SERVER:$REMOTE_DIR/"

echo "🔧 在服务器上安装依赖并启动..."
ssh -p $SERVER_PORT $SERVER "
  cd $REMOTE_DIR && \
  npm install --production && \
  node src/db/migrate.js && \
  echo '✅ 数据库初始化完成'
"

echo "🔄 重启服务..."
ssh -p $SERVER_PORT $SERVER "
  # 杀掉旧进程
  kill \$(cat $REMOTE_DIR/server.pid 2>/dev/null) 2>/dev/null || true
  sleep 1
  # 启动新进程
  cd $REMOTE_DIR && nohup node src/index.js > $REMOTE_DIR/server.log 2>&1 &
  echo \$! > $REMOTE_DIR/server.pid
  sleep 2
  echo '✅ 服务已启动 (PID: ' \$(cat $REMOTE_DIR/server.pid) ')'
  curl -s http://localhost:3001/api/health
"

echo ""
echo "✅ 部署完成！"
