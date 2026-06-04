# AI 旅游团建图文生成工作台

一个纯前端多 New API 中转站工作台，用于生成旅游 / 团建小红书图片和文案。

## 功能

- 顶部“接口配置”弹框维护多份 New API 中转站配置
- 每份配置包含 `baseUrl`、`apiKey`、模型列表
- 文案模块可选择任意一份 New API 配置和文案模型
- 图片模块可选择另一份 New API 配置和图片模型
- 每份配置可独立拉取 OpenAI 兼容中转站模型列表
- 文案接口调用 `/v1/chat/completions`
- 图片接口调用 `/v1/images/generations`
- 内容风格会联动生成可编辑的“文案核心”
- 行程、活动、卖点统一写入“文案核心”，由模型自行推断细节
- 支持图片类型：小红书封面图、海报图、攻略图、活动场景图、行程氛围图、朋友圈宣传图
- 文案和图片可单独重新生成
- 图片支持一次生成 `1 / 2 / 4` 张并下载
- 文案支持复制标题、正文、标签和整组文案
- 点击“保存当前方案”后才写入历史记录
- 历史记录保存在浏览器 IndexedDB
- 设置和草稿保存在浏览器 localStorage

## 本地运行

```powershell
npm install
npm run dev
```

访问：

```text
http://localhost:3000
```

## 部署

项目配置了 `output: "export"`，可以静态部署到 GitHub Pages、Vercel 或 Cloudflare Pages。

注意：本项目从浏览器直连中转站，要求中转站允许 CORS。

## 接口要求

文案中转站需要兼容：

```text
GET /v1/models
POST /v1/chat/completions
```

图片中转站需要兼容：

```text
GET /v1/models
POST /v1/images/generations
```

请求头：

```text
Authorization: Bearer <apiKey>
```

文案模型可以是 DeepSeek、Kimi、GLM、GPT 等任意 chat 模型，只要中转站按 OpenAI 兼容格式返回。图片模型可以来自另一套中转站。

`baseUrl` 可填写 `https://xxx` 或 `https://xxx/v1`，系统会自动拼接到兼容的 `/v1` 路径。
