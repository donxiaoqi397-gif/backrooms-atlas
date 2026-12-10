# 后室层级图鉴 · The Backrooms Atlas

一本可以按场景翻阅的后室图鉴。收录 1,123 篇层级档案，覆盖 Level 0–999，还包括 57 个子层级、20 个附属地点和 46 个无编号层级。

An illustrated atlas of 1,123 Backrooms entries. Browse by setting, look up a level by number, or follow the links between entries. The original text is in Simplified Chinese, with English, French, Japanese and Korean reading options.

[打开图鉴 · Browse the atlas](https://donxiaoqi397-gif.github.io/backrooms-atlas/)

![暗黄光线穿过三道尖拱，照亮尽头的一扇门](assets/pixel/archive-hall.webp)

## 从哪里读起

- 初次来到后室，可以从泛黄的墙纸和荧光灯开始。[Level 0 · 现实的门槛](https://donxiaoqi397-gif.github.io/backrooms-atlas/levels/level-0.html)
- 想看池房，可以直接读白色瓷砖与温水构成的空间。[Level 37 · 崇高池房](https://donxiaoqi397-gif.github.io/backrooms-atlas/levels/level-37.html)
- 已经知道编号，可以在目录里输入；也可以按空间类型、编号范围和来源社区筛选。[层级目录](https://donxiaoqi397-gif.github.io/backrooms-atlas/#levels)

目录每页展示 24 个层级，在卡片上方或页底都能翻页。从目录点进档案，使用「返回目录」可回到原来的页码。[从第 2 页继续浏览](https://donxiaoqi397-gif.github.io/backrooms-atlas/?page=2#levels)

阅读长条目时，桌面左侧会标出当前章节，手机上可点「本页章节」跳到感兴趣的段落。点标题旁的小图或画廊图片可放大查看。[试读 Level 24 · 月球](https://donxiaoqi397-gif.github.io/backrooms-atlas/?page=2#read-24)

每个层级有独立地址、图像画廊和资料来源。右上角可选择语言。层级标题和每篇概述首段的四语译文随网站提供，部分长文在阅读时通过 Wikimedia MinT 联网翻译。

## 离线浏览

在仓库的 **Code → Download ZIP** 下载并解压，打开根目录的 `index.html`。保留同目录中的脚本、样式、图片和 `levels/` 文件夹即可离线阅读中文档案与内置译文。

## 来源与署名

这是个人整理的非官方图鉴。0–999 的主编号中，559 篇来自英文 Wikidot 主目录，441 篇选自其他社区。不同社区可能对同一编号有各自的设定，每篇的「资料来源」列出采用的版本。转载或使用图片时，请查阅该条目的作者、原始地址和许可。文本和图片分别署名。[收录与使用说明](使用说明.md)

## 本地构建与发布

仓库根目录包含可以直接托管的静态网页。使用 Python 3.10 或更高版本，在已安装 `lxml`、`Pillow` 的环境中运行以下命令。检索测试使用 Node.js。

```sh
python3 build_site.py
python3 verify_public.py
node verify.mjs
```

修改收录数据后，可用 `python3 build.py` 重建目录。补充新条目的内置译文时使用 `python3 prepare_reading_translations.py`，再运行 `python3 build_site.py`。GitHub Pages 使用 `main` 分支的根目录发布。
