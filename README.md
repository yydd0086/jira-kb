# Jira KB - 知识库管理系统

一款类似 Confluence/Notion 的团队知识库系统。

## 快速启动

### 1. 初始化数据库

```bash
cd server
npm install
npm run db:init
```

### 2. 启动后端服务

```bash
npm run dev
```

后端服务将在 http://localhost:3001 启动

### 3. 启动前端

在另一个终端：

```bash
cd client
npm install
npm run dev
```

前端将在 http://localhost:5173 启动

### 4. 登录

打开 http://localhost:5173，使用默认管理员账户登录：

- **邮箱:** admin@jirakb.com
- **密码:** admin123

## 功能特性

- ✅ **空间管理** - 创建和管理知识空间
- ✅ **页面层级** - 支持父子页面嵌套
- ✅ **富文本编辑** - 基于 TipTap 的 Markdown 编辑器
- ✅ **版本历史** - 页面保存快照，可恢复
- ✅ **全文搜索** - 支持 ⌘K 快捷键唤起搜索
- ✅ **用户系统** - 注册、登录、JWT 认证
- 🔜 **权限管理** - 空间/页面级访问控制（开发中）
- 🔜 **评论功能**（开发中）
- 🔜 **导出 PDF/Markdown**（开发中）

## 技术栈

**前端:** React 18 + Vite + Tailwind CSS + TipTap + Zustand
**后端:** Express.js + SQLite (better-sqlite3) + JWT
