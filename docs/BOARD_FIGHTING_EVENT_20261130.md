# 海盜競技賽／弗克西PK挑戰接入紀錄（R6，NOT_RELEASED）

日期：2026-11-30。此文件區分候選遊戲程式、已Live的backend／owned接頭、fixture UI／傳輸、舊版完整對局，以及尚未完成的新cohort／原生／更新驗收。R5文件全文與證據保留，不能用其舊圖／舊開場通過替代V6。

## 新需求與工作假設

新使用者要求「圖本身同畫風」「先競技賽樣子再抽格鬥或益智」。工作假設採用同原money卡畫風的競技卡＋開場／分類揭曉；optional澄清未收到回答，這是實作範圍判斷，不當成使用者明確批准，也不新增等批准的gate。益智仍未驗收而停用，當前分類池只有格鬥，先競技賽再揭曉格鬥，不提前展示抽角。

## 玩家流程與保存相容

原海格二選一卡外框／尺寸／翻牌／選取沿舊renderer，顯示中性trophy競技卡。選取後開場標題「海盜競技賽」，短句「全員到齊，揭曉本場賽事。」明確按「抽取賽事」才local揭曉「本場賽事：格鬥」，短句「接著依序抽角，對戰排名決定獎勵。」分類頁才顯示「益智賽事尚未開放。」；目前只有格鬥在合法分類池，不宣稱益智已接入。

新入口start帶briefingVersion:1，schema2保存briefingPending=true，autoDraft／matchReady／native open受gate阻擋，CPU也不提前抽角。local fightingPresentation依eventId顯示intro→reveal-category分類頁，不送假結果；source召集人以穩定commandId fighting-briefing:${eventId}與source.playerId送complete-briefing，authority確認canResume後清flag才原autoDraft。未opt-in舊start／無flag舊save沿原即時draft；取消清flag後仍原resuming／真closed／endTurn，不加timer、不動native API。

briefingPending可選且僅新start opt-in，仍schema2。pending時draft cursor0、未預抽角色／未CPU autoDraft，重整仍保持gate而可重看local intro。地方presentation step不假裝權威結果；只有canResume的source召集人完成command清flag，重送相同commandId冪等。開規則不送遊戲command、disabled／舊epoch控制不可點；沒有timer自動跳入對戰。cancel沿原清flag→resuming→真closed→原endTurn，不用逾時猜已關閉。

後續規則不變：crypto排／保存賽程和抽角順位，53人免費抽1、200貝里最多3重抽，不重自己的本場歷史或搶他人持有角色；確認整場固定，CPU自己的順位抽鎖、不付費重抽。2／3／4人單循環1／3／6場、勝3和1負0，同分比較同分群再並列。首名進化素材箱1、次+300、餘-200最低0，並列第一各箱、其他按所占名次均錢；取消不退重抽費。箱子只入原背包、自己航海回合自願消耗得普通進化材料，原重要展示點關回包，不另endTurn，不含特殊進化秘密素材。

原格鬥引擎仍負責physics／AI／輸入／勝負，航海錄做鎖角、version／nonce／雙端結果共識。Board route roomCode與authority matchRoomCode分開，native及存檔match.roomCode維持roomCode。one-report／晚到play guard、真closed gate與BGM focus僅在open ACK acquire／exactclosed release均保留，音訊驗證非人耳實聽。

## 同畫風素材與原生呈現

三張資源現行：trophy競技卡images/board/events/foxy_pk_card_v1.png 2628672B／49984b1d947190aa7dab212d76af883ffab7ca98dc9b2aa62e21d0e63f418c22；gloves格鬥揭曉images/board/events/foxy_pk_fighting_v1.png 2642449B／ec519e64795aa8575845089a410002d71538bb44733d0578e72fb9725943ffe2；chest2016083B／12273afc7703f1f20247f7cf85026749b1946369aadea71494458d13b1aa7cee。競技卡／揭曉卡以原money圖direct imagegen edit保留同畫風、框／木金屬／光線／透明輪廓，不只外框像；完整prompts與來源見art/COMPETITION_ART_V3_BUNDLE.json及兩份STYLE_PROMPT。舊cd0a／人物portrait僅歷史，不入V6 final；三圖是assets／CAS，新增program target為0。

COMPETITION_CARD_STYLE_V3_PROMPT.md記generic trophy edit；SAME_STYLE_FIGHTING_REVEAL_PROMPT.md記gloves分類卡，後者先前僅是generic候選，現在只作揭曉。兩者均保留原money frame／compass／teal gem／rope／wood-metal／amber lighting與同畫風中心still-life，raw有實際alpha，仍沿原輪廓mask。舊RGB／cd0a等初步紀錄按歷史保留，不套到目前3圖。

開場／分類使用installed原panel／row及按鈕素材，不新增frame。compiled實際modalGPU ui-v6-compiled/REPORT.json52／52，真UMD→mobile projector29／29；root已看intro640與category852，短文案、無scrollbar、footer44。這是GodotGPU／texture／啟用key fixture，非手機／正式CAS／權威briefing實戰。遊戲source集合29，加publisher native-media-index.json531B／0495118b…，host source union為Android29／iOS30；最終包體仍需獨立重算。

## 桌面與owned source seal

初版DESKTOP_BRIEFING_READY.json SHA73df351dce591437431c197a7f6b5a111813a9586ba74a363496024ac8ebf7ad：Board823c2e3cb076352aa0a1a8551034ee7051c680548332c138b1469260e48f211f、UMD4a3c8cc2a9dffbc0f379ca63e02155c002dd5cc05adacc9ddd8123c5e2a2755a、HTML83766f6757cfa6a5011338964a3afe4a19f152ea19cd12c6f4846f6be191afe4。Board只增fightingPresentation global、無新topfn，新增9 briefing cases，native API與schema2不改。

owned onceReady在central post加per-document readyPosted，一opening只送一次ready，新document／nonce重新允許；不抑制error／result，不變native whitelist或scene／physics／AI。READY_DEDUPE_FIX_READY a1e66f20…及HANDOFF記5 red duplicate-ready失敗保留、原26＋新5共31 PASS。bootstrap01c4efbc…／bundle4e6e1b9235a0d5d357c90dd68db0663e92e9138f1f81a03e8b09e04cc2d44dbe，viewerBuild4f91e9c7a305f2b73bd5836053fed88eafca8e9a38b0df2b8a3e58974d7e05a1，fresh provider one-piexel-zh-v1:fda4580ee88fae5c.74442613.2b07a7a1.4f91e9c7，root16descriptors已讀回。

root一次執行七個實際檔，FINAL_V6_ALL_SEVEN_NODE_TESTS_20261130.tap／process.json：107 tests／100PASS／7 retired-entry404SKIP／0FAIL。七檔是audio、briefing、engine-session、foxy、provider-patcher、socket.integration及board-fighting.test；R5六檔93／partial37不是此完整suite，舊結果不覆寫也不重標。

## 已Live的範圍與正式遊戲未發布

parent受控backend-only2cad4bf6556fa8fcb54d69aed0f07c4fd73e694b／deploy dep-dc6drv8jo6nc73dp0dv0，以及owned onceReady4d16981564e30e8504f2cc654e52722ef2906c02／dep-dc6e7k59el5s73dj9oi0已真Live／public18routes；證據在D:/Codex_QA/board-fighting-hosts-20261130/owned-glue-deploy/PUBLIC_READBACK.json及ready-once-fix/PUBLIC_READBACK.json。正式game catalog／config57、Android20／iOS25仍舊，這只是backend／viewer接頭部署，並非新競技卡玩法發布。

PUBLIC_READBACK兩份各18 routes，前版6236B／SHA6b1a2a9ce327cc7ba58919d343a5721f742ee0f069df063540fad38e973683d9，onceReady6236B／SHAaf4373ff35fe5162328b0f00814fa091fdff9403b0012d26d9e46c235687fce9。source READY自身publication=false與parent後續接頭部署不矛盾；不能把這兩筆owned glue Live叫作競技卡／新完整包已發布。Windows native preview政策拒絕仍保留未啟動、不換wrapper／重試／代跑。

## 手機V6遊戲程式封版

手機V6總READY已封MOBILE_FOXY_V6_READY_FOR_HOST_INTEGRATION_NOT_RELEASED：MOBILE_FOXY_V6_READY.json26777B／SHA0c11d38d307bd2517d7cbe5c8e6b731be50c0dd3eb2322fb522167444183653a，HANDOFF2157B／fcd05b3287f1a21638a506be2d73f5170892ae4be81cfb83d2eaeb0333b11441。Core632ff9cc614b6a48a30d2eb7f7b0759b38f578ef3f10e88f5ad85e5769a367d3，modal3243f52e…／GDCe703c9cc…、projectorb5efcf81…；Stage／Runtime／ModalBridge／JNI／choice bytes同V5，17新globals。Android raw及iOS真四GDC各31 focused matching QuickJS cleanPASS，compiled modalGPU52、真UMD projector29、獨立peer160／0bad；是源碼／原生組件／Socket及fixture驗證，不是手機原作整局／CAS／私人帳號。

root MOBILE_V6_ROOT_INTAKE_VERIFIED.json實讀70 descriptors及全部Android29／iOS30 source body並canonical重算相符；70檔案descriptors與31＋31功能checks不可混算。source base Android260f631b81bb4ac78764ecb60b25c7b857d2fd343a8297af145d04755cddaf67／iOS409cc7da909d0eaf00047a89e737aa2840d87eaa14b4d8778f23a66c47118466；完整union含publisher native-media-index.json531B／0495118b…，仍是source集合，不是最終APK／IPA包體驗收。

compiled modalGPU52／52、projector29／29只證原素材及fixture rendering／source controls；root已看原panel／row／短句／無scrollbar／44footer，不能代替真native media CAS／手機觸控／權威新briefing整局。V6總READY已納精確產品／兩平台各31 matchingQJS／source union與四GDC-remaps；root70 descriptors及actual source bodies驗證另列，原生新cohort完整包與全流程不可由此推定。

## 過往實戰與剩餘門檻

先前本機／viewer三方／Board LAN29衍生檢查、音訊sink6與labels HUD、MobileV5及三平台完整V5包／舊art驗收各按原hash保留；V6新增intro／三圖後必須新cohort重包，不當成V6新流程已驗。Androidrun10自然CPU對局／同PID關閉返回收據已完整，非新V6Board整局或私人舊檔；Windows same-window preview automatic-review policy block未啟動且未重試／代跑。未實體iPhone／Android或私人舊檔驗收；53人HD戰鬥動畫未完成。

歷史本機BC083 hody→三次重抽扣600→shanks／franky真兩局→首箱次300→closed→原endTurn→pierced_flag展示回包；Board74343／c352 LAN R2 routeQAFXR2／viewerV4GEM7、mr1／sanji真WebRTC兩局→雙端closed→prime_vivre_card開箱／guest重整29衍生checks、labelsHUD4訊息無result與音訊sink均依原source hash保留。它們沒有跑新V6 briefing／3圖，不借用成新UI完整對局驗收。

V6總READY已封，root新intro GUI已核，仍需新cohort重包、原生真terminal與相同host的activeoverride、三圖verified CAS、最終包體canonical base、前版覆蓋保帳號／舊檔與後續game-only更新、正式catalog／通道／公告收據。不增加藝術approval或其他任意門檻；UI工作假設不阻擋授權範圍內完成。

## 合併、攻略與保留

publisher合併注意：這份feature來源與DEV前綴仍以cf296d000335490ce397eecd39ec6cef9cbf31a8為基底；parent isolated backend main已在4d169另追加DEV紀錄。只merge本輪append／保留main最近backend紀錄，不能用feature的整份DEV全文覆蓋main。QA另存FOXY_DEV_R6_APPEND_ONLY.md供定向合併。

此來源五docs和QA交接之外不改runtime／正式pointer。攻略新玩法等正式發布收據才說已上線，特殊進化仍只大概區域；53HD未做完、不將像素放大當重畫。清理0刪，保留R5完整文件／交接／snapshot與舊圖／V5包／失敗證據，不碰玩家快取、不建硬連結。LATTICE API未提供，不宣稱持久task／SQL／Graphify成功。


## R6最終桌面GUI／HTML及原生分層收據

desktop另加入images/board/events/foxy_competition_panel_v1.png2640952B／7d549004421f8262be07bb3291ed3abb61d65dd28ac66fdca6eaae878977f320，是installed native mobile-panel-v013.png原bytes的desktop-only共用skin，不是第4張新AI圖。native仍3張PNG／media index531B／0495118b…與A29-I30／260f-409c source bases不動；Windowsasset6596／9CAS／59是publisher候選核算，不是正式catalog變更。

FINAL_DESKTOP_GUI_R4_READY.json3836B／ab4754a007aa91efb6e618599297e15f72e9213a9cd8822be3ee86244a371260列最終4source／9evidence：HTML971925B／6afa403d591d8de3a6ef513efd244dbbbaed552e7c3a94bf0dac5f536c77ce29。root實看最終原skin無empty slots／斷框／不透明矩形，卡圖完整；640卡185.2h在185.2parent內，兩controls44且inside。852×393為requested viewport、DOM實際innerHeight394依raw記，不假稱exact393。R3同Board／UMD自然點已完成card→intro→category→complete→規則展開／收起→免費霍迪（1200不變、0重抽）→cancel→原QA船長二可擲骰；R4只有CSS image/grid fit，未重打整場。起始狀態／iframe是QA fixture，此UI run沒有開原作戰鬥。

R1烘焙empty slots／R2切片斷邊／R3在640錨裁切均保留failedvisual，不當final；ASIDE測試面板吞click由elementFromPoint確認，是QA遮擋非產品故障。COMPETITION_V6_QA_HARNESS_DIFF.json記複製新server只加可點的隱藏測試面板控制，舊腳本／RUN不動，最後自然點無forceclick；tabs14／15已關且viewport reset。

Android native run10已完整：ANDROID_RUNTIME_RUN10_ORIGINAL_CPU_PASS.json10710B／76c0ef9c736ced6547052381dfdd00a4b94823ca614fe26c7c32374c7237a5e6，same已裝QA842f0509…APK／PID／Activity，唯一ready4f91→cpuVsCpu luffy／zoro rain-dinners→84.123s自然winnerSide1索隆→user-close／binding{}／原Godot恢復、emulator正常關閉，無input／winner注入。這是真native原作一場，不是新V6Board整局／排名結算／私人save／PVP／6595asset驗收；不拿API result借稱完整Board已驗。

最終新HTML6afa覆蓋初版837／c43／827的visual版本，Board823c／UMD4a3c／Core632ff／owned4f91 frozen不變；107七檔suite依其原受驗版本留存，不宣稱CSS後重跑。V5完整包／舊圖仍是歷史，新V6cohort／實際包體base／activeoverride／三圖nativeCAS／舊檔game-only更新／正式catalog通道仍待publisher收據。Windows policy未重試／代跑；iOSsim runnerarch compile前失敗不稱UIKit／手機PASS。

正式main接收以MAIN_DOCUMENTS_INTAKE_R6.json：五docs target精確path／bytes／SHA，DEV另append-only payload且禁止feature全文蓋main4d169新增backend紀錄；QA交接／snapshot／READY僅provenance，不成額外main檔。本R6同批seal，不再另立R7迭代；尚未新玩法發布，53HD及私人實機邊界維持。
