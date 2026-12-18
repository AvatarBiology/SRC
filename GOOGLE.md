# SRC 2.2 Google 登入、備份與研究紀錄匯出

## 現在可以使用的範圍

2.2 提供網頁版 Google 身分確認、Google Drive 手動備份與還原，並可將選定資料匯出為 Google 文件或試算表。登入只在分頁中有效，不建立伺服器帳號或授予任何後端權限。一般模式的本機專案由同一瀏覽器共用，登入或登出都不會把專案自動歸戶。單檔版與暫存模式提供本機 JSON 匯入、匯出。

public/src-config.json 已設定 SRC 公開用戶端 ID，無須另填環境變數。登入按鈕已在 http://localhost:5173 測試載入。要重複此檢查，先關閉使用 5173 的預覽站，再執行 node tests/check-login.mjs。檢查會載入 Google 官方元件，停在選擇帳號之前。帳號同意、實際備份和雲端寫入仍需由使用者在已核准的帳號中驗收。

## 核對三項服務

在同一 Google Cloud 專案檢查 [Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com)、[Docs API](https://console.cloud.google.com/apis/library/docs.googleapis.com)、[Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com)。登入畫面出現不代表三個 API 都已開啟。三項功能共用逐檔授權 drive.file，不要求讀取整個雲端硬碟。

## 匯出驗收

1. 先用「校園鋪面」範例。從匯入與備份登入，連結 Drive，再勾選研究問題。沒有填寫的項目無法勾選。
2. 選擇 Google Docs，預覽分節內容並確認帳號，按「建立 Google Docs」。成功後開啟新檔，核對標題和內容。文件建立與內容寫入為兩個步驟，若第二步中斷，請先到 Drive 檢查是否留下空白檔案。
3. 輸入一筆日誌後，改選 Google Sheets，勾選研究問題與日誌，預覽並建立。核對分頁、欄名及文字內容。測量數值使用分析詮釋中的統計練習數列，會寫成數字。
4. 每次匯出建立一份新檔，不覆寫或分享。單次 API 請求內容限制為 2 MB，包含格式資訊。若超過限制，請減少勾選項目，或下載本機 TXT 或 CSV。匯出結果不作為投稿合規保證。

## 啟用前準備

1. 由管理 SRC 的網站或學校管理員在 [Google Cloud Console](https://console.cloud.google.com/) 選擇專用專案，啟用 Google Drive API。在 Google Auth Platform 核對品牌、受眾、支援信箱、聯絡方式和需要的資料權限。測試階段只使用獲准的測試帳號。校內限定的應用可依學校組織政策規劃受眾。
2. 建立或選擇「網頁應用程式」類型的 OAuth 2.0 用戶端。在「已授權的 JavaScript 來源」登記實際使用的完整來源，包括通訊協定與非預設連接埠，不含路徑。例如本機測試使用 `http://localhost:5173`，若換埠須同步更新。發布前建議使用固定的預覽站 HTTPS 來源。只有確定新版要使用原站時，才加入 `https://avatarbiology-src.netlify.app`。這個版本沒有自訂後端 callback 網址，採 Google 官方按鈕及彈出視窗。
3. 檢查公開首頁、資料使用說明、網域控制權、正式驗證需求及校方管理員第三方應用存取設定。網站內含 `/privacy.html`，管理員應在對外上線前依實際單位補上聯絡方式、託管服務與保存政策。若學校未開放使用，學生可維持本機模式。
4. 使用公開的網頁用戶端 ID，格式類似「數字-識別碼.apps.googleusercontent.com」。請勿提供或填入 Client Secret、密碼、API 金鑰、服務帳戶私鑰或使用者權杖。

## 設定擇一即可

| 方式 | 設定與生效時間 |
|---|---|
| 本機開發 | 將 .env.example 複製為 .env.local，填入 VITE_GOOGLE_CLIENT_ID 後重啟 npm run dev。 |
| Netlify 建置 | 設定 VITE_GOOGLE_CLIENT_ID 為建置可讀取的環境變數，重新建置與部署。 |
| 靜態網站 | 在 public/src-config.json 的 googleClientId 填入公開值後建置。若直接維護已建置的站點，可更新 dist/src-config.json 後發布，下一次建置會重新生成該檔。 |

執行期的 src-config.json 非空設定優先於建置值，請保留該檔。僅使用一種設定以避免混淆。用戶端 ID 本身會出現在瀏覽器，請在 Google 控制台限制授權來源。若想關閉功能，清空兩處設定後重新部署，必要時另在 Google 管理介面撤銷授權。網站根目錄需要有 index.html、assets、privacy.html 和 src-config.json。

## 第一次驗收

1. 在已登記的網址開啟「匯入與備份」。先建立不含個資的範例。點選「載入 Google 登入」後再透過 Google 按鈕登入。確認此時還沒有 Drive 檔案。
2. 選擇「連結 Google Drive」，允許存取該應用建立或使用者明確授權的檔案。測試取消和拒絕時本機功能是否保持可用。如授權帳號與先前登入帳號不同，系統會拒絕連結。
3. 選擇本機專案，按「預覽備份」。確認電子郵件、檔名和筆記數量，再按「確認備份」。在自己的「我的雲端硬碟」查看帶 UTC 日期的 JSON 檔。修改範例並再備份一次，應保留兩個不同的檔案。
4. 在第二個瀏覽器以同一帳號、同一 Google Cloud 應用登入，點「查看雲端備份」。選定一筆後點「預覽還原」，核對資料，再「匯入為副本」。確認本機儲存完成後，檢查原文獻、日誌和證據連結。
5. 登出並切換帳號，確認不再顯示上一個帳號的雲端清單。測試撤銷授權後再連結。刪除範例時，本機及 Drive 的檔案須分開管理。登出 SRC 不會登出整個 Google 帳號。
6. 上線前另以獲准的校園測試帳號驗收。未滿 18 歲的校園帳號若看見第三方應用限制，請由管理員決定是否開放。

## 資料與維護邊界

- Google Identity Services 在學生要求後才載入。網頁在瀏覽器用 Google 公開金鑰驗證簽章、接收對象、發行者、隨機識別碼及時效。Drive 另要求 openid 和 drive.file，透過 Google UserInfo 的 sub 對照登入帳號。未來如加入教師權限、班級或後端資料庫，必須另由受信任的伺服器獨立驗證身分。
- 登入與 Drive 權杖只保留在分頁記憶體。重新整理後需再登入，權杖到期需手動重新連結。獨立 JSON 備份沿用 2.0 格式，不含應用授權憑證，內容未額外加密。登入不會上傳研究內容，備份須由學生逐次確認。
- 查詢僅列出目前帳號擁有、未丟進垃圾桶且具有本應用程式標記的備份。手動放到 Drive 的舊 JSON 不會列入清單，可先下載再以本機匯入。切換 Cloud 專案可能失去先前應用專屬標記的可見性。畢業或帳號停用前請先下載可攜副本。
- 上傳使用 Drive 的可續傳介面，單次上傳，未實作背景重試或自動合併。連線在最後一刻中斷時，請先檢查雲端清單，以免重複備份。登出或離開頁面會中止待處理請求，無法收回 Google 已接收的資料。
- 若 Google 按鈕無法顯示，核對網域、埠號、OAuth 受眾和瀏覽器限制。Netlify 設定檔已包含 CSP 和彈窗標頭。其他主機須確認提供相同的部署標頭。
- 完整本機驗證指令為 npm test、npm run build、npm run e2e。tests/cloud.spec.ts 使用隔離的簽章、Google 元件與 Drive 模擬回應。模擬結果不代表真實 Google 審核、帳號權限、瀏覽器彈窗或雲端寫入已通過驗收。

## 官方依據

- [Google Identity Services](https://developers.google.com/identity/gsi/web/guides/overview)
- [Drive 授權範圍與逐檔授權](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [校園帳號第三方應用程式管理](https://support.google.com/edu/classroom/answer/15163043?hl=zh-Hant)
- [使用者操作與短期權杖](https://developers.google.com/identity/oauth2/web/guides/use-token-model)
- [OAuth 上線與驗證政策](https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance)
- [Google 登入網站設定](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
- [Drive 上傳方式](https://developers.google.com/workspace/drive/api/guides/manage-uploads?hl=en)
- [Google 文件建立與授權範圍](https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/create)
- [Google 試算表建立與授權範圍](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/create)
