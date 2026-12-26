# 今晚别想睡。

一款 30 秒的深夜打蚊子小游戏。倒计时结束后会显示本局拍中了多少只、挣到了多少点。

## 玩法

- 点击「开始拍蚊子」，用鼠标点击或在手机上轻触蚊子。
- 使用键盘时，方向键移动准星，回车拍打。空格暂停或继续。
- 点击右上角「音效开」可以静音，再点一次恢复。切换到其他标签页会自动暂停。
- 倒计时到 15 秒时，妈妈会来催关灯。点「关灯」继续，根据屏幕上断续的飞行轨迹拍蚊子。

## 商店

- 每拍中一只赚 1 点。打开商店会暂停倒计时。
- 苍蝇拍 5 点，购买后自动装备，永久扩大拍击范围。
- 杀虫剂 8 点一罐。在游戏中选中它，再点击喷洒位置，最多能喷中附近 6 只蚊子。
- 点数、苍蝇拍和杀虫剂库存保存在当前浏览器，可跨局使用。

## 本地运行

使用 Python 3.12、3.13 或 3.14，在项目目录运行：

```bash
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

## 部署到 Streamlit Community Cloud

1. 将 `app.py`、`requirements.txt`、`README.md` 和整个 `frontend/` 目录上传到同一个 GitHub 仓库。
2. 在 [Streamlit Community Cloud](https://share.streamlit.io/) 中选择 **Create app**，填入仓库和分支，主文件路径填写 `app.py`。
3. 在高级设置中选择 Python 3.13 或 3.14，然后点击 **Deploy**。

已部署的应用会在部署分支上的 `requirements.txt` 更新后重新安装依赖。若旧日志在 Python 3.14 环境下卡在构建 `pyarrow==21.0.0`，将本仓库更新后的依赖文件推送到部署分支即可触发重建。

游戏玩法和商店都在浏览器中运行。卧室背景和音效文件随项目部署，无需 API 密钥或外部资源。

<details>
<summary>卧室背景生成提示词</summary>

背景文件为 `frontend/bedroom.webp`，由内置 ImageGen 生成。

> Use case: photorealistic-natural. Asset type: full-bleed panoramic background for a browser mosquito-swatting game. A cozy, lived-in compact bedroom after midnight, straight across the room from eye level, wide landscape composition. On the right a low bed with soft rumpled plum and off-white linen and a small warm amber bedside lamp. Toward the left a window with closed violet curtains and dim blue moonlight. The central wall and middle of the image are relatively plain and unobstructed, with low contrast mauve shadows so tiny animated insects remain legible over it. Carefully balanced violet, indigo and muted amber tones, natural practical lighting, intimate cinematic photograph with a touch of subtle film grain, readable textures and deliberately restrained highlights. Landscape framing with enough content in the center to survive a portrait crop. No people, no insects, no writing, no watermarks, no interface elements. Make the room recognizable and inviting at small sizes.

</details>
