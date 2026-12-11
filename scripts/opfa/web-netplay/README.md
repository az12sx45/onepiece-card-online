# OPFA 瀏覽器連線版本

兩位玩家各自執行 Ikemen。RTC 的可靠有序資料通道承載原引擎雙方的設定、隨機種子及輸入。角色的 CNS、CMD、AIR 與判定交由引擎執行。觀戰連線只接收遊戲畫布，沒有出招或回報勝負的權限。

本次使用 mathmati/fiiight 來源 9e4b23c1d49638a631d62bca279137704843edcb 下的 engine 目錄，以及 Go 1.24.7。將 netplay.patch 套至此目錄，把 voyage_link_js.go 放入 src；在模組根目錄以 GOOS=js、GOARCH=wasm、CGO_ENABLED=0、GOEXPERIMENT=arenas 執行 `go build -p 3 -trimpath -o ikemen-netplay.wasm ./src`。原引擎及畫布代碼依上游 LICENCE.txt 提供。prepare-hooks.py 從已驗證的離線 Quick VS 疊加包產出 match-netplay.zip，保留原 game() 開賽同步。

桌面和手機遊戲包必須使用 installed-content.json 中相同的引擎版本與名冊。執行期資產 SHA、使用者原安裝檔及發布器逐物件讀回由發布流程核對；本目錄沒有簽署金鑰。
