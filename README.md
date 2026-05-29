# AI PR Review 助手

一个以 AI 辅助分析为核心的 GitHub Pull Request 代码评审工具，帮助开发者提升 PR Review 的效率与质量。

## 核心功能

- **PR 变更总结**：AI 自动分析 PR 的整体目的、影响范围和关键变更，生成简洁可读的摘要
- **风险代码识别**：自动检测安全漏洞、空指针、竞态条件、SQL注入、XSS、硬编码凭证、异常处理缺失、性能隐患等
- **Review 建议生成**：针对代码质量（命名、结构、可测试性）提出可操作的改进建议
- **逐文件分析**：每个变更文件的变更概要及风险评级
- **Diff 可视化**：语法高亮的代码差异对比，AI 建议内联展示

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
│  AI Service ←→ Claude / GPT / DeepSeek (可切换)   │
│       │                                            │
│  Review Pipeline: Diff → Context → LLM → Result   │
└─────────────────────────────────────────────────┘
```

### 模型选择

默认使用 Claude Sonnet 4.6，具备以下优势：

| 特性 | 优势 |
|------|------|
| 代码理解深度 | 对复杂代码逻辑、跨文件依赖有较强理解 |
| 上下文窗口 | 200K tokens，可处理大型 PR |
| 安全性分析 | 在 OWASP Top 10 等安全模式识别上表现稳定 |

同时支持 OpenAI 兼容 API（GPT-4o、DeepSeek 等），可在请求中通过 `model` 参数动态切换。多模型支持架构设计使得未来可集成不同供应商，按需选择性价比最优的模型。

### 上下文获取方式

1. **PR Metadata**：通过 GitHub REST API 获取 PR 标题、描述、变更统计
2. **文件级 Diff**：逐文件获取 patch 数据，保留完整 diff 上下文
3. **截断策略**：对超大文件（>8000字符）和超大 PR（>180000字符）进行智能截断，核心逻辑不丢失
4. **结构化 Prompt**：将上下文组织为结构化 prompt，引导 LLM 输出可解析的 JSON 结果

### 误报与漏报控制

- **Prompt 工程**：系统提示词明确要求"仅报告真实问题，不产生误报"
- **严重等级分类**：critical / high / medium / low / info 五级分类，低优先级问题不影响核心判断
- **多模型交叉验证（扩展方向）**：未来可引入多模型投票机制，降低单一模型偏见

### 未来扩展

- **多模型交叉验证**：同时调用两个不同模型，交叉比对风险项
- **Review 历史学习**：记录开发者采纳/忽略的 Review 建议，个性化推荐
- **CI/CD 集成**：作为 GitHub App 直接集成到 PR 流程中
- **自定义规则引擎**：支持团队自定义代码规范检查规则
- **增量分析**：对比多次 commit，仅分析增量变更

## 快速开始

### 环境要求

- Python 3.11+
- Node.js 18+
- pnpm（推荐）或 npm

### 后端启动

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt

# 配置环境变量
cp .env.example .env
# 编辑 .env 填入你的 API Key

python -m uvicorn app.main:app --reload
```

### 前端启动

```bash
cd frontend
pnpm install  # 或 npm install
pnpm dev      # 或 npm run dev
```

### 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `ANTHROPIC_API_KEY` | Anthropic API Key | - |
| `OPENAI_API_KEY` | OpenAI API Key（可选） | - |
| `GITHUB_TOKEN` | GitHub Personal Access Token | - |
| `DEFAULT_MODEL` | 默认模型 | `claude-sonnet-4-6` |
| `MAX_DIFF_SIZE` | 最大 diff 字符数 | `180000` |

### Docker 部署（推荐）

```bash
# 1. 配置环境变量
cp backend/.env.example backend/.env
# 编辑 backend/.env 填入你的 API Key

# 2. 启动服务
docker compose up -d

# 3. 访问 http://localhost
```

### 使用方式

1. 在页面输入框中粘贴 GitHub PR URL（如 `https://github.com/owner/repo/pull/123`）
2. （可选）填入 GitHub Token 以访问私有仓库
3. 填入 API Key 并选择模型
4. 点击「开始审查」，等待 AI 分析完成
5. 查看审查结果：摘要、风险项、改进建议、逐文件分析

## Demo 视频

[Demo 视频链接](https://your-demo-link.com)

## 项目结构

```
ai-pr-review-helper/
├── backend/
│   ├── app/
│   │   ├── api/          # API 路由
│   │   ├── models/       # Pydantic 数据模型
│   │   ├── services/     # 业务逻辑层
│   │   ├── config.py     # 配置管理
│   │   └── main.py       # FastAPI 入口
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/   # React 组件
│   │   ├── pages/        # 页面组件
│   │   ├── services/     # API 调用层
│   │   └── types/        # TypeScript 类型
│   └── package.json
└── README.md
```

## Git 工作流

本项目严格遵循议题要求：

- 每个功能模块独立 PR，粒度尽可能小
- PR 标题与描述包含：功能说明、实现思路、测试方式
- 全周期持续交付，commit 时间戳分布在开发周期内
- 主分支代码保持可运行状态

## 开源协议

MIT License
