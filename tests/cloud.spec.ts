import { test, expect, type Page } from "@playwright/test";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { readFileSync } from "node:fs";
const clientId = "123456-src-test.apps.googleusercontent.com";
test("未設定用戶端時不連線 Google，說明頁可以使用", async ({ page: p }) => {
  let google = 0;
  await p.route("**/src-config.json", (r) =>
    r.fulfill({ json: { googleClientId: "" } }),
  );
  await p.route("https://**/*", (r) => {
    google++;
    return r.abort();
  });
  await p.goto("/");
  await p.getByLabel("管理雲端備份").click();
  await expect(p.getByText("尚未啟用")).toBeVisible();
  await expect(p.getByRole("button", { name: "匯入專案" })).toBeEnabled();
  expect(google).toBe(0);
  await p.goto("/privacy.html");
  await expect(
    p.getByRole("heading", { name: "Google 登入與備份" }),
  ).toBeVisible();
});
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click({ timeout: 4000 });
const sdk = `
 let config;
 window.google={accounts:{
  id:{
   initialize(c){config=c},
   disableAutoSelect(){},
   renderButton(parent){
    const b=document.createElement("button")
    b.textContent="測試身分登入"
    b.onclick=async()=>{
     const token=await (await fetch('/fixture-sign?nonce='+config.nonce)).text()
     config.callback({credential:token})
    }
    parent.append(b)
   }
  },
  oauth2:{
   revoke(t,cb){cb({successful:t==='test-memory-only'})},
   initTokenClient(c){return {requestAccessToken(){
    if(c.scope!=='openid https://www.googleapis.com/auth/drive.file'||c.include_granted_scopes!==false||c.login_hint!=='student-test')throw Error()
    if('SCENARIO'==='cancelled')return c.error_callback({type:'popup_closed'})
    if('SCENARIO'==='deny')return c.callback({error:'access_denied'})
    c.callback({access_token:'test-memory-only',expires_in:3600,scope:c.scope})
   }}}
  }
 }}`;
async function setup(p: Page, scenario = "ok") {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const publicJwk = { ...(await exportJWK(publicKey)), kid: "test" };
  const state = {
    requests: [] as string[],
    body: "",
    file: "",
    sdk: 0,
    google: 0,
    list: 0,
  };
  await p.route("**/*", async (r) => {
    const request = r.request(),
      u = new URL(request.url()),
      path = u.pathname;
    if (u.hostname === "127.0.0.1") {
      if (path === "/src-config.json")
        return r.fulfill({ json: { googleClientId: clientId } });
      if (path === "/fixture-sign") {
        const token = await new SignJWT({
          email: "student@example.invalid",
          email_verified: true,
          nonce: u.searchParams.get("nonce"),
        })
          .setProtectedHeader({ alg: "RS256", kid: "test" })
          .setIssuedAt()
          .setSubject("student-test")
          .setExpirationTime("1h")
          .setAudience(scenario === "wrongAudience" ? "other" : clientId)
          .setIssuer("https://accounts.google.com")
          .sign(privateKey);
        return r.fulfill({ body: token });
      }
      if (path === "/") {
        const csp = readFileSync("netlify.toml", "utf8").match(
          /Content-Security-Policy = "([^"]+)"/,
        )![1];
        return r.fulfill({
          path: "dist/index.html",
          headers: { "Content-Security-Policy": csp },
        });
      }
      return r.continue();
    }
    state.google++;
    if (path === "/gsi/client") {
      state.sdk++;
      return r.fulfill({
        contentType: "text/javascript",
        body: sdk.replaceAll("SCENARIO", scenario),
      });
    }
    if (path === "/oauth2/v3/certs")
      return r.fulfill({ json: { keys: [publicJwk] } });
    if (request.headers().authorization !== "Bearer test-memory-only")
      return r.fulfill({ status: 401 });
    if (path === "/v1/userinfo")
      return r.fulfill({
        json: { sub: scenario === "mismatch" ? "different" : "student-test" },
      });
    state.requests.push(request.method() + " " + path);
    if (u.hostname === "docs.googleapis.com" && path === "/v1/documents") {
      return r.fulfill({ json: { documentId: "test_doc" } });
    }
    if (
      u.hostname === "docs.googleapis.com" &&
      path === "/v1/documents/test_doc:batchUpdate"
    ) {
      state.body = request.postData() || "";
      if (scenario === "incomplete") return r.fulfill({ status: 500 });
      return r.fulfill({ json: { documentId: "test_doc" } });
    }
    if (u.hostname === "sheets.googleapis.com" && path === "/v4/spreadsheets") {
      state.body = request.postData() || "";
      if (scenario === "disabled")
        return r.fulfill({
          status: 403,
          json: { error: { details: [{ reason: "SERVICE_DISABLED" }] } },
        });
      return r.fulfill({ json: { spreadsheetId: "test_sheet" } });
    }
    if (path === "/upload/drive/v3/files" && request.method() === "POST") {
      expect(u.searchParams.get("uploadType")).toBe("resumable");
      const data = request.postDataJSON();
      expect(data.appProperties.srcFormat).toBe("research-v2");
      state.file = data.name;
      if (scenario === "quota") return r.fulfill({ status: 403 });
      return r.fulfill({
        status: 200,
        headers: {
          Location:
            "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=test",
          "access-control-expose-headers": "Location",
        },
      });
    }
    if (path === "/upload/drive/v3/files" && request.method() === "PUT") {
      state.body = request.postData() || "";
      return r.fulfill({ json: { id: "backup_test" } });
    }
    if (path === "/drive/v3/files") {
      expect(u.searchParams.get("q")).toContain("trashed = false");
      expect(u.searchParams.get("q")).toContain("key='srcFormat'");
      state.list++;
      if (scenario === "expired") return r.fulfill({ status: 401 });
      if (scenario === "late")
        await new Promise((resolve) => setTimeout(resolve, 400));
      return r.fulfill({
        json: {
          files: [
            {
              id: "backup_test",
              name: state.file || "測試專案備份.json",
              size: scenario === "oversized" ? "10000001" : "750",
              modifiedTime: "2026-12-15T11:55:00Z",
            },
          ],
        },
      });
    }
    if (
      path === "/drive/v3/files/backup_test" &&
      u.searchParams.get("alt") === "media"
    )
      return r.fulfill({
        body: scenario === "corrupt" ? "{}" : state.body,
        contentType: "application/json",
      });
    return r.abort();
  });
  await p.goto("/");
  await p.getByRole("button", { name: /校園鋪面/ }).click();
  await expect(p.getByText("已儲存於本機")).toBeVisible();
  await click(p, "管理雲端備份");
  await expect(p.getByText("載入 Google 登入")).toBeVisible();
  expect(state.google).toBe(0);
  await click(p, "載入 Google 登入");
  await click(p, "測試身分登入");
  if (scenario === "wrongAudience") return state;
  await expect(p.getByText("student@example.invalid")).toBeVisible();
  expect(state.requests).toEqual([]);
  await click(p, "連結 Google Drive");
  return state;
}
test("登入與授權分開，確認前沒有寫入，還原新增副本", async ({
  page: p,
}, info) => {
  const state = await setup(p);
  await expect(p.getByText("已連結 Drive")).toBeVisible();
  await p.screenshot({ path: info.outputPath("cloud-demo.png") });
  await click(p, "預覽備份");
  await click(p, "取消");
  expect(state.requests).toEqual([]);
  await click(p, "預覽備份");
  await click(p, "確認備份");
  await expect(p.getByRole("status")).toContainText("已建立新備份");
  expect(state.requests).toEqual([
    "POST /upload/drive/v3/files",
    "PUT /upload/drive/v3/files",
  ]);
  expect(state.body).not.toContain("test-memory-only");
  expect(state.body).not.toContain("example.invalid");
  expect(JSON.parse(state.body).title).toContain("校園鋪面");
  await click(p, "查看雲端備份");
  await click(p, "預覽還原");
  await click(p, "匯入為副本");
  await expect(p.locator("main h1")).toContainText("（匯入）");
  await click(p, "管理雲端備份");
  await expect(p.locator(".projectOpen")).toHaveCount(2);
  await click(p, "撤銷 Google 授權");
  await click(p, "確認撤銷");
  await expect(p.getByRole("status")).toContainText("已撤銷");
  await expect(p.getByText("student@example.invalid")).toHaveCount(0);
  expect(state.sdk).toBe(1);
});
for (const [s, expected] of [
  ["mismatch", "不一致"],
  ["deny", "未取得"],
  ["cancelled", "已取消"],
  ["wrongAudience", "無法驗證"],
] as const) {
  test("驗證或授權失敗不接觸 Drive " + s, async ({ page: p }) => {
    const state = await setup(p, s);
    await expect(p.getByRole("alert")).toContainText(expected);
    expect(state.requests).toHaveLength(0);
    await expect(p.locator(".projectOpen")).toHaveCount(1);
  });
}
test("存取權過期時要求重新連結", async ({ page: p }) => {
  await setup(p, "expired");
  await click(p, "查看雲端備份");
  await expect(p.getByRole("alert")).toContainText("到期");
  await expect(p.getByText("連結 Google Drive")).toBeVisible();
});
for (const s of ["oversized", "corrupt"]) {
  test("保留原稿並拒絕異常備份 " + s, async ({ page: p }) => {
    await setup(p, s);
    await click(p, "查看雲端備份");
    await click(p, "預覽還原");
    await expect(p.getByRole("alert")).toContainText("10 MB");
    await expect(p.locator(".projectOpen")).toHaveCount(1);
  });
}
test("拒絕寫入時不傳送專案內容", async ({ page: p }) => {
  const state = await setup(p, "quota");
  await click(p, "預覽備份");
  await click(p, "確認備份");
  await expect(p.getByRole("alert")).toContainText("容量");
  expect(state.body).toBe("");
});
test("登出後清除清單，晚到的回應不殘留", async ({ page: p }) => {
  const state = await setup(p, "late");
  await click(p, "查看雲端備份");
  await expect.poll(() => state.list).toBe(1);
  await click(p, "登出 SRC");
  await expect(p.getByRole("status")).toContainText("已登出");
  await expect(p.getByText("student@example.invalid")).toHaveCount(0);
  await expect(p.getByText("測試專案備份.json")).toHaveCount(0);
  await p.reload();
  await click(p, "管理雲端備份");
  await expect(p.getByText("載入 Google 登入")).toBeVisible();
  expect(state.sdk).toBe(1);
});
test("手機上檢查備份時不溢出，暫存模式退出雲端", async ({ page: p }, info) => {
  await setup(p);
  await p.setViewportSize({ width: 390, height: 844 });
  await click(p, "查看雲端備份");
  await expect(p.getByText("測試專案備份.json")).toBeVisible();
  await p.screenshot({
    path: info.outputPath("cloud-mobile-demo.png"),
    fullPage: true,
  });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await click(p, "本機模式");
  await click(p, "切換到暫存模式");
  await expect(p.getByLabel("管理雲端備份")).toHaveCount(0);
  await click(p, "開啟導覽");
  await click(p, "匯入與備份");
  await expect(p.getByText(/暫存模式不連結/)).toBeVisible();
});
for (const format of ["Docs", "Sheets"] as const) {
  test(
    "匯出 " + format + " 須預覽及確認，僅寫入所選欄位",
    async ({ page: p }, info) => {
      const state = await setup(p);
      await p.getByRole("button", { name: "Google " + format }).click();
      await p.getByRole("checkbox", { name: /研究問題/ }).check();
      await click(p, "預覽匯出");
      await expect(p.getByRole("dialog")).toContainText("相近日照");
      await click(p, "返回");
      expect(state.requests).toEqual([]);
      await click(p, "預覽匯出");
      await p.screenshot({
        path: info.outputPath("export-" + format + ".png"),
      });
      await click(p, "建立 Google " + format);
      await expect(p.getByRole("status").getByRole("link")).toHaveAttribute(
        "href",
        format === "Docs"
          ? "https://docs.google.com/document/d/test_doc/edit"
          : "https://docs.google.com/spreadsheets/d/test_sheet/edit",
      );
      expect(state.body).toContain("相近日照");
      expect(state.body).not.toMatch(
        /example.invalid|test-memory-only|f\.question|sample/,
      );
      expect(state.requests).toEqual(
        format === "Docs"
          ? ["POST /v1/documents", "POST /v1/documents/test_doc:batchUpdate"]
          : ["POST /v4/spreadsheets"],
      );
    },
  );
}
test("寫入中斷提示檢查已建立的文件", async ({ page: p }) => {
  await setup(p, "incomplete");
  await p.getByRole("checkbox", { name: /研究問題/ }).check();
  await click(p, "預覽匯出");
  await click(p, "建立 Google Docs");
  await expect(p.getByRole("alert")).toContainText("已建立文件");
  await expect(p.locator(".projectOpen")).toHaveCount(1);
});
test("未啟用 Sheets API 時顯示管理員提示", async ({ page: p }) => {
  await setup(p, "disabled");
  await p.getByRole("button", { name: /Google Sheets/ }).click();
  await p.getByRole("checkbox", { name: /研究問題/ }).check();
  await click(p, "預覽匯出");
  await click(p, "建立 Google Sheets");
  await expect(p.getByRole("alert")).toContainText("啟用 Google Sheets API");
});
test("實際設定在按下登入前不傳資料，免登入可下載 TXT 和 CSV", async ({
  page: p,
}) => {
  let count = 0;
  await p.route("https://**/*", (r) => {
    count++;
    return r.abort();
  });
  await p.goto("/");
  await p.getByRole("button", { name: /校園鋪面/ }).click();
  await click(p, "管理雲端備份");
  await expect(p.getByText("載入 Google 登入")).toBeVisible();
  await p.getByRole("checkbox", { name: /研究問題/ }).check();
  for (const format of ["Docs", "Sheets"]) {
    await p.getByRole("button", { name: "Google " + format }).click();
    await click(p, "預覽匯出");
    const wait = p.waitForEvent("download");
    await click(p, format === "Docs" ? "下載文字檔" : "研究問題 CSV");
    const download = await wait;
    expect(readFileSync(await download.path(), "utf8")).toContain("相近日照");
    await click(p, "返回");
  }
  expect(count).toEqual(0);
});
