# KB Pang - 团队知识库管理系统

一款类似 Confluence/Notion 的团队知识库系统，支持多空间（多租户）隔离。

## 快速启动

### 1. 安装依赖并初始化数据库

```bash
# 后端
cd server && npm install && npm run db:init

# 前端
cd client && npm install
```

### 2. 启动服务

```bash
# 终端 1: 后端
cd server && npm run dev
# → http://localhost:3001

# 终端 2: 前端
cd client && npm run dev
# → http://localhost:5174
```

### 3. 登录

打开 http://localhost:5174，使用默认管理员账户：

- **邮箱:** admin@jirakb.com
- **密码:** admin123

## 功能特性

- ✅ **多空间隔离** - 每个空间独立管理成员和数据
- ✅ **页面层级** - 支持父子页面嵌套
- ✅ **富文本编辑** - 基于 TipTap 的 Markdown 编辑器
- ✅ **版本历史** - 页面保存快照，可恢复
- ✅ **全文搜索** - 支持 ⌘K 快捷键唤起搜索
- ✅ **用户系统** - 注册、登录、JWT 认证
- ✅ **邀请机制** - 通过邀请码注册，支持管理员邀请
- ✅ **审计日志** - 记录关键操作（登录、页面变更等）
- ✅ **页面导出** - 支持 PDF 导出
- 🔜 **评论功能**（开发中）
- 🔜 **模板系统**（开发中）
- 🔜 **站内通知**（开发中）
- 🔜 **实时协作**（规划中）

## 技术栈

**前端:** React 18 + Vite + Tailwind CSS + TipTap + Zustand + Socket.IO
**后端:** Express.js + SQLite (better-sqlite3) + JWT + Socket.IO

## 项目结构

```
KB Pang/
├── client/          # React 前端
│   └── src/
│       ├── pages/       # 页面组件
│       ├── components/ # 可复用组件
│       ├── store.js    # Zustand 状态管理
│       └── socketContext.jsx  # WebSocket 上下文
├── server/          # Express 后端
│   └── src/
│       ├── routes/      # API 路由
│       ├── services/    # 业务逻辑
│       ├── middleware/  # 中间件
│       └── db/          # 数据库初始化
├── data/            # SQLite 数据库文件
└── IMPLEMENTATION_PLAN.md  # 详细开发路线图
```
