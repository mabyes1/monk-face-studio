# 南海神尼＆掃地僧產生器

原本想做一個能把自拍變成 3D 角色的捏臉工具。後來我們把牙齒、舌頭、眼鏡都做好了，甚至學會了怎麼掃地。

[免安裝手捏](https://mabyes1.github.io/monk-face-studio/) · [下載本機版 ZIP](https://github.com/mabyes1/monk-face-studio/archive/refs/heads/main.zip) · [安裝方法](#windows) · [救救頭髮](CONTRIBUTING.md)

<p align="center">
  <img width="49%" src="docs/pray.png" alt="南海神尼雙手合十">
  <img width="49%" src="docs/sweep.png" alt="戴著眼鏡的掃地僧">
</p>

## Known Issues

頭髮。

這也是為什麼我們最後做成了和尚模擬器。如果你有更好的方法解決頭髮問題　歡迎給我ｐｒ與建議

[提個建議](https://github.com/mabyes1/monk-face-studio/issues/new) · [直接看髮型程式](web/atelier_silk.js) · [送 PR](https://github.com/mabyes1/monk-face-studio/compare)

## 想玩哪一種？

**網頁版**可以直接手捏、試戴帽子和眼鏡，分享造型網址。照片示範使用預先算好的臉型。

**本機版**可以用自己的照片捏臉。把一張正面照拖進畫面，讓 Google GNM 在你的電腦估算骨相，再自己調整。想出家就勾「戒疤」，選「雙手合十」或「掃地」。按「回到捏臉」，頭髮就回來了。

![本機版髮型與臉型調整介面](docs/studio.png)

## AI 捏臉

[開啟 AI 捏臉](https://mabyes1.github.io/monk-face-studio/#ai) · [給 AI 的操作說明和參數表](https://mabyes1.github.io/monk-face-studio/ai.txt)

按「複製給 AI 的提示詞」，貼到你用的 AI 對話裡，再加上參考圖或想改的地方。把回覆的 JSON 貼回「AI 捏臉」，按「套用並看結果」。例如 `{"eyeSize":30,"noseWidth":-20}` 只改眼睛和鼻子。按「復原上次 AI 調整」可以逐次退回。想微調照片臉，請先在本機載入照片，再複製提示詞。提示詞只含編輯數值與欄位說明，不含照片或 GNM 身分參數。

有程式操作能力的助手可以呼叫 `window.sculptAPI.describe()` 讀取欄位與目前造型，`snapshot()` 取得可編輯 JSON，`patch({eyeSize:30})` 批次調整，`undoPatch()` 復原。一般對話助手也可以直接組合 [造型連結](https://mabyes1.github.io/monk-face-studio/#ai=hair:5,eyeSize:30,marks:false)，從預設臉開始。完整規格見 [ai.txt](pages/ai.txt)。

## 隨機捏臉與哥布林

按底臉旁的骰子「隨機」，可以重抽五官和妝容，保留目前的底臉或照片骨相、膚質、打光與嘴部動作。旁邊的復原鍵能逐次退回最近 24 次隨機結果。換底臉或匯入臉碼後，復原紀錄會清空。

[直接試玩哥布林](https://mabyes1.github.io/monk-face-studio/#goblin) · 按「哥布林」給目前的臉加上綠皮膚、金眼睛、尖耳和鉤鼻。再按一次就變回來，變身期間做的微調也會保留。可以戴眼鏡、合十、掃地，也能用臉碼或分享網址傳給朋友。匯出的 GLB 會保留耳鼻變形和綠色底色，金色虹膜和皮膚光影由編輯器即時繪製。

## 戳一下舌頭

打開「嘴唇笑容」（手機版「嘴唇」），把「吐舌」拉到 80% 以上試試。用「舌尖下垂」調整彎曲程度，「舌尖微抖」控制自動抖動。頭像近拍時，滑鼠滑過舌尖可以撥動它，也可以用滑鼠或手指按住拖曳，放開就回彈。拖曳臉部其他地方仍然能轉頭。

分享網址和臉碼會保存三個滑桿的數值。GLB 匯出的是當下的靜態造型。

## 調整膚質

在「妝容光影」最上方調整毛孔深度、皮下血色、膚色變化和油脂反光。每項都能從 0% 調到 180%，預設為 100%。用滾輪拉近臉部，再左右調整「主光方向」，比較鼻翼和臉頰的反光。雙擊項目名稱可以單獨重設。

網頁分享網址、捏臉碼與本機照片臉碼都會保存膚質設定。舊碼會沿用原本的五官和妝容，缺少的膚質項目採用新版預設值。GLB 會記下參數，其他 3D 軟體需另行建立對應材質才能呈現同樣效果。

## Windows

已在 Windows 以 Python 3.13、CPU 推論和 Chrome 測試。瀏覽器需支援 WebGL 2。第一次使用照片功能會另下載約 3.5 GB 的模型，推論時會用到數 GB 記憶體。想先看看效果，可以從上面的網頁版開始。

1. 安裝 [uv](https://docs.astral.sh/uv/getting-started/installation/)。已經裝過就跳到下一步。可以在 PowerShell 執行下方指令，安裝後重新開啟終端機。

   ```powershell
   winget install --id astral-sh.uv -e
   ```

2. [下載 ZIP](https://github.com/mabyes1/monk-face-studio/archive/refs/heads/main.zip) 並完整解壓縮到可寫入的資料夾。
3. 雙擊 **Start.cmd**。第一次會準備 Python 和套件，接著自動開啟瀏覽器。保留黑色視窗，玩完關掉就能停止服務。
4. 選女臉或男臉材質，按「＋ 照片捏臉」選 JPG 或 PNG。建議單人、平視、光線均勻，檔案上限 32 MB、4,000 萬像素。
5. 第一版出現就可以調整。等「骨相完成」再按「存臉碼檔」，下次從「匯入捏臉碼」→「開啟臉碼檔」→「套用」還原。

第一次下載或精修可能要等幾分鐘。若瀏覽器沒有自動開啟，把終端機顯示的 `http://127.0.0.1:…` 網址貼進瀏覽器。直接打開 HTML 無法執行照片捏臉。

<details>
<summary>其他系統或手動啟動方式</summary>

在解壓後的專案目錄執行。以下為 macOS / Linux 的指令，這兩個平台尚未實測，需有相容的 LiteRT 與 JAX 套件。

```sh
uv venv --python 3.13 .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python -X utf8 photo_atelier.py
```

如果更新後需要重裝依賴，Windows 可在專案目錄執行 `uv pip install --python .venv/Scripts/python.exe -r requirements.txt`。

</details>

## 我的照片會去哪裡？

瀏覽器將照片送往這台電腦的 `127.0.0.1`。Python 讀取暫存檔，在本機估算臉型，正常結束時清除這次的暫存目錄。模型下載和套件安裝需要連網，照片不會交給雲端推論。模型預設快取在使用者家目錄下的 `.cache/gnm`。

- 單張照片只能估算看不見的深度。臉部材質沿用底臉，眼鏡、髮型和妝容可以另外搭配。
- 照片臉碼 `GNM1`、`.gnm` 檔與匯出的照片頭模含有個人骨相。分享前請確認當事人同意。請勿把私人照片或臉碼貼到公開 Issue。
- 「下載無髮 GLB」匯出頭模。帽子、髮型、眼鏡、袈裟與掃地動作只在編輯器顯示。

## 開發

前端使用 Three.js，程式和貼圖都在 [web](web/)。修改後重新整理即可，不必安裝 Node.js。照片推論從 [fitting.py](fitting.py) 開始，先做單張照片預測，再用 JAX 精修。[portrait.py](portrait.py) 生成網格座標，[atelier_photo.js](web/atelier_photo.js) 將它套用到可編輯的頭模。

[web/head.glb.gz](web/head.glb.gz) 是預製的 GNM v4 頭模，內含底臉、眼球、口腔、眉睫、材質與形變目標。伺服器會以 gzip 回傳。這個版本隨附可編輯器直接載入的模型，以及產生照片臉型的程式。底臉美術製作的中間工作檔沒有隨附。

男女身體和手部使用 MakeHuman HM08。勾選「戒疤」就能試穿袈裟，切換合十和掃地。想調整跨步、重心和衣襬，可以從 [atelier_monk.js](web/atelier_monk.js) 的 `figure` 和 `dressMotion` 開始。[atelier_makehuman.js](web/atelier_makehuman.js) 負責骨架與關節，[atelier_habit.js](web/atelier_habit.js) 負責神尼的衣領、腰帶和念珠。身體及手勢資料已經打包，不用另外安裝 MakeHuman。

## GitHub Pages

[線上版](https://mabyes1.github.io/monk-face-studio/) 使用 [pages](pages/) 的靜態入口、示範照與壓縮頭模，和本機版共用 [web](web/) 的編輯器與 3D 素材。推送到 `main` 時，GitHub Actions 會執行 [build_pages.py](build_pages.py) 並部署 `_site/`。網頁版的照片按鈕提供預先算好的示範臉與本機安裝連結。

在專案根目錄執行以下指令，即可用瀏覽器開啟 http://127.0.0.1:8000/ 預覽網頁版。

```sh
python build_pages.py
python -m http.server --bind 127.0.0.1 --directory _site 8000
```

## 授權

本專案採 [Apache License 2.0](LICENSE)。[Google GNM](https://github.com/google/gnm)、[MakeHuman](https://www.makehumancommunity.org/)、[TextureCan Skin 0001](https://www.texturecan.com/details/574/) 與 [Three.js](https://github.com/mrdoob/three.js) 的版本、授權及改作說明見 [NOTICE](NOTICE)。

---

**Monk Face Studio** · Turn a portrait into an editable 3D head on your own computer. Try the [browser editor](https://mabyes1.github.io/monk-face-studio/) for manual sculpting. Hair contributions are especially welcome. We already have the robes.
