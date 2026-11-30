# 弗克西挑戰未能開始修正（2026-11-30）

本輪處理「海格選弗克西後，在比賽開場／第二組牌之前顯示未能開始」。公開原作metadata已觀測main SHA從fda458…換至24fe9e…，四個遊戲模組亦改變；真service.attach重現客戶端舊版、authority新版的拒絕，且只改start版本而沒重送capability仍會拒絕。這是可達程式缺陷的紅／綠證據，沒有宣稱已捕獲使用者私人請求或所有舊存檔一定受此影響。

修正只在新賽事開始前刷新metadata／原生能力並等待同版房間ACK，才沿原start authority建立比賽；失敗保留原挑戰重試，明確放棄才繼續航程。既有tournament的版本、勝負與報告不改；原生／server嚴格驗證不放寬。第二次兩張牌及後續抽角順序保持。

來源：Board候選49f971f8…；手機original-core.js定向port及native-fighting-markup.js精確狀態映射，原native72／Update4 runtime89fb及29／30完整target保留。

驗證：可攜Node11項、獨立原碼14項；mobile fullACK matching QuickJS見D:\Codex_QA\board-foxy-start-failure-20261130\mobile\MOBILE_START_R4_READY.json；新24fe原AI72.152秒實際索隆勝利與正常viewer返回見D:/Codex_QA/board-foxy-start-failure-20261130/engine/ENGINE_SMOKE_READY.json。原站metadata漂移實service紅／綠見D:/Codex_QA/board-fighting-hosts-20261130/incidents/foxy-start-20261130/PROVIDER_DRIFT_REPRO.json。普通IAB與matching QuickJS不冒充實體手機／私人存檔UI；此前被拒的Windows native preview未重試。

交付仍由啟動器聊天室統一game-only發布；正式版本、簽章、實下載與public讀回以新RELEASED為準，不將本候選文件當成已發布。已裝native72者更新航海錄遊戲內容後完全關App重開，不需新IPA／APK；未改玩家資料、資料庫、其他遊戲或清理任何產物。歷史QA／正式回復收據需保留。
