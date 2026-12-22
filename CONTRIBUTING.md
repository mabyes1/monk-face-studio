# 救救頭髮

如果你第一次打開專案只想改頭髮，執行 Start.cmd，等十個底臉可以選就好。直接切到「髮型」，不必選照片，也不用下載 GNM 的推論模型。編輯 JS 或 PNG 後重新整理瀏覽器即可看到變化。

## 從哪裡下手

- [atelier_silk.js](web/atelier_silk.js) 的 `cuts` 記錄圖集範圍，`section()` 決定髮型曲面，`mapAtlas` 混合不同方向的貼圖，`scalpSampler()` 取得目前頭型的深度。
- [Silk.png](web/Silk.png) 是柔絲黑長直。[Cuts1](web/Cuts1.png)、[Cuts2](web/Cuts2.png)、[Cuts3](web/Cuts3.png) 各有三款。每排從左到右是正面、側面、背面。保留透明背景。
- [atelier.js](web/atelier.js) 的 `refreshHair()` 套用高低、大小、寬度和髮根服貼。鬢角在 [皮膚材質](web/v6_sculpt_materials.js)，帽子在 [atelier_hats.js](web/atelier_hats.js)。
- 想改其他地方也歡迎。袈裟與動作在 [atelier_monk.js](web/atelier_monk.js)，視線在 [atelier_gaze.js](web/atelier_gaze.js)，那條舌頭在 [atelier_tongue.js](web/atelier_tongue.js)。

## 我們特別想解決的問題

把頭轉到後方斜角，看看側面和背面的髮束是否接得上。從下往上看前額，檢查髮際線是否懸空。換一個較寬或較窄的底臉，觀察鬢角、耳朵和肩膀附近有沒有穿模。

提 [Issue](https://github.com/mabyes1/monk-face-studio/issues/new) 時，附上底臉編號、髮型與能看出問題的角度就很有用。送 PR 時請簡單描述改法，能附同一視角的前後對照最好。新增素材請標明來源及再散布授權。示範請用內建底臉，避免上傳個人照片、臉碼或匯出的私人模型。
