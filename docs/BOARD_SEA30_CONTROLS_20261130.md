# 海格30%與手機格鬥操作改版

狀態：READY／交啟動器統一發布，正式狀態另看本輪發布收據。基底為2026-11-30正式5303efade07fb30f859b0aae8fee9cb2b9e45f51、公告eda43e35ecd8468a866ee0912f9e79616f925ea2，Windows1.2.35／Board package-7f27204d6a08980e、Android/iOS native72，host72 seq2。既有正式收據：D:/Codex_QA/board-fighting-hosts-20261130/RELEASED.json，須保留歷史，不能以候選READY覆寫。

## 使用者要求

挑戰卡每張30%、其他四種各17.5%；正常兩槽均獨立抽，不再沿用第一槽的海格預定類型。挑戰後保留競技開場，接兩張可重複賽事卡二選一；鬥智仍待驗，目前只格鬥。手機橫向盡量滿版，左虛擬搖桿，右側參考激鬥峽谷拇指操作區重新排列原六種攻擊。已安裝v072者本輪不得要求新IPA或App覆蓋。

## 保護範圍

不變更原作招式／物理／AI／勝負、native request或固定來源白名單、nonce、onceReady、真closed、原回合及獎勵。舊存檔V1開場／進行中賽事可續；新賽事offers由權威端保存且選擇冪等。手機沿現有29/30 PUBLIC目標與raw/GDC/remap，不改host72 builtinbase260f/409c、不新增原生能力。原作像素素材及連線需求仍保留，未承諾53人HD重繪。

## 驗證安排與目前界線

十個實際 Node 測試檔共152項：145通過、7個退役入口測試跳過、0失敗。涵蓋30%邊界、兩槽獨立抽、普通事件偏好加成、可重複雙卡、保存選擇、冪等、真Socket.IO控制權／版本交錯及精確舊provider相容。普通偏好加成仍沿原規則，只在無加成時四種各17.5%；不支援格鬥的宿主不入挑戰池。新比賽須所有在線可控制玩家的用戶端均宣告competitionVersion2；混用舊版時新賽事維持V1。這是遊戲能力欄位，沒有新增native payload。

實際瀏覽器640×360、640×320、852×393及2400×1080已檢查原作畫面比例、MP與腳部、搖桿及六個操作按鈕。按鈕最小44px；左搖桿斜向及右六鍵均以真實點擊／拖曳驗到原作input module位元，最後held清空。多指與失焦釋放另有元件測試；不將桌面滑鼠模擬稱為實體手機觸控驗收。原作16:9完整縮放，不裁切、不拉伸；長螢幕保留等比例產生的空間。

全Board隔離QA中，640／852雙卡可點，兩個真Socket.IO席位能同步選擇、依抽角順序控制、客端重整保留同場／角色。取消後兩端version12、currentPlayerIndex1、resolutionLock=false、activeFightingTournament=null、可繼續擲骰。起始身分、船員及已抽中的海格卡組是明標fixture，不把它當30%機率抽樣或正式帳號驗收。

matching Godot／QuickJS Android50及iOS50檢查通過；實際released V6 UMD產舊V1存檔，再以未變存檔writer序列化，由新Core／原生choice UI載入續玩。另有實際projector25項與compiled GDC choice GPU16項檢查。這證明舊格式可交給新讀取器；不能推論未更新的V1讀取器可讀新V2未選卡狀態。若新V2賽事已建立後才有舊版加入，須由支援版原操作者／接管主持完成，或先更新遊戲，不能重抽／假造勝負來跳過。

本機實際npm start及八個HTTP檢查通過，未設定DATABASE_URL，故不宣稱正式DB／私人帳號通過。更新套件identity路由須由發布端產生完整59程式的新manifest/catalog後再次驗；稀疏開發來源沿舊catalog所見503已保留，未弱化程式完整性檢查。

實體手機／私人帳號舊檔不冒稱已驗。先前Windows原作native預覽被blocked by policy拒絕，不重試／代跑；本輪瀏覽器QA是不同目的且不代表該項通過。

QA：D:/Codex_QA/board-foxy-sea30-mobilecontrols-20261130。保留每輪來源／失敗／證據，僅使用獨立實體快取，不連結玩家快取。LATTICE APIs本輪實際工具清單缺席，不假稱task／SQL／graph寫入成功。

## 封版與更新交付

Desktop source：Board 0a856efab1525f2bae3f6ac59db3068b6c68f728fadee060ec9a57787e68bd72；UMD 8889f5c0d8c63c5d54968e68fc228875355a8ba8af9722c570c759f2ac05d553；HTML a7973197c96194d60eabbefa5913dae027ccf7d8247f3dc04d004c3b4af74f9c；service e5b34e42320760c31c394464d7401b14bb073592b7b797b71fae3bb95a1b9ff8。最終Owned viewer build00e41d25e5e907cbc3c41b798442b886300624be4fd880baeeeacb3253c172c1，取代未發布96候選；原作engine-session及native訊息白名單／onceReady／真closed流程維持原樣。

驗收抓到舊active賽事保存4f91 provider identity，而新UI版本原會被viewer拒絕。最小修正在owned bootstrap僅接受完整正式4f91身分，且原作入口／完整SHA／五模組URL／實載翻譯與53角色資料須完全吻合；build script再強制七個非UI owned檔案與正式EDA fullSHA一致。保留已接受的舊request identity，ready／match result仍沿舊值通過既有嚴格比對；未知版本／變更引擎拒絕。十三項正負測試包含七項實建置拒絕檢查。沒有放寬native／nonce／勝負規則，不重簽手機程式。R2操控及幾何程式以逐byte逆向還原證明未變，原GUI證據可明確對應這一版。

手機程式仍是Android29／iOS30個完整PUBLIC targets，各僅四檔改變；iOS media index／三張圖／remap未改。原native72 baked base固定Android260f631b81bb4ac78764ecb60b25c7b857d2fd343a8297af145d04755cddaf67、iOS409cc7da909d0eaf00047a89e737aa2840d87eaa14b4d8778f23a66c47118466。後續候選seq3只更新遊戲內容，不能以新程式body雜湊重寫宿主base。

已安裝v072不必另裝APK／IPA或重新簽署。蘋果原有側載簽署期限仍適用。原作素材仍透過固定HTTPS匿名載入，網路需求與像素圖像未變；未完成53名角色HD重繪。

## 最終驗收補證

新V2全Board真原作AI對局Foxy／Katakuri自然打完，排名、實際iframe卸載、獎勵、繼續航程、下一位CPU擲骰／移動／一般木箱及下一輪均正常。另以真V6 writer產出的4f91舊pending存檔，對齊原房號／成員後通過正常manualSaveMatchesCurrentVoyage及loadManualGame；僅將四個起始控制旗標改CPU以自動對戰，不改原存檔檔案、provider、角色歷史、賽程或勝負。新00e41 viewer發ready／start／自然result皆保留舊4f91，Jinbei／Vivi自然完賽後真正排名、領獎／開素材寶箱及下一位擲骰4格正常。兩份獨立證據核對為22／23項通過；這些是瀏覽器QA iframe傳輸，不當成native宿主／手機真機驗收，也不能還原正在執行的引擎中間影格。

原正式native72 updater／transport的合法簽seq2→3候選，在隔離loopback fixture實際下載四個變更檔：Android8,307,081B、iOS8,299,885B，各三個冷程序，合計174項（113／61）通過，安裝／高水位／冷掛載／有效檔雜湊／舊原生base均吻合。只為QA將兩個下載URL映射loopback，原RSA3072、domain、完整29／30目標及驗章／完整性／掛載實碼不改。不是安裝在iPhone／Android OS的正常App，也不把synthetic sentinel當私人存檔。

手機移植端再將updater實際收到的boot.pck接回matching runtime，在其隔離userdata保留同份原V6 manual-save JSON；由真Core／native modal_command按鈕續玩，實際captured open request為舊4f91、Roger／Killer、local，通過sealed strict native request schema。取消時等待確切closed再回原回合。接頭屬測試transport，舊provider真引擎接受／自然結果則由上述R4獨立補證。前兩輪QA driver人數／layout時序錯誤保留，不當產品失敗或通過。

關鍵證據在QA的root-tests/FINAL_TEN_PROCESS.json、root-http/FINAL_HTTP_R2.json、root-gui/ROOT_GUI_SCOPE_REVIEW.json、ROOT_NATURAL_MATCH_REVIEW.json、ROOT_LEGACY_PROVIDER_GUI_READY.json、controls/PROVIDER_COMPAT_ALIAS_READY.json及mobile-v7/。實體手機、私人舊檔及實聽未驗。發布時仍需完整59程式runtime identity／新Windows遊戲包、host72兩signed通道及owned完整11檔同cohort公開讀回；不能只交接就稱已發布。
