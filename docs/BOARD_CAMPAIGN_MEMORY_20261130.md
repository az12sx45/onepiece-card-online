# 航海紀錄服務端記憶體維護（2026-11-30）

正式來源基底：84c58f4b7ae41689fdcc486e2d5ba7b911232e9a。事故：08:41:15Z（台灣16:41），V8在JSON.parse建立物件時達約253MB heap，exit134；Render自動重啟，並非已證明的帳單故障或OS eviction。

唯讀DB數字聚合：15份紀錄共51,666,806B logicalJSON，current worlds8,450,616B、manual6,889,833B、64個backups36,318,628B；最大單份5,227,785B。只取數字聚合，不保存玩家紀錄／識別。客戶端PC與formal72內建lobby皆有兩個首次social-ready listener，能同時發出LIST。

原list在PG傳回JSONB時就解析全部world/manual/backups，再於Node做摘要；同帳號兩請求在await preferences/avatar期間可同時保留兩份rows。隔離合成15筆約51.7MB，在256MiB上限下單list/雙list均exit0，**沒有重現原134**；因此只稱已證實可達的高記憶體放大路徑，不能宣稱唯一事故來源。Root R2舊dual peakheap199,935,888B；R3真candidate summary/in-flight peak5,490,360B，RSS43,450,368B，摘要相同；最終封版與schema小修另依正式QA收據綁定，舊pins證據不洗成新pins。

修正：列表SQL只投影原serialize所需metadata、六張crew顯示與所有checkpoint進度，保留全部紀錄；不把完整world傳給PG的Node解析器。開檔先取薄header，以原JS Number(schemaVersion)判斷2、2.0、02等，再查唯一完整current/base世界；兩次讀取schema分支改變會拒絕，避免混合世界。明確backupRevision/legacyBranch的複製仍讀完整來源，所有寫入皆full-read，故不把摘要覆蓋原存檔。相同uid/includeRemoved只共用進行中的列表Promise，沒有跨帳號或過期cache。

save逐份clone會保留的checkpoint，不先clone整個將被覆寫的campaign；copy已擁有的detached world不再重複clone。公開create、deep mutation隔離、JSON normalization、missing/null、unknown metadata、欄位順序與原auto最多5份規則保持。更新本身不刪資料或備份。

測試：真PostgreSQL read-only synthetic CTE覆蓋modern、legacy、02、2.0、array2；同名CTE遮蔽真表，無玩家payload讀取。22個Node回歸包含原serialize精確相等、SQL參數、兩步open、schema競態、同identity去重／錯誤清理及80個records形狀。另按實際收據列npmstart／HTTP完整59-program package identity／local PGlite+Socket與最終memory比較；不能用stub、Node或健康檢查冒稱真機／私人舊存檔驗收。

部署僅server3檔、tests、文件與公告125；public59個程式、desktop package-a25cc6a89ce646b8、Android/iOS host72 sequence3與native72、Windows1.2.35安裝指標保持。無heap/compute/費用調整、無App重建、無正式DB資料變更。歷史RELEASED與失敗／更正證據保留；LATTICE工具未提供，沒有任務／SQL／graph持久狀態宣稱。
