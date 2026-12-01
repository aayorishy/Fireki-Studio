# Fireki Studio

![Fireki Studio](docs/brand/banner.png)

**面向 FiveM 文字角色扮演玩家的本地桌面工具箱。**

聊天日志、截图工坊与模组广场集中在一个应用里。数据默认保存在本机，界面专注于长期使用与低干扰。

![Fireki Studio 主界面](docs/screenshots/main.png)

## 功能

### 聊天日志解析器

- 实时捕获 FiveM 聊天内容
- 按频道筛选与着色
- 搜索发言人、消息与关键词
- 无线电、短信、电话记录分类查看
- 多段日志按时间合并
- JSON / TXT / BBCode 等格式导出
- 本地聊天统计
- 自动备份与本地历史会话

### 截图工坊

- 透明聊天框生成
- 场景拆分与多段排版
- 黑底聊天截图抠图
- 手机样机与聊天界面预览
- 文本打码
- 高分辨率 PNG 导出
- 预设样式与字体调整

### 模组广场

- 浏览已审核模组
- 快捷搜索与分类筛选
- 上传 `.rpf` / `.zip` / `.7z`
- 自动检测 FiveM 模组目录
- 下载后自动解压
- 自动提取压缩包中的 `.rpf`
- 安装、停用、重新应用与卸载
- 独立的模组工作目录
- 卸载时清理临时文件

### 其他

- 深色界面
- 本地优先的数据存储
- 快捷键与命令面板
- 应用内更新内容查看
- 便携版单文件运行

## 环境要求

- Windows 10 / 11 64 位
- FiveM 客户端
- 截图工坊建议配合 Photoshop 或同类图片工具使用

## 开发

```bash
# 安装依赖
pnpm install

# 启动开发环境
pnpm dev

# 类型检查与前端构建
pnpm build

# 打包便携版
pnpm dist:portable
```

构建产物位于：

```text
release/
```

## 项目结构

```text
.
├─ build/               打包图标与构建辅助
├─ docs/
│  ├─ brand/            品牌图片
│  └─ screenshots/      应用截图
├─ electron/            Electron 主进程、预加载与 FiveM 捕获
├─ public/              静态资源与图标
├─ src/
│  ├─ auth/             本地登录态
│  ├─ components/       界面组件
│  ├─ core/             日志解析、声音与捕获逻辑
│  ├─ db/               IndexedDB 数据层
│  ├─ i18n/             中文文案
│  ├─ types/            类型定义
│  └─ assets/           应用内图片
├─ test/                解析器与捕获测试
├─ index.html
├─ package.json
├─ tsconfig.json
└─ vite.config.ts
```

## 本地数据

应用数据默认保存在：

```text
%APPDATA%\Fireki Studio
```

本地日志与备份默认位于：

```text
%LOCALAPPDATA%\Fireki-Log-Studio
```

聊天内容不会离开本机。

## 品牌

- 产品名：**Fireki Studio**
- 主色：Lime `#A3E635`
- 字体：系统中文字体优先
- 图标与字标见 `docs/brand/`

## 致谢

- 原作者：**Altay**
- 二创作者：**ayorishy**
- 原项目：[GTAW Log Studio](https://github.com/create-tools/GTAW-Log-Studio)（MIT License）

Fireki Studio 是在 GTAW Log Studio 基础上二次开发的个人项目，并非 Rockstar Games、FiveM 或任何社区的官方产品。

## License

[MIT](LICENSE)
