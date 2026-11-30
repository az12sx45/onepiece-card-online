# 弗克西重連開賽與固定四人賽事

狀態：READY_FOR_INTEGRATION，未表示正式上線。基底：af2c40117b68dad40887c65360e2c4633409cb24、Windows Board package-9a08a8413d1056e1、原生72／手機遊戲Update5。

## 問題與已確認範圍

使用者在選下挑戰後看到「挑戰尚未開始」與「重新開始／放棄本次挑戰」。這表示現行失敗恢復畫面已載入，不能再泛稱舊Core未更新。使用者另要求即使和CPU玩也必須四人參賽。

原手機Core在同帳號換新clientId、接回既有進行中房間的合成舊紀錄中可重現：本地依大廳更正真人身分，骰子仍可操作；伺服器世界卻保留舊clientId，新的格鬥能力回覆availablefalse、真人就緒席為空。新建航海房間是正常對照。因此這是已證實可達的重連缺口，尚非擷取到私人手機此次失敗的命令或伺服器原因。

原Core完整狀態EVENT先於相同版本ACK的對照沒有造成丟失賽事或消耗挑戰；本次保留原同步與回合屏障。

進一步把原認證middleware、JOIN、capability及start串起來，亦抓到開始命令本身的拒因：登入層對所有BOARD命令附verified profile，service卻將含該內部欄位的整包message交給不允許profile的UMD命令白名單，回fighting_client_selection_forbidden。過去直接呼叫service的夾具沒有經過這層，不能當作完整登入到開賽已驗證。修正需留在服務端命令邊界，保留認證與所有其他未知欄位拒絕，不能刪除測試中的profile來假通過。

## 修正

已認證JOIN／接管完成後，伺服器以相同userId、已解析的大廳列與唯一真人世界席核對，只重綁該席clientId；不接受來自命令的任意參賽者或userId。身分確有改變時版本增加、舊能力清除、先送大廳再完整世界及能力。重複相同JOIN不增版本、不丟棄有效pending。前端成功JOIN清除能力宣告key，避免同socket／native／provider不變時，舊key阻止重新宣告。原actorMatches、來源回合、CPU／代理席與其他遊戲權限維持。

新賽事為schema3，固定四位選手；一至四位原世界玩家不足時加入賽事專用CPU。每兩席對戰一次，三輪共六場。原世界玩家／CPU仍保有自己的ID與資產；新競技CPU不加入game.players，只排名而不獲得或扣除世界貝里／道具。全CPU場的報告由原來源世界行動者提交，不把合成CPU當登入身分。

能力另加tournamentVersion3。competitionVersion2仍為比賽開場／二選一賽事卡，不混用。新開賽必須所有連線操作者明確支援schema3且provider同版；等上游前及等待後各驗一次，避免舊客戶端或中途降版取得無法處理的賽事。舊schema1／2活躍存檔依原流程續玩，不就地改參賽名單、角色或成績。

開賽失敗保留挑戰與來源回合。畫面區分原生能力、provider讀取、房間真人就緒、版本不符與需要內容更新，提供受限F6診斷碼，不顯示帳號ID、token、nonce或堆疊。仍只有明確放棄才結束事件，不偽造開賽、勝負或獎勵。

## 本輪來源與已完成驗證

遊戲候選根目錄：D:/Codex_QA/board-foxy-four-player-start-20261130。

- Board候選：candidate-r4/board_game.js，f7c3923bdd2ce08fba630e3ff6672ff107206022f7e3635fdd125a28d4ed2aac；相對R3只有成功JOIN後清能力key，移除此37bytes逆回R3原檔。
- UMD候選：candidate-r2/board_fighting_event.js，1adcd3901cedd68360d12eba58178db0af8b2b1fd43728c125160c7a24fd6eab。
- Shared候選：D:/Codex_QA/board-fighting-hosts-20261130/incidents/foxy-four-player-20261130/candidate-r3/server/index.js，9a71ca48ba5b9b590b3ed49eb18dac7c6ba350556d59b48fccdb80ec0a6f454b；service使用candidate-r4/server/board-fighting.js，e2be89f0e177803de6c2092c23f36bb0a8794a3ad16b9e9455a627d5c7baaa46。舊fef8因profile邊界缺口停用，不作最終整合。
- 新四席UMD可攜測試21項、Board實函式／shared握手及診斷15項、四份既有Node測試57項均通過，0跳過。舊schema1／2以正式8889模組產生原格式，再交新程式驗證；並非重新生成新格式冒稱舊檔。
- Publisher握手12項與原authmiddleware／JOIN／stateSender12項通過；後者原af2紅測9失敗，新候選12通過。含舊CID拒絕、偽造UID、未認證／CPU／代理／重複世界席排除、版本與事件順序及舊賽事保留。
- 手機原Core重現與完整EVENT-before-ACK對照分別見mobile/identity/IDENTITY_GAP_READY.json、mobile/event-order/EVENT_ORDER_READY.json。
- 原正式Update5認證開賽反例見mobile/join-bridge/formal5-red-2026-11-30T15-29-12-148Z/REPORT.json；世界CID與登入端一致仍因middleware profile遭拒，可排除重綁因素。新service只在原大小與會員檢查後，核對server-owned已認證social／development profile、roommeta正UID及CID，再移除reserved profile，其他未知欄位保留拒絕。等待provider前後都重新驗證，不把中途切換帳號當仍有權限。
- 新21項可攜來源見portable-tests/umd21/PORTABLE_UMD21_READY.json；新15項見handshake-tests/final-r3-run/RESULT.json；舊57項及原失敗見legacy-regression/LEGACY_NODE_COMPAT_READY.json。

最終手機證據：mobile/MOBILE_READY.json（23673B／70b1b5fae234a473ca98741c94edbaeabaaaad6e4f267563800f3bb1e2d98501）。Core8283775B／16cce8107b27cf614d35a8a360ed744577ab01a496dad4805723db03741580a1，六函式定向移植加嵌入UMD；逆補丁全檔回到原b389。A29／I30只有此Core改變，其餘28／29body、原base、projector與Runtime保持。

兩個新Core冷程式640單world、852雙world完成38檢查：真auth／JOIN／cap3、刻意nativefalse的F6失敗原因及原Retry、四席intro／第二組兩卡／抽角／CPU鎖角／六場結果fixture及六次exact closed／排名寶箱inventory+1／原回合。最後fighting-resume權威ACK與canonical world activeT空、round及index逐一核對。640只有刻意不可用的預期warning80B，852 stderr空，兩程序exit0。原Core身份紅綠另20檢查／兩程序exit0，沒有手改世界ID。

原compiled fighting GDC254f實載且source_code.length=0；六個畫面量測在scroll0、未呼auto-reveal前確認原因文字與固定操作區可見。640免費抽角(32,280,284,48)、重抽／鎖定(32／324,224,284,48)，852操作區y305；不需改projector或GDC。真Socket13項含四席六場與原nonce／conflict／duplicate／reconnect；新auth15項含原重連12項，不能重複計數。三份shared測試只改repo相對匯入後39次執行通過，並非39個獨立新情境。所有原失敗、profile正式紅例及QA誤判修正保留。

六場勝負與viewer為受限fake native的協定結果輸入，用於測接線與回合；不是原作引擎六場實打、真機或OTA驗收。原作／裝置限制維持，不冒稱本輪已操作玩家手機。

## 發布與限制

本輪不需要新EXE／APK／IPA。保留native72、原App身份、RSA與baked program base、Runtime89fb及原target集合；最終手機變更與完整保留集合以MOBILE_READY為準。新後端與桌面schema3同一cohort先正式Live，之後才啟用手機新遊戲序號；不以放寬schema握手補救發布順序。

未操作私人手機、私人帳號存檔、正式玩家資料或資料庫寫入。合成存檔、matching Godot／QuickJS、真Socket、原作引擎與實體裝置驗收分開記錄，不互相代替。先前聚合RELEASED寫檔的政策拒絕保留，不更名或換工具重做；正式發布以既有簽署通道、來源提交、Render Live及公開精確讀回作證。

攻略影響：只有新賽事固定四席與重連／失敗診斷；挑戰卡每候選30%、其他四類基本各17.5%、二次選卡流程、200貝里／最多3次重抽及原排名獎勵保持。益智尚未開放，第二次仍是兩張格鬥卡。正式發布後才同步攻略既有歷史。保留原紅測、回歸失敗與候選來源供追查，沒有授權本輪清理。
