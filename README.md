# AI PR Review 助手

AI 辅助的 GitHub Pull Request 代码评审工具。输入 PR 链接，自动获取代码变更并智能分析，生成结构化的 Review 报告。

## 功能概览

| 功能 | 说明 |
|------|------|
| PR 变更总结 | AI 自动分析 PR 目的、影响范围，生成中文摘要 |
| 风险代码识别 | 按语言定制规则检测安全漏洞、Bug、性能问题 |
| Review 建议生成 | 针对代码质量提出可操作的中文改进建议 |
| 逐文件分析 | 每个文件的变更概要及风险评级 |
| 批量审查 | 一次输入多个 PR，逐个自动分析 |
| 多模型切换 | DeepSeek Pro/Flash、智谱 GLM 系列、Claude、GPT-4o |
| 用户系统 | 注册登录，数据跨设备 MySQL 同步 |
| 导出报告 | 一键下载纯文本 Review 报告 |

## 系统设计

### 技术架构

```
浏览器 (React + TypeScript + Tailwind)
  │  POST /api/review (JWT 认证)
  ▼
FastAPI 后端 (Python 3.11+)
  ├── GitHub Service ── REST API 获取 PR 元数据与 diff
  ├── AI Service ── 多模型自动路由 (Anthropic / OpenAI 兼容)
  └── 数据层 ── SQLite (用户) + MySQL 8.0 (审查记录)
```

### 模型选择

系统采用多 Provider 架构，根据模型名称前缀自动路由至对应 API：

| 模型 | 路由 | 适用场景 |
|------|------|----------|
| DeepSeek V4 Pro | api.deepseek.com | 默认选择，中文优化，性价比高 |
| DeepSeek V4 Flash | api.deepseek.com | 快速响应，简单审查 |
| 智谱 GLM-4 系列 | open.bigmodel.cn | 免费额度高，国产合规 |
| Claude Sonnet / Opus | Anthropic API | 代码理解深度，复杂逻辑 |
| GPT-4o | OpenAI API | 生态兼容 |

模型名作为请求参数动态传入，无需修改后端代码即可扩展新模型。智谱模型自动缩减 50% 上下文以加速响应。

### 上下文获取方式

1. **PR 元数据**：通过 GitHub REST API 获取标题、描述、变更统计
2. **文件级 Diff**：逐文件获取 unified diff patch，保留完整上下文
3. **智能截断**：单文件 >3000 字符、总量 >80000 字符时截断，确保核心逻辑不丢失
4. **结构化 Prompt**：中文化分段 System Prompt，按语言定制检测规则，引导模型输出标准化 JSON

### 分析准确性保障

- **语言定制规则**：Python 检测 asyncio/异常处理，JS/TS 检测 Promise/XSS/React 竞态，Go 检测 goroutine/error 泄漏
- **通用安全检测**：SQL 注入、硬编码凭证、路径遍历、命令注入、不安全反序列化
- **误报控制**：系统提示词明确要求"仅报告真实问题"，severity 五级分类（critical/high/medium/low/info）
- **JSON 容错解析**：自动修复 AI 输出中的格式问题（尾逗号、换行、Markdown 包裹）
- **失败重试**：API 调用指数退避重试（1s/2s/4s，最多 3 次）

### 响应速度优化

- 上下文智能截断，减少 Token 消耗
- max_tokens 限制 4096，平衡输出完整性与速度
- 请求锁防并发，避免 API 超额限流
- 智谱模型自动使用更小上下文（1.5K/文件、50K/总量）
- Diff 纯文本渲染替代 Monaco Editor，页面秒开

### 未来扩展方向

- **GitHub App 集成**：作为 CI/CD 环节自动触发，评论直接同步至 PR
- **多模型交叉验证**：两模型并行分析，交叉比对降低单一模型偏见
- **Review 偏好学习**：记录开发者采纳/忽略的建议，个性化推荐
- **自定义规则引擎**：团队级代码规范检查，支持正则/AST 规则
- **增量分析**：对比多次 commit，仅分析增量变更
- **多语言增强**：支持 Rust、Java、C++ 等更多语言的定制规则

## 快速开始

### 环境要求

- Python 3.11+
- Node.js 18+
- MySQL 8.0

### 后端

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env  # 编辑填入 API Key
python -m uvicorn app.main:app --reload
```

### 前端

```bash
cd frontend
npm install
npm run dev
```

浏览器访问 `http://localhost:5173`，注册账号后即可使用。

### Docker

```bash
cp backend/.env.example backend/.env
docker compose up -d
```

### 环境变量

| 变量 | 说明 |
|------|------|
| `DEFAULT_API_KEY` | 默认 AI API Key |
| `GITHUB_TOKEN` | GitHub Personal Access Token |
| `MYSQL_USER` / `MYSQL_PASSWORD` | MySQL 连接信息 |
| `JWT_SECRET` | JWT 签名密钥 |

## 项目结构

```
├── backend/
│   ├── app/
│   │   ├── api/           # API 路由 (review, auth, data)
│   │   ├── auth/          # 认证模块 (JWT, 密码)
│   │   ├── models/        # Pydantic Schema
│   │   ├── services/      # GitHub + AI 服务
│   │   └── config.py
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/    # PRInput, DiffViewer, HistoryPanel
│   │   ├── pages/         # Dashboard, Login, Register
│   │   └── services/      # API 调用 + 认证上下文
│   ├── Dockerfile + nginx.conf
│   └── vite.config.ts
├── docker-compose.yml
└── README.md
```

## 开发规范

- 每个功能独立 PR，粒度尽可能小
- PR 描述包含功能说明、实现思路、测试方式
- Commit 时间戳分布在开发周期内，全周期持续交付
- 主分支代码保持可运行状态

## Demo 视频

[Demo 视频 - B站](https://www.bilibili.com/video/BV122Vn6BEqW/)

## 开源协议

MIT License
