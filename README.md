# CodeBuddy 翻译

CodeBuddy 翻译插件，使用腾讯云 API 快速翻译代码注释和文本。

## 功能

- 右键菜单快速翻译选中文本
- 支持驼峰命名自动拆分（getUserName → get user name）
- 翻译结果悬浮显示，支持复制和替换

## 快捷键

- Mac: `Cmd+Shift+T`
- Windows/Linux: `Ctrl+Shift+T`

## 配置

在设置中搜索 `translate` 进行配置：

- `translate.secretId`: 腾讯云 SecretId
- `translate.secretKey`: 腾讯云 SecretKey
- `translate.region`: 腾讯云区域（默认 ap-guangzhou）

## 使用方法

1. 配置腾讯云密钥
2. 选中要翻译的文本
3. 右键选择「翻译」或按快捷键
