# 弗克西派對、四場排名賽、自架與手機操作

來源基底3160af1421235b9fad66daa6ba8f1b5252ea6119／host72 Update6。這是遊戲來源交接；正式啟用依既有啟動器聊天室的個別SDK、HTTP、Git與Render操作。本檔不代替發布或真機驗收。

## 玩家流程與資料邊界

最初主選單「弗克西派對」→格鬥→原房號／好友邀請／準備→抽角。鬥智顯示準備中，沒有開放尚未驗收的舊遊戲。四席不足補CPU，兩場準決賽、季軍戰、冠軍戰決定一至四名；真人平手保留角色重賽。尚未打開viewer的純CPU場可明示公平抽籤快結算，線上由server一次crypto決定；同命令重送不重抽、錯base在亂數前拒。觀看後必須先真closed並重新準備新attempt才可quick。

獨立派對最多三次免費重抽，只排名、不發航程寶箱、不加減航海貝里。完成／取消在真viewer關閉後由server返回原等待室，再開局採新UUID。海格二選一挑戰仍沿原獎懲與原回合續玩，沒有把兩種模式混用。

mode只在新建房建立foxy-party，join不能改舊房；partyProtocol1防止舊內容客端誤入新薄world。START依實際房間成員建立world與partyRoundId，沒有假海格或航程seed。普通state與航海紀錄持久化被拒。晚到舊round返回不能中斷新局。玩家既有資料未寫改。

## 手機與自架

遊戲表面取消長按選取／callout／contextmenu，保留文字輸入例外。完整16:9邏輯競技場不裁HUD、不拉伸角色；同關卡景物延伸兩側，不宣稱擴大實際戰鬥視野。橫向搖桿與技能鍵依尺寸配置。

授權raw848包one-piexel-848d-7cc20484d6f219cc：1161檔／54281708B，26JS、357PNG、389M4A、389OGG。manifest206599B／2ca34bdf09286d59930ef831def645ea05d9a13c75c4307ad86567739fbac731，加manifest共1162個固定儲存物件。引擎／圖／音走自有固定path串流，無原站fallback、任意URLproxy或複製原站TURN。全GET SHA與局部音訊Range206驗證分開。

owned正式source build ca95da80b9b9b379f704a7bdefcd7a21f7c6cf9576e077b530b227ec099b6939；早期0bcca真開場在root /assets/預載遭白名單拒，ca95只把原生root預載映射同pack並保持26JS exact whitelist。patcher968afabb與contract523a7020由本次build script核驗，原3160 script不能直接驗此來源。同848／locale／display僅保明列舊UI alias，未知模擬家族不盲目當同版，保存的request version不改寫。

Metered專用app為$0／每月500MB／No Overages（超額停止）。使用者批准建立專用憑證並Save only儲存原Render服務的BOARD_FIGHTING_TURN_API_URL／BOARD_FIGHTING_TURN_API_KEY；秘密未出聊天或檔案，未開付費或另觸發部署。真人仍用公用PeerJS及獨立TURN，不宣稱完全自架通訊或零延遲。真正正式ICE／relay／PvP須由上線後個別觀測補證，mock或CPU場不代替。

## 已執行的來源與證據

Q = D:/Codex_QA/board-foxy-knockout-mobile-20261201；N = D:/Codex_QA/board-fighting-mobile-layout-fourmatch-20261201。

- 最新七套Node回歸93項／0skip、各exit0：Q/party/regression/green-03。四套既有57、knockout21、Board11、party4。窄VM新增讀取實際isFoxyParty宣告，沒有刪斷言或用stub false掩蓋依賴。
- 主選單：Q/party/native-menu/attempt-05真Godot原host72 lobby GD來源及JS controls，14項，640／852按鍵在界內；鬥智disabled、party／普通create分離、原friends入口能按。raw來源不當新App或實機GDC驗收。Q/party/DESKTOP_MENU_DOM.json與可攜board-party-menu.test.cjs另8項／0DOM error，僅entry gate使用明示synthetic account/socket，所有原menu／room handler保留，沒有向真人發邀請。
- 新手機派對：Q/party/matching/attempt-06-final/HOST_REPORT.json，9項／exit0／stderr0；Core6240ac4e、Runtime d6f099db，原compiled fighting modal及e6a3 projector。實auth middleware／JOIN_ROOM／START薄world／service／stateSender；免費3重抽、四場、唯一名次／零獎勵、拒存檔、權威NAV_LOBBY回原房。兩場明示fake-native協定結果與兩次真servercrypto、2opening／2typedclosed；不是原作引擎、App或真機實戰。初次JOIN presenter有isMe／isProxyCPU／avatar三個呈現欄，後續canonical snapshot不帶；資產／IDs／round保持。
- 原航程模式：Q/mobile-core/MATCHING_QA_REPORT.json保留舊Core552d那輪50項與source範圍，原四場／close-retry-quick／寶箱／原回合只前進一次，不用它替代新派對。
- 自架普通web：Q/owned/SELFHOST_BROWSER_COMPONENT.json；精確127例外可逆回正式contract，唯一自然CPU start→result132787ms，3開場／3UI closed，640×360與852×393控件在界內，觀測原站資源0。有2筆未歸因MutationObserver警告，不宣稱零console錯誤、正式HTTPS或原生驗收。
- owned離線patcher9、compat13、strictcontract26、alias9、preload2通過；舊UI31項只在8個輸入逐byte未變時保留原build。Q/owned/SELFHOST_SOURCE_R2_READY.json。
- 後端：N/self-host-provider/COMPONENT_QA_READY.json（mockR2／loopback17）、ICE18、shared15與原認證Socket17各保source。N/party-server/party-two-peer.cjs是真loopback Socket.IO、actual middleware／JOIN／READY／START／RETURN，驗兩真人集合、混版拒、兩方向導航、新round及舊返回拒；合成verified profiles，不是登入或邀請送達。

## 更新、發布與保留

Q/party/PROGRAM_COHORT_PARTY_SOURCE_ONLY.json完整A29／I30，三個既有PUBLIC JS共8351647B、保留26／27，原RSA／host72 baked bases及GD／GDC／素材保持。Core由Board定向AST移植並保留native loadManualGame／applyBoardLanPayload差異；sync在原product-entry無條件require時安裝lobby adapter；Runtime僅map／ships／renderAll三個party呈現guard，逆還原為89fb。不新增原生API、program target或新APK／IPA；iOS簽章到期仍獨立續簽。

素材→backend／owned／Desktop一致Live→手機遊戲內容啟用。正式HTTPS與真relay／PvP後置範圍分開記錄。沒有私人帳號／舊存檔UI或真機操作，沒有清理。本輪所有早候選、紅測、QA夾具錯誤與0bcca失敗保留；特殊進化攻略規則與其他遊戲保持。不重試先前被拒的RELEASED或同義聚合結案檔。

### 2026-12-01 派對跨客戶端返回的關閉時序修正

晚期檢查發現，房主先返回而訪客 viewer 尚未拆除時，原 NAV_LOBBY 被忽略。新 Board／Core 保留同房同 round 的單次權威導航，要求本地 close，仍由既有 Runner poll 收到相符 nonce 的真 closed 後，原 tick 才導回等待室；close ACK 不當作真關閉。上一輪晚到導航不關閉／覆蓋新局。pending 僅函式暫存，不寫存檔。產品只有 Board 與由其宣告精確移植的 Core；Runtime、sync、UMD、宿主、服務與素材不變。新 Core 2503f62d1a87c7a168d643eb6605b2868c364270b52c3ec1a5f6e27bfed41b53／8305619B；三個手機檔合計8352228B。原 acc99 部署在 building 取消，未切手機7，後續需 fast-forward 修正版。

實際 Runner＋Board tick 的延遲 closed fixture：原 Board 紅、修正後兩案全綠；額外既有93案同源重新通過，無skip。原匹配 Godot／QuickJS／編譯modal 全派對九檢查在新 Core 重新通過、stderr空，兩次協定 viewer open／真 typed closed、四場、排名與權威返回。原作引擎、雙真人手機及私人存檔未由這些fixture驗證。
