# File Map

2026-11-07 Board 進化素材指南：`public/js/board_game.js` 提供船員所需素材、來源及島嶼可見性查詢，並綁定船員詳情的指南與地圖定位。`public/board_game.html` 提供素材按鈕與指南樣式。

2026-11-07 Board 角色升等：`public/board_game.html` 放共用提示面板與樣式；`public/js/board_game.js` 接經驗結果、本機身分和已接受的即時狀態；`public/js/board_audio_ui.js` 的 `levelUp` 使用原有音效控制。`scripts/board_crew_level_up_browser_qa.cjs` 驗證實際結算與領獎、提示順序、縮小畫面、重整和讀檔；同目錄的 `board_crew_level_up_qa_route.cjs` 只在本機 Playwright 測試頁注入指定經驗，正式程式與資產套件不含此入口。

2026-11-03 Marineford 牌桌小播報：marineford.js 的 scene 將不含卡圖的文字事件轉為 notice，省略空白全畫面 stage 與第二段停留；marineford.css 的 effectLayer 一般演出無背景遮罩，notice 隨文字寬度呈現。戰鬥／正義／出牌保留原牌桌，戰鬥卡與名字讓出上方玩家 HUD。scripts/marineford_notices_qa.cjs 覆蓋 13 類播報、連續事件、恢復、牌桌演出及名字位置。

2026-11-03 Marineford 海軍選牌：marineford.js 的 showPending 在出戰／敗牌／回牌選擇中用 pick-info 顯示可閱讀階級、名稱、效果；arrange 保留原牌桌，只提供維持原位／交換左右。navyHandShuffle 只使用未知海軍牌背，兩種決定同一動畫；server/marineford-engine.js 的 arrange 回傳相同 hand-shuffle 事件，沿用全員 ACK。scripts/marineford_navy_choice_qa.cjs 檢查所有 13 張海軍牌、多尺寸、實際觸控與恢復。

2026-11-02 Marineford 牌堆精修：marineford.js 的 placeGroundDecks 將獨立 deck-contact 陰影與 deck-plane 投影至同一地面；marineford.css 不對父平面套 filter。後續依使用者要求牌層間距加為 1px，洗牌只做兩小包 3–4px 交錯、不散落。marineford_rules_edges_qa.js 補雙牌位戰鬥鎖定、偷看鎖定及私密讀牌測試。

## 2026-10-22 一般戰鬥舊角色圖殘留

- `public/js/board_character_depth.js`：`maybeDepth` 完成時核對 generation，`attachDepth`／`attachAlphaDepth` 拒絕已有 depth 的重複結果，防止 A→B→A 載入競態留下孤兒模型。
- `D:/Codex_QA/board-battle-stale-20261022/`：原版與精確公開候選、真實 depth manifest、九張媒體 SHA 驗證、延遲解碼重現、連續 20 場／桌機／手機／正式來源報告及截圖；保存候選與驗證證據，玩家發布來源仍是隔離發布樹。
- `public/board_battle.html` 未保留共鬥排版變更；此輪不改戰鬥 JS 或角色資料；隔離發布樹已更新 `public/desktop/catalog-v3.json` 與 `public/desktop/manifests/board-package-c49b13ce2f9f287c.json`，公開套件為 `package-c49b13ce2f9f287c`。正式來源保留既有版本差異，未整份同步隔離樹的發布清單。四份主文件記錄實際公開驗證及適用界線。
- `docs/BOARD_BATTLE_DEPTH_RELEASE_20261022.json`：經過實際報告 guard 後產出的公開身分、程式 SHA、R2、完整分發、本機公開 JS fixture 與兩路徑 AssetStore 更新／二次 0 bytes 證據摘要；不含憑證或私密測試資料。

<!-- BOARD_BATTLE_DEPTH_RELEASE_20261022 -->

## 2026-10-19 新版下載備援

public/desktop-download.html：Windows1.2.24／Androidv026靜態備援與Android最低metadata版本26。scripts/platform_download_qa.cjs：v027未來版fixture、離線／無JS的雙平台備援核對；10例與截圖存於D:/Codex_QA/download-speed-release-20261019/website-v24-v26/，不下載安裝檔body。

## 2026-10-19 Windows 下載排程

- `desktop/asset-store.js`：小／中／大檔案共用 12 權重名額的下載佇列、錯誤與取消時排空；維持原 blob 驗證及續傳流程。
- `scripts/desktop_download_scheduler_qa.js`：混合檔案併發上限、可執行小檔案、停止排空與進度回退測試。
- `docs/DOWNLOAD_SPEED_WINDOWS_20261019.md`：問題證據、排程契約、實際 Electron 舊新版比較、QA 與適用限制。


## 2026-10-18 裝置下載入口

- `public/desktop-download.html`：Windows / Android 選擇、裝置提示、各自的版本資訊及已驗證備援網址。
- `scripts/platform_download_qa.cjs`：平台排序、響應排版、版本通道故障／未來版本、無 JS 及攔截安裝檔下載測試。
- `scripts/desktop_distribution_browser_qa.js`：下載頁允許第二個 Android metadata 請求，延續分發及 service worker 回歸驗收。

## 2026-10-12 船隻連續航行

- `public/js/board_game.js`：逐格航段插值、實際向量船頭方向、鏡頭跟隨與觀看端暫時移動；讀檔／同步快照清理中間影格。
- `public/board_game.html`：移動時船尾淡色水流及減少動態處理；船隻素材與航線資料不改。
- `docs/DEV_WORKFLOW.md`、`PROJECT_OVERVIEW.md`、`GAME_RULES.md`、`FILE_MAP.md`：記錄視覺範圍、規則界線與 `package-a7cafa24cfe4f2a7` 的公開驗證。

## 2026-10-05 海釣拋竿透視與提示音（1.2.23 內容修訂 16，已部署）

- `desktop/launcher-room-minigames.js/.css`：V5 落點透視、共用拋竿輸入、飛餌魚線、水花遮擋、同幀落水聲、清脆預兆及可見 fight 240ms heartbeat。
- `docs/LAUNCHER_FISHING_AUDIO_R16_20261005.json`：Kenney／Fisheefects／Swishes CC0 來源和五個新／重混內嵌短音；既有 cast/splash 與三個 OGG 承接 r15。
- `scripts/launcher_fishing_v5_browser_qa.js`：桌機／較小視窗、投距、慢回覆、鍵盤輸入、音畫時序及六釣點；`scripts/launcher_fishing_public_audio_qa.js`：既有 OGG 和七個有效內嵌片段的來源／SHA。`config/launcher-announcements-v1.json` 修訂 30 附釣魚插圖。正式簽署清單為修訂 16；公開清單、blob 與 15→16 差分讀回已通過，見 DEV_WORKFLOW.md。

## 2026-10-05 海釣音效與魚線圖層（1.2.23 內容修訂 15，已部署）

- `desktop/launcher-room-minigames.js/.css`：收放線混音、拋竿／落水／甩竿短錄音、魚線位於水面與釣竿之間；沿用竿尖與水面端點座標。
- `public/audio/launcher_room/pixabay_fishing_v1/{reel_in_fast,line_out_drag,line_strain}.ogg`：三個既有白名單路徑的新混合音檔；`docs/LAUNCHER_FISHING_AUDIO_R15_20261005.json`：OpenGameArt／Pixabay 來源、授權、輸出 SHA 與測量。
- `scripts/launcher_fishing_v5_browser_qa.js`、`scripts/launcher_fishing_public_audio_qa.js`：實際畫面層級、錄音事件、音檔與內嵌素材檢查；`config/launcher-announcements-v1.json` 修訂 29 沿用既有釣魚插圖。`public/desktop/launcher-content-v1.json` 是正式簽署修訂 15，38 檔、SHA-256 `12a8050ebb5c40b14bedc882dd6977b5974e80992a98f06973564c19db288f9c`；公開讀回見 `docs/DEV_WORKFLOW.md`。

## 2026-10-05 水族箱交易橋接與 V5 釣竿（1.2.23 內容修訂 14，已部署）

- `desktop/launcher-life-room.js`：將料理、售魚、釣竿改裝送入既有安裝版允許的 `fish.release` 命令並附嚴格 disposition；`server/launcher-life-store.js`：識別該相容 payload、沿用原伺服器交易，單純放生保持原樣。`desktop/auth-service.js` 是安裝版核心，未納入內容覆蓋清單，也未在本次修改。
- `server/launcher-fishing-v5.js`：Lv 0–3 實際收線、耗線、鬆線回復與魚距係數；`desktop/launcher-room-minigames.js`：工房數值說明。`config/launcher-announcements-v1.json`：修訂 28 的圖文公告，沿用現有千陽號釣魚圖。
- `scripts/launcher_aquarium_management_qa.js`、`scripts/launcher_aquarium_installed_core_qa.js`、`scripts/launcher_aquarium_browser_qa.js`、`scripts/launcher_fishing_rod_qa.js`：伺服器持久交易、安裝版命令白名單到 PGlite 真實交易、實際 UI 與各級搏魚數值驗證。簽署內容清單 `public/desktop/launcher-content-v1.json` 是內容修訂 14、38 檔，SHA-256 `9a7bf7f9284c2c2be9fc471c310f5afe00aa081b0f9e13dae70f30616eccdb52`；正式部署證據見 `docs/DEV_WORKFLOW.md`。

## 2026-10-05 水族箱漁獲管理（1.2.23 內容修訂 13，已部署）

- `server/launcher-life-store.js`：從既有漁獲收藏產生每尾魚的伺服器售價與料理資格，新增 `fish.cook`／`fish.sell`；同一帳號交易中消耗魚、增加指定角色親密度或把售價記入金幣錢包／ledger。原 `fish.place`、`rod.upgrade`、存檔欄位與好友公開投影沿用。
- `desktop/launcher-room.js`、`launcher-life-room.js`、`launcher-room-aquarium.js/.css`：家具缸與水族館背景缸入口、完整收藏管理、伺服器報價、選擇料理對象、售魚、展示切換、佛朗基釣竿改裝及窄視窗介面；好友唯讀。
- `scripts/launcher_aquarium_management_qa.js`：料理／出售的所有權、重送、競態、錢包上限與回滾；`scripts/launcher_aquarium_browser_qa.js`：魚缸入口、展示／料理／售魚／改裝、好友唯讀與三種視窗。`config/launcher-announcements-v1.json`：修訂 27 圖文公告，沿用已封裝的水族箱／海釣插圖；`public/desktop/launcher-content-v1.json`：已簽署的內容修訂 13 清單，SHA-256 `19c1d6d3a7151bcfb55c41a5dd1c56fc74328e3756a0c74f396be9d87731ed65`。正式讀回見 `docs/DEV_WORKFLOW.md`。

## 2026-10-05 海釣方向機會與助力（1.2.23 內容修訂 12，已部署）

- `server/launcher-fishing-v5.js`：方向提示頻率、有提示階段的操作時長與命中後 3.5 秒的收線／抗拉力增益；`server/launcher-minigames.js`：只對外回傳有效的 `flickAssistUntil`，保留內部期限欄位不公開。
- `desktop/launcher-room-minigames.js`、`desktop/launcher-room-minigames.css`：方向甩竿的多層揮動合成聲、靠近海面的助力倒數徽章與命中回饋；沒有增加音檔路徑。
- `scripts/launcher_fishing_flick_server_qa.js`、`launcher_fishing_flick_life_qa.js`、`launcher_fishing_v5_browser_qa.js`：提示頻率、期限、好拉效果、持久化與操作／音效回歸。
- `config/launcher-announcements-v1.json`：修訂 26 的海釣圖文公告；`public/desktop/launcher-content-v1.json`：修訂 12 的簽署差分清單，正式 SHA-256 `4f5d3929fc28d9817a226d8bc9d93b89e6684e5ec37c8eeca03c2f116795a816`。發布讀回與驗證記錄在 `docs/DEV_WORKFLOW.md`。

## 2026-10-04 海釣連續音效與方向提示（1.2.23 內容修訂 11，已部署）

- desktop/launcher-room-minigames.js：收線／拉出兩路循環聲、換向淡入淡出，以及左／右／上與命中／失誤的合成短音。
- public/audio/launcher_room/pixabay_fishing_v1/reel_in_fast.ogg、line_out_drag.ogg：沿用現有 opui 白名單檔名，以新版循環段替換內容；line_strain.ogg 保留。不新增公開音訊檔名，也不修改 desktop/main.js 或 desktop/package.json。
- docs/LAUNCHER_FISHING_AUDIO_R11_20261004.json：來源、Pixabay 授權、APK 事件分析界線、改製方法和兩個正式路徑 SHA。
- config/launcher-announcements-v1.json：修訂 25，沿用海釣主圖的 1.2.23 r11 公告；scripts/launcher_fishing_v5_browser_qa.js：連續播放、換向、失焦、三方向提示與回饋測試。public/desktop/launcher-content-v1.json：簽署修訂 11，正式 SHA-256 `3187175db8a817e2e61f18ad598c837098163bfb1d8889ef04e5fb7ed5fe90c5`；公開讀回與差分驗證見 DEV_WORKFLOW.md。

## 2026-10-04 海釣 Pixabay 線輪音效（1.2.23 內容修訂 10，已部署）

- desktop/launcher-room-minigames.js：收線、被魚拉走線、線壓警示的音效事件及原有合成聲回退。
- public/audio/launcher_room/pixabay_fishing_v1/{reel_in_fast,line_out_drag,line_strain}.ogg：三段遊戲內短音；desktop/main.js、desktop/package.json、scripts/desktop_launcher_package_qa.js：精確放行與封裝，私人 APK 音檔不在公開清單。
- docs/LAUNCHER_PIXABAY_FISHING_AUDIO_20261004.json：Pixabay 作者、原頁、授權、截取處理和原檔／輸出 SHA；config/launcher-announcements-v1.json：修訂 24，沿用海釣主圖的 1.2.23 r10 公告。
- scripts/launcher_fishing_v5_browser_qa.js：收放線及警戒事件的瀏覽器音效回歸；正式簽署內容清單、公開讀回與實際安裝結果已記於 DEV_WORKFLOW.md。


## 2026-10-03 釣魚內容差分清單（修訂 8，已部署）

- `public/desktop/launcher-content-v1.json`：簽署清單修訂 8，包含本次釣魚介面、角色釣竿、水族箱腳本及十張新魚透明圖；不含使用者先前修改的 rank 圖。來源檢查與差分下載紀錄在 `D:\Codex_QA\launcher-fishing-firstperson-content-r8\`。

## 2026-10-03 新魚圖鑑與四級標記（1.2.23 內容修訂 8，已部署）

- `server/launcher-minigames.js`：原有 26 魚保留，新增十魚、四級稀有度、指定餌／釣點／投距魚池；權重為啟動器規則。
- `server/launcher-fishing-v5.js`、`server/launcher-life-store.js`：十魚各自的搏魚節奏，結算時回傳稀有度；既有保存欄位不變。
- `public/images/launcher_room/fish_master/*.webp`：十種魚各自透明圖；`desktop/launcher-room-minigames.js/.css` 與 `desktop/launcher-room-aquarium.js`：圖鑑、上岸、房間水族箱使用同一名稱與圖路徑，新增四級標記。
- `scripts/launcher_fishing_species_qa.js`、`launcher_fishing_v5_server_qa.js`、`launcher_fishing_server_qa.js`、`launcher_fishing_catalog_parity_qa.js`、`launcher_fishing_master_aquarium_qa.js`：魚池、36 魚行為、舊保存格式、三處圖鑑一致與去背素材驗證。

## 2026-10-03 海釣原創合成音效（1.2.23 內容修訂 8，已部署）

- `desktop/launcher-room-minigames.js`：WebAudio 短音與合成水花、蓄力／拋竿／咬餌／抽竿／耐壓／收放線／結算事件；沿用失焦暫停與關閉釋放。
- `scripts/launcher_fishing_v5_browser_qa.js`：以實際 Chromium 記錄振盪器和雜訊播放、事件單次性、稀有度與舊結果回退、錯過咬餌、失焦與關閉。

## 2026-10-03 海釣角色釣竿與魚勢預兆（1.2.23 內容修訂 8，已部署）

- `public/images/launcher_room/fishing_v5/rod-no-line-v1.webp`：13 支正式角色專屬透明釣竿、每支四格線輪手把與左／右／上反擊圖示的原創圖集；生成來源、逐格檢查和壓縮資訊保存在 `D:\Codex_QA\fishing-rods-20261003\`。
- `desktop/launcher-room-minigames.js/.css`：中央第一人稱釣竿、依實際收放線轉動手把、竿尖連線與竿身彎曲、水花附近的預兆及半透明反擊提示；保留線輪錶與舊場次畫面。
- `server/launcher-fishing-v5.js`：新場次增加依魚行為計時的 `flickTell` 和魚拉力相關的甩竿獎懲；舊場次維持原判定。`config/launcher-announcements-v1.json`：修訂 23 的帶圖公告，沿用既有釣魚主圖。
- `scripts/launcher_fishing_flick_server_qa.js`、`scripts/launcher_fishing_flick_life_qa.js`、`scripts/launcher_fishing_v5_browser_qa.js`：新魚勢預兆、場次保存、桌機圖面、魚勢與三方向互動回歸；正式內容清單、差分與公開讀回證據見 `docs/DEV_WORKFLOW.md` 本日發布段。

## 2026-10-03 海釣限時甩竿與動態海面（1.2.23 內容修訂 7，已部署）

- `server/launcher-fishing-v5.js`、`server/launcher-minigames.js`、`server/launcher-life-store.js`：只讓新場次選用伺服器限時甩竿；左／右／上提示、單次判定、逾時與持久化路由，舊場次維持原節奏。
- `desktop/launcher-room-minigames.js/.css`：海面拖甩及方向鍵、甩竿與魚線連接動畫、遠近水層及天光動態；既有線輪耐壓、拉力弧、魚距軌道不變。
- `scripts/launcher_fishing_flick_server_qa.js`、`scripts/launcher_fishing_flick_life_qa.js`、`scripts/launcher_fishing_v5_browser_qa.js`：三方向時窗、獎懲、舊場次及實際滑鼠／鍵盤操作回歸；本次沒有將 XAPK 或影片素材加入玩家資產。
- `config/launcher-announcements-v1.json`：修訂 22 的圖文海釣更新公告，沿用安裝包內已有的海釣主圖。`public/desktop/launcher-content-v1.json`：修訂 7 的正式簽署清單，21 檔；公開 SHA-256 `4a23a58cdffc9fab36c89e1334cf1fda4f5974d3a1ec48fc894e500018d3da79`，舊修訂 6→7 只下載 JS/CSS 兩個 blob、255,954 bytes。公開更新器證據在 `D:\Codex_QA\launcher-fishing-master-flick-content-r7\public-report.json`。

## 2026-10-03 海釣景深、放線與魚池（1.2.23 內容修訂 6，已部署）

- `desktop/launcher-room-minigames.js/.css`：浮標與水花按投距／魚距縮放、寬短場景景深構圖、v5 鬆開收線自動放線、移除釣魚音效按鈕；v4 畫面相容。
- `server/launcher-minigames.js`：六釣點×三餌×三投距魚池權重，降低貝類重複命中率，維持 26 種魚可取得；`server/launcher-fishing-v5.js`：保留來源行為槽，加入每魚節奏倍率與自動放線判定，接受舊版 `paying` 請求。
- `scripts/launcher_fishing_v5_server_qa.js`、`scripts/launcher_fishing_species_qa.js`、`scripts/launcher_fishing_server_qa.js`、`scripts/launcher_fishing_v5_browser_qa.js`：魚勢與策略、可釣魚種、舊版伺服器以及桌機／960×640 圖面回歸。魚池機率與伺服器證據在 `D:\Codex_QA\launcher-fishing-balance-1.2.25\`，瀏覽器三組報告在 `D:\Codex_QA\launcher-fishing-depth-controls-1.2.25\`。`public/desktop/launcher-content-v1.json` 為已簽署的修訂 6 清單；候選更新器讀回 21 檔並驗證修訂 5→6 只下載兩個變更 blob，共 243,181 bytes，報告在 `D:\Codex_QA\launcher-fishing-depth-controls-content-r6\candidate-report.json`；Render 正式清單及公開更新器驗證均已通過，21 檔與修訂 5→6 差分證據在同目錄 `public-report.json`。

## 2026-10-03 海釣音效、線輪與房間像素點擊（內容修訂 5，已部署）

- `desktop/launcher-room-minigames.js/.css`：上鉤／釣獲／收放線音效與靜音、依伺服器魚距正反轉的手把、連續漸層耐壓外圈。
- `desktop/launcher-room.js/.css`：角色與家具依目前圖像透明度命中，支援重疊穿透、家具旋轉、角色影格、點擊／指派／拖動。
- `desktop/launcher-room-motion-data.js`、`scripts/generate_launcher_room_hit_masks.py`：現有 771 張房間 WebP 的可重現 64×64 透明度遮罩，和既有房間 renderer 一起經簽署內容通道交付。
- `scripts/launcher_room_alpha_hit_qa.js`、`scripts/launcher_fishing_v5_browser_qa.js`：房間像素互動及海釣儀表、音效／線輪回歸；`public/desktop/launcher-content-v1.json` 為修訂 5 的正式簽署清單，共 21 個檔案、五個變更 blob，候選升級只下載 1,108,694 bytes。Render 正式清單與啟動器公開讀回已通過；證據在 `D:\Codex_QA\launcher-fishing-reel-room-content-r5\public-report.json`。

## 2026-10-03 海釣外圈耐壓與斷線提示（內容修訂 4，已部署）

- `desktop/launcher-room-minigames.js/.css`：v5 外圈改讀魚線剩餘強度，顯示耐壓百分比、紅黃綠分區及 0% 斷線；魚勢短弧不變。
- `scripts/launcher_fishing_v5_browser_qa.js`：外圈讀數、色階、收放線趨勢與伺服器斷線回歸。
- `public/desktop/launcher-content-v1.json`：沿用 1.2.23 核心的已簽章內容修訂 4，18 檔中只更換兩個 renderer blob；Render 正式清單 SHA-256 `31e99cb84972809c92269612910229c0b6cc16818783c69eecfb6047c58936a5` 已逐位元組讀回。更新器從正式清單啟用 18 檔，隔離修訂 3→4 只下載 234,674 bytes；報告在 `D:/Codex_QA/launcher-fishing-pressure-content-1.2.23-r4/public-report.json` 與 `public-delta-report.json`。

## 2026-10-03 啟動器五種工作／訓練大畫面（已部署）

- `desktop/launcher-room-minigames.js/.css`：四種非釣魚工作的圖卡開場、五種玩法放大及精簡提示；食材圖載入、海圖圖示、管路連通視覺與放大的訓練角色／航道。既有伺服器請求與答案欄位不變。
- `public/images/launcher_room/minigames_v2/`：14 張新圖，包含 `training-deck.webp`、`nav-ship.webp`、`nav-reef.webp`、`nav-port.webp` 與 `ingredient-{apple,cream,fish,lemon,meat,onion,orange,potato,rice,salt}.webp`；`minigames_v1` 的四張工作背景與三張補給箱圖繼續使用。
- `scripts/launcher_minigames_large_visual_qa.js`：五種玩法的本機瀏覽器互動、圖片與尺寸檢查，90 項、12 張截圖。新圖與 renderer 已列入公開簽署內容清單修訂 3，正式清單 SHA-256 `165fdc45e08d036b41a117000d0d4402127cc64611c5c1f0611437dd3bbedd36`；公開下載與啟動器啟用報告見 `D:/Codex_QA/launcher-minigames-content-1.2.23-r3/public-content-runtime-report.json`。

## 2026-10-03 啟動器 1.2.23 海釣內容修訂 2（已部署）

- `desktop/launcher-room-minigames.js/.css`：即時壓力外圈、分離的魚線強度、橫軌換算公尺、落點／魚距水花與浮標透視，以及左右跟魚移動的入水點。
- `public/images/launcher_room/fish_ua/pumpkin-octopus.webp`、`golden-whale-v2.webp`：依 ISO 魚種外觀重新檢查後的兩張 256×256 透明 WebP；同一路徑供漁獲、圖鑑與水族箱使用。
- `scripts/launcher_fishing_v5_browser_qa.js`：桌面／最小視窗的壓力環、收放線、橫軌、水花／浮標遠近與魚向畫面測試；`scripts/launcher_fishing_species_qa.js`、`launcher_fishing_ua_ui_qa.js`：既有 20 種 ISO 魚與全部 26 種畫面讀圖回歸。
- `public/desktop/launcher-content-v1.json`：1.2.23 核心的簽章內容修訂 2，覆蓋上述 renderer 與魚圖，不需另一份完整安裝檔；Render 清單及四個 R2 blob 已公開讀回，實際更新器 stage/load/readVerified 證據在 `D:\Codex_QA\launcher-fishing-content-1.2.23-r2\`。

## 2026-10-03 啟動器 1.2.23 海釣儀表與內容增量（已部署）

- `desktop/launcher-room-minigames.js/.css`：搏魚釣竿表上移、移除魚／竿方向文字卡片；中央雙端手把和藍色內輪隨收線／放線正反轉，停手停止，金色外框固定。六釣點水花依水色變化。`public/images/launcher_room/fishing_v5/splash-magma-v1.webp`：獨立熔岩水花透明圖；`desktop/main.js`、`desktop/package.json`、`scripts/desktop_launcher_package_qa.js` 加入精確本機素材路徑與來源核對。
- `desktop/launcher-content-overlay.js`、`launcher-storage-migration.js`、`main.js`、`preload.js`、`launcher.html`：簽章稀疏內容清單、下載驗證、內容槽切換、本機 UI 供應及原有本機設定搬移的正式接線。清單只覆蓋允許的介面／媒體；主程序、preload 與 Electron 仍由安裝檔更新。`scripts/desktop_launcher_content_overlay_qa.js`：內容套用、回退與安全界線檢查。
- `desktop/launcher-blockmap-delta.js`、`launcher-update-service.js`：既有簽署 EXE 清單下的 blockmap／Range 差異區塊重建、完整 SHA-256 驗證及全量回退；`scripts/desktop_launcher_delta_qa.js`、`desktop_launcher_real_delta_qa.js`：模擬與真實舊／新 EXE 區塊重用檢查。區塊更新後仍執行 NSIS 安裝。
- `tools/desktop-r2-publisher/launcher-content-manifest.js`、`publish-launcher-content.js`、`sign-launcher-content.ps1`、`publish-saved-content.ps1`、`publish-launcher-blockmap.js`、`publish-saved-launcher.ps1`：內容清單簽署、不可覆寫的內容 blob／blockmap 上傳及公開讀回工具；`scripts/desktop_r2_launcher_content_qa.js`、`desktop_r2_launcher_blockmap_qa.js`：發行工具檢查。
- `server/desktop-distribution.js`：精確放行 `/desktop/launcher-content-v1.json` 公開簽章清單路由；其他路徑仍依既有桌面發行規則。`config/launcher-announcements-v1.json` revision 21：1.2.23 版本門檻公告，沿用 `public/images/launcher_announcements/launcher-fishing-rebuild-1.2.18.webp` 作附圖。
- `public/desktop/launcher-release-v1.json`：1.2.23 正式簽署安裝檔清單；`public/desktop/launcher-content-v1.json`：1.2.23 修訂 1 的正式簽署單檔 CSS 覆蓋清單。EXE、blockmap、CSS blob 已上傳 R2 並公開逐位元組讀回；Render 清單的正式簽章／SHA 與下載頁已公開讀回；正式內容清單及 blob 由客戶端只下載 79,061 bytes 並啟用修訂 1。玩家實際從舊版更新仍須另驗。

## 2026-10-02 啟動器 1.2.22 海釣操控檔案

- `desktop/launcher-room-minigames.js/.css`：一體式圓形線輪強度、短弧拉力與分節魚距軌道，由伺服器魚況更新；使用者提供的實機影片只作 UI 參考，畫面擷取留在隔離 QA 目錄，不是產品素材。
- `public/images/launcher_room/fishing_v5/hud-reel-v2.webp`、`hud-rail-v2.webp`、`hud-pull-arc-v2.webp`、`hud-marker-v2.webp`：對照唯讀 Wii 影片與 ISO UI 圖集後，用 GPT 重新生成的四件平面描邊透明釣竿表部件；`desktop/main.js`、`desktop/package.json`、`scripts/desktop_launcher_package_qa.js` 將四圖加入本機資源白名單、封裝與精確 SHA／大小檢查。r2 的 CSS 儀表與 r3 的 v1 亮金圖均因使用者視覺審查未發布，v1 不在本版封裝清單；參考影片／ISO 像素不作產品素材。
- `desktop/launcher-room-aquarium.js/.css`：26 種魚在水族箱的原圖朝向、大小、水層和游動方式；貝類停底、水母漂浮、章魚脈動、蝦短距倒退。`desktop/launcher-room-ambience.css` 修正背景視窗魚的可見區，`public/images/launcher_room/fish_ua/golden-whale-v2.webp` 是新版透明鯨魚圖；舊圖保留，`scripts/launcher_fishing_ua_ui_qa.js` 核對收藏、上岸及入缸用圖。
- `server/launcher-fishing-v5.js`：新場次的魚向、魚影速度、魚距、魚線強度與釣竿升級伺服器計算；20 種魚依 ISO 五組行為原值調校，六種非本片魚另列參數，公開拉力強度供畫面繪製；`server/launcher-minigames.js`、`server/launcher-life-store.js`：v5 路由、場次驗證及 v4／v3 相容。
- `desktop/launcher-room-minigames.js/.css`：力度條持續往返、圓形拉力盤／收線進度條；v5 等咬餌顯示浮標、搏魚隱藏浮標並讓動態線連到水花；舊 v4 畫面維持對應舊場次。`public/images/launcher_room/fishing_v5/rod-no-line-v1.webp` 是 GPT 重繪去掉預繪線的透明竿，v5 使用，v4 原圖保留；`desktop/main.js`、`desktop/package.json` 與 `scripts/desktop_launcher_package_qa.js` 只放行、封裝並逐位元組核對這張新增圖。
- `desktop/package.json`、`desktop/package-lock.json`、`config/launcher-announcements-v1.json`：1.2.22 版號與圖文更新公告；`scripts/desktop_launcher_package_qa.js`：來源封裝與公告門檻核對。
- `public/desktop/launcher-release-v1.json`、`public/desktop-download.html`：已部署的 1.2.22 Ed25519 簽署安裝清單與靜態下載備援；R2 安裝檔的公開 HEAD／Range／完整 GET／SHA 證據在 `D:\\Codex_QA\\launcher-fishing-wii-1.2.22-release-r4\\publish\\public-installer-verification-r3.json`，Render canonical 清單、下載頁、三款 runtime 與 catalog 讀回證據同目錄的 `public-release-manifest-verification.json`、`public-download-verification.json`、`public-runtime-verification.json`、`public-assets-verification.json`。正式發行提交 `2381b23ec46adb818e128183aa12325c828cf92a` 已推送 `origin/main`。
- `scripts/launcher_fishing_v5_server_qa.js`、`scripts/launcher_fishing_v5_life_qa.js`、`scripts/launcher_fishing_v5_browser_qa.js`：新版模型、實際場次入帳與 Windows 啟動器桌面尺寸的瀏覽器互動驗證。原 ISO 的唯讀表格、反組譯與限制記在 `D:\\Codex_QA\\wii-adventure-iso-analysis\\logic\\fish-species-parameter-evidence.md`，不屬公開遊戲資源。

## 2026-10-02 啟動器 1.2.21 海釣視覺與更新容量檔案

- `desktop/launcher-room-minigames.js/.css`：細魚線、五孔圓形張力表、魚獲持續展示與長按結果頁保護。
- `desktop/launcher-update-service.js`：取消固定 256 MiB 更新檔上限，維持簽署清單、串流位元組數與 SHA-256 驗證。
- `tools/desktop-r2-publisher/publish-launcher-artifact.js`、`launcher-manifest-signature.js`、`publish-saved-launcher.ps1`、`README.md`：發行工具接受正安全整數大小，文件註明整檔讀入記憶體的實際條件。
- `desktop/package.json`、`desktop/package-lock.json`、`config/launcher-announcements-v1.json`：1.2.21 版號與現有海釣主圖的版本門檻公告。
- `scripts/desktop_launcher_package_qa.js`、`scripts/launcher_1221_announcement_qa.js`、`scripts/desktop_launcher_update_qa.js`、`scripts/desktop_r2_launcher_publish_qa.js`：封裝、公告與較大檔案 metadata 驗證；`scripts/launcher_announcements_server_qa.js`：正式 roster 與歷史公告 fixture；`scripts/launcher_fishing_controls_browser_qa.js`、`scripts/launcher_fishing_catch_reveal_browser_qa.js`：控竿與魚獲 Chromium QA。

## 2026-10-02 啟動器 1.2.20（未公開候選）檔案

初版魚線、儀表與魚獲展示的變更已納入上方 1.2.21；1.2.20 候選未發佈更新清單。

## 2026-10-02 啟動器 1.2.19 海釣操作檔案

- `desktop/launcher-room-minigames.js/.css`：蓄力力度條、連續浮標預覽、半圓張力表、捲線拖動左右與主動放線的桌機／觸控／鍵盤操作。
- `server/launcher-fishing-v4.js`、`server/launcher-minigames.js`、`server/launcher-life-store.js`：選填 `castPower`／`paying` 的驗證、投距和搏魚判定；保留舊 v4 與 v1–v3 相容。
- `desktop/main.js`、`desktop/package.json`／`package-lock.json`、`scripts/desktop_launcher_package_qa.js`：1.2.19 版號、封裝與舊艾斯 v1 素材去重。
- `config/launcher-announcements-v1.json`、`scripts/launcher_1219_announcement_qa.js`：使用既有海釣主圖的版本門檻公告；`scripts/launcher_fishing_server_qa.js`、`scripts/launcher_fishing_controls_browser_qa.js`：伺服器與畫面定向 QA。

## 2026-10-02 啟動器差分更新原方案（歷史紀錄）

- `docs/LAUNCHER_DELTA_UPDATE_PLAN.md`：1.2.18 時點完整 NSIS 更新的限制、1.2.17→1.2.18 blockmap 重用量測、過渡、差分重建與全量回退的原方案；同文件頂端補有 1.2.23 已部署內容增量與後續驗收門檻。1.2.18 更新程式當時未改。

## 2026-10-02 啟動器 1.2.18 海釣重製、魚種與釣竿

- `server/launcher-fishing-v4.js`、`server/launcher-minigames.js`：時鐘驅動的魚影／張力／距離、六釣點×三種餌×三投距魚池、20 種 UA 漁獲與六種舊魚、拋竿／抽竿／控竿／同步動作。
- `server/launcher-life.js`、`server/launcher-life-store.js`：帳號釣竿 Lv 0–3、佛朗基改裝扣款與 ledger、伺服器漁獲結算、64 尾收藏與六尾水族箱上限，以及 v1–v3 場次相容。
- `desktop/launcher-life-room.js`、`desktop/launcher-room-minigames.js/.css`、`desktop/launcher-room-aquarium.js`：六處海面、輕啄／強咬、不冒充魚種的連續水影、長按收線、手機／鍵盤控竿、佛朗基釣竿工房及掉線後帳號刷新、26 種圖鑑和收藏／水族箱圖片。
- `public/images/launcher_room/fish_ua/*.webp`（20 張）、`public/images/launcher_room/fishing_v4/*.webp`（三處新場景）：依使用者 ISO QA 參考逐隻 GPT 重繪的公開魚圖與新場景。ISO 解碼原圖只在 `D:/Codex_QA/launcher-fishing-iso-fish-audit/`，未納入玩家素材。
- `public/images/launcher_announcements/launcher-fishing-rebuild-1.2.18.webp`、`config/launcher-announcements-v1.json`：GPT 繪製的 1.2.18 公告主圖與版本顯示閘門。
- `desktop/main.js`、`desktop/package.json`、`desktop/package-lock.json`、`scripts/desktop_launcher_package_qa.js`、`scripts/launcher_1218_announcement_qa.js`：精確資源白名單、版本、安裝封裝及公告驗證。
- `scripts/launcher_fishing_server_qa.js`、`scripts/launcher_fishing_species_qa.js`、`scripts/launcher_fishing_rod_qa.js`、`scripts/launcher_fishing_ua_ui_qa.js`：海釣、26 魚種、改裝交易與 UI 專項 QA；結果以實際執行紀錄為準。`tools/launcher-room/fishing-ua-v1218/manifest.json` 保存候選素材來源索引。

## 2026-10-02 啟動器 1.2.17 獨立海釣

- `server/launcher-minigames.js`、`server/launcher-life-store.js`：獨立 `fishing` 場次、九組餌／釣點魚池、抽竿及魚向牽制、每次成功收藏一尾與滿 64 尾回應，保留舊版場次。
- `desktop/launcher-room-minigames.js/.css`、`desktop/launcher-life-room.js`、`desktop/launcher-room.js/.css`、`desktop/launcher-room-aquarium.js`：角色半圓輪盤的釣魚入口、選餌選釣點與投距、桌機與窄版的浮標／搏魚操作、魚種圖／結果畫面及新魚入缸。
- `public/images/launcher_room/fishing_v3/`、`fish_v3/`：GPT 製作的三個海域、三款透明餌、五種透明魚 WebP；`public/images/launcher_announcements/launcher-fishing-adventure-1.2.17.webp` 為附圖公告。
- `config/launcher-announcements-v1.json`、`desktop/main.js`、`desktop/package.json`／`package-lock.json`：1.2.17 公告、精確素材白名單及安裝封裝。
- `scripts/launcher_fishing_server_qa.js`、`scripts/launcher_fishing_v3_client_qa.js`、`scripts/launcher_fishing_client_qa.js`、`scripts/launcher_minigames_room_wheel_qa.js`、`scripts/desktop_launcher_package_qa.js`：伺服器場次／存檔、桌機與手機實際操作及舊版回歸、角色半圓輪盤入口、來源與封裝檔雜湊檢查。

## 2026-10-01 戰鬥整卡擊退

- `public/board_battle.html`：一般戰鬥依敵我方向疊加 192px 受擊擊退；合作戰活動內卡共用；Tot Musica 與減少動態維持原演出。
- `public/board_game.html`：地圖備用戰鬥的 18px 可見擊退，堆疊視窗的攻防垂直方向一致。
- `scripts/board_battle_hit_depth_qa.js`：逐幀比對攻擊前衝與受擊後退的整卡畫面中心、可見比例、方向與回位，並保留舊 transform／時序回歸。
- `scripts/build_board_hit_depth_release.js`、`scripts/board_hit_depth_release_builder_qa.js`、`scripts/board_hit_depth_public_qa_fixture.js`：更新上一版封包基線，只允許兩個戰鬥 HTML 進入候選；`public/desktop/catalog-v3.json` 與新 Board manifest 已在正式站逐位元組讀回驗證。

## 2026-10-01 啟動器 1.2.16 海釣與不限次數小遊戲

- `server/launcher-minigames.js`、`server/launcher-life-store.js`、`server/launcher-profile-shop.js`：伺服器判定拋竿、咬鉤、抽竿、捲線、放線與三釣點結算；移除工作／訓練小遊戲的每日次數及訓練冷卻，工作獎勵依錢包餘額發到 500 枚上限。
- `desktop/launcher-room-minigames.js`、`desktop/launcher-room-minigames.css`、`desktop/launcher-life-room.js`：放大的海釣互動、浮標動畫、魚線距離／張力、按住捲線、鍵盤操作及不再顯示次數預算。
- `public/images/launcher_room/fishing_v2/`：GPT 生成並檢查透明背景的釣竿、浮標、水花 WebP；`public/images/launcher_announcements/launcher-fishing-play-1.2.16.webp` 為本次公告主圖。
- `config/launcher-announcements-v1.json`、`desktop/main.js`、`desktop/package.json`、`desktop/package-lock.json`：1.2.16 公告、`opui://` 素材白名單與桌面封裝清單。
- `scripts/launcher_fishing_server_qa.js`、`scripts/launcher_fishing_client_qa.js`、`scripts/launcher_minigames_server_qa.js`、`scripts/launcher_work_variants_server_qa.js`、`scripts/launcher_life_server_qa.js`、`scripts/launcher_character_economy_qa.js`、`scripts/desktop_launcher_package_qa.js`：階段判定、金幣上限、無每日次數、桌機／窄版及封裝資源的回歸驗證。
- `public/desktop/launcher-release-v1.json`、`public/desktop-download.html`：指向 1.2.16 的 Ed25519 簽署安裝清單與靜態下載備援；公開版讀回以獨立 QA 紀錄為準。


## 2026-10-01 戰鬥受擊可見位移補償

- `public/board_battle.html`、`public/board_game.html`：固定 CSS individual `translate` 補償式，以註冊的角度屬性在 keyframe 內動畫，避開 Chrome 的平方百分比 keyframe 計算問題；Tot Musica 特例補 X/Y，原平移與時長不變。
- `scripts/board_battle_hit_depth_qa.js`：同時間點 bounding box 比對舊版與候選的卡片／肖像可見位移及裁切；地圖用與 live `renderBattle` 相同的 stats-only 框隔離 fixture，不測不存在的 live 肖像圖。
- `scripts/build_board_hit_depth_release.js`、`scripts/board_hit_depth_release_builder_qa.js`、`scripts/board_hit_depth_public_qa_fixture.js`：鎖定原 Board 封包基線及兩個 HTML 變更白名單，驗證隔離候選／假公開回應；正式封包已發布。
- `scripts/board_spectator_release_verify.js`：公開程式檔 GET 使用桌面版 User-Agent，核對 57 份 Board 程式、metadata、三款 runtime 和變更 blob；不把匿名下載導向頁當成遊戲程式。

## 2026-09-30 Launcher 1.2.14 魯夫圖集與更新公告

- `public/images/launcher_room/{motion_v5,acting_v5,life_hd_v3,portrait_v4}/luffy/`：17 張新版魯夫完整人物 WebP，舊版路徑保留作回退；`tools/launcher-room/luffy-v1214/manifest.json` 保存精確路徑、尺寸來源及 SHA。
- `desktop/launcher-room-motion.js`、`launcher-life-actions.js`、`launcher-room.js`、`launcher-profile-shop.js`、`launcher-room-minigames.js`：單一發行開關、新圖選擇、解碼失敗回退與角色／商店肖像接線。
- `desktop/main.js`、`desktop/package.json`、`desktop/package-lock.json`：17 張新圖與公告圖的協定白名單、封裝資源及 1.2.14 版本。
- `public/images/launcher_announcements/launcher-proportions-1.2.14.webp`、`config/launcher-announcements-v1.json`：GPT 繪製的本次更新主圖與依發布版本顯示的公告。
- `scripts/launcher_luffy_art_switch_qa.js`、`scripts/desktop_launcher_package_qa.js`：新版與舊版路徑、失敗回退、實體素材 SHA 與安裝檔資源檢查。發行證據見 `docs/LAUNCHER_LUFFY_ART_1.2.14_PREP.md`。

## 2026-09-29 Launcher 魯夫素材版本接線候選

- `desktop/launcher-room-motion.js`、`launcher-life-actions.js`：共用預設關閉的發行開關；關閉時只讀舊圖，未來啟用後魯夫新版走路／互動／生活 atlas 優先載入及逐張回退。
- `desktop/launcher-room.js`、`launcher-profile-shop.js`、`launcher-room-minigames.js`：同一開關控制魯夫新版縮圖及舊圖回退；關閉時與其他角色一樣只讀既有圖。
- `desktop/main.js`：只加入 17 個魯夫新素材的 `opui://` 精確白名單。
- `scripts/launcher_luffy_art_switch_qa.js`、`scripts/desktop_launcher_package_qa.js`：合成解碼回退與封裝協定路徑檢查；後者未把缺失的新圖列入已封裝素材。
- `docs/LAUNCHER_LUFFY_ART_1.2.14_PREP.md`：17 張待製圖清單、尺寸及封裝／發行閘門；新圖與封裝清單尚未提交。

## 2026-09-29 戰鬥受擊方向

- `public/board_battle.html`：保留一般戰鬥及 Tot Musica 原受擊位移／時長，只依攻擊方位增加 3D 傾斜與減少動態呈現。
- `public/board_game.html`：地圖戰鬥維持原 460ms 水平抖動，桌機左右／手機上下僅切換傾斜軸。
- `public/css/board_character_depth.css`：恢復受擊時原有內框亮度處理。
- `scripts/board_battle_hit_depth_qa.js`：桌機／手機方向、原位移關鍵影格、動畫時長與版面唯讀瀏覽器驗證。
- `scripts/build_board_hit_depth_release.js`、`scripts/board_hit_depth_release_builder_qa.js`：Board 三程式限定封包建置與隔離測試。
- `scripts/board_hit_depth_public_qa.js`、`scripts/board_hit_depth_public_qa_fixture.js`：公開 runtime／程式／CAS 唯讀驗證與假回應測試。


## 2026-09-28 酒館固定魯夫邀請與抽卡特效（已部署）

- `public/js/board_tavern_crew.js`：魯夫固定邀請、九位夥伴各兩句台詞／圖及獨立 response RNG。
- `src/board_tavern_vfx.mjs`、`scripts/build_board_tavern_vfx.js`、`public/js/board_tavern_vfx.bundle.js`：PixiJS WebGL 特效來源、固定版本離線打包及玩家程式，負責門光、粒子、投影和短暫濾鏡。
- `public/js/board_tavern_reveal.js`、`public/css/board_tavern_reveal.css`：v4 畫面接線、雙門、剪影、WebGL 失敗時的備援光、放慢揭曉與選後夥伴反應。
- `public/js/board_game.js`、`public/board_game.html`：邀請及真決策接線、旁觀同一回應者、v4 資源載入。
- `public/images/board/tavern_recruit/crew_v3/`：依台詞製作的九人加入／拒絕透明反應圖，不覆蓋舊素材。
- `scripts/build_board_tavern_captain_release.js`、`scripts/board_tavern_captain_release_builder_qa.js`：從目前正式 Board 套件建立受限候選、隔離邊界驗證。
- `scripts/board_tavern_vfx_qa.js`、`scripts/board_tavern_vfx_sandbox_server.js`、`scripts/board_tavern_vfx_sandbox.html`：瀏覽器 VFX 回歸及只在本機的開發調整介面，不在玩家封包。
- `scripts/board_tavern_captain_qa.js`、`scripts/board_tavern_captain_announcement_qa.js`：招募互動與公告隔離驗證；腳本本身不屬玩家封包。
- `scripts/board_tavern_captain_public_qa.js`：公開 runtime、manifest、57 個程式與 24 個變更 CAS 資源的 GET／SHA／CORS 驗證；不屬玩家封包。
- `docs/BOARD_TAVERN_CAPTAIN_20260928.md`：劇本、畫圖指示、流程與後續實測／發布紀錄。

## 2026-09-28 草帽十人酒館演出

- `public/js/board_tavern_crew.js`：十人角色資料、三階段台詞／圖／動作、獨立呈現 RNG。
- `public/js/board_tavern_reveal.js`、`public/css/board_tavern_reveal.css`：邀請、揭曉選擇、接受／婉拒、焦點與取消清理。
- `public/images/board/tavern_recruit/crew_v2/`：七份角色修正圖，保留原有 story 圖不覆寫。
- `scripts/board_tavern_invitation_qa.js`：正式招募 handler 的隔離瀏覽器分歧驗證。
- `scripts/build_board_tavern_crew_release.js`：自 6dc1/b5ea 基準保留全部 6313 媒體的 strict 新版候選建置。
- `docs/BOARD_TAVERN_CREW_20260928.md`：設計、角色準則、測試與部署結果。
- `docs/BOARD_TAVERN_CREW_RELEASE_QA_20260928.json`：正式 runtime 切換、60 項線上核對、13 項資源完整驗證與 launcher 1.2.8 保留證據。

## 2026-09-28 酒館招募演出

- `config/launcher-announcements-v1.json`：與本次 Board package 綁定的新公告，保留既有公告。
- `docs/BOARD_TAVERN_REVEAL_RELEASE_QA_20260928.json`、`docs/BOARD_TAVERN_REVEAL_ANNOUNCEMENT_QA_20260928.json`：公開 CAS／runtime／程式雜湊與隔離公告 gate 驗證證據。
- `public/js/board_tavern_reveal.js`：監看明確標記的酒館結果、四階段演出、階級色、原結果按鈕與焦點恢復、跳過／取消／素材失敗處理。
- `public/css/board_tavern_reveal.css`：點陣背景／門片／角色圖合成、門片轉動、剪影揭曉及桌機／手機版面。
- `public/images/board/tavern_recruit/cinematic_v1/`：新 GPT 酒館門洞、透明雙門與沿用既有造型的魯夫邀請立繪。
- `public/js/board_game.js`、`public/board_game.html`：原招募結果的最小 UI 標记及載入；原規則／結果 handlers 不變。
- `scripts/board_tavern_reveal_qa.js`、`scripts/build_board_tavern_reveal_release.js`：瀏覽器驗證與保留既有媒體的限定發布建置。
- `scripts/board_tavern_reveal_sync_qa.js`：兩個瀏覽器 context 的本機實際 Socket.IO 酒館抽選／觀看／收下／重整驗證；使用隔離測試初始狀態。
- `docs/BOARD_TAVERN_CINEMATIC_ART_20260928.json`、`docs/BOARD_TAVERN_REVEAL_20260928.md`：素材來源、提示詞、驗證與發布證據。

## 2026-09-27 角色旁選單與比例（1.2.2）

- desktop/launcher-room.js：1.50倍呈現比例、家具接點與靜態腳根；角色旁浮層定位、焦點、跟隨及收合。
- desktop/launcher-room.css、launcher.html、launcher-life-room.js：透明圖示操作、詳情/工作子面板及好友唯讀呈現。
- scripts/launcher_room_popover_qa.js：實际Chromium選單操作、跟隨/邊界/窄版、付費確認、好友與編輯模式；scripts/launcher_life_integration_qa.js僅新增可重用fixture匯出，直接執行原測試的行為保留。
- tools/launcher-room/presentation-v122/：固定b921歷史life證據核驗、新版runtime SHA與獨立視覺審查gate/測試/截圖。
- docs/LAUNCHER_ROOM_PRESENTATION_20260927.json：1.2.2新呈現審查。既有life-v1素材證據原封保留。
- desktop/package.json、desktop/package-lock.json、scripts/desktop_launcher_package_qa.js及public/desktop/launcher-release-v1.json：1.2.2封裝與簽章發行鏈。

## 2026-09-27 生活基地方針修正（1.2.1）

1.2.0完成封裝後，補查窄版截圖發現QA的free錯誤fixture；實際六方針操作進一步抓到onchange先renderUi重設select再讀value，導致總是送出舊方針。desktop/launcher-life-room.js改為先捕獲selectedDirective再更新UI；伺服器外部IPC沿用directiveId，controller內部directive保持原合約。原1.2.0上傳檔不可覆寫，因此另發1.2.1；所有128組人物、512格動作與台詞／經濟規則維持1.2.0世代。

新增scripts/launcher_life_directive_qa.js，原browser fixture校正free_day；六選項逐一真select、保存與刷新保留、friend禁用及合成change不送mutation，共19/19通過且來源hash不變。package/lock与封裝QA升1.2.1；life-v1獨立review更新該UI runtime hash與QA證據。正式D既有Board三行差異只對server/desktop-distribution.js記錄exact hash變體與原patch/readback，不接受其他檔或任意hash。其餘素材與原審稿來源保持，公開簽章、下載SHA、正式delta同步結果另見LAUNCHER_LIFE_SYSTEM.md與QA/delivery-1.2.1。

## 2026-09-27 角色生活基地完整升級（1.2.0）

先完成 LIFE_SYSTEM_AUDIT.md，再在 C:/Codex_Candidates/launcher-character-life-1.2.0 由 main fff29a25298d60401a4e61fd96358f1622e6478b 建立隔離候選。正式 authority 仍為 D:/Codex_Release_Worktrees/board-voyage-records-v1；發布與正式選擇性同步結果另見 docs/LAUNCHER_LIFE_SYSTEM.md。保護其他 Board/rank 改動、三款遊戲、既有存檔與已接受的 1.1.15 人物步態／1.1.16 小比例空間。

新增 desktop/launcher-life-data.js、launcher-life.js、launcher-life-actions.js、launcher-life-room.js 與 server/launcher-life.js、launcher-life-store.js。持有且擺放的角色才參與 11 狀態、5 需求、45 對四維關係、9 工作區、6 方針、日夜作息、有限短期記憶與 183 事件。controller 採既有 BFS、獨占家具接點、整身逐幀演出、操作抵達後台詞、前景180秒／同組720秒冷卻、稀有6–10分鐘。房間10人與capacityVersion2保護舊客戶端，新購角色持久首次入場，好友只讀投影。呼喚／送禮／訓練／工作／狀態透過原角色面板；工作收據與現有錢包連接、離線最多8小時聚合，server只認合法持有、擺放、站位、時間與一次性ledger，共用舊工作每日限額。

修改 desktop room/profile-shop/dialogue/HTML/CSS/main/preload/auth/package、server shop/index/distribution、對應QA與四主文件。新增128張完整人物四幀atlas（512格）、五張固定比例四向爐台圖片、GPT原稿/prompt/receipt/alpha處理/量測與獨立審稿；全列於 docs/LAUNCHER_LIFE_ART_20260927.json 及 tools/launcher-room/life-v1。魯夫／索隆／騙人布重畫、佛朗基全身比例校正、吉貝爾進食全身同比放大；保留失敗來源但不進runtime。未拼頭／肢體、未鏡像配件。39個舊場景121句與8句bond修正無持有第三人、未發生動作與時間斷言；151舊scene ID和112未改場完整保留。

候選驗證：PGlite SQL 160、controller25、cadence6、內容384242、舊對話23799、Chromium整合16及最終回歸9／素材互動4通過。實際渲染32個家具四向接點、魯夫／索隆真按鈕Call/Gift/Train及四幀動畫、390寬度與帳號切換/購買入場/租約/晚到回覆已核對。完整128 atlas／512格與舊站姿並排，獨立審稿PASS_WITH_NOTES；香吉士局部頭部輪廓仍比舊站姿略寬的非阻擋差異明列。這些是自動化、隔離fixture與模型視覺檢查，非真人或真實帳號購買驗收；PostgreSQL多session競爭未實測。封裝、公開簽章／完整下載SHA與正式同步需各自證據，不由上述數字代替。LATTICE runtime/task API本階段不可呼叫，未虛稱持久登記。

## 2026-09-27 房間背景與家具比例（1.1.16 已部署）

- desktop/launcher-room.js/css：room 專用背景選擇、家具繪圖邊長、地面 root 與互動 dock。
- public/images/launcher_room/scenes/*-v2.webp：按 FLOOR 與角色尺標重畫的四個 room 背景；舊共享素材保留。
- desktop/launcher-profile-shop.js、main.js、package.json/lock：房間商品預覽、新場景opui白名單、1.1.16封裝與335項素材smoke。
- scripts/launcher_room_browser_qa.js、desktop_launcher_package_qa.js：實際root與固定比例、真resolver、來源／review／preserved SHA驗證。
- tools/launcher-room/scene-v2：四套GPT PNG/prompt/receipt、import-scenes.py、guide、README與final-visual-review/evidence；.gitattributes保留原始bytes。
- docs/LAUNCHER_ROOM_SCALE_ART_20260927.json：四背景manifest與來源／驗證／保留舊素材SHA。
- D:\Codex_QA\launcher-room-scale-1.1.16：背景原稿／prompt／receipt、比例稽核與實際房間驗證。
- 正式 authority 為 D:\Codex_Release_Worktrees\board-voyage-records-v1；本輪 C:\Codex_Candidates\launcher-room-scale-1.1.16 僅隔離 sparse 候選。

## 2026-09-27 角色辨識與關係表演（1.1.15 已部署）

- desktop/launcher-room-dialogue.js：45組關係、151場604句、無家具回退、表情與聽者反應。
- desktop/launcher-room-motion.js/data.js、launcher-room.js/css：完整人物步幅／體型／深度、會合位置情境、路徑接近期限與字體尺寸。
- public/images/launcher_room/acting_v3、motion_v3、portrait_v3：80圖集與10完整人物縮圖。
- tools/launcher-room/fullbody-v3、walk-v3：本版選圖、GPT原圖／實際提示／收據／整人取框、像素重建與review證據。README-fullbody-v3.md描述outputScale共同站走尺寸。
- docs/LAUNCHER_ROOM_FULLBODY_ART_20260927.json、LAUNCHER_ROOM_WALK_V3_20260927.json：本版精確SHA與來源關係。
- docs/LAUNCHER_CREW_RELATIONSHIPS_20260927.md：官方依據、語氣規則與編輯審查。
- scripts/launcher_room_dialogue_qa.js、launcher_room_motion_qa.js、launcher_room_browser_qa.js、desktop_launcher_package_qa.js：資料／控制器／真素材本機／封裝驗證。
- D:\Codex_QA\launcher-room-likeness-1.1.15：官方參考、退稿、128px檢查、實際房間錄影、公開回讀與正式同步證據。

## 2026-09-27 完整人物原畫與暫撤工作（1.1.14 已部署）

| 檔案 | 用途 |
| --- | --- |
| `public/desktop/launcher-release-v1.json` | 已公開 1.1.14 Ed25519 更新清單，canonical bytes、簽章及 R2 安裝檔完整 SHA 已核對。 |
| `desktop/launcher-room.js`、`launcher.html`、`launcher-room.css` | 暫撤派工、領取、工作徽章／倒數與強制工作狀態；保留聊天、親密度、詳情、家具活動和好友唯讀。 |
| `desktop/launcher-room-motion.js`、`launcher-room-motion-data.js` | 四向完整人物圖預載／解碼、A／neutral／C／neutral 四拍步態與八種單張互動姿勢。 |
| `desktop/launcher-profile-shop.js`、`desktop/main.js`、`desktop/package.json`、`package-lock.json` | 商城完整人物縮圖、v3 本機資源路由及 1.1.14 封裝白名單。 |
| `public/images/launcher_room/acting_v3/`、`motion_v3/`、`portrait_v3/` | 40 張八姿勢圖集、40 張四拍步態圖集、十張完整人物縮圖；全部為既有原作角色。 |
| `docs/LAUNCHER_ROOM_FULLBODY_ART_20260927.json`、`LAUNCHER_ROOM_WALK_V3_20260927.json` | 320 靜態姿勢、120 步態原畫／160 播放格、十張 portrait 的來源／成品 SHA 與選取契約。 |
| `tools/launcher-room/fullbody-v3/`、`walk-v3/` | GPT 原始圖、提示、receipt／ancestry、original／resolved selection、80 張 raw atlas PNG、十張 portrait PNG 及報告；fullbody 下另存 SHA 綁定的 review 與實景證據。 |
| `tools/launcher-room/import_fullbody_v3.py`、`import_walk_v3.py`、`validate_fullbody_v3.py`、`validate-fullbody-manifest.js`、`validate-fullbody-release.js`、`test_fullbody_v3.py`、`README-fullbody-v3.md` | 完整人物匯入、來源重建、SHA／完整性／review gate、隔離 fixture 與實際 CLI 說明。 |
| `scripts/launcher_room_motion_qa.js`、`launcher_room_browser_qa.js`、`launcher_profile_shop_browser_qa.js`、`desktop_launcher_package_qa.js` | Controller、真素材房間、工作暫撤／既存資料、BGM 實際播放與來源／Windows 封裝驗證。 |

## 2026-09-27 房間四向步態重製（1.1.13 已部署）

| 檔案 | 用途 |
| --- | --- |
| `public/desktop/launcher-release-v1.json` | 已公開 1.1.13 Ed25519 更新清單，canonical bytes、簽章及 R2 安裝檔完整 SHA 已核對。 |
| `docs/LAUNCHER_ROOM_MOTION_SPEC_20260926.md`、`LAUNCHER_ROOM_MOTION_ART_20260926.json` | 十二部件四方向、32 相位、地板斜率、來源與成品 SHA、動態驗收規格與證據狀態。 |
| `docs/LAUNCHER_CREW_CANON_20260926.md` | 官方研究、45 組角色關係、原創日常劇本和表演語義。 |
| `desktop/launcher-room-motion.js`、`launcher-room-motion-data.js` | 方向圖預載／解碼、動作拍數、實際路程相位和各角色步幅／速度。 |
| `desktop/launcher-room.js/css`、`launcher-room-dialogue.js` | 房間走位、場景說話次序、聽者反應、家具面向、點選與中斷。 |
| `public/images/launcher_room/motion_v2/`、`acting_v2/`、`portrait_v2/` | 十名角色 × 四方向步態及互動，共 80 張圖集與 10 張一致角色縮圖。 |
| `tools/launcher-room/rig-engine.js`、`bake-rig.js`、`build-rig-release.js`、`encode-rig-atlas.py`、`validate-rig-manifest.js` | GPT 部件骨架烘焙、lossless alpha 編碼、可重現匯入和來源／review gate。 |
| `tools/launcher-room/motion-source-png/`、`motion-receipts/`、`rig-specs/`、`rig-selection.json` | GPT 原稿、實際提示詞、固定關節／尺度／遮罩和選取紀錄。 |
| `tools/launcher-room/rig-build/` | manifest 直接引用的 80 張原始烘焙 PNG 與 80 份 report JSON，保留縮圖與 portrait 来源 SHA 可核驗。preview／strip 中間圖不發布。 |
| `tools/launcher-room/README-rig.md` | 依賴、建置指令、圖集契約與視覺驗收限制。 |
| `scripts/launcher_room_motion_qa.js`、`launcher_room_dialogue_qa.js`、`launcher_room_browser_qa.js`、`desktop_launcher_package_qa.js` | 播放、對話、瀏覽器與完整封裝驗證，與視覺驗收分別記錄。 |

## 2026-09-25 啟動器 1.1.12 房間比例、對話與夥伴金幣（已部署）

| 檔案 | 用途 |
| --- | --- |
| `desktop/launcher-room.js/css`、`launcher.html` | 固定家具視覺比例、圖面拖曳／四向旋轉、角色步行與點擊詳情／親密度／工作面板。 |
| `tools/launcher-room/action-source-png/zoro.png`、`source-png/zoro.png`、`action_frames/zoro/`、`chibi/zoro.webp` | GPT 修正兩年前白衣索隆雙眼與左眼傷疤；九格動作和商店 Q 版備用圖一致。 |
| `tools/launcher-room/prepare_action_frames.py`、`sanji-walk2-grounded.png`、`build_walk_art_manifest.py`、`build_zoro_art_overlay.js`、`docs/LAUNCHER_ROOM_WALK_ART_20260925.json`、`LAUNCHER_ROOM_ZORO_ART_OVERLAY_20260925.json` | 重產低抬腳影格並鎖定 GPT 來源／輸出 SHA；歷史素材清單保持不變。 |
| `desktop/launcher-room-dialogue.js` | 十位原作角色人設、角色家具台詞、45 種配對的 102 組雙人對話及點擊互動台詞；先於房間主程式載入。 |
| `server/launcher-profile-shop.js` | `launcherCompanionsV1` 的親密度、聊天冷卻、五分鐘工作與展示室金幣領取交易；驗持有權及已擺放狀態。 |
| `server/index.js`、`desktop-distribution.js`、`desktop/auth-service.js`、`preload.js` | 啟動器角色資料／聊天／派工／領幣的 Socket、桌面橋接與事件白名單。 |
| `desktop/main.js`、`package.json`／lock、`scripts/desktop_launcher_package_qa.js` | 新對話模組的本機載入與 Windows 安裝封裝清單；來源、索隆美術 overlay、真封裝與 Electron 啟動檢查已通過。 |
| `scripts/launcher_room_dialogue_qa.js`、`launcher_character_economy_qa.js`、`launcher_room_browser_qa.js` | 對話資料、伺服器金幣交易與真 Chromium 房間操作驗證；定向交易及房間瀏覽器 62／62 已通過。 |
| `public/desktop/launcher-release-v1.json` | 已公開的 1.1.12 Ed25519 更新清單；指向已上傳並逐位元組驗證的 R2 Windows 安裝檔。 |

## 2026-09-25 啟動器 1.1.11 房間佈置與動作

| 檔案 | 用途 |
| --- | --- |
| `desktop/launcher-room.js/css` | 透視地板格、家具佔地與四向視角、角色路徑及全身動作影格。 |
| `public/images/launcher_room/furniture_views/`、`action_frames/` | 40 張家具四視角與 90 張十位原作角色的全身動作圖。 |
| `tools/launcher-room/furniture-source-png/`、`action-source-png/`、`prepare_furniture_views.py`、`prepare_action_frames.py`、`build_depth_art_manifest.py`、`review_depth_art.py` | 30 張 GPT 原稿、裁切處理、輸出 SHA／Alpha 清單與動作／方向 contact 檢查。 |
| `docs/LAUNCHER_ROOM_DEPTH_ART_20260925.json` | 1.1.11 新增的 130 張圖與 30 張 GPT 原稿來源及逐檔 SHA。 |
| `desktop/main.js`、`package.json`／lock、`scripts/desktop_launcher_package_qa.js` | 1.1.11 安裝封裝、受限媒體路徑與逐檔檢查。 |
| `scripts/launcher_room_browser_qa.js` | 真 Chromium 家具落格、遮擋、角色跨步、對話及家具動作驗證。 |
| `public/desktop/launcher-release-v1.json` | 1.1.11 Ed25519 簽署的公開更新清單，對應 R2 NSIS 安裝檔的大小、SHA-256 與下載網址。 |

## 2026-09-25 啟動器 1.1.10 名片與房間

| 檔案 | 用途 |
| --- | --- |
| `server/launcher-profile-shop.js`、`index.js`、`desktop-distribution.js` | 124 件目錄、獨立 `launcherCardV1` 名片交易與持有權驗證、房間四向旋轉與最多八位角色、Socket 事件白名單。 |
| `desktop/launcher.html`、`launcher-profile-shop.js/css`、`auth-service.js`、`main.js`、`preload.js` | 移除展示室與商店捷徑、頂部名片編輯、圓形頭像與相框、IPC／Socket 呼叫及素材路徑白名單。 |
| `desktop/launcher-room.js/css` | 2.5D 地板格線、四方向家具、八位角色活動、對話／家具活動與情緒肖像。 |
| `public/images/launcher_room/chibi/`、`emotions/`、`tools/launcher-room/source-png/`、`docs/LAUNCHER_ROOM_EXPANSION_ART_20260925.json` | 四位新增原作角色全身圖與十位角色四種情緒圖、GPT PNG 原稿和輸出 SHA 清單。 |
| `desktop/package.json`／lock、`scripts/desktop_launcher_package_qa.js` | 1.1.10 Windows 封裝與新增素材逐檔驗證。 |
| `scripts/launcher_profile_shop_qa.js`、`profile_shop_ownership_sql_qa.js`、`launcher_profile_shop_browser_qa.js`、`launcher_room_browser_qa.js` | 名片／房間權限、真正 JSONB 相容、桌機與窄版 UI 回歸。 |
| `public/desktop/launcher-release-v1.json` | stable 1.1.10 的 Ed25519 簽署清單：676 bytes／SHA-256 `3d27b490400e1879851dcf44f217c2fa021df75d08f17d73c246692e848c7dc1`；指向 227,150,255 bytes／SHA-256 `241a851d14259b69f8fbf4894c3aa0af2adef95e5bfe2e310975d826647b580e` 的公開安裝檔。 |
| `D:\Codex_QA\launcher-room-1.1.10\` | 真封裝 Electron、簽署清單、R2 完整下載與公開分發 144／144、Socket 10／10、下載頁 38／38 驗證報告。 |

## 2026-09-25 啟動器 1.1.9 房間與擴充商店（已部署）

| 檔案 | 用途 |
| --- | --- |
| `server/launcher-profile-shop.js`、`index.js`、`desktop-distribution.js` | 120 件商品目錄、帳號持有權、`launcherRoomV1` 正規化／公開安全摘要、`LAUNCHER_ROOM_SET` 交易與桌面事件白名單；舊 `PROFILE_UPDATE` 不得覆寫房間。 |
| `desktop/launcher-room.js/css`、`launcher.html`、`launcher-profile-shop.js/css` | 個人頁自由擺設房間、角色短距離活動、好友唯讀參觀、120 件分類商品與安全的收藏名稱。 |
| `desktop/main.js`、`preload.js`、`auth-service.js`、`package.json`／lock | 房間 IPC、`opui` 媒體白名單與 21 張新圖的 Windows 封裝清單。 |
| `public/images/launcher_room/scenes/`、`furniture/`、`chibi/`、`frames/` | 3 張場景、10 件家具、6 位既有角色 Q 版、2 款相框 WebP；貼紙／背景重用這些圖。 |
| `tools/launcher-room/source-png/`、`prepare_art.py`、`build_art_manifest.py`、`docs/LAUNCHER_ROOM_ART_20260925.json` | GPT PNG 原稿、透明精靈轉檔與 21 張資產的來源／輸出 SHA-256 清單。 |
| `scripts/launcher_profile_shop_qa.js`、`profile_shop_ownership_sql_qa.js`、`launcher_room_browser_qa.js`、`desktop_launcher_package_qa.js` | 目錄與權限、PGlite 真 JSONB 相容、隔離 Chromium 房間操作與封裝完整性驗證。 |
| `public/desktop/launcher-release-v1.json` | 目前 stable 1.1.9 的 Ed25519 簽署清單，672 bytes／SHA-256 `1e9947c2202335fb00dd2c4fd7677b27248bda36d18e8272d2983dce7a4eb3de`；指向 226,157,553 bytes／SHA-256 `60c580af768eeb896e8f724c6001b715ad56ad1b531b9041ab2a8ddabb7def19` 的公開 NSIS 安裝檔。 |
| `D:\Codex_QA\launcher-room-1.1.9\` | 簽署清單、R2 完整下載與 Range、真封裝 Electron、公開商店／Socket／下載頁驗證報告；`docs/DEV_WORKFLOW.md` 記錄發行 commit 與限制。 |

## 2026-09-25 啟動器 1.1.8 舊發行紀錄

| 檔案 | 用途 |
| --- | --- |
| `docs/DEV_WORKFLOW.md` | 保留 1.1.8 程式、221,792,955 bytes 安裝檔、SHA-256 `f00c94b92017c840f6a3fa12d3de33f1b0b7dfcdb781c347eebd61c515d7dca5` 與當時公開更新驗證；目前清單已升為上方的 1.1.9。 |

## 2026-09-25 啟動器頭像重畫檔案

| 檔案 | 用途 |
| --- | --- |
| `public/images/board/avatars/51.webp`～`62.webp` | 12 款 735×735 RGBA 透明正圓角色頭像；61 白鬍子與 62 巴其使用對照遊戲肖像後的新稿。 |
| `tools/launcher-profile/avatar-source-png/51-sanji.png`～`62-buggy.png` | 12 張 GPT PNG 原稿，每個 ID 保留一份現行來源。 |
| `docs/LAUNCHER_AVATARS_20260925.json` | 角色、原稿／輸出路徑、大小、SHA-256 與圓形 Alpha 規格。 |

## 啟動器個人頁與商店 1.1.8（2026-09-25）

| 檔案 | 用途 |
| --- | --- |
| `desktop/launcher.html`、`launcher.js`、`launcher-social.js`、`social-service.js`、`launcher-profile-shop.js/css` | 個人頁、三遊戲資料、好友參觀／頭像與留言、商店及裝扮 UI。 |
| `desktop/auth-service.js`、`main.js`、`preload.js`、`package.json`／lock | 限定 IPC／Socket 橋接、`opui` 媒體讀取與 1.1.8 安裝封裝白名單。 |
| `server/launcher-profile-shop.js`、`launcher-guestbook.js`、`chess-match-records.js`、`profile-social-stats.js`、`index.js`、`board-art-collection.js`、`desktop-distribution.js` | 87 件商品、獨立展示室錢包、原子購買／持有權、好友局部資料更新、展示白名單、留言、權威棋局紀錄與桌面事件通道。 |
| `public/images/board/avatars/51.webp`～`62.webp`、`tools/launcher-profile/avatar-source-png/`、`docs/LAUNCHER_AVATARS_20260925.json` | 12 款 GPT 《航海王》角色頭像、PNG 原稿與 SHA。 |
| `public/images/profile_decor/`、`tools/launcher-profile/source-png/`、`docs/LAUNCHER_PROFILE_ART_20260924.json` | 11 款個人頁背景／相框／貼紙 WebP、PNG 原稿與 SHA。 |
| `public/audio/bgm/track01.mp3`～`track20.mp3`、`docs/LAUNCHER_OP_BGM_20260925.json` | 沿用既有 20 首 OP 檔案，保持編號與 SHA；此輪由桌面啟動器封裝。 |
| `public/audio/profile_bgm/`、`tools/launcher-profile/compose_bgm.py`、`docs/LAUNCHER_PROFILE_BGM_20260924.json` | 三首原創 Ogg、生成腳本及來源清單。 |
| `scripts/launcher_profile_shop_qa.js`、`profile_shop_ownership_sql_qa.js`、`launcher_guestbook_qa.js`、`chess_match_records_qa.js`、`launcher_social_avatar_qa.js`、`launcher_profile_shop_browser_qa.js`、`desktop_launcher_package_qa.js`、`desktop_distribution_gate_qa.js` | 購買／留言／頭像／棋局、Chromium UI、封裝素材與分流回歸驗證。 |

## 快捷鍵與攻擊圖（2026-09-22）

- public/js/board_hotkeys.js、public/css/board_hotkeys.css：自訂按鍵、衝突選擇、輸入保護與設定面板。
- public/js/board_game.js：快捷鍵對既有選單／擲骰／合法航線／視角的接入；public/board_game.html：設定入口。
- public/js/board_move_fx.js、public/js/board_battle.js：Canvas攻擊圖縮放與額外命中停留，傷害及音效時機仍走既有流程。
- scripts/board_hotkeys_game_qa.js：真Chrome遊戲鍵盤、清單切換、事件／身份鎖與方向選路。
- scripts/board_hotkeys_settings_qa.js：真Chrome改鍵、衝突、帳號隔離及四尺寸設定畫面。
- scripts/board_attack_readability_qa.js：固定Git基線對比真Canvas攻擊尺寸、連擊停留與音效／接觸；另沿用KO回歸。
- scripts/build_board_hotkeys_fx_release.js、board_hotkeys_fx_release_builder_qa.js：限定本次五支舊程式加兩支新程式，保留既有媒體的Git凍結發布與隔離fixture。
- docs/BOARD_HOTKEYS_FX_20260922.md：範圍、驗證、部署與之後的卡頓檢查。

## 抽選插畫與圖鑑（2026-09-22）

- `public/js/board_adventure_art.js`：42組／126張插畫目錄、合法ID、獨立視覺隨機、集合正規化。
- `public/js/board_art_collection.js`、`public/css/board_adventure_art.css`：帳號本機／雲端收藏、分類／鎖定／放大介面、抽選圖片排版。
- `server/board-art-collection.js`、`server/index.js`：既有 PROFILE_UPDATE 的收藏白名單與原子聯集。
- `public/images/board/adventure_reveal/v1/`、`docs/BOARD_ADVENTURE_ART_*_V1.json`：54張新WebP与三批GPT原稿來源。
- `docs/BOARD_ADVENTURE_ART_20260922.md`：範圍、保存相容性、驗證與發布證據。
- `scripts/board_art_collection_qa.js`、`board_adventure_runtime_qa.js`、`board_adventure_settlement_qa.js`、`board_adventure_art_asset_qa.py`：真SQL／個人收藏UI、遊戲bridge／動畫時序、6階段等待與重入、126圖及54原稿完整性。
- `scripts/build_board_adventure_art_release.js`、`board_adventure_art_release_builder_qa.js`：固定基線的Board凍結／promote、65變動檔與既有媒體保護fixture。
- `public/desktop/manifests/board-package-ba5b139c7f2fd8cf.json`、`public/desktop/catalog-v3.json`：已部署的46程式／4166媒體完整Board套件；公開SHA與R2增量驗收見本次紀錄。

## 桌面入口限制（2026-09-22）

- `server/desktop-distribution.js`：metadata 白名單、桌面 renderer 相容識別、一般瀏覽器限制、R2 媒體索引及退役 service worker、Node 啟動器社交事件白名單。
- `server/index.js`：在 static 前安裝 HTTP 分流，Socket.IO 握手及 packet middleware，停供動態 client bundle。
- `public/desktop-download.html`：三遊戲共用 Windows 下載入口，簽署 release metadata 的既有 URL，無大型圖片／音樂。
- `scripts/desktop_distribution_gate_qa.js`、`desktop_distribution_browser_qa.js`、`desktop_distribution_electron_qa.js`、`desktop_distribution_release_verify.js`：隔離 gate、Chrome／舊 worker、真 Electron／AuthService 及公開 release 驗證。
- `scripts/desktop_distribution_socket_verify.js`：公開代理下預設無自訂標頭主程序與 Electron renderer 的 WebSocket／polling、主程序遊戲 packet 拒絕及瀏覽器握手拒絕。
- `scripts/lan_refresh_flow_qa.js`：選用 `BOARD_QA_USER_AGENT`，用於分流後的雙頁回歸；此 UA 測試本身不等同真 Electron 驗收。
- `docs/DESKTOP_ONLY_20260922.md`：範圍、兼容界線、CORS、QA、保護及公開部署證據。

## 戰鬥圖片與技能音效時序（2026-09-21）

- `public/js/board_battle.js`：受擊／倒地／結果展示 gate、角色與事件去重、相同圖片短路、實際技能階段發聲。
- `public/js/board_game.js`、`public/board_game.html`、`public/board_battle.html`：結果事件 castSfx、iframe／腳本版本。
- `scripts/board_battle_knockout_timing_qa.js`、`board_battle_order_browser_qa.js`：倒地完整生命週期與真瀏覽器新舊版本比較；既有 FX QA 補技能音效階段。
- `scripts/build_board_program_update.js`／`board_program_update_qa.js`：基線程式集合完全相符的凍結與更新、39／43檔 fixture。
- `docs/BOARD_BATTLE_ORDER_20260921.md`：原因、實作、各層驗證與公開部署證據。
- `public/desktop/catalog-v3.json`／`public/desktop/manifests/board-package-41425d61d6f49184.json`：本次四個程式更新，43 程式與 4,112 媒體路徑集合不變。

## 場景配樂與操作音效（2026-09-21）

- `public/js/board_audio_ui.js`／`public/css/board_audio_ui.css`：操作音效快取、即時備援、父子共用與音量面板；八個正式 Board HTML 載入。
- `public/js/bgm_manager.js`、`board_start.js`、`board_game.js`：手勢解鎖、大廳配樂、場景優先序、海格／副本／結果轉場。
- `public/board_audio_preview.html`／`public/js/board_audio_preview.js`：22 場景與 10 種音效的試聽室，不接房間／進度。
- `scripts/board_audio_ui_qa.js`、`board_audio_scene_qa.js`、`board_audio_browser_qa.js`：音效、場景及正式瀏覽器驗證；`board_bgm_continuity_qa.js` 保留既有回歸。
- `scripts/build_board_audio_release.js`／`board_audio_release_builder_qa.js`：固定基線的 43 程式凍結、清單提升及隔離 fixture；`config/desktop-program-packages-v1.json` 加入音效兩個核心檔。
- `docs/BOARD_SCENE_AUDIO_20260921.md`：曲庫、音效來源、範圍、測試及發布證據。
- `public/desktop/catalog-v3.json`／`public/desktop/manifests/board-package-866f9d61a53eca35.json`：正式 43 程式＋4,112 媒體，合計 4,155 檔；兩個音樂室檔案屬 web-only。

## 海格結果展示（2026-09-21）

- `public/js/board_sea_event_visuals.js`／`public/css/board_sea_event_reveal.css`：24 事件插畫目錄、獨立展示亂數、實際結果圖示、揭曉動畫與響應式版面。
- `public/js/board_game.js`／`public/board_game.html`：正式結果接線及既有觀看事件 detail；不改規則與持久狀態。
- `public/board_sea_event_preview.html`／`public/js/board_sea_event_preview.js`：不連房間／存檔的逐事件圖鑑與動畫預覽。
- `public/images/board/sea_event_reveal/v2/`、`docs/BOARD_SEA_ART_*_V2.json`：GPT 原作角色場景 WebP 與逐張提示詞／來源／SHA。
- `scripts/board_sea_event_reveal_qa.js`：隔離 Chrome／雙頁 LAN、實際結果、CPU、手機與素材驗證。
- `scripts/build_board_sea_event_release.js`／`scripts/board_sea_event_release_builder_qa.js`：固定發布基線，凍結已提交的 41 個程式與 72 張新圖，保留 4,040 舊媒體；獨立候選驗證及明確 promote，24 項隔離 QA。
- `config/desktop-program-packages-v1.json`：兩個核心檔新增白名單。`docs/BOARD_SEA_EVENT_ASSET_INDEX_V2.json`：72 張輸出與 GPT 原檔的雜湊、尺寸及來源統整。`docs/BOARD_SEA_EVENT_REVEAL_20260921.md`：完整範圍與驗證／部署紀錄。
- `public/desktop/catalog-v3.json`／`public/desktop/manifests/board-package-b3342dbd8b206231.json`：已發布的 Board 套件，4,153 檔；Card／Chess、v2 與既有 4,040 媒體保持。

## 航海選單與攻擊特效（2026-09-21）

- `public/board_game.html`／`public/js/board_game.js`：三橫線選單、原控制項、鍵盤與手機版；切磋完整演出等待。
- `public/js/board_move_fx.js`／`board_battle.js`／`public/board_battle.html`：命中圖片遵守700／420ms受擊窗口及載入版本。
- `scripts/board_move_fx_qa.js`、`board_move_fx_integration_qa.js`、`board_move_fx_browser_qa.js`、`battle_impact_order_qa.js`、`board_quick_voyage_qa.js`：完整影格／傷害時點、觀看播放與選單內操作回歸。
- `docs/BOARD_MENU_PACING_20260921.md`：驗證、部署與資料保護紀錄。

## 敵人島勝利後進島（2026-09-21）

- `public/js/board_game.js`：戰後必要進島狀態、播放關閉後重試、擲骰攔截、服務結束清理及共鬥回合選擇；`public/board_game.html` 更新載入版本。
- `scripts/board_enemy_victory_service_qa.js`、`scripts/board_enemy_service_state_qa.js`：真實 Chrome／Socket.IO 受控勝利流程，以及進島狀態、相容性與操作門控回歸。
- `scripts/build_board_program_update.js`：以既有 v3 完整媒體清單保留所有素材，從 Git HEAD 更新 Board 程式並產生可核對的增量候選。
- `docs/BOARD_ENEMY_VICTORY_SERVICE_20260921.md`：原因、修改、隔離測試、公開部署與資料保護證據。

## 招式素材正式發布（2026-09-21）

- `scripts/promote_board_move_fx_release.js`：將凍結候選與已提交 Git HEAD 的 628 個輸入逐項核對，再提升 Board v3 catalog／manifest。
- `scripts/build_desktop_program_catalog.js`、`scripts/desktop_program_media_guard_qa.js`：通用打包前阻止丟失現有 v3 額外媒體，含不寫入 metadata 的隔離回歸。
- `docs/BOARD_MOVE_FX_RELEASE_20260921.md`：本次發布版本、公開讀回、瀏覽器及正式資料保護結果；素材來源與本機 QA 仍見原實作紀錄。

## 航海錄招式演出（2026-09-21，本機候選）

- `public/js/board_move_fx.js`：圖片影格播放器、精準招式／變體查找、有限快取；`board_move_fx_catalog.js`：遊戲使用的生成目錄。
- `public/board_move_fx_preview.html`、`public/js/board_move_fx_preview_data.js`：不連帳號／房間／存檔的獨立試播頁及完整角色招式清單。
- `public/images/board/battle/move-fx/v1/`：GPT 生成後本機去背的 RGBA WebP；`public/audio/board_game/move-fx/v1/`：遊戲內使用的短版混音 OGG。
- `public/js/board_game.js`、`board_battle.js`、兩個 Board HTML：視覺事件補上穩定招式 ID、音效與播放器載入；命中／連擊／觀戰時間保持原值。
- `scripts/data/board_move_fx_v1.json`、`build_board_move_fx_catalog.js`：可重建的固定逐招對照；`process_board_move_fx_atlas.py`：本機色鍵去背；`qa_board_move_fx_assets.py`：透明度、影格、來源及總覽圖檢查。
- `scripts/build_board_move_sfx.py`、`scripts/data/board_move_sfx*_v1.json`：音效配方；`docs/BOARD_MOVE_SFX_PROVENANCE_V1_FINAL.json`、`BOARD_MOVE_SFX_PROVENANCE_V1_VARIANTS_FINAL.json`：原素材授權來源、雜湊、混音紀錄。
- `scripts/board_move_fx_qa.js`、`board_move_fx_integration_qa.js`、`board_move_fx_browser_qa.js`、`board_move_fx_qa_isolation.js`：播放器、接線、隔離真瀏覽器驗證；`docs/BOARD_MOVE_FX_20260921.md`：交付與限制。
- `config/desktop-program-packages-v1.json`：Board 兩支新核心 JS 白名單；`scripts/build_board_move_fx_release_candidate.js`：只輸出獨立候選目錄，凍結 589 筆新媒體與可審查套件，不改公開 catalog。
- `docs/BOARD_MOVE_FX_PROVENANCE_V1.json`、`BOARD_MOVE_FX_BROWSER_QA_V1.json`：102 組 GPT 原圖／完整提示詞／去背與影格 SHA，以及真瀏覽器最終驗收。
- `docs/BOARD_MOVE_FX_RELEASE_INPUTS_V1.json`：新增 589 媒體與 39 程式的候選範圍／原始與正規化 SHA；未提交、未發布。

## 航海錄操作與任務提示（2026-09-20，已部署）

- board_game.js／board_game.html：快速模式、骰子與開箱節奏、主線委託保留、選人被動、完成通知與手機排版。
- board_battle.js／board_battle.html：唯讀戰鬥提示；board_missions.js：第 83／89 話門檻說明。
- scripts/board_quick_voyage_qa.js、board_battle_decision_hints_qa.js、board_mission_guidance_qa.js、board_draft_passive_browser_qa.js：定向瀏覽器驗證；board_spectator_release_verify.js 支援指定發布基線。
- docs/BOARD_VOYAGE_QUALITY_20260920.md：範圍、驗證、部署與回復；證據 D:/Codex_QA/board-quality-20260920/。
- public/desktop/catalog-v3.json、desktop/manifests/board-package-d5357a5866ea75d8.json：匹配五份 Board 程式的桌面增量更新，Card／Chess 套件不變。

## 航海錄與個人頁發布（2026-09-19）

- public/profile.html：收藏放大視窗接入既有 Card Finish／Depth，懸賞令維持靜態；保留正式 cursor 與本地 Socket.IO 引用。
- public/desktop/catalog-v3.json、desktop/manifests/card-package-*.json：個人頁對應的 Card 增量套件；Board／Chess 不變。
- docs/BOARD_CARD_PROFILE_RELEASE_20260919.md：正式來源、發布順序、本機／公開完整性證據與回復方式；外部 QA 證據置於 D:/Codex_QA/profile-deploy-20260919。

## 觀看連續播放（2026-09-19）

- public/js/board_remote_playback.js：解碼後的展示佇列、計時與戰鬥／地圖等待；不持久化。
- board_game.js：逐格步速、觀看事件、戰鬥暫存與控制权；board_battle.js：各招唯讀畫面、順序播放；兩個 HTML 更新載入版本。
- scripts/board_remote_playback_qa.js、board_battle_spectator_playback_qa.js、board_spectator_playback_browser_qa.js：定時計時與雙頁 Socket 回歸；board_reconnect_client_qa.js 補 connected/id fixture。
- docs/BOARD_SPECTATOR_PLAYBACK_20260919.md：範圍、證據與尚未發布狀態。

## 我的航海錄（2026-09-14）

- `server/board-voyage-records.js`：完整紀錄 v2、備份、私人副本；遊戲 state 視為不透明快照，不合併世界。
- `server/index.js`：已驗證身份、成員清單／原團等待室、完整保存、revision CAS、舊檔匯入與持久化。
- `public/js/board_game.js`、`public/board_game.html`：手動／自動保存、帳號與紀錄本機隔離、衝突處理、管理入口。
- `public/js/board_start.js`、`public/board_start.html`：我的航海錄、名稱／備份管理、原團集合、個人副本及舊紀錄匯入。
- `scripts/board_voyage_records_server_qa.js`、`scripts/board_voyage_records_browser_qa.js`：隔離持久化、授權／衝突與真瀏覽器續玩驗證。
- `scripts/board_voyage_records_auth_browser_qa.js`：延遲帳號驗證的真瀏覽器登入／集合回歸；`scripts/board_voyage_records_release_verify.js`：唯讀核對 R2 新 blobs、正式 runtime identity 與程式／metadata SHA。
- `docs/BOARD_VOYAGE_RECORDS_20260914.md`：操作、相容性、驗收、發布與回復紀錄。桌面更新沿用 Board v3 catalog／immutable manifest。

## 啟動器社交 1.1.7（2026-09-10）

- desktop/social-service.js：主程序好友與私訊，沿用 AuthService 的 socket/deviceId，受限 IPC。
- desktop/launcher-social.js、launcher-social.css：分欄好友／邀請／聊天與響應式 UI。
- desktop/launcher-account-ui.js、launcher-updates-ui.js：首次取名與已偵測新版提醒。
- server/player-display.js、server/index.js：未取名公開代稱、改名通知與遊戲 presence 類別。
- public/chess/battle-social-v1.js：已開聊天標題刷新、DM id 去重；index.html／battle-game.html 更新 query。
- scripts/launcher_social_qa_server.js、launcher_social_electron_qa.js、chess_social_identity_qa.js：隔離 DB、真 Electron／Socket.IO 互動與 Chess 元件回歸。
- docs/LAUNCHER_SOCIAL_RELEASE_20260910.md：來源、範圍、驗證、发布與回復。

## CPU 停靠結算修正（2026-09-10）

- public/js/board_game.js：CPU 學招式完成／失效佇列清理的 modal 所有權保護。
- public/board_game.html：`js/board_game.js?v=20260910-cpu-arrival-v1` 入口版本。
- public/desktop/catalog-v3.json、public/desktop/manifests/board-package-40947c7bd7fe4b29.json：本輪 Board 程式與媒體完整清單；Card／Chess 套件沿用原值。
- scripts/board_cpu_arrival_qa.js：真實 1 真人＋3 CPU 大廳、自然航行及學技碰撞的固定重現／回歸。
- docs/BOARD_CPU_ARRIVAL_FIX_20260910.md：原因、修正界線、驗證、套件與回復。

## Board 省流量發布（2026-09-10）

- `public/js/board_state_wire.js`、`board_state_receiver.js`、`server/board-state-wire.js`：差異編碼、接收基準／完整恢復與每 socket 廣播；接入 `board_game.js`、`server/index.js`。
- `public/board_*.html`：package 內 10 份文件的無行為 release 註解；`board_game.html` 載入兩個新 JS 並更換 query。
- `config/desktop-program-packages-v1.json`：Board 程式白名單 36 檔。`public/desktop/catalog-v3.json` 與新 Board manifest 由已提交 bytes 重建。
- `tools/desktop-r2-publisher/publish.js`、`scripts/desktop_r2_program_publish_qa.js`：HTML binary／no-transform 傳輸 metadata 與新舊 immutable 驗證。
- `scripts/board_state_wire_qa.js`、`board_state_wire_integration_qa.js`、`lan_refresh_flow_qa.js`、`board_reconnect_client_qa.js`：codec／恢復、四連線、新舊相容與兩瀏覽器驗證。
- `scripts/desktop_board_wire_update_qa.js`：已安裝 1.1.6 的原始 ASAR 下載碼，在隔離 QA 快取驗證公開新檔、Range 續傳及 runtime MIME；`--live-download --full-upgrade` 由舊 receipt 完整更新並檢查來源 cache 未改，live 網路須顯式旗標。
- `docs/BOARD_STATE_WIRE_20260910.md`、`BOARD_STATE_WIRE_RELEASE_20260910.md`：設計、量測界線、發布與回復結果。

## 桌面完整本機執行包／啟動器 1.1.6（2026-09-07）

| 檔案／位置 | 功能／狀態 |
| --- | --- |
| `config/desktop-program-packages-v1.json` | Card／Board／Chess 入口及允許的 document/style/script/data/WASM 白名單；保存 v2 catalog／manifest SHA 基線。 |
| `scripts/build_desktop_program_catalog.js`、`desktop_program_package_common.js`、`desktop_program_catalog_qa.js` | 從 Git `HEAD` 讀正式程式 bytes，與既有 v2 媒體合併為 schema 3；驗證排序、路徑、SHA、引用、重建決定性及 v2 不變。 |
| `public/desktop/catalog-v3.json`、`public/desktop/manifests/{card-package-ca025698d8851a35,board-package-68ec6b205918f818,chess-package-cdab9e869c05f12d}.json` | 三遊戲完整 runtime 身分與不可變清單：Card 739、Board 3485、Chess 1406 檔；共 5630 logical／5145 unique。 |
| `public/vendor/`、`public/css/card-entry-tailwind-v1.min.css` | 固定 React／ReactDOM／Babel／Socket.IO client 與 Card 入口 Tailwind CSS；`vendor/licenses/` 保存版本授權。 |
| `desktop/program-runtime.js`、`asset-store.js`、`runtime-asset-cache.js`、`main.js` | schema 3 安裝／receipt、同 HTTPS origin 的本機靜態攔截、API/Socket passthrough、啟動前遠端身分確認與 fail-open Render fallback。 |
| `server/index.js` | 在 static middleware 前提供 `GET /api/desktop-runtime-package/:gameId`；逐項驗證 catalog/config/manifest 及正式 program SHA，unknown 404、任何不一致 503、全部 no-store。 |
| `tools/desktop-r2-publisher/publish.js`、`publish-saved-r2.ps1`、`README.md` | v2 預設保持相容；顯式 schema 3 會從 Git HEAD／核准 Chess 來源發布完整 runtime CAS。正式結果 uploaded 81、skipped 5064，無刪除／覆寫。 |
| `scripts/desktop_program_runtime_qa.js`、`desktop_program_protocol_electron_qa.js`、`desktop_runtime_package_endpoint_qa.js`、`desktop_r2_program_publish_qa.js` | exact handshake、URL/origin、document/CSS/JS/Worker/WASM/media 本機命中、API/Socket 網路、fail-open、伺服器 tamper 與 immutable publisher 專項。 |
| `desktop/package.json`、`desktop/package-lock.json`、`scripts/desktop_launcher_package_qa.js` | 啟動器 1.1.6；ASAR 新增 `program-runtime.js` 並內建 v2/v3 catalogs 與 manifests。正式 win-unpacked：236 ASAR entries、77 launcher files、8 catalog files。 |
| `D:\OnePieceDesktopBuilds\release-1.1.6\ONE-PIECE-Tabletop-Launcher-1.1.6-x64.exe`（非 Git） | x64 NSIS：152,434,817 bytes；SHA-256 `21b31db506c146d0bef1785b5cf8f5efd9a8a56317a474d4c44ff11e7686c335`。 |
| `public/desktop/launcher-release-v1.json` | Ed25519 簽署 stable 1.1.6；artifact 指向 R2 immutable 1.1.6 installer，舊 1.1.5 可檢查並安裝更新。 |

正式 Render commit `89b45358` 已完成 5 份 metadata、89 個 program bytes／SHA、三個 runtime identity、unknown 404 與完整 installer SHA postdeploy 驗收；回復 branch 為 `codex/rollback-before-desktop-local-runtime-v1`（`46585bcb`）。

## 霸海戰棋好友邀請／CPU 防卡熱修 V2 檔案（2026-09-07）

| 檔案／位置 | 功能／狀態 |
| --- | --- |
| `public/chess/battle-social-v1.css`、`battle-social-v1.js`、`pre-match-lobby.js` | 棋局頁共用好友 dock／聊天室／toast 樣式及專用邀請選擇框；等待室內可直接邀請線上好友，層級高於 lobby，房間開始或離開時自動關閉。 |
| `public/chess/battle-texture-load-guard-v1.js` | Electron 本機 CAS 動態貼圖以 `fetch` → blob → `createImageBitmap` → canvas 載入，15 秒只作故障上限；不再用站立圖取代動畫或靜默提交棋步。失敗時復原 FEN、棋盤、鏡頭、暫存動畫物件及輸入鎖；提供唯讀 `__BATTLE_TEXTURE_GUARD__.getState()` 供驗收。 |
| `public/chess/battle-room-runtime-v1.js` | CPU 思考及遠端 committed move 加入 `try/finally` 與 authoritative FEN 復原；debug state 額外顯示 `cpuThinking`。 |
| `public/chess/battle-game.html`、`index.html`、`battle-game-loader-v1.js` | 載入上述 CSS／guard 並使用 `invite-picker-v1-20260907`、`desktop-bitmap-loader-v2-20260907`、`cpu-move-recovery-v2-20260907` cache-bust。 |
| `scripts/chess_friend_invite_ui_qa.js`、`chess_cpu_move_recovery_qa.js` | 驗證邀請框層級／關閉／cache-bust、桌面 bitmap 載入、動畫失敗不提交、FEN／棋盤／鏡頭復原與 runtime finally 防線。 |

正式熱修提交為 `e4e76f67`；安裝版連正式站的走子／CPU／吃子截圖與狀態報告保存在 `D:\OnePieceDesktopQA\chess-v2-production-final\`。大型棋盤、棋子與動畫影格仍不在上述程式目錄，而由已安裝的 D 槽 CAS 經 `opcache://asset` 提供。

## 霸海戰棋／桌面啟動器 1.1.5 發布檔案（2026-09-07，已發布）

| 檔案／位置 | 功能／狀態 |
| --- | --- |
| `public/chess/index.html`、`battle-start-v1.css`、`battle-start-v1.js`、`battle-game-social-shell-v1.js`、`battle-social-v1.js` | Chess 正式入口、登入後遊戲選單／房間／社交殼。正式路徑是 `/chess/index.html`，不是舊 junction 或 `battle_chess` 測試路徑。 |
| `public/chess/battle-game.html`、`battle-chess.css`、`battle-chess.js`、`battle-click-priority-fix.js`、`battle-game-loader-v1.js`、`battle-room-runtime-v1.js`、`battle-texture-load-guard-v1.js`、`player-header-ui.js`、`pre-match-lobby.js`、`battlefield-profile-frame.js`、`multiplayer-config.js`、`favicon.svg` | 正式棋局 UI／runtime／兩階段等待室與 multiplayer bridge。`pre-match-lobby.js` 保留收到 snapshot 時的 ready；貼圖守衛只為演出失敗提供回退，不改核心棋規。 |
| `public/chess/assets/vendor/stockfish-18.0.0/` | Stockfish 18 lite single JS／WASM、`COPYING.txt` 與 `SOURCE.md`；保留上游授權／來源。這是本機 vendor，不從 R2 Chess image manifest 下載。 |
| `public/chess/images/board/avatars/{50.webp,cpu2.webp}` | 兩張必要本機 avatar。熱修後正式 bundle 合計 24 required files：18 program、4 vendor／license、2 avatar；大型 Chess 圖片不在本目錄。 |
| `public/desktop/manifests/chess-assets-4a14ed8c714c0b60.json` | `images/chess/assets/*` 的 immutable 邏輯清單：`1,380` 檔／`330,834,762` bytes，SHA-256 `ea710d9921d2826200dd41a808e222c7c337dd4a4f276e338eb4324f4a18adad`。 |
| `config/desktop-chess-assets-v1.json`、`scripts/build_desktop_chess_manifest.js` | 將外部正式來源 `D:\航海王西洋棋\GRAND-LINE-BATTLE-多人發布版-v1\public\assets` 驗證並映射成上述版本化 manifest；不把外部素材複製進 Git。 |
| `public/desktop/catalog-v2.json`、`scripts/build_desktop_game_catalog.js` | schema 2 三遊戲控制面；Chess 指向新 manifest，Card 仍為 `710` 檔／`705,711,887` bytes、Board 為 `3,451` 檔／`1,276,186,364` bytes，既有 release／manifest SHA 不變。build 明確排除 `images/chess/assets/`，避免被 Card 收入。 |
| `public/desktop/catalog-v1.json` | 舊 `1.1.4` 啟動器的相容權威，原位元組不變且 Chess 仍 unavailable；不得用 schema 2 整份覆寫。 |
| `desktop/asset-store.js`、`desktop/main.js`、`desktop/launcher.js` | `1.1.5` 支援 `card|board|chess` 的下載／更新／修復／單款移除與啟動。Chess entry 為 `/chess/index.html`，partition 為 `onepiece-chess-desktop-v1`；沿用 receipt／LKG／CAS、Range、SHA、realpath／junction 安全及跨遊戲共用 blob 保護。 |
| `desktop/package.json`、`desktop/package-lock.json` | 版本 `1.1.5`；extraResources 帶 `catalog-v2` 和 Card／Board／Chess 三份精確 manifest，不內嵌 330 MB Chess 大型圖片。 |
| `D:\OnePieceDesktopBuilds\release-1.1.5\ONE-PIECE-Tabletop-Launcher-1.1.5-x64.exe`（建置產物，非 Git） | 已發布 x64 NSIS installer；`152,185,039` bytes，SHA-256 `a49462b5a9a0990e82a8fe4883a6c785c93b7b1c2c891391d49067bec3e938aa`。R2 immutable URL 完整 GET 與本機一致，Range `0-63` 為 `206`／`MZ`／cache `HIT`。 |
| `public/desktop/launcher-release-v1.json` | stable `1.1.5` 發布入口；artifact URL 指向上述 R2 installer，`publishedAt=2026-09-06T20:20:45.031Z`，並由 `launcher-ed25519-cadd711c990664d5715de23131cadf45` 簽署。正式檔與 DPAPI 候選逐 byte 相同且簽章驗證通過。 |
| `server/index.js`、根 `package.json`、`package-lock.json` | `chess.js@1.4.0` 權威多人房與走棋；支援 authenticated waiting／preparation／playing、CPU、觀戰、邀請、重連。server 忽略 client FEN／SAN／capture、自行驗證 move 與終局；Chess rooms 仍是單 process 記憶體。另提供經 catalog／manifest 驗證的 `/images/chess/assets/*` → R2 CAS `302` fallback。 |
| `tools/desktop-r2-publisher/{publish.js,publish-saved-r2.ps1,README.md}` | 新增 `--game chess`／`--chess-source`，驗證外部來源 realpath／SHA 後發布 immutable CAS。正式 `1,370` unique blobs／`329,861,974` bytes，`uploaded=1367`、`skipped=3`；無 Delete、無覆寫。 |
| `scripts/chess_release_bundle_qa.js`、`chess_multiplayer_protocol_qa.js`、`chess_asset_fallback_qa.js` | bundle／真 Socket.IO protocol／R2 fallback 專項。覆蓋兩階段 ready、loadout、觀戰、CPU、重接、move sequence、非法步、偽造 FEN／game over、將死、三次重複、合法 redirect、未知／越界／暫時錯誤。 |
| `scripts/desktop_game_catalog_qa.js`、`desktop_asset_store_qa.js`、`desktop_r2_publish_qa.js`、`desktop_installed_media_smoke.js`、`desktop_launcher_package_qa.js`、`desktop_service_worker_isolation_qa.js` | 三遊戲 catalog、外部 Chess publisher source、安全安裝／更新／解除安裝、三 partition、source／packaged package 與 Electron 媒體 smoke。catalog QA 為 Card `710`、Board `3451`、Chess `1380`、shared `13`、launcher-only `15`；logical `2,312,733,013` bytes、CAS `5,064` blobs／`2,143,507,691` bytes。 |
| `scripts/deployment_asset_manifest_qa.js` | 將 Chess core／catalog-v2 納入 Render 必備程式檢查，但仍禁止共用 browser launcher 指向 Chess；待 R2 CORS 與 browser QA 完成前不宣稱 browser 版可用。 |

正式 browser 共用啟動頁仍停用 Chess；目前支持範圍是已發布的 1.1.5 桌面啟動器。R2 抽樣缺少 `Access-Control-Allow-Origin`，不影響 Electron 本機同源攔截。Stage A `41f4f886e343a85489d05b0f1f56115a6af30361` 已通過正式 bytes／SHA 與空快取完整安裝；回滾時保留 `catalog-v1`、Card／Board manifests 與 immutable CAS／installer。已升至 1.1.5 的客戶端不會自動降版，後續修正應發布更高版本。

## Card Depth visible V2／桌面素材包檔案（2026-09-07，已發布）

截至本段，V2 `248610c5` 已於 2026-09-07 02:56:35（Asia/Taipei）上線。正式 5 份程式／清單與 240 aliases 共 245／245 HTTP bytes／SHA PASS；80 組卡 browser 2,273 項（320 HTTP／0 page errors）與原 V1 profile 的 SW postdeploy 77 項均 PASS。R2 211 個新 CAS 物件已完成完整 GET／SHA 核對；下方「V1 未發布」只是歷史快照。

- `public/js/card_finish_v1.js`、`public/css/card-finish-v1.css`、`public/game.html`：V2 可見卡 idle 預載與 query `20260907-depth-visible-v2`；最多 2 工作並行、4 surfaces。hover 僅更新角度／反光；web 只 visible-lazy，手機／觸控與減少動態採靜態呈現，省流量或不支援遮罩時不載分層素材。
- `public/images/card-depth/v1/{normal|enh|lux|lux-enh}/{0..19}/{background,subject,foreground}.webp`：240 個相同位元組 aliases，沿用現有 launcher 1.1.4 的 `/images` 攔截。保留 `public/card-depth/v1/` 原路徑；素材 logical size 13,632,032 bytes，211 unique blobs／13,479,592 bytes 已上傳至 immutable R2 CAS。
- `desktop/generated/image-manifest.json`、`desktop/generated/asset-manifest.json`、`public/desktop/catalog-v1.json`、`public/desktop/manifests/card-assets-440918e609684317.json`：新 Card 清單為 710 檔／705,711,887 bytes；Board 繼續引用 `board-assets-eb95373ee6ab1aa3.json`。既有玩家按「下載更新」才會下載新增素材，不是自動下載。
- `desktop/package.json`、`scripts/desktop_launcher_package_qa.js`：只同步後續打包所引用的新 Card manifest 與保留的舊清單；本次不要求發新版 installer，也不更新 installer 簽章 manifest。
- `scripts/desktop_card_depth_bundle_qa.js`：桌面 alias／manifest／原位元組／本機素材路徑回歸；`scripts/card_finish_unit_qa.js`、`scripts/card_depth_browser_qa.js`：V2 載入時機、生命週期、輸入回退與完整 80 卡驗收。正式 browser 報告在 `artifacts/card-depth-visible-v2/browser-live/browser-report.json`，2,273 項 PASS。
- `scripts/card_depth_visible_v2_sw_qa.js`：獨立 V2 更新前／後驗證，輸出 `artifacts/card-depth-visible-v2/sw/`。更新前 baseline 82 項 PASS；postdeploy 延續同一 V1 profile／nonce 為 77 項 PASS、`oldProfileRefresh=PASS`，舊 cache key 保留，可見卡於無 hover 時已 `ready`。不改舊 `card_depth_sw_qa.js`／V1 profile／報告。
- `tools/desktop-r2-publisher/publish.js`、`publish-saved-r2.ps1`：沿用正式 CAS 去重、來源 SHA／bytes、HEAD／conditional PUT 與 Render fallback；首次 `uploaded=211`／`skipped=3486`，完整重跑 `uploaded=0`／`skipped=3697`。不增加模型或把原卡送到推論服務。
- `docs/CARD_DEPTH_VISIBLE_V2_RELEASE.md`：本輪權威狀態、舊 V1 postdeploy 證據位置、待驗項及回滾邊界。原 `CARD_DEPTH_V1_RELEASE.md` 與 `CARD_DEPTH_V1_ASSETS.json` 保留歷史／製作 provenance；回滾保留 aliases、catalog、immutable manifests 與 CAS，避免反降版。

本輪只處理 Card 顯示與素材交付，不改 Card／Board 規則、Socket、DB、帳號、存檔或 Board 程式。四份文件的舊歷史段落保留，不整份覆蓋其他工作樹文件。

## Card Depth V1 製作／驗收檔案（2026-09-07，候選通過／未發布）

`tools/card-depth/` 為唯讀原卡的離線製作工具、逐卡保護與 alpha 修補配方；C／D 的 22 份頂層文字檔與 6 份 jobs 雜湊一致。模型／venv 不在 repo，`THIRD_PARTY_NOTICES.txt` 與 `SAM_APACHE_2_0.txt` 保留來源及授權。

普通目錄 `public/card-depth/v1/{variant}/{id}/` 放 background.webp、subject.webp、foreground.webp（最後者僅 alpha mask）；最終 80 卡／240 檔、13,632,032 bytes 已完成美術審查、重建及逐檔雜湊核對。`docs/CARD_DEPTH_V1_ASSETS.json` 為完整清單，LF SHA-256：`88d1f47444cfc6bedbdfce27648947530909f1f8323d4ff8842ce699092969db`。runtime 沿用 `public/js/card_finish_v1.js`／`public/css/card-finish-v1.css`。

- `scripts/card_depth_browser_qa.js`：全 80 卡與 lifecycle、桌機／觸控、失敗回退驗收；最終 2,262 項、80 組／320 個 HTTP 回應 PASS，page errors 0。
- `scripts/card_depth_sw_qa.js`：既有 Service Worker 更新前／後的版本、快取及景深資源驗收；正式更新後結果仍待發布流程補記。
- `scripts/card_depth_assets_live_qa.js`：從指定發布 commit 讀取三份公開程式與 `CARD_DEPTH_V1_ASSETS.json`，核對正式 HTTP 共 243 檔的 bytes／SHA；只讀正式站，報告寫在非公開 artifacts，不是遊戲測試。
- 既有 `scripts/card_finish_unit_qa.js` 單元 4,901 項 PASS；`scripts/card_finish_live_qa.js` 的兩帳號 candidate 連續兩輪 PASS。D 樹 `artifacts/card-finish-v1/` 下的 `real-candidate-2026-09-06T17-59-45-524Z.json` 驗證 hand／drawn／peerSync／兩處景深，`real-candidate-2026-09-06T18-00-44-158Z.json` 另記錄 6 次出牌、基德重選與香吉士 PK 至自然 ended。兩輪 page errors 0、既有媒體 404 各 4 筆；自然禁選僅為技能禁選數字，未完成禁選卡片真人案例。

`docs/CARD_DEPTH_V1_RELEASE.md` 由主流程補記發布狀態；製作／QA 證據在非公開 `artifacts/card-depth-v1/`，7 張獨立修補紀錄位於 `enh-corrections/REVIEW.md` 與 `lux-enh-b-corrections/REVIEW.md`。尚未 push／部署，不把 candidate 通過當成正式 live 或 SW 更新通過。

## Card Finish V3 出牌固定框修正（2026-09-06，已發布）

正式 `ff72fbfb` 公開仍只有 `public/game.html`、`public/css/card-finish-v1.css`、`public/js/card_finish_v1.js`；引用 `20260906-finish-frame-v3`。button 保留互動／凍結遮罩，背景與固定框透明，face 負責會跟隨傾角的外觀與選牌提示。unit/browser QA 已更新；報告與截圖在隔離樹 `artifacts/card-finish-frame-v3`。真 SW baseline 19／postdeploy 139 項證據在 `artifacts/card-holo-release-v458/card-finish-frame-v3-*.json`，兩帳號正式測試在 `artifacts/card-finish-v1/real-live-*.json`，產物不發布。完整狀態見 `docs/CARD_FINISH_V1_RELEASE.md`。

## Card Finish V1 獨立實作已發布（2026-09-06）

正式部署為 `986430ca`，公開清單仍只有下表前三檔；最終驗收包括 live 雙帳號和 postdeploy 97 項 PASS。實際報告位於 `D:/Codex_Release_Worktrees/card-holo-v458-release/artifacts`；三份 QA 與五份文件亦同步回 C 槽主來源。完整結果及 SHA 見 `docs/CARD_FINISH_V1_RELEASE.md`。

### 發布前檔案與驗收快照（歷史）

| 檔案 | 功能／狀態 |
| --- | --- |
| `public/game.html` | 只增加四個 `[data-card-finish]` 卡面接點、圖鑑容器 class 與兩個新資源引用；原 inline 遊戲流程不變。 |
| `public/css/card-finish-v1.css` | 獨立卡面外觀、觸控／reduced-motion 靜態與 disabled／冰凍呈現；不接管點擊。 |
| `public/js/card_finish_v1.js` | 依實際圖片與既有 DOM 狀態套用 plain／foil 顯示；不送遊戲事件。以上三檔是唯一的新公開候選範圍。 |
| `scripts/card_finish_unit_qa.js` | 新版單元回歸，`4,437` assertions PASS。 |
| `scripts/card_finish_browser_qa.js` | 真正瀏覽器 fixture，`172` 項 PASS、`0` page errors。 |
| `scripts/card_finish_live_qa.js` | 正式雙帳號、雙隔離瀏覽器 candidate／live runner；帳密只由 stdin JSON 或環境變數提供。candidate 一房連續流程 PASS：hand／drawn／peer sync／finish hooks／青雉冰凍自然禁選與實體禁選攔截全為 true，page errors 為 `0`。公開 live 仍待部署後執行。 |
| `artifacts/card-holo-release-v458/card_finish_release_qa.js`、`card-finish-predeploy-state.json` | 預發布資源／Service Worker 驗收：desktop／mobile／reduced、四份實際資源 SHA 與既有 `op-card-v7.5` profile 共 `93` 項 PASS；postdeploy 尚未執行。 |
| `docs/CARD_FINISH_V1_RELEASE.md` | 獨立來源邊界、三檔發布白名單、真實候選對局證據、自然案例限制與回復方式。 |

### Card V458 舊 GPL 候選（本機歷史，不發布）

- 前次候選的 `public/game.html` bytes、`public/css/card-holo-v1.css`、`public/js/card_holo_v1.js`、`public/third_party/pokemon-cards-css/NOTICE.md` 與 `LICENSE.txt` 是舊五檔範圍；保留原授權，不納入 Card Finish V1。
- `docs/CARD_HOLO_V458_RELEASE_REPORT.md` 保留舊候選停止發布、舊 QA 與未完成驗收的歷史紀錄。

本文件列出大富翁 / Board 遊戲維護時最常需要讀的檔案。備份、暫存、複製檔不列為主流程。

## 桌面啟動器 1.1.4 發布準備（V463，R2 已上傳／Render 待驗證）

| 檔案／流程 | 功能 |
| --- | --- |
| `desktop/main.js`、`desktop/game-cursor-policy.js`、`desktop/package.json` | `1.1.4` 包整合 V461 GPU 偏好與 V462 cursor policy；沒有新增 gameplay、同步或存檔變更。Chess 維持 disabled，`r5.PNG`／`r6.PNG` 維持排除且未修改。 |
| `D:\OnePieceDesktopBuilds\release-1.1.4\ONE-PIECE-Tabletop-Launcher-1.1.4-x64.exe`（本機，非 repo） | 建置產物；`152,113,427` bytes，SHA-256 `f6edd9313eb51bbc8e75ac52cdd55a7df26a39ec47090c0c97efab8b9d90bcb9`。 |
| R2 `desktop/launcher/releases/1.1.4/ONE-PIECE-Tabletop-Launcher-1.1.4-x64.exe` | 同一 immutable installer 已上傳；完整下載 HTTP 200、`152,113,427` bytes、SHA 一致（cache MISS），Range `0-63` 為 HTTP 206、MZ 64 bytes（cache HIT）。公開 URL 為 `https://game-assets.rihdi.tw/desktop/launcher/releases/1.1.4/ONE-PIECE-Tabletop-Launcher-1.1.4-x64.exe`。 |
| `public/desktop/launcher-release-v1.json` | Ed25519 signed candidate 已驗證並提升；更新服務確認 current `1.1.3` 對 `1.1.4` 為 `updateAvailable=true`，同版為 `false`。`1.1.2` 缺少新信任根，仍需手動安裝新版。 |
| V463 QA | GPU／cursor source＋packaged 168 assertions、update service／signature／R2 publisher／SW isolation、deployment manifest／catalog、source＋packaged＋installer package 與 packaged media Range 206／cache hit／NVIDIA active 均 PASS；8797 三入口 HTTP 200。本機無 DB，不宣稱新增登入 QA。 |
| V463 待驗證 | R2 完整下載與 Range 已通過；Render source 部署與線上驗證尚未完成，目前不可視為完整正式發布。V461／V462 local-only 段落保留其歷史狀態。 |

## 桌面遊戲游標全框架接管（V462）

| 檔案 | 功能 |
| --- | --- |
| `public/css/card-cursor-buggy-v3.css`、`public/css/board-cursor-nami-v3.css` | V4 cursor 規則；沿用既有圖與熱點，使用 `any-hover`／`any-pointer` 支援觸控＋滑鼠，讓一般／互動／按下 theme 外觀接管原生 text／zoom／grab／wait cursor，但不改輸入 caret、點擊或拖曳功能。 |
| `public/js/game_cursor_feedback_v1.js` | V4 pointer-only guard；預載三態、必要時處理 inline `cursor:... !important`、原位升級舊 V1 guard 且不重複光圈；沒有 mousemove、rAF 或全 DOM polling。 |
| Card 六個正式頁、Board 九個正式 document／iframe | CSS 與 feedback query 統一升版，避免舊快取遮蔽 V4；頁面範圍、游標圖片、熱點及點擊效果維持既有來源。 |
| `desktop/game-cursor-policy.js` | 在 webContents 主 frame／`frame-created`／`dom-ready` 注入打包內 theme CSS／feedback；驗證 exact game origin，繼承 `about:blank`／`about:srcdoc` 必須有可信任父 frame，並在 renderer 再驗證。無新 IPC 或 `nodeIntegrationInSubFrames`。 |
| `desktop/main.js` | 遊戲正式 launch 前安裝 cursor policy；不更動 V461 的 `configureGpuPreference()` 或其他遊戲啟動狀態。 |
| `desktop/package.json`、`scripts/desktop_launcher_package_qa.js` | ASAR 加入 policy module，extraResources 的 `cursor-policy/` 直接打包兩份 public CSS 與一份 public feedback script；source／已安裝 package QA 均 PASS，為 235 ASAR entries、77 launcher files、catalog＋Card／Board 兩份 manifest 共 3 檔，三份資源 SHA 與 public 完全一致。Chess 仍 disabled，只有 Card／Board 可玩。 |
| `scripts/desktop_game_cursor_qa.js` | Electron 44.1.1 fallback fixture：source 實跑 168 assertions／1.67 秒 PASS，本機已安裝 ASAR＋resources 實跑相同 168 項／3.78 秒 PASS，獨立重跑 168 項／1.5 秒亦 PASS。覆蓋主／子／about frame、origin、inline `!important`、三態、input／drag 與 cached resources。首輪 120 秒逾時後只為 QA 加入 stage、bounded loadURL／executeJS／teardown 診斷，未修改 product。 |
| `scripts/game_cursor_qa.js` | 本機十五頁 Web 回歸 `GAME_CURSOR_QA=PASS`：Card 6、Board 9、touch、legacy guard、動態 native cursor、typing／click／explicit drag 功能邊界均通過。 |
| GPU／Service Worker／media 回歸 | V461 GPU preference 與 Service Worker isolation PASS；開發版及實際已安裝 executable media smoke 均 PASS。packaged smoke 為 cache hit／selected-root，Card image／audio／video 與 Board audio／video 全部 Range 206；GTX 1050 Ti active、Intel HD 630 inactive，high-performance 與 GPU compositing／rasterization／video decode／WebGL enabled。 |
| `D:\ONE PIECE TABLETOP SERIES\resources\app.asar`（本機，非 repo） | 已 hotpatch；SHA-256 `8c66dc3d3aa840482aa57cdbfdf853b407f10dbcb8b5e256754838aa76d139ee`。既有 ASAR 內容只修改 `main.js`／`package.json` 並新增 `game-cursor-policy.js`；版本仍是 1.1.3。 |
| `D:\ONE PIECE TABLETOP SERIES\resources\cursor-policy\`（本機，非 repo） | 已複製兩份 CSS 與 `game_cursor_feedback_v1.js`，三檔 SHA 已由 package QA 確認與 public 原檔一致。 |
| `D:\Codex_BuildCache\launcher-gpu-v461\app-gpu.asar`（本機 rollback，非 repo） | 重用 V461 復原檔，SHA-256 `f923dd67a1a043ade779cfdb23a9655ed20981b262b99ad90b315c25bbed731b`；沒有建立第二份重複備份。 |
| V462 發布／驗證邊界 | 未重建 NSIS、未發布 Render／R2、未改 1.1.3 版號，其他玩家尚未取得；不改帳號、素材快取、遊戲儲存、規則或同步。8797 `npm start` 三個入口 HTTP 200 後已停服。結果不代表完整遊戲壓力／FPS benchmark；OS 對話框、原生 titlebar、網頁外 native drag 不在 Web cursor 範圍。 |

## 桌面啟動器高效能 GPU 偏好（V461）

| 檔案 | 功能 |
| --- | --- |
| `desktop/main.js` | `configureGpuPreference()` 在載入專案模組、建立視窗及 ready 前執行一次；預設追加 `force_high_performance_gpu`，但尊重既有 `disable-gpu`／`force_low_power_gpu`。不關閉硬體加速、不使用 `ignore-gpu-blocklist`、不修改 Windows 登錄檔。 |
| `desktop/main.js` 的 `collectGpuDiagnostics()` | 僅供 smoke 回報 requested preference、GPU devices 的 active／name／vendorId／deviceId、GL renderer 與 feature status；3 秒逾時後回傳 unavailable，不進一般啟動 critical path。 |
| `scripts/desktop_gpu_preference_qa.js` | 擷取並以 VM 測試 preference 函式，檢查 software、low-power、high-performance、冪等、早於專案模組／視窗／ready，以及沒有關閉硬體加速；實跑結果為 `DESKTOP_GPU_PREFERENCE_QA=PASS`。 |
| `scripts/desktop_installed_media_smoke.js` | 安裝後媒體 smoke 追加 `gpu.requestedPreference === "high-performance"` 並輸出 `DESKTOP_GPU_DIAGNOSTICS`。開發版與已安裝 1.1.3 executable 均 PASS；實機為 GTX 1050 Ti active、Intel HD 630 inactive、ANGLE D3D11，GPU compositing／rasterization／video decode／WebGL enabled；Card／Board image／audio／video 抽樣 Range 206 且 cache hit。這不是完整遊戲效能 benchmark。 |
| `scripts/desktop_launcher_package_qa.js` | 本輪 package 結構回歸為 PASS；沒有重建 NSIS 或改動 1.1.3 版號。 |
| `D:\ONE PIECE TABLETOP SERIES\resources\app.asar`（本機安裝檔，非 repo） | 已套用驗證後的 `main.js`；185 個內檔逐一 SHA 比對只有此檔改變。套用後 ASAR SHA-256 `f923dd67a1a043ade779cfdb23a9655ed20981b262b99ad90b315c25bbed731b`。 |
| `D:\Codex_BuildCache\launcher-gpu-v461\app-before-gpu.asar`（本機 rollback，非 repo） | 唯一一份約 3 MB 的套用前 rollback；SHA-256 `b87de74b5971f8bb0937b3bb918c7c2ad274094ad1431fdbf564e560e432772e`。本輪未改帳號、快取、遊戲儲存或 Windows 登錄檔。 |
| R2 1.1.3 immutable 安裝包 | 本輪沒有發布或覆寫；原始 1.1.3 安裝包尚未包含 GPU preference，其他玩家需等未來新版安裝包。 |

## 桌面啟動器 1.1.3／可信任更新與快取安全（V460）

| 檔案 | 功能 |
| --- | --- |
| `desktop/package.json`、`desktop/package-lock.json` | 現行 Windows x64 啟動器版本 `1.1.3`；ASAR 採明確白名單，extraResources 只帶核准 launcher UI／頭像／預覽、目前 catalog 及其 Card／Board manifests，不內嵌完整遊戲素材。 |
| `desktop/launcher-update-service.js`、`desktop/main.js` | 啟動器更新權威：從 Render 查 stable manifest；更新版本必須通過內建 Ed25519 公鑰簽章、允許的 Render／R2 HTTPS origin、canonical x64 檔名、大小、SHA-256 及 MZ／PE 驗證，才可下載並啟動 NSIS。 |
| `scripts/desktop_launcher_update_qa.js` | 更新安全回歸：SemVer、Ed25519 正常與竄改、未知演算法／key、來源與 redirect、檔名、大小／SHA、PE、取消、重用已驗證安裝檔及 spawn。 |
| `tools/desktop-r2-publisher/initialize-launcher-signing-key.js`、`launcher-manifest-signature.js`、`sign-launcher-release.ps1` | 建立／載入 DPAPI 保護的 Ed25519 私鑰、建立 canonical release bytes、簽署及驗證候選 manifest。私鑰只在 `%LOCALAPPDATA%\ONEPIECE-Tabletop\publisher\launcher-signing-key.json`，repo／啟動器只保存公鑰。 |
| `tools/desktop-r2-publisher/launcher-manifest-signature-qa.js` | 以暫時金鑰檢查簽署、驗證、內容竄改、錯誤簽章／key，以及 Windows CurrentUser DPAPI protect／unprotect round trip。 |
| `tools/desktop-r2-publisher/publish-launcher-artifact.js`、`publish-saved-launcher.ps1` | 經人工鎖定版本、bytes、SHA-256 且通過 MZ／PE 的 `.exe` 發布器；預設 dry run，live 只在 `desktop/launcher/releases/<version>/<filename>` 以 HEAD＋`If-None-Match: *` PUT＋HEAD 建立 immutable R2 物件，無刪除或覆寫。 |
| R2 `desktop/launcher/releases/1.1.3/ONE-PIECE-Tabletop-Launcher-1.1.3-x64.exe` | 1.1.3 人工升級安裝檔；`152,106,399` bytes，SHA-256 `c51a5e5bd7a2fed5f27fce3a8745cb8abc37f72a8ed678c305eccfc2f7894e0b`。公開完整下載、Range `206` 與 Cloudflare cache `HIT` 已驗證；不放進 Git。 |
| `scripts/desktop_r2_launcher_publish_qa.js` | 安裝檔發布安全回歸：canonical key／檔名、dry run、條件式建立、既有相同物件略過、metadata／內容衝突拒絕、412 競態重驗及無 Delete API。 |
| `desktop/asset-store.js` | 在既有 CAS／receipt／LKG／R2 fallback 外，正式素材來源固定為 `game-assets.rihdi.tw`，並拒絕磁碟或 UNC 根目錄、要求 `.onepiece-tabletop-cache-owner-v1.json`；舊快取只有 receipt／manifest 全部安全才接管。所有 managed 路徑在寫入／改名／清理／解除安裝前逐層拒絕 symlink／junction 並驗證 realpath containment，同時保護另一遊戲仍引用的 blob。 |
| `scripts/desktop_asset_store_qa.js` | 除下載與 R2 fallback 外，覆蓋正式來源白名單、QA-only loopback 注入、ownership marker、合法／可疑舊快取、磁碟根、partial／CAS junction、receipt／manifest 越界或遭變更、單款解除安裝及跨遊戲共用 blob 保留。 |
| `public/images/game_launcher/launcher_{card,board,chess}_lid_front_panel_v1.png`、`launcher_{card,board,chess}_box_shell_fixed_v1.png` | 三款遊戲各一張翻開封面與固定盒殼，共六張 launcher-only 圖；由 `desktop/package.json` 打包並走 `opui://launcher`，不屬於 Card／Board 下載內容。 |
| `scripts/build_desktop_game_catalog.js`、`scripts/desktop_game_catalog_qa.js` | `DESKTOP_ONLY_GAME_LAUNCHER_ASSETS` 精確列出上述六張圖片；和 `images/desktop_launcher/` 一樣排除於 Card／Board manifest，避免玩家重複下載啟動器 UI。 |
| `public/desktop/launcher-release-v1.json` | 目前刻意保留 `1.1.2`、無 artifact，作舊 1.1.2 到 1.1.3 的人工安裝橋接；1.1.3 已具備驗證未來 Ed25519 更新及從 R2 下載安裝檔的信任根。 |

## 桌面 Cloudflare R2 素材分發（V459）

| 檔案 | 功能 |
| --- | --- |
| `config/desktop-asset-delivery-v1.json` | 桌面大型素材公開來源的版本庫權威；目前指定 `https://game-assets.rihdi.tw/desktop/blobs/sha256`。建置時會拒絕不安全 URL，檔內不可放任何 R2 憑證。 |
| Cloudflare R2／Cache Rules（外部正式設定） | Bucket 為 `onepiece-game-assets`；規則 `ONE PIECE R2 immutable assets` 精確比對完整 URI wildcard `https://game-assets.rihdi.tw/desktop/blobs/sha256/*`，設為 Cache eligible，Edge TTL／Browser TTL 採 origin。公網抽樣已通過 `MISS`→`HIT` 與 Range `206`。 |
| `scripts/build_desktop_game_catalog.js`、`scripts/desktop_game_catalog_qa.js` | 從上述設定產生／驗證 catalog 的 `assetBlobBaseUrl`，並維持 Card／Board release、manifest SHA 與檔案／位元組總數一致。 |
| `public/desktop/catalog-v1.json`、`public/desktop/manifests/*.json` | Render 提供的桌面控制面資料。Catalog 宣告 R2 CAS base URL；兩份 immutable manifest 仍是邏輯 path、MIME、size、SHA-256 與 receipt 的內容權威。 |
| `desktop/asset-store.js` | 桌面安裝／更新下載器：以 manifest SHA 組出 `desktop/blobs/sha256/<前兩碼>/<完整 SHA-256>`，先試 R2，再逐檔退回 Render 原邏輯 URL；兩條路徑都通過 size／SHA 才提交既有 CAS／receipt／LKG。 |
| `scripts/desktop_asset_store_qa.js` | 雙來源下載 fixture；驗證 R2 優先、Range 續傳、重試、R2 404／錯誤／錯誤位元組時的 Render fallback，以及失敗不污染 last-known-good。 |
| `tools/desktop-r2-publisher/publish.js`、`package.json`、`package-lock.json` | 隔離的 R2 發布 CLI。讀正式 catalog／manifests、驗證本機與 Git committed SVG 位元組、跨遊戲 SHA 去重；預設 dry run，live 只 HEAD 與條件式 PUT，沒有刪除或覆寫。依賴只安裝在此工具目錄，`node_modules/` 不進版本庫。 |
| `tools/desktop-r2-publisher/save-r2-credential.ps1`、`publish-saved-r2.ps1` | Windows 發布憑證橋：從剪貼簿分別保存 Access Key ID／Secret，以目前使用者 DPAPI 加密到 Local AppData；發布時短暫注入 process environment 並在結束後還原。不可把密鑰複製到 repo 或文件。 |
| `tools/desktop-r2-publisher/README.md` | dry run、一次性 process environment、DPAPI 保存及 live 發布的操作說明；正式 bucket 是 `onepiece-game-assets`。首次 live upload 為 3486 個／1,800,547,515 bytes，第二輪為 uploaded 0／skipped 3486。 |
| `scripts/desktop_r2_publish_qa.js` | 發布器安全回歸：清單去重、CAS key、來源 SHA、dry-run 無網路、既有物件 skip、metadata 衝突 fail-closed、412 競態重驗與無 Delete API。 |

## 多人續戰與戰鬥主指令（V458）

| 檔案 | 功能 |
| --- | --- |
| `public/js/board_game.js` | 新戰鬥輪的正式狀態權威：清除上一輪先攻，並在一般、Boss 提示及狀態中斷路徑把新輪玩家狀態寫回既有共鬥 runtime。戰鬥 iframe 版號為 `20260905-battle-turn-resume-v124`。 |
| `public/board_game.html` | 載入 `board_game.js?v=20260905-battle-turn-resume-v430`，避免網頁或桌面啟動器沿用舊程式。 |
| `public/board_battle.html` | 右下 `battle-action-grid` 的 2×2 主指令排版；桌機採 5.25% 對稱安全內縮及等距 gap，低高度橫向畫面採 15% 內縮。 |
| `scripts/battle_turn_resume_action_qa.js` | 兩玩家輪轉回歸：種入上一輪共鬥 runtime／敵方先攻，完成暫停交棒再續戰，斷言新輪全域與 runtime 均清空、重新計算玩家先攻、iframe 點招後先顯示玩家骰且 PP 只扣一次；另量測 1920×1080／932×430 四鍵邊界與等距。 |

## 兩款遊戲專屬游標（V457）

| 檔案 | 功能 |
| --- | --- |
| `public/images/ui/cursors/card_cursor_buggy_glove_{default,pointer,pressed}_v2.png` | 《偉大航道爭霸戰》現行 48×48 RGBA 游標；只含白手套／袖口，pressed 使用獨立捏合原畫，由 Card 桌面素材 manifest 收錄。 |
| `public/images/board/cursors/board_cursor_nami_quill_{default,pointer,pressed}_v3.png` | 《新世界航海錄》現行 48×48 RGBA 白羽毛筆三態游標；由 V2 精確逆時針旋轉 90 度，筆尖朝左下且為熱點，由 Board 桌面素材 manifest 收錄。 |
| `public/css/card-cursor-buggy-v3.css`、`public/css/board-cursor-nami-v3.css` | V457 桌機精準指標 cursor URL、互動／按下態與語意保護；Board 將既有拖曳面映射為羽筆狀態。兩者只隱藏 `html`／`body` 根層卷軸外觀，保留頁面及內層容器捲動。 |
| `public/images/board/cursors/board_cursor_nami_quill_{default,pointer,pressed}_v2.png`、`public/css/{card-cursor-buggy,board-cursor-nami}-v2.css` | V456 可回復素材／樣式；Board V2 筆尖朝左上，現行 15 個正式頁面不再引用 V2 CSS。 |
| `public/images/{ui,board}/cursors/*_v1.png`、`public/css/{card-cursor-buggy,board-cursor-nami}-v1.css` | V455 可回復素材／樣式；現行 15 個正式頁面不再引用 V1。 |
| `public/js/game_cursor_feedback_v1.js` | Card／Board 共用的無狀態游標回饋：辨識既有 computed `pointer`、切換 pressed class、建立／清除不攔截事件的光圈；不讀寫遊戲狀態。 |
| `public/{start,game,result,profile,shop,tutorial}.html`、`public/board_start.html`、`public/board_fixed_viewport.html`、`public/board_game.html`、`public/board_battle.html`、`public/board_impel_down.html`、`public/board_marineford.html`、`public/board_water_seven.html`、`public/board_spar_selection_demo.html`、`public/board_york_clue_puzzle_formal_demo.html` | Card 六頁及 Board 九個正式 document／iframe 載入各自 CSS 與共用腳本；不改頁面狀態或同步接口。 |
| `scripts/game_cursor_qa.js` | 靜態檢查 15 頁接點及六張現行 48×48 RGBA PNG；Chrome 逐像素驗證 Board V2→V3 精確旋轉、左下筆尖、拖曳羽筆、按下清理、根層卷軸隱藏但仍可滾動、桌機零水平溢出與 932×430 觸控排除。 |
| `scripts/build_desktop_image_manifest.js`、`scripts/desktop_image_manifest_qa.js` | 圖片清單以最後一次修改 `public/images` 的 Git commit 作 `sourceCommit`，避免提交 derived manifest 後因整體 HEAD 前進而誤判失效。 |
| `scripts/build_desktop_game_catalog.js`、`scripts/desktop_game_catalog_qa.js` | 依 unified asset set 建立 Card／Board immutable manifest；內容完全相同時可沿用既有較早 `createdAt` 與原檔 bytes，其他差異仍拒絕覆寫。 |
| `public/desktop/manifests/board-assets-eb95373ee6ab1aa3.json`、`public/desktop/catalog-v1.json` | V457 現行 Board 桌面資產清單與 catalog；三張 V3 羽筆納入 Board 增量更新，Card record 維持 `assets-197d7c0144fe523a`。 |
| `desktop/package.json`、`scripts/desktop_launcher_package_qa.js` | 安裝包只攜帶 catalog 當前兩份 manifest；正式站可暫留 SHA 鎖定的上一版 Board manifest 供 rollout 期間舊 catalog 讀取，不將歷史清單累積進安裝包。 |

## 桌面啟動器更新查詢入口（V454 歷史）

| 檔案 | 功能 |
| --- | --- |
| `public/desktop/launcher-release-v1.json` | V454 建立的正式站 stable／win32／x64 版本查詢入口；當時為 1.1.2 且未提供 artifact。現行 1.1.3 過渡與簽章規則以 V460 為準。 |
| `docs/DEV_WORKFLOW.md`、`docs/PROJECT_OVERVIEW.md`、`docs/GAME_RULES.md`、`docs/FILE_MAP.md` | 記錄 V454 發布範圍、更新資訊與不影響遊戲狀態的邊界。 |

## 根目錄

| 檔案 | 功能 |
| --- | --- |
| `package.json` | Node 版本、依賴、`start` / `dev` scripts。 |
| `package-lock.json` | npm lockfile。 |
| `AGENTS.md` | Codex 進入專案前必讀的短規則。 |
| `public/game.html`、`public/css/card-tailwind-v1.min.css`、`styles/card-tailwind.input.css`、根 `package.json`／`package-lock.json` | V433～V434 卡牌效能主流程：固定 Tailwind 3.4.17 預編譯靜態 CSS；`STATE`／`EMIT` 以 rAF 合併 render，場地／棄牌／玩家／日誌用 fingerprint 選擇性重建；抽牌與麻痺 `DRAW` 防重，決鬥卡背使用 `back.webp`。V434 另以具體 component ID 保證 `.hidden` 對話框與階段提示不受後載入 inline `display` 規則覆蓋，避免進場空遮罩攔截操作或錯誤提示暴露。`build:card-css` 可重建樣式，`qa:card-performance` 可重跑靜態／VM 回歸。 |
| `desktop/runtime-asset-cache.js`、`desktop/main.js`（V433 runtime cache） | 由已驗證 manifest 建立 path／token 記憶體索引，request hot path 不做 `stat`／SHA；單檔不超過 8 MiB 的素材進 192 MiB LRU 並共用並行讀取，較大檔與 Range 走 stream，取消 seek／換場即關閉底層 file stream。長度錯誤排入完整性修復；非持久 game session 使用 `cache:false`，一般重開不清非帳號 localStorage，V8 code cache 放在 `runtime/code-cache/<gameId>`，Chromium session／GPU／network cache 在啟動前改到已儲存素材根目錄的 `runtime/chromium-session-v1`；window identity guard 防止舊視窗事件清除新索引。 |
| `desktop/package.json`、`desktop/package-lock.json`（V433 歷史） | V433 當時桌面啟動器為 `1.1.1`，ASAR 白名單加入 `runtime-asset-cache.js`；現行版本與包裝邊界以 V460 為準。 |
| `scripts/card_runtime_performance_qa.js`、`scripts/card_render_batch_browser_qa.js`、`scripts/desktop_runtime_asset_cache_qa.js`、`scripts/desktop_installed_media_smoke.js`、`scripts/desktop_launcher_package_qa.js`（V433～V434 歷史） | 當時的效能／包裝回歸：驗證靜態 Tailwind、抽牌 pending／兩條完成路徑只送一次、背景無 rAF 時麻痺仍即時處理、同影格 STATE＋EMIT 只 render 一次、unchanged DOM 不重建、選擇性玩家更新、記憶索引 hot path I/O=0、8／192 MiB LRU、大檔取消確實 close 且不誤 repair、Range、損壞修復、非持久 `cache:false`、localStorage launch 邊界、window guard、所選根目錄 code／Chromium cache，以及當時 1.1.1 ASAR／installer 內容。V434 再檢查明確隱藏 selector，並於瀏覽器載入後斷言所有隱藏遮罩的 computed `display:none`；現行 package QA 以 V460 為準。 |
| `.gitattributes` | V432 將 byte-addressed desktop catalog／manifest 固定為 `-text`，避免 Windows checkout 的 CRLF 轉換破壞 size／SHA。 |
| `desktop/main.js`、`desktop/preload.js`、`desktop/launcher.html`、`desktop/launcher.css`、`desktop/launcher.js` | V431 本機桌遊發行啟動器：登入後呈現三款遊戲、簡介、下載管理、位置、更新／修復／啟動；main process 守住帳號、game id、視窗、下載與 `opui`／`opcache` protocol 邊界，renderer 只能呼叫窄 IPC。 |
| `desktop/auth-service.js`、`desktop/game-preload.js`、`desktop/game-session-policy.js` | V431 共用帳號與遊戲 session：secret 以 Electron `safeStorage` 加密，密碼不保存；只讓已認證遊戲主框架取得 bootstrap。card／board 使用分離的非持久 partition，開啟前清 Service Worker／CacheStorage 並阻擋 `/sw.js`，登出／被踢再清 localStorage。 |
| `desktop/asset-store.js` | V431 圖片／音樂／影片／字型下載器：安全 catalog／manifest、SHA-256 CAS、跨遊戲去重、Range 續傳、取消、有限重試、空間檢查、原子 receipt、last-known-good、差異更新、持久完整性指紋與有界背景抽查。 |
| `desktop/package.json`、`desktop/package-lock.json` | V431 Electron 44.1.1、electron-builder 26.15.3 與 socket.io-client 4.8.1 固定版本；以小型 x64 NSIS 包含啟動器專用視覺、兩支預覽、catalog／manifest，不內含完整遊戲素材。安裝路徑可選並建立桌面／開始捷徑。 |
| `desktop/assets/launcher_emblem_v1.png`、`one_piece_tabletop_launcher_icon_v1.ico`、`installer_sidebar_art_v1.png`、`one_piece_tabletop_installer_{sidebar,header}_v1.bmp`、`DESKTOP_LAUNCHER_ART_PROMPTS.md` | V431 啟動器／安裝檔／捷徑圖示和 NSIS 側欄／標頭的版本化原稿、正式轉檔及內建 ImageGen 提示／尺寸／雜湊紀錄。 |
| `public/images/desktop_launcher/desktop_launcher_cabin_bg_v1.png` | V431 本機 launcher 的 1672×941 深海船長室橫向背景；只作啟動器專用資源，不改 Board 或卡牌頁背景。 |
| `desktop/generated/asset-manifest.json`、`public/desktop/catalog-v1.json`、`public/desktop/manifests/*.json` | V431～V432 全素材稽核結果與可發布下載目錄。catalog 指向 card／board 的 immutable manifest；Chess 固定 unavailable。manifest 只列允許的 `images`、`audio`、`videos`、`fonts`，含 path／kind／mime／size／SHA-256。 |
| `scripts/build_desktop_asset_manifest.js`、`scripts/desktop_asset_manifest_qa.js`、`scripts/build_desktop_game_catalog.js`、`scripts/desktop_game_catalog_qa.js` | V431～V432 從正式引用與 Git／實體素材樹建立全素材權威表及兩款遊戲 catalog，拒絕 symlink、未追蹤素材、大小寫碰撞、禁入目錄、錯誤合計、未排序與雜湊漂移；SVG 以 Git committed blob 驗證，避免 Windows CRLF 與 Render LF 不一致。 |
| `scripts/desktop_asset_store_qa.js`、`scripts/desktop_service_worker_isolation_qa.js`、`scripts/desktop_installed_media_smoke.js`、`scripts/desktop_launcher_package_qa.js` | V431 下載／安全／包裝 QA：fixture 驗證續傳、去重、差異更新、同大小損壞、重啟快取、last-known-good 與重試；真 Electron media smoke 驗證已安裝 MP3／MP4 的 HTTPS→`opcache`、SHA 與 Range；另檢查 SW 隔離、ASAR 白名單、圖示層、NSIS 圖尺寸、catalog、win-unpacked 與最終 PE 安裝檔大小／SHA。 |
| `desktop/main.js`、`desktop/preload.js`、`desktop/offline.html` | V430 Windows Electron 桌面殼；載入正式 launcher，只把通過 manifest／size／SHA-256／realpath 驗證的同源 `/images/*` 轉到安裝目錄，失敗時回退原 HTTP。renderer 維持 sandbox、context isolation、無 Node API，並含可自動退出的 smoke 模式。 |
| `desktop/package.json`、`desktop/package-lock.json` | V430 獨立且固定版本的 Electron 44.1.1／electron-builder 26.15.3 建置設定；只打包桌面殼、manifest 與正式圖片，產生 Windows x64 NSIS 安裝程式。 |
| `desktop/generated/image-manifest.json` | 由正式 `public/images` 產生的 3,185 筆相對路徑、size、SHA-256、素材來源 commit 及四筆 Windows 大小寫衝突排除清單；安裝後圖片快取的唯一允許清單。 |
| `scripts/build_desktop_image_manifest.js`、`scripts/desktop_image_manifest_qa.js` | 以 Git `HEAD` 與實體目錄雙重比對建立、驗證桌面圖片 manifest；拒絕 symlink、越界、未提交圖片、未聲明大小寫碰撞、禁入路徑與雜湊不一致，QA 預設全數 hash，`--quick` 才只抽固定樣本。 |
| `server/index.js`、`public/js/board_game.js`、`public/board_game.html`（Board 斷線重連防回朔 V429） | `board_game.js` 以單一 in-flight／最新 pending 佇列送出含 `baseVersion` 的完整快照，斷線期間暫停控制與 CPU，重連後依 `stateCurrent` 或 server 新版決定補傳／套用；server 對 `BOARD_GAME_STATE` 採 CAS 單調版本，最後加入的同身分遊戲 socket 會 fencing 舊 socket。正式 query 為 `20260903-reconnect-monotonic-v429`。 |
| `scripts/board_reconnect_client_qa.js` | 隔離客戶端回歸一名真人＋一名 CPU 的結算中斷線、CPU 暫停、離線最新狀態佇列、同版舊快照忽略與重連單次補傳；斷言 `baseVersion=42`、`version=43` 且 round／標記／貝里不回朔，並確認低版本 `trade-close`／`battle-*` 快照不能繞過版本保護。 |
| `scripts/board_state_monotonicity_qa.js` | 使用真實 Socket.IO 驗證 server 接受目前版本的下一版、拒絕 `stale_version` 且不廣播，以及新 socket 接管後舊 socket 的 state／event／request 均回覆 `stale_socket`。 |
| `scripts/spar_lan_sync_qa.js`、`scripts/refresh_resume_qa.js`、`scripts/lan_refresh_flow_qa.js` | V429 同步回歸組；PK 直接快照送出已補齊 `baseVersion`／下一版號，刷新恢復與兩瀏覽器建房、加入、換手、選角、戰鬥觀看均維持通過。`lan_refresh_flow_qa.js` 依現行 V418 入口先完成 press／本機登入再進 lobby。 |
| `.gitignore` | 排除 `node_modules/`、桌面 `dist`／log／user-data、本機 Codex／QA 產物、本機備份／還原目錄、西洋棋暫緩內容、Board `incoming/` 原始來源及私人 save／campaign JSON；正式 runtime 素材與受控 desktop manifest 仍納入版本庫。 |
| `public/start.html`（V428 桌遊入口） | 原卡牌首頁及登入不變；登入後的隱藏骰子改連 `game_launcher_preview.html?from=card-secret`。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`、`public/js/game_launcher_preview.js`（V428 正式發布） | 共用登入與固定三盒收藏室。正式環境只啟用 `start.html`、`board_start.html`；Chess 盒沒有正式 `href` 或影片節點，本機 loopback 無 DB 預覽才由 `data-local-href` 開啟開發路徑。query 為 `20260903-launcher-board-release-v428`。 |
| `public/images/game_launcher/`、`public/videos/game_launcher/`（V428 採用素材） | 正式部署只含收藏室背景、系列 Logo、三組盒彩框、三張透視封面、航海錄 Logo，以及卡牌／Board 兩支 Hover 影片；不含 Chess 預覽、展示長片或草稿。 |
| `server/index.js` 的 `/api/board-runtime` | 唯讀回傳帳號資料庫能力，供 Board 與 launcher 嚴格區分正式驗證及 loopback 預覽；正式 release 不含 `CHESS_*` 後端。 |
| `scripts/deployment_asset_manifest_qa.js`、`scripts/game_launcher_entry_qa.js` | V428 發布白名單／禁入檢查與 launcher 本機、正式帳號、響應式、連結及 Chess 隔離回歸。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`、`public/js/game_launcher_preview.js`（三合一啟動／共用登入 V427） | V427 原始登入狀態機設計紀錄；正式發布行為以 V428 為準。 |
| `scripts/game_launcher_entry_qa.js` | V427 瀏覽器回歸：驗證本機 press→空白登入、失效 local secret 隔離、三盒精確座標、Hover 懶載／釋放、932×430／390×844 containment，以及隔離正式帳號的登入、profile、presence、既有 secret 重驗與密碼不落地。 |
| `public/board_start.html`、`public/js/board_start.js`（共用好友／聊天室外殼 V426） | local-preview 恢復好友與聊天室入口、浮動 Dock、聊天 Tray、邀請層及社交直達頁，未接正式帳號時顯示待接入說明；玩家資料隱藏、campaign 依實際紀錄顯示，僅移除房間頁重複返回。入口 JS query 為 `20260902-social-shell-restored-v426`。 |
| `public/board_start.html`、`public/js/board_start.js`（本機有效入口 V425） | local-preview 以實際可用性控制開始／繼續航海；V426 已將預定共用的好友與聊天室介面恢復。 |
| `server/index.js`、`public/board_start.html`、`public/js/board_start.js`（本機直接登入預覽 V424） | `/api/board-runtime` 公開唯讀帳號資料庫能力旗標；只有 loopback 且 DB 關閉時可由登入卡直接建立無 secret 的本機測試身分。正式環境維持同源帳密驗證，Board 房間仍使用同源 Socket。 |
| `public/board_start.html`（橫向主畫面／中央登入 V422） | press 階段使用獨立 `--board-entry-bg` 全螢幕顯示，整頁透明 `#boardEntryStartBtn` 保留原 `begin()`；auth／boot 沿用同背景並將既有卡片置中，短橫向有緊湊版。舊 `.entry-cover-wrap` DOM 已移除；登入後主頁 `--board-bg`、帳號與房間流程不變。 |
| `public/images/board/backgrounds/board_entry_horizontal_v1.webp`、`board_entry_horizontal_v1.prompt.md` | V422 入口正式 1672×941 橫向 WebP 與完整內建 ImageGen 提示／接入規格；正式圖為 502,494 bytes。`backgrounds/incoming/board_entry_horizontal_v1_imagegen.png` 是同尺寸生成原稿，不由 runtime 引用。 |
| `public/js/board_game.js`、`public/board_game.html`（首次入獄青雉劇情 V421） | 攔截首次推進城押送、全隊滿 HP／PP、同一全螢幕對話框內的放行／挑戰二選一、劇情專屬 Lv99 青雉、無獎勵挑戰、刷新恢復與完整快照同步；Marineford Lv92 與玩家青雉／庫山不受影響，內部選擇值仍為 `fight`／`leave`。 |
| `public/images/board/story/aokiji_capture/source/aokiji_capture_{lazy,mercy,serious}_v3.webp`、`aokiji_capture_story_portraits_v2.prompt.md` | 三張青雉劇情專用透明 WebP 與生成／修正紀錄；慵懶圖為 646×969，放行、認真圖為 1024×1536，皆有有效 alpha 且完整保留雙臂與手掌，不使用戰鬥肖像。 |
| `public/images/board/story/backgrounds/aokiji_capture/aokiji_capture_bicycle_sea_story_v1.webp`、`aokiji_capture_bicycle_sea_story_v1.prompt.md` | V421 青雉首次入獄劇情全段共用的海上腳踏車／冰路場景背景，以及內建 ImageGen 的正式生成提示紀錄；現身、說明、內嵌選項與兩種回應不切換其他背景。 |
| `scripts/aokiji_first_capture_story_qa.js`、`scripts/aokiji_first_capture_lan_qa.js` | 青雉定向回歸：隔離瀏覽器情境覆蓋全滅、罰款、第二次入獄、Lv99 挑戰勝敗、全螢幕內嵌選項、統一背景及 1600×900／932×430 立繪與 HUD；LAN 腳本以 2 真人＋2 CPU 驗證完整快照、`fight`／`leave`、觀看權限、選擇刷新、放行與 CPU 自動處理。 |
| `public/board_start.html`、`public/js/board_start.js`、`public/js/board_shared.js`（主畫面／登入入口 V418；V422 視覺更新） | 《新世界航海錄》先顯示橫向全螢幕封面與 Logo，再以同源 `AUTH_LOGIN`／`AUTH_REGISTER`／`PROFILE_GET` 驗證共用帳號；成功後才初始化原四選單、房間、campaign 與好友。支援既有 secret、直接 lobby/campaign 續接及 `kicked=1` 重登入；JS 邏輯與 Board query 仍為 `20260902-board-entry-auth-v418-final`。 |
| `scripts/board_home_social_qa.js`、`scripts/board_home_social_qa_server.js` | V418 首屏／登入／雙帳號社交與房邀請回歸；隔離假帳號會實際通過 `AUTH_LOGIN`／`PROFILE_GET` 且斷言密碼未落地，另涵蓋 1600×900、1024×768、390×844、登入前無好友 dock、登入後四入口與雙真人 lobby。 |
| `scripts/board_portable_asset_prefetch_qa.js` | 行動素材暖載回歸會先安裝隔離 QA 帳號並通過 V418 主畫面／PROFILE_GET，再檢查原 108 檔版本化快取、進場重用與一次失敗後重試閘門。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`（Logo 上移避讓 V417） | Logo 改為固定畫布 `top:0 / width:560px`，與靜態盒架保留約 27.1px、Hover 盒頂保留約 7.9px；三盒座標、尺寸、影片透視與入口不變。盒架置於 Logo 陰影上層，query 為 `20260901-logo-clearance-v19`。 |
| `public/videos/game_launcher/game_launcher_three_box_hover_demo_fixed_v3.mp4`（固定比例三盒完整 Hover V416） | 直接按錄製當時 V415 核准的 `1540×660` 固定畫布錄製；33.32 秒、60fps、H.264 High、BT.709、無音軌、faststart。游標由左至右等待每支 V2 預覽真正結束後才換盒；V417 後正式頁 Logo 已上移，舊成片仍保留為 V415 畫面快照且不由 runtime 自動播放。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`、`public/js/game_launcher_preview.js`（固定核准構圖 V415） | 以使用者開啟的 `1540×660` 畫面為固定 7:3 設計畫布；Logo、背景與三個 `300×400` 桌遊盒保持原座標，所有視窗只做整張等比例縮放與置中留邊，不再進入手機橫向捲動或短視窗重排。Hover 影片、四點透視與三個原入口保留；query 為 `20260901-fixed-composition-v18`。 |
| `public/videos/game_launcher/game_launcher_three_box_hover_demo_v2.mp4`（三盒完整 Hover 示範 V414） | 32.82 秒、1920×1080、60fps、H.264 High、BT.709 無聲影片；修正 V413 的半高頁面與錯誤時間裁切，游標由左至右依序停在三盒，每支 V2 預覽完整結束後才移至下一盒。僅為展示成片，不由 runtime 自動播放。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`、`public/js/game_launcher_preview.js`、`public/videos/game_launcher/*_v2.mp4`、`scripts/game_launcher_video/`（真正 3:4 動態短片／四點透視 V412） | 三支由 1920×1080／60fps 正式演出母帶重剪的 `720×960`、30fps、H.264 High、BT.709 無聲短片：維薩利亞抽到並打出 3 號香吉士後玩家 PK、五檔魯夫對覺醒路基的選招／骰子／命中、KING「丹弓皇」。renderer 依 JSON shot plan 做 cosine ease 平移／微縮放，直接取 810×1080 真直式視窗，不使用黑邊或模糊補圖。V411 的 `data-preview-quad`、homography `matrix3d`、160ms 延遲載入、單盒播放、離開釋放、reduced-motion、防失敗回退與三個原連結均保留；query 為 `20260901-hover-clips-v16`。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`、`public/images/game_launcher/launcher_tabletop_series_logo_v1.png`（頂部系列 Logo V409） | 透明 `2172×724` 手繪 `ONE PIECE`／`TABLETOP SERIES` 黃銅深海徽章；頁面以單張圖片放在三盒上方，桌機、手機與短橫向視窗分別縮放，不增加頁面文案或第四款遊戲名稱。query 為 `20260901-tabletop-series-logo-v11`。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`（純盒面陳列 V408） | 移除英文眉題、中文收藏名稱、引導句、預覽 chip 與底部開發狀態；只保留背景、三個可點盒面與隱藏無障礙標題。桌機維持落桌位置，手機維持水平 scroll snap；query 為 `20260901-titleless-shelf-v10`。 |
| `public/js/bgm_metadata.js`、`public/js/choose_bgm.js`、`public/js/bgm_manager.js`、`public/js/board_game.js`、`public/js/board_battle.js`、`public/board_marineford.html`、兩個正式 HTML、`scripts/board_bgm_continuity_qa.js`（BGM 連貫性 V407） | 56 首 OST cue／音量校正、明確場景首選、可取消的短場景延遲、安全交叉淡化、同曲延續、戰鬥／劇情 scope、推進城／Marineford 接點及有聲影片 audio focus；不改原 MP3、遊戲規則、存檔或同步。正式 query 為 `20260901-bgm-continuity-v407`，戰鬥 iframe 為 `20260901-bgm-focus-v407`。 |
| `public/images/game_launcher/launcher_{card,board,chess}_box_frame_cutout_v1.png`、三張逐框 `*perspective*` 圖、`scripts/build_game_launcher_perspective_covers.py`、候選 HTML／CSS（專屬盒彩框 V406） | 使用者完成去背的棕紅／海藍／黑紫 `1086×1448 RGBA` 盒框；三款封面改用各自 homography quad 並輸出 card V2、Board／Chess V5。工具同時斷言中央開口 `uncovered=0` 與外部透明區 `outer_spill=0`；候選頁分別 preload／顯示三框，反光 polygon 也逐框對齊，query 為 `20260901-themed-box-frames-v9`。 |
| `scripts/build_game_launcher_perspective_covers.py`、`public/game_launcher_preview.html`、專用 CSS、`public/images/game_launcher/*perspective*.png`（四角透視 V405） | 依盒框透明內緣四條直線的交點，以 OpenCV homography 把三張完整封面四角映射到 `(74,158)`／`(887,176)`／`(887,1322)`／`(74,1266)`；輸出三張透明 `1086×1448` runtime 圖。HTML 不再用 CSS 假裁圖，hover 不縮放封面，query 為 `20260901-four-corner-perspective-v8`。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`、`public/images/game_launcher/launcher_board_cover_logo_v3.png`、`launcher_chess_cover_logo_v3.png`（使用者正式封面 V404） | 使用者提供、已含 Logo 的兩張完整來源封面；Chess 顯示名稱正名為「霸海戰棋」。V405 由這兩張來源產生四點透視 runtime 圖，V3 原檔與舊版本均保留。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`（右下全出血 V403） | 封面裁切完整延伸到右上／右下，斜底邊與護角由透明盒框自身遮出，避免 V402 右邊過早內縮造成空隙；V404 兩張成品封面沿用此盒面。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`（盒面梯形透視 V402） | 三盒正面依挖空盒框建立百分比透視範圍，封面以 `object-fit:fill` 鋪入盒框下方，Logo 上移內縮；V402 的右側內縮 polygon 已由 V403 全出血版本取代。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`、`public/images/game_launcher/launcher_board_box_preview_filled_v2.png`、`launcher_chess_box_preview_filled_v2.png`、`launcher_box_frame_cutout_v3.webp`（原封面滿版補圖／挖空盒框 V401） | Board／Chess 保留原封面人物構圖，只把底部預留面板補成海島航線／紅紫棋戰場景；三盒改用使用者提供、另存命名的單張透明挖空實體盒框。Logo 疊在補圖場景上，整盒可點且沒有封面按鈕／說明／輸入區。原 V1 封面與來源框均未覆蓋；V401 的矩形盒面已由 V402 梯形透視取代。 |
| `public/images/game_launcher/launcher_board_logo_v1.svg`、`launcher_chess_logo_v1.svg`、`public/game_launcher_preview.html`、專用 CSS（封面 Logo V400） | 航海錄的青藍金海圖／羅盤向量 Logo 與棋戰的深紅黑金棋冠向量 Logo；使用精準中文字避免誤字。V401 沿用兩張 Logo 並改疊在滿版補圖的下方自然場景，盒面仍不放按鈕、類型或說明。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`、`public/images/game_launcher/launcher_gallery_background_v2.png`、`launcher_box_shell_v2.png`（航海收藏室／實體盒殼 V399） | 三遊戲候選啟動頁的生成式航海收藏室背景與第一版透明桌遊盒殼；背景仍是目前主流程，V399 的盒殼底圖＋四段遮罩已由 V401 單張挖空盒框取代，但素材保留不覆寫。名稱、整盒點擊、桌機三欄與手機水平 scroll snap 維持；仍不取代根路由或改發布清單。 |
| `public/game_launcher_preview.html`、`public/css/game_launcher_preview.css`、`public/images/game_launcher/`（三遊戲桌遊盒候選 V398） | 隔離的共用啟動頁初版：卡牌沿用完整既有封面，Board／Chess 使用候選圖；V398 以 CSS 建立上緣、盒脊、盒厚、接觸陰影、hover 與 focus，現已由 V399 的生成式背景與實體盒殼呈現取代。頁面不取代 server 根路由，也不改三款遊戲正式入口或西洋棋發布範圍。 |
| `public/board_start.html`、`public/board_game.html`、`public/js/board_start.js`、`public/js/board_shared.js`、`public/js/board_game.js`、`server/index.js`、`public/images/board/mobile/manifest-v397.json`、`scripts/build_board_mobile_prefetch_manifest.js`、`scripts/board_portable_asset_prefetch_qa.js`（行動裝置素材預下載 V397） | 平板／手機於 Board 開始頁依 manifest 背景下載 105 張 mobile 小圖與三張演出框，共 108 個檔案；使用 6 路並行、30 秒初次下載＋15 秒失敗重試的進場閘門、持續進度畫面及版本化 immutable cache，不提前建立／解碼圖片。重要道具與進化使用前會等待當次解碼；桌機與全部 Board 原圖不預載。正式 query 為 `20260831-portable-prefetch-v397`。 |
| `public/board_fixed_viewport.html`、`public/board_game.html`、`public/js/board_game.js`、`public/js/board_shared.js`、`public/images/board/mobile/`、`scripts/board_fixed_viewport_qa.js`（iPad 地圖降載 V396） | 觸控裝置固定視角替內頁加入 `portable_assets=1`；地圖島嶼、海獸、礁石、船與 1～50 頭像改讀 105 張等比例 WebP 衍生檔，桌機與原圖不變。三張初始隱藏的大型演出框改成使用時才載入。QA 斷言三種行動尺寸、96/96 mobile 地圖圖、零隱藏框初始請求及解碼估算不超過 64 MiB；正式 query 為 `20260831-ipad-memory-v396`。 |
| `public/start.html`（裝置識別啟動 V395） | 在同步 script 階段先提供既有 `op_device_id` 的 `window.getDeviceId`，避免非 React 好友面板早於 Babel 主程式完成時產生 page error；卡牌與 Board 的登入、房間及存檔規則不變。 |
| `public/board_start.html`、`public/js/board_start.js`、`public/js/board_shared.js`、`public/board_game.html`、`public/js/board_game.js`、`server/index.js`、`scripts/board_home_social_qa*.js`（首頁／正式社交 V394） | Board 先進四選單首頁，房間、紀錄與社交各自為第二層 view；共用好友面板移除 mock，接正式帳號驗證、presence、好友 CRUD、私訊歷史／即時訊息及 Board 等待室邀請。邀請沿用既有 `LOBBY_INVITE_*` 並以 `mode:"board"` 驗證 `boardRooms`，舊卡牌房維持 card mode。兩個 QA 腳本提供 fake PostgreSQL／雙登入桌機與平板完整互動回歸；正式 query 為 `20260831-home-social-v394`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/spectator_modal_ui_qa.js`（觀看方正式介面 V393） | 補齊 `final-island-revisit` 與 `final-boss-voyage-compass` 專用觀看 renderer；前者共用航海情報 config，後者共用 13 張 cover-flow 並以不補完整快照的輕量事件同步目前卡片，觀看端維持唯讀。未知 kind 改走正式航海情報框而非藍色 HUD；專項 QA 以雙真人房測桌機／平板。功能實作於 V393，目前主頁 query 已由 V394 接續。 |
| `public/js/board_game.js`、`public/board_game.html`（觀看端寶箱同步 V392） | 漂流寶箱以既有 `BOARD_GAME_EVENT` 依序傳 `chest-draft`／`chest-shuffle`／`chest-result`；觀看方重建與操作方相同的四箱、洗牌和實際箱種結果 UI，但不綁選箱操作。結果帶正式寶箱種類／圖片，不再落回通用藍框；正式主頁 query 已由 V393 接續更新。 |
| `server/index.js`、`public/js/board_game.js`、`public/board_game.html`（多人流量／舊 UI V391） | Socket.IO 啟用 WebSocket 壓縮；完整 `BOARD_GAME_STATE` 保留作權威規則與刷新恢復，新增不快取的 `BOARD_GAME_EVENT` 傳短暫 UI／逐格船位。主程式將航海紀錄限制為最新 500 筆、移動每 4 格補完整檢查點、拒絕過期／倒序 UI 並清理自己的 HUD／骰子／觀看彈窗；完整存檔不再攜帶 `boardUiEvent`。主頁 query 為 `20260831-lan-event-compression-v391`。 |
| `public/start.html`（背景秘密入口 V389） | 原卡牌遊戲登入成功後，使用與 16:9 背景影片相同 cover 尺寸的場景層，在左側顯示收掉黑底／火圈、融入背景的低亮度骰子；骰子交接雲端帳號後前往 Board。入口無文字／底框，背景縮放與 fallback Ken Burns 時一起移動，登入前不建立；西洋棋暫不列入本次發布。 |
| `server/index.js`（共有航海紀錄 V390） | 保存／列出 campaign、建立個人或集合執行房、固定原成員與原生 CPU、合併發起者底分流和各真人最新紀錄、阻擋中途／重複加入、30 秒刷新續接與代理 CPU 接管；線上有 `DATABASE_URL` 時以 PostgreSQL `board_campaigns` JSONB 持久保存，本機才走串行 JSON／Windows 鎖檔覆寫備援。 |
| `server/data/board_campaigns/` | 無 `DATABASE_URL` 的本機模式才建立 schema 1 共有航海紀錄 JSON；線上 Render 使用 PostgreSQL。此目錄的玩家紀錄由 `.gitignore` 排除，不進部署或版本庫。 |
| `public/js/board_shared.js`、`public/js/board_start.js`、`public/board_start.html`（帳號主選單／共有紀錄入口 V387） | 優先沿用雲端帳號 `op_user_id` 作 Board 身分；V387 另接收卡牌登入頁交接的正式稱號與金幣。未登入時的名稱與 50 個測試頭像收進玩家資料選單；正式帳號不允許在此覆寫。原本首頁直列航海紀錄的排版已由 V394 改成四選單與獨立「繼續航海」頁。 |
| `public/js/board_game.js`、`public/board_game.html`（campaign 存檔／執行 V385） | 載入 `campaignContext`、保留代理 CPU owner 身分，手動存檔後只向 server 更新本人 campaign 紀錄；V385 在 campaign 初始快照完成前鎖住新局渲染／seed，失敗時只允許返回開始頁。執行中規則仍走完整 `BOARD_GAME_STATE`；目前正式主頁 query 已由 V394 接續。 |
| `public/board_campaign_2p2cpu_qa.html` | 可重跑四輪 Socket.IO 協定 QA：每輪建立 2 真人＋2 原生 CPU，個人房刻意以新的遊戲頁 socket 接手開始頁 socket，再並行存檔後重新集合；驗證直接保持既有 `turn`、代理進度捨棄、個人最新位置、發起者回合與 CPU、共享解鎖、固定名單、加入鎖與刷新續接。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/codex_encounter_unlock_qa.js`（圖鑑區域簡化 V383） | `B東`／`B西` 各自吸收重複的 B航線文字，西東兩側同時存在則顯示「B航線區域」；只壓縮 `spawnRegionLabel`，不改正式區域 id 或生成。QA 覆蓋單側、雙側、二周目標籤、桌機／平板及雙真人同步；主頁 query 為 `20260829-codex-region-labels-v383`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/codex_encounter_unlock_qa.js`、`scripts/regional_enemy_spawn_qa.js`（圖鑑正式出沒區域 V382） | 全圖鑑由正式 `BoardEnemySpawnRegions.assignments` 反查每名角色的 A～G、西／東、南北四皇航線；左側列與詳情皆顯示真正區域，二周目限定角色加註條件，固定戰役角色維持原地點。專項 QA 覆蓋桌機、平板、巴其與三名限定角色、overflow 及雙真人同步；區域回歸會等待客端收到精確敵人狀態後再驗證。V383 已接續更新主頁 query 與顯示壓縮規則。 |
| `public/js/board_enemy_spawn_regions.js`、`public/js/board_game.js`、`public/js/board_battle.js`、兩個正式 HTML、`scripts/regional_enemy_spawn_qa.js`（航線敵人／等級追趕 V381） | 正式 21 區／30 名敵人共用表，依島號與 route 端點限制敵人島／海格候選；二周目才在指定區加入伊姆、麒麟格姆、索瑪茲，且隔離主線戰旗標。一般遭遇低於船隊最高等－5時只往上補。專項 QA 覆蓋區域映射、周目池、真正 `startBattle()`、海格、特殊戰隔離、雙真人完整快照與設計器 1440px UI；共用區域表 query 維持 `20260829-regional-enemy-spawns-v381`，主頁 JS 已由 V382 更新。 |
| `public/board_enemy_spawn_designer.html`、`public/css/board_enemy_spawn_designer.css`、`public/js/board_enemy_spawn_designer.js`（敵人出沒區域設計器 V381） | 獨立設定頁：以 A～G 航線、西／東側及北／南四皇航線配置敵人，首次開啟即載入 21 區建議預設與備註，草稿自動保存，支援搜尋、階級／出沒時期篩選、恢復預設、全部清空、JSON 匯入／下載與複製。V381 起預設直接讀取正式共用 `board_enemy_spawn_regions.js`，避免設計器與主遊戲分歧；草稿仍不會直接改當前房間。 |
| `scripts/build_enemy_spawn_designer_catalog.js`、`public/js/board_enemy_spawn_designer_catalog.js` | 從正式 `ENEMY_POOLS`、伊姆與艾爾巴夫神之騎士團 profile 解析 enemy key、姓名、階級、屬性、角色、肖像與解鎖條件，重建設計器目錄；目前 27 名一般敵人＋3 名二周目限定敵人。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/codex_encounter_unlock_qa.js`（全圖鑑遇見即解鎖 V377） | 正式戰鬥遇見一次即以既有 `encounterCount` 揭露角色，不要求擊敗或持有；共鬥加入者與同島自動合併參戰者各自登錄，船團摘要顯示已遇見種類。此規則取代下方 V257 的舊揭露條件。專項 QA 覆蓋未遇見鎖定、零擊敗／零持有解鎖、同場去重、第二場累計、兩名玩家獨立紀錄及桌機／平板 UI。主頁 query 為 `20260829-codex-encounter-unlock-v377`。 |
| `scripts/full_campaign_2p2cpu_qa.js` | 建立 2 真人＋2 CPU 正式 Socket.IO 房，依正式狀態入口完成四人交棒、一周目四皇／伊姆／結局、二周目 13 Boss、洛基、約克解碼與洛克斯；輸出完整 JSON 與 29 張關鍵截圖。只以敵方 HP 歸零加速戰鬥，結算與同步仍走正式流程。 |
| `scripts/annotate_guide_screenshots.py` | 對完整長跑截圖加入海賊風標題、黃色編號框與重點圖說；原始截圖與標註版分目錄保留。 |
| `scripts/build_one_piece_board_guide.py` | 讀取通過的全流程 JSON、29 張標註圖、`docs/ITEM_CATALOG.md` 與巴雷特武器庫相容性結果，產生一周目＋二周目全 Boss Word 攻略書。 |
| `artifacts/one_piece_board_complete_guide_v1/` | V376 驗證產物；`qa/complete_run10/` 保存最終 2 真人＋2 CPU 報告與原始／標註截圖，根目錄保存 `航海王大富翁_一周目二周目全Boss超詳細攻略_V1.docx`。 |
| `public/js/board_shared.js`、`public/js/board_game.js`、`public/board_start.html`、`public/board_game.html`、`scripts/lan_refresh_flow_qa.js`（四人交棒／多人刷新完整接回 V375） | 非房主以本機身分重新對應 lobby；擲骰中刷新保留同一最終步數並自動續走，海域二選一還原原選項，待續戰鬥等快照套用完成後再同步給全房。相同版本的外部舊快照不覆蓋續戰，交棒提示的內部延後套用則會完成，避免真人／CPU 頁面停在不同回合；戰鬥關閉期以深海底色遮住 iframe，避免空 HP 佔位閃過；新招募以校正後最大 HP 滿血加入。雙頁 Socket.IO QA 直接覆蓋同版本 `turn-banner` 延後套用、身分、12 名滿血招募與行動者／旁觀者續戰；2 真人＋2 CPU 實玩另覆蓋多輪事件、持續戰鬥及多種刷新時機。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/battle_refresh_recovery_qa.js`（戰鬥刷新恢復 V370） | 一般戰鬥／共鬥／切磋在結算前建立同分頁短期乾淨暫存；刷新後只讓原控制玩家接回一次，旁觀者不執行。專項 QA 覆蓋鎖招後、攻擊動畫中、舊快照後備、旁觀者與 PK 交棒，主頁 query 為 `20260828-battle-refresh-recovery-v370`。 |
| `public/board_game.html`、`public/js/board_game.js`、`scripts/move_learn_type_icons_qa.js`（徽章置中／無文字 V369） | 右側招式類別圖標以 Grid 精準置中原圓形徽章，移除徽章類型文字；三種螢幕中心最大偏差小於 0.01px，主頁 query 為 `20260828-move-type-icons-centered-v369`。 |
| `public/board_game.html`、`public/js/board_game.js`、`scripts/move_learn_type_icons_qa.js`（框內圖標／詳情文字 V368） | 右側招式類別圖標縮到圓形徽章安全區，中央新招式詳情移除重複圖標、只留類型文字；桌機、平板、手機橫向皆驗證圖標位於徽章與卡片內，主頁 query 為 `20260828-move-type-icons-contained-v368`。 |
| `public/images/board/move_learn_ui/move_type_icons/{physical_attack,special_attack,buff,debuff,heal,shield,control,status}.webp`、`public/js/board_game.js`、`scripts/move_learn_type_icons_qa.js`（正式接入 V367） | 8 張使用者去背素材縮放為 256×256 正式透明 WebP，既有分類檔名／映射不變，圖標 query 更新為 `20260828-v3-game-style`。桌機、平板、手機橫向 UI 回歸通過；舊版正式圖保存在 `incoming/formal_v2_no_frame_before_v367/`。 |
| `public/images/board/move_learn_ui/move_type_icons/incoming/*_game_style_source_v2.png`、`MOVE_TYPE_ICON_GAME_STYLE_V2_PROMPTS.md` | V366 全套 8 種招式類別圖標的遊戲風格 ImageGen 白底原稿；統一黑鐵、古金與深海色，逐張獨立生成，提示詞與雜湊另有完整紀錄。使用者自行去背前尚未取代正式 WebP。 |
| `public/images/board/move_learn_ui/move_type_icons/incoming/physical_attack_redesign_source_v1.png`、`special_attack_redesign_source_v1.png` | V365 已否決的拳頭物攻／圓球特攻白底原稿；保留版本紀錄但不作正式候選，也未取代上一層 WebP。 |
| `public/board_game.html`、`scripts/zorojuro_enma_qa.js`（進化框內視窗 V364） | 進化前後角色圖在與共用框完全同尺寸、同座標的固定視窗內播放；視窗依框內緣裁切並隱藏溢出，保留原本 1.01～1.06 倍黑白閃爍動畫但不再露出框外。桌機／平板與四類進化回歸 28／28 通過，主頁 query 為 `20260827-evolution-frame-fit-v364`。 |
| `public/board_game.html`、`public/images/board/evolution_ui/evolution_portrait_frame_v1.webp`、`scripts/zorojuro_enma_qa.js`（原進化動畫單純加框 V363） | 恢復原本材料貼近角色、原角色黑白反覆閃爍、進化後角色再黑白反覆閃爍與材料縮小消失；正式 HUD 只疊一張共用框，撤除能量印／光柱／菱形／第二框／右側徽章。四類進化及桌機／平板 28／28 通過，主頁 query 為 `20260827-evolution-original-frame-only-v363`。 |
| `public/board_game.html`、`public/images/board/evolution_ui/evolution_portrait_frame_awakened_v2.webp`、`scripts/zorojuro_enma_qa.js`（進化框克制版 V362） | 覺醒框回到黑鐵古金，只保留細金邊、羅盤與少量青紫能量；移除整圈白熱、外側碎晶與爆炸星芒，並降低切換亮度／光暈、延長交叉淡入。V361 素材保留但正式頁改讀 V2；四類進化與桌機／平板回歸 28／28 通過，主頁 query 為 `20260827-evolution-restrained-frame-v362`。 |
| `public/board_game.html`、`public/images/board/evolution_ui/evolution_portrait_frame_v1.webp`、`evolution_portrait_frame_awakened_v1.webp`、`scripts/zorojuro_enma_qa.js`（進化框兩階段覺醒 V361） | 共用進化 HUD 由沉睡框切換為亮金青紫覺醒框：能量達峰時舊框白熱退場、覺醒框爆發進場並留在完成畫面。兩框同為 1086×1448 且 Alpha 遮罩完全一致；四類進化與 1600×900／844×390 回歸 28／28 通過，主頁 query 為 `20260827-evolution-awakened-frame-v361`。 |
| `public/board_game.html`、`scripts/zorojuro_enma_qa.js`（進化覺醒感／框內角色 V360） | 共用進化 stage 新增旋轉能量印、垂直光柱與中央菱形展開；角色圖裁在框內且取消超過 1 倍放大，材料完成後滑到右側徽章。四類進化、1600×900／844×390 與 transition 截圖回歸通過；主頁 query 為 `20260827-evolution-frame-contained-material-v360`。 |
| `public/board_game.html`、`public/images/board/evolution_ui/evolution_portrait_frame_v1.webp`、`scripts/zorojuro_enma_qa.js`（全進化角色圖 UI 框 V359） | 共用進化 HUD 在所有正式進化前／後角色圖上疊加 1086×1448 透明海賊 RPG 框，沿用各進化類型既有光色，材料層維持在框上；桌機 1600×900 與平板 844×390 對位及 overflow 回歸通過。主頁 query 為 `20260827-evolution-portrait-frame-v359`。 |
| `docs/EVOLUTION_PORTRAIT_FRAME_IMAGEGEN_PROMPT.md` | 共用進化角色圖框的內建 ImageGen 生成規格、透明／禁止項、來源與正式 WebP 尺寸及 SHA-256。 |
| `public/board_battle.html`、`public/js/board_game.js`、`public/board_game.html`、`scripts/zoro_enma_trial_intro_qa.js`（閻魔完整畫面 V358） | 六幕改用 `contain` 並移除切幕／狀態動畫縮放位移，保留濾鏡與紫光，避免任何比例螢幕裁掉圖片。正式 query 為 `20260827-enma-trial-full-frame-v358`，iframe 為 `20260827-enma-trial-full-frame-v122`。 |
| `public/js/board_game.js`、`public/board_battle.html`、`public/board_game.html`、`scripts/zoro_enma_trial_intro_qa.js`（閻魔節奏 V357） | 六幕放慢為 3.0／3.0／2.4／2.4／3.8／4.2 秒，動態 recovery 隨總長度調整。正式 query 為 `20260827-enma-trial-slower-pacing-v357`，iframe 為 `20260827-enma-trial-slower-pacing-v121`。 |
| `public/js/board_game.js`、`public/board_battle.html`、`public/board_game.html`、`scripts/zoro_enma_trial_intro_qa.js`（閻魔第五幕 V356） | 第五幕改為索隆認定習慣閻魔後會變強的決意台詞；首尾固定句不變。正式 query 為 `20260827-enma-trial-resolve-line-v356`，iframe 為 `20260827-enma-trial-resolve-line-v120`。 |
| `public/js/board_game.js`、`public/board_battle.html`、`public/board_game.html`、`scripts/zoro_enma_trial_intro_qa.js`（閻魔固定首尾 V355） | 第一幕固定「來測試這把新刀如何。」、第六幕固定勝戰證明宣言；中間四幕維持原作試刀脈絡。正式 query 為 `20260827-enma-trial-fixed-bookends-v355`，iframe 為 `20260827-enma-trial-fixed-bookends-v119`。 |
| `public/js/board_game.js`、`public/board_battle.html`、`public/board_game.html`、`scripts/zoro_enma_trial_intro_qa.js`（閻魔原作脈絡台詞 V354） | 六幕台詞依漫畫第 955 話／動畫第 956 集的試刀、抽取與奪回霸氣、拒絕換刀、馴服後變強順序改寫；保留動態 recovery。正式 query 為 `20260827-enma-trial-original-dialogue-v354`，iframe 為 `20260827-enma-trial-original-dialogue-v118`。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`public/js/board_game.js`、`public/board_game.html`、`scripts/zoro_enma_trial_intro_qa.js`（閻魔無標題 V351） | 移除 cinematic 頂部「閻魔試煉」badge 節點／CSS，保留無遮擋畫面、正式玩家對話框與右下進度；QA 逐幕要求 `titleCount=0`。正式 query 為 `20260827-enma-trial-no-title-v351`，iframe 為 `20260827-enma-trial-no-title-v115`。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`public/js/board_game.js`、`public/board_game.html`、`scripts/zoro_enma_trial_intro_qa.js`（閻魔 HUD／對話框 V350） | 閻魔六幕期間隱藏雙方血量 HUD 與屬性相剋圖示；台詞幕改用正式 `battle_dialogue_player_frame.webp`／`prebattle-quote player`，結束與同步清理分支都會恢復 UI。正式 query 為 `20260827-enma-trial-dialogue-hud-v350`，iframe 為 `20260827-enma-trial-dialogue-hud-v114`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_battle.html`、`public/board_game.html`、`scripts/zoro_enma_trial_intro_qa.js`（閻魔試煉開場 V349） | 只讓攜帶閻魔的新世界索隆在非切磋戰鬥操作前播放六幕試煉；沿用既有 prebattle 完整快照與 acknowledge，不新增按鈕／存檔欄位／Socket event。正式 query 為 `20260827-enma-trial-intro-v349`，iframe 為 `20260827-enma-trial-intro-v113`。 |
| `public/images/board/battle/cinematics/enma_trial_v1/` | 六張獨立 1672×941 WebP：試刀、開始抽取、手臂乾縮、收回霸氣、手臂恢復、勝戰宣言；全程為新世界索隆，不含鬼徹刀店情節或索隆十郎造型。 |
| `docs/ENMA_TRIAL_IMAGEGEN_PROMPTS.md` | 內建 ImageGen 的參考角色、負面邊界、六幕 prompt、生成來源 PNG、正式 WebP、尺寸與 SHA-256 紀錄。 |
| `public/js/board_items.js`、`public/js/board_cards.js`、`public/js/board_game.js`、`public/board_game.html`、`scripts/zorojuro_enma_qa.js`（閻魔勝利進化 V348） | 新增閻魔兵裝、KING 第二次獨立 10% 掉落、新世界索隆實際參戰勝利後永久進化索隆十郎、四招專屬物理技、既有進化 HUD 與完整快照同步；專項 QA 共 24 項，正式 query 為 `20260827-zorojuro-enma-v348`。 |
| `public/images/board/items/postgame_boss_relics/enma.webp` | Board 專用閻魔黑底道具圖，1254×1254 WebP；以使用者提供的 `Enma_Infobox.webp` 為造型參考生成，沒有覆蓋來源檔。 |
| `public/images/board/battle/portraits/evolutions/zoro_zorojuro/` | 索隆十郎 normal／angry／hit／hit_enemy／morale／weak／dizzy 七張獨立 1086×1448 WebP；normal 為精確三把刀，hit_enemy 由左側受擊。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`public/board_game.html`、`public/js/board_game.js`、`scripts/battle_damage_numbers_qa.js`（斜切「爆擊」銘牌 V336） | 正式暴擊在白熱金數字上方顯示深紅／近黑斜切金邊「爆擊」銘牌，兩者同步彈入；停止建立 V335 小型圖示但保留素材檔。正式 query 為 `20260826-critical-label-plate-v336`，iframe 為 `20260826-critical-label-plate-v112`。 |
| `public/images/board/battle/effects/critical_hit/critical_strike_cutlass_icon_v1.webp`、`incoming/critical_strike_cutlass_icon_v1_source.png`、`CRITICAL_STRIKE_CUTLASS_ICON_V1_PROMPT.md` | ImageGen 原創彎刀擊穿四芒羅盤星暴擊圖示；正式檔為 128×128 透明 WebP，來源 PNG 與生成 prompt 分開保存，沒有覆蓋 V323 舊暴擊素材；V336 起正式戰鬥不再顯示此圖。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`public/board_game.html`、`public/js/board_game.js`、`scripts/battle_damage_numbers_qa.js`（小型彎刀暴擊圖示 V335） | 撤下 V334 大型放射背景；暴擊數字旁顯示桌機約 40px／平板約 26px 的原創彎刀羅盤星圖示並播放 `criticalIconSnap`，普通／MISS／治療沒有圖示。正式 query 為 `20260826-critical-cutlass-icon-v335`，iframe 為 `20260826-critical-cutlass-icon-v111`。 |
| `public/board_battle.html`、`public/board_game.html`、`public/js/board_game.js`、`scripts/battle_damage_numbers_qa.js`（白熱金放射爆點暴擊 V334） | 暴擊維持約 92.8px，使用白熱金字面、近黑硬框及赤紅／暗紅／黑立體影；命中瞬間展開金紅放射線、交叉閃切與短暫停頓，無文字或 bitmap。正式 query 為 `20260826-critical-gold-burst-v334`，iframe 為 `20260826-critical-gold-burst-v110`。 |
| `public/board_battle.html`、`public/board_game.html`、`public/js/board_game.js`、`scripts/battle_damage_numbers_qa.js`（黑紅漫畫斬痕暴擊 V333） | 暴擊字級退回約 92.8px，辨識改由亮白紅框黑影數字、後方窄型黑紅漫畫墨刷斬痕與金色四芒羅盤星負責；無文字或 bitmap。正式 query 為 `20260826-critical-ink-slash-v333`，iframe 為 `20260826-critical-ink-slash-v109`。 |
| `public/board_battle.html`、`public/board_game.html`、`public/js/board_game.js`、`scripts/battle_damage_numbers_qa.js`（高對比大型暴擊 V332） | 暴擊桌機字級約 107.2px，使用亮白字面、鮮紅粗框、深紅硬影與黑色外輪廓，命中前段顯示大型金色四芒羅盤星及加粗紅斬線；無文字或 bitmap。正式 query 為 `20260826-critical-high-contrast-v332`，iframe 為 `20260826-critical-high-contrast-v108`。 |
| `public/board_battle.html`、`public/board_game.html`、`public/js/board_game.js`、`scripts/battle_damage_numbers_qa.js`（羅盤閃光暴擊 V331） | 暴擊數字使用米白字面、黑墨粗框、深紅錯位影，命中前段短暫顯示四芒羅盤閃光與短紅斬線；無文字、bitmap、大型爆炸框或長時間模糊光暈。正式 query 為 `20260826-critical-compass-number-v331`，iframe 為 `20260826-critical-compass-number-v107`。 |
| `public/board_battle.html`、`public/board_game.html`、`public/js/board_game.js`、`scripts/battle_damage_numbers_qa.js`（黑字紅框暴擊 V330） | 暴擊數字使用黑色字面、深紅粗框、黑紅陰影及短暫紅色光暈；無爆炸框、斬光、文字或 bitmap。正式 query 為 `20260826-critical-black-red-outline-v330`，iframe 為 `20260826-critical-black-red-outline-v106`。 |
| `public/board_battle.html`、`public/board_game.html`、`public/js/board_game.js`、`scripts/battle_damage_numbers_qa.js`（單純深紅黑暴擊字 V329） | 撤下 V328 爆炸框，暴擊只保留深紅色 Impact 傾斜粗體、黑描邊與輕量黑紅陰影；無文字、bitmap、偽元素外框、斬光或額外數字動畫。正式 query 為 `20260826-critical-dark-red-type-v329`，iframe 為 `20260826-critical-dark-red-type-v105`。 |
| `public/board_battle.html`、`public/board_game.html`、`public/js/board_game.js`、`scripts/battle_damage_numbers_qa.js`（紅黑暴擊外框 V328） | 暴擊數字使用紅至黑漸層與黑描邊，背後以兩層 CSS polygon／gradient 組成紅邊黑底鋸齒爆炸框；不顯示文字或 bitmap，HUD 暴擊資訊仍維持移除。正式 query 為 `20260826-critical-red-black-burst-v328`，iframe 為 `20260826-critical-red-black-burst-v104`。 |
| `public/board_battle.html`、`public/board_game.html`、`public/js/board_battle.js`、`public/js/board_game.js`、兩份暴擊 QA（暴擊辨識／HUD V327） | 放大並提高純 CSS 暴擊數字與交叉斬光的對比；獨立戰鬥 HUD 和主遊戲後備戰鬥資訊列移除暴擊率／倍率，角色詳情及技能效果文字保留。正式 query 為 `20260826-critical-clear-hud-v327`，iframe 為 `20260826-critical-clear-hud-v103`。 |
| `public/board_battle.html`、`public/js/board_game.js`、`public/board_game.html`、`scripts/battle_damage_numbers_qa.js`（純 CSS 暴擊傷害數字 V326） | 暴擊不顯示額外文字或 bitmap；傷害數字使用傾斜粗體、漸層、立體描邊與亮度動畫，兩條交叉斬光由 CSS gradient／clip-path 生成。V323 素材保留但正式頁不再引用。正式 query 為 `20260826-critical-css-number-v326`，iframe 為 `20260826-critical-css-number-v102`。 |
| `public/js/board_game.js`、兩個正式 HTML、`scripts/battle_critical_system_qa.js`（全敵將血統暴擊 V325） | 66 種正式敵人／Boss 培育來源身份逐角定義我方暴擊率與特性；依完整因子的來源 key 寫入永久角色並替舊血統角色回填。敵方仍為 0%，洛克斯我方 Lv.1 基礎為 30%。正式 query 為 `20260826-lineage-critical-profiles-v325`，iframe 為 `20260826-lineage-critical-profiles-v101`。 |
| `public/js/board_cards.js`、`public/js/board_game.js`、`public/js/board_battle.js`、兩個正式 HTML、`scripts/battle_critical_system_qa.js`、`scripts/bullet_absorbed_items_qa.js`（玩家限定暴擊 V324） | 敵方／CPU／Boss 最終暴擊率固定為 0 並隱藏敵方 HUD 暴擊欄；判定依目前陣營，原敵方角色加入我方後恢復自己的 profile 與加成。51 名玩家角色依人物形象重排為 2%～18%，劍豪／狙擊／殺手／精準型較高。正式 query 為 `20260826-player-only-critical-profiles-v324`，iframe 為 `20260826-player-only-critical-profiles-v100`。 |
| `public/images/board/battle/effects/critical_hit/`、`public/board_battle.html`、`public/js/board_battle.js`、兩份傷害／巴雷特 QA（無文字暴擊圖 V323，歷史） | Board 專用透明紅金交叉斬擊爆發圖、原始 RGBA PNG 與 ImageGen prompt；V323 曾以圖像和傷害數字呈現。V326 後正式頁不再引用此圖，檔案保留作歷史來源。 |
| `public/js/board_cards.js`、`public/js/board_items.js`、`public/js/board_game.js`、`public/js/board_battle.js`、兩個正式 HTML、三份暴擊／巴雷特 QA（個別暴擊與兵裝 V322） | 51 名正式角色逐角定義 2%～13% 基礎暴擊率與人物特性；五件兵裝增加暴擊率或傷害倍率，機率／倍率上限為 50%／×2。HUD 顯示機率與倍率；V322 的臨時文字命中特效已由 V323 的無文字生成圖取代。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、兩個正式 HTML、`scripts/battle_critical_system_qa.js`（暴擊文字 V321） | 移除招式卡「暴+／暴++／必暴」角標與 CSS，技能效果列直接顯示「10%暴擊／20%暴擊」；不改暴擊機率與傷害，也不增加按鈕。正式主程式／戰鬥程式 query 為 `20260826-critical-text-only-v321`，戰鬥 iframe 為 `20260826-critical-text-only-v97`。 |
| `public/js/board_cards.js`、`public/js/board_game.js`、`public/js/board_battle.js`、兩個正式 HTML（通用暴擊 V320） | 定義角色類型／等級／進化／天賦暴擊率、招式 +10%／+20% metadata、50% 上限、1.5 倍傷害與多段逐段判定；角色詳情與戰鬥 HUD 顯示總暴擊率。V320 的招式角標已由 V321 移除並改為技能內文。 |
| `scripts/battle_critical_system_qa.js`、`scripts/bullet_absorbed_items_qa.js`（暴擊專項／巴雷特回歸 V320） | 前者驗證角色成長、技能、裝備、武器庫、單段／多段、上限、動畫及桌機／平板 UI；後者改以通用機率驗證巴雷特吸收瞄準鏡，六鏡只到 50% 且暴擊只乘一次 1.5。QA 產物寫到工作區外 `.codex/qa`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/bullet_arsenal_full_compatibility_qa.js`（疾風圍巾速度 V319） | 移除玩家速度計算中 `choice_scarf` 的舊固定 1.25 倍，只保留 `choice_lock_speed_bonus` 正式 effect，因此單件與武器庫內裝均為約 1.25 倍，鎖招不變。正式主程式 query 為 `20260826-choice-scarf-single-speed-v319`。 |
| `public/js/board_items.js`、`public/js/board_game.js`、`public/board_game.html`、`scripts/postgame_boss_relic_player_effects_qa.js`（十件 Boss 遺物玩家效果 V318） | 補齊 V317 找出的十件 Boss 遺物玩家端數值、整招攻防、累積、命中／落空、回合末、致命復活、護盾與個人戰勝貝里效果；單件與武器庫模式共用正式兵裝 context。專項 QA 為 36／36，正式資料／主程式 query 為 `20260826-postgame-relic-player-effects-v318`。 |
| `scripts/bullet_arsenal_full_compatibility_qa.js`（武器庫全兵裝／組合掃描 V317～V348 回歸） | 從正式道具清單逐一驗證 94 件可內裝兵裝的兩槽裝卸、context、獨立 runtime、序列化、雙裝共存與返還，並計算 4,371 組不同兵裝的泛用、輸出、生存與速度排名；V348 納入閻魔，並維持疾風圍巾約 1.25 倍檢查，JSON 產物寫到工作區外 QA 目錄。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、兩個正式 HTML、`scripts/bullet_arsenal_battle_hud_qa.js`、`scripts/bullet_arsenal_qa.js`（武器庫戰鬥 HUD V316） | 戰鬥狀態列只留一顆武器庫標籤；點開後在詳情浮窗內選擇兩件兵裝並查看個別狀態／效果，不再以三顆標籤擠壓 HUD。專項 QA 覆蓋 1600×900／932×430 的數量、選擇、內容、視窗邊界與 overflow，既有武器庫 QA 鎖定雙效果、雙 runtime、空外殼吸收與破孔恢復不變。正式主頁／戰鬥頁 query 為 `20260825-arsenal-nested-hud-v316`／`20260825-arsenal-nested-hud-v96`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/postgame_boss_fresh_hp_qa.js`（十三島全新挑戰滿血 V315） | 十三名正式無風帶 Boss 的全新挑戰統一把島嶼與戰鬥 HP 回復到各自完整最大值；同一筆 `pendingBattle` 仍保留當時 HP 與機制進度。專項 QA 逐 Boss 驗證新戰 100% 與續戰 41%，正式主頁 query 為 `20260825-postgame-fresh-full-hp-v315`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、兩個正式 HTML、`public/videos/board/postgame_bosses/katakuri/future_sight_red_eyes.mp4`、`scripts/katakuri_future_sight_qa.js`、`scripts/postgame_boss_mechanics_qa.js`（卡塔庫栗預知未來 V312） | 每名玩家行動開始先公開預知骰，再以暫時二選一選擇一般行動或整輪防禦；首次進場演出固定為開戰對話 → Board 專用 4.67 秒見聞色特寫 → 既有骰子翻滾，開場被動不插隊。新影片由另一款遊戲原片精確裁切後另存，正式程式不再讀 `public/videos/enh/15.mp4`。選正面出招後原本攻擊／夥伴／道具／逃跑四顆按鈕全部保留，只有實際招式第一骰低於預知時整招失效並扣 PP；防禦骰提供 15%～90% 直接傷害減免。QA 覆蓋三段 gate、新影片路徑、CPU、共鬥個別狀態、4 顆永久指令、桌機／932×430 與十三 Boss 隔離回歸。正式 query 為 `20260825-katakuri-short-video-v312`。 |
| `public/js/board_york_clue_puzzle.js`、`public/js/board_game.js`、`public/board_york_clue_puzzle_formal_demo.html`、`public/board_game.html`、兩份 `york_clue_puzzle_*_qa.js`（約克三階後新題目 V307） | 三階真人可從背包反覆進入十三張牌練習，三難度皆可選；每次 overlay 以暫時變體產生新唯一解，主遊戲保存變體並權威驗證，完成不改道具、階級、線索、蛋頭島、日蝕掉落率或其他獎勵。正式 query 為 `20260824-york-tier3-practice-v307`。 |
| `public/images/board/items/devon_kyubi_mask.webp`、`public/images/board/items/postgame_boss_relics/saga_seven_star_sword.webp`、`judge_germa66_battle_suit.webp`（戰鬥演出透明素材 V302） | 九尾幻面飛入、薩卡融合七星劍與香吉士戰鬥服變身動畫沿用的三張 1254×1254 RGBA WebP；2026-08-24 已以使用者提供的 Photoroom 去背版覆蓋原不透明正式圖，路徑與道具 id 均未改。 |
| `gpt_game_review_report.md` | 給外部 GPT / 遊戲設計助手看的遊戲規則、目前進度、風險與建議提問總報告；不是正式規則來源。 |
| `start-board-server.cmd` | 根目錄一鍵啟動 Board server 的 Windows 批次檔。 |
| `open-portrait-folder-tool.cmd` | 開啟 portrait 資料夾工具的 Windows 批次檔。 |
| `portrait-folder-tool.ps1` | 讀取角色 / 進化資料並列出或開啟 portrait 資料夾的本機 PowerShell 工具。 |
| `public/js/board_game.js`、`public/js/board_items.js`、三個 Board HTML、`scripts/bullet_arsenal_qa.js`（武器庫禁止同種兵裝 V306） | 武器庫兩槽只能裝入不同 id 的兵裝；另一槽已存在的同種道具在 UI 與正式裝入流程都會被拒絕且不扣背包。載入舊重複配置時保留第一槽並將後一件退回背包；正式主程式與資料 query 為 `20260824-arsenal-unique-items-v306`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/bullet_arsenal_qa.js`、`scripts/bullet_absorbed_items_qa.js`（巴雷特空武器庫 V305） | 巴雷特吸收武器庫時只占一個空外殼孔位，內裝兵裝不給 Boss 效果；原持有人破孔前連最大 HP 等能力一併封存，破孔後兩件同時恢復。專項與六孔傷害 QA 鎖定空外殼、倍率 1.0、舊快照清理及破孔時序；正式 query 為 `20260824-cpu-battle-empty-arsenal-v305`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/battle_prebattle_intro_qa.js`（CPU 戰鬥結算解卡 V304） | 修正多攜帶物傷害儲存、低血量、狀態解除及醫療背包結算的迴圈作用域，排除 `carryEffect`／`ctx is not defined` 導致 CPU 出招後停住；QA 會記錄完整 pageerror stack、回合、HP、result 與可調採樣數。 |
| `public/board_game.html`（背包道具圖黑底 V303） | 背包大預覽、清單縮圖及背包船員選擇道具窗以 CSS 提供純黑背景；正式道具 WebP 保留透明 Alpha，戰鬥動畫不受影響。主程式 cache query 為 `20260824-backpack-item-black-v303`。 |
| `public/js/board_game.js`、`public/js/board_impel_down.js`、`public/board_impel_down.html`、`public/board_game.html`、`scripts/impel_down_team_invite_coop_qa.js`（推進城邀請組隊 V301） | 同層真人由目前回合玩家邀請、對方本人回合接受後才成隊；成隊後當前玩家抽事件／選路線，隱藏囚犯個別抽，一般事件與共鬥只涵蓋正式同層隊員。共鬥每輪每人一次、個人全滅待救援兩回合、全隊倒下才失敗，牢外救援維持單人。QA 覆蓋規則與 1440×900／760×900 UI；正式主頁／副本頁 query 為 `20260824-impel-team-invite-coop-v4`／`20260824-team-invite-coop-v16`。 |
| `public/js/board_items.js`、`public/js/board_game.js`、三個 Board HTML、`scripts/item_shop_balance_qa.js`、`scripts/item_shop_balance_ui_qa.js`（商店取消懸賞鎖 V300） | 一般商店 115 件商品全部一開始可見且 `unlockBounty=0`，購買只看貝里；指定步數券 3,800、單／雙數骰子各 4,800。QA 以零懸賞玩家覆蓋 115 列、鎖定 0、船隻 16／16、1440×900／932×430 與 S 級船材實買。正式 query 為 `20260824-shop-no-bounty-lock-v3`。 |
| `public/js/board_items.js`、`public/js/board_game.js`、三個 Board HTML、`scripts/item_shop_balance_qa.js`、`scripts/item_shop_balance_ui_qa.js`（商店價格／全船隻商品 V299） | 104 件強力或永久商品依現行經濟重新定價；16 件 `ship` 全部進一般商店，S 級篩選只放行船隻品項。兩份 QA 分別鎖定 178／115／16 數量、價格底線／明細，以及 1440×900／932×430 的 115 列商店 UI 與 S 級船材實際購買。正式 query 為 `20260824-item-shop-rebalance-v2`。 |
| `public/js/board_items.js`、`public/js/board_game.js`、`public/js/board_battle.js`、兩個正式 HTML、`scripts/bullet_arsenal_qa.js`（巴雷特的武器庫 V298） | 保留 `bullet_large_bullet_armor` id，改為占 1 欄並內裝 2 件攜帶物的武器庫；雙效果／雙 runtime、背包扣還、固定槽位與存檔快照均接入。V305 已覆寫原巴雷特吸收展開規則，現只吸收空外殼。 |
| `public/images/board/items/postgame_boss_relics/bullet_arsenal.webp`、同目錄 `incoming/bullet_arsenal_imagegen_20260824.png`、`docs/BULLET_ARSENAL_IMAGEGEN_PROMPT.md` | 「巴雷特的武器庫」正式黑底 WebP、獨立 ImageGen PNG 來源與提示詞／SHA-256；舊 `bullet_large_bullet_armor.webp` 保留未覆蓋。 |
| `scripts/generate_item_catalog.js`、`docs/ITEM_CATALOG.md` | 從 `board_items.js` 179 件正式資料及 `board_game.js` 29 件現行角色攜帶物，連同商店、事件池、兩套掉落流程及特殊獎勵產生 208 件全道具清單；列出五種類型、效果摘要、全部取得方式與實際商店／研究所價格，並標示一般商店 115 件、船隻商品 16／16；產生時檢查遺漏、重複、空來源與商店零價格。 |
| `public/board_game.html`、`scripts/ship_turn_breathing_glow_qa.js`（目前回合船形呼吸光 V297） | 撤除 V296 固定圓環，改用船圖 Alpha 輪廓的金白色＋玩家船色 `drop-shadow` 呼吸光；名稱牌／航線不發亮，不可操作時停止，減少動態時保留靜態船形描邊。正式主頁 query 為 `20260824-current-ship-silhouette-glow-v144`。 |
| `public/board_game.html`、`scripts/ship_turn_breathing_glow_qa.js`（目前回合船呼吸燈 V296） | 地圖目前回合船只有在既有 `actionable` 狀態成立時顯示金色＋玩家船色呼吸環，滑入／聚焦加亮，減少動態偏好改為靜態環；不可操作時不亮。QA 覆蓋 1600×900／932×430、原船長指令盤點擊、解析鎖與 overflow。正式主頁 query 為 `20260824-current-ship-breathing-glow-v143`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/coop_deferred_result_turn_qa.js`（共鬥本人回合結算 V295） | 共鬥勝利只讓目前大富翁回合玩家提取／看結算，其他真人以 `pendingCoopBattleResults` 保存私人結果並於本人回合自動開啟；完成後繼續原回合且不重送獎勵。正式 query 為主頁 `20260824-coop-result-own-turn-v142`、戰鬥頁 `20260824-coop-result-own-turn-v95`。 |
| `public/js/board_items.js`、`public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/battle_parity_dice_relay_flag_qa.js`（奇偶骰子／交棒海賊旗 V294） | `odd_dice`／`even_dice` 從既有道具指令選我方或敵方，控制接下來兩次該側第一骰並讓追加骰保持隨機；`relay_pirate_flag` 在持有者有效行動與整輪結算後開啟原替補清單，Tot Musica 則只沿同世界順位交棒。效果保存於既有 battle snapshot 並相容 Tot Musica／KING，不增加第五顆指令。正式 query 為道具 `20260824-parity-dice-relay-flag-v3`、主頁 `v141`、戰鬥頁 `v94`。 |
| `public/images/board/items/odd_dice.webp`、`even_dice.webp`、`relay_pirate_flag.webp`、同目錄 `incoming/*_source_v1.png` | 三個 V294 新道具的正式 1024×1024 黑底 WebP 與各自獨立 ImageGen 原始 PNG；既有道具圖未覆蓋。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/king_hidden_parity_qa.js`、`scripts/postgame_boss_mechanics_qa.js`（KING 背火狀態視覺 V293） | KING 每次行動仍只用第一骰排定下一回合背火，玩家介面不公開奇偶與精確減傷。角色框／HUD 常駐顯示點燃防護或熄滅輸出窗口；暖色火光、冷色速度線、燃／熄切換大字與命中「火焰防護」都只依既有 `flameOn` 呈現，不修改人物原圖或新增按鈕。QA 覆蓋延遲套用、100／1000 傷害、visual metadata、桌機／932×430 狀態／動畫／越框與十三 Boss 回歸；正式主頁／戰鬥頁 query 為 `20260823-king-flame-state-v140`／`v93`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/bullet_item_activation_qa.js`（巴雷特吸收道具 V291） | 六孔在同次命中先結算受擊型道具再破壞骰面孔位；戰鬥服致命保護顯示「不屈」與待命／已發動狀態，九尾幻面明示屬性轉換與克制關係。QA 覆蓋 1440×900、932×430、不屈、九尾倍率與六孔儲存／歸還順序；正式主頁／戰鬥頁 query 為 `20260820-bullet-item-activation-v138`／`v91`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/tot_musica_counterattack_qa.js`（Tot Musica 反擊銜接 V290） | 玩家先攻後以 Tot 專屬前線規則排除誤留 replacement 並確保有效敵方指令；冰凍／束縛／麻痺確實阻止 Boss 時，在雙世界舞台顯示原因與左右未受攻擊，不再無聲跳輪。QA 覆蓋 1440×900、932×430 與正常反擊；正式主頁／戰鬥頁 query 為 `20260820-tot-musica-counterattack-v137`／`v90`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/tot_musica_full_dual_qa.js`、`scripts/tot_musica_player_world_coop_qa.js`（Tot Musica 玩家分世界共鬥 V289） | 單人維持船員分隊；2 人以上共鬥改分玩家且整隊不拆，新玩家補較少世界。兩世界依序由各自前線玩家用原四顆指令選招，角色→自己的船員→同世界下一玩家依序接替，單世界所有玩家全滅才敗；優先度／速度取較高／較快。沿用完整 battle snapshot，正式主頁／戰鬥頁 query 為 `20260820-tot-musica-player-world-coop-v136`／`v89`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/postgame_zephyr_end_point_qa.js`（澤法爆炸劇情／全員瀕死 V287） | 最後終結點倒數歸零後以 battle `visualEvent` 播放五幕彩漫；完成前保持船員 HP，完成後六名船員統一 0 HP 並走既有 `lose＝全員瀕死`、返回地圖及推進城結算。完成命令支援播放中重整後補做結算。正式主頁／戰鬥頁 query 為 `20260820-zephyr-explosion-story-wipeout-v134`／`v87`。 |
| `public/js/board_game.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/postgame_zephyr_end_point_qa.js`、`scripts/postgame_boss_mechanics_qa.js`（澤法 4 次倒數 V286） | 最後終結點起始倒數由 6 改為 4；舊快照 5／6 載入後壓到 4，較低剩餘值保留。解除 3 點、2000 HP、半血炸藥岩持續及其他 Boss 隔離不變。正式主頁／戰鬥頁 query 為 `20260820-zephyr-countdown-four-v133`／`v86`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/postgame_zephyr_end_point_qa.js`、`scripts/postgame_boss_mechanics_qa.js`（澤法 2000 HP／炸藥岩持續 V285） | 全新澤法固定 2000／2000 HP；半血 1000 只切黑腕，不再自動解除炸藥岩。黑腕階段仍顯示左側場上炸藥岩、允許解除並繼續倒數；V2 錯誤半血快照可恢復原倒數與解除進度。定向 QA 與十三 Boss 回歸覆蓋桌機／932×430、解除、引爆及隔離。正式主頁／戰鬥頁 query 為 `20260819-zephyr-bomb-persist-v132`／`v85`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/postgame_zephyr_end_point_qa.js`（澤法場上炸藥岩 V284） | 澤法第一階段在敵方框左側跨框顯示可點炸藥岩；點擊直接走既有解除指令，攻擊澤法仍走原四顆指令。終結點Ⅲ面板卡改回只讀；QA 驗證桌機／手機跨住左框、素材載入、一次命令、解除後隱藏及 4 顆 2×2 不變。正式主頁／戰鬥頁 query 為 `20260819-zephyr-field-target-v131`／`v84`。 |
| `public/images/board/battle/postgame_mechanics/postgame_zephyr/dyna_stone_cylinder_v2.webp`、同目錄 `incoming/dyna_stone_cylinder_source_v2.png` | 依電影參考圖製作的粉紅液體金屬圓筒炸藥岩；正式 512×768 透明 WebP 用於場上目標與機制狀態，1024×1536 ImageGen 透明 PNG 保存為來源。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/postgame_zephyr_end_point_qa.js`（澤法面板操作 V283） | 撤除共用指令區的第五顆阻止引爆按鈕、三欄 CSS 與確認頁，恢復固定四按鈕 2×2 排版；阻止引爆改由澤法專屬面板的終結點Ⅲ直接操作。QA 必須驗證 action button 為 4、沒有 `zephyr-disarm` mode、欄列各 2。正式主頁／戰鬥頁 query 為 `20260819-zephyr-panel-action-v130`／`v83`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/js/onepiece_prebattle_lines.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/postgame_zephyr_end_point_qa.js`（澤法終結點 V282） | `postgame_zephyr` 保留穩定 key 並正名澤法；新增最後終結點 6 次倒數、3 點解除、5／6 加速、倒數敗北、海樓石跳過、黑腕轉階與教官看破。戰鬥頁顯示三個終結點及專屬阻止引爆指令，CPU 會優先解除；正式主頁／戰鬥頁 query 為 `20260819-zephyr-end-point-v129`／`v82`，進場台詞資料 query 為 `20260819-zephyr-name-v4`。 |
| `public/images/board/battle/postgame_mechanics/postgame_zephyr/dyna_stone_v1.webp`、同目錄 `incoming/dyna_stone_source_v1.png` | 澤法最後終結點使用的透明炸藥岩正式 WebP 與 ImageGen 原始 PNG；正式頁只引用 `dyna_stone_v1.webp`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/battle_attribute_tesoro_scope_qa.js`（泰佐洛一般換人介面 V281） | 存活角色金流到 3／3 時不再建立或渲染 `tesoro_forced_switch` 圖片卡，直接使用一般純文字 replacement 清單；一般換人指令負責清除退場角色金流並相容舊 `forcedSwitch` 快照。桌機／932×430 均驗證候選 5、圖片 0、專用提示 0，正式主頁／戰鬥頁 query 為 `20260819-tesoro-ordinary-replacement-v128`／`v81`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/battle_attribute_tesoro_scope_qa.js`（泰佐洛致死第三擊 V280） | 金流只對命中後仍存活的角色加段；2／3 角色被第三擊打到 HP 0 時不升 3／3、不建立 `tesoro-gold` 強制替補，改走一般倒下流程；舊錯誤快照亦會轉回一般 replacement。存活第三擊與既有泰佐洛回歸保持通過，正式主頁／戰鬥頁 query 為 `20260819-tesoro-lethal-third-hit-v127`／`v80`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/refresh_resume_qa.js`（刷新快速恢復 V279） | 首次恢復直接套用既有快照並略過舊 `turn-banner`，正常速度下不顯示等待視窗或重繪初始畫面；全量狀態索取採遞增間隔且最多四次。QA 覆蓋舊提示、CPU／觀看方、全新房與無回應上限，正式 query 為 `20260819-refresh-fast-resume-v126`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/battle_attribute_tesoro_scope_qa.js`（泰佐洛第一型態耐久 V278） | 泰佐洛全新挑戰在通用敵人平衡後恢復專屬 3000／3000 HP，開場防禦與特防各 +2；待續戰鬥不回滿，Golden Tesoro 與其他戰鬥規則不變。QA 另以 1400 點重擊驗證仍停在第一型態，正式 query 為 `20260819-tesoro-first-phase-defense-v125`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/refresh_resume_qa.js`（刷新後 CPU 續行 V277） | 第一份既有 LAN 快照清除舊頁面失效的移動／骰子／結算／離場動畫鎖，保留待續移動與各選擇／戰鬥資料，套用完成後只由房主重新排 CPU 自動步驟。QA 覆蓋舊房、CPU 中斷移動與新房，正式 query 為 `20260819-refresh-cpu-resume-v124`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/battle_attribute_tesoro_scope_qa.js`（泰佐洛統一金流河 V276） | 變身前後共用每名船員 0～3 段金流；3／3 同回合強制替補。Golden Tesoro 不再使用共用戰線、外殼或第三階段，改為固定保留 40% 傷害；機制版本 4 就地升級舊快照。正式 query 為主頁 `20260819-tesoro-gold-river-unified-v123`、戰鬥頁 `v79`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/refresh_resume_qa.js`（房主刷新恢復 V275） | 連線開局增加 `initialStateCanSeed` 門閂：join 回覆明確確認沒有遠端快照前，先收到 `BOARD_LOBBY` 不得建立新局；既有 `BOARD_GAME_STATE` 會優先恢復。QA 重播正式訊息順序並同時驗證舊房恢復與新房 seed。正式 query 為 `20260818-refresh-resume-v122`。 |
| `public/js/board_game.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/battle_attribute_tesoro_scope_qa.js`（Golden Tesoro 變身卡死修正 V274） | 泰佐洛第一階段先手受擊進半血後，重新改選符合 Golden Tesoro 新招式表的本回合敵方指令；舊快照的失效指令也會正規化修復。QA 實際驗證巨人同回合出招及回合結束，正式主頁／戰鬥頁 query 為 `20260818-tesoro-golden-transition-v121`／`v78`。 |
| `public/board_battle.html`、`public/js/board_game.js`、`public/board_game.html`、`scripts/battle_attribute_tesoro_scope_qa.js`（泰佐洛金流圖片 V273） | V254 的三段容器改讀正式透明液態黃金圖，移除 CSS 重複半圓波紋；QA 另驗證素材 URL、1254×1254 尺寸、桌機／手機三段高度與一般戰鬥隔離。規則及第二、三階段不變，正式主頁／戰鬥頁 query 為 `20260818-tesoro-gold-river-art-v120`／`v77`。 |
| `public/js/board_game.js`、`public/board_game.html`、`public/js/board_battle.js`、`public/board_battle.html`、`scripts/single_character_icons_qa.js`（戰鬥屬性原色文字 V272） | 主遊戲、一般戰鬥、中央相剋與 Tot Musica 雙人 HUD 的 `力／速／技／無` 恢復紅／藍／綠／中性色文字膠囊，不再引用屬性圖片；其餘功能圖示仍用圖片。主頁／battle query 為 `20260818-attribute-text-v117`／`20260818-attribute-text-v71`。 |
| `public/board_game.html`、`public/js/board_game.js`（地圖原版預設 V271） | 正式頁未指定參數時使用原始藍色海圖；復古 CSS 仍保留，只有 `map_visual=vintage` 才套用。正式主頁 query 為 `20260818-map-original-default-v116`。 |
| `public/board_game.html`、`public/js/board_game.js`、`scripts/board_map_vintage_qa.js`（復古航海地圖濾鏡 V270） | 以可移除的 `map-visual-vintage` 覆蓋層做舊海面、路線、海格、島嶼與海上裝飾；`map_visual=original` 保留修改前原樣，切換不寫入遊戲狀態。QA 以同一局面比對桌機／平板／手機的節點幾何、地圖外 UI、破圖與 overflow。V270 正式主頁 query 為 `20260818-map-vintage-v115`。 |
| `scripts/prepare_single_character_replacement_icons.js`、`scripts/single_character_icons_qa.js`（圓框圖示光學置中 V269） | 依有效 Alpha 邊界將當時 30 張素材裁切、等比例縮放並置中；V272 後 QA 對 26 張功能圖示檢查光學中心、四邊安全距離及桌機／平板／手機正式頁，另驗證屬性只能是原色文字。 |
| `public/images/board/training_ui/stat_icons/`、`public/images/board/ship_info_ui/upgrade_icons/`、`public/images/board/judicial_raid_ui/reward_icons/`、`public/images/board/impel_down_ui/event_icons/`、`public/images/board/attribute_icons/`、`scripts/prepare_single_character_replacement_icons.js`、`scripts/single_character_icons_qa.js`、`docs/SINGLE_CHARACTER_ICON_IMAGEGEN_PROMPTS_20260817.md`（單字代用圖示 V268） | V268 建立 30 張 Alpha WebP；V272 後 26 張功能圖示照常顯示，四張素材不再作為屬性標籤，`力／速／技／無` 改回原色文字；`neutral.webp` 的非屬性通用備援用途仍保留。 |
| `public/images/board/move_learn_ui/move_type_icons/`、`public/js/board_game.js`、`public/board_game.html`、`scripts/prepare_move_type_icons.js`、`scripts/move_learn_type_icons_qa.js`（招式類別圖示去外框 V267） | 正式八類圖示改用無外框 Alpha WebP，只保留招式符號與能量光效；V1／V2 ImageGen 原圖和提示詞留在 `incoming/`。QA 覆蓋桌機、平板與手機橫向，正式 query 為 `20260817-move-type-icons-noframe-v111`。 |
| `public/images/board/move_learn_ui/move_type_icons/`、`public/js/board_game.js`、`public/board_game.html`、`scripts/prepare_move_type_icons.js`、`scripts/move_learn_type_icons_qa.js`（招式類別圖示 V266） | 新招式學習介面使用八張 256×256 透明 WebP 呈現物攻、特攻、強化、弱化、治療、護盾、控制、狀態；原始 ImageGen 圖與提示詞只留在 `incoming/`。QA 覆蓋桌機、平板、手機橫向的類別映射、破圖、文字／圖片框位及舊單字節點。正式 query 為 `20260817-move-type-icons-v110`。 |
| `public/js/board_start.js`、`server/index.js`、`public/js/board_game.js`、`scripts/board_cpu_names_qa.js`（Board CPU 名稱 V265） | 等待室、伺服器房間快照與正式遊戲統一以 slot 顯示 `CPU1`～`CPU3`，並正規化既有 Board CPU 舊名稱；QA 實際建立三名 CPU 並跨頁確認名稱。正式 query 為 `20260817-cpu-simple-names-v2`／`v109`。 |
| `public/js/board_game.js`、`public/board_game.html`、`public/images/board/story/backgrounds/reverse_mountain/reverse_mountain_route_choice_story.webp`、`scripts/reverse_mountain_story_qa.js`（顛倒山登山劇情 V264） | 真人首次抵達顛倒山時播放兩幕八句劇情，說明五海路亮格選擇、唯一占用及剩餘步數接續；結束後恢復正式 `routePrompt`。CPU／已占線玩家跳過，沒有新增存檔欄位。正式 query 為 `20260817-reverse-mountain-story-v108`。 |
| `public/board_game.html`、`scripts/draft_crew_frame_layout_qa.js`（同行夥伴角色圖下移 V263） | 將三席框內角色圖的底部定位下移，避免頭髮與頭頂被上方金框裁切；姓名木牌與空席編號不移動。QA 覆蓋三階段、`2/3`／`3/3` 及桌機／平板／手機，正式 query 為 `20260817-draft-crew-portrait-lower-v107`。 |
| `public/board_game.html`、`scripts/draft_crew_frame_layout_qa.js`（同行夥伴姓名木牌 V262） | 角色圖固定於上方透明洞，姓名置中於底部木牌，空席編號留在洞口；QA 量測所有姓名均在框高 76%～92% 的名牌安全區。正式 query 為 `20260817-draft-crew-nameplate-v106`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/draft_crew_frame_layout_qa.js`（同行夥伴類型圖示 V261） | 同行三席框只顯示角色圖與名稱，不渲染右上角角色類型圖示；其他角色卡與圖鑑不受影響。QA 要求三階段、`2/3`／`3/3` 及各畫面比例的 `roleIconCount=0`。正式 query 為 `20260817-draft-crew-no-role-icon-v105`。 |
| `public/images/board/draft_recruitment/draft_crew_slots_frame.webp`、`public/board_game.html`、`public/js/board_game.js`、`scripts/draft_crew_frame_layout_qa.js`（同行夥伴挖空框 V260） | 正式三席框的外圍與三洞皆有 Alpha；角色在框後、金框與 HTML 標籤在前。QA 覆蓋 `2/3` 空席、`3/3` 滿席，以及順位、轉盤、選人三階段的桌機／平板／手機畫面。正式 query 為 `20260817-draft-crew-cutout-v104`。 |
| `public/images/board/draft_recruitment/draft_order_compass_board.webp`、`public/board_game.html`、`public/js/board_game.js`、`scripts/draft_order_flow_layout_qa.js`（1～4 人通用選角底框 V259） | 正式底框是左側四個固定標籤框、右側四條完整羊皮紙；順位確定、轉盤尚未轉動／轉動中、候選名單三種容器的桌機／平板／手機排版均分別校正。QA 會實際點擊轉盤並等待切入候選頁。正式 query 為 `20260817-draft-order-universal-v103`。 |
| `public/board_game.html`、`scripts/draft_codex_privacy_qa.js`（四人選角底圖安全區 V258） | 不重畫航程底圖，將 V257 四人欄與十二個狀態格縮回中央羊皮紙的 17.6%～81.5% 水平安全範圍，避開左右裝飾；QA 在桌機／平板量測內容邊界並回歸圖鑑保密。正式 query 為 `20260817-draft-board-safe-area-v102`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/draft_codex_privacy_qa.js`（四人選角與圖鑑保密 V257） | 四人蛇形選角改為四個固定玩家欄與三輪狀態列，上方摘要只列四人及各自 `已選 x/3`；未遇見圖鑑仍以 `????` 隱藏且不載入 portrait／階級圖。原「擁有且擊敗」揭露條件已由 V377 改為正式戰鬥遇見即解鎖，QA 真值組合同步更新。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/opening_story_dialogue_qa.js`（大航海時代出航 V256） | 開局序章第二段以三句旁白直接承接羅傑遺言、眾人出航與大航海時代開幕；沿用船隊背景。QA 從處刑段連播至出航段並保存八張逐句截圖。正式 query 為 `20260817-great-pirate-departure-v100`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/opening_story_dialogue_qa.js`（羅傑處刑原句 V255） | 開局序章第一段移除虛構群眾問話與三句改寫，改為兩段羅傑作品原意台詞；保留 calm／smile 圖、處刑閃白及標題。QA 會實際播放並逐句保存截圖。正式 query 為 `20260817-roger-original-line-v99`。 |
| `public/js/board_missions.js`、`public/js/board_items.js`、`public/js/board_game.js`、`public/board_game.html`、`scripts/main_mission_regression_qa.js`、`scripts/main_mission_browser_qa.js`（120 話主線修正 V254） | 修正 CPU 狀態型主線誤套不回溯基準、拆開重複章節事件、將第 116 話接到伊姆第二階段、調整賞金／前期 EXP／水之七島材料與第 120 話永久獎勵；回歸涵蓋 120 話領獎、CPU 第 1→2 話、goal 重複、獎勵解析及桌機／手機日誌版面。正式 query 為 `20260817-main-mission-reward-v2`／`20260817-main-mission-flow-v2`／`v98`。 |
| `public/js/onepiece_prebattle_lines.js`、`public/js/board_game.js`、`scripts/prebattle_dialogue_quality_qa.js`、`scripts/battle_prebattle_intro_qa.js`（戰鬥進場角色口吻 V253） | 排除系統播報與能力／遊戲規則解說句，補齊並校正 22 位後期敵人台詞池與 25 組高關聯配對；沒有專屬句時由角色形態既有口吻及角色／敵人定位產生自然備援。靜態 QA 覆蓋 3,760 組配對，瀏覽器 QA 可指定 Boss 驗證正式播放、CPU 等待、文字與版面。正式 query 為 `20260817-prebattle-character-voice-v3`／`v97`。 |
| `public/js/board_cards.js`、`public/board_game.html`、`public/board_marineford.html`、`scripts/opening_roster_tier_qa.js`（開局角色階級 V251） | 首周目 35 名角色重分為 S 6／A 8／B 5／C 5／D 6／E 5；調整 7 名角色的正式 `tier`，並驗證階級、總數與各級人數。正式角色資料 query 為 `20260817-opening-roster-tiers-v2`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/egghead_dialogue_story_qa.js`（移動蛋頭島登島對話 V227） | 玩家登上移動蛋頭島時，使用既有全螢幕角色對話播放器呈現娜美、羅賓、魯夫、莉莉絲、約克與洛克斯的三幕劇情；結束後銜接原本洛克斯情報面板，續戰與 CPU 不重播。正式 query 為 `20260815-egghead-dialogue-story-v70`。 |
| `public/board_impel_down.html`、`public/js/board_game.js`、`public/board_game.html`（推進城監獄門覆框 V226） | 放大 `impel_down_captive_cage_overlay.webp`，讓可見鐵門的金屬邊緣剛好覆蓋中央人物外框；人物與推進城規則不變。推進城／主頁 query 為 `20260815-impel-gate-cover-frame-v13`／`20260815-impel-gate-cover-frame-v69`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、兩個正式 HTML（艾爾巴夫洛基標準戰鬥 V218） | 洛基仍以 `postgame_loki` 作人物、背景、敵框、Ragnir 掉落與 SSS 抽取的穩定識別，但艾爾巴夫試煉不再建立 `postgameBossMechanic`；舊 pending battle 會清空冰雲／龍人資料。試煉固定至少 1800 HP，保留強化後一般數值與四招，戰鬥頁不顯示專屬機制圖示或可攻擊 Ragnir 目標。正式 query 為 `20260815-loki-standard-trial-v60`。 |
| `prebattle_dialogue_redesign_list.tsv` | 戰鬥進場對話重新設計用 TSV 清單，列出所有角色 / 進化形態與敵人的目前對話組合；不是正式資料來源。 |
| `prebattle_dialogue_text_list.txt` | 戰鬥進場對話純文字審閱清單，按角色 / 進化形態分段列出 GPT 新版角色句、敵人句與備註；不是正式資料來源。 |
| `scripts/generate_prebattle_dialogue_redesign_list.js` | 重新產生 `prebattle_dialogue_redesign_list.tsv` 的 Node 腳本。 |
| `scripts/growth_curve_playtest.js` | 長測 / 壓力測用 CPU 自動玩家腳本，可跑 4 人局、共鬥、副本、四皇與結局目標；CPU 選路策略需與正式 `board_game.js` 保持同方向。 |
| `docs/BATTLE_OPPOSITE_HIT_GENERATION_PROGRESS.md` | 正式玩家、進化與敵人的相反方向受擊圖完成表；149 組合格來源均已生成、轉為真 WebP、比對方向與固定細節，並記錄 2026-07-30 正式戰鬥依本場站位選擇 `hitPlayerSide`／`hitEnemySide` 的接入方式。 |
| `docs/POSTGAME_LINEAGE_RESEARCH_PLAN.md` | 全破後約克複製人、戰後血統因子抽取器／小遊戲、研究所、永久角色實例、收藏／交換、既有敵人玩家模板、S～SSS 成長、十三島 Boss、CPU、全圖鑑與多人同步的企劃及分階段實作追蹤；第 0～13 階段均已完成，並保存完整驗證基準，正式規則仍以程式與 `GAME_RULES.md` 為準。 |
| `docs/POSTGAME_BOSS_CONFIRMED_MECHANICS.txt` | 十三島 Boss 逐名確認並於 2026-08-01 正式接入的機制、數值、反制與 UI 基準。 |
| `docs/POSTGAME_BOSS_IMAGE_PROMPTS_20260801.txt` | 本次專屬機制共用主框與六張正式階段圖的 ImageGen 原始圖、正式路徑及完整提示詞。 |
| `docs/POSTGAME_BOSS_RELICS.md` | 14 件 Boss 攜帶物的正式 id、名稱、效果、圖片與掉落規格；前十三件固定 10%，日蝕為基礎 10% 並由解碼器升至 20%／30%／40%。 |
| `scripts/postgame_boss_mechanics_qa.js` | 十三島 Boss 專屬機制瀏覽器回歸：逐島開啟登島情報並檢查機制／反制文字與區塊重疊，再建立正式戰鬥、確認詳細框預設隱藏、逐 Boss 點擊 HUD 專屬圖示，檢查桌機／手機框位、文字越框、圖片載入、七張階段圖與 13 組核心規則行為；巴雷特另替六名船員裝上六件不同攜帶物並預設一孔已破壞，驗證超級融合徽章、六個骰點／裝甲部位、道具圖片／效果與接管／破壞狀態；薩卡則實際觸發 75／75 融合。需使用專案可用的 Playwright runtime。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、兩個正式 HTML、`scripts/lucci_six_powers_qa.js`（覺醒路基六王銃先現身再受擊 V314） | 覺醒路基六式與六王銃定向瀏覽器回歸；驗證玩家操作前抽式、抽式零傷害、六式循環 6／6 不重複、五項數值 ×1.8、紙繪閃避、第六次敵方攻擊才固定六王銃、必中／威力／無視防禦與施放重置。六王銃完整動畫及黑幕先退去，顯示我方正常角色圖 0.6 秒後才播放命中語音、受擊圖、HP 與傷害跳字；1600×900／932×430 均檢查三段時序、正式圖、BGM、viewport 與 overflow。正式主頁／戰鬥頁 query 為 `20260825-lucci-rokuogan-reveal-before-hit-v314`。 |
| `scripts/inspect_lucci_rokuogan_audio.js` | 以瀏覽器 AudioContext 解碼六王銃兩段正式 MP3，輸出 HTTP、長度、取樣率、聲道、峰值、RMS 與前後空白，供語音換檔後快速檢查。 |
| `scripts/bullet_absorbed_items_qa.js` | 巴雷特重複攜帶物與極限傷害瀏覽器回歸；使用正式 Lv.99 角色、`computeMoveDamage()` 與 Boss 傷害管線，比較六件生命燃燒寶珠、武裝頭巾、內裝生命燃燒寶珠的巴雷特武器庫、KING 佩刀、七星劍、Battle Smasher、Ragnir 與狙擊瞄準鏡。另驗證六份劇毒黑泥治療、小型護盾獨立池、黑焰羽衣最大 HP、海樓石子彈一次性效果及 Ragnir 分孔狀態，並輸出可重現峰值／絕對理論峰值的正式戰鬥截圖與六孔 UI 越框檢查。 |
| `scripts/battle_damage_numbers_qa.js` | 全戰鬥傷害跳字定向瀏覽器回歸；在正式 battle iframe 依序注入普通、暴擊、三連擊與 MISS visual event，檢查每一下都有獨立節點、數值與樣式；V323 鎖定暴擊文字標牌為 0、正式透明生成圖載入及精簡字級，並驗證 1600×900 與 932×430 不超出 viewport。 |
| `scripts/judge_clone_intercept_qa.js` | 伽治複製兵整隊攔截瀏覽器回歸；驗證待機圖層隱藏且伽治完整可見、三兵對四段連擊的權威結果為 `[0,0,0,第四段]`、三兵先同時成列再依第 1／2／3 段飛走、每段顯示 `GUARD`、最後真傷才打伽治，並檢查 1600×900／932×430 全兵入框與無越框。 |
| `scripts/sanji_raid_suit_display_timing_qa.js` | 新世界香吉士戰鬥服主卡時序回歸；驗證動畫前／動畫中維持原 `sanji_evolution_2`、完整結束後切 `sanji_stealth_black/normal.webp`，敵方直接攻擊被迷彩判定為 MISS 時才短暫顯示 `stealth.webp` 且不扣 HP，之後恢復 normal；並檢查 1600×900／932×430。 |
| `public/js/board_game.js`、`public/board_game.html`（隱形黑速度增傷平衡 V212） | 隱形黑被動 +15% 與招式自身的「速度較高增傷」採最高值而不相乘；不影響其他角色被動、招式倍率或全遊戲屬性剋制。正式主頁快取版本為 `20260814-sanji-max-faster-bonus-v53`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/sanji_raid_suit_display_timing_qa.js`（隱形黑攻擊能力平衡 V216） | 戰鬥服不再額外乘算攻擊與特攻，只保留防禦 ×1.30、特防 ×1.25、速度 ×1.35、光學迷彩、致命傷防護與專屬招式；避免能力值和替換招式威力雙重放大。正式主頁快取版本為 `20260814-sanji-raid-suit-offense-balance-v57`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/sanji_raid_suit_display_timing_qa.js`（隱形黑 MISS 換圖 V217） | 變身後平時固定顯示 normal；只有 `raidSuitStealth` 造成的敵方攻擊 MISS 演出短暫切 stealth，之後恢復 normal，Tot Musica 雙世界攻擊同規則。正式 query 為 `20260814-sanji-stealth-miss-portrait-v58`。 |
| `public/js/board_game.js`、`public/board_game.html`（戰鬥招式威力顯示 V213） | 正式戰鬥 iframe 與主頁備援選單的傷害招式只顯示資料威力，不再顯示即時預估傷害區間；內部 `damageRange`、傷害公式與 CPU 選招保持不變。正式主頁快取版本為 `20260814-battle-move-power-label-v54`。 |
| `public/js/board_game.js`、`public/board_game.html`（彈窗卷軸穩定 V214） | 共用 `openModal()` 只在同一種圖片式彈窗重建時保存／恢復所有可捲動區域，並取消互動長清單的瀏覽器捲動吸附；背包、任務簿、攜帶物、訓練、外觀框、競技場與酒館等下方項目不再因重繪跳回頂端。卷軸狀態不進存檔或多人快照，正式主頁快取版本為 `20260814-modal-scroll-stability-v55`。 |
| `scripts/lineage_extraction_enemy_visibility_qa.js` | 擊倒後血統抽取敵方卡與終局光束可見性回歸；可逐一檢查十三名新 Boss，再快速切換正式 109 種可抽取角色。V200 起會實際按下「進行提取」並確認敵卡位於研究艙上方；V202 再正式開始、完成伽治抽取，等待採樣光束射出後檢查光束高於敵卡／研究艙、動畫可見、無 overflow，覆蓋 1600×900 與 932×430。 |
| `scripts/egghead_map_position_qa.js` | 蛋頭島原地圖定位回歸；依序測試右側九個候選起點，先模擬舊存檔的 5692px 寬度，再確認重建後回到 5120×3976、所有既有島嶼座標不變、蛋頭島不越界、路線／海格均恰好五格且為斜線，最後輸出 1600×900 與 932×430 正式地圖畫面並檢查破圖與 overflow。 |
| `scripts/boss_enemy_frames_qa.js` | 十三名無風帶 Boss 與四名四皇的正式敵框瀏覽器回歸；逐一建立正式戰鬥，檢查 battle view 框 ID、敵方卡實際圖層、圖片解碼、Boss 名稱裁切、半身圖尺寸，並把四皇的玩家標成 CPU 後驗證觀看畫面仍載入完整四層框；凱多另檢查敵方專用 ID 與中央 aura 不透明度不得高於 25%，並輸出完整畫面；另覆蓋 1600×900 與 932×430。 |
| `scripts/coop_battle_view_switch_qa.js` | 正式共鬥視角切換瀏覽器回歸：建立三人共鬥，檢查 HUD 下緣分頁、參戰頭像／上場角色圖、操作方金色標記、切換隊友後的角色與唯讀鎖、共鬥交棒後自動跟隨新操作玩家、`battle.playerId` 權威不變，以及 1600×900／900×600 不碰 HUD 資訊／中央屬性圖示、文字與圖片正常。 |
| `docs/FORMAL_LINEAGE_BATTLE_PARITY_PROMPT_20260728.md` | 可整段貼給新聊天室的正式戰鬥血統抽取完整對照提示詞；要求完整閱讀 V65 隔離示範與 V85 正式狀態，逐項補齊七連彈巢持續顯示、發射底框／透明軌道、三階段、八秒結果演出、手機縮放、CPU／觀看方／共鬥與冪等安全，同時禁止用示範假庫存覆蓋正式權威。 |
| `docs/NEXT_CHAT_HANDOFF_20260813.md` | 最新新聊天室完整交接提示詞；記錄全破後第 0～13 階段、血統研究、十三 Boss／攜帶物、約克解碼、共鬥、大熊傳送、Tot Musica／全戰鬥傷害跳字 V191、伽治／隱形黑 V195、一般戰鬥時序 V198、血統抽取 KO 恢復 V199、選擇頁敵卡 V200、蛋頭島定位 V201、抽取終局光束 V202、覺醒路基六式 V203～V205 與六王銃必殺演出 V206 的狀態、驗證證據與接手邊界。 |

## Server

| 檔案 | 功能 |
| --- | --- |
| `server/index.js` | Express app、靜態檔案、Board 房號存檔 API（含正式 UI 使用的 `RECOVERED` 跨房號雲端槽）、Socket.IO Board room、大廳、同步、profile / social 事件。 |
| `server/db.js` | PostgreSQL pool 與 query 包裝；未設定 `DATABASE_URL` 時 DB-backed 卡牌功能不可用，Board 本機測試改用 JSON fallback。 |
| `server/data/board_saves/` | 無 `DATABASE_URL` 時 `/api/board-save/:roomCode` 使用的本機 Board JSON 存檔位置；線上使用 PostgreSQL `board_saves` JSONB，目錄內玩家資料不進部署。 |
| `scripts/deployment_board_persistence_qa.js` | 以 mock PostgreSQL 啟動正式 server，驗證 Board 雲端存檔建表、upsert、讀取、跨房號最新備援與刪除，不需讀取正式資料庫密碼。 |
| `scripts/deployment_asset_manifest_qa.js` | 驗證正式部署必需頁面／JS、HTML 的 script／stylesheet、主程式動態開啟的 Board 頁、程式中的 literal 素材引用與 GitHub 單檔上限，並阻擋西洋棋、`incoming` 原稿與私人 Board JSON 被帶入發布版。平板固定視窗、切磋選角與約克正式謎題頁列為必備 runtime。 |

## Board 大廳

| 檔案 | 功能 |
| --- | --- |
| `public/board_manifest.webmanifest` | Board 專用主畫面 App 設定；入口固定為 `board_start.html`、scope 涵蓋同目錄正式流程，優先使用全螢幕並以 standalone 為相容後備，不影響舊卡牌遊戲的 `manifest.webmanifest`。 |
| `public/board_start.html` | Board 大廳頁面。 |
| `public/js/board_start.js` | 建立 / 加入房間、ready、聊天、開始遊戲、導向主遊戲。 |
| `public/js/board_shared.js` | Profile、localStorage lobby、好友 dock、toast、共用 UI 工具。 |

## Board 主遊戲

| 檔案 | 功能 |
| --- | --- |
| `public/board_game.html` | Board 主遊戲頁面與大量 inline CSS，包含地圖、modal、HUD、島嶼抵達提示、主戰鬥 modal 血條樣式、全螢幕劇情播放控制、拉夫德魯後無風帶崩解到研究所啟動的七段演出、十三島／航線地圖揭露動畫、十三線索環繞解碼器的蛋頭島座標鎖定與實際五海格航路逐格顯現演出，以及動畫後統一回一般 16×16 海格、10px 淡藍航線且不替未知孤島加金色環形光暈的樣式、研究所三個主框入口／醫療／七格抽取器科研補給貨架／圖片式因子選擇／培育艙溶解與泡泡顯影／培育結果／登船六人格／收藏分頁、永久角色詳情、S～SSS 突破需求與因子解析確認介面、研究所島與競技場島透明無方格且正中央對位的地圖節點樣式、1672×941 競技場對手／兩名船員選擇介面、四人固定欄位的正式港口轉盤選角、地圖船隻「船長指令盤」，以及圖片式航海背包（含抽取器、完整血統因子與完美血統核心重要道具圖文）、船員、修行、攜帶物整備、外觀框即時預覽、船團資訊、109 種圖片式全圖鑑與未解鎖身分 `????`、主線／一般任務日誌及手動存讀檔 UI 的桌機 / 平板排版與素材圖層。 |
| `public/js/board_game.js` | 主遊戲核心：開局序章、順位與全螢幕轉盤選角、狀態、地圖、移動、落點、海格事件、地圖船隻指令盤與其原有擲骰／背包／船員／技能／任務／船團／船隻／CPU 設定入口、120 話逐步解鎖主線的每玩家 `mainMission` 狀態／事件統計／精確獎勵／舊存檔相容／CPU 單話自動領獎與 `goalBaseline` 不回溯進度／完整快照同步、跨房號 `RECOVERED` 雲端手動存讀檔、島嶼抵達徽章、地圖標記設定 / 改標 / 取消、拉夫德魯後共用 `postgameWorld`、十三座無風帶孤島／25 段五海格航線生成、十三 Boss 穩定洗牌、舊結局存檔補建與每玩家首次登島專屬島圖揭露、正式醫院轉研究所／臨時醫院分流、永久角色 `instanceId` 舊存檔遷移、每玩家 `researchLab` schema 6 收藏／完整血統因子／血統傾向／研究點數／永久研究等級／全圖鑑因子與培育歷史／初始抽取器補發、完整因子模板解析與一次性培育、51 種正式舊敵人 key 稽核、6 種既有玩家模板複用與 45 種 `lineage_*` 玩家培育模板／依作品表現與正式招式用途判定戰鬥、偵查、移動、輔助四職能／只計登船角色的隊伍職能／不虛構角色專屬被動／Lv.1、15、30、45…既有招式解鎖／四招替換與舊高等角色補學／Boss 階段狀態清除／敵人正式圖映射、Lv.1 基礎角色生成、六格收藏分頁／排序／同名篩選與比較、正式角色依 `card.id` 去重的全圖鑑／正式戰鬥遭遇即揭露身分／討伐與研究歷史／永久實例持有數、抽取器固定排序及完整因子唯讀的重要道具背包 view、CPU 自動培育、同一角色實例存入／取回、六名與同模板登船限制、研究所七型抽取器補給與皇級製作、99 上限、交易容量檢查、研究委託及高階寶箱追加掉落、研究所觀看方與 CPU 自動醫療／補給、正式酒館轉競技場／臨時酒館分流、51 名 Lv.99 最高型態對手、兩名船員限定出戰與換人／道具目標／瀕死替補規則層名單鎖定、競技場入場快照回復／pending 續戰／CPU／觀看方與 25／15／10 點獨立結算、全破後正式勝利的抽取機會／私人參戰者狀態／抽取器即時消耗／成功率與完整因子冪等發放／CPU 自動抽取／原結算門檻、一般敵人池、戰鬥、CPU 戰鬥選招 / 學招保底、共鬥交棒 / 替補鎖、戰鬥 / 任務 / 副本 EXP 分配與幸運海鷗蛋加成、船員名冊直達詳情、船長選擇與單一入口的圖片式攜帶物整備（查看／裝備／更換／卸下／返回）、四皇對策攜帶物取得 / 可卸下判斷、司法島 / Marineford / 推進城麥哲倫 / 四皇首勝 / 四皇全倒 / 伊姆外觀框解鎖與舊紀錄回補、船員詳情外觀框選擇／即時實裝預覽／確認裝備與上場船員外觀框傳入戰鬥 view、11 組強敵外觀框依敵人 key / 中文名暫時帶入戰鬥 view、Marineford 戰鬥自動結算交棒與最終成功救援直回頁面、艾爾巴夫神之騎士團先登場 / 戰鬥交棒 / 戰後喬巴治療 / 伊姆後降臨、伊姆戰內黑轉支配施法 / 專用視覺事件與被支配船員前哨戰、四皇與伊姆疊層血條 / 層血量顯示與第二型態、最終之島 anchor / 艾爾巴夫連接點轉換與地圖縮圖、五檔覺醒影片 BGM 暫停 / 恢復、存檔、同步、副本、四皇、最終戰，以及四皇 / 最終劇情的自動、速度、跳過控制。共同任務不再是正式入口；舊 `sharedMissions` 僅保留讀檔相容。 |
| `public/js/board_game.js`、`public/board_game.html`（大熊肉球轉送 V167） | 黎明紀錄殿顯示已抵達最終之島的大熊，十三張永久線索座標改由「大熊的肉球航路」Cover Flow 選擇；沒有古代圓盤，中央牌放大、左右牌傾斜帶倒影，可按鍵、方向鍵、滾輪或滑動循環。確認後播放大熊伸掌、肉球衝擊包住船並拍飛；消耗本回合，到下一個個人回合才由氣泡在目標 Boss 島上空破裂並接回既有登島／共鬥／挑戰。沿用 V158 的 `unlockedPostgameBossClueItemIds`、`pendingPostgameBossVoyage`、CPU 選島與完整 `BOARD_GAME_STATE`，不新增欄位或事件。主頁 query 為 `20260810-kuma-paw-coverflow-v1`。 |
| `public/js/board_game.js`、`public/board_game.html`（大熊肉球地圖飛行 V168） | 在 V167 選島與延遲抵達規則上新增真正地圖動畫：出發把原船隱藏，將玩家船疊入透明側向熊掌壓力氣泡，沿貝茲曲線飛往海圖上緣並讓鏡頭追蹤；`awaiting_turn` 期間船不在拉夫德魯顯示，下一個個人回合再由海圖上緣飛入目標 Boss 島，以熊掌衝擊恢復原船並接回原登島流程。共用既有 `final-boss-voyage` UI event 與完整快照，只有 `state.kumaPawAnimation` 為前端暫時視覺狀態。主頁 query 為 `20260810-kuma-paw-map-flight-v1`。 |
| `public/js/board_game.js`、`public/board_game.html`（大熊次回合完整飛行 V169／船向修正 V222） | 選島當下只寫入 `awaiting_turn`、保留拉夫德魯船 token 並立即交棒，不播放任何轉送動畫；同一玩家下個個人回合才由拉夫德魯沿單一完整曲線慢速飛到 Boss 島。飛行使用淡冰藍／黃綠肉球，氣泡依曲線旋轉但船圖套用反向角度補償、全程維持正向；抵達時碗狀掌印中心另顯示同一艘船並銜接回地圖船。舊 `departing` 存檔只轉為等待，不補播舊出發。沿用完整快照與既有 UI event。主頁 query 為 `20260815-kuma-upright-landing-ship-v64`。 |
| `scripts/kuma_paw_ship_orientation_qa.js` | 建立正式全破後地圖與大熊轉送動畫，在 1600×900／932×430 驗證任意大角度飛行時船圖的反向補償、船素材可讀、落地掌印與船圖中心重合、抵達只顯示一艘船且無破圖。 |
| `public/board_fixed_viewport.html` | 平板／手機主遊戲固定比例外框；建立與滿意電腦版相同的 1920×900 同源 iframe，再依可視 viewport 等比例縮放、置中並以黑色補足留白。完整保留原網址參數與 hash，內頁以 `desktop_frame=1` 防止遞迴；不持有遊戲狀態。 |
| `public/js/board_game.js`、`public/board_battle.html`、`public/js/board_battle.js`、`scripts/shiki_archipelago_qa.js`（史基群島連擊 V225） | 史基仍有島嶼時，本體直攻只保留 5%，岩獅島存活時為 2%；連擊逐段破島後自動轉攻下一座，視覺事件逐段攜帶島嶼目標與崩落資料。史基本人固定裁切於敵方人物框，三島完整效果常駐可讀、可點開說明，詳細框改為三列量化效果。正式 query 為 `20260815-shiki-archipelago-combo-v67`。 |
| `public/board_game.html`、`public/js/board_game.js`、`public/board_battle.html`（精確電腦頁面比例 V224） | 觸控平板／手機在載入主遊戲前轉入 1920×900 外框，使主頁及正式內嵌戰鬥／副本頁都取得與電腦相同 viewport；桌機維持原頁，返回等待室會離開整個外框。正式主頁與 battle iframe query 為 `20260815-exact-desktop-pages-v66`。 |
| `scripts/board_fixed_viewport_qa.js` | 以真實觸控裝置參數驗證桌機不轉址、1024×768 平板、932×430 橫向手機、390×844 直向手機的 1920:900 外框、1920×900 內部 viewport、黑邊、query/hash 傳遞及縮放後實際點擊。 |
| `scripts/board_desktop_page_parity_qa.js` | 正式頁面桌機／平板精確比對：建立一般戰鬥並核對四個主指令、點擊攻擊後四個招式按鈕的座標／寬高／字級完全一致；另確認推進城、頂上戰爭、水之七島與約克解碼 iframe 均取得 1920×900 且不觸發窄版 media query。 |
| `public/js/board_cards.js`、`public/js/board_game.js`、`public/js/board_battle.js`（物攻／特攻 V159） | `board_cards.js` 提供不依賴舊 category 的共用傷害類別解析與 `(特)` 名稱；`board_game.js` 讓傷害、攜帶物、被動、CPU、船員詳情與學招共用物攻／特攻及防禦／特防標籤；`board_battle.js` 依 view 的 `damageClass` 顯示 `(特)`、物攻／特攻及正確能力名稱。舊 move id、PP、category、存檔與同步事件不變，query 為 `20260808-special-damage-class-v1`。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`public/js/board_game.js`（日蝕骰置中與三骰結算 V163） | 三顆戰鬥骰依序取代並使用同一中心，第三顆金色霸王色骰不再偏右下；最後只顯示重算後的完整文字公式，不同時排列三顆骰。主頁與戰鬥頁 query 為 `20260809-eclipse-dice-result-v3`。 |
| `public/js/board_game.js`、`public/board_game.html`、`public/board_battle.html`（凱多第二型態圖 V164） | 凱多上層血條歸零時把敵方七狀態圖切換到 `public/images/board/battle/enemies/yonko_kaido_phase2/`；戰鬥 view 與視覺快照也會依既有 `yonkoState.kaido.phase2` 修復舊快照的第一型態圖片路徑。主頁、iframe 與戰鬥頁 query 為 `20260809-kaido-phase2-portrait-v1`。 |
| `public/js/board_game.js`、`public/board_game.html`、`public/board_battle.html`（隱形黑可行動回合 V165） | 移除建立戰鬥、戰鬥正規化與一般換人時的提前變身；只有正式回合開始或回合開始提示結束後、香吉士確實能選指令時才排程戰鬥服演出。換人已消耗行動時先保留新世界香吉士原圖，下一個可行動回合才切隱形黑。主頁、iframe 與戰鬥頁 query 為 `20260809-sanji-raid-suit-action-turn-v1`。 |
| `public/js/board_game.js`、`public/board_game.html`、`public/board_battle.html`、`public/js/board_battle.js`（Tot Musica 奇偶同步 V166） | 雙世界傷害在兩邊直接攻擊都命中之外，新增雙方第一顆骰同為單數或同為雙數的條件；追加骰與合計點數不參與奇偶。選招網格提升到圖片底框前景，低高度版收合頭像與間距，狀態列及紀錄顯示兩邊第一骰和奇偶結果。沿用既有 `postgameBossMechanic` 完整快照，不新增頂層狀態、localStorage key 或 Socket.IO event；query 為 `20260809-tot-musica-parity-ui-v1`。 |
| `public/js/board_game.js`、`public/board_game.html`（最終之島重訪／免費宴會 V178） | 個人首次登上最終之島仍播放完整結局；個人已通關或舊存檔已有 `finalEndingRecords[player.id]` 時改開圖片式「黎明紀錄殿」，顯示結局與全破後進度。真人舉辦黎明宴會會恢復全隊並留在紀錄殿，不推進回合，可接著請大熊轉送；確認轉送或離開才結束停靠流程。CPU 有 Boss 指針時先使用航路盤，完全沒有指針時才自動整備並離島，避免自動流程停住。 |
| `public/js/board_game.js`、`public/board_game.html`（Boss／四皇島來路 V147） | 十三座無風帶 Boss 島不套用一般島嶼的來路鎖定；無風帶 Boss 島開啟後，四座四皇島也保留來路。玩家可從任一已解鎖航線原路離島或改走其他出口；一般島嶼及解鎖前四皇島的原有規則不變。主頁 query 為 `20260805-postgame-boss-yonko-return-route-v2`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`（巴雷特重複攜帶物 V153） | 巴雷特六孔依孔位接管重複攜帶物的完整戰鬥效果；增傷／減傷、一次性判定、護盾、熱量、黃金、背火、冰雲、種子、吸血與反擊資源分開保存，破壞單孔只返還該孔。戰鬥詳細框在「接管中」後顯示動態資源，正式 query 為 `20260805-bullet-repeat-items-max-damage-v1`。 |
| `public/js/board_cosmetic_frame_preview.js` | 主遊戲船員外觀框預覽使用的正式玩家框圖層參數；只提供圖片路徑、X／Y／W／H、層級、透明度、混色、旋轉與翻轉資料，讓選框介面以方形戰鬥卡比例呈現實裝效果，不持有或修改遊戲狀態。 |
| `public/js/board_items.js`、`public/js/board_game.js`、`public/board_game.html`（第 10 階段） | 十三線索背包入口、全螢幕三難度排牌、個人一至三階約克座標解碼器、十三線索／解碼器座標鎖定、約克／蛋頭島全房顯現、實際右側九候選之一的地圖鏡頭、六段連線與五海格逐格點亮、蛋頭島掃描成形、洛克斯終戰警示與兩段略過控制，以及洛克斯共鬥／私人抽取／固定獎勵／名刀「日蝕」個人掉落與戰鬥效果、CPU 二階自動解碼、存讀檔及完整快照同步。日蝕現提供攻擊／特攻各 +20%；第三骰合計 12 點為 ×2.05，之後每點 +×0.15，18 點為 ×2.95。 |
| `public/js/board_game.js`、`public/board_game.html`（第 11 階段） | CPU 全破後整合：十三島／洛克斯圖片式遭遇頁自動挑戰、競技場缺少角色優先與兩名最佳船員選擇、依敵階／成本保留皇級的抽取器策略、研究所整隊與四職能比較、收藏交換及永久角色實例保留；主頁 query 為 `20260731-cpu-postgame-stage11-v1`。 |
| `public/js/board_game.js`、`public/board_game.html`（第 12 階段） | 109 種圖片式全圖鑑：依 `card.id` 合併正式角色與敵人，記錄遇見、擊敗、完整因子及培育歷史，統計永久實例持有數，顯示未持有暗色剪影、來源與出現地點；研究所 schema 6 只保存去重 id 歷史，主頁 query 為 `20260731-full-codex-stage12-v1`。 |
| `docs/POSTGAME_LINEAGE_RESEARCH_PLAN.md`、`docs/DEV_WORKFLOW.md`、`docs/PROJECT_OVERVIEW.md`、`docs/GAME_RULES.md`（第 13 階段） | 完整驗證與文件收尾：記錄靜態／HTTP、舊存檔、手動存讀刪、12 類抽取出口、服務島、四人連線、CPU、觀看方與四種 viewport 的實測基準；未修改執行期程式、資料、素材路徑、query、`gameState`、localStorage key 或 Socket.IO event。 |
| `public/js/board_map_layout_override.js` | 地圖座標與版面覆寫。 |
| `public/js/board_map_align.js` | 地圖對齊 / 調整工具。 |
| `public/board_lineage_extraction_demo.html` | 全破後血統因子抽取獨立可玩示範頁；已使用正式候選圖片素材呈現抽取器選擇、三階段掃描／穩定／封存小遊戲與成功／失敗結果，可切換敵人階級並選擇七種抽取器。只供操作與畫面確認，不讀寫正式存檔、`localStorage`、`BOARD_GAME_STATE` 或 Socket.IO，也不是正式遊戲入口。 |
| `public/board_lineage_extraction_battle_demo.html` | 血統因子抽取新版戰鬥頁內隔離示範；以正式戰鬥頁 1440×900／1024×768 構圖模擬敵人 HP 歸零、有抽取器才詢問、選擇抽取器與放棄時原流程退場。戰鬥詢問只保留「進行提取／不要提取」；確認進行後才切換全螢幕巨型七連彈巢選擇層。完整正圓彈巢放在發射底框後方並放大到約舞台高度 130%，圓心移至左側畫面外；超出舞台的部分直接裁掉，舞台內未被前景底框遮住的巨大圓盤仍會顯示。前景底框以遮罩挖空原本的大圓深色內底，讓目前選中的孔位透過金屬圓框顯示。滑鼠滾輪、方向鍵或平板上下滑動會以每次 `360 / 7` 旋轉；只有一種可用抽取器時七格相同，兩種時交叉，三種以上依現有順序循環填滿。孔位中的七種抽取器會裁掉素材透明畫布外緣的低 Alpha 青色殘影，標準與速度型會依原本橫向圖旋轉為尖端朝上，所有抽取器在彈巢轉動時維持直立。確認抽取器後依序完成 8～12 點 OSU 式掃描、左右鎖針穩定與封存雙環重合，並將三個階段各換算成一次加成評價；SS／SSS 保留成功率階級，但操作難度封頂使用 S 的 12 點與三階段時序。敵人卡不再為抽取模式放大，直接沿用正式戰鬥的原座標及 348～376 px 正方形尺寸；正式接入時必須沿用既有 `#enemyCard`，不得重建角色卡，以保留 `cosmeticFrameId`／`enemyCosmeticFrameId` 產生的外觀框圖層。三段完成後，抽取器固定留在新版左圓右軌底框的圓槽內，尖端先朝上，再以同一軸心順時針旋轉 90 度朝右鎖定。底框使用 1672×941 RGBA 真透明 WebP，只載入一次；框內光束位於原圖下方並從素材本身的透明軌道槽透出，中央青線、金屬扣件及發射口自然保留在光束上方。框外光束由圖片外緣轉向敵人，整組底框位於框外光束上方，不覆蓋發射口圖片。七種抽取器各有對應素材主色的光束、命中環與成功樣本色，兩段發射光在判定前維持全亮，失敗破裂統一轉紅。命中後以三次封存脈衝等待約 8 秒完整演出，再依成功回收或失敗掙脫顯示最終成功率與結果，可在結算重播兩種演出。暫以既有封存雙環代替尚未收件的新 OSU 命中圈，只供手感與接點確認，不讀寫正式狀態或 Socket.IO。 |
| `public/board_york_clue_puzzle_demo.html` | 約克十三張線索排牌的獨立單人可玩示範頁；每次重開以新隨機種子生成簡單、普通、困難三套互不相同的 1～13 排列題，三種難度依序減少精確座標、增加左右／相鄰／間隔等關係線索，並由內建回溯解題器確認每套都只有唯一答案。點第一張牌會發光進入待交換，再點第二張才交換；十三個位置各有可重複切換的鎖定／解鎖按鈕，鎖定位置不受交換、拖曳、左右移動或重新洗牌影響。另支援回復初始排列與確認解碼，畫面不提供自動排入正解。只供玩法與排版確認，不讀寫正式存檔、`localStorage`、`BOARD_GAME_STATE` 或 Socket.IO，也未接入正式蛋頭島流程。 |
| `public/board_york_clue_puzzle_formal_demo.html` | 約克十三張線索的正式全螢幕內嵌客戶端兼獨立回歸頁；使用固定正式素材呈現三難度、上方 13 個無數字等比例槽、下方單一待放區、點選／拖曳、交換、收回、鎖定、洗牌、重設與結果。成功頁的解碼器圓盤、個人升級、世界座標、名刀掉落率及返回按鈕均依 1672×941 結果底圖的固定框位對齊；980px 以下切換為可捲動單欄版。正式模式透過帶 channel 的同源 `postMessage` 把答案交回父頁權威驗證，不自行寫入 `gameState`、localStorage 或 Socket.IO；不帶 `embed=1` 時仍可單獨做畫面與互動檢查。 |
| `public/js/board_york_clue_puzzle.js` | 瀏覽器與 Node 共用的十三牌純產生器／解題審計模組；目前 V3 沿用原始示範頁的鄰近關係樹敘述，每張牌以最多四格內的已連接牌建立關係，再依難度混合精確距離、相鄰、左右、間隔、端點與奇偶位置線索。簡單與普通固定至少保留一條「由左數第幾張」座標錨點，只有困難可全部弱化為端點／奇偶／關係線索；相差一格統一寫「緊鄰」，較遠的方向距離直接寫明中間隔幾張。同時保留三難度穩定種子、唯一解回溯、結構檢查，以及名刀「日蝕」10%／20%／30%／40% 階級掉落率與嚴格小於邊界判定。 |
| `scripts/york_clue_puzzle_qa.js` | 批次驗證穩定種子、三難度答案互異、唯一解、鄰近關係距離、各難度最低關係線索數及日蝕掉落邊界；預設跑 1,000 組局種 × 3 難度。 |
| `scripts/york_clue_puzzle_demo_capture.js` | 使用 bundled Playwright 操作正式排牌頁，驗證 13 張牌／13 條線索、交換、鎖位洗牌、重設、錯誤提示、三難度選擇、成功結果、文字溢出、卡槽中心與結果底圖框位對位，並輸出桌機、平板、手機直向及手機橫向截圖。 |
| `scripts/york_clue_puzzle_formal_integration_qa.js` | 以正式 `board_game.html` 驗證全螢幕 UI 完成、T1→T2→T3／跨階／困難先解／禁止重解、錯誤答案、CPU 二階、日蝕掉落與戰鬥效果、存讀刪、舊存檔正規化，以及 Socket.IO 雙視窗快照收斂與觀看方唯讀。 |
| `public/images/board/lineage_extraction_ui/lineage_extractor_cylinder_7_slot.webp` | 血統因子抽取器巨型七連彈巢正式候選圖；1536×1536 RGBA 真透明完整正圓，包含七個等距孔位、中央航海軸心與完整金屬圓盤，不含抽取器、文字或固定指針。隔離示範會在程式中放大、裁出前景圓框可見區並動態填入玩家可用的抽取器。 |
| `public/images/board/lineage_extraction_ui/extractor_cylinder/incoming/` | 血統因子抽取器七連巨型左輪彈巢素材收件區；`LINEAGE_EXTRACTOR_CYLINDER_PROMPT.md` 保存 1536×1536 RGBA 真透明完整正圓彈巢的生成規格。已驗收的 WebP 已移到上一列固定路徑，收件區目前只保留提示詞，不作為執行時素材來源。 |

補充（2026-07-29）：`public/js/board_game.js` 的競技場對手快照目前固定為 Lv.99、六項修行滿值、戰鬥記憶 Lv.3、SSS 突破與最高型態；勝利會以原始 `sourceCardId` 建立 SSS 血統抽取機會。研究所培育時由同檔案明確重置成 Lv.1、零修行、記憶 0、S 階與基礎未進化型態。

補充（2026-07-29，競技場抽取續行）：`public/js/board_game.js` 會把 `isArenaBattle`／`islandKind === "arena"` 視為有效抽取來源，避免舊快照的研究所旗標時序讓勝利抽取消失；`public/js/board_lineage_extraction.js` 對 `unavailable` 不再直接關閉，而會在正式 `board_battle.html` 圖片式雙面板顯示無抽取器原因與「繼續競技場結算」。

## 角色、道具、任務

| 檔案 | 功能 |
| --- | --- |
| `public/js/board_cards.js` | 角色卡、職能、能力、招式、進化型態、角色資料索引；玩家與進化型態的戰鬥 portrait 同時提供我方站位 `hitPlayerSide` 與敵方站位 `hitEnemySide`。另輸出 `BoardMoveDamageClass`，以穩定招式 id／名稱解析物攻、特攻或非傷害技能，並產生 `(特)` 顯示名稱。 |
| `public/js/board_items.js` | 道具、分類、商店、事件池、掉落池、掉落率、四皇對策攜帶道具，標準／精密／力、技、速共鳴／能力者／皇級七種 `lineage_extractor_*` 正式資料、成功率參數、交易底價與 99 上限、SS→SSS 消耗且不可交易的 `perfect_lineage_core`，以及第 120 話永久、不可消耗／交易的 `dawn_paw_route_pass` 重要道具資料。 |
| `public/js/board_missions.js` | 一般任務分級／清單／goal、全破後五件抽取器研究委託，以及 12 章 120 話 `BOARD_MAIN_MISSIONS` 的順序、獨立條件、貝里、懸賞、分段調整後基礎 EXP 與道具獎勵。 |
| `character_skill_review_list.txt` | 角色 / 進化技能審閱用固定欄寬文字清單；「取得」欄會區分初始、覺醒直換、沿用與 Lv.xx 升級學習；不是主程式資料來源，正式資料仍以 `board_cards.js` 為準。 |
| `mission_tasks_edit_list.tsv` | 任務編輯或整理用清單；目前主程式資料來源仍是 `board_missions.js`。 |

## 戰鬥

| 檔案 | 功能 |
| --- | --- |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_battle.html`（共鬥救援 V144） | 一般共鬥的跨玩家戰鬥道具、指定玩家全隊治療、每玩家道具使用上限、兩次自己的待救援回合、自救／隊友救援、CPU 自救、交棒與 `pendingBattle` 保存；正式頁顯示待救援圖片面板、共鬥目標、頭像狀態，以及一般共鬥／司法島共用的個人傷害、承傷、治療、行動、道具、救援與獎勵卡。技能不跨玩家，未新增 localStorage key 或 Socket.IO event。 |
| `public/js/board_lineage_extraction.js`、`public/css/board_lineage_extraction.css`（共鬥等待 V144） | 每位參戰者私人抽取完成後的共鬥等待狀態頁；沿用正式抽取圖片框顯示玩家頭像、等待決定、抽取中、成功、失敗、放棄或無抽取器，並在尚未全部結束時以「查看共鬥等待狀態」取代誤導性的直接結算按鈕。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`public/js/board_lineage_extraction.js`、`public/css/board_lineage_extraction.css`（窄版置中 V145） | 正式戰鬥頁的 1024×576 邏輯畫布縮放與置中、手機直向橫向提示、平板直向完整畫面、待救援文字換行、共鬥全隊道具名稱去重，以及平板直向血統因子等待卡的兩欄捲動排版。只改前端顯示，不改戰鬥或同步資料。 |
| `public/board_battle.html`、`public/js/board_battle.js`（多人結算五列卡 V148） | 一般共鬥與司法島多人結果卡改用名稱加四列戰績的專用表格底圖；每列 HTML 文字固定對齊一格。單人四張獎勵卡仍用原戰鬥指令按鈕框。 |
| `public/js/board_game.js`、`public/board_battle.html`、`public/js/board_battle.js`、`scripts/judge_clone_intercept_qa.js`、`scripts/sanji_raid_suit_display_timing_qa.js`（整隊攔截／隱形黑時序 V195） | 複製兵平時不建立圖片，攻擊開始時依剩餘數量一次排出完整未裁切的反向護衛線，再依各段 `judgeCloneBlocks` 逐隻打飛；權威傷害與生產規則不變。香吉士的主卡在戰鬥服變身動畫清除前維持新世界原圖，動畫結束才顯示隱形黑。正式 query 與內嵌 iframe 快取版本為 `20260813-guard-squad-sanji-timing-v35`。 |
| `public/js/board_game.js`、`public/board_battle.html`、`public/js/board_battle.js`、`scripts/battle_opening_passive_hp_qa.js`、`scripts/battle_impact_order_qa.js`、`scripts/battle_prebattle_intro_qa.js`（開場對話／被動純演出／一般攻擊時序 V198） | CPU 不再略過 `prebattleIntro`，須等 iframe 播完雙方台詞才選招；正式 iframe 跳過舊 modal 重複行動動畫。開場能力下降被動可使用攻擊姿勢，但事件固定傷害 0，敵人不切受擊圖、不跳傷害與不扣 HP；真正命中後才更新受擊與顯示 HP。正式 query 為 `20260813-opening-passive-cosmetic-attack-v38`。 |
| `public/js/board_battle.js`、`public/css/board_lineage_extraction.css`、`scripts/lineage_extraction_enemy_visibility_qa.js`（血統抽取敵方卡恢復 V199） | 開啟抽取 scope 時取消敵方 KO 退場計時器與隱藏標記、清除受擊／擊倒 class，恢復原敵方正常圖；伽治複製兵護衛層同時清空。CSS 在抽取模式強制敵方卡及 portrait 可見，防止較慢的擊倒 callback 再次淡出。十三 Boss 13／13、正式圖鑑 109／109、伽治桌機／932×430 均通過；正式 query 為 `20260813-lineage-enemy-restore-v39`。 |
| `public/css/board_lineage_extraction.css`、`public/board_battle.html`、`public/js/board_game.js`、`scripts/lineage_extraction_enemy_visibility_qa.js`（抽取器選擇頁敵方卡層級 V200） | 七連彈巢選擇／小遊戲使用的研究艙根層為 140；抽取操作模式把原敵方卡由 100 提升至 160，使外觀框與人物圖真正顯示在背景上方。QA 會按進選擇頁並用 `elementFromPoint()` 檢查遮擋；伽治 1600×900／932×430 均通過。正式 query 為 `20260813-lineage-operation-enemy-layer-v40`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/egghead_map_position_qa.js`（蛋頭島原地圖斜向五格航路 V201） | `ensurePostgameWorldLayout()` 每次以目前正式底圖尺寸重建全破後地圖，修復舊快照中的 5692px 擴寬；蛋頭島仍保存原九候選錨點與既有 id，但在右側安全邊界依垂直空間向上／下斜接五格，不更動既有島嶼座標。正式主頁 query 為 `20260813-egghead-diagonal-base-map-v41`，戰鬥 iframe 未變。 |
| `public/board_battle.html` | 戰鬥 UI 頁面，包含角色 / 敵人 HUD、狀態圖示、角色進化外觀框與敵人外觀框動態圖層。十三島 Boss 的專屬圓形圖示可展開機制與複製兵／森林根系等目標；艾爾巴夫洛基則只使用一般戰鬥 HUD，不顯示冰雲圖示或 Ragnir 目標。巴雷特融合、泰佐洛一般替補、Tot Musica 雙世界、血統因子抽取與既有黑轉／傷害演出仍沿用原流程。 |
| `public/js/board_battle.js` | 戰鬥頁互動、顯示、命令橋接，會依主遊戲戰鬥 view 顯示玩家與敵方外觀框、各式戰鬥特效、對話、HUD、面板與瀕死淡出；正式 `hit` 狀態依本場 `player`／`enemy` 站位選擇 `hitPlayerSide`／`hitEnemySide`，舊快照則回退原 `hit`。換人與道具目標會使用 view 內保存的原始船員索引，因此競技場只顯示所選兩人時仍能把正確索引送回主遊戲。十三島 Boss 的專屬 view 在此渲染可點擊的 HUD 圖示，只有展開時才建立數值、船員圖、六孔、節點、階段與目標按鈕；巴雷特的徽章與六張孔位卡會依 view 即時渲染六件攜帶物、骰點、頭／胸／左右手／左右腳、效果及破壞狀態，開場事件另建立六張臨時船員卡、道具飛行、逐件效果與九尾幻面專用特效。強制換人與 Tot Musica 雙世界操作仍橋接回 `board_game.js`。也把正式血統抽取的開始／完成／放棄命令橋接回主遊戲。共鬥參戰者可操作自己的私人抽取，觀看方不可操作；收到 iframe 更新時優先重讀主遊戲最新 battle view，避免較舊快照把彈巢選擇畫面切回詢問頁。 |
| `public/css/board_lineage_extraction.css` | 正式戰後血統因子抽取樣式：詢問／等待／結果在原戰鬥背景使用示範頁同款下方圖片式雙面板；進行後切換左側半圓巨型七連彈巢／發射底框、目標／COMBO／MISS 三格狀態、框內縮圈／滿框鎖針／滿框封存雙環、敵人框中央判定、框內與框外光束、三次脈衝及成功回收／失敗掙脫。彈巢孔位與確認圓槽不另疊圓形光暈，框外光束以高於敵人卡的舞台圖層顯示；結果版壓縮四項判定行高並隱藏重複大標題，確保「繼續戰鬥結算」不被固定框裁掉。1024×576 舞台在桌機、平板與手機依可視區等比縮放。 |
| `public/js/board_lineage_extraction.js` | 正式戰後抽取前端控制器；只處理畫面與輸入，依主遊戲 view 切換原戰鬥雙面板詢問、使用實際經過時間的七孔慣性旋轉與即時吸附、鎖定、三階段 Perfect／Good／Miss、約八秒完整演出及原戰鬥雙面板結果；第一階段同步目標／COMBO／MISS，第二、三階段明確等待開始並循環到玩家按下。SS／SSS 操作難度以 S 為上限，並與隔離示範頁共用 `pointerdown` 判定、30ms 第一階段緩衝及相同目標／轉場節奏。演出時會把框外光束提升到戰鬥舞台，並把所選抽取器色彩直接套到已移入敵人角色框的命中環與封存指示；正式成功／失敗判定後提供可立即前進的結果按鈕，結果頁透過 `dismiss` callback 要求 `board_battle.js` 切回原戰鬥結果。抽取器扣除、正式隨機判定及完整因子發放仍由 `board_game.js` 權威處理。 |
| `public/board_battle_frame_test.html` | 正式戰鬥頁外觀框測試入口；按角色進化框、推進城麥哲倫框、四皇黑鬍子 / 大媽 / 凱多 / 紅髮框、四皇全倒框、空白王座框或 11 組敵人框，會寫入可操作的臨時 `onepiece-board-battle-snapshot-v1`，再開啟正式 `board_battle.html` 預覽；角色框顯示在左側玩家卡，敵人框顯示在右側敵人卡，也可檢查攻擊 / 夥伴 / 道具 / 逃跑操作列。索瑪茲與麒麟格姆已加入敵人框測試入口。只用於視覺測試，不讀寫主遊戲存檔或 Socket.IO 同步。 |
| `public/board_black_turn_demo.html` | 伊姆黑轉支配演出本機示範頁；伊姆敵方卡片初始會顯示同款惡魔化配件，包含左翼、右翼、方框、紅眼與名牌，並與被黑轉角色停格共用微調面板座標；抽取路徑是正式戰鬥頁的基準版本，使用 `translate3d(...)` 位移降低卡頓，並從 12% 到 35% 一路等速滑到伊姆整張卡中心後方，中途 30% 只作為同一直線上的計算點，不再煞車。80% 側面時切 angry / 惡魔化，80.01% 從另一側回正，避免像翻一半又翻回來。惡魔化名牌保留 `demon_nameplate.webp` 原圖，但不顯示「黑轉・角色名」文字。基準播放時間為 8400ms，速度選單可再調整倍率。可切換被支配目標、速度、背景、自動循環與重播，並預覽黑轉完成後的惡魔化 UI 配件疊加；下方可微調左翼、右翼、方框、紅眼、名牌等裝飾圖層與角色本體濾鏡後輸出 JSON；角影素材保留但目前不顯示也不輸出；僅用於視覺測試，不讀寫正式 `gameState` / `battleState` 或 Socket.IO 同步。 |
| `public/board_nika_frame_demo.html` | 五檔・尼卡框本機示範頁；沿用黑轉示範頁的方形 `combat-card` 戰鬥卡預覽方式，使用 `luffy_gear_fifth` 五種戰鬥半身圖並套用 `public/images/board/battle/nika_frame/` 內的日光、左右白煙與主方框實際圖片圖層；可切換背景與卡片大小，微調各圖層 X / Y / W / H / opacity / strength / z / blend 與角色圖濾鏡，並輸出含素材路徑的 JSON；名牌底圖與雲冠已移除但角色名字文字保留，頁面僅用於視覺測試，不讀寫正式 `gameState` / `battleState` 或 Socket.IO 同步。 |
| `public/board_cosmetic_frame_demo.html` | 通用角色外觀框本機示範頁；沿用五檔框示範頁的方形 `combat-card`、角色半身圖與背景切換方式，目前可切換 `3D2Y 框`、`黃金電話蟲框`、角色進化框、推進城・毒龍框、四皇框、四皇全倒框、空白王座框與 11 組敵人框；可切換多種戰鬥半身圖 / 表情，每組外觀框可有不同圖層數並輸出 X / Y / W / H / opacity / strength / z / blend / rotate / flip、角色圖濾鏡、敵人 portrait basePath、是否顯示普通底框與目前預覽角色 JSON；此示範頁本身不讀寫正式 `gameState` / `battleState` 或 Socket.IO 同步。 |
| `public/board_戰鬥特效檢查.html` | 技能、狀態圖示、命中特效與音效檢查 / 本地覆寫 / JSON 匯出工具。 |
| `public/js/battle_hit_effect_settings.js` | 命中特效、特效圖片 / SFX 設定。 |
| `public/js/battle_sfx_catalog.js` | 戰鬥音效 catalog。 |
| `public/js/onepiece_prebattle_lines.js` | 戰鬥前角色 / 敵人進場對話的正式資料。 |

## BGM

| 檔案 | 功能 |
| --- | --- |
| `public/js/bgm_metadata.js` | 56 首正式場景 OST 的穩定 id、檔名、情緒／場景標籤，以及 V407 的 `cueInSec`、`cueOutSec`、`gainDb` 播放校準。 |
| `public/js/choose_bgm.js` | 依場景標籤與有序 `preferredBgmIds` 選曲；保留目前仍適合的歌曲，不因「避免重複」而強制立即換曲。 |
| `public/js/bgm_manager.js` | 父頁共用的 BGM 播放導演，路徑指向 `audio/board_game/bgm_new/`；負責延後／保留、最新請求、安全交叉淡化、cue 點淡出／淡入循環、音量、鎖定與巢狀 audio focus。 |
| `public/js/board_game.js` | 地圖、島嶼、服務設施、海獸、普通戰、Boss、勝利、推進城、Marineford 與長篇劇情的正式 BGM 場景路由。 |
| `public/js/board_battle.js`、`public/board_marineford.html` | 卡塔庫栗見聞色與 Marineford 霸王色等有聲演出的 BGM audio focus／恢復生命週期。 |
| `public/audio/board_game/bgm/` | 20 首主題曲保留庫，不作 V407 頻繁場景自動切換來源。 |
| `public/audio/board_game/bgm_new/` | 56 首正式場景 OST；按需要載入，不在開局一次預載約 262.33 MiB。 |
| `public/audio/board_game/audio-analysis.md` | 音樂／音效庫存、OST cue 與音量政策、主要場景對照及素材授權注意事項。 |
| `scripts/board_bgm_continuity_qa.js` | 純 Node 的 56 首資產、選曲、延後取消、播放失敗、同曲、cue loop、focus 與 Board 接線回歸。 |

## 特殊區域

| 檔案 | 功能 |
| --- | --- |
| `public/board_impel_down.html` | 推進城 UI 頁面。 |
| `public/js/board_impel_down.js` | 推進城頁面邏輯與主遊戲命令橋接。 |
| `public/board_marineford.html` | Marineford / 頂上戰爭篇相關頁面，包含處刑台倒數、右上救援骰、抽處刑台角色、白鬍子支援與點擊目前敵人卡片接續流程 / Boss 戰入口 UI。 |
| `public/board_water_seven.html` | Water Seven 船隻改造相關頁面。 |

## 素材資料夾

| 路徑 | 功能 |
| --- | --- |
| `public/fonts/board/battom-glory.otf` | 正式戰鬥骰數字使用的 Battom Glory Blackletter 字體，由 `public/board_battle.html` 透過 `@font-face` 載入；部署網站時必須隨靜態檔案一起提供。字體檔標示 All Rights Reserved，公開網站或封裝遊戲前須取得相符的 Web Font／App/Game 授權。 |
| `public/images/board/` | Board 遊戲圖片集中目錄；正式 Board 頁面與 Board JS 皆應引用 `images/board/...`，避免與舊卡牌遊戲圖片混在 `public/images/` 根層。 |
| `public/images/board/backgrounds/` | Board 大廳與地圖背景，例如 `board_bg_start.webp`、`board_bg_map_main.webp`。 |
| `public/images/board/avatars/` | Board 玩家 / CPU 頭像複製目錄；舊卡牌頁面仍保留使用 `public/images/avatars/`。 |
| `public/images/board/battle/` | 戰鬥敵人、角色 portrait、進化 portrait、狀態圖示、特效。 |
| `public/images/board/battle/opposite_hit_incoming/` | 相反方向受擊圖的中央暫存／收件區；149 張候選均已逐張並排驗證並移入正式角色資料夾，目前無殘留檔案。正式戰鬥不直接引用此目錄，只引用移入正式資料夾的新圖。 |
| `public/images/board/battle/black_turn/` | 伊姆黑轉支配 / 惡魔化 UI 配件圖，包含 `demon_card_frame.webp`、`demon_inner_aura.webp`、`demon_horns_shadow.webp`、`demon_wings_shadow.webp`、`demon_wing_left_shadow.webp`、`demon_wing_right_shadow.webp`、`demon_eye_glow.webp`、`demon_nameplate.webp`；黑轉示範頁與正式戰鬥頁目前使用框、拆分後的左右翅膀、紅眼光與名字牌，`demon_horns_shadow.webp`、`demon_wings_shadow.webp` 與 `demon_inner_aura.webp` 保留但不套用。 |
| `public/images/board/battle/nika_frame/` | 五檔・尼卡角色框 UI 配件圖，包含 `nika_card_frame.webp`、`nika_cloud_crown.webp`、`nika_sun_glow.webp`、`nika_cloud_left.webp`、`nika_cloud_right.webp`、`nika_nameplate.webp`；正式戰鬥頁與 `public/board_nika_frame_demo.html` 目前套用日光、左右白煙與主方框，`nika_cloud_crown.webp`、`nika_nameplate.webp` 保留但不套用。 |
| `public/images/board/battle/cosmetic_frames/` | 通用角色外觀框 UI 配件圖；目前包含已接正式戰鬥頁與主遊戲選框 / 解鎖流程的 `three_d_two_y/`、`golden_den_den/`、`zoro_new_world/`、`sanji_new_world/`、`nami_new_world/`、`sogeking/`、`law_new_world/`、`carrot_moon_lion/`、`impel_down_magellan/`、`yonko_blackbeard/`、`yonko_bigmom/`、`yonko_kaido/`、`yonko_shanks/`、`luffy_gear_fourth/`、`usopp_new_world/`、`chopper_new_world/`、`robin_new_world/`、`brook_soul_king/`、`franky_shogun/`、`yonko_all_clear/`、`final_imu/`、`rocks_conqueror/`。`rocks_conqueror/frame.webp` 是第一次擊敗洛克斯取得的「神之谷霸王框」，中央透明肖像窗、黑毛皮、金釘腰封、蛋頭島科技角件與黑紅霸王色閃電已實際疊圖驗證。另有已接入示範頁與正式戰鬥頁測試入口、但尚未接主遊戲船員詳情 / 解鎖流程的 `luffy_gear_second/`、`zoro_enies_lobby/`、`smoker_new_world/`、`kid_new_world/`、`koby_colonel/`、`kuzan_tenth_captain/`、`rayleigh_young/`、`whitebeard_newgate/`、`mihawk_new_world/`、`roger_young/`、`buggy_yonko/`、`crocodile_new_world/`。角色進化框只會出現在對應進化形態的船員詳情外觀框清單中，通用成就框由玩家解鎖後逐一選用，並由 `public/js/board_battle.js` 依 `cosmeticFrameId` 動態載入。 |
| `public/images/board/battle/enemy_frames/` | 敵人外觀框素材目錄；既有 `enemy_*` 多圖層框保留 `frame.webp`、`left_part.webp`、`right_part.webp`、`aura.webp`。新增十三個 `postgame_*` 目錄，各保存正式透明 `frame.webp` 與 `incoming/frame_chroma_v1.png` 色鍵來源；`POSTGAME_BOSS_FRAME_PROMPTS.md` 保存四皇參考、十三組完整提示詞與去背參數。主遊戲依敵人 key 自動套框，不改掉落、玩家解鎖或存檔欄位。 |
| `public/images/board/battle/portraits/placeholder/normal.webp` | 角色或進化缺圖時使用的黑影占位圖。 |
| `public/images/board/battle/portraits/`、`public/images/board/battle/portraits/evolutions/` | 玩家與進化角色戰鬥 portrait 資料夾；合格角色除原六狀態外具有 `hit_enemy.webp`，供該角色站在正式敵方側時受擊使用；兩層各自的 `README.md` 記錄命名規則。 |
| `public/images/board/battle/portraits/evolutions/sanji_stealth_black/` | 新世界香吉士裝備傑爾馬66戰鬥服後使用的隱形黑戰鬥圖；固定包含 `normal.webp`、`angry.webp`、`hit.webp`、`hit_enemy.webp`、`morale.webp`、`weak.webp`、`dizzy.webp` 七張狀態圖，以及光學迷彩 MISS 演出用的 `stealth.webp`，八張皆為 1086×1448 RGB WebP。變身後平時與迷彩待命都顯示 normal；只有迷彩實際令敵方攻擊落空時短暫顯示 stealth。 |
| `public/images/board/battle/enemies/` | 敵人戰鬥 portrait 資料夾；合格敵人除原六狀態外具有 `hit_player.webp`，供敵人血統培育角色站在正式玩家側時受擊使用；`README.md` 記錄命名規則。 |
| `public/images/board/battle/enemies/yonko_kaido_phase2/` | 凱多第二型態七張正式敵方戰鬥圖：`normal.webp`、`angry.webp`、`hit.webp`、`hit_player.webp`、`morale.webp`、`weak.webp`、`dizzy.webp`；進入第二條血後由 battle view 整組使用。 |
| `public/images/board/battle/enemies/postgame_*/` | 第 9 階段十三名無風帶孤島 Boss 的正式直式戰鬥立繪；每個目錄固定包含 `normal.webp`、`angry.webp`、`hit.webp`、`hit_player.webp`、`morale.webp`、`weak.webp`、`dizzy.webp` 七張。截至 2026-07-31，十三名共 91 張均為 1024×1536 獨立 WebP，逐目錄皆為 `UniqueHashes=7`；整組統一為頭肩放大、腰帶／上臀截斷的大半身構圖，不顯示大腿、膝蓋、鞋或接近全身的站姿。 |
| `public/images/board/battle/postgame_mechanics/` | 十三島 Boss 點擊專屬狀態圖示後使用的共用精簡資料框底圖；不再作為常駐大型面板。 |
| `public/images/board/battle/postgame_mechanics/lucci_six_powers/` | 覺醒路基六式正式透明水墨圖：`soru.webp`／`tekkai.webp`／`kamie.webp`／`geppo.webp`／`shigan.webp`／`rankyaku.webp`，均為 1254×1254 WebP；`incoming/README.md` 保留收件檔名與安全範圍，正式頁不引用 `incoming/`。 |
| `public/images/board/battle/postgame_mechanics/lucci_rokuogan/` | 覺醒路基六王銃正式必殺技素材：`rokuogan_cast.webp` 為全黑蓄力／前衝圖，`rokuogan_impact.webp` 為透明命中衝擊圖，兩張均為 1254×1254 WebP；`incoming/README.md` 保留收件規格，正式頁不引用 `incoming/`。 |
| `public/audio/board_game/sfx/postgame_boss/lucci_rokuogan/` | 覺醒路基六王銃正式語音：`lucci_rokuogan_call.mp3` 為全黑浮現時喊招，`lucci_rokuogan_hit.mp3` 為真正接觸時命中語音；`incoming/README.md` 保留收件與格式規格，正式頁不引用 `incoming/`。 |
| `public/images/board/battle_coop_ui/` | 正式共鬥視角切換素材；`coop_view_switch_tab_frame.webp` 是玩家 HUD 下緣分頁與展開選單共用的透明海賊 RPG 框。`COOP_VIEW_SWITCH_ASSET_PROMPT.md` 保存 ImageGen 完整提示詞、參考圖與後製方式；`incoming/` 只保留來源／去背中繼檔，正式頁不直接引用。 |
| `public/images/board/battle_result_ui/` | 正式多人戰鬥結算素材；`battle_result_player_card_frame.webp` 是「玩家名稱＋四列戰績」透明五列卡，`BATTLE_RESULT_PLAYER_CARD_PROMPT.md` 保存 ImageGen 完整提示詞、參考與色鍵去背方式，`incoming/` 保留生成來源。 |
| `public/images/board/battle/postgame_mechanic_icons/` | 十三島 Boss 正式 512×512 WebP 專屬狀態徽章；戰鬥 HUD、點擊資料框與巴雷特融合演出共用。巴雷特正式使用 `postgame_douglas_bullet_super_fusion_v2.webp`，依電影畫面呈現黑色殘骸巨人、兩根直立兔耳狀頭角與紅眼；六個孔位由 UI 即時疊圖，不畫死在底圖。生成規格、完整提示詞與 `incoming/` 原始 PNG 記於同目錄 `POSTGAME_BOSS_MECHANIC_ICON_PROMPTS.md`。 |
| `public/images/board/battle/postgame_mechanic_effects/judge_clone_guard/` | 伽治複製兵圖片人牆素材。`judge_clone_guard.webp` 是正式 1023×1537 RGBA 單兵圖，執行期重複排列；`incoming/` 保留 ImageGen 洋紅背景來源，`JUDGE_CLONE_GUARD_PROMPT.md` 保存參考圖、完整提示詞與去背參數。 |
| `public/images/board/battle/enemies/postgame_saga/fused_normal.webp`、`postgame_zephyr/black_arm_normal.webp`、`postgame_tot_musica/movement_*_normal.webp`、`postgame_douglas_bullet/fusion_normal.webp`、`postgame_loki/dragon_normal.webp` | 專屬規則階段素材與歷史稿：七星劍融合、澤法黑腕拳戰及 Tot Musica 三樂章仍由正式戰鬥使用；巴雷特 `fusion_normal.webp` 與洛基 `dragon_normal.webp` 只保留歷史來源，正式頁不再引用。洛基全程使用同目錄一般半身狀態圖。 |
| `public/images/board/battle/enemies/postgame_*/incoming/` | 十三名 Boss 的 ImageGen 原始 PNG 收件與保留區；正式頁只引用上一層 WebP，不能直接引用 `incoming/`。2026-07-30 V2 為 `{state}_imagegen_v2.png`，2026-07-31 八名原作校正版 V3 為 `{state}_reference_redraw_v3.png`；十三名七張大半身 V4 為 `{state}_halfbody_v4.png`。卡塔庫栗依使用者指定反邊的玩家側受擊來源另存 `hit_player_halfbody_v5.png`。V2～V5 與使用者參考圖均保留。 |
| `docs/POSTGAME_BOSS_BATTLE_PORTRAIT_PROGRESS.md` | 十三島 Boss 戰鬥立繪的完成與驗收紀錄；記錄 13 名各七張大半身圖、固定狀態命名、人物與裁切限制、V2～V4 來源、尺寸／雜湊與 91 張 HTTP 載入結果。 |
| `public/images/board/battle/enemies/postgame_rocks/` | 第 10 階段洛克斯正式七張 1024×1536 大半身 WebP；依目錄內四張人物參考與武器設計圖固定白冰藍爆髮、中央黑髮束、長尖鼻、跨眼傷疤、黑鬍、金耳環、黑毛披風、毛邊金釘腰封、兩臂兩手，以及單一細長銀灰刀身／小型黃銅 D 形護手／深紫握柄彎刀。七態包含左右相反受擊、日蝕士氣、雙手同柄虛弱及螺旋眼扶額暈眩；`incoming/` 保留 V2 舊來源、`{state}_state_clear_weapon_v3.png`、`weapon_reference_zoom_v3.png` 與最新版 `ROCKS_BATTLE_PORTRAITS_PROMPT.md`。 |
| `public/images/board/characters/`、`public/images/board/enemies/` | 舊版角色 / 敵人 fallback 路徑保留分類，目前主流程主要使用 `board/battle/portraits` 與 `board/battle/enemies`。 |
| `public/images/board/islands/` | 島嶼圖片，包含地圖用 `elbaph_island.webp` 艾爾巴夫正式島圖。 |
| `public/images/board/decorations/` | 地圖裝飾圖，例如海獸與礁岩。 |
| `public/images/board/items/` | 道具圖片。 |
| `public/images/board/postgame_clue_puzzle_ui/` | 約克十三牌 V2 正式執行素材：1920×1080 背景、V6 十三槽主框、一至三階解碼器、三難度框、鎖定／解鎖、主要／次要按鈕與結果框；固定正式檔名由內嵌排牌頁引用。`incoming/` 只保留首版、V2～V6 source／Alpha／preview、完整提示詞及 QA 截圖，不作為執行時路徑。 |
| `public/images/board/items/postgame_boss_relics/` | 14 件全破後 Boss 攜帶物正式黑底 1:1 WebP，已由 `board_items.js` 正式資料引用；全部排除一般掉落池，前十三件由對應 Boss 固定 10% 結算，名刀「日蝕」由洛克斯按個人解碼器階級結算。`POSTGAME_BOSS_RELIC_IMAGE_PROMPTS.md` 保存逐張完整提示詞。 |
| `public/images/board/items/postgame_boss_relics/incoming/` | 14 件 Boss 攜帶物的 ImageGen 原始 PNG 與伽治已展開戰鬥服的淘汰稿；正式頁未引用此收件／來源目錄。 |
| `public/images/board/evolution/` | 進化素材圖片，例如被打穿的旗幟與 3D2Y 報紙。 |
| `public/images/board/game/sea_cards/backs/` | Board 專用海格事件二選一卡背圖片：金錢、天氣、寶藏、藥物與未知 / 遭遇。 |
| `public/images/board/game/sea_chests/` | Board 專用海格寶藏四選一寶箱圖片：黑影卡背、木、銅、銀、金、寶石寶箱。 |
| `public/images/board/story/backgrounds/` | Board 劇情背景圖，包含四皇據點與最終島銜接故事場景；四皇背景放在 `backgrounds/yonko/`，瑪麗喬亞革命軍支線背景放在 `backgrounds/mary_geoise/`。 |
| `public/images/board/story/speakers/` | Board 劇情共用半身圖，四皇劇情、艾爾巴夫 / 最終島劇情與瑪麗喬亞支線的 speaker portrait 都從這裡讀取。 |
| `public/images/board/story/opening/` | Board 正式開局序章素材目錄；包含 `opening_loguetown_execution_square.webp`、`opening_great_pirate_age_departure.webp`、`opening_great_pirate_age_clash.webp`、`opening_departure_port_dawn.webp`、`opening_crew_chart_table.webp` 五張背景，`roger_execution_calm.webp` / `roger_execution_smile.webp` 兩張人物圖，以及 `opening_role_battle.webp`、`opening_role_scout.webp`、`opening_role_mobility.webp`、`opening_role_support.webp` 四張職能徽記，由 `public/js/board_game.js` 的選角前序章正式引用。 |
| `public/images/board/draft_recruitment/` | 正式開局全螢幕轉盤選角素材目錄；包含 `draft_harbor_recruitment_bg.webp`、`draft_title_banner.webp`、`draft_order_compass_board.webp`、`draft_crew_slots_frame.webp`、`draft_destiny_wheel.webp`、`draft_destiny_pointer.webp`、`draft_destiny_wheel_pedestal.webp`、`draft_recruit_board_frame.webp`、`draft_character_card_frame.webp`、`draft_character_detail_frame.webp`、`draft_decor_left.webp`、`draft_decor_right.webp`、`draft_boarding_stamp.webp` 共 13 張，由正式 `board_game.html` / `board_game.js` 引用。 |
| `public/images/board/ship_command/` | 正式地圖船隻「船長指令盤」UI 素材；根層包含 `ship_command_panel_frame.webp`、`ship_command_primary_button_frame.webp` 與擲骰、背包、船員、技能、任務、船團、船隻資訊 7 張去背 WebP，由正式 `board_game.html` / `board_game.js` 引用。 |
| `public/images/board/ship_command/source/` | 船長指令盤的 9 張未去背 PNG 生成來源，僅供日後重新去背或調整，不是正式主流程引用檔。 |
| `public/images/board/ship_info_ui/` | 正式船隻資訊第二層全螢幕 UI 素材；`ship_info_panel_frame.webp` 為主框，`ship_info_slot_row_frame.webp`、`ship_info_upgrade_row_frame.webp`、`ship_info_item_row_frame.webp` 分別供孔位、永久升級與船材／船隻道具橫列使用，由正式 `openShipInfoModal()` 的四分頁介面引用。 |
| `public/images/board/move_learn_ui/` | 正式「學習技能／替換招式」全螢幕 UI 素材；`move_learn_panel_frame.webp` 由 `processNextPendingMoveLearn()` 在角色已滿 4 招、需要選擇替換招式時引用，左側顯示角色、中央顯示新招式資料、右側選擇既有招式，底部確認替換或先不學。 |
| `public/images/board/captain_selection_ui/` | 正式「選擇本回合船長」全螢幕 UI 素材；`captain_selection_panel_frame.webp` 是主框，`captain_selection_row_frame.webp` 是最多 4 名船員共用的橫列框，由正式 `openCaptainSelectionModal()` 引用。`incoming/` 僅保留作為後續素材收件區，正式頁不得直接引用。 |
| `public/images/board/fixed_step_ui/` | 正式「指定本回合步數」全螢幕 UI 素材；`fixed_step_panel_frame.webp` 由正式 `openFixedStepModal()` 引用，左側顯示指定步數券、持有數與說明，右側提供 1～6 六個步數選擇，底部保留使用提示與返回背包。`incoming/` 僅作後續素材收件，正式頁不得直接引用。 |
| `public/images/board/backpack_ui/` | 正式航海背包第二層 UI 素材；根層包含 `backpack_panel_frame.webp`、`backpack_category_tab_frame.webp`、`backpack_item_slot_frame.webp`、`backpack_primary_button_frame.webp`，由正式 `openBackpackModal()` 引用。 |
| `public/images/board/backpack_ui/lineage_factor_backpack_portrait_frame.webp` | 完整血統因子重要道具共用前景框；1254×1254 RGBA、外圍與中央圓孔透明。正式背包以純黑 1:1 底層、圓孔內角色頭像與本圖前景組成固定尺寸的三層圖示。 |
| `public/images/board/backpack_ui/incoming/` | 航海背包新增素材收件區；已驗收且與正式檔雜湊相同的 `lineage_factor_backpack_portrait_frame.webp` 收件副本已於 2026-08-19 清理，正式檔保留在上一層。正式頁不直接引用 `incoming/`。 |
| `public/images/board/backpack_ui/source/` | 背包第二層 UI 的 4 張白底 PNG 生成來源，僅供日後重新去背或調整，不是正式主流程引用檔。 |
| `public/images/board/backpack_target_ui/` | 正式「背包道具－選擇使用角色」全螢幕 UI 素材；`backpack_target_panel_frame.webp` 由正式 `openBackpackCrewTargetModal()` 共用，左側顯示道具，右側以 3×2 六個正圓頭像框同時顯示完整六名船員，支援治療、進化、修行、招式補學、被動強化與修行重置。`incoming/` 僅作後續素材收件，正式頁不得直接引用。 |
| `public/images/board/healing_quantity_ui/` | 正式「治療道具使用數量」圖片式介面素材；`healing_item_quantity_frame.webp` 由 `openBackpackHealingQuantityModal()` 引用，提供正圓道具孔、道具／角色 HP 資訊、加減數量、最多有效／預計回復及確認／返回框位。`incoming/` 僅供新素材收件，正式頁不得直接引用。 |
| `public/images/board/cpu_strategy_ui/` | 正式頁右上「CPU指令」全螢幕圖片式介面素材；`cpu_strategy_panel_frame.webp` 是 16:9 主框，`cpu_strategy_row_frame.webp` 是最多三名 CPU 共用的超寬橫列框，由正式 `openCpuStrategyModal()` 引用。`incoming/` 僅供後續素材收件，正式頁不得直接引用。 |
| `public/images/board/encounter_ui/` | 正式戰鬥前遭遇介面素材；`encounter_panel_frame.webp` 是普通敵人島、海格遭遇與同地點共鬥共用的 16:9 航海主框，`encounter_action_button_frame.webp` 是進入／繼續戰鬥、加入共鬥與海格共鬥略過按鈕的共用框，由正式 `openEnemyIslandModal()`、`openSeaEncounterEnemyPreview()`、`openCoopBattlePromptModal()` 引用。 |
| `public/images/board/encounter_ui/incoming/` | 戰鬥前遭遇介面後續素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/judicial_raid_ui/` | 正式司法島進入／參戰確認圖片式介面素材；`judicial_raid_panel_frame.webp` 為全畫面司法要塞主框，`judicial_raid_phase_frame.webp` 供斯潘達姆至羅布・路基六階段共用，`judicial_raid_participant_frame.webp` 供最多四名玩家的參戰資料共用，由正式 `openJudicialRaidModal()` 與觀看方唯讀介面引用。司法島圖、六名敵人圖及操作按鈕沿用既有正式素材。 |
| `public/images/board/judicial_raid_ui/incoming/` | 司法島進入／參戰確認介面的三張 WebP 素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/sea_train_ticket_ui/` | 正式海上列車黃金票目的地選擇圖片式介面素材；`sea_train_ticket_panel_frame.webp` 是黃金票主框，`sea_train_destination_card_frame.webp` 是標記站／水之七島共用目的地卡框，由正式 `openSeaTrainGoldenTicketModal()` 引用。黃金票道具圖、島嶼縮圖及底部按鈕沿用既有正式素材。 |
| `public/images/board/sea_train_ticket_ui/incoming/` | 海上列車黃金票目的地介面後續素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/map_info_ui/` | 正式地圖節點情報與顛倒山航線 UI 素材；`map_node_info_panel_frame.webp` 由 `inspectSeaTile()`／`inspectIsland()` 共用，`inversion_mountain_overview_frame.webp` 由 `openInversionMountainOverview()` 顯示固定五條航線、目的地與占用狀態。 |
| `public/images/board/map_info_ui/incoming/` | 地圖格子／島嶼情報與顛倒山航線 UI 後續素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/save_load_ui/` | 正式手動存檔／讀檔圖片式介面素材；`save_load_panel_frame.webp` 為所有存、讀、刪除與錯誤狀態共用主框，`save_record_card_frame.webp` 顯示本機／雲端存檔摘要，三張 `save_load_*_button_frame.webp` 分別供主要、次要與刪除操作使用。 |
| `public/images/board/save_load_ui/incoming/` | 手動存檔／讀檔圖片式介面後續素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/sea_event_ui/` | 正式海格事件二選一與一般事件揭曉／結果 UI 素材；`sea_event_choice_panel_frame.webp`、`sea_event_result_panel_frame.webp` 分別是雙卡選擇與單卡結果主框，`sea_event_card_money.webp`、`sea_event_card_weather.webp`、`sea_event_card_treasure.webp`、`sea_event_card_medicine.webp`、`sea_event_card_unknown.webp` 是 `SEA_CARD_BACK_IMAGE_MAP` 使用的五種新版直式事件卡。寶箱海格仍接既有四寶箱舞台，海格遭遇戰仍接既有遭遇提示。 |
| `public/images/board/sea_event_ui/incoming/` | 海格事件圖片式介面後續素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/hospital_ui/` | 正式醫院圖片式介面素材；`hospital_panel_frame.webp` 為全畫面醫療主框，`hospital_crew_status_card_frame.webp` 供最多六名船員共用，`hospital_primary_button_frame.webp`／`hospital_secondary_button_frame.webp` 分別供「全隊恢復」與「離開醫院」使用，由正式 `openHospitalModal()` 與觀看方唯讀醫院介面引用。 |
| `public/images/board/hospital_ui/incoming/` | 醫院圖片式介面的四張 WebP 素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/shop_ui/` | 正式商店圖片式 UI 素材；`shop_panel_frame.webp` 為 1672×941 商店主框，`shop_item_row_frame.webp` 為可重複的 1536×300 商品列框，`shop_quantity_confirm_frame.webp` 為 1536×1024 購買數量確認框。由正式 `openShopModal()`、`openShopQuantityModal()` 與觀看方唯讀商店介面引用。 |
| `public/images/board/shop_ui/incoming/` | 商店圖片式 UI 後續素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/tavern_ui/` | 正式酒館招募圖片式 UI 素材；`tavern_recruit_panel_frame.webp` 為主招募畫面，`tavern_candidate_row_frame.webp` 為候選船員橫列，`tavern_recruit_result_panel_frame.webp` 為招募結果／滿員替換共用主框，`tavern_replacement_card_frame.webp` 為六名現有船員替換卡。由正式 `openTavernModal()`、`openRecruitResultModal()` 與觀看方酒館介面引用。 |
| `public/images/board/tavern_ui/incoming/` | 酒館招募圖片式 UI 後續素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/island_decision_ui/` | 正式「剩餘步數是否留在島上」圖片式 UI 素材；`island_decision_panel_frame.webp` 為 1672×941 主選擇框，`island_decision_continue_button_frame.webp`／`island_decision_stay_button_frame.webp` 為兩張 1536×424 操作框，由正式 `openIslandDecision()` 引用。島嶼縮圖沿用 `public/images/board/islands/`。 |
| `public/images/board/island_decision_ui/incoming/` | 島嶼停留／繼續航行介面後續素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/crew_ui/` | 正式船員介面素材；根層包含 `crew_roster_panel_frame.webp`、`crew_member_row_frame.webp`、`crew_captain_emblem.webp`、`crew_detail_panel_frame.webp`、`crew_info_section_frame.webp`，由正式 `openCrewManagementModal()` 與 `openCharacterDetail()` 引用。 |
| `public/images/board/crew_ui/incoming/` | 船員介面改版素材的收件資料夾；目前已完成歸檔，保留供日後新增或調整素材時使用，不能直接由正式頁引用。 |
| `public/images/board/carry_item_ui/` | 正式攜帶物整備 UI 素材；根層 `carry_item_panel_frame.webp` 由 `openEquipBattleCarryModal()` 引用，左側透明窗顯示目前道具，右側清單完成裝備／更換，左下同一視窗完成卸下。 |
| `public/images/board/carry_item_ui/incoming/` | 攜帶物整備介面後續素材收件資料夾；生成圖須先在此檢查比例、透明範圍與框位，再固定命名歸檔，正式頁不得直接引用 `incoming/`。 |
| `public/images/board/cosmetic_frame_ui/` | 正式船員外觀框選擇與即時預覽 UI 素材；根層 `cosmetic_frame_panel_frame.webp` 由正式 `openCrewCosmeticFrameModal()` 引用，左側顯示角色套框效果，右側為可捲動框款清單，底部確認後才裝備。 |
| `public/images/board/cosmetic_frame_ui/incoming/` | 外觀框選擇介面後續素材收件資料夾；生成圖須先在此檢查比例、透明範圍與框位，再固定命名歸檔，正式頁不得直接引用 `incoming/`。 |
| `public/images/board/mission_journal_ui/` | 正式主線／一般任務日誌 UI 素材；根層 `mission_journal_panel_frame.webp`、`mission_journal_row_frame.webp` 與 S～E 六張 `mission_rank_*.webp` 圓形等級章由正式 `openMissionJournalModal()` 引用。左側第一列顯示目前主線，其後為一般任務；右側顯示選中任務的章節／等級、條件、進度、獎勵與操作。 |
| `public/images/board/mission_journal_ui/incoming/` | 船長指令盤「任務」第二層任務日誌 UI 素材收件資料夾；主框與可重複任務橫條須先在此檢查比例、內容安全區與透明範圍，正式頁不得直接引用 `incoming/`。 |
| `public/images/board/mission_board_ui/` | 正式任務島「任務牆」圖片式 UI 素材；正式頁使用 `mission_board_panel_frame_v2.webp`（1672×941 無固定任務／按鈕空格主框）及 `mission_board_mission_card_frame_v2.webp`（1536×864、右上大型分級章任務卡），並沿用 `mission_board_primary_button_frame.webp`／`mission_board_secondary_button_frame.webp` 兩張 1536×424 操作框。無 `_v2` 的 V1 主框與任務卡保留供回復，不作目前正式來源；兩份提示詞檔保存生成規格。 |
| `public/images/board/mission_board_ui/incoming/` | 任務島任務牆後續新版 UI 素材收件資料夾；素材須先在此檢查比例、內容安全區與透明範圍，正式頁不得直接引用 `incoming/`。 |
| `public/images/board/mission_board_ui/incoming_v2/` | 任務牆 V2 素材收件資料夾；本批兩張素材已驗收、固定命名並移到上層供正式頁使用。此資料夾只保留收件說明供後續修正版使用，正式頁不得直接引用。 |
| `public/images/board/training_ui/incoming/` | 修行詳情介面素材的收件資料夾；首批 3 張素材已完成歸檔，保留供日後新增或調整素材時使用，不能直接由正式頁引用。 |
| `public/images/board/training_ui/` | 正式修行詳情 UI 素材；根層包含 `training_detail_panel_frame.webp`、`training_stat_row_frame.webp`、`training_material_rules_frame.webp`、`training_item_quantity_frame.webp`，由正式 `openTrainingDetailModal()`、修行材料數量與戰鬥記憶貝數量流程引用；`incoming/` 只保留作為後續素材收件區。 |
| `public/images/board/battle_dice_ui/` | 正式戰鬥一般骰／追加骰素材；`battle_dice_blank.webp` 是深海藍金框一般骰底圖，`battle_extra_dice_blank.webp` 是暗紅紅寶石追加骰底圖，`battle_eclipse_third_dice.webp` 是金色骰面與紅黑霸王色畫在同張透明圖上的名刀「日蝕」第三骰。三張均由 `public/board_battle.html` 套底、`public/js/board_battle.js` 將正式數字疊在正中央。 |
| `public/images/board/battle_dice_ui/incoming/` | 戰鬥骰後續素材收件資料夾；本次保留使用者去背來源與未核准候選歸檔，正式頁只引用上層固定名稱的 WebP，不直接引用 `incoming/`。 |
| `public/images/board/battle_switch_ui/` | 正式「戰鬥中的主動換人」圖片式 UI 素材；`battle_switch_panel_frame.webp` 是既有左下資訊區比例的橫向主框，`battle_switch_crew_row_frame.webp` 是含圓形角色孔、三列資料區與右側狀態牌的可重複船員橫卡框，由 `public/js/board_battle.js` 的 `renderPartners()` 引用。 |
| `public/images/board/battle_switch_ui/incoming/` | 戰鬥主動換人後續素材收件資料夾；素材驗收、固定命名並移出 `incoming/` 前，正式戰鬥頁不得引用。 |
| `public/images/board/battle_command_ui/` | 正式戰鬥操作盤圖片式 UI 素材；`battle_command_action_button_frame.webp` 是右側四顆主指令共用的徽章按鈕框，`battle_command_icon_attack.webp`、`battle_command_icon_partners.webp`、`battle_command_icon_items.webp`、`battle_command_icon_escape.webp` 分別置中於四個正圓徽章孔；`battle_command_choice_button_frame.webp` 是招式／道具／逃跑共用選項框，`battle_command_danger_button_frame.webp` 是投降專用暗紅框，`battle_command_notice_frame.webp` 是說明與返回橫框。左右主盤共用 `battle_switch_ui/battle_switch_panel_frame.webp`，道具目標沿用 `battle_switch_crew_row_frame.webp`。 |
| `public/images/board/battle_command_ui/incoming/` | 戰鬥操作盤後續素材收件資料夾；其中 `icons/` 專門接收攻擊、夥伴、道具、逃跑四張透明無框圖示。素材驗收、固定命名並移出 `incoming/` 前，正式頁不得引用。 |
| `public/images/board/battle_hud_dialogue_ui/` | 正式戰鬥 HUD 與進場對話圖片式 UI 素材；`battle_hud_player_frame.webp`、`battle_hud_enemy_frame.webp` 分別是我方深海藍與敵方暗紅資訊框，`battle_dialogue_player_frame.webp`、`battle_dialogue_enemy_frame.webp` 是含左上姓名牌的雙方對話框，`battle_dialogue_start_frame.webp` 是戰鬥開始中立框。正式 HP、疊層 `X2`、姓名與台詞仍由 `public/js/board_battle.js` 依 battle snapshot 即時顯示。 |
| `public/images/board/battle_hud_dialogue_ui/incoming/` | 戰鬥 HUD／對話框後續素材收件資料夾；素材驗收、固定命名並移出 `incoming/` 前，正式頁不得引用。 |
| `public/images/board/lineage_extraction_ui/` | 全破後血統因子抽取圖片式 UI 素材與規格目錄；七張 1024×1024 抽取器圖、巨型七連彈巢、左圓右軌發射底框、三階段 V2 判定元件、暗色背景及成功／失敗面板已由研究所貨架、背包、隔離示範與第 5 階段正式戰後抽取共用。各批提示詞仍保存在本目錄；`incoming*` 只作收件區，不得由正式頁直接引用。 |
| `public/images/board/lineage_extraction_ui/product_cards/` | 研究所科研補給正式圖片式商品卡底框；七張 `lineage_extractor_card_*.webp` 均為 1448×1086、4:3 RGB WebP，分別提供標準、精密、力量共鳴、技巧共鳴、速度共鳴、能力者與皇級配色。底圖只畫左側抽取器圓槽、右側資料框及底部操作槽；正式抽取器、文字、價格、持有量與按鈕由 `board_game.js` 動態疊入。 |
| `public/images/board/lineage_extraction_ui/incoming/` | 血統因子抽取 UI 後續修正版素材收件資料夾；首批 18 張 WebP 已驗收、固定命名並移到上層，`incoming/` 目前不含待處理圖片，正式頁與示範頁都不得直接引用。 |
| `public/images/board/lineage_extraction_ui/incoming_v2/` | 三階段小遊戲判定元件 V2 後續修正版收件資料夾；首批 5 張 WebP 已驗收、固定命名並移到上層，`incoming_v2/` 目前不含待處理圖片。完整提示詞位於上一層 `lineage_extraction_minigame_v2_prompt.md`，示範頁與正式頁不得直接引用收件區。 |
| `public/images/board/lineage_extraction_ui/incoming_osu/` | 新版第一階段 OSU 式固定命中圈與縮小接近圈兩張透明 WebP 的專用收件資料夾；生成規格位於上一層 `lineage_osu_target_prompt.md`，驗收、固定命名並移出收件區前不得由正式頁引用。 |
| `public/images/board/lineage_extraction_ui/incoming_launcher_v2/` | 新版標準抽取器、速度共鳴抽取器與左圓右軌發射底框的後續修正版收件資料夾；首批三張透明 WebP 已於 2026-07-27 驗收、固定命名並移到上層，收件區目前只保留 `README.md`。完整座標與生成規格位於上一層 `lineage_launcher_assets_v2_prompt.md`，示範頁與正式頁不得直接引用收件區。 |
| `public/images/board/dice_ui/` | 正式全螢幕擲骰 UI 素材；包含 `dice_stage_frame.webp` 與 `dice_face_1.webp`～`dice_face_9.webp`，由正式 `animateDice()` 引用。 |
| `public/images/board/dice_ui/incoming/` | 擲骰介面後續素材收件資料夾；生成圖須先在此檢查骰點數量、比例與裁切，再固定命名歸檔，正式頁不得直接引用 `incoming/`。 |
| `public/images/board/fleet_info_ui/` | 正式船團資訊 UI 素材；`fleet_info_panel_frame.webp` 提供四職能、階段說明、目前效果與底部入口版位，`fleet_role_stage_row_frame.webp` 是三階效果共用橫列框，由正式 `openFleetInfoModal()` 引用。 |
| `public/images/board/fleet_info_ui/incoming/` | 船團資訊 UI 後續素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/defeated_codex_ui/` | 正式全圖鑑 UI 素材；`defeated_codex_panel_frame_cutout.webp` 提供中央透明角色圖孔、三組進度概要、左側清單與右側詳情版位，`defeated_codex_panel_frame.webp` 保留原始非挖空版本，`defeated_enemy_row_frame.webp` 是 109 種角色可捲動紀錄的共用圖片橫列框，由正式 `openDefeatedEnemyCodexModal()` 沿用。 |
| `public/images/board/defeated_codex_ui/incoming/` | 全圖鑑 UI 後續素材收件資料夾；正式頁不得直接引用 `incoming/`。 |
| `public/images/board/final_island/` | 最終之島、艾爾巴夫銜接、最終劇情與地圖降臨相關圖片。 |
| `public/images/board/final_island/kuma_paw_transfer/` | 大熊 Boss 島轉送素材：正式使用淡冰藍／黃綠側向肉球透明飛行氣泡與碗狀撞擊坑透明落地圖，兩張均保留洋紅鍵 ImageGen 原始 PNG 與完整提示詞；V167 粉金正面衝擊保留為退役素材。飛行氣泡中央由程式疊入玩家目前船圖。 |
| `public/images/board/final_island/endings/backgrounds/postgame_world_calm_belt_*.webp` | 拉夫德魯結局後全房世界事件的三張正式 16:9 背景，依序呈現無風帶消失前、崩解中與十三島航線顯現。 |
| `public/images/board/research_lab_ui/` | 正式研究所第 2／6／8 階段素材；四張 `postgame_*.webp` 是約克部署、蛋頭島移動、莉莉絲通訊與研究所啟動的 1680×945 劇情背景，`research_lab_panel_frame.webp`、`research_lab_character_card_frame.webp`、`research_lab_primary_button_frame.webp`、`research_lab_secondary_button_frame.webp` 分別供研究所主框、角色格、主要操作與離開操作使用；`cultivation/research_lab_clone_cultivation_chamber.webp` 是複製人培育頁的 1536×1536 RGBA 正式培育艙，中央角色、因子、能量與泡泡遮罩由正式頁動態疊入；`breakthrough/perfect_lineage_core.webp` 是第 8 階段 SSS 突破與重要道具背包共用的 1024×1024 RGB WebP。因子詳情另沿用 `lineage_extraction_ui/lineage_extractor_card_frame.webp`。 |
| `public/images/board/research_lab_ui/incoming/` | 研究所第 2 階段素材收件區與原始來源；正式頁不得直接引用。 |
| `public/images/board/research_lab_ui/cultivation/incoming/` | 研究所「複製人培育」正式培育艙素材收件區；完整生成提示詞為 `RESEARCH_LAB_CLONE_CULTIVATION_CHAMBER_PROMPT.md`。與上一層正式檔雜湊相同的 `research_lab_clone_cultivation_chamber_draft.webp` 收件副本已於 2026-08-19 清理，正式頁不直接引用收件區。 |
| `public/images/board/arena_ui/arena_selection_panel_frame.webp` | 競技場第 3 階段正式 1672×941 RGB 主框；由正式選擇頁疊入標題、研究點數、競技場島、51 名對手、六名船員與兩個操作按鈕。 |
| `public/images/board/arena_ui/incoming/` | 競技場選擇／出戰介面原始 ImageGen PNG 與完整提示詞 `ARENA_SELECTION_PANEL_PROMPT.md`；正式頁不得直接引用收件區。 |
| `public/images/board/final_island/incoming/` | 全破後世界、研究所、競技場、蛋頭島與 Boss 專屬島圖的收件區；正式頁不得直接引用。`POSTGAME_BOSS_ISLAND_PROMPTS.md` 記錄十三張專屬島圖的固定檔名、原作／電影／遊戲場景原型，以及可逐段直接貼給生圖工具的完整不透明背景提示詞。 |
| `public/images/board/islands/postgame_calm_belt_island.webp` | 十三座無風帶孤島在玩家尚未親自探索前共用的正式地圖縮圖；Boss 專屬圖缺檔時也作為安全 fallback。 |
| `public/images/board/islands/postgame_boss_*_island.webp` | 十三名全破後 Boss 的正式透明專屬島圖，由既有 `POSTGAME_BOSS_POOL` 固定路徑引用；玩家第一次親自登島後才在自己的海圖揭露。正式圖採用 `incoming/` 內對應的 `-Photoroom` 去背版本，完整背景原圖與去背來源都留在收件區供後續修正。 |
| `public/images/board/islands/postgame_egghead_island.webp` | 第 10 階段移動蛋頭島正式 1024×1024 地圖圖；十三線索完成解碼後，全房地圖在右側五海格新航路末端顯示。 |
| `public/images/board/postgame_clue_ui/` | 第 9 階段「約克的線索 1～13」共用圖片式道具框；正式使用 `york_clue_playing_card_frame_v2.webp`（1254×1254 RGB），在正方形畫布內呈現完整直式 2:3 撲克牌，由背包清單、左側預覽及重要道具取得演出共用。程式在中央直式窗疊入 Boss 專屬島圖，並在左上／右下空白角標疊入互相倒轉的 A～K 與青色菱形。舊 `york_clue_card_frame.webp` 保留供前版對照，不再由正式頁引用。 |
| `public/images/board/postgame_clue_ui/incoming/` | 約克線索框的 ImageGen 原始 PNG 與生成規格保留區；V2 原圖為 `york_clue_playing_card_frame_v2_imagegen_source.png`，完整提示詞及正式疊圖安全區記錄於 `YORK_CLUE_PLAYING_CARD_FRAME_V2_PROMPT.md`。正式頁不得直接引用 `incoming/`。 |
| `public/images/board/islands/research_lab_island.webp` | 全破後所有正式醫院島共用的研究所島透明地圖圖；敵人島臨時醫院不使用此圖。 |
| `public/images/board/islands/arena_island.webp` | 全破後所有正式酒館島共用的 1024×1024 RGBA 競技場島地圖圖；敵人島臨時酒館不使用此圖。 |
| `public/images/board/ships/` | 船隻圖片。 |
| `public/images/board/shops/` | 商店相關圖片。 |
| `public/images/board/impel_down/` | 推進城素材。 |
| `public/images/board/impel_down/levels/` | 推進城六層副本背景，正式檔名為 `level_1_red_hell.webp` 到 `level_6_infinite_hell.webp`。 |
| `public/images/board/impel_down_ui/` | 推進城正式圖片式 UI 素材。進入／救援與牢籠使用 `impel_down_entry_rescue_panel_frame.webp`、`impel_down_rescue_player_row_frame.webp`、`impel_down_captive_cage_overlay.webp`；副本正式主頁目前使用 `impel_down_dungeon_panel_frame_v3.webp`，其本身已含六個樓層框與底部指令／四按鈕框，`impel_down_floor_row_frame.webp`、`impel_down_action_command_frame.webp` 保留但不在 V3 主畫面疊加。抽事件與揭曉使用永久顯示的 `impel_down_dice_event_reveal_frame.webp`，每個滾動事件項目使用原 `impel_down_event_roulette_row_frame.webp` 圖片底圖；抽完後五種事件插畫為 `impel_down_event_result_patrol.webp`、`impel_down_event_result_key.webp`、`impel_down_event_result_magellan.webp`、`impel_down_event_result_ivankov.webp`、`impel_down_event_result_hidden.webp`，等待／普通上下移動／可直接逃出三選一／已逃出則使用 `impel_down_state_wait_event.webp`、`impel_down_state_move_choice.webp`、`impel_down_state_move_escape_choice.webp`、`impel_down_state_escaped.webp`。隱藏囚犯抽池使用 `impel_down_hidden_prisoner_pool_panel_frame.webp`、`impel_down_prisoner_candidate_card_frame.webp`，抽選動畫目前使用 1672×941 雙透明軌道的 `impel_down_prisoner_draw_roulette_panel_frame_v3.webp`；舊 `impel_down_dungeon_panel_frame.webp`、`impel_down_prisoner_draw_roulette_panel_frame.webp` 保留供前版對照但不再由正式頁引用。抽中後的招募／滿隊替換結果使用 `impel_down_prisoner_recruit_result_panel_frame.webp`、`impel_down_prisoner_replacement_card_frame.webp`。正式引用分別位於 `openImpelDownModal()`、`board_impel_down.html`／`board_impel_down.js` 與 `openImpelDownRecruitResultModal()`。 |
| `public/images/board/impel_down_ui/incoming/` | 推進城新版 UI 去背 WebP 素材收件資料夾；素材須先驗收、固定命名並移出此處，正式頁不得直接引用 `incoming/`。 |
| `public/images/board/marineford/` | Marineford 素材。 |
| `public/images/board/marineford_ui/` | 頂上戰爭／海軍本部正式圖片式主介面素材，由 `public/board_marineford.html` 正式引用。主畫面使用 `marineford_raid_panel_frame.webp`（1672×941）、`marineford_execution_intel_row_frame.webp`（1536×512）、`marineford_current_boss_card_frame.webp`（1024×1280）與 `marineford_countdown_rescue_dice_frame.webp`（1536×512）；處刑台／白鬍子支援抽籤使用 `marineford_lottery_panel_frame.webp`（1536×1024）全畫面主框、`marineford_lottery_player_info_frame.webp`（1024×512）玩家準備資料框、`marineford_player_lottery_reel_frame.webp`（1536×512）橫向抽籤卡帶框及 `marineford_lottery_result_character_frame.webp`（1024×1280）直式結果角色框。既有 `public/images/board/marineford/` 背景、處刑台、守衛、霸王色與處刑／救援動畫繼續沿用。 |
| `public/images/board/marineford_ui/incoming/` | 頂上戰爭後續新版 UI 去背 WebP 素材收件資料夾；素材須先驗收、固定命名並移出此處後才能由正式頁引用，正式頁不得直接引用 `incoming/`。 |
| `public/images/board/mission_island/` | 任務島摩根斯圖片與相關提示素材。 |
| `public/images/board/water_seven/` | Water Seven 素材。 |
| `public/images/board/water_seven_ui/` | 水之七島正式圖片式介面素材；`water_seven_shipyard_upgrade_panel_frame.webp`、`water_seven_ship_part_marker_frame.webp`、`water_seven_upgrade_effect_row_frame.webp`、`water_seven_ship_equipment_slot_frame.webp` 與 `water_seven_slot_unlock_progress_row_frame.webp` 分別負責船塢總覽主框、五個永久升級部位標記、升級／裝備共用資料列、四個船體裝備孔位，以及開孔頁籤四列共用的孔位進度／費用／操作框。現有船圖、保利人物圖、十二件船隻裝備圖、各船視角／部位／孔位定位仍由 `public/images/board/water_seven/`、`public/images/board/items/` 與 `board_water_seven.html` 既有設定負責。 |
| `public/images/board/water_seven_ui/incoming/` | 水之七島後續新版 UI 去背 WebP 素材收件資料夾；素材須驗收、改名並移出此處後才能由正式頁引用，正式頁不得直接引用 `incoming/`。 |
| `public/images/board/ui/` | Board UI 素材。 |
| `public/audio/board_game/` | Board 音訊根目錄：`bgm/` 為 20 首主題曲保留庫、`bgm_new/` 為 56 首按需載入的正式場景 OST、`sfx/` 為 525 個音效素材。 |
| `public/videos/` | 遊戲流程影片素材。 |

## 素材 README

| 檔案 | 功能 |
| --- | --- |
| `public/images/board/battle/enemies/README.md` | 敵人戰鬥 portrait 命名與路徑規則。 |
| `public/images/board/battle/portraits/README.md` | 角色戰鬥 portrait 規則。 |
| `public/images/board/battle/portraits/evolutions/README.md` | 進化 portrait 規則。 |
| `public/images/board/battle/status_icons/README.md` | 狀態圖示規格。 |

## 不要當作主流程的內容

- `node_modules/`
- `.codex-runtime/`
- `_codex_artifacts/`
- `tmp/`
- `backups/`
- `_codex_backups/`
- `_restore_backup_*/`

這些是套件、本機暫存、QA 證據或備份／還原位置，已由根目錄 `.gitignore` 排除；除非需求明確指定，不應從中推導目前遊戲規則。2026-08-19 已清除本機舊產物；`tmp/` 只保留最新 Tot Musica QA，`_codex_artifacts/` 只保留文件直接引用的 13 個證據。本機備份已刪除，完整外部快照仍保存在 D 槽。

## Tot Musica 雙世界素材

| 路徑 | 功能 |
| --- | --- |
| `public/images/board/battle/tot_musica_dual/` | Tot Musica 雙世界戰正式素材：`tot_musica_vertical_world_background.webp` 是底層玩家平台→中層上升通道→頂層魔王平台的 1024×1536 連續長背景；另含同步螺旋／合流、不同步直線分流與 Boss 向下音樂魔力圖，以及 `ATTACK_VFX_PROMPT.md` 完整 ImageGen／去背規格。戰鬥頁以左右各 50% 的遮罩顯示同一長背景並作垂直鏡頭移動，角色與 Boss 另用原正式戰鬥卡及外觀框顯示。 |
| `public/images/board/battle/postgame_boss_backgrounds/` | 十三座無風帶 Boss 與洛克斯共十四張 1920×1080 RGB WebP 專屬戰鬥背景；正式檔依 `postgame_*` 敵人 key 命名，由 `board_battle.js` 背景表直接選用。`incoming/` 保存對應 ImageGen PNG 原圖供修正，正式頁不得引用收件區。 |
| `public/images/board/battle/postgame_mechanics/shiki_archipelago/` | 金獅子史基「漂浮群島攻城戰」六張正式 1254×1254 RGBA WebP：獸王島、岩獅島、空中艦隊及各自崩解版本；三座會在敵方卡片的獨立上層互不重疊地排列於敵框左緣，耐久、選取與單島向下掉出動畫直接引用，不會被 Boss 外觀框遮住。`incoming/` 只保留 ImageGen PNG 來源，正式頁不引用；完整生成規格見 `docs/SHIKI_ARCHIPELAGO_IMAGE_PROMPTS_20260815.md`。 |
| `scripts/shiki_archipelago_qa.js` | 建立正式史基戰鬥，驗證三島同時出現與各自可選、每座最低 900 HP、三種效果存續／解除、攻島 25% 貫穿、連擊溢出、破島 +50% 破綻、艦隊後排傷害、三島全毀決戰，以及 1600×900／932×430 左框排列、三島不重疊、島群層級高於外觀框與完整向下消失動畫。 |
| `public/images/board/battle/enemies/postgame_oars/` | 魔人歐斯七種正式戰鬥狀態：`normal.webp`、`angry.webp`、`hit_player.webp`、`hit.webp`、`morale.webp`、`weak.webp`、`dizzy.webp`；均為完整背景直接畫滿四邊的 1024×1536 RGB WebP。`hit.webp`／`hit_player.webp` 分別對應左右站位的相反方向受擊，不能以出拳圖代替。 |
| `public/images/board/incoming/postgame_oars/` | 歐斯 ImageGen 原圖、舊補邊稿、V3 完整背景候選與 `states_v3_preview.jpg`；僅供比對修正，正式頁不得引用。 |
| `public/images/board/battle/postgame_mechanics/oars/` | 歐斯巨型鹽彈淨化演出素材。 |
| `scripts/oars_lottery_qa.js` | 建立正式歐斯戰鬥，驗證 55,555 HP、先天低速／低命中／低閃避且無開場 debuff、開場 3 包鹽、同一選項多包與跨選項分配、按包數乘倍率結算、每 3 回合補鹽、15 包一擊淨化、血統抽取，以及桌機／手機 overflow 與截圖。 |
| `public/images/board/battle/tot_musica_dual/incoming/` | 雙世界背景、上下攻擊特效的 ImageGen 原始 PNG、透明候選稿與未採用斜切稿；正式頁不得直接引用。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`public/js/board_game.js`、`scripts/tot_musica_full_dual_qa.js`（Tot Musica 大型正方形 Boss 框、順暢命中與攜帶物說明 V183） | 保留 V181 左右獨立指令與完整 HUD；攜帶物按鈕顯示目前狀態與完整效果。Tot Musica 使用一般戰鬥原本的 1:1 正方形敵方框，盡量放大到桌機最高 640px、窄版最高 450px；框內 1024×1536 正式立繪以 `contain` 完整縮放，不拉伸、不裁切。向上衝擊波開始後約 2.3 秒讓 Boss 落位，三秒抵達時立即切受擊圖與 HP；衝擊波位於 Boss 後方、命中閃光仍在前景。QA 驗證正方形框比例、壓迫感尺寸、說明框、完整圖邊界與滿血→受傷時序。正式 query 為 `20260812-tot-musica-large-square-boss-v19`。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`public/js/board_game.js`、`scripts/tot_musica_full_dual_qa.js`（Tot Musica 分流傷害、疊加加成與 Boss 預覽 V184） | 權威結算支援不同奇偶 5% 分流傷害，以及同屬性 +50%、第一骰同點 +50%、同為特攻／普通攻擊 +20% 相加疊加；戰鬥頁依同步結果切換螺旋合流或兩道直線向上素材。選招中央圖示可切換上方正方形 Boss 原框、HP 與狀態預覽。QA 驗證各加成矩陣、最高 ×2.20、分流圖載入／動畫／命中及預覽比例。正式 query 為 `20260812-tot-musica-split-bonus-preview-v22`。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`scripts/tot_musica_full_dual_qa.js`、`public/images/board/battle/tot_musica_dual/tot_musica_sync_wave_up_v2.webp`（Tot Musica Boss 觀察與同步演出 V185） | Boss 預覽隱藏全部操作 UI，只留「返回我方」；Boss HUD 位於框外上方，敵方骰位在左側。同步攻擊使用新紅藍雙流交纏、中央爆發、上半部合一的透明圖，舊螺旋圖不再疊放。正式 query 為 `20260812-tot-musica-boss-view-sync-v23`。 |
| `public/images/board/battle/tot_musica_dual/tot_musica_vertical_world_background.webp`、`public/board_battle.html`（Tot Musica 連續垂直戰場 V186） | 一張 2:3 長背景包含底層雙隊平台、中層上升遺跡及頂層 Boss 平台；CSS 以三倍舞台高度呈現，三秒攻擊鏡頭完整上／下移兩個畫面高度。正式 query 為 `20260812-tot-musica-boss-view-sync-v24`。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`scripts/tot_musica_full_dual_qa.js`（Tot Musica 第二回合／擊倒連續性 V187） | Boss 觀察使用小型上下箭頭；專用舞台以強制 `display:none` 遮住通用 HUD／卡面，勝利時保留頂層正方形 Boss 與 HP 0。QA 會實際送出第二回合並擊倒 Boss，逐幀驗證通用卡 0 幀露出。正式 query 為 `20260812-tot-musica-result-continuity-v25`。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`scripts/tot_musica_full_dual_qa.js`（Tot Musica 碰撞受擊與專用擊倒 V188） | 向上衝擊與 Boss 向下壓在交會點才切 `hit.webp` 與 HP；致死後以既有 `dizzy.webp` 接失衡、墜落退場，再顯示勝利結算。QA 逐幀驗證 impact／stagger／fall／complete 順序與兩張正式狀態圖。正式 query 為 `20260812-tot-musica-knockout-flow-v26`。 |
| `public/js/board_battle.js`、`public/css/board_lineage_extraction.css`、`public/js/board_game.js`、`scripts/tot_musica_full_dual_qa.js`（Tot Musica 第一骰、抽取與返回 V189） | 追加骰後恢復第一骰再防呆判定奇偶；血統抽取決定顯示在專用舞台上層，敵卡依窄螢幕縮放且不壓下方文字；完成／放棄後解鎖返回。重要掉落等待揭露時先關閉 battle iframe，避免地圖揭露被蓋住而讓 `endTurn()` 看似卡住。正式 query 為 `20260813-tot-musica-parity-lineage-v30`。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`public/js/board_game.js`、`scripts/tot_musica_full_dual_qa.js`、`scripts/battle_damage_numbers_qa.js`（全戰鬥傷害跳字與 Tot Musica 節奏 V191） | 通用命中層改為可同時容納多筆獨立跳字；V191 的暴擊文字已由 V323 移除並改成透明生成圖，普通／MISS／回復分色及權威暴擊旗標仍不重擲。Tot Musica 每骰 1800ms＋800ms、碰撞 1100ms、融合停留 1300ms、上下衝擊 4200ms，玩家命中 Boss 跳一次合計傷害，敵方命中兩位船員各自跳字。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/tot_musica_full_dual_qa.js`（Tot Musica 換人、先攻、連續鏡頭與命中校正 V288） | 雙世界先攻以兩名目前船員的較慢有效速度及較低行動優先度決定；任一先發倒下依同世界編排自動補位，整個世界全倒才敗北。玩家先攻後保持高處 Boss 視角直接接敵方骰鏈，不返回我方再升鏡；我方爆點對準 Boss、敵方雙路箭頭對準左右船員。QA 覆蓋桌機／手機、死亡補位、第二回合、擊倒、抽取與返回。正式主頁／戰鬥頁 query 為 `20260820-tot-musica-turn-camera-hit-v135`／`v88`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/postgame_world_unlock_dialogue_qa.js`（拉夫德魯後新世界逐句劇情 V228） | `POSTGAME_WORLD_UNLOCK_STORY` 把既有無風帶消失後日談改為五幕、21 句角色頭像對話；沿用正式結局播放器與既有場景圖。最後完成／跳過才由當前回合控制者解除鎖定並交棒，舊存檔研究所補播不交棒。QA 逐句檢查人物、文字、背景、桌機／平板範圍及最後新世界地圖。正式 query 為 `20260816-postgame-world-dialogue-v71`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/postgame_world_unlock_dialogue_qa.js`（約克遠端得意獨白 V229） | 約克部署與蛋頭島移動改為遠方蛋頭島密室的獨立切鏡；移除她與魯夫、娜美、莉莉絲及佛朗基的隔空對答，改由約克連續自言自語並在移動後切斷訊號。研究所仍由莉莉絲獨立通訊銜接，21 句總數、回合交棒與世界狀態不變。正式 query 為 `20260816-york-smug-monologue-v72`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/postgame_world_unlock_dialogue_qa.js`（約克聖地逃亡與莉莉絲情報來源 V230） | 五幕第一幕改為約克趁聖地戰亂帶走十三據點控制核心並逃回蛋頭島；研究所幕明示培育槽回傳確認碼被莉莉絲接收器截獲，她依十三份培育紀錄確認複製人軍團。沿用既有聖地戰場與人物素材，不改 21 句、世界狀態或交棒。正式 query 為 `20260816-york-holy-land-escape-v73`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/cpu_post_coop_island_choice_qa.js`（CPU 共鬥後選擇防卡 V231） | CPU 依恢復、招募與購物需求自動處理共鬥後臨時功能島的「進島／擲骰」選擇；共用真人結算入口，支援重整後恢復與已離島的過期鎖清理，並補上洛基王子試煉專用按鈕。QA 覆蓋離線、線上房主、真人重整、過期狀態及洛基強制視窗。正式 query 為 `20260816-cpu-post-coop-choice-v74`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`、`scripts/battle_entry_recovery_qa.js`（戰鬥進場防卡 V232） | battle iframe 會重送已在本機完成但主頁遺失的 `intro-done`，共鬥改用 battle 操作權；主頁另以相同對話 `id/key` 提供一次性逾時保險，只解除開場對話鎖並接續既有開場被動。QA 重現遺失確認、阻斷確認與海格襲來後進場，並檢查 1920×900 卡片範圍。正式 query 為主頁 `20260816-battle-entry-recovery-v75`、battle iframe `20260816-battle-entry-recovery-v68`。 |
| `server/index.js`、`public/js/board_game.js`、`public/board_game.html`、`scripts/board_lan_multi_entry_qa.js`（跨裝置同時進遊戲防卡 V233） | server 保留房主換頁重連寬限並限制只有房主能建立第一份完整快照；其他裝置顯示深色高對比等待面板、自動重試及在收到快照前不啟動本機選角。QA 使用三個獨立身分模擬電腦、平板、手機，包含房主慢 3.5 秒、唯一 seed／身分、房主保留與跨裝置選角控制權。正式 query 為 `20260816-board-lan-multi-entry-v76`。 |
| `public/js/board_game.js`、`public/board_game.html`、`scripts/player_trade_landing_only_qa.js`（玩家同格停靠交易 V234） | 既有海格交易提示增加移動終點條件：`pendingMove.stepsRemaining` 必須為 0，且雙方仍在同一路線同一海格；途中經過不建立提示與鎖，最後同格才進入交易。保留原多人快照、交易事件與報價流程，正式 query 為 `20260816-player-trade-landing-v77`。 |
| `public/images/board/trade_ui/`、`public/board_game.html`、`public/js/board_game.js`（玩家交易圖片式介面 V235） | `trade_prompt_frame_v1.png` 是同格停靠詢問與不能交易共用的 1672×941 圖片框；`trade_exchange_frame_v1.png` 是 1536×1024 雙方報價主框。正式頁在圖片上疊入玩家頭像、道具格、貝里、同步狀態與操作按鈕；選物列另沿用背包圖片框，物品格沿用水之七島正方形裝備框。`incoming/` 保存 ImageGen 原始來源，完整提示詞為 `TRADE_UI_IMAGEGEN_PROMPTS.md`，正式頁不引用收件區。正式 query 為 `20260816-player-trade-image-ui-v78`。 |
| `public/images/board/trade_ui/`、`public/board_game.html`（交易透明框與頭像校正 V236） | 正式頁改讀 `trade_prompt_frame_v2.webp`（1672×941、RGBA）與 `trade_exchange_frame_v2.webp`（1536×1024、RGBA）；玩家提供的轉檔原件歸檔為 `incoming/*_v2_source.webp`。雙方頭像容器為 1:1 正圓、圓形裁切，並依底圖量測座標分開對準左 `(362,257)`、右 `(842,257)` 金色圓槽。正式 query 為 `20260816-player-trade-avatar-calibrated-v80`。 |
| `public/board_game.html`、`public/js/board_game.js`（交易右下輸入列融合 V237） | 右下交易狀態文字欄改用透明深藍內層與低亮古金焦點，不再覆蓋底圖槽框；英文 `ENTER` 改為「發送」，按鈕沿用 `encounter_action_button_frame.webp`。只改樣式與顯示文字，不改交易資料。正式 query 為 `20260816-player-trade-chat-style-v81`。 |
| `public/board_game.html`（交易右側欄位貼框 V238） | 右下狀態欄／發送按鈕提高至右側區域 13% 高度並減少內距，桌機實際約 246×89／114×89；輸入底色更透明。右上交易紀錄增加左右安全邊界、降低字級並設定 `overflow-wrap:anywhere`，避免長句超出金框。正式 query 為 `20260816-player-trade-chat-fit-v82`。 |
| `public/board_game.html`、`public/js/board_game.js`（交易道具格貼框 V239） | 報價格依 8／12／16 格自動使用 2／3／4 排；一般 8 格改為兩排 4 格正方形，左側格組保留右側安全區、右側格組保留左側安全區，避免中央羅盤覆蓋內側格子。正式 query 為 `20260816-player-trade-slot-compass-clear-v84`。 |
| `public/images/board/map_hud_ui/`、`public/board_game.html`（地圖常駐 HUD 圖片式介面 V240） | `map_turn_status_frame_v1.webp` 是地圖左上回合狀態與中央換回合共用的 1822×583 RGBA 圖框，左側透明圓孔放玩家頭像、右側疊入即時文字；`incoming/` 保存 ImageGen 原圖與透明處理稿，完整生成規格見 `MAP_HUD_IMAGEGEN_PROMPTS.md`。右上地圖工具沿用 `encounter_action_button_frame.webp`，CPU 區與任務完成提示沿用 `battle_command_notice_frame.webp`。正式 query 為 `20260816-map-hud-image-ui-v85`。 |
| `public/board_game.html`（地圖 HUD 頭像圓槽校正 V241） | 左上回合框與中央換回合框的頭像容器依 `map_turn_status_frame_v1.webp` 實際透明圓槽校正為 `left:8.4%`、`top:21.3%`、`width:20.9%`，共用同一中心與安全內徑。正式 query 為 `20260816-map-hud-avatar-align-v86`。 |
| `public/board_game.html`、`public/images/board/battle_command_ui/battle_command_notice_frame.webp`（地圖行動通知圖片式介面 V242） | `board-action-hud` 不再使用 CSS 漸層圓角方框，改由既有 1472×232 RGBA 戰鬥通知底圖承載文字；觀看、戰鬥、寶箱、功能島與最終島共用同一圖片，以外發光區分主題。正式 query 為 `20260816-action-notice-image-ui-v87`。 |
| `public/images/board/map_hud_ui/action_icons/`、`public/board_game.html`、`public/js/board_game.js`（地圖行動通知物件圖示 V243） | 八張 512×512 RGBA WebP 分別代表觀看、戰鬥、寶物、酒館、任務、醫療／研究、一般島嶼與最終島；`showBoardUiHud()` 依既有主題／符號映射圖片，不再顯示單字。`incoming/` 保存生成原圖與去背稿，完整提示詞見 `ACTION_NOTICE_ICON_PROMPTS.md`。正式 query 為 `20260816-action-notice-icons-v88`。 |
| `public/images/board/item_reveal_ui/`、`public/board_game.html`（重要道具／Boss 掉落圖片式揭露 V244） | `important_item_reveal_panel_frame.webp` 是 1672×941 RGBA 全螢幕揭露框，上方放一般重要道具、Boss 專屬攜帶物或約克線索組牌，下方疊入動態標題、名稱與效果文字，右下使用寶箱提示圖示。`incoming/` 保存 ImageGen 綠幕原圖與透明檢查稿，完整提示詞見 `ITEM_REVEAL_UI_IMAGEGEN_PROMPT.md`；正式頁不引用收件區。正式 query 為 `20260817-item-reveal-image-ui-v89`。 |
| `public/images/board/sea_chest_ui/`、`public/board_game.html`、`public/js/board_game.js`（四寶箱洗牌圖片式舞台 V245） | `sea_chest_shuffle_panel_frame.webp` 是 1672×941 RGBA 四欄寶箱主框，`sea_chest_mystery_back.webp` 是 1254×1254 RGBA 共用封印背面；正式流程先顯示四種既有箱圖，再翻面並依原 `finalIndex` 交叉洗牌，停位後顯示四個可選箱，開獎共用重要道具揭露框。`incoming/` 保存色幕原圖與透明稿，完整提示詞見 `SEA_CHEST_UI_IMAGEGEN_PROMPTS.md`；正式頁不引用收件區。正式 query 為 `20260817-sea-chest-image-ui-v90`。 |
| `public/js/board_game.js`、`public/board_game.html`（四寶箱四輪交叉洗牌 V246） | 翻面後依四組排列做多輪 FLIP 位移，包含左右穿插、上下弧線、旋轉縮放與錯開起步，約 4.55 秒後才開放選箱。最終位置由 9 種四箱全換位排列以原 seeded RNG 選取，保證四箱都離開揭露原格；寶箱權重、陷阱、獎勵與原 id／同步格式不變。正式 query 為 `20260817-sea-chest-multi-shuffle-v91`。 |
| `public/js/board_game.js`、`public/board_game.html`、`public/board_water_seven.html`（偵查被動／偵查台雙重情報 V249） | `getScoutEncounterTileIds()` 只依地圖查看者的偵查第 2 階與目前位置標出黑色遭遇格；`inspectSeaTile()` 再要求偵查台 Lv1 才顯示穩定鎖定的敵人姓名與圖像。只有偵查台時看不到黑格且普通海格不可逐格反查；只有偵查第 2 階時只能看到未辨識敵影。正式 query 為 `20260817-scout-watchtower-gated-reveal-v94`。 |
| `public/js/board_game.js`、`public/board_game.html`（最終之島後角色招募 V250） | 艾斯、柯拉松、光月御田與羅傑在全房完成最終之島前不進一般開局／酒館池；終局世界開啟後才進入酒館。頂上戰爭成功救出艾斯仍可在首周目照原規則加入，舊存檔已持有角色不移除。正式 query 為 `20260817-postgame-legacy-recruits-v95`。 |
| `scripts/postgame_legacy_recruits_qa.js` | 正式頁定向驗證通關前四人隱藏、終局四人開放、頂上戰爭已救出艾斯不重複、舊存檔角色保留及缺少羅傑的終局可招募池回補。 |
| `public/images/board/battle/enemies/postgame_gild_tesoro_golden/` | Golden Tesoro 半血變身後使用的正方形戰鬥圖：`normal.webp`、`hit_player.webp`、`hit.webp`；此型態維持到戰鬥結束。 |
| `public/images/board/battle/postgame_mechanics/tesoro_gold_shell/` | 保留 V251～V253 的泰佐洛半身黃金偶歷史素材；V273 正式第一階段使用 1254×1254 RGBA `gold_river_fill_v1.webp`。`incoming/gold_river_fill_v1_imagegen.png` 保存 ImageGen 原圖，完整提示詞為 `GOLD_RIVER_IMAGEGEN_PROMPT.md`；正式頁不引用收件區與 `half_body_gold_doll.webp`。 |
| `public/js/board_game.js`、`public/js/board_battle.js`、`public/board_game.html`、`public/board_battle.html`（泰佐洛黃金支配戰線 V251） | 權威規則使用每船員 -3～+3 戰線、先攻 +3 取消指令與下一輪前免費替補；半血後 Golden Tesoro 共用戰線／兩層外殼，破完再進最後決戰。戰鬥頁只顯示機制、半身黃金偶與替補選單。正式 query 為主頁 `20260818-tesoro-gold-front-v118`、戰鬥頁 `20260818-tesoro-gold-front-v72`。 |
| `public/js/board_battle.js`、`public/board_battle.html`、`public/js/board_game.js`（角色圖屬性列與泰佐洛效果隔離 V252） | `#playerCardTier` 固定維持隱藏，屬性只留在原 HUD；泰佐洛黃金偶必須同時符合 `postgame_gild_tesoro` 與第一階段，其他戰鬥強制 `hidden`。正式 query 為 `20260818-tesoro-scope-card-tier-v73`。 |
| `scripts/battle_attribute_tesoro_scope_qa.js` | 以 Chrome 在 1600×900、932×430 比對非泰佐洛與泰佐洛戰鬥；驗證金流不外洩、兩階段三段液面高度與固定圖框位置，以及三次命中、當回合替補、舊角色清流、變身保留金流、固定 40% 承傷與正常擊倒。 |
| `public/board_battle.html`、`public/js/board_battle.js`、`public/js/board_game.js`、`scripts/battle_attribute_tesoro_scope_qa.js`（泰佐洛黃金偶與角色圖完全同步 V253） | 原角色圖與黃金偶共同置於 `playerPortraitMotionLayer`，泰佐洛黃金化時由同一容器執行攻擊／受擊／連擊動畫；一般戰鬥維持原位置且黃金層 `hidden`。正式 query 為 `20260818-tesoro-gold-motion-sync-v75`。 |
| `public/js/board_game.js`、`public/board_game.html`、`public/board_battle.html`、`public/js/board_battle.js`、`scripts/battle_attribute_tesoro_scope_qa.js`（泰佐洛三段金流河 V254） | 第一階段改為每次敵方成功命中固定增加一段，三段全滿即在同回合沿用瀕死替補流程選人；舊角色退到後排立刻清空，新角色下回合才行動。畫面以固定在玩家圖框的 35%／68%／全滿金色液面呈現，不需對齊不同角色身形，也不跟人物攻擊／受擊位移；Golden Tesoro 第二、三階段不變。正式主頁／戰鬥頁 query 為 `20260818-tesoro-gold-river-v119`／`v76`。 |
| `public/board_zephyr_explosion_story_preview.html` | 澤法炸藥岩爆炸五幕獨立比對頁；一次一幕，以點擊左右區域或方向鍵切換，圖片不含文字，幕名／字幕由 HTML 疊入。此頁不參與正式結算，也不更動原按鈕排版。 |
| `public/images/board/story/postgame_zephyr_explosion/scene_01_countdown_v1.webp`～`scene_05_new_world_catastrophe_v1.webp` | 正式戰鬥引用的五張 1672×941 彩色漫畫 WebP；依序為倒數歸零、引爆、終結點崩壞、海床連鎖與新世界陷落，字幕由戰鬥頁 HTML 疊入。 |
| `public/images/board/story/postgame_zephyr_explosion/incoming/` | 五張 ImageGen 彩色漫畫 PNG 原始來源；只供保留與再製，正式頁不得直接引用。 |
| `public/images/board/story/postgame_zephyr_explosion/ZEPHYR_EXPLOSION_STORY_IMAGEGEN_PROMPTS.md` | 澤法爆炸五幕的完整生成提示詞、PNG／正式 WebP 對照與接入邊界。 |
| `public/board_spar_selection_demo.html` | 二周目同格切磋準備室；獨立開啟仍可預覽，`?formal=1` 時由 `board_game.js` 嵌入並透過 `postMessage` 接收雙方六人即時資料、送回秘密選角與鎖定指令。角色卡、詳情框、力／速／技盾牌與置中規格沿用 V345；對手詳情與 DOM 不輸出攜帶物。 |
| `public/images/board/spar_ui/` | 切磋準備室視覺素材。`spar_selection_panel_frame_v1.webp` 是 1672×941 準備室主框；`spar_character_card_overlay_frame_v1.webp` 是 1086×1448 RGBA 小卡鏤空覆蓋框；`spar_character_detail_overlay_frame_v1.webp` 是 1536×1024 RGBA 詳情覆蓋框，框外、人物窗、名稱窗、六個能力孔與資訊窗皆為真透明，按鈕保留實底。`incoming/` 保存 ImageGen／透明校正 PNG，三份 `.prompt.md` 保存生成與處理規格；正式候選頁不引用 `incoming/`。 |
| `scripts/spar_selection_demo_qa.js` | 以 Chrome 在 1600×900、1024×768 操作切磋準備室，驗證 6+6 角色、十二個盾牌內屬性且零個舊徽章／情報鍵、小卡人物窗／框外 Alpha=0、卡片與框均保持 3:4 且四邊誤差 ≤1px、人物裁切窗固定在左右 17.3%、上 10.2%、下緣 65.9% 且隱藏溢出、框／人物／姓名／資料列水平中心皆為 50%、屬性中心對準盾牌、姓名／資訊垂直中心分別為 71.4%／86.9%、點對方整卡開啟詳情、詳情框各動態孔 Alpha=0 且框體／按鈕不透明，並逐一比對人物、實體盾面屬性、姓名、標題、六個能力、資訊區與返回鈕的正規化中心座標；另外實際開啟力、速、技三種詳情確認內容。另驗證詳情不洩漏攜帶物且不壓到返回鈕、秘密選三人、鎖定／揭曉及頁面無 overflow，並輸出準備室與詳情截圖。 |
| `public/js/board_game.js`、`public/board_game.html`（二周目同格 PK V346～V347） | 船長指令／同格停靠邀請、正式準備室 overlay、雙方對稱三人滿狀態 runtime、攜帶物雙邊結算、倒下替補、結果返回與手動存檔隔離。V347 起每逢參戰者的地圖回合只結算一個 PK 輪次，當回合玩家先選、對手回應；結算後把 runtime 暫存於 `activeSpar.battleSnapshot` 並清除全域 `battleState`，因此中間的非參戰玩家仍照原順序走普通回合。正式主頁 query 為 `20260827-spar-turn-order-v347`。 |
| `server/index.js`（PK 快照授權 V346） | 延續 `BOARD_GAME_STATE` 完整快照架構；允許該場兩名真人參戰者送出 `spar-*` 與 `isSparBattle` 更新，維持階段／回合／玩家位置不變檢查，拒絕非參戰 socket 改寫。沒有新增 Socket.IO event。 |
| `scripts/spar_formal_battle_qa.js` | 正式頁端對端驗證：二周目同格邀請、五欄船指令、6+6 秘密選三、滿 HP／PP 三對三、己方裝備可見／對方裝備隱藏、雙方裝備 runtime、替補與主線資料隔離；另以 A／B／C／D 四人斷言 A 選→C 回應→B 普通回合→C 選→A 回應→D 普通回合。若隨機暴擊造成自然瀕死，QA 會先完成合法替補再檢查回合交棒，不把正常等待換人誤判成卡死。 |
| `scripts/spar_lan_sync_qa.js` | 以三個獨立瀏覽器 context 加入同一 Socket.IO 房間；驗證 A/C 切磋一輪後把戰況暫存並換 B、B 可正常換到 C、C 能恢復戰況、同步版本依序遞增，以及非參戰 B 在 C 的 PK 回合改寫狀態時被 `not_your_turn` 拒絕。 |

發布前補強（2026-09-19）：大型戰鬥觀看畫面以既有事件分段傳送並完整還原，保留每段 64 KiB 上限；新增 board_battle_visual_transport_qa.js 及本輪 board_spectator_release_verify.js，桌面清單加入播放模組。詳見 BOARD_SPECTATOR_PLAYBACK_20260919.md。

- 戰鬥頁深度：public/js/board_character_depth.js、public/css/board_character_depth.css、public/images/board-depth/v1/manifest.json；發布器 scripts/build_board_battle_depth_release.js；設計及驗證 docs/BOARD_BATTLE_DEPTH_20260923.md。

### 2026-09-23 CPU 合法選招候選

`public/js/board_game.js` 的 `devObserverUsableBattleMoves` 在 `chooseDevObserverBattleMove` 評分前依實際共鬥角色 runtime 過濾 PP 與裝備限制。回合與戰鬥仍由原有 queue/resolver 控制。無合法招式且不可逃跑的最終退路仍未實作，見 DEV_WORKFLOW 的同日調查與外部 QA 證據；本次候選尚未發布。
2026-09-24：board_game.js 道具行動完成與舊存檔交棒；board_character_depth.js/css 整框傾斜；scripts/board_battle_item_handoff_qa.js、board_battle_frame_tilt_qa.js 為定向回歸；build_board_battle_recovery_release.js 為固定基線的五檔發布工具。詳 DEV_WORKFLOW。

### 2026-09-24 戰鬥停滯回歸與發布

- `public/js/board_game.js`：普通／雙世界待機合法性、CPU 無招式退路、過期行動交棒恢復與旁觀戰鬥／地圖展示順序。
- `public/js/board_battle.js`：待機按鈕、雙世界選擇、旁觀可見播放時間。`public/js/board_character_depth.js`：空角色圖之清理防重入。
- `scripts/board_battle_no_action_qa.js`：隔離本機 Socket.IO 七種無行動案例；`scripts/board_tot_musica_no_action_qa.js`：單人分隊／多人雙世界無 PP 待機與合法性防護。
- `scripts/board_battle_frame_tilt_qa.js`：整框傾斜、桌機／窄螢幕與圖層清空重建；`scripts/board_spectator_playback_browser_qa.js`：多人動畫、狀態與終止展示回歸。
- `scripts/build_board_stall_completion_release.js`：固定 2d0e40572a 基線的五程式檔離線候選、讀回核驗與明確 promote。

2026-09-24：public/js/board_water_seven_depth.js 為水之七島獨立呈現模組，board_water_seven_depth_data.json 為 36 視角數字深度資料；scripts/build_water_seven_ship_depth.py 負責離線推論、water_seven_ship_depth_qa.js 比對布局、water_seven_ship_function_qa.js 比對正式改造功能，build_water_seven_ship_release.js 建立限定發布候選。詳 BOARD_WATER_SEVEN_DEPTH_20260924.md。

2026-09-24：scripts/build_water_seven_ship_cors_release.js 固定 9a74f0467 基線，限定四程式更新，處理正式 CDN texture 快取的 CORS 讀取；原資料與素材不變。


## 2026-09-27 Launcher 1.2.3 radial icons

desktop/launcher-room.js／launcher-room.css／launcher.html：半圓輪盤、簡單inline SVG、海洋藍綠和淡金色；launcher-life-room.js：既有動作與二級內容面板。scripts/launcher_radial_fixture.js／launcher_radial_qa.js：13項Chromium隔離測試；desktop_launcher_package_qa.js：來源及封裝檢查。tools/launcher-room/presentation-v123/validate_historical_presentation.js、validate_release.js、validate_review_draft.js、validate_gate_qa.js：歷史保護及新審查閘門；render_inline_contact.js：從實際CSS產生六圖示預覽；review-evidence：最終截圖、報告。docs/LAUNCHER_ROOM_RADIAL_20260927.json：模型審查及SHA。此版沒有新增生圖PNG、opui允許項或extraResources。


## 2026-09-27 Launcher 1.2.4 interaction fixes

高清同稿 atlas：public/images/launcher_room/motion_v4、acting_v4；來源、480格原稿一致性及160組DPR品質檢查：tools/launcher-room/hd-v4。角色停留／滑鼠輪盤回歸：scripts/launcher_interaction_qa.js；新版13項輪盤回歸：scripts/launcher_radial_v124_qa.js。不可改寫的前版審查由 presentation-v124/validate_historical_radial.js 讀取精確 Git 版本；本版審查 docs/LAUNCHER_ROOM_INTERACTION_20260927.json。

## 2026-09-27 Launcher 1.2.5 reserved crew

- desktop/launcher-reserved-crew.js：四角客戶端資料、預載URL、台詞與關係；沒有開放權威。
- config/launcher-crew-release-v1.json、server/launcher-crew-release.js：逐角首度開放設定、能力版本、相容投影與寫入保護。
- desktop/auth-service.js、launcher-room.js、launcher-room-motion.js、launcher-life-actions.js、launcher-life-data.js、launcher-room-dialogue.js、launcher-life.js、launcher-life-room.js、launcher-profile-shop.js、launcher.html：能力傳遞、資料整合、原十角保留與錯誤提示。
- server/index.js、launcher-profile-shop.js、launcher-life.js、launcher-life-store.js：在聚合／發獎前校驗發布與客戶端支援。
- public/images/launcher_room/reserved_v1：四角68個預載素材；desktop/main.js及package.json／lock負責protocol允許項、封裝與版本。
- tools/launcher-room/reserved-v1：GPT原圖／提示詞／收據、完整身體匯入器、選圖與來源SHA、實際pixel QA及contact sheets。
- scripts/launcher_reserved_crew_server_qa.js、launcher_reserved_crew_client_qa.js、launcher_reserved_crew_browser_qa.js：伺服器隔離驗證、客戶端契約與真Chromium隱藏／逐角開放驗證。
- scripts/launcher_reserved_crew_art_browser_qa.js：四角實圖在DPR1／2的逐格原生裁切、四向實際路徑、選角朝南停留及生活動作；測試fixture的開放設定不寫入正式角色開關。
- tools/launcher-room/presentation-v125、docs/LAUNCHER_RESERVED_CREW_20260927.json：保留歷史發版證據，綁定本版程式、真圖與模型目視；desktop_launcher_package_qa.js納入本版門檻。


## 2026-09-27 Launcher 1.2.6 announcements and Ace

- desktop/launcher-announcements.js、launcher-announcements.css：公告列表、分類、正文、未讀、帳號快取與受限 CTA。
- desktop/launcher-updates-ui.js：更新提示前往本次更新說明。
- config/launcher-announcements-v1.json：具 ID、日期、scope、版本、正文、發布條件的人工更新公告。
- server/launcher-announcements.js：設定驗證、發布紀錄、帳號已讀記錄與 release gate；server/index.js 與 desktop bridge 串接兩個 launcher event。
- config/launcher-crew-release-v1.json：rosterRevision 2；只將 ace 改 true，其餘預載角色 false。
- scripts/launcher_announcements_server_qa.js、launcher_ace_release_qa.js、launcher_announcements_client_qa.js：当前服務／艾斯／實際瀏覽器 QA。
- tools/launcher-room/presentation-v126：當前發布門檻、原 1.2.5 committed runtime 隔離驗證、拒絕案例與新增小量證據。review-evidence/formal-merge 固定原 formal Board 檔案 SHA，只容許加入兩個公告 event。
- docs/LAUNCHER_ANNOUNCEMENTS_20260927.json：最終當前版本來源与證據凍結（通過實際 QA 後建立）。

- scripts/launcher_announcements_production_visual_qa.js：載入本次實際兩篇公告的瀏覽器捕捉，驗證自然捲動及前往艾斯商品。

- scripts/launcher_profile_bgm_server_qa.js 與對應 client BGM QA：驗證已儲存歌曲對本人／訪客的投影、權限、金幣不變，以及真實瀏覽器的自動播放生命週期。
- tools/launcher-room/presentation-v126/review-history/before-profile-bgm：已被新增需求取代的第一輪原始 review／來源／圖像證據；ARCHIVE.json 保留原SHA與映射，不能冒充最終驗收。

- scripts/launcher_profile_bgm_client_qa.js、review-evidence/PROFILE_BGM_CLIENT_QA.json：真實瀏覽器原生音訊的本人／訪客自播、聽者控制及生命週期；可注入的拒絕播放／延遲案例須與真實音訊分開標明。

- scripts/desktop_launcher_package_qa.js → presentation-v126/validate_release.js：目前公告內容門檻的實際入口；三款獨立遊戲 publisher 沒有新增自動公告掛接。

## 2026-09-28 Launcher 1.2.7 crew challenges and Robin

- desktop/launcher-room-minigames.js/.css: dialog, controls, playfield, character lines, recovery/retry/results and responsive layout.
- desktop/launcher-life-room.js: character wheel entry and room attention lifecycle.
- desktop/auth-service.js: allowlisted minigame commands on the existing life bridge.
- server/launcher-minigames.js: private sessions, random challenges, server scoring and validation.
- server/launcher-life-store.js: profile transaction, shared work/training resources and once-only wallet settlement.
- public/images/launcher_room/minigames_v1/: GPT deck and three transparent supply-crate WebPs.
- tools/launcher-room/presentation-v127/: new art provenance and current visual/QA evidence. Historical evidence remains unchanged.
- scripts/launcher_minigames_server_qa.js and launcher_minigames_client_qa.js: isolated SQL and real Chromium gameplay checks.
- config/launcher-announcements-v1.json: append-only notices including this release.
- desktop/package.json, package-lock.json, main.js and launcher.html: version, explicit packaging, resource allowlist and entrypoint integration.

## 2026-09-28 Launcher 1.2.8 room expansion and work variety

- `server/launcher-minigames.js`：四種工作 challenge 與答案驗證；舊 supply/session 相容。
- `server/launcher-life-store.js`：沿用帳號鎖、工作配額、金幣帳本與領獎冪等。
- `server/launcher-profile-shop.js`、`desktop/launcher-life-data.js`、`desktop/launcher-room.js`：新增商品、工作站、固定尺度、四向占格與可達操作面。
- `desktop/launcher-room-minigames.js/.css`：工作選擇卡、食材順序、管路旋轉、海圖導航及鍵盤／窄版互動。
- `public/images/launcher_room/scenes/{sunny-workshop,sunny-aquarium}.webp`：1600×900 留空地板場景。
- `public/images/launcher_room/furniture/` 與 `furniture_views/`：六件商品縮圖與 24 張 384×384 四向透明家具。
- `tools/launcher-room/expansion-v128/`：GPT 來源、重畫紀錄、匯出／素材 manifest、歷史快照、現行 gate 與實際 QA evidence。
- `docs/LAUNCHER_ROOM_EXPANSION_20260928.json`：新版凍結來源與驗證綁定（完成後產生）。


## 2026-09-28 Launcher 1.2.9 loading optimization

- `desktop/main.js`, `desktop/auth-service.js`, `desktop/launcher.js`: safe first paint, account/cache verification and ordered launcher state updates.
- `desktop/launcher-life.js`, `desktop/launcher-life-room.js`, `desktop/launcher-life-actions.js`: lazy room action atlas loading and specialized action fallback.
- `desktop/launcher.html`, `.css`, `launcher-profile-shop.js/.css`, `desktop/package.json`: WebP launcher art references and explicit packaged resource list.
- `public/images/game_launcher/*.webp`, `public/images/desktop_launcher/*.webp`: 20 lossless variants; source PNGs retained. `docs/LAUNCHER_LOADING_ART_20260928.json`: hash/dimension/pixel review.
- `scripts/desktop_launcher_startup_qa.js`, `launcher_life_lazy_loading_qa.js`, `launcher_life_lazy_browser_qa.js`, `launcher_loading_webp_qa.js`: focused performance and visual checks.
- `tools/launcher-room/loading-v129/historical-status.json`: SHA-pinned result of the original 1.2.8 release gate. `scripts/desktop_launcher_package_qa.js`: current package gate and historical status verification.
- `config/launcher-announcements-v1.json`: 1.2.9 gated update notice.
- `scripts/launcher_129_announcement_qa.js`: isolated check that 1.2.9 notice stays hidden on 1.2.8, appears after verified release, and records reads.

## 2026-09-28 Launcher 1.2.10 shop and room visual repair

- `desktop/auth-service.js`, `server/launcher-profile-shop.js`, `server/launcher-life.js`, `desktop/launcher-profile-shop.js`: updated room-product purchase allowlist, collection after room capacity, arrival retention and player-facing purchase messages.
- `desktop/launcher-life-actions.js`, `desktop/launcher-life-room.js`, `desktop/launcher-room.css`: HD action routing and three measured pose-height corrections.
- `public/images/launcher_room/life_hd_v2/`: 116 current 256px life atlases. `tools/launcher-room/life-hd-v2/build_hd.py` and `manifest.json`: reproducible original-PNG crop export with SHA and geometry records; historical `life_v1` remains in source.
- `desktop/main.js`, `desktop/package.json`, `desktop/package-lock.json`, `scripts/desktop_launcher_package_qa.js`: 1.2.10 resource allowlist, explicit installer assets, version and source/package validation.
- `config/launcher-announcements-v1.json`, `scripts/launcher_1210_announcement_qa.js`: version-gated release notice and isolated publication/read test.
- `scripts/launcher_shop_purchase_gate_qa.js`, `launcher_life_hd_browser_qa.js`, `launcher_character_proportion_qa.js`, `launcher_character_scale_audit.py`: account-isolated shop transaction, Chromium action clarity, pose-scale and image-geometry checks.
- `tools/launcher-room/scale-v1210/review-evidence/`: actual desktop/narrow Chromium screenshots and complete released-character proportion report.


## 2026-09-28 Launcher 1.2.11 independent room scenes

- `server/launcher-profile-shop.js`: `launcherRoomsV2` normalization, legacy `launcherRoomV1` active mirror, owned scene/item checks, one item per scene map, global room revision and friend projection.
- `server/launcher-crew-release.js`: checks reserved characters in inactive scenes and filters projected crew for older clients.
- `server/launcher-life.js`, `server/launcher-life-store.js`: ongoing work remains valid across display switches only while character and furniture station stay in the same deployed scene.
- `server/index.js`, `desktop/auth-service.js`: carry and validate the optional `scenes` map through the existing `LAUNCHER_ROOM_SET` event; legacy flat payloads remain accepted.
- `desktop/launcher-room.js`, `launcher-room.css`, `launcher.html`: owner scene switcher, separate scene editing, item transfer, active scene caption and visitor view.
- `scripts/launcher_multiscene_qa.js`, `launcher_multiscene_browser_qa.js`: isolated SQL and real Chromium scene persistence/visibility checks. Existing purchase and life server QA cover legacy room writes and work rewards.

## 2026-09-28 Launcher 1.2.11 shop, music and proportion files

- `desktop/launcher-profile-shop.js/.css`, `launcher.html`: music preview, owned-song selection, next-track and owner/visitor playback controls.
- `server/launcher-profile-shop.js`, `server/index.js`, `server/desktop-distribution.js`, `desktop/auth-service.js`, `main.js`, `preload.js`: validated playlist ownership/persistence, Socket and Electron bridge, plus scene purchase/use allowlist.
- `desktop/launcher-room.css`: Ace and Sanji whole-sprite aspect correction shared by still, walking and action poses.
- `desktop/package.json`, `package-lock.json`, `config/launcher-announcements-v1.json`: 1.2.11 version and release-gated notice. `scripts/desktop_launcher_package_qa.js` preserves 1.2.10 HD source provenance and verifies the new package version.
- `scripts/launcher_shop_purchase_gate_qa.js`, `launcher_shop_music_preview_qa.js`, `launcher_bgm_playlist_qa.js`, `desktop_distribution_gate_qa.js`: focused catalog, audio, playlist and desktop routing checks.
- `.gitattributes`: keeps the frozen 1.2.8 acceptance receipt LF byte-for-byte for its existing source SHA gate on Windows checkouts.

## 2026-09-28 Launcher 1.2.12 房間時令與切換檔案

- `desktop/launcher-room-ambience.js/.css`：六場景本機時段、季節、每日場景天氣，室內海面／舷窗遮罩、雨雪、雷光與低動態處理。
- `desktop/launcher.html`、`desktop/launcher-room.js/.css`：房間演出接線、海面左右半透明箭頭、立即預覽與循序儲存、已購場景佈置及 390px 入口。
- `desktop/launcher-life-room.js`：「今日方針」選單接線移除；自動分工入口保留。
- `desktop/package.json`、`desktop/package-lock.json`、`scripts/desktop_launcher_package_qa.js`：1.2.12 版號、演出檔案封裝與來源檢查。
- `config/launcher-announcements-v1.json`、`scripts/launcher_1212_announcement_qa.js`：受啟動器版本門檻保護的 1.2.12 更新公告與 PGlite gate。
- `tools/launcher-room/ambience-v1212/qa.js`、`scripts/launcher_scene_navigation_qa.js`：六景桌機／窄版天候畫面和隔離 PGlite＋Chromium 佈置、切換、重載、訪客驗證；報告在 `D:/Codex_QA/launcher-room-ambience-1.2.12/` 及 `D:/Codex_QA/launcher-scene-ambience-ui-1.2.12/scene-navigation/`。
- `tools/launcher-room/ace-lean-v1212/`、`public/images/launcher_room/reserved_v2/ace/`：艾斯原稿、重製程式、逐格 manifest、17 張新版全身 WebP；`desktop/launcher-reserved-crew.js`、`desktop/main.js` 對應角色動作索引與 `opui://` 素材白名單。
- `public/desktop/launcher-release-v1.json`、`public/desktop-download.html`：1.2.12 已簽署安裝檔清單與下載頁；封裝、R2 完整下載、正式來源同步及公開端讀回證據分別在 `D:/Codex_QA/launcher-room-weather-1.2.12-release-r2/` 與 `D:/Codex_QA/launcher-room-weather-1.2.12-release/`。

## 2026-09-29 Launcher 1.2.13 角色日常與對話檔案

- `desktop/launcher-life.js`、`desktop/launcher-life-room.js`：角色日程、偏好活動與房間家具選擇；指派目的地與到達後反應。
- `desktop/launcher-room-dialogue.js`、`desktop/launcher-room.js`、`desktop/launcher-room.css`、`desktop/launcher.html`：角色與人物關係對白、時段／季節／天氣情境、輪盤的指派移動操作和房間互動。
- `config/launcher-announcements-v1.json`、`server/launcher-announcements.js`、`desktop/launcher-announcements.js`、`desktop/launcher-announcements.css`：圖文公告的版本門檻、路徑驗證、清單縮圖與詳情主圖。
- `public/images/launcher_announcements/launcher-life-1.2.13.webp`、`tools/launcher-room/announcement-v1213/`：重畫的更新主圖、原稿及 SHA manifest；`desktop/main.js`、`desktop/package.json`、`desktop/package-lock.json` 封裝本機媒體與 1.2.13 版號。
- `scripts/desktop_launcher_package_qa.js`、`scripts/launcher_1213_announcement_qa.js`、`scripts/launcher_announcements_client_qa.js`、`scripts/launcher_life_routine_qa.js`、`scripts/launcher_room_assignment_browser_qa.js`：封裝、公告、角色日常與實際 Chromium 指派操作的定向 QA。

## 2026-10-01 Launcher 1.2.15 海釣與生活海景檔案

- `server/launcher-minigames.js`、`server/launcher-life.js`、`server/launcher-life-store.js`：海釣題目／答案與每輪伺服器截止判定、四種魚收藏、展示權限與上限、原工作錢包帳本。
- `server/launcher-profile-shop.js`、`desktop/launcher-life-data.js`、`desktop/launcher-room-dialogue.js`：四件家具商品、工作站、夥伴活動及對話。`config/launcher-crew-release-v1.json`：薩波／羅開放、漢考克維持關閉。
- `desktop/launcher-room-minigames.js/.css`：海釣魚影提示與原四種工作新畫面；`desktop/launcher-room-aquarium.js/.css`、`desktop/launcher-room.js`：背景窗優先、同場單一魚缸游魚，避免重複；`desktop/launcher-room-ambience.js/.css`、`desktop/launcher.html`：透明船體後方的動態海天、全船同日天候與夜間暴風暗度。
- `public/images/launcher_room/scenes/*-cutout-v3.webp`、`sea/ocean-*.webp`：六個透明船體與時段／雷雨海面；`fish_v1/`、`furniture/`、`furniture_views/`、`minigames_v1/`：四種魚、四件家具四向圖與工作場景。圖像清單及 SHA 在 `tools/launcher-room/release-v1215/manifest.json`。
- `public/images/launcher_room/reserved_v3_previews/`、`tools/launcher-room/reserved-v3/`：十名未上架角色的鎖定預覽、來源及製作進度；`public/images/launcher_room/reserved_v3/vivi/`：薇薇 17 張／81 格鎖定候選動作圖，僅供封裝預載，不接商城或出場。
- `config/launcher-announcements-v1.json`、`public/images/launcher_announcements/launcher-life-fishing-1.2.15.webp`、`scripts/launcher_1215_announcement_qa.js`：版本門檻圖文公告及本機隔離驗證。
- `desktop/auth-service.js`、`desktop/main.js`、`desktop/package.json`、`desktop/package-lock.json`、`scripts/desktop_launcher_package_qa.js`：資源允許清單與 1.2.15 封裝門檻；`scripts/launcher_fishing_server_qa.js`、`launcher_fishing_client_qa.js`、`launcher_furniture_weather_browser_qa.js`、`launcher_work_art_client_qa.js`、`launcher_1215_crew_release_qa.js`：定向 PGlite／Chromium 驗證。
- `public/desktop/launcher-release-v1.json`、`public/desktop-download.html`：已簽署的 1.2.15 版本／安裝檔 SHA-256 清單與下載頁回退連結；公開讀回證據另存 `D:/Codex_QA/launcher-life-fishing-weather-1.2.15-release-r4/publish/`。

## 2026-10-04 Board 功能島初訪劇情

- `public/js/board_game.js`：10 種功能島的劇情定義、首訪旗標正規化、落點與進島服務銜接，以及完成後返回原功能的邏輯。
- `public/images/board/story/backgrounds/island_intro/*.webp`：商店、醫院、酒館、任務、研究所、競技場、水之七島、司法島、推進城、海軍本部的 10 張全螢幕場景圖。
- `public/images/board/story/speakers/luffy_pre_timeskip_enies.webp`、`luffy_pre_timeskip_war.webp`：司法島與推進城／頂上戰爭時期的魯夫對話立繪，不覆寫既有後期立繪。
- `scripts/board_feature_island_intro_qa.js`：首訪、略過／完整播畢、回到原功能、重訪、舊存檔、任務事件、素材及桌機／窄視窗 Chromium 測試。`scripts/build_board_island_intro_release.js`：只為本次 Board 程式及 12 張圖建立可核對的發布候選。

### 首訪劇情校正（2026-10-04，已公開驗證）

- `public/js/board_game.js`：修正商店、醫院及三座關鍵島台詞；象主背上市集選用專屬市場背景，酒館魯夫與水之七島佛朗基指定時期立繪；海軍本部入口面板加專用 class。
- `public/board_game.html`：首訪劇情立繪實色圖層及桌機／窄視窗位置、海軍本部入口面板視覺。
- `public/images/board/story/backgrounds/island_intro/shop_zou_market.webp`：象主背上市集首訪場景；`public/images/board/story/speakers/luffy_pre_timeskip_tavern_invite.webp`：酒館魯夫專用立繪。`franky_pre_timeskip_shipwright.webp` 是前版水之七島首訪素材，本版由保利接待，不再引用；既有素材不覆寫。
- `scripts/board_feature_island_intro_qa.js`：增加象主市場與人物時期素材核對；`scripts/build_board_island_intro_corrections_release.js`：以已發布 Board 清單為基底建立限定修正檔案的候選，保留 Card、Chess 與其他 Board 素材記錄。

### 島上人物對話立繪（2026-10-04）

- `public/js/board_game.js`：十種首訪劇情的三句人物往返與逐句說話者立繪對應；水之七島改由船塢配置的保利接待，競技場不新增虛構主持人。
- `public/images/board/story/speakers/island_intro_{shopkeeper,spandam,magellan}.webp`：店主、斯潘達姆及麥哲倫三張新透明對話立繪；瑪姬、摩爾岡斯、保利、青雉及草帽團沿用既有透明素材。
- `scripts/board_feature_island_intro_qa.js`：逐島人物配置、逐句立繪解碼、象主市場、重名島名與服務返回等 19 個 Chromium 情境；`scripts/build_board_island_dialogue_release.js`：以先前公開 Board 清單為基底，只加入 `public/board_game.html`、`public/js/board_game.js` 及上述三張新圖，保護 Card、Chess 與其他 Board 素材。`scripts/build_board_island_dialogue_copy_release.js` 從已提交的中繼套件只更新兩個 Board 程式檔。

### 醫院島可樂克斯人物修正（2026-10-04）

- `public/js/board_game.js`：醫院島首訪的可樂克斯／娜美三句與專用立繪路徑；醫院服務音樂移除原喬巴人物標籤，研究所喬巴對話不變。`public/board_game.html`：更新 Board 主程式快取查詢版本。
- `public/images/board/story/speakers/island_intro_crocus.webp`：新增可樂克斯透明對話立繪，既有人物圖片未覆寫。

### 可樂克斯半身立繪替換（2026-10-04）

- `public/images/board/story/speakers/island_intro_crocus.webp`：同路徑替換為依使用者參考圖製作的 1024×1536 透明半身像；其他角色立繪及 `public/js/board_game.js` 路徑不變。
- `scripts/build_board_crocus_portrait_release.js`：從已發布 Board package 建 image-only 候選，只允許上述既有圖的 SHA／大小變化，保持 Card、Chess 與其餘 Board manifest 記錄。
- `scripts/board_feature_island_intro_qa.js`：醫院首訪逐句說話者及立繪核對；`scripts/build_board_hospital_crocus_release.js`：建立只含本次 Board 程式與新立繪的候選，實際驗證及公開部署須另記錄。


## 2026-10-06 — 釣魚 r17（候選，發布驗證進行中）

- 正式來源：D:/Codex_Release_Worktrees/launcher-flick-reward-r12。參考玩家提供 53.55 秒 PC 遊玩錄影；沒有宣稱直接試玩參考遊戲。
- 新 V5 flick 回合有魚距及魚體力；兩者歸零才上岸。一般收線增益乘 0.48；消耗乘 1.9，放線回復至少 14/秒。魚體力降低會削弱衝刺拉力。
- 成功甩竿存 1 格（最多 6）；3 格可向上爆拉，6 格可按 X 或按鈕進入 8 秒、6 鍵方向判定。伺服器逐鍵驗證；成功必殺減魚體力 55、距離 8；爆拉減距離 15、魚體力 12。方向提示中上鍵優先回應提示。
- 13 位已開放角色的技能取自原作招式，釣魚用途是本啟動器改編。正常比例透明立繪持個人釣竿，配合 cut-in、招式色彩與水面衝擊動畫；不使用 Q 版必殺圖。
- 六釣場重画第一人稱前方水面，水平遠岸及遠近水紋。魚線仍從實際動畫竿尖追蹤到入水點，水花保持竿後圖層。
- fishingRodLevels 為角色 id 到等級的映射。缺少映射時把既有付費 fishingRodLevel 保留給各擁有角色；後續 recipientId 指定個人改裝，原子扣款、重播去重，回合開始時固定該角色等級。未開放角色不新增販售。
- 修改：server/launcher-fishing-v5.js、launcher-minigames.js、launcher-life.js、launcher-life-store.js；desktop/launcher-room-minigames.js/css、launcher-life-room.js、launcher-room-aquarium.js；public/images/launcher_room/fishing_v6；釣魚 QA 腳本與公告。
- 已執行：新玩法 66 檢查（36 魚）、釣竿 PGlite 59 檢查（含角色獨立改裝）、舊 V5 1211 檢查、desktop 瀏覽器 112、六場景 15；npm start 43217 及 board_start HTTP 200。未連正式玩家帳號，不將自動 QA 視為真人體驗。後续素材與發布證據见 D:/Codex_QA/launcher-fishing-r17。

- 最終驗證：必殺技鍵盤與持竿立繪 desktop/minimum 共15檢查通過；原版 V5 flick 2296、PGlite life21、公告82、minimum110。修復 QTE 更新 DOM 時的鍵盤焦點中斷。13張持竿圖已逐張/合圖審查並轉WebP。
- 簽署 r17：58項；R2新增23個blob，唯一差分6,790,607 bytes。R2 HEAD/GET/SHA全通過；隔離 revision16 快取升至17、驗證全部內容與重查不重載已通過。公開部署仍待讀回。

- 公開部署完成（2026-10-06）：Render dep-db1u8nff3r2c73evdtrg 顯示 Deploy succeeded | Live，來源 e2b6a88568db265bbf20ac55d271abb91a6a3ce3；正式 PostgreSQL 連線成功。公開 r17 清單 SHA256 f3136c085c8dacdf7a98285d1c28cbc2956750e5bca6fb342e52b484e26594da 完全一致。
- 已備份實際 launcher-content-v1 快取到 D:/Codex_QA/launcher-fishing-r17/actual-cache-before-r17，再以公開來源升級16→17；58項讀回校驗、6,790,607 bytes 唯一差分、重查零下載通過。真人帳號實際釣魚驗收未執行。


## 2026-10-06 — 釣魚 r18（水面目標與爆拉，候選發布）

- 參考玩家 PC 錄影21秒畫面核對：水面白色魚剪影、紅環和下方米數；上方獨立分格魚體力條。沒有採用徽章方案；既有捲線錶保留，新 power UI 隱藏重複的橫向釣竿魚距軌道。
- 上岸判定修正為魚距歸零或魚體力耗盡，任一達成即進入伺服器上岸流程；魚線強度耗盡仍優先斷線。simulate 開始即核對終局，避免0 m被下一步魚逃脫重新拉走。未上岸魚距顯示至少0.1 m，避免小數四捨五入顯示假的0 m。
- powerMode 基礎收線倍率0.48→0.30（約慢37.5%），個人升級增益顯示更新至每級0.135／秒。每個3.7～4.4秒階段提供方向甩竿，包括平穩階段；維持各魚風格的警告時間及2.6秒按鍵窗口。舊非power V5時間與收線倍率維持原值。
- 爆拉五段左、右、左、右、上動作、竿身彎曲與捲線器加速。五段音效使用已載入的本機Foley和不同音高／左右聲像合成，離開畫面或失焦停止；沒有新增外部聲音下載。
- 上岸時保存最近爆拉／必殺技展示資訊到 session.feedback.powerFinish；前端先展示1.5／2.6秒再結算，不讓造成最後一擊的技能畫面消失。伺服器仍決定漁獲，視覺延時不能重複領取。
- 檔案：server/launcher-fishing-v5.js、launcher-minigames.js；desktop/launcher-room-minigames.js/css；public/images/launcher_room/fishing_v6/fish-target-silhouette.webp；公告圖、config/launcher-announcements-v1.json、相關釣魚QA腳本。
- 驗證：新玩法67檢查（包含真實answer路由0m但有體力的結算）；甩竿3204檢查、36魚144情境、1764次甩竿；desktop與960×640必殺／爆拉／魚標／直接上岸27項瀏覽器檢查，無JS錯誤或缺圖；公告82檢查；npm start 43218、board_start HTTP200。一般QA不是正式玩家帳號體驗；公開部署證據待讀回。LATTICE目前無可呼叫API，未宣稱持久任務紀錄。

- r18簽署候選：60項、SHA256 296c85436fe1aae0cb883b01834bdcad82ff84157461cb189d0425f272dd7fdb。R2 changed blobs HEAD/GET/size/SHA通過；隔離17→18僅下載589524 bytes，60項校驗、重查零下載通過。被拒絕的徽章原稿僅刪除該單一1,504,285 bytes檔案，未接入專案；魚剪影素材保留。

- r18公開部署完成：2026-10-06 08:43:52（台北），Render dep-db243ueq1p3s73e8o8a0 顯示 Deploy succeeded | Live；來源50c00efa837dbbd6ff1b4a2d0c4dc01d467ede2e，新服務PostgreSQL ready。公開revision18清單 SHA256 296c85436fe1aae0cb883b01834bdcad82ff84157461cb189d0425f272dd7fdb完全一致。
- 實際快取先備份至D:/Codex_QA/launcher-fishing-r18/actual-cache-before-r18；公開17→18下載589,524 bytes，60項讀回校驗與重查零下載通過。新公告包含本次實際魚標／體力條畫面。正式玩家帳號操作驗收未執行。


## 2026-10-06 — 釣魚 r19 必殺技輸入與甩竿恢復

- desktop/launcher-room-minigames.js/css：固定六步方向列、輸入立即顯色與短音效；伺服器回應確認進度，按鍵佇列保持順序。按錯／逾時後恢復 overlay 焦點並清空舊必殺鍵，處理普通甩竿／控制佇列；長按連發不進入普通控制。
- server/launcher-fishing-v5.js：取消70ms過快誤判，各次仍消耗一個正確序列步驟，六步後才造成一次技能傷害。失敗／逾時後700ms恢復下一個魚行為階段，沿用不同魚風格提示。
- scripts/launcher_fishing_power_qa.js、launcher_fishing_v5_browser_qa.js：錯鍵與逾時後甩竿、快速方向輸入、鍵盤連發與延遲回應回歸。config/launcher-announcements-v1.json 新增附實際畫面的 r19 公告，素材 images/launcher_announcements/launcher-fishing-rhythm-r19.webp。
- 目前新玩法78檢查、甩竿3204檢查通過；npm start 43219及board_start HTTP200。未設定本機DATABASE_URL，瀏覽器帳號／最後獎勵儲存使用fixture，實際answer核心；正式玩家帳號驗收未執行。最終瀏覽器39檢查（180ms回應延遲、長按與快速連按）通過；公開部署證據待讀回；LATTICE無可呼叫API，未宣稱持久記錄。

- 簽署r19候選：61項，SHA256 8786e0ad9e7b890844d114b1546fd9bc4530fa25fe6afb1e878ab965f8470b4e。R2 changed blobs HEAD/GET/size/SHA及隔離18→19快取升級通過，僅下載465355 bytes；61項校驗、重查零下載。證據：D:/Codex_QA/launcher-fishing-r19。

- r19公開部署完成：2026-10-06 12:56:32（台北），Render dep-db27pobncjis73cb3ef0 顯示 Deploy succeeded | Live，來源bd38302eaea92e78c9c9f3dd08f1643d8f7560d0；PostgreSQL ready並連線成功。公開revision19清單 SHA256 8786e0ad9e7b890844d114b1546fd9bc4530fa25fe6afb1e878ab965f8470b4e完全一致。
- 實際r18快取已備份並核對60項素材，再由公開來源18→19下載465,355 bytes；61項讀回校驗與重查零下載通過。39項瀏覽器、78項新玩法、3204項甩竿、82項公告檢查通過。正式玩家帳號實際操作驗收未執行；完整證據D:/Codex_QA/launcher-fishing-r19/release-evidence.json。


## 2026-10-06 — 釣魚 r20 必殺命中扣血後上岸

- desktop/launcher-room-minigames.js/css：固定先出招、體力逐格扣除、歸零停留、最後漁獲結果的演出順序。必殺技能起手900ms、扣血900ms，致命演出總長3200ms；爆拉起手250ms、扣血900ms，致命演出2200ms。體力條在立繪上方，非致命技能也沿實際魚體力顯示扣除。
- server/launcher-minigames.js：powerFinish保存終局魚體力供顯示，傷害、魚距上岸規則與伺服器權威沿用；玩家領取等演出結束，不能重複發獎。
- scripts/launcher_fishing_v5_browser_qa.js：新增致命出招保留原HP、過程HP下降、0%時尚未出現漁獲、最後漁獲的檢查，desktop/960×640共45項通過；包含r19失敗／逾時後甩竿與快速按鍵回歸。新玩法78項通過；npm start 43220及board_start HTTP200。本機未設定DATABASE_URL，帳號儲存與領取使用fixture、answer使用真實核心；正式玩家帳號驗收未執行。
- config/launcher-announcements-v1.json 公告附實際0%技能畫面，public/images/launcher_announcements/launcher-fishing-impact-r20.webp。公開部署證據待讀回；LATTICE無可呼叫API，未宣稱持久紀錄。

- r20簽署候選：62項，SHA256 4f01bcb7d5594b8934c1fa98e9ed51469c3d00d2b8e4f95912d8bccfa3dfa3e9。R2 changed blobs HEAD/GET/size/SHA及隔離19→20快取升級通過，僅下載464674 bytes，62項驗證、重查零下載。證據D:/Codex_QA/launcher-fishing-r20。


## 2026-10-06 — 釣魚 r21 合併命中演出、音效與遠投深度

- r20候選通過45項必殺瀏覽器及78項新玩法檢查；因玩家追加音效／甩竿／遠投修正，取消尚未上線的Render r20（dep-db2b637avr4c73afkf7g，約1m27s），目前公開r19，合併發布r21。r20公告未單獨發布，r21包含全部變更。
- desktop/launcher-room-minigames.js/css：成功甩竿雙音880→1175、1320→1760Hz，壓低背景600ms；本機揮竿sample音量1.48→2.1，合成氣流伴奏保留65%，QTE確認短音加强。左右甩竿17→30度，24→48px；上甩34→70px，動畫0.62秒、動作狀態650ms，魚線持續依實際竿尖繪製。
- 遠投投影近70%、中50.11%、遠34%水面深度，保留既有伺服器拋投座標與魚池判定。浮標／水花隨透視縮小，取消浮標獨立scale造成的座標漂移，把縮放放入transform；浮標咬餌下沉距離也隨尺度縮小。
- scripts/launcher_fishing_v5_browser_qa.js：更新r18後已移除舊橫向軌道的測試；恢復甩竿測試核對新鮮cue，避免DOM舊提示與私有引擎時鐘的讀取競爭。必殺45項、拋竿28項、深度27項通過；音效71項與六釣場15項最終回歸待讀回。公告config/launcher-announcements-v1.json附實際0%技能圖。證據D:/Codex_QA/launcher-fishing-r21。

- r21最終甩竿71項及六場景遠投15項通過；合圖核對六個最遠落點都在水面，浮標／線端對齊。公告82項通過。簽署r21含62项，SHA256 339473011dfc107a81e91f3bbaaf2b0a1d5e0174773890a543ed548bed0f3f91；R2 changed blob HEAD/GET/size/SHA通過，隔離19→21下載465304 bytes，62項校驗及重查零下載。公開讀回待完成。

- r21公開部署完成：2026-10-06 16:54:49（台北），Render dep-db2ba57lk1mc738njobg 顯示 Deploy succeeded | Live，來源c8f50cc8cfecccd75258dc52fe7d26210707bcbe；PostgreSQL ready並連線成功。公開revision21清單 SHA256 339473011dfc107a81e91f3bbaaf2b0a1d5e0174773890a543ed548bed0f3f91完全一致。
- 已核對實際r19快取備份61項，公開19→21只下載465,304 bytes；62項讀回校驗與重查零下載通過。必殺45／甩竿71／拋竿28／遠近27／六場景15項瀏覽器檢查通過，合圖確認最遠浮標位於水面。新玩法78、公告82通過。真人正式玩家帳號操作验收未執行；完整證據D:/Codex_QA/launcher-fishing-r21/release-evidence.json。


## 2026-10-06 — 釣魚 r22 實際傷害跳字與魚／釣竿分級

- 新server/launcher-fishing-balance.js共享既有36魚收藏稀有度（未改id）；I/II/III/IV體力100/280/720/1800，基礎拉力倍率1/1.8/3/4.8，建議個人釣竿Lv0/1/2/3。竿力倍率1/1.6/2.65/4.4，收線基礎傷害每秒4/12/34/90，甩竿4/12/32/80，爆拉12/36/100/260，必殺55/160/420/1100。逆向／未對準的衝刺收線傷害×0.25，甩竿助力×1.25；竿力相对鱼拉力决定逃线、压强及距离技能效率。參考玩家PC錄影fight圖的傷害跳字，數值為本啟動器設計，不宣稱來源遊戲公式。
- server/launcher-fishing-v5.js新開power回合battleVersion2套用分級；沒有marker的舊active回合保留100HP及原數值。傷害事件由伺服器按實際扣血产生（收線每500ms聚合、技能按命中），上限16則；停止收線不扣HP。server/launcher-minigames.js公開等級／體力／事件，維持species與行為表隱藏；終局保存剩餘HP與事件供演出，不新增玩家獎勵或改漁獲id。
- desktop/launcher-room-minigames.js/css數字體力與階級／建議竿級、紅色收線／金色必殺跳字，去重伺服器事件，放開本機收線後取消尚未显示的收線跳字。仍先展示技能、扣血、歸零停留再出漁獲；普通收線耗盡亦先呈現終局體力。釣竿頁列出實際成長數值，沿用角色獨立等級及既有改裝費用。
- 測試：新增scripts/launcher_fishing_grade_qa.js共155檢查，36魚×3種seed在建議竿级釣起，四種傳說魚對新手竿失敗；升級提高實際傷害20倍以上，抗拉改變進度，事件總額等於消耗HP，釋放停止傷害，真實answer路由與舊active相容。新玩法78、PGlite個人釣竿59；新增damage瀏覽器11與必殺49通過（desktop/960×640），包含55普通必殺和剩40HP致命只扣40。npm start43222及board_startHTTP200，本機無DATABASE_URL，帳號／領取使用fixture；正式玩家帳號驗收未執行。
- 文件／公告config/launcher-announcements-v1.json及images/launcher_announcements/launcher-fishing-damage-r22.webp實際畫面。證據D:/Codex_QA/launcher-fishing-r22。LATTICE無可呼叫API，未宣稱持久紀錄或圖譜成功；公開部署證據待讀回。

- r22簽署候選63項，SHA256 34cf3110724cbaa6d773b0382c6e2257e03cd2a32048bc731c508e54aa7e1d10；changed blobs HEAD/GET/size/SHA通過，隔離21→22下載477006 bytes，63項校驗與重查零下載通過。內部事件保留16則、常態公開快照只傳最新6則；進入必殺時先結清收線傷害。分級155／新玩法78再驗證通過，公告82通過。公开部署待讀回。

- r22公開部署完成：2026-10-06 17:21:02（台北），Render dep-db2bmcegekts739r7cpg 顯示 Deploy succeeded | Live，來源65e9f2143578fa99cf2920546825a3bdf6d59525；PostgreSQL ready與連線成功。公開revision22清單 SHA256 34cf3110724cbaa6d773b0382c6e2257e03cd2a32048bc731c508e54aa7e1d10完全一致。
- 實際r21快取備份已核對62項素材，公開21→22下載477,006 bytes；63項读回校驗及重查零下載通過。分級155（108建議竿級釣魚情境）／新玩法78／PGlite釣竿59／公告82／傷害11＋必殺49瀏覽器檢查通過。新開一竿套用分級，舊active回合相容已測。正式玩家帳號操作驗收未執行；證據D:/Codex_QA/launcher-fishing-r22/release-evidence.json。


## 2026-10-06 海釣 r23
收線DPS減半至2/6/17/45；甩竿3/8/21/52、爆拉8/24/65/170、必殺35/105/275/720。魚分級HP與拉力不變。launcher-fishing-balance.js、launcher-room-minigames.js與釣魚QA同步；UI傷害及體力顯示整數，內部精度保留。公告已加入。驗證與公開部署證據待本次實測補入。

驗證：155項分級後端（含108種子案例）、11項收線桌面UI、49項必殺節奏UI、82項公告QA通過。npm start已啟動；本機無DATABASE_URL，帳號儲存與獎勵為測試替身。已目視傷害整數畫面。63檔差分驗證通過，僅241462 bytes。LATTICE任務API本階段未提供，未宣稱任務持久化。公開Live尚待讀回。

正式驗證完成：7ca727ff8da0346fd663ab8240a4790df6d31d42，Render dep-db2cso67bikc73drufo0 2026-10-06 18:42:33（台北）Live，PostgreSQL ready。公開r23 SHA256 42a642d27a88424f50625e6f2a48211959c5b4a1a115de9771cd128ba9b15c6f；R2單一變更blob HEAD/GET/大小/SHA通過。實際安裝快取22→23僅241462 bytes，63檔讀回通過，再檢查零下載；更新前62 blobs備份雜湊通過。證據 D:/Codex_QA/launcher-fishing-r23/release-evidence.json。尚未進行正式玩家帳號人工驗收。


## 2026-10-06 海釣r24
依玩家指定魚HP提高20倍：2000/5600/14400/36000，傷害、拉力、釣竿升級不變。已存在回合保留既有HP，新開一竿套用。launcher-fishing-balance.js及相關QA、公告同步。驗證待補。

驗證完成：155項分級QA（108種子建議竿釣起）、11項UI、82项公告、3種普通魚最高級竿成功甩3次仍剩1385~1406HP；npm start根頁200。本機無DB，帳號/結算測試替身，未正式帳號人工驗收。Render dep-db2e3srncjis73ci2cq0、03a0e4be79c37e3d0333f655ad43eace291bf999，2026-10-06 20:06:43台北Live及PostgreSQL ready。公開r24 SHA256 11bf0be99f21dea220fc7a0b602cabddb127aa03e75b9782338e3a389fb802a3，blob驗證及實際快取23→24：241522 bytes，63檔讀回、重查零下載、62舊blob備份雜湊皆通過。LATTICE任務API不可用，未宣稱持久寫入。證據D:/Codex_QA/launcher-fishing-r24/release-evidence.json。


## 2026-10-06 r25 各角色釣竿+99與佛朗基強化
launcher-life.js新增fishingRodProgression:2的冪等正規化，舊0/1/2/3→0/33/66/99；既有active session不遷移。launcher-fishing-balance.js提供100級單調攻擊與抗拉、99級單調費用（20/35/55起，最高411<500金幣上限）。launcher-minigames.js保留角色等級與V4相容映射。launcher-fishing-v5.js battleVersion3新回合、有效控制gear=level/33，舊2回合用LEGACY_RODS；最強魚須體力0才可釣起，新回合保護期限300秒。+99 DPS100、必殺18000，最強HP36000。UI釣魚工房／水族箱顯示+數字；加入1900ms佛朗基敲擊/火花/成功演出及減少動態偏好。新公告附實測截圖WebP。
167項後端魚分級（108種子可釣起、12種子最強魚恰好2次必殺）、74項PGlite升級扣款/防重/角色独立/遷移冪等/+99邊界、49項必殺UI、11項傷害UI、15項工房桌面與960x640動畫UI通過並目視。npm start根頁200，本機無DB；測試帳號/獎勵為替身，未正式玩家帳號人工驗收。公開部署待讀回。LATTICE任務API不可用，未宣稱持久化或圖譜驗收。

最後期限核對：新版battleVersion3整場minigame期限360秒（含拋竿及咬鉤），搏魚上限300秒；舊session期限不變，避免新長搏魚被原180秒session提前中止。

公開驗證完成：最終source f46b772a6b95d69fe0eac0e0ef2aff77a8bc1add（含88aa2a3bd內容），Render dep-db2eq750qq3c73d4hrg0 2026-10-06 20:54:09台北Live、PostgreSQL ready；先前88aa建置已取消未上線。公開r25 SHA256 c5e25185577c642d64f4d25391fb54748f9d98ea89e1f5f4bbaaf10c48d35919；4變更blob HEAD/GET/大小/SHA通過，實際已安裝快取24→25僅461920 bytes，64檔讀回與再檢查零下載通過，62舊blob備份雜湊通過。最終session期限360秒直接建立實測通過。證據D:/Codex_QA/launcher-fishing-r25/release-evidence.json。尚未正式玩家帳號人工驗收。

## 2026-10-06 r26 拉魚遠近投影
修改 desktop/launcher-room-minigames.js：最遠落點30%水深（原34%），approach=closeness^2.8，前段維持遠處、後段靠近；水平及垂直掙扎按深度縮小，水花／浮標共用透視；顯示24～120m換算，非改動後端傷害或收線難度。新增拉魚90/72/28/10距離QA及六海域投影核對，兩桌面尺寸15項拉魚與15項海域檢查通過；公告附實測截圖。發布待讀回。完整desktop測試曾在等待期線接點檢查失敗，未列為通過。LATTICE API未提供，不宣稱保存。

補充驗證：完整desktop搏魚112項通過；舊QA原先漏算bobber transform矩陣縮放，已修正量測，米數期望與遠處左右幅度同步新投影。npm start / GET200及公告82項通過；本機無DB，帳號與結算測試替身。候選65檔SHA讀回、差分393481bytes、重查0下載通過。

公開發布完成：source 2819fc20bcf1792061f1445540d23588548bfced；Render dep-db2g2vvf3r2c73fkpleg 2026-10-06 22:21:07台北Live，PostgreSQL ready。公開r26 SHA256 71052f1e148b4d5a0e2a98f2bcefbac48cdb2d28afd3292776bb167a371c6d0f。實際已安裝快取25→26下載393481bytes，65檔SHA與再檢查零下載通過，變更blob遠端驗證通過。證據D:/Codex_QA/launcher-fishing-r26/release-evidence.json。未正式玩家人工驗收。

## 2026-10-07 單一帳號釣竿維護
依帳號本人要求，正式PostgreSQL交易內將該帳號13名角色及預設釣竿強化等級歸0，保留progression=2；未改公式、其他玩家或進行中釣魚session。先備份原等級，保留交易receipt於launcher_life_operations。鎖定玩家及life row、更新一列，確認其他life欄位及profile.stats雜湊相同；COMMIT後獨立讀回allZero=true。證據/可還原等級於D:/Codex_QA/launcher-rod-reset-20261007。無程式或素材變更，無需重新部署。

## 2026-10-07 r27 釣魚專用錢包
server/launcher-life.js新增fishingCoins、舊存檔預設0而不複製商城餘額；launcher-life-store.js售魚與強化走專用餘額，snapshot提供fishingWallet。原ledger id及表保留，釣魚receipt新增currency=fishing、balance_after取專用餘額，商城工作仍原錢包。沿用INTEGER帳本安全上界2147483647，不受商城500上限。desktop/launcher-life-room.js、launcher-room.js、launcher-room-aquarium.js、launcher-room-minigames.js接專用餘額与用語。
79項rod後端（舊錢包不複製、商店錢不能強化、防重、回滚、角色獨立）、41項水族箱交易、29項管理UI及17項工房UI通過。帳號/獎勵為測試替身，npm start根頁200本機無DB；未正式玩家交易驗收。公告附實測截圖。發布待讀回，LATTICE任務API不可用。

公開r27驗證完成：source 10e7e5e1872372951c1687e0c3a7309838d656ad；Render dep-db2i4om7bikc73e42r50 2026-10-07 00:41:28台北Live與PostgreSQL ready。公開manifest SHA256 d1fb645b502f3a3c90590b5e54b4dafc71034a7b14d4226be45119f0c2b17bfe。變更blob遠端SHA/大小核對；已安裝快取26→27差分469752bytes，66檔讀回、再檢查零下載通過。證據D:/Codex_QA/launcher-fishing-r27/release-evidence.json。未操作正式玩家售魚或強化交易。

## 2026-10-07 r28 釣魚視野與比例
修改 desktop/launcher-room-minigames.css、launcher-room-minigames.js：放大桌機海面、縮短頁首與進度留白，魚竿依海面寬45%/高82%及600px上限縮小，浮標縮放係數由.18+.42p改為.13+.32p。既有方向、釣線接點、玩法與帳號資料保留。scripts/launcher_fishing_v5_browser_qa.js加入海面佔比及實際魚竿尺寸檢查；1440x900與960x640遠近31項、拋竿28項通過，搏魚檢查待完成。公告附實測截圖。LATTICE任務API不可用，未保存任務狀態；公開發布待核驗。

補充：最終縮小魚竿版本搏魚112項及公告82項通過；npm start根頁200，未連本機DB。

公開r28驗證完成：source 80f747a0b8255142e943f6694fda196cc27ce2d7；Render dep-db2ih6rl550s73bcll80 2026-10-07 01:10:25台北Live，PostgreSQL ready。公開manifest SHA256 7ca2545a15fa753b6146d4a96dde05354b986ec8383c4ccaeaebfc933ab21e87。已安裝快取27→28差分564768bytes，67檔SHA/大小及再檢查零下載通過；變更blob遠端驗證通過。證據D:/Codex_QA/launcher-fishing-r28/release-evidence.json。QA帳號與獎勵為替身，未正式玩家人工驗收。

## 2026-10-07 r29 釣魚互動、圖鑑與機率強化
正式來源 launcher-flick-reward-r12。desktop/launcher-room-minigames.js/css：移除準備頁強化入口，C爆拉/X必殺，網路忙碌時保留指令、立即聲光回饋、離開時清除待送技能。米數與水花共用線性拉回比例；QTE固定魚/程序晃動/一般捲線，爆拉保留自身動畫。server/launcher-fishing-v5.js：爆拉2200ms與必殺演出3200ms停止一般模擬，輸入QTE沿用8秒凍結；launcher-minigames.js對齊session與fight期限。
server/launcher-life.js/state：fishDex、fishDexImported、rodForge新增並核對舊存檔與+99保留；launcher-life-store.js從自己的舊catch或ledger物種證據補圖鑑，一次匯入，不新增假漁獲。forge_start/forge_tap透過既有fish.release傳輸；server時間1400ms往返針、250ms防重、15秒期限，三次hits合計決定55+round(sum*.15)%、最高100%。第三次才扣費與用crypto.randomInt擲成功；失敗不降級、他人釣竿不變；交易與requestId防重，帳本失敗回滾。舊rod.upgrade/upgrade_rod回forge_required，不能繞過機率。
desktop/launcher-room-aquarium.js/css內加入OnePieceFishingJournal，沿用既有renderer白名單，沒有新增需完整安裝的核心檔。個人頁單一釣竿/圖鑑入口，水族箱含空收藏都移除升級按鈕；launcher-room.js接真實life資料、朋友隱藏入口；launcher-life-room.js角色詳情顯示獨立等級/傷害並可開頁。36物種分頁，每頁8張；未知亮度0剪影及12問號，已解鎖售出仍顯示。手繪資源 public/images/launcher_room/fishing_ui_r29 的directions/journal/card/rhythm-panel.webp，built-in imagegen；完整prompt於tools/launcher-room/fishing-ui-r29/prompts.json。CSS只負責布局/互動、亮光與剪影，底板卡框方向使用生成圖。
QA：forge PGlite30項（扣費/100%/55%/不降級/防重/過期/上限/歷史解鎖/帳本回滾）、Journal Chromium32項、整房水族箱28項、拉回15項、技能兩桌機53項（X/C、失敗與逾時恢复、Rapid輸入、生成素材、程序動作凍結、致命技能HP歸0再catch）、舊battle-v1與共享技能暫停80項通過。npm start根頁200，本機未連DB；QA帳號/結算為測試替身，不代替正式玩家人工驗收。公告附圖；公開部署待核驗。LATTICE runtime/task API未提供，不假稱持久登記。

公開r29驗證完成：source 97d0ac92bd7a905d371ac67737774b4072cddafd；Render dep-db2rpae7bikc73bi77eg 2026-10-07 11:39:25台北Live及PostgreSQL ready。公開manifest SHA256 839f05932bfab99f7aeb5faf09564f8d6a1cab0134db952ad9a43b069e41bb9a；變更blob遠端SHA/大小核對；已安裝快取28→29差分1768499bytes，72檔讀回與再檢查零下載通過。36種圖鑑圖片本機路徑存在。證據D:/Codex_QA/launcher-fishing-r29/release-evidence.json。未操作正式玩家強化扣款，功能交易/畫面驗收為PGlite与Chromium帳號替身。

## 2026-10-07 r30 固定圖鑑、尺寸與釣點紀錄、強化Space
desktop/launcher-room.js/aquarium.js/css：個人頁右下固定生成圖鑑快捷鈕，直接開dex；角色詳情仍開釣竿頁。強化時window capture只攔截當前forge的Space並防default/repeat，三次重繪後恢復card焦點，避免移除button導致焦點掉回body。圖鑑魚卡可選最大/最小尺寸與各自海域/魚餌，另列實際海域與餌組合計數；未知剪影保留。launcher-life-room.js提供fishRecords。public/images/launcher_room/fishing_ui_r30包含journal-button.webp、record-panel.webp；built-in imagegen與prompts於tools/launcher-room/fishing-ui-r30/prompts.json。
server/launcher-fish-records.js定義36物種遊戲cm尺寸區間，非原作生物尺寸主張；新釣獲完成時server crypto生成一次尺寸並保存catch及min/max/grounds。launcher-life-store.js在collection滿時仍保存捕獲紀錄，finish requestId重送不重擲。launcher-life.js新增fishRecords/Version與collection量測欄位，正規化過濾有效id/尺寸/海域/餌。首次從自己的完成session、top或nested operation.catch及現有collection補紀錄，同id去重；舊尺寸缺失用null，不隨機回填，證據可解鎖fishDex，售出/料理不刪record。既有rod與coins不變。
QA：PGlite86項含強化/回滾/保存相容、36種尺寸範圍、新finish真實路徑與重送、舊session/operation去重與nested紀錄、不造尺寸；Journal Chromium42項含兩桌機三次失焦Space、尺寸與海域餌UI；整房31項含真實可捲動容器中固定鈕位置、圖示與直開dex、好友唯讀；npm start根頁200本機無DB。帳號/結算為QA替身，未正式玩家扣款驗收。公告附示意圖，發布待讀回。LATTICE Runtime/task API未提供，未宣稱持久登記。

公開r30驗證完成：source 238cd341c05de1bf2b33501e541d71d322cdbe10；Render dep-db2tkq95efls73cbs1t0 2026-10-07 13:47:11台北Live及PostgreSQL ready。公開manifest SHA256 9d3d2a3a5acb5418da21ec8e8f386f74fa4953a19ca109dc734a3a37ab74c109；變更blob远端SHA/大小驗證；已安裝快取29→30差分735795bytes，75檔讀回與再檢查零下載通過。證據D:/Codex_QA/launcher-fishing-r30/release-evidence.json。功能交易與畫面驗收使用PGlite/Chromium測試帳號，未對正式玩家執行強化扣款。


### 2026-10-07 魚圖鑑獨立詳情頁
- launcher-room-aquarium.js/css：點選已發現魚卡後切換獨立詳情頁，大型魚圖與繪製紀錄面板並列；返回保留列表頁數，Escape 返回列表。
- 沿用已生成 journal/record-panel 素材；最大最小及實際海域魚餌資料不變。launcher_fishing_journal_qa.js 驗證獨立詳情與返回，另確認啟動。

- 驗證：46項圖鑑介面、82項公告測試通過；npm start本機HTTP200。公告圖片遵守既有WebP格式，發布內容修訂32；未改玩家魚類、錢包或釣竿資料。

- 公開驗證：r32／787e6c265，Render dep-db2um01a4tcc738ior50於2026-10-07 14:59:14 +08:00 Live，PostgreSQL已連線。公開簽署manifest SHA256 bfede28caa290a9cb38b2f59e29cbbf1705bd839855a82d877e08f1a590ce5b2。本機實際內容overlay 30→32只下載166607 bytes，76檔核對通過，二次下載為零；介面71項及公告82項通過。證據 D:/Codex_QA/launcher-fishing-r31/release-evidence.json。未執行玩家帳號交易。


### 2026-10-07 圖鑑原底圖、手寫字體與按鈕整理
- desktop/launcher-room-aquarium.js/css保留r29書本背景，移除詳情內嵌面板背景；左魚圖右紀錄，返回放頁底，關閉在標題右側，詳情隱藏非必要頁籤。
- fishing_ui_r33/button-plate.webp生成共用青綠金框按鈕，fonts/launcher-journal本機霞鶩文楷TC與OFL授權，支援繁體手寫風格；不依賴玩家外部字體請求。
- scripts/launcher_fishing_journal_qa.js檢查三種視窗、字體載入、原背景與繪製按鈕，保留紀錄與強化驗證。

- 字體產生527216 bytes WOFF2網頁子集，內嵌CSS；launcher.html字體來源支援本機data，以相容已安裝核心。fonts/launcher-journal保留子集與OFL；來源及生成圖提示記於tools/launcher-room/fishing-ui-r33/provenance.json。

- 公開驗證：r33／44c996eb3，Render dep-db2vvoc9v7es73c5fm00於2026-10-07 16:27:36 +08:00 Live，PostgreSQL已連線。公開manifest SHA256 423d3baa3e2c0a81f368de3b84e5326c5aba2a4cc0e0cbdbccc7578a6cd9e5b1。實際安裝快取32→33只下載1086484 bytes，79檔核對及二次零下載通過；77項圖鑑介面、82項公告及正式CSP字體載入通過。證據D:/Codex_QA/launcher-fishing-r33/release-evidence.json；未執行玩家交易。


### 2026-10-07 圖鑑關閉鈕內縮
- desktop/launcher-room-aquarium.css標題右側留白25→57px，窄視窗0→24px，關閉鈕往左移離開邊框。
- 使用既有圖鑑瀏覽器QA核對桌面、最低及窄視窗，不改資料或操作。

- 公開r34驗證：8d384d0b6／dep-db30bi8473hc7385308g於2026-10-07 16:52:55 +08:00 Live，資料庫已連線；實際內容快取33→34下載725011 bytes，79檔雜湊與二次零下載通過。77項介面、82項公告QA通過，npm start本機HTTP200。證據D:/Codex_QA/launcher-fishing-r34/release-evidence.json。


### 2026-10-07 必殺指令批次與四級傷害
- launcher-room-minigames.js/css與server launcher-minigames.js、launcher-fishing-v5.js：六方向本機即時回饋後一次提交，伺服器逐步驗證，保留舊版單方向介面；錯誤指令立即提交失敗。
- battle v3依伺服器開始到完成時間：S≤1.5秒×1.5、A≤3秒×1.25、B≤5秒×1.1、C其餘有效時間×1。傷害整數且不超過剩餘體力；舊v1/v2傷害不變。施放顯示評級倍率傷害，逾時明確提示。

- 必殺動畫顯示計時改從收到新回覆開始，避免連線延遲吃掉伺服器時間戳的3秒展示。階級使用伺服器判定時間；不能由客戶端指定倍率。

- 加入localMode海釣：抽魚與咬餌由伺服器建立，拉魚戰鬥使用同源本機engine即時判定、2秒批次同步；伺服器依原始輸入與時間逐步重播驗證，獎勵入庫／交易／釣竿仍在伺服器。新批次序號防重複，最多128事件，時間單調且不得提前超過1秒。
- tools/launcher-room/local-fishing/build.js從server平衡與v5規則產生既有renderer檔案內的本機模組；localSimulation使用同種子必殺序列。倍率按本機實際操作時間計算，伺服器重播同時間核對。斷線保留待同步操作，未核對不發獎勵。

- 已安裝核心auth-service限制payload≤2048字元；本機事件以精簡陣列傳送並將整個payload控制在1900字元以下，不需重新安裝核心。伺服器接受精簡格式並嚴格檢查每一欄。

- 驗證：17評級邊界／整数傷害、8本機與伺服器重播／重送／致命判定、91 PGlite帳號與收藏強化交易、舊流程57瀏覽器驗證通過；本機瀏覽器另測2.2秒網路延遲及致命演出。npm start本機HTTP200。新腳本launcher_fishing_local_qa.js、launcher_fishing_grades_qa.js及原forge/v5 QA已更新。

- 公開交付驗證：r35公開manifest於2026-10-07T13:55:49.975Z讀回，SHA256 87b8e84264b3c8c06e65788f4e218d3e71d906f70c9c83b83e573806947fc0e6；提交71fe8c8ee。本機實際overlay34→35下載600418 bytes，80檔核對及二次零下載通過。24本機瀏覽器、57舊版瀏覽器、17評級、8重播、91帳號PGlite、80舊規則及82公告驗證通過。未執行正式玩家交易；中斷後Render瀏覽器不可用，未宣稱其Live時間或DB日誌。證據D:/Codex_QA/launcher-fishing-r35/release-evidence.json。


### 2026-10-07 必殺背景暫停與整合魚竿儀表
- minigames.js/css補上必殺期間海面本體及所有before/after動畫暫停，釣獲待驗證期間亦保留暫停。依使用者澄清，將魚線耐力／魚體力／拉力／魚距／必殺能量整合於生成魚竿造型儀表，保留原捲線器動畫；不更換角色釣竿。最終驗證及交付結果見本節紀錄。

- 使用者指定Wii參考後撤掉矩形框，依K9Do_E05r1k本機已擷取13m畫面及ISO WindowFishing圖集重繪細竿／左下輪／連接彎月表；DolphinTool唯讀重擷取fishing.aar與原SHA一致0763fb4279ec1f5fe425448832d7460eb133369216077e8303dc929d7cb9a77a。
- 最新指定魚體力只以水面魚圖示外圍圓環表示，不顯示HP數值／長條；圓環改用實際體力比例（原本為拉力），保留打擊扣血過程。Wii竿表呈現魚線耐力、拉力、魚距、必殺能量，C/X收於操作區。

- 2026-10-08 最終實作：Wii細竿表只放魚線耐力／拉力／魚距／能量，魚體力以水面魚圖示圓環表示，無可見HP數值或長條。31本機瀏覽器（含背景before/after暫停、圓環扣血及致命演出）與57相容性瀏覽器檢查通過；npm start本機HTTP200。實體釣竿維持原有素材，撤除誤解產生的橫向矩形儀表。

- 2026-10-08 最後介面檢查修正fight-controls的grid覆蓋hidden問題；grid僅在非hidden時套用。最終內容修訂37，保留r36公告並另列r37操作階段修正公告。

- 2026-10-08 公開交付：最終r37／e50441127，公開manifest於2026-10-07T16:43:41.099Z核對SHA256 07e24cf993a22779e8aa83868e82ad414a89d811224237ebd90126fa7ba087b9；實際cache36→37下載139861 bytes，82檔SHA與二次零下載通過。前階段35→36實際下載813412 bytes，已保留對應報告。35本機UI、57相容UI及82公告驗證通過。未執行正式玩家交易，未宣稱未讀到的Render Live時間或DB日誌。證據D:/Codex_QA/launcher-fishing-r37/release-evidence.json。


### 2026-10-08 魚線耐力儀表層次
- minigames.js/css將旋轉手把改成獨立前景層，最上層z20；耐力環及捲線器置於金色框下，彩色環沿框內緣對齊，指標移到色帶中心。手把與捲線器共用收／放線角度，不被裁切或框遮住。公開交付已核對，詳見下方r38證據。

- 原圖透明開口bbox100,316,410,628；以圓心255/2061、472/763校準輪心，兩層共用位置變數，色帶收至框內，指標落於色帶。39本機瀏覽器檢查包含前景層順序、同心及指標位置；npm start本機HTTP200。發布修訂38。

- 2026-10-08 r38公開交付核對：source76968b2d76f377c9eea2ca0f8b509cefe25414df；公開manifest於2026-10-07T17:14:46.905Z核對SHA256 df905e18a90da08e2a7da561ce9c458f717d150ed76a0770c3fd184ef136d4d5。實際安裝快取37→38僅下載637026 bytes，83檔核對通過，二次檢查零下載。39本機UI及82公告檢查通過，npm start HTTP200。未執行正式玩家交易，未宣稱Render Live時間或DB日誌；證據D:/Codex_QA/launcher-fishing-r38/release-evidence.json。

### 2026-10-08 r39 九格能量與釣竿流派
- 範圍：desktop/launcher-room-minigames.js/css、launcher-room-aquarium.js；server/launcher-fishing-balance.js、launcher-fishing-v5.js、launcher-minigames.js、launcher-life.js、launcher-life-store.js；fishing_ui_r39四張透明WebP與附圖公告。左上魚竿表縮小；移除側邊操作提示，右下圓形九格能量及生成爆拉／必殺圖示；手把維持最高前景。
- 新建rulesVersion39保留舊場次規則；速拉型收距×1.55／傷害×0.72，力量型收距×0.72／傷害×1.55，平衡型×1。娜美／騙人布／布魯克／羅為速拉，索隆／香吉士／佛朗基／甚平／艾斯為力量，其餘平衡；在個人釣竿顯示實際能力，每角色+0至+99維持。
- 成功甩竿最多累積9格；爆拉花3格只增加收距，必殺花6格只消耗體力。新場次任何魚可用抵岸或耗盡體力兩路捕獲；HP歸零先拉回岸邊演出，再結算，必殺有生成受擊圖與特殊整數扣血。
- 魚尺寸在拋竿時由server選定，HP×0.65至1.45、拉力×0.9125至1.1125、游速×1.0875至0.8875；戰鬥與收藏尺寸一致，售價按同種尺寸×0.65至1.45，未知舊尺寸維持原价；釣起顯示全長。金幣帳本仍由server結算，不動商城餘額。
- 驗證：14玩法檢查、8本機/server重播一致、17必殺速度分級、99 PGlite交易／強化／尺寸售價、50桌機1440x900與最小960x640畫面檢查、82公告服務檢查，npm start靜態HTTP200。未執行正式玩家交易，公開部署證據待完成。圖稿來源與匯出記錄tools/launcher-room/fishing-ui-r39/provenance.json。

- 相容性補充：新版start帶fishingRulesVersion39，server僅讓明確新版使用三流派／九格／雙捕獲規則；舊客戶端與既有场次保留原規則。原生bridge泛用payload允許此欄位且仍低於2048字元，不需重装核心。

### 2026-10-08 r40 魚距條與能量UI修正
- 使用者回饋能量介面醜、魚距條不明顯；desktop/launcher-room-minigames.js/css改用簡潔生成圖示與細框，圖稿public/images/launcher_room/fishing_ui_r40/，來源tools/launcher-room/fishing-ui-r40/provenance.json；舊失敗atlas已刪，884176 bytes，最終圖稿保留。
- 魚距條由竿圖下移到前景z3、至少7px，橘金色、取消screen混色與半透明，移動標記保留，固定魚距讀值避免與拉力表互蓋。能量輪縮至148至205px，九格青綠色帶对齐生成框，中央使用較大簡單收線／拳頭閃電圖。
- scripts/launcher_fishing_v5_browser_qa.js新增距離條層次／厚度／對比與圖示來源檢查，56桌機／最小桌機、本機技能／server重播／拉回演出檢查通過，npm start靜態HTTP200。r39的14玩法、8本機重播、17技能分級、99 PGlite交易及82公告檢查仍為本輪實際證據；公開r39manifest已核對，r40公开与实际cache交付待完成。

### 2026-10-08 r41 拉回魚距同步
- 最終檢查發現耗盡體力後，animateFishingLanding只縮短讀值與標記，色條仍停在原長度；desktop/launcher-room-minigames.js現在同時更新色條寬度及魚距meter。新增瀏覽器檢查證明浮標向岸邊移動時色條縮短。r40圖稿、三流派與尺寸系統沿用；config公告附同一最終畫面。公開部署證據待完成。

- r41驗證：57瀏覽器檢查（含拉回期間色條實際縮短）、82公告服務檢查通過。返回演出停用色條額外transition，與每幀浮標／標記／讀值保持一致。候選40→41僅下載新JS／CSS，92檔與二次零下載核對通過。

- 2026-10-08 最終公開交付r41：source5e01ed04034911f773ceb6d229989b80a12674c7，公開manifest於2026-10-08T03:40:39.757Z核對SHA256 14412a152ab68eb78a1ff7619de19289598ace0777090f5ab1742ab414e7f1cd。先以相同簽章候選將實際cache38→41下載975103 bytes；公開後核對相同簽章及92檔，二次零下載通過。57畫面、14玩法、8本機/server重播、17技能分級、99隔離PGlite交易、82公告檢查通過；未執行正式玩家交易，未宣稱Render Live時間或DB日誌。證據D:/Codex_QA/launcher-fishing-r41/release-evidence.json；r39及r40由r41完整涵蓋。

### 2026-10-08 r42 釣竿詳情與圖鑑入口
- desktop/launcher-room.js、launcher-room-aquarium.js/css：共用createShortcuts建立兩個166×66大入口，全按鈕命中、阻止房間拖曳事件冒泡；書本左展示右能力，固定強化／敲擊操作底列，圖鑑分頁移出捲動內容，保留原生成背景及字體。
- server/launcher-fishing-v5.js新增rodPerformance，以真實simulate量測100m普通魚平穩收線基準；server/launcher-life.js的rodStatus帶performance。每秒距離m/s與HP/s各自顯示，另列爆拉、基礎必殺、C/B/A/S、甩竿及抗拉倍率。基準不冒充任意魚況的固定速度；戰鬥參數與存檔欄位不變。生成本機引擎更新desktop/launcher-room-minigames.js。
- scripts/launcher_fishing_journal_qa.js涵蓋桌機1440×900、最小960×640、按鈕邊緣命中、書頁不遮擋、固定強化鈕及升級能力刷新；64UI、36基準速率斷言、8本機重播、99隔離PGlite強化／交易檢查通過。npm start靜態HTTP200。附圖公告config/launcher-announcements-v1.json與images/launcher_announcements/launcher-rod-journal-r42.webp；公開交付待完成。

- r42公開交付：sourcee78767a7a87b7237d46c4d55599409c38494258c，公開manifest於2026-10-08T06:00:24.183Z核對SHA256 45d0b46e05c5d62aef2d0839c9a9f5e97f9f845a02427e5475dee615355b3507。實際cache41→42下載1253567 bytes，93檔與二次零下載通過。64介面、36速率斷言、8本機/server重播、99隔離PGlite交易、82公告檢查及npm start靜態HTTP200通過；未執行正式玩家交易，未宣稱Render Live時間或DB日誌。證據D:/Codex_QA/launcher-fishing-r42/release-evidence.json。

### 2026-10-08 r43 穩定入口、hover圖稿與釣竿展示
- desktop/launcher-room.js／launcher-room-aquarium.js/css：入口在body獨立掛載，只在onVisible與setContext變更hidden，不由房間render循環改狀態；取消hover位移、filter及transition。圖鑑按鈕高優先hover保留繪製plate，修正ghost-button:hover的background shorthand蓋成黑底；已選頁籤移入保留亮度。
- 圖鑑由遊戲4×5視角atlas改成13個獨立側面商品廣告圖，點擊開大型展示，Escape／關閉可返回。public/images/launcher_room/fishing_rod_catalog_r43/；工具built-in image_gen，13條完整竿與相連捲線器，真透明WebP1280px。完整提示詞与来源tools/launcher-room/fishing-rod-catalog-r43/prompts.json，遊戲內素材與規則不改。
- scripts/launcher_fishing_journal_qa.js：100桌機1440×900／最小960×640檢查包含持續hover＋房間容器刷新時bbox與opacity穩定、圖稿不被黑底覆蓋、13位角色各自圖片載入、放大與返回、強化／紀錄原流程。13圖人工逐張檢查与alpha比例檢查通過，npm start靜態HTTP200。附圖公告新增；公開交付待完成。

- r43公開交付：sourceed2b1efa2484792fdcc468e7aa16a6abbb85034e，公開manifest於2026-10-08T07:50:31.868Z核對SHA256 1c7be65ba2daf669778d804eb920205268e7476b695c2e0000400ae79fee0171。實際cache42→43下載2126080 bytes，107檔与二次零下載通過。100 UI、13圖逐張檢查與真alpha、82公告與npm start靜態HTTP200通過；未宣稱正式玩家點擊驗收或Render Live時間／DB日誌。證據D:/Codex_QA/launcher-fishing-r43/release-evidence.json。

### 2026-10-08 r44 立即開啟入口與無捲軸書頁
- desktop/launcher-room-aquarium.js/css：入口改pointerdown左鍵立即open，阻止拖曳並忽略後續pointer click，keyboard click仍有效；移到右上190×72大按鈕。強化footer與說明限右頁44%，成功／錯誤訊息取代說明，空白訊息不產生p高度；強化中不附角色選單。
- 每魚頁4張、每釣點頁4筆，18筆紀錄可以前後頁閱讀，content overflow hidden而非裁掉內容。scripts/launcher_fishing_journal_qa.js加入scrollHeight<=clientHeight、右頁footer、按下未放開即開啟／移出再放開不掉點擊，以及18紀錄分頁檢查；120桌機1440×900／最小960×640介面檢查通過。附圖公告config/launcher-announcements-v1.json與launcher-journal-layout-r44.webp；公開交付待完成。

- r44公開交付：source396e121ee0cc8efcc63aa84bb910636d98ebcd62，公開manifest於10/08/2026 09:00:04核對SHA256 bfe22d552b21f48723c53a8b3381e21160ae8efbfa329924bc5399c85ba27f2d。實際cache43→44下載862936 bytes，108檔與二次零下載通過。120 UI、82公告與npm start靜態HTTP200通過；未宣稱正式玩家點擊驗收或Render Live時間／DB日誌。證據D:/Codex_QA/launcher-fishing-r44/release-evidence.json。

### 2026-10-08 r45 跨房間訪客與角色自己的釣竿
- desktop/launcher-life-room.js：詳情每個角色只建立一次按鈕，狀態更新只改文字；查看釣竿與魚圖鑑各有44px點擊區，pointerdown立即開啟，鍵盤click仍可使用。每秒與控制器刷新不會拆除按鈕。刪除舊推算速率摘要，詳細數值沿用實測書頁。
- desktop/launcher-room-aquarium.js：釣竿鎖定角色id，無切換選單，不以第一個角色替代；帳號共用魚圖鑑保留。強化先await實際房間尋找佛朗基的流程，對話完成才forge_start；費用、三敲與機率仍由server驗證。
- desktop/launcher-room.js/css：移除常駐圖鑑dock。以已配置夥伴的原始房間為起點，45秒後依角色錯開串門子、走向左右地板出口，入房保持唯一角色及10人上限；只進入已解鎖場景，家具阻擋時延後，不移動正在工作／活動／被選取的角色。訪客位置只在當次頁面活動，不修改保存的佈置與id；編輯顯示原佈置。不同房間的重綁不套用上一房間位置。
- 找佛朗基：先邀請佛朗基到任一房間；角色跨房靠近、互相轉向、委託與回覆後才開啟強化；佛朗基自身準備工具後可強化自己的竿。台詞為符合個性設計的遊戲原創短句，非官方引文。切換房間、帳號、離開個人頁或編輯取消待辦，不扣款。
- scripts/launcher_room_visits_qa.js：30項真Chromium／BFS／控制器fixture檢查，1440×900與960×640包含詳情按鈕3.5秒不被替換、實際pointerdown、專屬竿、跨房強化、同房相遇、自動出口步行與到達、真實待辦取消；原始scenes不變。scripts/launcher_fishing_journal_qa.js改為角色入口，110項圖鑑／版面／強化檢查通過。scripts/launcher_life_integration_qa.js納入真實圖鑑資源，5項既有位置／工作事件／訪客唯讀／遲到帳號回覆／編輯工作釋放通過。公開交付待核對。

- r46交付修正：取消強化委託同時清除角色跨房目的地與離房標示，保留正在走的單一地板段，避免點選角色後仍換房；待辦取消後60秒再恢復自主串門子。r45曾推送候選，最終以r46核對公開交付。scripts/launcher_room_visits_qa.js新增取消出發目的地与未開始forge的檢查。

- r46公開交付：source21e98f56d1aa08749b9e3d904d62ca423a493197；10/08/2026 11:29:25確認公開revision46與SHA256 efc91d14607317cf06a7fcd934f87f1023f213a462ac5c74d0de5bd511e7de11。實際cache44→46下載389834 bytes，109檔與二次零下載通過。34房間、110圖鑑、5既有生活流程、82公告與npm start靜態HTTP200通過；未宣稱正式帳號交易驗收或Render Live時間。證據D:/Codex_QA/launcher-fishing-r46/release-evidence.json；前置QA在launcher-fishing-r45。LATTICE工具未提供，未宣稱任務或圖譜寫入。

### 2026-10-08 生活對話設計稿退回重作（未部署）
- 使用者授權請「整理《航海王》資訊與猜測」重作不合理內容。原稿286短句与36組108輪；tools/launcher-room/dialogue-v47/review.json記錄196筆初審修改線索（含單輪，非196組），全部DRAFT_NOT_APPROVED。build.js僅允許--draft-only輸出草稿，不修改renderer；draft-content.json不載入正式遊戲。
- 問題：缺少釣竿損壞／魚發光／人物在場／家具道具等真實條件，且39個新動作尚未生成；已要求作者逐ID提交proposal-v2.json与audit-v2.json。臨時嵌入的草稿區塊已撤除，launcher-room-dialogue.js與HEAD無差異，r46玩家行為未改。原作核實引文0條；未聲稱新動畫、接入或部署完成。

### 2026-10-08 r47 生活對話v2審查與接入
- 審查handoffs/launcher-life-dialogue-expansion-20261008/proposal-v2.json、audit-v2.json，逐條閱讀286原短句与36組108輪的修訂／停用結果。接入273短句、29組87輪，13交魚短句与7組互動不啟用，39新動作無素材保持staged；原作核實逐字引文0。本批為game_original，不宣稱官方引文或新接觸動畫。
- tools/launcher-room/dialogue-v47/build-v2.js將核准schema轉成integrated-v2.json、acceptance-v2.json与launcher-room-dialogue.js內嵌資料；舊build.js只可--draft-only產生初審草稿，不載入正式資料。when字串不eval；僅映射可證明的實際場景、在場／擁有／開放角色、解碼、活動、正式結果與強化前置。
- desktop/launcher-room-dialogue.js：本機選句與主動時鐘，短句600秒／角色45秒、配對1800秒／角色300秒，近期去重、當天顯示上限與環境變化記號；正式釣魚結果id去重。未知條件跳過，好友唯讀不使用此新增owner語料。未啟用新上下文的舊API輸出與r46對照一致。
- desktop/launcher-room.js：進出房問候、道別與鄰近夥伴對話；入房記號可提供同房相遇語境，出房對話完成才重新計算離房路徑時間；找佛朗基可用三輪對話完成後才接原強化。點角色會清除出發目的地，不因新對話繼續換房。羅備援稱呼刪除生硬的屋。
- desktop/launcher-life-room.js／launcher-life.js：現有活動階段與圖稿解碼上下文，話輪間隔、說話者／聽者姿態与新增對話的兩格站位；acting姿態由房間重繪，lifeClip連續動作仍在原播放器。本次像素核對確認acting一種pose是一張圖，不宣稱這39種新動畫已生成。
- desktop/launcher-room-minigames.js：正式釣魚結果頁使用確認的成功／失敗／rare或legendary短句；未知稀有度不推測。無新金融命令，沒有更改魚／金幣／釣竿等級或存檔欄位。
- scripts/launcher_life_dialogue_v47_qa.js：2111資料／條件與舊API對照斷言通過（含逐273句／29組與不在場、未解鎖、未知天候、非正式結果）；scripts/launcher_life_dialogue_v47_browser_qa.js：1440×900與960×640真Chromium／BFS／控制器／已解碼人物姿態，三輪原定顺序与接話、無經濟命令通過。25控制器測試、34房間訪問檢查與5既有生活流程回歸通過；本機npm start靜態HTTP200，資料庫未配置。自動QA不代表正式玩家交易或粉絲偏好全量驗收。公開交付待核對。

- r48交付清單修正：build的預設inventory不包含原本core內建launcher-room-dialogue.js与launcher-life.js；這兩個已修改renderer必須明確--include，否則r47候選只有外層流程，不能宣稱新台詞已交付。最終以r48公開manifest與所有修改renderer SHA核對；r47 QA源碼仍適用，沒有新增功能或更改規則。

- r48公開交付完成：source5a8777ad7647df7c2b9bff7193ba8886e542db24；10/08/2026 13:16:51核對公開revision48、SHA256 bc738ef3370251b42ac4dccbfe94ca1daa58efae22b1f5306729cf20446db15d。5個修改renderer全部列入manifest，6個變動blob公開HEAD/GET/size/SHA通過；實際cache46→48下載853113 bytes，112檔与二次零下載通過。QA與審稿在launcher-fishing-r47；2111選句／舊r46 API斷言、兩視窗三輪與全身姿態切換、25控制器、34房間與5生活回歸、82公告、npm start靜態HTTP200；非正式玩家帳號交易驗收，不宣稱39未製作動畫或原作引文。證據D:/Codex_QA/launcher-fishing-r48/release-evidence.json。

### 2026-10-08 r49 背景門進出
- desktop/launcher-room.js/css：六張1600×900既有場景原畫逐張核對門葉位置，黑色門洞与原畫裁切門板以開門transform呈現；closed隱藏覆蓋層，保留背景原門。入口／出口改中央後排col7/8 row0，門前被占用則等待，不從左右邊界進出；不改存檔佈置。
- 出房抵達門前後開門350ms再消失；入房先開門，至少250ms与完整人物素材ready後直接顯示，不用淡入。frame与500ms tick均有revealed進度保障；門約1200ms自動關閉。找佛朗基等待入門顯示後才繼續；取消委託或選角色清除doorExitAt，編輯／場景切換不留下舊門洞。
- desktop/launcher-life-room.js：新角色購買進場改env.doorEntry／openArrivalDoor，抵達判定包含doorRevealAt，ack不會早於角色顯示。使用既有門圖作CSS材質，无新作圖／角色素材。
- scripts/launcher_room_visits_qa.js增加可配置輸出，38項兩視窗流程含門前格子、純黑門洞与原畫中心對齊、新進場唯一角色與強化；scripts/launcher_life_integration_qa.js更新舊side-entry斷言為真實door-entry，arrival-once／訪客唯讀／編輯工作釋放3項通過。圖片D:/Codex_QA/launcher-fishing-r49/visits/desktop-door-arrival.png已檢視。npm start靜態HTTP200，資料庫未配置；未宣稱正式玩家帳號交易驗收。附圖公告與差分交付待核對。

- r50最終可見性修正：實際Chromium核對到room-character-shell的display:block蓋過HTML hidden；新增[hidden] display:none!important，確保角色不是在開門前已露出。r49門口／路徑測試結果仍保留，r50重測進場與可見性後再核對交付。

- r50公開交付完成：source9105d497f90394511252c9a308d443bd78c8a669；10/08/2026 14:47:14核對公開revision50與SHA256 0b174900ecb8f956a2abbab509fa65e978ae228bd3d4470f1593c756c90df97b。3個修改renderer全部在manifest，公開blob HEAD/GET/size/SHA通過；實際cache48→50下載297800 bytes，113檔与二次零下載通過。40項房間檢查含hidden實際display:none、3生活流程回歸与82公告、npm start靜態HTTP200通過；r49快取備份215檔。證據D:/Codex_QA/launcher-fishing-r50/release-evidence.json。未宣稱正式玩家交易驗收；無新增作圖或存檔欄位。

### 2026-10-08 r51 力竭與回岸捲線呈現
- desktop/launcher-room-minigames.js/css：shownStamina確實歸零時showFishExhausted加入「魚已力竭」status，隱藏舊assist避免重疊；距離勝利但魚體力尚有時不冒稱力竭。
- animateFishingLanding逐frame沿實際顯示距離的smoothstep收回速度呼叫同一updateFishingV5Reel，讓上層儀表手把／輪盤与釣竿atlas手把繼續正向轉動。landingRate只有phase landing与landingReturn=true才生效，保留失焦、hidden、確認視窗暫停條件；技能演出與本機terminal仍暫停，只有技能完畢後回岸才恢復。
- 持續fishingMotorAudio的既有reel音檔與機械聲，回岸後停止reel／lineOut。未改嵌入本機引擎、魚／竿能力、判定、經濟或存檔資料。
- scripts/launcher_fishing_v5_browser_qa.js local分支61項真Chromium檢查通過，新增力竭字樣、回岸handle transform改變、reel音檔loop與volume>0.1、到岸後paused；保留必殺先顯示扣血、距離回收／fill與一次結算檢查。D:/Codex_QA/launcher-fishing-r51/browser-final；npm start静態HTTP200，資料庫未配置。附圖公告，差分公開交付待核對。

- r51公開交付完成：source944ae718c57b250ccc7970fa0fa116f1889dd5f7；10/08/2026 15:33:27確認公開revision51與SHA256 94d6bc2133f712c4024c69a9a052bb77f2e72df5a253caef1d145a0e5073e65b。兩個修改renderer列入manifest，3個變動blob公開HEAD/GET/size/SHA通過。實際cache50→51下載678241 bytes，114檔与二次零下載通過；219檔更新快取備份。61釣魚瀏覽器檢查、82公告与npm start靜態HTTP200通過；非正式玩家交易或音質偏好驗收。證據D:/Codex_QA/launcher-fishing-r51/release-evidence.json。

### 2026-10-09 r52 房間人數與名稱
- desktop/launcher-room.js：室內4／甲板6；legacy解析仍最多10，不裁掉舊存檔。residents初始配置優先現有工作角色，超額分配已解鎖有空位房間，無空位sceneId空字串作本次候補；原配置不寫回。visitEntry計入destination入房預約，選房優先較少人，散步目的地距其他腳底至少兩格；標籤顯示人數／上限與候補，編輯新增限額。
- desktop/launcher-life.js：聊天團體優先两格偏移，保留家具contact slot，不改工作／經濟命令。server/launcher-profile-shop.js：新存檔不可增加超額人數或新增超額id；既有超額id集合可保存以保護舊配置。買角色先找其他已擁有房間，全部滿員保留roomPlacementDeferred且不影響購買收藏。無資料刪除或id更名，沒有改room normalizer10人上限。
- CATALOG名字統一移除Q版（角色／貼紙／舊頭像顯示名），id/key/價格不變；renderer對舊metadata亦清除角色名稱前綴，詳情与釣竿沿用該名字。
- scripts/launcher_room_capacity_qa.js：兩視窗真Chromium，10人舊配置可見4／候補6，三房分配4/3/3，進房预約可拒第二位避免溢出、名稱乾淨、原10人保存不變。scripts/launcher_room_capacity_server_qa.js：真SQL隔離PGlite，新第五人拒絕、4人接受、甲板6接受7拒絕、舊10保存与收藏保留、滿房買入其他房間与全滿候補通過。25控制器、4既有生活事件／工作／唯讀回歸、40門口訪問檢查通過。旧launcher_profile_shop_qa.js硬編CATALOG125但現況已140，未把其失敗宣稱通過；上述定向SQL測試覆盖本次變更。npm start靜態HTTP200，無正式玩家帳號交易驗收。差分与公開後端部署待核對。

- r52公開交付完成：source4575a558fd99d8ecba1ce07976086b17e9a21a9b；10/09/2026 04:09:52確認公開revision52、SHA256 658aa0874b1ab07e392e2efad838dbe574db9191e88d5297e51ce793279db46e。兩個修改renderer在manifest，3個變動blob公開HEAD/GET/size/SHA通過。實際cache51→52下載315475 bytes，115檔与二次零下載通過；222檔快取備份。兩視窗容量／名稱／預約、7隔離SQL場景、25控制器、4生活回歸、40門口、82公告、npm start靜態HTTP200通過。匿名公開Socket.IO預覽被HTTP403拒絕，未宣稱live名稱讀回或正式玩家購買驗收；未使用真玩家交易。證據D:/Codex_QA/launcher-fishing-r52/release-evidence.json。


## 2026-10-09 釣竿命名 r53

`desktop/launcher-room-aquarium.js` 統一個人釣竿、展示大圖與強化挑戰的名稱。名稱為遊戲原創、依角色主題命名；不宣稱原作釣具。角色 id、能力、等級、錢包及存檔不變。漢考克僅預留名稱，不開放角色。

luffy：逐夢號；zoro：三刀流；nami：天候棒；usopp：狙擊王；sanji：黑足焰；chopper：櫻花丸；robin：千紫萬紅；franky：鋼鐵將軍；brook：靈魂樂章；jinbe：海流一本背負；ace：炎帝；sabo：龍爪焰；law：ROOM；hancock：虜之箭。
驗證與部署結果待本次實測補記。

驗證：JavaScript 語法與 Chromium 圖鑑110項檢查通過（1440×900、960×640）；npm start 的 board_start.html 回應200。本機未設定資料庫，不作正式帳號交易驗證。公告設定及實際畫面圖已加入。


## 2026-10-09 釣具名稱修訂 r54

依使用者回饋，r53名稱過於接近招式，修為明確的釣竿名；只改 `desktop/launcher-room-aquarium.js` 名稱表與公告，不改能力與存檔。
luffy：草帽遠航竿；zoro：三刀斬浪竿；nami：天候引潮竿；usopp：狙擊遠投竿；sanji：黑足烈焰竿；chopper：櫻花輕溪竿；robin：花影探海竿；franky：鋼鐵重釣竿；brook：靈魂夜釣竿；jinbe：海俠御潮竿；ace：火拳逐浪竿；sabo：龍爪破浪竿；law：鬼哭深海竿；hancock：九蛇誘魚竿。


## 2026-10-09 釣具系列名與型別 r55

r54候選被使用者否決，未發布。依使用者指定DAIWA商品命名格式，釣具系列名採黎明冒險、鬼徹、天候、狙王、黑焰、櫻吹雪、千花、鐵人、夜奏、海俠、炎帝、龍爪、鬼哭。`desktop/launcher-room-aquarium.js` 主標顯示系列名，副標TYPE B/S/P與現有類型、強化等級；展示及強化使用完整型號。漢考克僅預留名稱，不解鎖。無經濟與存檔變更。

驗證：Chromium圖鑑110項通過，桌機與小視窗排版正常；薩波現行能力為平衡型，TYPE B依實際資料修正先前提案。r53階段已驗證npm start頁面HTTP200，本次只改顯示文字。

發布驗收：r55公開簽章清單SHA256 `27304a176a71664eacc80520feabc275166fe350018c1448e59e02451e8f8a69`；2個變更blob經HEAD/GET/大小/SHA核對，本機差分53→55、117檔案完整驗證、重試下載0。證據 `D:/Codex_QA/launcher-fishing-r55/release-evidence.json`。

## 2026-10-10 彈幕留言與主題美術 r56檔案

- desktop/launcher-profile-shop.js、.css、launcher.html：彈幕軌道、全文閱讀/刪除、紙張選擇、商城分類、profile子協定呼叫。
- desktop/launcher.js、launcher-social.js：帳號與好友63–92頭像顯示投影，切帳號隔離。
- server/launcher-profile-shop.js：200個總商品、10留言板/20紙/30新頭像、收藏與裝備相容。
- server/launcher-guestbook.js：留言樣式快照、可重複DB遷移、requestId去重。
- server/launcher-profile-command.js、server/index.js：launcher-profile-v1嚴格白名單路由，經舊核心已驗證IPC/Socket傳輸；social.avatars僅可讀自己的好友/邀請圖譜，不接受任意用戶id。
- public/images/launcher_guestbook/boards/*.webp、notes/*.webp：GPT主題圖；public/images/board/avatars/63..92.webp：GPT圓形頭像。
- tools/launcher-guestbook-r56/：商品美術規格、完整prompt、來源與輸出hash、轉檔腳本、validate-assets.py檔案規格檢查與複核索引。
- scripts/launcher_guestbook_styles_qa.js、launcher_guestbook_danmaku_qa.js：隔離SQL/舊core橋接與真實DOM/CSS互動檢查。輸出D:/Codex_QA/launcher-guestbook-r56；非正式玩家帳號交易紀錄。
- scripts/launcher_guestbook_gallery_qa.js：正式HTML/CSS配範例留言，逐紙張排版、240字全文安全區、商城分類與公告用實際畫面截圖。
- config/launcher-announcements-v1.json、public/images/launcher_announcements/launcher-guestbook-r56.webp：r56更新公告與實際介面預覽圖。


## 2026-10-10 商城預覽 r57

- desktop/launcher-profile-shop.js/.css、launcher.html：完整留言板與通用商品預覽對話框。
- server/launcher-profile-shop.js、desktop/launcher.js、launcher-social.js：93–122頭像商品與顯示上限。
- public/images/board/avatars/93..122.webp：30款735×735透明圓形頭像。
- tools/launcher-shop-r57/：六種風格規格、逐張生圖來源、提示與QA紀錄。
- scripts/launcher_shop_preview_qa.js：所有商品預覽、無誤購、切頁/切帳號與完整板面測試；scripts/launcher_guestbook_styles_qa.js與launcher_guestbook_danmaku_qa.js延續SQL和介面回歸。
- D:/Codex_QA/launcher-shop-r57：本次驗證、截圖與簽署差分證據，不包含正式玩家交易。


## 2026-10-10 共用頭像 r58

- server/launcher-profile-shop.js、server/index.js、server/launcher-profile-command.js：帳號頭像投影、收藏驗證、明確選取與好友同步。
- desktop/launcher-profile-shop.js、launcher-social.js、launcher.js：222頭像上限、現有core相容橋接。
- public/start.html、profile.html、game.html：Card共用頭像與已購買選取。
- public/images/board/avatars/123..222.webp、tools/launcher-shop-r58/：100張GPT素材及20種畫風規格/來源。
- scripts/launcher_avatar_sync_server_qa.js、launcher_avatar_sync_browser_qa.js：隔離真實伺服器、雙帳號與三遊戲顯示驗證。
- scripts/build_shared_avatar_release.js、publish_shared_avatar_release.js、launcher_avatar_package_qa.js：三款遊戲SHA共用頭像差分，保護既有基線內容並測試實際runtime快取路由。
- docs/LAUNCHER_AVATAR_R58.json：100張素材規格與來源收據；config/launcher-announcements-v1.json revision68及public/images/launcher_announcements/launcher-avatar-r58.webp為圖文公告。
- scripts/launcher_avatar_announcement_capture.js：實際商城預覽畫面的公告擷取。
- D:/Codex_QA/launcher-shop-r58：QA、素材目視聯絡表、差分簽署/發布/讀回證據。

- docs/LAUNCHER_AVATAR_R58_RELEASE.json：公開r58簽章/三遊戲套件/商品及正式cache差分收據、QA範圍與限制。


## r59 商店本機預覽與頭像修正

- desktop/launcher-profile-shop.js：公開商品快照、背景核對、穩定商品DOM、帳號/錢包競態防護。
- scripts/launcher_shop_local_catalog.js / launcher_shop_local_loading_qa.js：目錄生成與一致性gate、慢網路/離線/交易測試。
- scripts/build_avatar_repair_release.js：在r58三款套件上僅替換核准11張；launcher_avatar_package_qa.js可用AVATAR_PACKAGE_QA_OUT指定驗證收據。
- scripts/launcher_avatar_r59_capture.js：隔離fixture下擷取正式商店頭像預覽，供圖文公告。
- tools/launcher-shop-r59：GPT提示/來源/匯出工具、release-assets.json白名單、build-overlay.js與check-art.py。
- docs/LAUNCHER_AVATAR_R59.json：11張素材格式/SHA與本機商店驗證；D:/Codex_QA/launcher-shop-r59為完整QA。

- docs/LAUNCHER_AVATAR_R59_RELEASE.json：2026-10-11公開清單/遊戲alias/blob與正式cache差分驗收收據。


### r60 圖片頭像與同步

- desktop/launcher-profile-shop.js/css、launcher.html：圖片頭像選擇器；scripts/launcher_avatar_picker_qa.js 為操作/外觀/帳號競態驗證。
- server/index.js、public/js/board_shared.js、board_start.js、board_game.js：共用帳號頭像事件、房間/遊戲/航海紀錄顯示投影；scripts/launcher_avatar_live_sync_qa.js 為隔離SQL及雙瀏覽器驗證。
- tools/launcher-avatar-r60/release-spec.json、build-release.js、publish-game.js：r60定向差分封裝與不可覆寫CAS發布；scripts/launcher_avatar_identity_package_qa.js 用實際core路由驗證三款program。
- public/images/launcher_announcements/launcher-avatar-r60.webp：本次介面實際截圖公告；D:/Codex_QA/launcher-avatar-r60 存放QA與公開讀回證據。

- docs/LAUNCHER_AVATAR_R60_RELEASE.json：r60公開manifest/catalog/program、完整商城與正式cache驗收收據，含控制台讀回及原自動下載量未觀察的界線。


### r61 名片與紀錄回收

- desktop/launcher-profile-shop.js/css、launcher.html、launcher.js：獨立名片編輯、穩定頭像選擇網格與帳號選單入口。
- public/images/launcher_profile/captain-card-wide-r61.webp、docs/LAUNCHER_PROFILE_R61_ART.json：本次GPT預設名片背景與生成規格。
- server/index.js：board_campaign_preferences及BOARD_CAMPAIGN_VISIBILITY；public/board_start.html、public/js/board_start.js提供確認、回收區和恢復。
- scripts/launcher_profile_editor_r61_qa.js、board_voyage_record_delete_qa.js：隔離UI/持久化/權限驗證；tools/launcher-profile-r61與scripts/launcher_profile_r61_package_qa.js為差分封裝及core路由檢查。

- docs/LAUNCHER_PROFILE_R61_RELEASE.json：r61公開catalog/manifest/immutable blob、正式cache差分與新存檔回收API權限拒絕的驗收收據。


### r62 名片與便條介面

- desktop/launcher-profile-shop.js/css、launcher.html：緊湊名片、留言board、紙上輸入dialog、可視化留言紙選擇。
- scripts/launcher_profile_guestbook_r62_qa.js、launcher_guestbook_danmaku_qa.js：實際renderer隔離驗收與既有彈幕流程回歸。
- tools/launcher-profile-r62/*：baseline保留、簽章差分建置、CAS發布、公開catalog/manifest及本機core/cache驗證。
- docs/LAUNCHER_PROFILE_R62.json：來源UI驗證；公開完成狀態另見release收據。

- docs/LAUNCHER_PROFILE_R62_RELEASE.json：公開r62簽章、CAS、完整catalog、core protocol、正式快取與資料保留收據。


`tools/launcher-download-speed/package-release-qa.js`：釘住舊 r62 簽章／320 檔，核對新核心來源與 ASAR/resources、精確資源白名單與三款 fallback manifests。`scripts/desktop_launcher_content_overlay_qa.js`：包含異核心有效簽章安靜略過與拒絕偽造案例。`docs/LAUNCHER_DOWNLOAD_RELEASE_PACKAGING_20261019.md`：1.2.24 封裝連續性。`docs/DOWNLOAD_SPEED_RELEASE_20261019.json`：兩平台公開交付總收據。


2026-10-19 發布驗證工具：tools/launcher-download-speed/dependency-release-qa.js 比對封裝依賴與既有正式 ASAR 的逐檔 SHA；packaged-smoke-qa.js 使用獨立測試資料與 CDP 載入隱藏 lazy 圖片，保留建置內原始啟動／媒體斷言及 EXE／ASAR bytes。

2026-10-22 跨端青雉劇情控制權修正：public/js/board_game.js 的 markAokijiCaptureModalIdentity / presentPendingAokijiCaptureStory 記錄暫時 modal 控制權，當快照套用由觀看轉回本人（或反向）時，只重建該段劇情的權限回呼。同權限不重建，不改 gameState、Socket.IO 名稱、角色 id、存檔、戰鬥或劇情規則。基線 origin/main 5f47a1c549c3465709e399f462513952d4f87476，其 board_game.js SHA e6465018a74acbfb0a0e03ac8b04b8cfe4a6ac28dc61577ca6cb5539fe55be6c 已對上公開 Board package-83b5cb65d174761d。此稀疏工作樹只取發布程式與文件，保留原 D 槽正式工作樹未提交變更。原程式契約重現 false→true 仍停在觀看，修正後渲染順序 false,true,false，同權限不重建通過；混合 Godot/公開桌機連線實測持續中。LATTICE API 本階段不可用，未宣稱登記/圖譜成功。測試細節與真機限制保留於 C:/Codex_QA/native-crossplay-r34-20261021。


2026-10-22 r34 發布證據：public/js/board_game.js 僅7行青雉modal權限修正；scripts/aokiji_capture_authority_qa.js 驗證同權限不重建、權限切換才重建。public/desktop/catalog-v3.json 與 manifests/board-package-1e0e16365e08c407.json 只更新Board程式一項。混合端/上傳/公開blob核驗收據位於 C:/Codex_QA/native-crossplay-r34-20261021；不含憑證、玩家存檔或正式帳號資料。


## 2026-10-25 多人操作權

public/js/board_game.js 的 applyBoardLanPayload 在非同步套用結束後呼叫 syncTurnActionButtons；不修改玩法或網路格式。

- docs/BOARD_POSTGAME_SYNC_20261026.md：通關後同步、決鬥動畫鎖與幾何快取變更及驗證邊界。

2026-10-27：爭霸戰新增桌機共用牌桌、頭像選人及卡片飛行；規則/同步不變。詳見 DEV_WORKFLOW.md 本日記錄。


2026-10-28：server/engine.js 公開互動 EMIT；scripts/card_action_presentation_qa.js 引擎差異驗證；scripts/card_action_sync_qa.mjs 本機雙瀏覽器；手機 android/web/card-phone-fx.* 與 art/card-status-{guard,dodge}.webp 透過產生器輸出桌機 public/{js,css}/card-desktop-table.*。詳見 CARD_ACTION_CLARITY_20261028.md。


Card cinema source: android/web/card-phone-cinema.css and card-phone-fx.js in the mobile authority; generated desktop bundle public/{js,css}/card-desktop-table.*. QA: android/card-cinema-qa.mjs. Details: CARD_CINEMA_20261028.md.


Mobile shared hand controller/style: android/web/card-hand-dock.js/.css; desktop generation includes the same controller. QA: android/card-hand-duel-qa.mjs.


Card presentation additions: card-phone-flow.js queues original packets; card-phone-library.js/.css owns viewer-visible libraries and venue backgrounds; card-phone-coin.js displays original server coin outcomes. Source/art/QA: docs/CARD_FLOW_LIBRARY_20261028.md.

Card animation sequencing: shared card-pile-actions.js and card-phone-flow.js generate desktop presentation; see CARD_ACTION_SEQUENCE_20261028.md.


## 2026-10-28 Card duel finishers and outcome gate
Shared presentation adds 20 GPT-generated transparent special-move sprites, selected from a cosmetic shuffle bag without reading winning/hidden cards. Only the public duel_log loser face can be revealed at impact. Actual card texture is masked, split, shattered, melted or displaced; fragments move away before outcome text. silent_discard is no longer a preview narration. Guess/effect result notices wait until the complete transaction animation and pile travel finish. Rules and server packet formats remain unchanged.
DRAW retains the original pending request guard and sends once immediately; the original draw movie is bypassed. A pending card flight waits for the actual hand layout instead of being consumed before its target becomes visible. Active turn is highlighted in the public HUD.
Source modules: android/web/card-duel-finishers.js/.css, card-turn-draw.js, card-phone-fx.js, card-phone-flow.js, card-phone-flight.js, mobile-sources.mjs, build-card-desktop.mjs. Desktop delivery: public/js/card-desktop-table.js, public/css/card-desktop-table.css, public/game.html. GPT prompt provenance: android/web/art/card-finishers-v1-prompts.json.
Validation records are stored under D:/Codex_QA/card-finishers-20261028. Browser checks and packaging are separate from real Android/iPhone acceptance. Release receipt will record published bytes.

2026-10-28 — Card HUD combat presentation and new art/module map: CARD_HUD_COMBAT_20261028.md.

2026-10-28 — Card visual handoff source/QA map: CARD_VISUAL_HANDOFF_20261028.md.


2026-10-29: server/card-result-identity.js supplies visible Card protocol capability and stable final endedAt; scripts/card_result_identity_qa.cjs checks retransmission/new-match isolation. scripts/card_native_preview_qa.cjs compares original Card effects and the optional Law two-step flow.

2026-10-29: build_native_card_launcher.cjs packages either isolated internal or explicit original-identity release from a verified native runtime; native-card-bridge/runner manage private account/media and native process lifecycle.

- `scripts/native_card_visible_window_qa.cjs`: actual player-PCK GUI visibility regression under an isolated account/profile; detects running-but-hidden Windows games.

2026-10-29 pending: desktop/native-card-handoff.js owns same-origin match navigation/ready/return lifecycle; scripts/native_card_handoff_qa.cjs verifies lifecycle and private readiness; scripts/build_native_card_match_runtime.cjs derives a sealed Windows PCK with two resource overrides. Publication gates pending.


## 2026-10-29 Windows 1.2.29 original Card restoration

Player acceptance rejected the native Card match. desktop/main.js removes the native match handoff so the existing start.html lobby navigates directly to the original game.html in the same BrowserWindow. Original launcher UI, authentication, game rules, and mobile releases remain unchanged. scripts/build_web_card_launcher.cjs omits the unused native runtime; desktop package versions advance to 1.2.29 for a forward update. Candidate QA: exact packaged source parity (47 files; only main.js and package metadata changed), isolated packaged launcher smoke, immutable public EXE/blockmap SHA-256, real production delta reconstruction from 1.2.28 (1,661,799 bytes in 14 ranges). Original web-game integration and public manifest readback are tracked at D:/Codex_QA/card-web-restore-20261029.

2026-10-29 — Card field/source/QA mapping: CARD_FIELD_STAGE_20261029.md. Generated desktop bundle consumes shared android/web presentation modules.

2026-10-30 — android/web/card-seat-hud.js/css and art/card-seat-hud-v1.webp own the integrated ordered player rail. android/card-six-seat-qa.mjs checks original Card HTML/engine presentation. Generated desktop CSS/JS are built by android/build-card-desktop.mjs; see CARD_SIX_SEAT_HUD_20261030.md.

2026-10-30 — Shared card-seat-hud owns opponent/self plates and status details; stage/targets integrate original actions; hand-dock limits hitboxes. New art and QA mapping in CARD_MATCH_HUD_20261030.md.

2026-10-30 — Original Card next-round starter flag, larger/lower current turn, differentiated GPT sniper hit/miss/defense presentation. Normal Roger and enhanced prediction are distinct; rules unchanged. Sources and verification boundary: CARD_TURN_SNIPER_20261030.md.


2026-10-30 — card-private-enhance.js/css owns local hand transformation; card-phone-piles owns current STATE venue intro; card-hud-combat owns anime cut-in art/presentation. Source/tests/provenance: CARD_PRESENTATION_REPAIR_20261030.md.

- Desktop review: android/web/card-desktop-layout.css owns desktop-only round intro and self/log spacing; android/card-anime-preview-qa.mjs records desktop 1366x768 fixtures. Preview output is C:/Codex_QA/card-desktop-preview-20261030/review.html.

- Desktop skill intro module: shared android/web/card-anime-skills.js/css; art/card-anime-skill-{id}-v1.webp and card-anime-skills-v1-prompts.json; QA android/card-anime-skills-qa.mjs. Resume/evidence: docs/CARD_ANIME_SKILLS_20261030.md.

2026-10-30 — CARD_ANIME_SKILLS_SOURCE_RECEIPT_20261030.json identifies exact editable sources/art and six final QA reports. card-anime-handoff-qa.mjs covers cut-in-to-original-action completion; card-action-sequence-qa.mjs uses formal Card source.

2026-10-30 — CARD_ANIME_SKILLS_RELEASE_20261030.json records immutable upload and live catalog/manifest/runtime/program/CORS verification.

2026-10-30 — android/preview/card-zoro-awakening.js/css/prompts and android/card-zoro-awakening-qa.mjs own the opt-in Zoro projection sample. CARD_ZORO_AWAKENING_PREVIEW_20261030.md/json map editable source, generated art, original movie and validation.

- Card perimeter/video prototype: android/preview/card-video-projection.js/css; beam prompt JSON and android/web/art/card-video-projector-beam-v1.png in shared Android source tree. Tests: card-video-projection-qa.mjs and card-stage-anchor-qa.mjs. Evidence: docs/CARD_VIDEO_PROJECTION_PREVIEW_20261030.md/json.

- card-projection-layer-probe.mjs: temporary read-only browser stacking diagnostic; card-video-projection-qa.mjs verifies foreground overlap and ordered card/screen perimeter laps.

- CARD_LIVE_REVEAL_PREVIEW_20261031.md/json: latest opt-in Zoro running-video sweep prototype and source/QA receipt, replacing the October 30 sequential reveal sample.

- scripts/build_card_program_update.js: committed Card-only candidate builder/promoter preserving media, Board, Chess and v2. CARD_STABLE_RELEASE_20261031.md tracks desktop/mobile publication.


2026-10-31 PUBLICATION COMPLETE. Desktop package-eb3502616db0e3d5 / release commit de85f7466f1b5f9db38afd857f18f882287dee08: public catalog, Card/Board/Chess manifests and runtime identities, all 31 Card program bytes and three CAS objects verified. Only three Card presentation files changed; launcher/lobby/server/rules/media/Board/Chess preserved.

Android v059 signed APK 469274455 bytes, SHA 19b547e33970bf2017eaeee72aa3b04af47139443e12c123b9b6a33efbbec7a9. Public pointer activated and exact bytes read back. v058->v059 patch 31999897 bytes (93.181 percent less download), exact signed APK reconstruction verified. Production Java updater passed 20 real HTTPS checks with explicit Android JVM stand-ins, zero full APK requests; actual APK signature/alignment/version independently checked. 3545 package entries unchanged. Only game-mobile.js/css, package version and signature entries differ.

iOS v059 unsigned IPA 432826208 bytes, SHA 95c932613209d75b13a1601aa57c0a35bfeff9bea974bd5b5deb326bd73557dc; GitHub run 41100000091 produced the hash-verified arm64 build and reports. Local archive/PCK/runtime/framework/launcher readback passed; public object SHA/length and pointer verified. 1533 launcher files preserved; only two Card mobile bundles changed. Owner iloader signing/install remains required. Original native Board retained; native-card.tscn route remains disabled. Paused enhanced projection prototype and its raw movie hook are excluded; original enhanced playback is retained.

Current browser checks: {"androidAnime": 252, "iosNarrow": 190, "desktopPresentation": 30, "localTwoBrowserSync": 8}. These isolated browser and packaging checks are not physical phone or real-account multiplayer acceptance. Evidence C:/Codex_QA/card-release-v059-20261031/release-final.json, source-receipt.json and platform publication receipts. LATTICE tools unavailable; no persistent task/graph claim. Existing scoped Card release builder checks were tightened and made Windows-newline compatible, not a new game engine or rule change.


Card venue/skill adapters: server/card_venue_ready.js and server/card_skill_intent.js; scripts/card_venue_ready_client.js is embedded in public/game.html. Shared anime module android/web/card-anime-skills.js is also embedded for existing v059 clients and compiled into desktop JS. Focused tests: scripts/card_venue_ready_qa.js, scripts/card_venue_ready_browser_qa.mjs, scripts/card_skill_intent_qa.js; mobile android/card-skill-intent-qa.mjs.


Card outcome timing: scripts/card_outcome_guard.js embedded in public/game.html; server/card_skill_intent.js public declarations; scripts/card_all_effect_cases.js and card_all_effect_flow_qa.js audit all normal/enhanced effects with six viewers; shared android/card-all-effect-render-qa.mjs checks actual rendered animations.


Card readiness: server/card_presentation_ready.js and server/index.js; scripts/card_group_ready_client.js embedded in public/game.html. QA: card_presentation_ready_qa.js, card_group_client_qa.js, card_group_sequence_qa.js, card_group_ready_browser_qa.mjs, card_group_offline_qa.js. card_group_server_fixture.js compiles the original server inside a test process and accepts fixture seeds only on private stdin; no production route.

Card match polish: shared android/web/card-match-polish.js/css plus card-duel-finishers.js/card-seat-hud.js; desktop generated bundle and game.html compatibility block. Validation: android/card-match-polish-qa.mjs and scripts/card_flow_sync_qa.mjs.


Card choice layout: shared android/web/card-phone-fx.js, card-match-polish.js/css; public/game.html compatibility block and generated desktop bundle. QA: android/card-other-cards-ui-qa.mjs, card-other-intros-qa.mjs, card-other-flow-qa.mjs.


2026-10-31: Card acquisition/projection modules and provenance: android/web/card-acquisition-charge.js, card-enhancement-summon.js/css, docs/CARD_SUMMON_ART_20261031.json; scoped public compatibility and generated desktop assets described in CARD_ENHANCED_PROJECTION_20261031.md.


2026-10-31: Compact card-footprint projection, character-origin white transition and movie-end recall; choices wait until recall finishes. Header backdrop cleanup and verification: CARD_ENHANCED_PROJECTION_20261031.md. Rules unchanged.


2026-11-01: android/web/card-action-cues.js/css provide target/draw cues; card-phone-coin, card-hud-combat and card-duel-finishers contain presentation fixes; server/index.js schedules mandatory paralysis via the original engine; scripts/card_status_interactions_qa.js validates it. Details in formal CARD_STATUS_INTERACTIONS_20261101.md.


2026-11-01: Card source android/web/card-art-ready.js handles public artwork decode/cancellation; card-next-starter.js/css provides existing-marker status-row art/detail; card-next-starter-v2.webp is GPT artwork. Generated shared game.html/css/js deliver installed-v059 compatibility. See CARD_MOBILE_EFFECTS_20261101.md.


2026-11-01: CARD_ONLINE_FLOW in game.html embeds android/web/card-phone-flow.js; early online-pending marker prevents the installed older queue from mounting twice. result/shop/tutorial transport comments rotate immutable download keys only. See CARD_LEGACY_MOBILE_20261101.md.


scripts/card_native_entry_qa.js tests real worker retirement routing; card_killer_stage_qa.js, card_killer_cpu_qa.js and card_killer_mobile_qa.mjs cover Killer confirmation and presentation gates.


2026-11-01: card-sniper-sequence / card-menu-layout modules and card_sniper_menu_qa.mjs; formal public game.html and generated desktop JS/CSS. See CARD_SNIPER_MENU_20261101.md.

2026-11-01：server/marineford-engine.js 規則；server/marineford-rooms.js MF_* 同步；public/marineford/ UI/卡片；scripts/marineford_* 驗證及媒體發布；docs/MARINEFORD_20261101.md 規則來源/驗證邊界。

2026-11-01: Marineford release clients are Windows 1.2.30 / Android v060 / unsigned iOS v060. Public channels and packages verified; Android physical launch/CPU/private-read flow checked, 20 HTTPS delta checks and 45 isolated browser checks pass. Final online hand/read layout rollout is being byte-checked. See docs/MARINEFORD_20261101.md and MARINEFORD_*_20261101.json receipts.

2026-11-01：獨立頂上戰爭篇士氣改為戰鬥時自動消耗 1 個並 +2；marineford-engine.js / marineford-rooms.js 強制規則、marineford.js 移除是否使用選項。新測試與發布範圍詳見 DEV_WORKFLOW.md 最新紀錄。

## 2026-11-01 Marineford 新美術候選版
- public/marineford/art/v2/：獨立新美術；封面另供 images/game_launcher/launcher_marineford_cover_v2.webp。
- public/marineford/sound.js：原創程序合成音效、使用者互動解鎖、背景暫停。
- server/marineford-records.js：伺服器勝負帳本、UUID 去重、保護 stats。
- scripts/marineford_records_qa.js：真實 PostgreSQL 相容引擎驗證；marineford_visual_qa.cjs：隔離身份的部分排版檢查。
- docs/MARINEFORD_V2_ART_PROVENANCE_20261101.json：GPT 生圖提示與素材目的地。
- scripts/marineford_media.js：缺少新素材即拒絕生成發布清單；不能繞過檢查發布半成品。

### Marineford v2 additions (2026-11-01)
- public/marineford/art/v2/: 40 new illustrated assets; old root art is compatibility-only.
- public/marineford/sound.js: original WebAudio cues, gesture unlock, mute/background controls.
- server/marineford-records.js: idempotent server-owned match/faction records.
- scripts/marineford_records_qa.js / marineford_visual_qa.cjs / marineford_browser_qa.cjs: SQL, layout, full multiplayer privacy/flow verification.
- docs/MARINEFORD_V2_ART_PROVENANCE_20261101.json / MARINEFORD_V2_QA_20261101.json: art origins and actual candidate evidence.

## 2026-11-01 Marineford polish
- public/marineford/art/v2/hud-readable.webp：新增 GPT 圓形玩家資訊框；舊素材保留相容。
- public/marineford/marineford.js / marineford.css / index.html：穩定 HUD 節點、詳情與選人全頁、確認鈕、戰鬥舞台／姓名／字幕分區。
- scripts/marineford_polish_qa.cjs：Chromium／WebKit 四種橫向尺寸，文字範圍、遮擋、長名稱、戰績、私密演出檢查。
- docs/MARINEFORD_POLISH_QA_20261101.json / MARINEFORD_POLISH_ART_20261101.json：本輪實際驗證與美術來源。

### 2026-11-01 Marineford 規則再核對
- `docs/MARINEFORD_RULES_AUDIT_20261101.md`：使用者原卡／規則書、官方參考、29 牌映射與兩人差異。
- `scripts/marineford_rules_edges_qa.js`：抽回牌不足、頂牌補牌排序、非零海軍席位、私下看牌與同點數隱私、門檻與複製技能精確回歸。

- `scripts/marineford_factions_qa.cjs`：觀戰者陣營視角、六人上下兩列、原卡面／卡背完整顯示、處刑與本部進度、2／3 人生命上限的 Chromium／WebKit 檢查。


## 2026-11-01 頂上戰爭演出
- scripts/marineford_cinema_qa.cjs：真實速度階段／私牌隱私／明牌縮圖／三種勝負持續畫面測試。
- docs/MARINEFORD_CINEMA_20261101.md：本次規則說明、素材與跨平台發布驗證。
- public/desktop/launcher-content-v1.json：Windows 1.2.31 封面單檔簽章素材更新，revision 63。


## 2026-11-01 Marineford 遊戲盒
- public/images/game_launcher/launcher_marineford_box_v3.webp：GPT 生成立體盒圖。
- launcher_marineford_box_interior_v1.webp：本作冰灣內盒圖。
- docs/MARINEFORD_BOX_20261101.md / MARINEFORD_BOX_ART_20261101.json：範圍、驗證、素材來源與提示。


## 2026-11-01 頂上戰爭卡面與助威
public/marineford/art/v2/redraw-*.webp：29 張新卡、處刑台及兩陣營助威軍勢。docs/MARINEFORD_CARDS_ART_20261101.json：生圖提示與來源。scripts/marineford_cards_morale_qa.cjs：雙視角、全卡文字、實際左右選牌、士氣順序與重連取消檢查。


## 2026-11-02 頂上戰爭直式戰況板
public/marineford/art/v2/refined-justice-*.webp、scaffold-rear.webp、lobby-panorama.webp、command-panel.webp、meter-*-vertical.webp、fx-fortress-break.webp：本輪選用 GPT 素材。scripts/marineford_battleboard_qa.cjs：起始頁、頭像、直式表、演出順序與取消測試。docs/MARINEFORD_BATTLEBOARD_{ART,QA}_20261102.json：提示與實測證據。


### 2026-11-02 Marineford 同一登台路線
- public/marineford/art/v2/scaffold-field-{navy,pirate}.webp：GPT 生成艾斯與處刑台整合場景，背／正視角。
- public/marineford/marineford.js：renderNavyStage、renderProgress、progressBeat、兩側牌堆抽牌與新手牌落點。
- public/marineford/marineford.css：單一新版戰場佈局段，保留大廳／卡片／全螢幕詳情／特效樣式。
- docs/MARINEFORD_SCAFFOLD_ART_20261102.json：生成工具、完整提示、來源、尺寸與 SHA256。
- scripts/marineford_battleboard_qa.cjs：共享路線、完整資訊、Ace 中央保護範圍、牌堆／HUD／公開正義不遮牌、演出順序及恢復取消。


### 2026-11-02 地面牌堆
- public/marineford/art/v2/victory-ace-route.webp：GPT透明直式側表，比例1:3；完整提示與雜湊在 docs/MARINEFORD_GROUND_ART_20261102.json。
- public/marineford/marineford.js：openMatchMenu 由自己頭像詳情進入；deck-plane 的數量圖層、地面抽牌與洗牌演出。
- scripts/marineford_ground_qa.cjs：四尺寸雙視角、兩張手牌、側表遮擋、無常駐選單、0/1/12張堆疊、地面抽牌／洗牌／重連取消與完整文字檢查。

2026-11-02：marineford.js/placeGroundDecks 使用共用場景消失點、前景地面四角計算投影；resize 自動重排。draw-flight 保留平面／牌面父子結構以符合 WebKit。marineford.css 的 #justice 是右側兩欄收集區。

### 2026-11-03 演出故障與斜線
public/game.html 的 playEnhFxFor 擁有影片世代、載入／停滯 watchdog 與清理；primeIOSMediaOnce 不可碰觸正式播放。public/js/card-desktop-table.js 與 HTML 相同的投影版本 4 對已裝手機提供線上修正。marineford.js 的 skillCutin 僅使用公開牌，playedFlight 保留牌桌。card_video_recovery_qa.mjs 包含永不 settle 的 play Promise、warmup 延遲、真 MP4 與 ACK；marineford_cutins_qa.cjs 包含雙陣營／正義及中斷。
原房間限定重連：game.html resumeOnly / ROOM_UNAVAILABLE ↔ server/index.js JOIN_ROOM；scripts/card_room_resume_qa.js 驗證正常建房、保留原五席及過期房不重建。


### 2026-11-03 頂上戰爭看牌與雷射
scripts/marineford_peek_laser_qa.cjs 驗證公開牌文字、三尺寸、私有取牌／閱讀／歸還、雷射與結果時序及同步 ACK。public/marineford/marineford.js/.css、server/marineford-engine.js 為本輪程式；marineford-media-v1.json 納入 art/v2 的 kizaru-stage-front/back、emblem-marine-source、emblem-whitebeard-source、fx-laser-burn-rim，合計129張，5張新增，既有124項不變。


### 2026-11-03 爭霸戰發布來源
public/game.html、js/card-desktop-table.js、css/card-desktop-table.css 為三份正式runtime；scripts/build_card_hud_collection.mjs 由既有Android共用來源同步線上相容段。card_hud_collection_qa.mjs、card_discard_face_qa.mjs 與 card_flow_sync_qa.mjs 保留最終測試。scripts/publish_card_program_blobs.js 釘住 package-854bbf29a3a708f1，只允許三份新程式，1054個舊media與Board／Chess原樣保留。CARD_HUD_COLLECTION_20261103.md、CARD_SELF_CAPTAIN_ART_20261103.json 記錄重建與新圖原稿／prompt。


2026-11-03 爭霸戰正式候選：由提交06491ed24569ee12e0735e6dd22660d184a1b013與公開package-854bbf29a3a708f1產生package-3987dc38668831bc；manifest SHA-256 84d351272029addced0acc42785a09f94a6129e1189608772b8c1c3abf4f65aa。official builder核對31程式，僅HTML／JS／CSS三檔變更，1054既有media、Board／Chess與sourceTrees逐項保留。外部candidate完整驗證後promote，未使用舊eda68草稿；CAS／Render公開驗證完成後另寫交接收據。


## 2026-11-03 兩款遊戲公開驗證後啟用更新情報
Marineford e678a9e3fb590e409400b6f578943a010a38ae33 已於 Render Live，公開JS／CSS／129項媒體清單與5張新CAS SHA通過；舊124項及各入口保留。Card 0806af5bca486064d2222d6cd05538b62ffb51cc／package-3987dc38668831bc 已 Live，公開catalog、三款manifest/runtime與3份程式SHA通過；1054媒體、Board／Chess與Marineford均保留。production AssetStore只下載3份變更程式54123211bytes，重建實例後重用驗證索引，第二次0requests／0bytes；不是834MB完整遊戲重安裝驗收。
config/launcher-announcements-v1.json 修訂72→73，僅新增爭霸戰及頂上戰爭2則，69則舊內容／順序完全保留。Card資訊鎖package-3987dc38668831bc；現行協定不接受marineford scope，頂上戰爭資訊使用一般launcher更新，僅在公開版本確認後啟用。公告隔離PGlite／實際handler QA82項與無DB npm start五路由通過，未操作正式帳號，未做實體Android/iPhone驗收，未重包APK／IPA。資訊對外部署與最後讀回另見交接收據。


2026-11-03發布收據：docs/TABLETOP_RELEASE_20261103.json記錄兩款正式提交、Card package-3987dc38668831bc、更新情報修訂73／2則與驗收界線。D:/Codex_Project_Coordination/tabletop-series/handoffs/marineford-20261103-release.json、20261103-card-hud-collection-release.json保存原交接、canonical／raw SHA、公開驗證、更新情報位置與未測平台；不是LATTICE資料庫記錄。


### 2026-11-03第二波Card選牌與索隆維護
card-picker-panels.js/.css、card-zoro-result.js、card-phone-fx.js在既有Android共用來源維護；build_card_picker_panels.mjs將相容段內嵌game.html，另生成desktop CSS／JS。card_picker_panels_qa.mjs及card_zoro_number_qa.mjs驗證介面與公開結果；server/engine.js新增zoro_discard.cardId，無state變更。CARD_PICKER_PANELS_20261103.md、CARD_PICKER_ART_20261103.json記錄三張圖與prompt；publish_card_program_blobs.js本輪釘package-3987dc38668831bc，只允許3program新CAS。


### 2026-11-03第二波Marineford頭像選人
marineford.js/.css處理lobby進度隱藏、六類server targets頭像選人、實際portrait rect雷射及13格猜號；kizaru-dialogue.webp與guess-number-tile.webp為兩張新內建imagegen素材，提示／原檔見D:/Codex_QA/marineford-target-hud-20261103/art-provenance.txt。marineford-media-v1.json 131邏輯項，舊129項保留；marineford_peek_laser_qa.cjs、marineford_browser_qa.cjs改用真實頭像互動。


2026-11-03第二波發布候選：Card source2595359921bf63b0957c2be04e6a5b4109549669、MF sourced34d74a092c252eaceff8168f3ca24a87bfd4c5d，共同候選package-da2d1f412f0db8a8；manifest SHAc25862cd957aec95d244cedb7e9b96e7f35b2f63614de575ed95dd9e3f38c39d。official builder及獨立重算31程式／1085項均通過，只改3public program共55268837bytes，1054media與Board／Chess保留。MF131邏輯項僅新增2CAS共104334bytes，舊129項不變。已核對公開Zoro cardId的後端來源依賴，發布時必須隨同Render新engine；公告於公開驗證後再啟用。


2026-11-03第二波公開驗證：package-da2d1f412f0db8a8／manifest c25862cd957aec95d244cedb7e9b96e7f35b2f63614de575ed95dd9e3f38c39d在3e0ac19631a356ac1e4810a331c32b3389e537d1 Render Live後完成10組public readback與3程式AssetStore／重建0下載核驗。MF131邏輯媒體保留舊129，只新增2CAS；config/launcher-announcements-v1.json修訂74新增Card選牌／索隆與Marineford頭像／猜號2則，舊71不變。QA在D:/Codex_QA/card-picker-release-20261103，正式發布收據為CARD_PICKER_RELEASE_20261103.json及協調handoffs的兩份本波release JSON；公告實際Live另核對。


2026-11-03第二波發布完成：CARD_PICKER_RELEASE_20261103.json彙整package-da2d1f412f0db8a8、25953599/d34d74a/3e0ac196來源、最終Render情報提交0dcb563d9314ef4657050866dc5d13f95c50d88b與修訂74的兩則更新；對應協調handoffs兩份release收據含來源SHA、CAS、公開程式／後端commit證明與未驗收平台。外部QA的verify-public-card.cjs負責10組公開／差量快取核驗，verify-after-announcements.cjs負責公告Live後16公開讀回，source-protection-check.cjs確認46項來源保護；finalize-receipts.cjs先驗證各收據後保留原文更新協調狀態。


2026-11-03：Marineford renderPlayers 依team分列；renderProgress/progressBeat採固定七格救援座標；guessSeat複製完整seat呈現閃避；pirateGuess僅文字及結果。QA涵蓋2–6人與兩方視角。


2026-11-03：Marineford public-cards只留縮圖和階級／可及性標籤；CSS區分pirate上方及navy下方；MF_PUBLIC_ONLY驗證雙方實際公開牌點擊。


2026-11-03：server/marineford-rooms.js lifecycle/online/cpuControls管理離線接管與空房60秒；scripts/marineford_reconnect_qa.cjs為真Socket.IO重連／接管／關房回歸。


2026-11-03 Marineford三波整合：team2c9f163、public-row98884cd、rooms01d55e418各source/public-readback與fresh immutable證據分存D:/Codex_QA/marineford-team-release-20261103、marineford-public-row-release-20261103、marineford-reconnect-release-20261103。三則資訊一次進config/launcher-announcements-v1.json修訂75，舊73則保留。rooms新生命週期只以實際Render commit與Git blob證明來源；post-announcement-public.json核對最終提交與最新前端、共享metadata及後端身份。正式source摘要MARINEFORD_TEAM_RELEASE_20261103.json、MARINEFORD_PUBLIC_ROW_RELEASE_20261103.json、MARINEFORD_RECONNECT_RELEASE_20261103.json各對應協調handoff release收據，分清首次發布與最終服務提交，不把其他工作樹WIP當本波程式。


2026-11-03 Marineford三波發布收據：MARINEFORD_TEAM_RELEASE_20261103.json、MARINEFORD_PUBLIC_ROW_RELEASE_20261103.json、MARINEFORD_RECONNECT_RELEASE_20261103.json對應協調handoffs的team-perspective/public-row/reconnect-release JSON。qreconnect/finalize-three-phase-release.cjs嚴格讀三段來源／public13、三套immutableQA、75公告82QA、最後Render/16連續性與38source保護後才寫收據及備份4MD。最終服務來源1ef8a2d9f15decaa30fe33a7810d6b8afe56e191；後續僅本輪文件提交使用skip render，未交接程式仍保留。


<!-- CARD_MEDIA_FLOW_20261103_BEGIN -->
## 2026-11-03 Card媒體流程
public/game.html與generated js/card-desktop-table.js、css/card-desktop-table.css為本輪3份runtime。scripts/build_card_media_flow.mjs同步Summon與CARD_MEDIA_FLOW／CARD_RESULT_CUTINS線上相容段；card_enhancement_ready_qa.mjs、card_result_cutins_qa.mjs、card_return_hand_qa.mjs分開驗真影片準備、公開結果斜圖及還牌／兩手牌操作。共享android/web新增card-enhancement-ready.js、card-result-cutins.js、card-return-hand.js/.css，修改card-enhancement-summon.js/.css與mobile-sources.mjs、build-card-desktop.mjs。無新媒體／引擎／規則。CARD_MEDIA_FLOW_20261103.md與D:/Codex_QA/card-media-flow-20261103/artifact-inventory.json、formal-scoped.patch提供精確交接來源；發布以後續release收據為準。
<!-- CARD_MEDIA_FLOW_20261103_END -->


2026-11-03 Card媒體流程候選manifest：public/desktop/manifests/card-package-1c838d6bf03ea7a3.json，由scripts/build_card_program_update.js以外部candidate產生並驗證後promote；public/desktop/catalog-v3.json只切換Card，其他遊戲與媒體記錄保留。外部QA在D:/Codex_QA/card-media-flow-release-20261103，僅3program CAS發布，無媒體或原生安裝包上傳。


2026-11-03 Card媒體流程公告：config/launcher-announcements-v1.json修訂76，新增1則card-20261103-media-flow，依賴package-1c838d6bf03ea7a3，保留76舊則。D:/Codex_QA/card-media-flow-release-20261103保存三程式CAS、公開20請求、程式快取首輪下載／重啟0下載、公告82及後續最終連續性證據；沒有更改既有原生63安裝包。


2026-11-03 Card媒體流程發布收據：docs/CARD_MEDIA_FLOW_RELEASE_20261103.json對應D:/Codex_Project_Coordination/tabletop-series/handoffs/20261103-card-media-flow-release.json；docs/CARD_MEDIA_FLOW_20261103.md置頂最新正式狀態並保留全文。完整來源／候選／CAS／首次20公開讀回／公告82／手機14 API通道／最後17連續性／55保護證據位於D:/Codex_QA/card-media-flow-release-20261103。最終服務來源69deed56b2206057d41f1b5bb2217cef6ee4172a；後續僅文件提交不替代服務來源。


<!-- CARD_ENTRY_VIDEO_20261103_BEGIN -->
2026-11-03 Card入場/影片：public/game.html內head boot/樣式選擇、CARD_MATCH_ENTRY、CARD_VENUE_READY與pending播放fallback；generated card-desktop-table.js含新版venueclient。新css/card-native-online.css與images/card-presentation/41張既有原WebP供native按需取得，desktop大CSS不改。scripts/build_card_native_styles.mjs以canonical共享CSS/原圖產生，--check及CARD_NATIVE_STYLES_20261103.json釘來源和releaseWhitelist。scripts/build_card_media_flow.mjs同步entry/venue等markers；card_match_entry_client.js為boot canonical，card_venue_ready_client.js為shared venue鏡像；card_enhancement_startup_qa.mjs、card_match_entry_qa.mjs、card_venue_entry_qa.mjs保留最終測試。共享web/card-phone-piles.js、card-venue-ready.js及兩個registry/builder同步。CARD_ANDROID_VIDEO_STARTUP_20261103.md記錄完整收據、失敗與真機界線。
<!-- CARD_ENTRY_VIDEO_20261103_END -->


<!-- CARD_RESULT_STATUS_20261103_BEGIN -->
## 2026-11-03 Card結果與狀態時序
`CARD_RESULT_STATUS_20261103.md`記追加行為與證據。共享`android/web/card-result-cutins.js` v2處理公開結果分類與去重，新`card-status-reveal.js` v1必須最後註冊以延後取得防禦FX；build_card_media_flow與match_entry_client同步inline與版本閘門。新增`card_result_repetition_qa.mjs`、`card_status_timing_qa.mjs`，既有result_cutins_qa保留真enginefixtures並調整後續判定預期。
<!-- CARD_RESULT_STATUS_20261103_END -->


<!-- CARD_ENTRY_VIDEO_METADATA_20261103_BEGIN -->
## 2026-11-03 Card 入場與影片更新發布索引

- public/desktop/catalog-v3.json：僅Card切換package-6fd7444442d60fe6，Board/Chess及原生安裝指標維持。
- public/desktop/manifests/card-package-6fd7444442d60fe6.json：32個program與1095個media；新44物件的清單、canonical SHA及保留資產對照見D:/Codex_QA/card-entry-video-release-20261103/candidate-r2/release-inputs.json。
- D:/Codex_QA/card-entry-video-release-20261103/pipeline-r2：本輪限縮候選、CAS、公開驗證工具；不複製舊53MB CSS或整包媒體。
<!-- CARD_ENTRY_VIDEO_METADATA_20261103_END -->


<!-- CARD_ENTRY_VIDEO_NOTICE_20261103_BEGIN -->
## 2026-11-03 爭霸戰更新情報與證據

- config/launcher-announcements-v1.json：revision77、78則，僅新增card-20261103-entry-video，以package-6fd7444442d60fe6為Card發布閘門。
- D:/Codex_QA/card-entry-video-release-20261103/announcement-apply-report.json：正式payload及公開110次讀回通過後才套用一則公告的guard證據。
- D:/Codex_QA/card-entry-video-release-20261103/announcement-server-qa.json：隔離82項handler檢查，保護9個既有來源前後raw/LF SHA，不使用正式DB或玩家帳號。
<!-- CARD_ENTRY_VIDEO_NOTICE_20261103_END -->


<!-- CARD_ENTRY_VIDEO_RELEASE_20261103_BEGIN -->
## 2026-11-03 爭霸戰本輪發布證據索引

- docs/CARD_ENTRY_VIDEO_RELEASE_20261103.json：本輪來源825、package6fd/manifest7d6、兩次實際Live、110與19次公開讀回、44完整物件雜湊、差量快取重用及真實驗證限制。
- D:/Codex_Project_Coordination/tabletop-series/handoffs/20261103-card-entry-video-release.json：正式RELEASED交接；原MD完整保留為備份與發布前原文suffix。
- D:/Codex_QA/card-entry-video-release-20261103：候選r2、兩份來源/QA獨立審核、限定44物件publisher、Render截圖、公告82與來源保護15、finalizer交易。歷史候選及HTTP400失敗紀錄各自保留。
- D:/Codex_QA/card-entry-video-release-20261103/supplemental-android-observation-r2.json：獨立Android v063原入場/確認/下載完成UI窄觀察及截圖指紋；非影片、私有快取/流量/速度或iPhone驗收。
<!-- CARD_ENTRY_VIDEO_RELEASE_20261103_END -->


2026-11-04 Marineford 兩方座位外觀、內向公開牌、手機樓梯兩側手牌與飛牌在 marineford.js/.css。navy-back.webp 和 pirate-back.webp 使用同款海圖雙線框，保留各陣營徽記。marineford.js 將正義卡留在正義區。


<!-- CARD_TIMING_VIDEO_20261104_BEGIN -->
## 2026-11-04 Card時序與影片維護
CARD_TIMING_VIDEO_20261104.md列使用者逐卡決策與來源界線。正式game.html影片prepare/play及13/8說明、generated desktop JS；server/index.js只Card CPU排程，engine.js只active8強化。Shared result-cutins v3、flow next、status v2、enhancement-ready及新pile-clarity/roger-prediction由build_card_media_flow與兩registry整合；小compat CSS inline供retained主機，舊大/小CSS不變。
新增scripts/card_cutin_phase_qa.mjs、card_cutin_phase_runtime_qa.mjs、card_luffy_boost_rule_qa.mjs、card_cpu_pacing_qa.mjs、card_pile_clarity_qa.mjs、card_enhancement_metadata_qa.mjs、card_roger_prediction_qa.mjs；既有card_enhancement_startup_qa擴新wholepage情境，card_match_entry_client等版本閘門同步。QA只供開發，不加入玩家manifest。
<!-- CARD_TIMING_VIDEO_20261104_END -->

2026-11-04 Marineford 首頁 renderLobby、加入頁 openRoomBrowser、共用 showRules 位於 marineford.js。兩張 HUD 生圖是 art/v2/hud-navy.webp 與 hud-pirate.webp。

## 2026-11-05 Marineford independent package delivery

- `desktop/marineford-release.js` defines the release reference, six programme paths and scoped media limits shared by the package publisher and Windows client.
- `public/desktop/marineford-release-v1.json` selects the immutable schema-3 Marineford manifest. `config/marineford-compatible-packages-v1.json` explicitly approves previous identities for the current server protocol.
- `scripts/build_marineford_program_package.js` enumerates committed programme and media bytes. `tools/desktop-r2-publisher/marineford-program.js` verifies and publishes missing CAS objects.
- `desktop/asset-store.js`, `desktop/main.js` and `desktop/program-runtime.js` implement Windows installation, retained-version launch and verified local responses. `scripts/desktop_marineford_local_media_qa.js` and `scripts/desktop_marineford_media_qa.js` cover package and media regressions.
- `docs/WINDOWS_MARINEFORD_PACKAGE_20261105.md` records the Windows contract and evidence. `public/desktop-download.html` and `scripts/platform_download_qa.cjs` maintain the three native download cards and version floors.

2026-11-05 的抽牌及交換提示位於 `public/marineford/marineford.js` 的 render 與 present DRAW 分支，以及 `marineford.css` 的 draw-ready、draw-flight 和 arranging 樣式。來源操作白名單及 Chrome/WebKit 候選證據存於 `D:/Codex_QA/marineford-draw-arrange-release-20261105`。

2026-11-06 黃猿士氣資料位於 public/marineford/cards.json；雷射蓄光與雙向規則握手位於 marineford.js。server/marineford-rooms.js 統一檢查 MF 規則標記並回覆 MF_RULES；scripts/marineford_ruleset_qa.js 與 marineford_reconnect_qa.cjs 涵蓋舊頁拒絕、新規則連線、ACK 和重連。發行端清空 config/marineford-compatible-packages-v1.json 舊包核准，並同步 server 資料、獨立套件及公告；證據另存 D:/Codex_QA/marineford-kizaru-release-20261106。

2026-11-06 Card手機個人頁樣式集中在public/profile.html的CARD_PROFILE_MOBILE新增CSS與profilePage錨點。原腳本保留。build_card_program_update.js建置／核對／promote單Card manifest與catalog；QA及公開差量證據存D:/Codex_QA/card-profile-mobile-release-20261106，原作者測試存card-profile-mobile-20261106。

2026-11-06 馬可雙視角及12透明孔由public/marineford/marineford.js的marcoGuess／guessLaser與present分支處理。新增public/marineford/art/v2/fx-marco-phoenix-back-v2.webp及marineford-media-v1.json一筆；scripts/marineford_dual_fx_qa.cjs涵蓋三個rank1海賊、雙方視角、私有選牌、三viewer像素及取消。正式整合QA以外部loader供應4b08036 committed靜態素材，結果存C:/Codex_BuildCache/marineford-marco-release-20261106。

2026-11-06 battleCinema位於public/marineford/marineford.js；public/marineford/marineford.css末段cinema-*是乾淨對局版面。public/desktop/marineford-media-v1.json新增battle-stage-v1與battle-fx-phoenix/diamond/rose-v1，共4張WebP。private資料繼續由原server提供，沒有新增HTTP script或原生套件白名單需求。


## 2026-11-06 Card 對打舞台

- public/js/card-duel-private.js：只接對決雙方的私密牌號，以 duelId 結合公開事件與防重播。
- public/js/card-duel-stage.js、public/css/card-duel-stage.css：三背景、卡背對打、頭像／名稱與敗方公開。
- public/js/card-duel-runtime.js：零文字前奏的決鬥排隊、預載、busy 與取消生命週期。
- public/images/card-duel/arena-*-v1.webp：三張背景；來源與 SHA 見 CARD_DUEL_STAGE_ASSETS_20261106.json。
- scripts/card_duel_*_qa.*：真 engine／私密 client／舞台與真 Socket.IO 瀏覽器 QA；詳見 CARD_DUEL_STAGE_20261106.md。


## 2026-11-07 Card 單次碰撞／換牌視覺復原

- public/js/card-duel-stage.js：三背景的單次實際中心碰撞、私密牌號、敗方揭牌及 4200 ms 共用時程。
- public/css/card-duel-stage.css：雙卡背／身份／結果版面，保留卡圖比例；移除招式／飛彈／蓄力樣式。
- public/js/card-duel-runtime.js：原對決 queue/ACK busy 前綴保留；追加 scoped swap hand borrow/release 相容 hook。
- scripts/card_swap_hand_visibility_qa.cjs：精確 desktop/retained Android/iOS 舊函數的受控晚 mask 失敗與場景引用修正回歸。
- scripts/card_swap_visibility_qa.cjs：本機真 server、多 guest、普通 6 號兩個出牌欄位、對決隱私／busy／取消／retained 版面回歸。
- scripts/card_duel_boot_qa.js：DCL／interface-ready／晚 API／缺失 API 的有限重試與安裝唯一性。
- D:/Codex_QA/card-swap-collision-20261107：本輪 RAW baseline、機制／瀏覽器／HTTP／公開讀回與來源位置修正收據；保留修前／fixture 失敗，最終摘要只納入明確的通過證據。


## 2026-11-07 Card 空手牌資料修正

- server/engine.js：靜默索隆棄9／19的補牌；普通／強化羅的null雙向防護與空預覽防護。原DRAW、封包與state欄位保留。
- scripts/card_empty_hand_qa.js：exact9f before／after對照、合法8與15動作資料再現、各Law邊界、靜默／免疫／空堆／0號／牌數守恆。
- D:/Codex_QA/card-empty-hand-engine-20261107：本輪source baseline、engine unit／privacy、真server原UI資料失敗與修正、HTTP與最終發布綁定。
- D:/Codex_QA/card-swap-collision-20261107：前端client1b已部署交付證據，另有不重載nextDRAW、像素與80圖matrix診斷；原18份凍結交接與前輪26正式證據不覆寫。


2026-11-07 public/marineford/marineford.js: private-compare -> card backs entry/charge/clash/strike/impact -> loser reveal -> KO -> result/return. scripts/marineford_battle_cinema_qa.cjs verifies these phases using three clients and real engine packets; MF_MEDIA_ROOT can supply pre-existing published art without duplicating assets.


2026-11-07 馬林福特之戰：public/marineford/marineford.js 的 finale 與 showResult 負責結局演出與戰果，版面在 marineford.css。


2026-11-07 馬林福特結局原畫：public/marineford/art/v2/finale-rescue-v1.webp 與 finale-execution-v1.webp。

finale-execution-swing-v1.webp 為執行兵落刀分鏡。


2026-11-07 馬林福特之戰：server/marineford-cpu.js 負責 CPU 策略與該座位的牌面線索。marineford-rooms.js 管理每局、每座位的記憶與合法事件分發。
## 2026-11-11 戰鬥交棒與司法島通關入口

- `public/js/board_game.js` 與原生 `original-core.js` 的 `shouldRunCpuAutoStep` 等候切換鎖、退出鎖、動作與畫面就緒。
- `scheduleJudicialRaidClearCompletion` 恢復司法島最後階段的舊存檔終態，`playJudicialRaidClearStory` 提供可跳過且不重播的短劇情，結算仍由 `finishJudicialRaidBattle`、`continueJudicialRaidWin` 及 `completeJudicialRaidAfterReveal` 負責。
- 原生 `native-battle-scene.js` 的 `ready` 等候 ACK 和觀戰佇列，`resetStatusVisuals` 清除前場圖示及粒子，`update` 在最終輪盤事件消失時關閉舊獎勵介面。
- 私有驗證位於 D:/Codex_QA/board-battle-queue-20261111，包含 CPU、Buff、真實原生場景、司法島入口、舊存檔、Edge 頁面及公開素材讀回證據。

### Board 手機海軍本部入口（2026-11-11）

- 手機 native_app_stage.gd：既有遊戲程式更新白名單入口；內嵌 ImportedMarinefordFrameStream、ResponsiveMarinefordPage，分別處理匯出後的動畫讀取與載入失敗復原。Android 發 raw GD，iOS 發同 preset 編譯的 GDC。
- bundle 的 native_marineford_page.gd／native_frame_stream.gd：原始來源頁面、雙槽串流與 raw 圖片雜湊驗證的基底；本輪不直接替換這兩個未列入 v071 更新白名單的檔案。
- bundle 的 marineford-animation-assets/manifest.json／65 份 PNG 或 import/CTEX：重用已安裝媒體；本輪未新增或下載整組動畫。
- D:/Codex_QA/board-marineford-entry-20261111：本輪可重跑入口、Core、原生顯示、媒體索引及同 preset 編譯證據；不是玩家快取或新版 App 安裝包。

### Board 島嶼／副本流程檢查（2026-11-11）

- 手機 original-core.js：凱多道具判定與洛基試煉續戰分派等實際重現的規則／進度修正。新增項目以最終精確 portable patch 為準，不替換既有原作規則或存檔欄位。
- native_app_stage.gd：互斥頁面的請求 owner、載入完成與失敗恢復，及可直接 apply_json 的橋接登記。兩平台各保留自己的版面基底；iOS 由同 preset 編成 GDC。
- native_battle_stage.gd：保留原戰鬥、ACK、回合與畫面時序，內嵌 ImportedEnmaIntro／ImportedPrebattleIntro，讀取已安裝 iOS 的進度圖資源。
- native-battle-scene.js：保留既有 CPU／狀態清理，明確處理已知純素材演出錯誤及平台 hold 延遲契約，等原生 ACK 才釋放原動作；未知錯誤與互動獎勵仍保留原失敗／操作流程。
- D:/Codex_QA/board-all-island-lifecycle-20261111/{core,native,battle,assets,compiler}：分開保存完整流程矩陣、原生載入／世代測試、戰鬥呈現、最小媒體索引與同 preset 編譯／掛載證據。此目錄不是正式玩家快取。

## 2026-11-11 Board 副本平衡與行動版分段血條

- public/js/board_game.js：桌機副本HP factory、舊檔／換手HP映射、頂上青雉一次行動冰凍，以及凱多命中流程的ctx區域別名修復。
- original-core.js（行動版既有program target）：與桌機相同的窄範圍規則修正；保留d04f的既有原生生命週期修正。
- native_battle_view.gd／對應iOS編譯native_battle_view.gdc：消費既有phaseHpBars，呈現兩階段HP及動畫投影；沿用原生host71更新白名單。
- D:/Codex_QA/board-boss-hp-balance-20261111：保留來源基底指紋、隔離候選與patch、各項實際執行報告及公開讀回。正式交接與個別平台收據列精確hash與適用版本。
- D:/Codex_Project_Coordination/tabletop-series/strategy：四款遊戲攻略情報規則、來源索引與可重用問答；來源變版時按需刷新。

## 2026-11-12 Board 戰鬥提示與推進城修正入口

- public/js/board_game.js 與行動版 original-core.js：真入場被動、先制排序及排定提示、推進城事件行動消耗、麥哲倫 active／pending 占用與全局勝利冷卻。
- public/js/board_battle.js：桌機狀態說明保留小數倍率，不把小數點當句尾。
- 行動版 native-battle-scene.js：在既有 HUD 投影後，以唯一相符的來源 stage detail 補全小數倍率說明，不修改原始 view。
- 行動版 native_battle_view.gd／iOS 同 preset 的 native_battle_view.gdc：現有狀態按鈕將滑動事件傳給狀態列 ScrollContainer，保留點擊說明與兩段血條。
- D:/Codex_QA/board-debuff-display-20261112：core、desktop/impel、mobile 分開保存真指令、UI／引擎、編譯、存檔、最小 patch 與來源指紋；browser-wire-report.json 為兩 Chrome 的隔離 Socket.IO 傳輸測試。正式整合檔與下載尺寸以啟動器收據為準。


## 2026-11-12：Windows 1.2.34 完整性驗證來源

- desktop/asset-store.js：七欄指紋、共享 SHA 背景強驗隊列、checking／retry 狀態、generation 失效與安全索引重建；抽樣稽核不再因暫時 I/O 失敗直接刪檔。
- desktop/launcher.js：檢查中的狀態／進度與重新檢查操作；desktop/preload.js、desktop/main.js：受既有 guarded IPC 與遊戲 ID／登入檢查保護的本機重試，及啟動前狀態重檢。
- desktop/package.json、desktop/package-lock.json：1.2.34；package metadata filter 補入當前 Card／Board manifest，保留其他既有 filter。
- D:/Codex_QA/launcher-integrity-revalidation-20261112/：獨立快取 QA、來源、限制及發布前交接；此目錄與回復基底需保留，不是玩家快取。

## 2026-11-12 Board 重要物品／黃金票原生操作入口

- 行動版 native_app_stage.gd／iOS對應 native_app_stage.gdc：滿版背景的GUI事件傳遞、根層操作順序與已知恢復遮罩優先權。本輪僅交付現有allowlist中的AppStage。
- native_item_reveal_hud.gd、native-item-reveal-bridge.js：沿用已安裝App的獲物展示與 clicked→source click契約；逐byte對正式host來源綁定，不另發布未列allowlist的helper。
- native-sea-train-bridge.js／native_sea_train_layer.gd、原生modal與story橋接：保留Core的目的地、RAF、完成、進島與故事回呼，驗收從票券操作接到Water7頁。
- public/js/board_game.js／行動original-core.js：保留原重要物品queue／waitForItemRevealIdle與票券流程，另修正每場每收件人的勝利獎勵去重、讀檔續接及有證據的舊四皇已付獎恢復；不改數值或存檔鍵。
- D:/Codex_QA/board-reward-ticket-lifecycle-20261112/{core,audit,native,desktop,public}：保存來源指紋、實際回呼矩陣、桌機pointer與原生GUI、編譯、更新器及公開讀回證據。


## 2026-11-12 Board：十三 Boss 續接修正入口（候選待整合發布）

- public/js/board_game.js／行動版 original-core.js：有完整佐證的舊 postgame Boss 已付獎 receipt 恢復、僅讀檔邊界的卡塔庫栗預知／防禦等待續接、Tot Musica 不足分隊的來源取消資格與原 escape 分派、CPU 同一意圖。保留數值、機率、ID、存檔鍵與既有同步事件。
- public/js/board_battle.js：來源 canCancelBeforeAssignment 允許時，原 Tot 分隊確認區顯示「暫不挑戰／回地圖」，沿用 battleTryEscape／escape；正常分隊確認不變；相同來源／權限／戰鬥身分與本地分隊選擇保留 DOM，避免 focus 刷新吞掉真點擊，任一相關狀態變更仍重建。
- 行動版 native_app_stage.gd／iOS 對應 native_app_stage.gdc：在既有更新 target 內選擇 GuardedBattleStage、GuardedBossPanel、GuardedBossPrompt、RecoverableLineage；重接原 signal，補澤法指令、Tot 取消入口、必要圖資真失敗重試／原 declined 意圖及終態 epoch 清理，沿用原 Core 權限與規則。
- 同一 AppStage 的 RecoverableYorkPage：局部 Q／12 肖像改對應歐斯，bank 操作以原整數鍵對應 JSON 數值；不改原十三牌、線索項目或 puzzle 規則。
- native_battle_stage.gd、native_boss_mechanics.gd、native_boss_prompt_stage.gd、native_lineage_stage.gd 與 native-york-platform／原 rules／bridge：沿用已安裝來源，派生介接及逐位元組來源綁定不代表另新增發布 target。iOS AppStage 由同 preset 編成 GDC，保留原基底重現、冷掛載與回復證據。
- D:/Codex_QA/board-thirteen-boss-lifecycle-20261112/{core,native,audit,public}：分開保存原失敗、最小候選、portable inverse、十三 Boss 定向流程、來源／原生 GUI／編譯、實際更新器與公開核驗；docs-candidate/docs/ 為四份正式文件的 exact-parent append 候選，DOCS_READY 列父 commit、基底／候選指紋及逆轉證明。

本次文件與程式均先作候選，實際整合檔、平台版本及發布由啟動器最終收據確認。受控 terminal 勝利、來源橋接、原生 viewport、完整自然戰鬥與真機驗收各自列明，所有失敗 evidence 保留，沒有清理玩家或 QA 資料。


## 2026-11-13 黃金票券組裝與載入擁有者（候選待發布）

- native-game-runtime.js：既有手機allowlist JS目標；保留列車自己的document/map節點路由與ship class，與後續FinalRoute/Kuma/York/Egghead/Nika共存。原始host body為18405B、d3ab7287789d984a5cee3497943eac853e76f8ceb4441149210000082ec8d56d；候選在本輪QA，不新增App target。
- public/js/board_game.js與行動original-core.js：同一Source列車回呼所有權與被接受載入邊界；自身RAF/timers/layer取消、舊game/player隔離，保留原正常抵達/回合。既有board_battle.js、AppStage/GDC及其他原生helper沿用；未有其餘需求不修改。
- native-sea-train-bridge.js、native-final-route-bridge.js、native-kuma-bridge.js與原生對應layer：作既有實作透過Runtime組裝，不另發未allowlisted檔。
- D:/Codex_QA/board-golden-ticket-recurrence-20261113/{baseline,core,native,audit,public}：本輪公開基底、完整組裝before/after、Source/真連線試例、獨立審查與只讀發布讀回。文件append候選在docs-candidate；exact base/append/candidate指紋列DOCS_READY。

正式Windows896/Android9/iOS14是本輪已核起點；新版本、最終候選hash與發布狀態看啟動器收據。所有舊失敗、正式來源與rollback evidence保留；此候選不聲稱硬體/正式帳號遊玩或完整全遊戲驗收。


### 2026-11-13：大媽選項與四皇框候選檔案

- public/js/board_battle.js：Desktop 既有 cosmetic frame 表；調整既有 ID yonkoBigMom 的 aura／左右飾物深度，移除 yonkoKaido 與 enemyYonkoKaido 的中央 aura（素材目錄沿用 yonko_bigmom／yonko_kaido）。
- 手機原 allowlist original-tot-stage.js：對應的相同外觀框表；不修改角色圖或 shader。
- native_battle_view.gd／iOS native_battle_view.gdc：原戰鬥 view 的靈魂拷問選項呈現、原 command_requested 接線；來源 gd 與發布 gdc 分開記錄。
- Core battle.yonkoPrompt／原 processBattlePageCommand、Native battle command bridge：規則與命令契約來源，依實際需要保留，不為本次 UI 缺口重寫支付或全域鎖。
- D:/Codex_QA/board-big-mom-frame-soul-reentry-20261113：候選、原始碼／介面證據與桌機／手機視覺比較；正式通道與精確 SHA 由唯一 READY 與啟動器發布收據連結。

Native battle view 也是 postgameBossMechanic 可空呈現資料的邊界：處理原 JSON null，讓既有 Stage guard 安全讀取，不改原 Source 序列化或 AppStage 程式。

- public/js/board_cosmetic_frame_preview.js 與手機 original-core.js 內 BoardCosmeticFramePreviewConfigs：同步裝備預覽的大媽與凱多配置；Core 僅改外觀預覽資料，不修改戰鬥邏輯或存檔欄位。


### 戰鬥收場續行與驗收入口（2026-11-13）

- `public/js/board_game.js`：`finalizeBattleAndAdvanceTurn` 的一般換人與副本 afterClear 兩條收場路徑；`deferEndTurnUntilItemRevealIdle`、`hideItemRevealHud` 的展示等待／過期回呼處理。
- 同檔 `captureOwnedTurnContinuation`、`ownedTurnContinuationIsCurrent`、`runOwnedTurnContinuationWhenIdle`、`invalidateOwnedTurnContinuations`：私有 scope／generation 與原控制權、閒置條件；不新增 gameState 儲存欄位。
- 手機遊戲更新 `original-core.js`：同源控制流程，保留既有靈魂拷問、框預覽、黃金票券與其他已發布修正；原 NativeRuntime、AppStage、View、媒體 consumer 只有確有產品差異時才列入更新。
- `public/board_marineford.html` 與既有 Native Marineford consumer：沿用原成功提示、`conqueror_intro.mp4`、守衛／救援效果和原續接；不得以新的 Core 動畫事件重複觸發原片。
- `D:/Codex_QA/board-reward-turn-marineford-animation-20261113`：Source、Native 真觸控、兩個真瀏覽器／原 Socket.IO、原媒體及最終交接證據；before 失敗、測具錯誤與未完成項保留原樣，發布真實性以啟動器正式收據核對。


### 本輪音訊產品與證據（2026-11-14）

本輪已完成音源與遊戲候選凍結、下列限定範圍的程式／播放驗證，交由啟動器部門依既有授權進行 game-only 發布；此文件本身不代表公開部署已完成。基底為 4132a48a31b2696dbb43904cf52a246d63d810e5，QA 在 D:/Codex_QA/board-audio-orchestration-20261113。沿用原 host71、啟動器／App、帳號與存檔 namespace／schema，不以重裝 App、更換簽章或遷移個人存檔交付本次音訊更新。公開版本及 live 驗證應以啟動器最終收據為準。

| 產品／資料 | 責任與凍結入口 |
| --- | --- |
| public/js/board_game.js | Source frozen-v5，3,953,289 B，608667b7；同一 BGM manager／私有 SFX bus、generation／場景 family／資料 catalog，無回合結算所有權。 |
| original-core.js | Source frozen-v5，6,704,787 B，ebd94919；手機同源音訊契約，Native owner 與原 setup／呈現派送串接。 |
| public/js/board_battle.js | Source frozen-v5，482,163 B，ba2b778a；cast／hit／狀態、原語音與延遲取消，未映射保原聲。 |
| public/js/board_audio_ui.js | Source frozen-v5，137,319 B，b1a78648；獨立原 board_start 等頁用同父 catalog 的 13 素材 fallback，已有 Main bus 時共用；v5 只修 master 音量 automation。 |
| Native runtime／Stage | 最終 Native READY／recipe 列出 native-game-runtime.js、各平台 native_app_stage.gd 與必要 GDC 的實際 target／bytes／SHA；不替換 host71 App 本體。 |
| ASSET_CATALOG_v2.json | 39 OGG／281,814 B，227 path 替換／260 保留；406,216 B，完整 SHA 見 CATALOG_READY_v2.json。程式私有 base64，不另加 runtime loader。 |
| battle-v2/ASSETS_READY.json | 5 同 ID 新無料效果與 3 原片 cast accent；舊31維持、v1原36／catalog保護，逐層 source／recipe／真解碼量測。 |
| 官方與原片來源 | upstream/soundeffect-lab/PAGES.json／DOWNLOAD_RECEIPT.json、Kenney官方 CC0、原Komori條款與provenance、anime-sampling/SOURCE_CLIPS.json／SAMPLING_PROPOSAL.json。 |
| Source產品及portable | source-candidate/SOURCE_READY.json；Web UI權威portable是 frozen-v5/board_audio_ui.js.portable-v2.json，原逆向歧義草稿保留但不作權威。 |
| 流程與輸出 | Source READY內各實際raw receipt、Native run11 raw／run12 compiled host與audio-component報告、standalone-ui-qa/READY.json。v1/v2文件草稿與失敗raw保持。 |

| accent | audio/board_game/move-fx/v1/ 下的 cast 路徑 |
| --- | --- |
| anime_blade_cast | blade_cross__8ddac1cbdd__cast.ogg、blade_cross__0c75e2825f__cast.ogg |
| anime_gear5_cast | rubber_nika__00d4f2ff51__cast.ogg、rubber_nika__96d393e282__cast.ogg |
| anime_katakuri_sight | focus_sight__350000cbe4__cast.ogg，既有唯一使用者 lineage_postgame_charlotte_katakuri_cultivation_move_6 |

來源紀錄：12 個 UI 使用 Kenney Interface Sounds／Casino Audio／Impact Sounds 官方包的 CC0，下載頁、原 License.txt 與 SHA 保留；既有乾淨戰鬥層沿小森平九包 read me.txt 與逐招派生紀錄，條款 https://taira-komori.net/freesounden.html。5 個升級素材為効果音ラボ官方 https://soundeffect-lab.info/sound/battle/ 的 punch-high2、super-arts-hit1、aura2、katana-slash2、magic-electron4，官方 HTTP200／檔案 SHA 與 https://soundeffect-lab.info/agreement/ HTML 已留存；它們是免費原創效果音，不稱航海王原錄音。只作遊戲內加工使用，不另散布獨立音效庫、不製作這批素材的音效-only 公開展示、不作 AI 訓練。3 段原作材料只取現有使用者專案影片，沒有外抓整集或整曲；底層未見授權項目不補造授權。Fal 生成提交為 0，按使用者指示使用免費及既有素材。

Source v5 的 Main／Core／Battle 與 v4 精確相同；只有 Web UI 更新音量 retarget：idle 取消舊 automation 並立即 setValue，有聲源時 hold／anchor 後 20ms ramp。保留 v4 的真 volume failure（0.65→0.2 後輸出比約 0.54055），v5 相同薄案例比值 0.3076923924，符合單次 0.2／0.65。實際原 board_start 頁首可見 trusted 點擊的 confirm、auth tab 的 select PCM 與同 context 新素材解碼完全相符，post-limiter waveform 非零；synthetic click、mute、延遲真解碼後的 mute／pagehide 取消合計七項通過。board_start 沒有 Main bus 時用同根目錄抽出的 13 個 UI／heal 子 catalog，Main 存在時不另起第二套所有者。

Native Android raw Stage 與 iOS compiled Stage 在 Windows 實際 NativeGameRuntime／Core／Stage 加 WASAPI 分別 run11／run12 完成，兩次 host 報告均 PASS、各 23 個原流程節點，程序 exit0／0 engine errors 以 Native READY 為準。包含 fresh 真 ScreenTouch、新 39 OGG 解碼／播放位置與非零 PCM、偏好／mute、六聲部准入與真 stop、私有 limiter、原／未映射聲音、原最後一擊／重要物品 HUD、合法 CPU skip、回玩家可操作、virtual BGM position 與 dispose；清理後無聲部、pending timer 清空且私有 bus 移除。受控前置為 Source 生成敵 HP1 的 phase2 checkpoint 及原 CPU skip 效果，沒有直接清 turn／lock 或假造獎勵。

驗收界線：上述 Native 是 Windows 執行 Android raw／iOS compiled 程式面的 host 接受，不是實體 Android／iPhone 音訊硬體或舊個人存檔驗收；AudioContext analyser／AudioServer PCM 不是主觀聽感、耳機或系統 loopback 接受。一般解碼／峰值／播放位置不能證明每個音色都好聽。standalone 的 persisted pagehide 是受控事件，不冒稱真 BFCache restore。保留 Native 既有 setup-save 初始 LAN 等待 modal 限制，以 fresh-host 原 setup 真 tap 作新局聲音入口驗證，未為音訊繞過玩法。沒有把自然完整戰役／完整 CPU 策略或原影片手機 decoder 驗收附會到這些受控案例。

最終證據入口：source-candidate/SOURCE_READY.json（16841 B／f0df6bb1598c1dbe664b478d51a650bedb33b65b8cdfffd8c6d67e865332d686）、native-candidate/NATIVE_READY.json（26994 B／d26bcddb35ccab22b0ddee84be925d71c12a8b5179246b1d151dbacf624475be）、ROOT_SOURCE_REVIEW_v4.json／ROOT_SOURCE_REVIEW_v5_DELTA.json、docs-candidate/CATALOG_REVIEW_v2.json、asset-audit/standalone-ui-qa/READY.json。未重新執行任一測試來製作文件。


## 2026-11-14 後段流程及文字對話交接

- `public/js/board_game.js` 與手機 `original-core.js`：權威故事／回合續接、已接受同步後恢復、後段故事完成記錄，以及同場純文字嗆聲選擇。
- `public/js/onepiece_prebattle_lines.js`：角色、形態及具體關係的純文字內容與穩定身分映射，精確最終產物依本次 COMBINED_READY。
- Board 的可獨立更新原生 Runtime、Stage 與 modal bridge：既有地圖降臨圖層、故事呈現及本 instance 的安全關閉。Android raw 與 iOS compiled 均須有實際產品來源與回歸證據，不改固定 host App。
- `D:/Codex_QA/board-god-knights-recovery-20261114/`：本次原版失敗重現、舊版戰後存檔、候選、內容索引、完整 Web 及原生程式回歸與最終整合交接。原版失敗證據和必要回復材料保留供追查；未發布的日語配音草稿不屬本次更新。


<!-- Board audio Root-review candidate: not publication receipt -->
Board audio Source targets: public/js/board_game.js, public/js/board_battle.js and native original-core.js. Windows adds only public/audio/board_game/bgm_new/board_sailing_v3.ogg, board_battle_v3.ogg and board_boss_v3.ogg. Existing onepiece_prebattle_lines.js remains byte-identical. New short-SFX bytes are embedded in the existing catalog, separate from the private music bank. Transient visual snapshots carry presentationIdentity from the existing PREBATTLE_TEXT actor resolver; no player/storage/Socket IDs are renamed. The native timeline/runtime/Stage changes and their compiled products belong to the coordinated Native receipt.

Native8/Source7交接allowlist：Android為original-core.js、native-game-runtime.js、native_app_stage.gd、native_battle_timeline.gd；iOS為original-core.js、native-game-runtime.js、native_app_stage.gdc、native_battle_timeline.gdc。每平台四項都在既有host71的25-target清單。iOS raw native_app_stage.gd只作編譯與review來源，不假列為iOS下載target。native-modal-bridge.js SHA d90932411631a4e82d761afebe958f23b92df3a56c5ec45b73517cdfc3fca58a及文字Data eea63e40原樣保留。Android/iOS候選changed body分別8345932B／8310300B，這不是正式更新器實際下載量。封裝分類overlay10/HOST15只是待publisher核實的預期，未在此當成實測。Native最終matrix、真input流程、BGM橋、compile與forward/inverse證據全部由final Native Ready引用；publisher應按exactbytes/SHA驗base及新檔，不帶入舊voice/music drafts。

Audio integration changed-target allowlist is Windows5 (Main/Battle/3regular music), Android4 (Core/Runtime/StageGD/TimelineGD), iOS4 (Core/Runtime/StageGDC/TimelineGDC). ModalBridge and prebattle text data are retained byte-identical and excluded from changed-target totals; iOS raw Stage is compile/review source only. New short SFX are embedded in Main/Core, not extra standalone mobile download targets.


## 2026-11-14 黑轉招式修正候選來源

- `public/js/board_game.js`：共用 `finalGateBlackTurnMovesForCrew` 只從被捕船員取得招式；新增私有 `repairFinalGateBlackTurnCrewMoves`，在原讀檔 checkpoint 還原後及黑轉暫存續戰時，精準修復舊版外加的伊姆招式。其餘原戰鬥與美術／音訊路徑不改。
- 行動版 `original-core.js`：與上述共用邏輯的同範圍修補，由既有遊戲更新流程整合，不變更宿主 App、帳號或存檔命名空間。
- `D:/Codex_QA/board-imu-controlled-crew-20261114/source-candidate/`：候選 v3、正反可攜修補、受控 Core 舊存檔／實出招／解除支配證據；完整 Desktop 頁面及 Native 證據由對應 owner 另附。候選與 Ready 不等於已發布。


## 2026-11-14 黑轉／伊姆角色圖更新覆蓋

`native_portrait_card.gd`（Android）／`native_portrait_card.gdc`（iOS）：既有允許更新目標，包含繼承原 `native_demon_frame.gd` 與 `native_css_ordered_image.gd` 的狹窄 DPI 身體圖層實作；原宿主依賴保留。Source `original-core.js` 與桌面 `public/js/board_game.js` 的黑轉自身招式修正須同批發布，沒有新增素材檔、存檔欄位、命名空間或網路協定。


## 2026-11-14 全船員黑轉候選位置

- public/js/board_game.js／行動版 original-core.js：finalGateBlackTurnMoveKeyPart 僅解除已證實的同船員 key 碰撞；repairFinalGateBlackTurnCrewMoves 精準遷移舊招與排程。finalGateBlackTurnCrewSnapshot、applyFinalGateBlackTurnPortraits 與窄 Suit snapshot 修復保留捕獲時呈現；sanjiRaidSuitFormState 僅相容伊姆相關舊 owner/index key，不改通訊或存檔命名空間。
- D:/Codex_QA/board-imu-all-crew-audit-20261114/source-audit/：143 持久型態共用 manifest、144th 動態 addon、完整技能資料等價類、原函式 consumer／舊存檔測試、候選與正反 exact patch、失敗及限制。Native／圖像 owner 各自維護 native-audit／art-audit 證據，Root 最後整合。


## 2026-11-14 全受控船員顯示修正檔案

`native_portrait_card.gd`（Android）／`native_portrait_card.gdc`（iOS）：既有PUBLIC允許目標，新增身體材質KO／portrait_shift同步、dirty重繪與退出tree保護，以及唯一米諾吉娃娃暈眩asset的取景。依賴的原Shader、DemonFrame、CSS ordered image等HOST資源保留；未新增allowlist、原圖或媒體檔。Source Main／Core 的ID碰撞與戰鬥服快照／舊狀態相容修正需同批採納。143原模型批次、144動態addon及最終有界像素／退出驗證分開列於當輪Combined。


<!-- board-postgame-parity-20261115-cc15 -->

`public/js/board_battle.js` 的 `restoreLineageExtractionEnemyCard`：抽取 `allResolved` 後停止恢復敵方卡面，讓原 `battleResultPresentationReady`／KO timer 正常完成。Main `public/js/board_game.js` 與手機 `original-core.js` 本輪不變。`D:/Codex_QA/board-postgame-parity-20261115/source-audit/FLOW_MANIFEST.json` 是 13 Boss、伊姆、結局／研究所、約克與洛克斯的有界 fixture／證據索引；`PORTABLE_VERIFIED.json` 保留單行 forward／inverse 的 exact 套用與還原證明。


<!-- board-postgame-native-story-port-20261115-v3 -->

手機既有 `native-game-runtime.js` 的 `bindNativeStoryControls`，為目前故事節點補上原 CPU 所需的 click、實際範圍與可見狀態；身份比對與原委派處理使用穩定的 story.nodes Map key，Source 自行管理的 DOM id 仍可變更。Android `native_app_stage.gd`／iOS `native_app_stage.gdc` 新增 `story_node_state_json`，在未顯示、換頁、封鎖或既有換手橫幅可見時拒絕提供可點範圍。固定宿主故事模組、Core、Portrait、Timeline 與原素材均保留。可逆補丁、原 raw／GDC、編譯來源和實跑版本見同輪 Native Ready；發布目標仍為每個手機平台的兩個既有 allowlist 項目。


<!-- board-ko-source-readonly-20261115 -->

`public/js/board_battle.js` 的 `playPortraitAction`／`showKnockoutPose` 與 `resetChangedCombatants` 本輪維持原始 bytes；`effectivePortraitState` 的零 HP fallback 僅讀查，真頁面未重現桌面致命受擊中間閃回，因此不增添守衛。`D:/Codex_QA/board-ko-lineage-size-20261115/source-audit/SOURCE_READ_ONLY_REGRESSION.json` 收錄兩方實際 src 時序、原換人清除、結果接續及隔離 npm 證據。手機 Native Timeline 為另一 owner 的最小產品範圍，不由 Source 文件把桌面標成已修改。


<!-- board-ko-native-ui-20261115-v1 -->

2026-11-15：手機 KO 圖與血統因子抽取排版。

手機既有公開 native_battle_timeline.gd／.gdc：_pose 到期只對總 HP<=0 的 hit 類保留圖片，原 epoch／heartbeat 與 KO 時長沿用。native_app_stage.gd／.gdc：RecoverableLineage 追加 V4 responsive 方法，共用 safe rect、_enemy／_showcase／source_bounds，包含文字捲動、44px 按鈕與原 lock UID 取消。native-game-runtime.js：只補 .final-ending-btn.primary:not(:disabled) 的當前原故事查詢。

Android／iOS 各三個既有 PUBLIC 目標；十四個 HOST、Core、Portrait、原 artwork 與 APK／IPA 不改。iOS Stage 保留獨立原始碼，實際 GDC 來源與編譯收據由 Native Ready 指定；Runtime 換行與 full-byte portable scope 另記。來源／測試位於 D:/Codex_QA/board-ko-lineage-size-20261115/；Source Ready 與 source-audit/*peer-readonly 為唯讀證據，Native Ready 為最終產品 authority，UI Ready 為 V4 視覺／幾何與原控制器證據。


<!-- board-ngplus-lineage-20261120 -->
### 2026-11-20 二周目／手機抽取修正入口

- public/js/board_game.js：getEffectiveIslandKind、activateTemporaryEnemyIslandService、islandArrivalBadgeInfo、inspectIsland、processTemporaryEnemyIslandServices；六個最小修補，手機 original-core.js 同步。
- 手機既有 native-game-runtime.js：bindNativeLineageClock，將原控制器第一階段的時鐘原值按當前 target UID 同步給原生呈現，保留 scope／dispose 清除。
- 手機既有 native_app_stage.gd／iOS native_app_stage.gdc：RecoverableLineage 與 AlignedLineageOutcome，安全區排版、原圖取景、單一裝置、九十度轉向、即時雷射和同時鐘縮圈；兩平台原有差異保留。
- 候選／測試／產品與未測限制：D:/Codex_QA/board-ngplus-lineage-tomes-20261120/COMBINED_READY.json；正式版本以 publisher RELEASED 收據為準。此資料夾名稱中的 tomes 是最初誤解的歷史名稱，本輪不修改典籍或角色技能。


2026-11-30：受控格鬥固定入口／匿名 provider 已備，完整內容和安裝包仍候選；範圍及驗證見 DEV_WORKFLOW 同日紀錄。


## 2026-11-30 競技賽開場與同畫風卡面（R6候選，NOT_RELEASED）

- public/js/board_game.js：823c2e3c…，fightingPresentation唯一新global、start帶briefingVersion1、render intro／category及穩定source complete；無新topfn，音訊focus／原回合及room分流保留。
- public/js/board_fighting_event.js：4a3c8cc2…，briefingPending持久gate、complete-briefing／legacy相容／cancel，關flag才原autoDraft；schema仍2、native API不變。
- public/board_game.html：最終6afa403d…（971925B），原海格卡與共用既有native panel／button skin；初版837、R2c43、R3827皆歷史，無新AI frame。
- public/images/board/events/foxy_pk_card_v1.png：trophy49984b1d…；foxy_pk_fighting_v1.png：分類glovesec519e64…；items/evolution_material_chest.png：12273afc…。原money direct style edit，三圖assets／CAS，非program target。舊cd0a／portrait留歷史不進V6。
- art來源／exact prompts：QA/art/COMPETITION_ART_V3_BUNDLE.json、COMPETITION_CARD_STYLE_V3_PROMPT.md、SAME_STYLE_FIGHTING_REVEAL_PROMPT.md。
- public/board-fighting/bootstrap.js／bootstrap.bundle.js／viewer-build.json：01c4efbc…／4e6e1b92…／build4f91e9c7…，central onceReady只扣重ready，不抑制error／result。engine／labels／原作物理規則不因這個修正改。
- tests/board-fighting*：七檔含audio／briefing；FINAL_V6_ALL_SEVEN_NODE_TESTS_20261130.tap及process清單107／100PASS／7 retired404SKIP；onceReady31=原26＋新5，briefing新9，舊93／37-only不可當全套。
- mobile/foxy/v6-source-r3/native-fighting-markup.js：b5efcf81…；native_fighting_event_modal.gd：3243f52e…／實際GDCe703c9cc…；Core632ff9cc…。其餘Stage／Runtime／ModalBridge／JNI／choice與V5 bytes相同，17新globals。總READY已封0c11d38d…，Android／iOS各31，game程式可交host整合、非正式發布。
- mobile/foxy/V6_PROJECTOR_REPORT.json：真UMD markup到projector29／29；ui-v6-compiled/REPORT.json：實際compiled modal GPU52／52、原panel-row／無scrollbar／44footer，非手機／正式CAS。
- mobile/foxy/EFFECTIVE_TARGETS_V6_HOST_UNION.json：game29＋publisher native-media-index.json531B／0495118b…，Android29／iOS30 source union；完整包另讀bodies重算。
- parent backend／owned Live readback：D:/Codex_QA/board-fighting-hosts-20261130/owned-glue-deploy/PUBLIC_READBACK.json及ready-once-fix/PUBLIC_READBACK.json；正式catalog57／A20／I25未變，不是新玩法發布。
- docs/BOARD_FIGHTING_EVENT_20261130.md與QA/FOXY_PROVISIONAL_HANDOFF_R6_20261130.md：最新R6範圍與已封mobile總收據，R5全文／交接／snapshot已獨立保留。publisher DEV只merge append，保留main4d169 backend追加，不整檔覆蓋。

V6總READY0c11d38d…／HANDOFFfcd05b32…、MOBILE_V6_ROOT_INTAKE_VERIFIED.json為現行手機整合入口：70descriptor／A29-I30實body sourcebase驗證；compiled52／projector29／peer160、兩平台QJS31各過，完整包另驗。

- desktop-only新asset：images/board/events/foxy_competition_panel_v1.png2640952B／7d549004…，art/DESKTOP_SHARED_NATIVE_PANEL_SOURCE.json原bytecopy證據；不進mobile index，native三圖／A29-I30不變。
- FINAL_DESKTOP_GUI_R4_READY.json：四source／九evidence，R3實際free／cancel功能＋R4最終CSSfit；COMPETITION_V6_QA_HARNESS_DIFF.json僅修QA ASIDE遮點、無forceclick。Android run10原native完整場收據在hosts/android/full-apk/runtime/ANDROID_RUNTIME_RUN10_ORIGINAL_CPU_PASS.json，非V6Board整局。
- MAIN_DOCUMENTS_INTAKE_R6.json：五main target及exact payload；DEV append-only，其他大父文件scope section merge，QA handoff／snapshot是provenance不入main。


## 2026-11-30 海格30%與手機操作候選

- public/js/board_game.js、board_fighting_event.js、public/board_game.html：雙槽機率、持久賽事雙卡與原風格呈現。
- public/board-fighting/：既有owned viewer內的滿版與觸控；不變更原生API或鏡像上游遊戲。scripts/build-board-fighting.cjs繼續封同一viewer build。
- 手機以sealed V6 Core／既有PUBLIC raw-GDC-remap為底，候選在D:/Codex_QA/board-foxy-sea30-mobilecontrols-20261130/mobile-v7；不增加host72 target或改builtin base。
- docs/BOARD_SEA30_CONTROLS_20261130.md記錄本輪狀態與驗證界線；正式交接須另列精確來源與結果。

### 2026-11-30 海格30%／手機操作版本

- public/js/board_game.js：兩槽同池抽卡、卡框接線、能力最小版本及選卡事件。
- public/js/board_fighting_event.js、server/board-fighting.js：V2固定雙卡、權限／冪等／舊狀態與在線能力協調。
- public/board_game.html：原框雙卡樣式；public/board-fighting/bootstrap.js、index.html及generated bundle/viewer-build.json：搖桿、六攻擊與滿版比例／釋放生命周期。
- tests/board-sea-challenge-v2.test.cjs、board-fighting-touch-controls.test.mjs、fixtures：比例與真socket情境、觸控釋放及真舊V6客戶端；原briefing／engine-session測試同步契約。
- docs/BOARD_SEA30_CONTROLS_20261130.md：本輪功能、scope與證據；獨立QA位於D:/Codex_QA/board-foxy-sea30-mobilecontrols-20261130，不從QA當成正式執行來源。

手機完整29/30程式目標與raw/GDC由mobile-v7封版cohort交啟動器簽署發布，native72與原baked base不改。無新圖／音訊／原生程式／安裝包。

補充：scripts/build-board-fighting.cjs加七個非UI來源fullSHA相容guard；tests/board-fighting-provider-compat.test.mjs為13正負測試。最終owned00e41d25取代96候選，engine-session.js原bytes不變。新V2／舊V6完整賽程及29／30程式更新consumer證據均在獨立Q2／native QA；正式交付以FINAL_SOURCE_SEAL和本輪RELEASED核對。


### 2026-11-30 發布索引

`public/desktop/catalog-v3.json`指向`desktop/manifests/board-package-a25cc6a89ce646b8.json`（59程式／6596筆）。host72 Android／iOS原RSA sequence3通道沿原29／30有效target與baked base；public/board-fighting owned00e41、server/board-fighting.js與遊戲程式同cohort，config/launcher-announcements-v1.json revision124於通道讀回後公告。原Windows1.2.35/native72安裝指標與R6歷史收據保持。


### 2026-11-30 航海紀錄記憶體路徑

server/board-campaign-projection.js：PostgreSQL metadata列表／薄header／固定選中world SQL，及單檔preview摘要。server/index.js：readBoardCampaignForOpen與in-flight同帳號列表去重，原full-read/write路徑保留。server/board-voyage-records.js：逐checkpoint深clone與copy私有owned-payload入口；公開API／JSON格式保持。tests/board-campaign-projection.test.cjs、board-voyage-records-memory.test.cjs及兩synthetic fixtures驗既有摘要、SQL、schema語義、備份與別名隔離。BOARD_CAMPAIGN_MEMORY_20261130.md記錄事故、反證與實測界線。


### 2026-11-30 DB查詢與pool-error維護

server/board-campaign-projection.js：直接LATERAL jsonb_to_record拆17個top-level JSONB欄位，原list／metadata／open API及摘要不變。server/db.js：pool背景error監聽與不含Error/client資料的受限code記錄。scripts/check-db-pool-error.cjs：真pg＋本機PostgreSQL wire紅／綠及in-flight失敗檢查（QA僅plaintext transport，不是正式TLS／DB驗收）。tests/fixtures/board-campaign-projection-postgres.json更新為已執行新SQL的synthetic PGlite結果與SQL hash；原projection／records Node測試仍涵蓋摘要、選中世界、權限與備份語義。DB_QUERY_POOL_20261130.md記錄此次新事故及未驗界線。


### 2026-11-30 native runtime metadata接線候選

server/board-fighting-provider.js：新增同步getProviderSnapshot，沿原resolver cache／pending／60秒期限、5秒失敗冷卻與一次啟動prewarm。server/index.js：原 /api/board-runtime JSON附fightingProvider，ok／accountDatabaseEnabled維持同步。tests/board-fighting-provider-snapshot.test.cjs：定向時間、失敗、singleflight、cache期限與真resolver／loopback路由驗證。手機PUBLIC native-game-runtime.js的原HTTP路徑轉接／有界重試／同端點coalesce由遊戲端提供精確封版；後端不改Core、GDC、native包、既有db／projection或正式DB。


### 2026-11-30 Update4唯一內容差異

既有PUBLIC target res://native-game-runtime.js：39443B／SHA89fb639c27e9842d18cd56837b127574cad739825f333b9a28dd63bb3779b02a；Android與iOS同body，原native-runtime-http.js317c803e…／native_runtime_http.gd42ce4252…及原GDC不變。host72 Android29／iOS30 full manifests仍用原base260f631b…／409cc7da…，seq3→4只此target；其他28／29body保留。server/index.js與board-fighting-provider.js提供nonblocking snapshot，tests/board-fighting-provider-snapshot.test.cjs保cache／失敗／account契約；新遊戲與發布完整來源／真consumer／正式讀回見本輪交付與RELEASED，原R6/V7/b6事故歷史不覆蓋。


### 2026-11-30 弗克西新賽事preflight

- public/js/board_game.js：refreshFightingCapability(force)在途共用；fightingStartReady供卡池與preflight檢查；fightingStartSource／Current固定來源；showFightingStartFailure提供重新開始與明確放棄；startFightingSeaEvent先刷新資料、等同版能力ACK、同步航程後才start；tick忽略舊版能力回覆。
- tests/board-fighting-start-recovery.test.cjs：可攜Node regression，真Board函式／reducer／service.attach與合成資料，無本機絕對路徑或外網依賴。
- 手機既有PUBLIC res://original-core.js與native-fighting-markup.js：由同Board函式定向同步，並映射精確fighting-start-status與重新開始／放棄按鈕；既有runtime89fb／原GDC／原生接頭及其他27／28body保留；不是新增App或target。
- docs/FOXY_START_RECOVERY_20261130.md：原因、驗證範圍與發布交接索引。


## 2026-11-30 弗克西固定四席與認證重連

- public/js/board_fighting_event.js：schema3固定四席、world／tournament來源標記、CPU補位、舊schema1／2相容、世界來源回報CPU場、競技CPU排名但不寫世界獎勵。
- public/js/board_game.js：獨立tournamentVersion3能力握手、同版本檢查、失敗保留卡片與安全F6診斷；原competitionVersion2保持。
- server/board-fighting.js：一至四名世界玩家可用、connected operator最小schema協商、start等待provider前後兩次schema gate；真人控制權仍沿世界物件。
- server/index.js：已認證JOIN後唯一真人世界席clientId重綁、舊能力失效與完整世界推送；既有權限helper、DB查詢及pool不改。
- tests/board-fighting-four-entrant.test.cjs、board-fighting-four-entrant-handshake.test.cjs：四席／獎勵／舊賽事與握手／診斷；tests/fixtures/board-fighting-schema2.js為正式舊8889模組，用於舊存檔相容對照。
- tests/board-join-identity-rebind.test.cjs、board-join-auth-command-boundary.test.cjs、shared-tournament-handshake.test.cjs：原認證JOIN／stateSender、profile邊界、schema早拒／等待後重驗；tests/board-fighting-join-capability.test.cjs檢查同socket重綁後自然重新宣告能力。既有base／foxy／briefing／start-recovery及Socket測試按新四席契約更新，保留原nonce／重連／晚到回覆目的。
- 手機既有PUBLIC original-core.js內嵌同UMD及Board定向移植；原Runtime89fb、原HTTP／fighting GDC／native ABI及target集合保持，精確手機差異以本輪MOBILE_READY為準。
- docs/FOXY_FOUR_PLAYER_RECONNECT_20261130.md：重現、修正、相容規則、證據位置與真機限制。

## 2026-12-01 弗克西派對、四場排名賽與自架遊戲檔

基底為正式3160af1421235b9fad66daa6ba8f1b5252ea6119／host72 Update6。新賽事協商tournamentVersion4，固定四席、不足補競技CPU；兩場準決賽、季軍戰、冠軍戰共四場，真人和局保留角色重賽。尚未打開viewer的純CPU場可明示公平抽籤快速結算，線上由server一次crypto亂數決定；重送不重抽、錯base在亂數前拒絕。觀看鎖在native.open前建立、跨EVENT先ACK重畫保持，真closed之前不恢復操作。舊schema1／2／3依原賽程續玩。

最初主選單新增「弗克西派對」：目前開放格鬥，鬥智顯示準備中。沿既有認證房號、好友邀請與準備功能，派對獨立於航海紀錄。只以新房mode=foxy-party進入；partyProtocol1握手阻止舊內容端讀取薄world。server建立每場partyRoundId及真實席位，沒有偽造海格、沒有把舊存檔改為派對。派對抽角最多三次免費重抽、只排名，沒有航程貝里或道具獎勵；完成及取消在viewer真正關閉後返回原等待室，可再次開局。普通state不能覆寫派對world，全部持久化入口拒絕派對；原航海海格挑戰仍有原獎勵及原回合續玩。

手機遊戲表面取消長按選取／複製選單，保留輸入控制例外；完整16:9競技場不裁HUD、不拉伸角色，兩側用同關卡景物填滿。這是延伸景物，沒有聲稱擴大實際戰鬥視野。搖桿與技能按鈕依橫向尺寸配置。

使用者已確認自架授權。固定848 raw包1161檔／54281708B（26JS、357PNG、389M4A、389OGG），pack one-piexel-848d-7cc20484d6f219cc；manifest206599B／2ca34bdf09286d59930ef831def645ea05d9a13c75c4307ad86567739fbac731。只從自己的manifest固定路徑串流，無任意網址proxy／原站fallback。CPU/local不需外站；真人保留公用PeerJS與獨立Metered TURN，不複製原站TURN憑證、不宣稱零延遲或完全自架通訊。

Metered專用app已選$0／每月500MB、No Overages（超額停止），使用者明確批准建立專用憑證。兩個Render環境變數BOARD_FIGHTING_TURN_API_URL／BOARD_FIGHTING_TURN_API_KEY已用Save only儲存；秘密未出聊天或檔案、未開付費、未手動觸發第二次部署。真正正式ICE／真人relay結果須以本次上線後實際觀測補充，不能以mock或CPU場代替。

自架正式owned build為ca95da80b9b9b379f704a7bdefcd7a21f7c6cf9576e077b530b227ec099b6939。舊0bcca普通web場曾因raw848的/assets/預載路徑被正確白名單拒絕；新版只將原生root預載對應回同pack，仍限26個JS。build script釘968afabb patcher／523a7020 contract；不能沿原3160 buildscript誤驗。普通IAB loopback場（唯一精確127網址例外、可逆回正式source）自然CPU結果132787ms，3個開場／真closed、640×360及852×393控件均在邊界、觀測原站資源0；有兩筆未歸因MutationObserver警告，沒有捏稱零console錯誤。此不是正式HTTPS、原生App或實體手機驗收。

現有測試與候選證據見FOXY_KNOCKOUT_SELFHOST_20261201.md；保留所有紅測／早候選，不以新結果改標舊版。手機使用既有PUBLIC Core、native-turn-control-sync及Runtime三檔更新；sync在host72原product-entry無條件require時安裝lobby adapter，Runtime僅三個party呈現guard，禁止薄world再走航海map／ships／current-player renderer。不新增原生API或lobby/GDC target，fighting projector及GDC保持。完整A29／I30保留26／27，三檔合計8351647B，原RSA／bakedbase不變；發布端再核實下載與冷啟動，未操作私人存檔或真機。遊戲端完成來源交接後，由既有啟動器聊天室統一部署／啟用；不重試先前被拒的RELEASED聚合。原規則、帳號資料及其他遊戲不變。

桌面入口public/js/board_start.js；規則public/js/board_fighting_event.js；主遊戲public/js/board_game.js；手機原PUBLIC original-core.js與native-turn-control-sync.js；自架owned11檔及scripts/build-board-fighting.cjs；server/board-fighting-provider.js、board-fighting-self-host.js、board-fighting-ice.js；config/board-fighting-pack.json及board-fighting-vendor-manifest.json；index與服務房間authority由啟動器owner協調合入。素材1162個儲存物件（含manifest），不把54MB二進位複製進程式repo。

### 2026-12-01 派對跨客戶端返回的關閉時序修正

晚期檢查發現，房主先返回而訪客 viewer 尚未拆除時，原 NAV_LOBBY 被忽略。新 Board／Core 保留同房同 round 的單次權威導航，要求本地 close，仍由既有 Runner poll 收到相符 nonce 的真 closed 後，原 tick 才導回等待室；close ACK 不當作真關閉。上一輪晚到導航不關閉／覆蓋新局。pending 僅函式暫存，不寫存檔。產品只有 Board 與由其宣告精確移植的 Core；Runtime、sync、UMD、宿主、服務與素材不變。新 Core 2503f62d1a87c7a168d643eb6605b2868c364270b52c3ec1a5f6e27bfed41b53／8305619B；三個手機檔合計8352228B。原 acc99 部署在 building 取消，未切手機7，後續需 fast-forward 修正版。

實際 Runner＋Board tick 的延遲 closed fixture：原 Board 紅、修正後兩案全綠；額外既有93案同源重新通過，無skip。原匹配 Godot／QuickJS／編譯modal 全派對九檢查在新 Core 重新通過、stderr空，兩次協定 viewer open／真 typed closed、四場、排名與權威返回。原作引擎、雙真人手機及私人存檔未由這些fixture驗證。


### 弗克西派對自由選角與練習場

派對練習入口與退出由 board_game.js 管理，engine-session.js 進入原引擎 training 場景。派對房間容量由 server/index.js 的 partyProtocol 決定，資格賽、選角與名次由 board_fighting_event.js 驗證。

派對選角與繁中出招列表由 public/js/board_fighting_event.js 呈現，互動由 public/js/board_game.js 接收。練習選角與實戰查表入口位於 public/board-fighting/bootstrap.js 及 index.html。


手機 Update 9 覆蓋既有 original-core.js 與 native-fighting-markup.js。Core 內含正式格鬥素材包的 53 幅立繪及 53 個頭像，原生投影沿用現有選角介面。


格鬥對戰圖與出戰畫面在 public/js/board_fighting_event.js 的 arenaSchedule；public/js/board_game.js 依賽事、場次及重賽次數控制進場動畫。練習場雙人預覽由 public/board-fighting/bootstrap.js 與 index.html 呈現。


手機 Update 10 在既有 original-core.js、native-fighting-markup.js、native-turn-control-sync.js 內同步派對競技場、籤表與等待室背景。


### 弗克西派對全螢幕介面

board_start.js 分流派對與航程進場，board_game.html 在首幀依房號辨認派對；board_game.js 與 board_fighting_event.js 繪製模式及錦標賽選角，board-fighting 管理練習雙方選角。


手機 Update 11 覆蓋既有 original-core.js、native-fighting-markup.js、native-game-runtime.js。角色照片繼續讀取已嵌入的正式素材，頭像與立繪在遊戲執行期間重用貼圖。


### 2026-12-01 弗克西派對選手資料與晉級圖

board_fighting_event.js 提供賽程節點、依結果分流的連線及引擎能力值；board_game.js 管理勝者移動和遮底生命週期；board-fighting/bootstrap.js 在練習選角顯示當前引擎角色資料。

錦標賽以固定引擎資料繪製六角圖；練習檢視器使用載入中的角色模組及相同投影。


### 2026-12-01 弗克西派對籤表

board_fighting_event.js 提供對戰牌輪次與選手資料；board_game.js 負責籤表肖像、金銅分支與橫向排版。


### 2026-12-02 弗克西派對十六強

board_fighting_event.js 建立與驗證十六席，board_game.js 呈現個別選手格與晉級動線，board_start.js 協商派對房版本。board-fighting/index.html 內嵌透明 WebP 按鍵圖。


### 2026-12-02 合併必殺鍵

格鬥觸控共用鍵的方向判定與雙人分區在 public/board-fighting/bootstrap.js，標籤在 index.html。

格鬥會場背景鋪滿整個視窗，中央碰撞區、人物與 HUD 維持 16:9。更換比賽時依實際舞台切圖。


### 2026-12-02 派對會場美術

public/images/board/foxy-party/harbor-entry.webp 與 champion-arena.webp 是派對入口及十六強的原創生成美術，按鈕及籤表資訊由 board_game.js 疊繪。


### 2026-12-02 弗克西派對橫向版面

board_start.html 與 board_start.js 負責等待室和公開房間分頁；board_game.js 負責派對選角、籤表及排名；board-fighting/index.html 與 bootstrap.js 負責格鬥單背景、練習選角及招式翻頁。


### 弗克西派對擴充角色第一批

public/board-fighting/fighters/ 收錄新角色原創圖與招式來源；scripts/build-foxy-character-module.mjs 只接受已核對的原始角色模組。


### 弗克西派對角色版本第二批

build-cp0-character-module.mjs 接受第一批的定版 registry；輸出新增兩名對戰角色的模組。

### 弗克西派對世界人氣角色第三批

scripts/build-wt100-character-module.mjs 組裝名冊。public/board-fighting/fighters 下的四份 fighter.mjs 定義武打動作，normal-techniques.mjs 製作普通技資料。


### 2026-12-02 弗克西派對角色戰鬥特色

scripts/foxy-fighter-identities.mjs 定義九人能力與實際判定，build-foxy-fighter-identities.mjs 產出引擎名冊。public/board-fighting/signature-effects.js 在原戰鬥攝影機與 HUD 之間繪製各角色特效。


## 2026-12-02　九人攻擊繪製

public/board-fighting/attack-art 的九張 WebP 由 painted-attacks.js 依實際動作框、命中事件和投射物位置繪製。scripts/build-board-fighting.cjs 將圖集納入 viewer 身分及 bundle。


## 2026-12-02　撤下九位擴充角色

public/board-fighting/roster.json 恢復原 53 人版。bootstrap.js 在接到明確舊賽事版本時才重建當期名冊並載入對應封存資源包。


## 弗克西挑戰角色展示候選 · 2026-12-03

角色原畫與署名在 `art/foxy-party/`。`scripts/opfa/build_body_pack.py` 匯出獨立人物圖集、五種展示圖與已實作的動作。`scripts/opfa/build_presentation.py` 將角色資料接到桌面與手機選角、海格抽角及賽程縮圖，並為 Godot 打包可離線解碼的頭像。`check-match.mjs` 驗證實際引擎資料及輸入，`check-sea-draw.cjs` 驗證抽角到鎖定與顯示圖的網址。

scripts/opfa/fighter_proportions.py 集中記錄頭頂、鞋底、立繪標記和站姿／蹲姿受擊範圍。角色圖集與動作共用縮放和地面基準。


## 2026-12-03　全名冊體型與第二批對戰接線（本機）

scripts/opfa/definition_roster.py 依角色定義檔讀取 86 份設定、動作依賴與站姿幾何。retained_pose_bank.py 按透明度、可見像素和可逆的色盤轉換辨識可直接引用的航海錄原圖。command_coverage.py 把各版本來源指令、條件分支與實際已接的招式對照；條件相符仍須實戰驗證。assemble_pack.py 對應獨立人物 ID、六個圖檔與資料包指紋。ground_specials.py、attached_strike.py 和 held_strikes.py 分別處理定時攻擊、與身體分離的攻擊和分段蓄力。

retained_clips.py 讀取經逐像素核對的航海錄自有圖集，依角色版本輸出獨立圖集、舞台座標、每幀命中框及原始動作時序。每個動作都必須有完整影格才能輸出。

### OPFA 角色狀態與素材（2026-12-03 本機候選）

`scripts/opfa/forms.py` 與 `form-route.js` 處理同一選角身分下的型態切換、追擊與落地。`contact_routes.py` 讀取已能執行的接觸取消條件，`check-contact-inputs.mjs` 從左右兩側測按鍵。`voyage_editions.py` 驗證克比和騙人布圖集的擁有者及雜湊，為新版本輸出獨立圖集。`armored_captain.py` 將克利克新繪的動作和六種武器效果接入同一格鬥引擎。原畫及其來源在 `art/foxy-party/opfa-donkrieg/`。

### OPFA 角色整合進度（49 個候選版本）

scripts/opfa/source_melee.py 從角色自己的 CMD 按鍵條件、CNS 命中設定與 AIR 時序編譯普通技與追加。surge_and_sword.py 處理電光穿身、鬼哭連擊與兩種指令投，crew_attacks.py 處理搭檔角色的出場、動畫及 CPU。build_presentation.py 同步桌面與手機招式表，並將格鬥名冊容量提高到 114。


### 2026-12-03　佛克西挑戰與派對的 61 個候選角色版本

scripts/opfa/grapples.py 讀取個別角色的擒拿範圍、抓住後各時點的位置及拋投速度。running_attacks.py、contact_routes.py 把衝刺攻擊與命中／格擋取消連回原有按鍵。gear_second.py 定義魯夫二檔的蓄力、連擊與各段攻擊幀，form-route.js 與 held_strikes.py 接入對戰引擎。crew_attacks.py 維護各搭檔自己的攻擊與出場圖格。command_coverage.py 以精確 DEF 對應載入的 CMD、CNS 與角色招式表。

新增的艦砲落點與命中狀態在 scripts/opfa/captain-helpers.js；scripts/opfa/broadside-fx.js 繪製專用的彈道與震波。兩者透過 held_strikes.py 接進原格鬥更新與繪製迴圈。

scripts/opfa/source_melee.py 讀取蹲重擊兩個依前一動作而互斥的判定；check-crouch-branches.mjs 以實際輸入核對其傷害。角色、來源 DEF、體型、海格抽中以及尚缺招式的逐角表位於 D:/Codex_QA/board-opfa-foxy-20261203/roster-wide/61個角色與招式驗收-r41.csv。


### 2026-12-03　空中追擊與蓄力輸入（本機 R44）

scripts/opfa/cpu-confirm.js 依角色目前動作、朝向與接觸狀態送出 CPU 按鍵。crew_attacks.py 將其接進既有 CPU 模組。form-route.js 在空中取消視窗辨認空中輕擊與重擊。check-jet-charge.mjs 驗魯夫二檔的三段蓄力與回放，check-contact-inputs.mjs 會把空中起手放在實際離地高度。build_presentation.py 把蓄力的按鈕和放開時間寫入兩端招式表。逐角結果位於 D:/Codex_QA/board-opfa-foxy-20261203/roster-wide/61個角色與招式驗收-r44.csv。

scripts/opfa/check-air-confirms.mjs 使用地面起跳後的實際命中事件與按鍵重播，核對 10 個角色的空中追擊。


## 2026-12-03　佛克西新角色操作修正

public/board-fighting/bootstrap.js 管理搖桿方向、必殺鍵、操作提示與練習招式表。scripts/opfa/build-control-pack.py 從 R44 逐檔核對並建立輸入修正版，scripts/opfa/check-control-slots.mjs 比較實際出招。scripts/opfa/update-control-runtime.py 更新手機已簽遊戲程式的原始候選檔。server/board-fighting-self-host.js 與 board-fighting-provider.js 路由新舊對戰資源，config 下的 -opfa-r44.json 兩檔保留舊場次。

## 2026-12-03　地面方向攻擊與角色招式表

scripts/opfa/directional-techniques.mjs 定義補上的動作、逐角色用名與命中效果。build-directional-pack.mjs 從前一正式包衍生角色和戰鬥模組，check-directional-moves.mjs 用雙方朝向與三種型態驗證實際出手。public/board-fighting/bootstrap.js 依角色和型態製作方向招表，config/board-fighting-pack-opfa-u22.json 與對應 vendor manifest 保存舊場的資源。


## 2026-12-03　佛克西格鬥專屬必殺（bb205d4e8450fd64）

scripts/opfa/signature-finisher-designs.json 記錄角色版本、來源 DEF、動作、招式名稱、消耗和命中設計。signature-finishers.mjs 建構角色與變身招式；signature-finisher-effects.mjs 在施放、飛行和命中時繪製各招。build-signature-finishers.mjs 從 Update23 的固定包產生新 pack，check-signature-finishers.mjs 檢查對戰與前版招式。update-finisher-guide.py 共用於桌面和手機賽前招式表。build-android-fighting-markup.py 將擴充立繪表保存在 Android original-core.js，由原本的選角載入器按角色取回。


### 原作連段轉換與回歸（2026-12-04）

- public/board-fighting/combat-links.mjs：只解析當前型態、二檔、短跳與連按普攻指南，不在viewer捏造新招。
- scripts/opfa/source-normal-links/：原CNS／AIR／SFF來源資料、透明atlas、安裝器、獨立且有雜湊收據的compiler依賴。
- scripts/opfa/build-source-form-branches.py、source-contact-runtime.js：原作型態追加及空中例外條件。
- scripts/opfa/build-source-contact-pack.mjs、merge-source-atlases.py：以正式bb205逐檔雜湊驗證後建新不可變包；保留原atlas像素。
- scripts/opfa/check-contact-inputs.mjs、check-active-form-guide.mjs、check-source-form-branches.mjs：實引擎輸入與指南回歸；實體手機驗收另列。
- config/board-fighting-*-opfa-u24.json：db5舊賽事所需的bb205固定來源。


### 2026-12-04 格鬥操作面板

public/board-fighting/bootstrap.js 負責觸控鍵與招式表；public/board-fighting/combat-links.mjs 解析型態可用招式。tests/board-fighting-touch-controls.test.mjs 檢查按住方向時換邊和變身後的輸入。scripts/opfa/check-active-form-guide.mjs 將追加提示與當前資源包內的出招幀對照。

### 2026-12-04 格鬥選角冷啟動

public/board-fighting/roster-art.mjs 管理格鬥名冊的圖片請求與佇列。bootstrap.js 安裝已驗證模組並控制選角頁，scripts/build-board-fighting.cjs 與 server/board-fighting-provider.js 同步將新檔納入版本計算。tests/board-fighting-roster-art.test.mjs 驗證並發、去重、取消與錯誤處理。

### 2026-12-04 格鬥頁直接開場

public/board-fighting/roster-art.mjs 將已驗證的 JS 對應至當次頁面的模組，並調整內嵌對戰的啟動順序。bootstrap.js 在選角轉場期間繼續遮住底層選單。


### 2026-12-04 格鬥開場原圖證據

- public/board-fighting/roster-art.mjs：四個exact pack／manifest／原模組guard、151原PNG白名單。
- public/board-fighting/painted-attacks.js：九張原WEBP的所選角色載入、SHA驗證、解碼、取消及重試，保留原繪圖計算。
- public/board-fighting/bootstrap.js：native fetch／featureBase／signal及已發布歷史身分。
- scripts/opfa/individual-menu-png-proof.json、verify-individual-menu-pngs.py、check-individual-menu-colors.cjs：Pillow與真Chrome／WebKit原圖像素核對。
- scripts/opfa/check-verified-boot-graph.cjs：完整JS bytes／SHA及patched import graph。
- scripts/opfa/check-legacy-coldboot-http.cjs：真回環HTTPS、無route攔截的選角／舊場次／結算與請求驗收。
- tests/board-fighting-roster-art.test.mjs、board-fighting-painted-art.test.mjs：圖片佇列、錯誤、真圖解碼與原繪圖等價。


### 2026-12-04　格鬥練習招式表

public/board-fighting/combat-links.mjs 解析角色型態及中立普攻追加條件。public/board-fighting/bootstrap.js 負責顯示當下型態、每段操作與翻頁。tests/board-fighting-repeated-light.test.mjs 驗證連段順序、條件、缺失的招式與迴圈終止。


### 2026-12-04　格鬥受擊閃色

public/board-fighting/roster-art.mjs 處理已驗貼圖模組的影格閃色與暫存畫布生命週期。tests/board-fighting-frame-tint.test.mjs 核對裁切、貼圖座標、跨角色共用、釋放及畫布配置失敗時的行為。

### 2026-12-07　錦標賽開賽修正

server/board-fighting-self-host.js 的 acceptsTournamentRoster 比對已知角色人數、包名和清單雜湊。server/board-fighting.js 在 Socket 開賽指令中呼叫它。tests/board-party-room-protocol.integration.cjs 覆蓋新舊角色包、錯配、選角、報分及重新加入。

### 2026-12-07　格鬥調校

`scripts/opfa/tune-duel.mjs` 定義克利克與兩版卡古的招式差異。`scripts/opfa/build-tuned-duel.py` 從指定正式資源清單重建戰鬥包，逐檔驗雜湊並保留圖集座標。`config/board-fighting-pack-opfa-u25.json` 和對應的 vendor manifest 供舊版場次依原版本載入。`tests/board-fighting-touch-controls.test.mjs` 包含方向交界、回中、取消觸控的回歸。


## 2026-12-08 弗克西格鬥選角與操作

public/js/board_fighting_event.js 建立每輪可選名單及派對招式表，讀取舊賽事時沿用其草稿名單。public/board-fighting/bootstrap.js 在新對戰啟動時設定引擎選角名冊，將鍵盤與觸控轉為相同戰鬥輸入；index.html 提供搖桿、技能鍵及練習招式表。


## 2026-12-08 手機格鬥按鍵

public/board-fighting/index.html 的 .opfa-controls 管理手機四個圓鍵的尺寸與弧形位置；bootstrap.js 辨識採用四鍵的已存賽事。

## 2026-12-08　佛克西派對選角與模式卡

public/js/board_fighting_event.js 的 playableIds 對應原作 61 份主要 DEF，playableFighters 供舊草稿的隨機抽角和候選牆共用。public/js/board_game.js 的 renderFoxyPartyEntry 在模式按鈕提供 img。手機 native-fighting-markup.js 取同一個 action.image 顯示立繪。


## 2026-12-08 格鬥四個直接招式鍵

public/board-fighting/bootstrap.js 處理直接鍵、鍵盤相容與型態提示；index.html 管理半透明按鍵位置。執行 scripts/build-board-fighting.cjs 產生 bootstrap.bundle.js 及 viewer-build.json。tests/board-fighting-touch-controls.test.mjs 有單按、搖桿同按、兩位玩家與額度不足等回歸。


## 2026-12-08 佛克西格鬥放手出招（本機候選）

public/board-fighting/bootstrap.js 實作放手選技與舊場識別，index.html 提供選取外框。tests/board-fighting-touch-controls.test.mjs 核對滑過、最後落點、取消與跨玩家面板。

## 2026-12-08 格鬥手勢方向取樣

`public/board-fighting/bootstrap.js` 負責放手送招、方向取樣與失焦清理。`tests/board-fighting-touch-controls.test.mjs` 包含低幀率、兩指放開順序及重新轉向測試。`bootstrap.bundle.js` 與 `viewer-build.json` 由 `scripts/build-board-fighting.cjs` 產生。


### 2026-12-08 OPFA 角色名冊

scripts/opfa/build-roster-only.py 依原作安裝清單的主要 DEF 產生角色包。public/board-fighting/roster.json 提供當期角色，historic-roster.json 供舊場次依版號讀回。server/board-fighting-self-host.js 對應兩種角色包的固定雜湊。

### 2026-12-08　佛克西選角頭像與戰鬥資料

公開角色包的索引在 config/board-fighting-pack-opfa.json。上一版 61 人賽事使用 -opfa-roster61.json。scripts/opfa/merge-reviewed-combat.py 整併已驗的角色動作，apply-selection-portraits.py 綁定角色 PNG，build-mobile-selection-portraits.py 從原簽章的完整清單重建三個手機更新檔。選角頭像由 public/js/board_fighting_event.js 依賽事版本取用，實際開場由 public/board-fighting/engine-session.js 核對兩側角色。


## OPFA 原引擎移植候選

public/board-fighting/installed-entry.mjs、installed-picker.mjs、ikemen-match.mjs、ikemen-web-match.mjs 連接原作角色、練習選單及回合結果。ikemen-touch.mjs 管理輸入，installed-net.mjs 連接兩位真人對手；scripts/opfa/web-netplay 收錄瀏覽器版原引擎的網路接線。server/board-installed-content.js 管理來源與 HTTP Range，board-installed-storage.js 只讀固定 CDN 上經發布者驗證的物件。scripts/opfa/prepare-installed-base.py 清除原機玩家設定並保留署名，prepare-installed-publication.py 建立發布清單。

scripts/opfa/import-installed-movebook.py 從來源角色生成 installed-moves.json 與 Board 的離線招式表。scripts/opfa/port-installed-mobile-core.py 檢查正式檔案雜湊，替換手機 Core 內唯一的共用賽事模組。

### OPFA 選角素材

`public/board-fighting/opfa-select/` 供派對選角與共用 viewer 使用。桌面套件另保留選擇模式所引用的 `public/images/board/foxy-party/opfa-motif/title.webp`。


## OPFA 本機安裝

- `scripts/opfa/build-device-install.cjs` 以正式遊戲及角色原檔重建可簽署的素材清單與內容儲存區。
- `scripts/opfa/device-asset-reader.cjs` 提供隔離測試用的本機 GET、HEAD 和 ZIP 範圍讀取。缺檔或毀損會回報修復。
- `scripts/opfa/check-device-install.cjs` 支援在瀏覽器關閉外網後，以正式對戰核心、實際按鍵、自然勝負與離場訊息核對完整安裝。可指定發布端的讀取器檢查相同清單。
- `scripts/opfa/build-local-viewer.cjs` 從已驗證的素材包產生手機本地入口。選角背景與程式使用同一個裝置網址，真人連線保留 PeerJS。`scripts/opfa/check-loopback-server.cjs` 提供 WebKit 回歸測試的本機 HTTP 服務。

`scripts/opfa/check-device-install.cjs` 的 `OPFA_TEST_SIGNED_CATALOG_B=1` 使用簽署測試包所含的頁面標記與新增圖片路徑，驗證更新後的入口已可選角與對戰。


## 2026-12-13　佛克西格鬥道場與橫向畫面

`public/board-fighting/installed-picker.mjs` 接模式、角色、陪練及課目選擇。`dojo-controls.mjs` 對應觸控出招、課目提示與必殺技量表；`dojo-runtime.lua` 和 `dojo-check.lua` 在實際 Ikemen 回合讀取訓練狀態。`stage-panorama.mjs` 在該場 WebGL2 畫布擴展繪圖投影並同步裁切血條，結束後清除事件和繪圖掛鉤。`dojo-deck.webp` 是選單甲板插畫。


## 2026-12-13　第五顆技能鍵與戰鬥計分

`public/board-fighting/command-deck.mjs` 管理每位玩家的招式盤、翻頁和觸碰取消。`ikemen-touch.mjs` 將選定招式送成原作方向及按鍵，`dojo-controls.mjs` 處理角色指令與 HUD 座標。`installed-entry.mjs` 在本場記憶體內套用角色分數及防禦、爆發量表的位置。


12 月 14 日。public/board-fighting/installed-entry.mjs 決定配對場次自動開打和練習入口；ikemen-touch.mjs 處理按下、拖曳、鬆開和取消；dojo-controls.mjs 將落點與搖桿方向轉為原作輸入。touch 測試依 61 位角色的已登錄指令逐一核對。


## 2026-12-15｜public/board-fighting/installed-entry.mjs 處理本機資源、記憶體內單檔 ZIP（SFF 原始內容不重編碼，超過 20 MiB 走原讀檔路徑）、開局提示；ikemen-web-match.mjs 處理原引擎驗證、平行編譯、僅本場有效的 fight.def 與 Lua 倒數標記；installed-net.mjs 的連線握手版本 3 避免新舊控制時點混用；index.html 定義數字樣式。scripts/opfa/check-device-install.cjs 觀察實際呈現畫格，檢查數字依序可見且未被載入提示遮住。


## 2026-12-15｜OPFA 手機固定出招鍵

public/board-fighting/index.html 控制安全區、半透明右手按鍵和搖桿。ikemen-touch.mjs 負責圖示、按住與放開、方向邊界、放開搖桿與手勢取消、原始按鍵送出。dojo-controls.mjs 和 installed-picker.mjs 對應課程與招式表。生成檔為 bootstrap.bundle.js 和 viewer-build.json。

測試在 tests/board-fighting-ikemen-touch.test.mjs 和 scripts/opfa/check-dojo-input.cjs。畫面與實際輸入紀錄放在 D:/Codex_QA/board-opfa-thumb-controls-20261215。

## 2026-12-17｜偉大航道爭霸戰　強化卡

public/game.html 的 card-hakai-v2 各內嵌一次 mom.webp 和 kaido.webp。10 號的 hakai() 依 #enhVideo.currentTime 對時。startAt 為 0 秒，hitAt 為 417 × 1001 ÷ 30000 秒。dataset.swing 依序為 smoke、kaido、mom、impact，dataset.actors 依序為 0、1、2、2，dataset.emerge 前三段為 rise，合擊為 spell。

public/videos/enh/10.mp4 由媒體流程另行更新，保留完整畫面並加入雙人對白。其餘 19 張使用 drawArrival，在落地後前 790 毫秒從牌面召喚角色，接回各自的招式和影片。
