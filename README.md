# SubShift · 字幕时间轴修正

SubShift 在浏览器本地批量移动 SRT 和 WebVTT 字幕的显示时间。适合声音与字幕始终相差固定秒数的情况。无需安装、注册或上传文件。

![SubShift 在浏览器中对比调整前后的字幕时间](preview.png)

## 快速使用

**[打开单文件版 SubShift.html](./dist/SubShift.html)**，点击 GitHub 文件页面右上角的下载图标，保存后用浏览器打开。

1. 也可以下载并解压源码，保持 `index.html`、`core.js` 和 `ui.js` 在同一个目录，双击打开 `index.html`。
2. 点击「试用示例」或选择自己的 `.srt` / `.vtt` 文件。每次换文件时，偏移量会归零。
3. 如果文字比声音早出现 1.25 秒，输入 `1.25`。如果文字晚出现 0.5 秒，输入 `-0.5`。
4. 核对预览，点击「下载调整后的字幕」，然后在播放器中载入新文件。原文件保持不变。

例如，输入 `+1.25` 后，第一条示例字幕从 `00:00:01,200 --> 00:00:03,400` 变成 `00:00:02,450 --> 00:00:04,650`。

## 支持范围

- 文件最大 5 MiB。先按 UTF-8 读取，解码失败时尝试 GB18030。导出为 UTF-8。若预览出现乱码，请先手动将原文件转换为 UTF-8。
- 偏移范围为正负 24 小时，精度为 1 毫秒。预览显示前 100 条原始文本和新旧时间，下载包含全部字幕。
- 保留换行、字幕序号、WebVTT 布局参数及样式。WebVTT 行内时间标签也会移动。预览按纯文本显示标签，实际效果请在播放器中检查。
- 开始时间最低为零。完全移到零点之前的字幕会缩短到 1 毫秒，可能重叠。到达零点或更早的行内时间标签会移除，文字保留。
- 仅适合整体平移。若字幕随播放逐渐偏离声音，请先检查视频帧率或片源版本。

## 开发与反馈

使用 Node.js 20 或更高版本，在项目目录内运行以下命令，无需下载依赖。

```sh
node core.test.js
node build.mjs
```

第一条命令测试时间码处理，第二条生成离线单文件版 `dist/SubShift.html`。修改源文件后请重新构建。提交修复时，欢迎在 `core.test.js` 中增加回归测试。

报告问题时请附浏览器版本、输入偏移量、预期与实际结果，以及一两条可复现问题的虚构字幕。请勿公开私人视频文件或完整字幕。

## English

Shift all SRT or WebVTT cues by a fixed offset in a local browser. Download [SubShift.html](./dist/SubShift.html) and open it locally, or open `index.html` alongside both JavaScript files. Select a file, enter seconds (positive delays, negative advances), preview the change, and download the UTF-8 copy. No network connection is required. The UI is in Simplified Chinese.

[MIT License](LICENSE)
