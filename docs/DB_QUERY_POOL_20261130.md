# 資料庫查詢與連線池再次斷線事故（2026-11-30）

正式基底49e6a7a1。10:28起多次server_failed nonZeroExit1，與先前V8 heap exit134不同；安全stack指出pg-pool未處理error，Connection terminated unexpectedly造成Node退出。資料庫同時有backend signal9與自動recovery，所以pool handler只能處理次級退出，必須同時檢查DB SQL記憶體。所有證據只保存必要error首段／stack與數字聚合，不保留pg client/TLS/auth dump、連線網址或玩家payload。

新SQL使用直接LATERAL jsonb_to_record，17個quoted top-level欄位均jsonb；type guard另讀一次root，不能宣稱絕對只deTOAST一次。原欄位型別、缺值／null、現代／legacy Number(schemaVersion)、成員過濾、排序、單world與checkpoint標籤保持。保留metadata-only結果，不退回整批世界／備份給Node，也不把摘要寫回資料庫。

pool.on(error)在任何query前同步註冊，pg本身移除失效的idle client，後續query可自然新連線；固定log標籤＋嚴格code，不存Error.message/client；不加uncaughtException、不重試交易、不更改SSL或連線／heap／compute／plan參數。原生PostgreSQL大fixture與真pg TCP分開，PGlite、nativePG、RSS、私人舊檔、正式可用狀態均不得互相代替。

227個實SQL對比與22個Node回歸已通過；其餘nativePG大資料、真Socket與正式部署／公開讀回以新incident RELEASED逐pin為準。舊49e發布收據與此次失敗證據保留，非重新標成先前已驗。實機／私人存檔未操作；本次無新的EXE／APK／IPA／遊戲包或原生／game channel切換，原v072及Update3沿用。LATTICE API未提供，不宣稱task／graph／SQL持久狀態。


實際大資料補證：PostgreSQL18.1獨立新cluster／15筆51,671,188B合成紀錄，舊／新各fresh backend單次實listQuery；舊RSS峰439,988,224B、private417,685,504B，新RSS138,571,776B、private71,503,872B，15投影與原摘要canonical hash完全相同，查詢5716→1249ms。沒有配置cgroup256MB或造kill，不宣稱重現Linux正式OOM；原start wrapper ETIMEDOUT／實際ready後完成與正常stop均保留。新132真PGlite多Socket＋19checkpoints及227邊界SQL、22Node、4類真pg wire／6log案例、11npmHTTP皆完成；私人舊檔／真機仍未操作。
