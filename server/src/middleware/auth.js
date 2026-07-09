// 认证中间件（简化版：通过 header 传递用户标识）
// 后续可以升级为微信登录 code 换取 openid
function auth(req, res, next) {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: '缺少用户标识' });
  }
  req.userId = userId;
  next();
}

module.exports = { auth };
