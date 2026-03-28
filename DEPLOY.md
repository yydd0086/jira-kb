# Jira KB - 云端部署指南

## 准备工作

### 1. 创建 Supabase 数据库（免费 500MB）

1. 访问 [supabase.com](https://supabase.com) 注册账号
2. 点击 **New Project** → 创建新项目
3. 等待项目创建完成（约 2 分钟）
4. 进入项目 → **Settings** → **Database** → 找到 **Connection string**
5. 复制 **URI** 格式的连接字符串，类似：
   ```
   postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres
   ```

### 2. 配置数据库

在本地先测试连接是否正常：

```bash
export DATABASE_URL="postgresql://postgres.xxx:password@xxx.pooler.supabase.com:6543/postgres"
cd server
npm run db:setup
```

看到 `🎉 Database setup complete!` 即成功。

---

## 部署后端

### 方案 A: Railway（推荐，简单）

1. 访问 [railway.app](https://railway.app) 用 GitHub 登录
2. 点击 **New Project** → **Deploy from GitHub repo**
3. 选择仓库， Railway 会自动检测 Node.js 项目
4. 在 **Variables** 添加环境变量：
   - `DATABASE_URL` = 你的 Supabase 连接字符串
   - `NODE_ENV` = `production`
   - `JWT_SECRET` = 随机字符串（自己定义）
5. Railway 会自动构建并部署
6. 部署完成后，复制 Railway 给的域名（例如：`jira-kb-server.up.railway.app`）

### 方案 B: Render

1. 访问 [render.com](https://render.com) 用邮箱注册
2. **New** → **Web Service**
3. 连接 GitHub 仓库
4. 设置：
   - **Root Directory**: `server`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. 添加环境变量（同上）
6. 部署后获取域名

---

## 部署前端

### Vercel（推荐）

1. 访问 [vercel.com](https://vercel.com) 用 GitHub 登录
2. **Add New** → **Project** → 导入 `client` 文件夹
3. **Framework Preset**: Vite
4. **Build Command**: `npm run build`
5. **Output Directory**: `dist`
6. 添加环境变量：
   - `VITE_API_URL` = 你的后端地址（例如 `https://jira-kb-server.up.railway.app`）
7. 点击 **Deploy**
8. 部署完成后会获得 Vercel 域名（例如：`jira-kb.vercel.app`）

---

## 更新 Vercel 代理配置

部署完成后，修改 `vercel.json`，把 `YOUR-BACKEND-APP.up.railway.app` 换成你的实际后端地址：

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://你的后端地址.up.railway.app/api/:path*" }
  ]
}
```

然后重新部署。

---

## 完整部署流程总结

```
Supabase（数据库）
    ↓ 连接字符串
Railway（后端 Node.js API）
    ↓ 域名
Vercel（前端 React）
    ↓ 访问地址
用户 → https://jira-kb.vercel.app
```

---

## 默认登录账号

- 邮箱: `admin@jirakb.com`
- 密码: `admin123`

（首次部署后访问 `/api/auth/login` 或前端登录页即可）

---

## 如果想继续本地开发

```bash
# 后端
export DATABASE_URL="postgresql://..."  # 你的 Supabase 连接字符串
cd server && npm run dev

# 前端（新终端）
cd client && npm run dev
```

注意：本地开发时前端会自动代理 `/api` 到 `localhost:3001`，不需要改代码。
