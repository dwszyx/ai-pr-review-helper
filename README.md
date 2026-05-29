# AI PR Review 助手

一个以 AI 辅助分析为核心的 GitHub Pull Request 代码评审工具，帮助开发者提升 PR Review 的效率与质量。

## 核心功能

- **PR 变更总结**：AI 自动分析 PR 的整体目的、影响范围和关键变更，生成简洁可读的中文摘要
- **风险代码识别**：自动检测安全漏洞、空指针、竞态条件、SQL注入、XSS、硬编码凭证、异常处理缺失、性能隐患等
- **Review 建议生成**：针对代码质量（命名、结构、可测试性）提出可操作的中文改进建议
- **逐文件分析**：每个变更文件的变更概要及风险评级
- **Diff 可视化**：Monaco Editor 语法高亮的代码差异对比，AI 建议内联展示
- **多模型支持**：DeepSeek V4 Pro / Flash、Claude Sonnet / Opus、GPT-4o 自由切换
- **API Key 记忆**：浏览器本地存储用过的 Key，切换免重复输入
- **默认 Key 配置**：后台配置默认 API Key 和 GitHub Token，开箱即用

## 技术架构

```
┌─────────────────────────────────────────────────┐
│                   Frontend (React)                │
│   PR Input → Dashboard → DiffViewer              │
│   SummaryPanel / RiskCard / SuggestionList       │
└──────────────────┬──────────────────────────────┘
                   │ REST API (POST /api/review)
                   ▼
┌─────────────────────────────────────────────────┐
│                 Backend (FastAPI)                  │
│                                                    │
│  GitHub Service ←→ GitHub REST API                │
│       │                                            │
│  AI Service ←→ DeepSeek / Claude / GPT (可切换)   │
│       │                                            │
│  Review Pipeline: Diff → Context → LLM → Result   │
└─────────────────────────────────────────────────┘
```

### 模型选择

默认使用 DeepSeek V4 Pro，同时支持：

| 模型 | API 后端 | 特点 |
|------|----------|------|
| DeepSeek V4 Pro | api.deepseek.com | 高精度，适合复杂代码审查 |
| DeepSeek V4 Pro (1M) | api.deepseek.com | Pro 版 + 100万上下文 |
| DeepSeek V4 Flash | api.deepseek.com | 快速响应，低成本 |
| DeepSeek V4 Flash (1M) | api.deepseek.com | Flash 版 + 100万上下文 |
| Claude Sonnet 4.6 | Anthropic | 代码理解深度、200K tokens |
| Claude Opus 4.7 | Anthropic | 最强推理能力 |
| GPT-4o | OpenAI | OpenAI 生态兼容 |

模型通过名称前缀自动路由至对应 API，扩展新模型无需修改路由逻辑。

### 上下文获取方式

1. **PR Metadata**：通过 GitHub REST API 获取 PR 标题、描述、变更统计
2. **文件级 Diff**：逐文件获取 patch 数据，保留完整 diff 上下文
3. **截断策略**：对超大文件（>8000字符）和超大 PR（>180000字符）智能截断
4. **结构化 Prompt**：中文系统提示词引导 LLM 输出可解析的 JSON 结果

### 误报与漏报控制

- **Prompt 工程**：系统提示词要求"仅报告真实问题，不产生误报"
- **严重等级分类**：critical / high / medium / low / info 五级分类
- **多模型交叉验证（扩展方向）**：未来可引入多模型投票机制

### 未来扩展

- **多模型交叉验证**：同时调用两个不同模型，交叉比对风险项
- **Review 历史学习**：记录采纳/忽略的 Review 建议，个性化推荐
- **CI/CD 集成**：作为 GitHub App 直接集成到 PR 流程中
- **自定义规则引擎**：支持团队自定义代码规范检查规则
- **增量分析**：对比多次 commit，仅分析增量变更

## 快速开始

### 环境要求

- Python 3.11+
- Node.js 18+
- npm

### 后端启动

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt

# 配置环境变量
cp .env.example .env
# 编辑 .env 填入你的 API Key 和 GitHub Token

python -m uvicorn app.main:app --reload
```

### 前端启动

```bash
cd frontend
npm install
npm run dev
```

### 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `DEFAULT_API_KEY` | 默认 AI API Key | - |
| `GITHUB_TOKEN` | GitHub Personal Access Token | - |
| `DEFAULT_MODEL` | 默认模型 | `deepseek-v4-pro` |
| `ANTHROPIC_API_KEY` | Anthropic API Key（可选） | - |
| `OPENAI_API_KEY` | OpenAI API Key（可选） | - |
| `MAX_DIFF_SIZE` | 最大 diff 字符数 | `180000` |

### Docker 部署

```bash
cp backend/.env.example backend/.env
# 编辑 backend/.env 填入配置
docker compose up -d
# 访问 http://localhost
```

### 使用方式

1. 打开浏览器访问 `http://localhost:5173`
2. 粘贴 GitHub PR URL（如 `https://github.com/owner/repo/pull/123`）
3. 选择模型（默认 DeepSeek V4 Pro）
4. API Key 可选填（已配置默认 Key 则无需填写）
5. 点击「开始审查」，等待 AI 分析完成
6. 查看审查结果：摘要、风险项、改进建议、代码 Diff

## Demo 视频

[Demo 视频链接](https://your-demo-link.com)

## 项目结构

```
ai-pr-review-helper/
├── backend/
│   ├── app/
│   │   ├── api/routes.py       # API 路由
│   │   ├── models/schemas.py   # Pydantic 数据模型
│   │   ├── services/
│   │   │   ├── github_svc.py   # GitHub REST API 集成
│   │   │   └── reviewer.py     # AI 审查引擎（多模型路由）
│   │   ├── config.py           # 配置管理
│   │   └── main.py             # FastAPI 入口
│   ├── .env.example            # 环境变量模板
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout.tsx      # 页面布局
│   │   │   ├── PRInput.tsx     # PR 输入表单 + 模型选择 + Key 历史
│   │   │   └── DiffViewer.tsx  # Monaco Editor 代码差异查看器
│   │   ├── pages/
│   │   │   └── Dashboard.tsx   # 审查结果展示（摘要/风险/建议/Diff）
│   │   ├── services/api.ts     # API 调用层
│   │   └── types/index.ts      # TypeScript 类型定义
│   ├── Dockerfile
│   ├── nginx.conf
│   └── vite.config.ts
├── docker-compose.yml
└── README.md
```

## Git 工作流

本项目严格遵循议题要求：

- 每个功能模块独立 PR，粒度尽可能小
- PR 标题与描述包含：功能描述、实现思路、测试方式
- 全周期持续交付，commit 时间戳分布在开发周期内
- 主分支代码保持可运行状态

## 开源协议

MIT License
