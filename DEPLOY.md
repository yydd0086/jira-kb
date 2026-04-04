# KB Pang - 部署指南

## 快速启动（Docker）

```bash
cd ~/Desktop/KB\ Pang
docker compose up --build
```

访问 `http://localhost` 即可使用。

---

## 手动构建

### 后端

```bash
cd ~/Desktop/KB\ Pang/server
npm install
npm run build
npm start
```

### 前端

```bash
cd ~/Desktop/KB\ Pang/client
npm install
npm run build
# 启动 dev server
npm run dev
# 或预览生产构建
npx vite preview --port 5174
```

---

## 局域网访问（LAN）

构建后，其他设备可通过本机 LAN IP 访问：

```bash
# 查看本机 LAN IP
ifconfig | grep "inet " | grep -v 127.0.0.1
# 或
ipconfig getifaddr en0
```

示例：`http://192.168.x.x`

> **注意**：确保防火墙允许 80 端口（或 5174 for dev）。

---

## 数据库备份

SQLite 数据库位于 `~/Desktop/KB\ Pang/server/data/kb-pang.db`

```bash
# 手动备份
cp ~/Desktop/KB\ Pang/server/data/kb-pang.db ~/Desktop/KB\ Pang/server/data/kb-pang-backup-$(date +%Y%m%d).db

# 查看所有备份
ls ~/Desktop/KB\ Pang/server/data/kb-pang-backup-*.db
```

---

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `3001` | API 服务端口 |
| `JWT_SECRET` | `kb-pang-secret-change-in-production` | 生产环境请修改 |

---

## 默认管理员账号

- 邮箱: `admin@KBPang.com`
- 密码: `admin123`

> ⚠️ **首次部署后请立即修改默认密码**

---

## 目录结构

```
KB Pang/
├── server/          # Node.js/Express API
│   ├── src/
│   ├── data/        # SQLite 数据库 (kb-pang.db)
│   └── Dockerfile
├── client/          # React/Vite 前端
│   ├── src/
│   └── Dockerfile
├── nginx.conf       # 生产 Nginx 配置
└── docker-compose.yml
```
