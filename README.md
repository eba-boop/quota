# 额度看板（静态版）

一个 HTML 文件，打开就能看各家平台的余额。**不需要服务器、不需要数据库、不需要定时任务**。

## 为什么改成这样

原方案（Cloudflare Worker）部署成功了，但 `workers.dev` 这个域名在国内网络被阻断（DNS 被污染到无关网段），电脑和手机都打不开。

改静态版的原因，是我实测发现两件事：

1. **DeepSeek 和 Kimi 的余额接口允许浏览器跨域调用**
   ```
   DeepSeek  access-control-allow-methods: GET
             access-control-allow-origin: <回显请求方域名>   ✅
   Kimi      access-control-allow-origin: <回显请求方域名>   ✅
   ```
   既然浏览器能直接拿到数据，就不需要服务器替你转发。

2. **`github.io` 在国内可达**（实测真实站点返回 200），而 `workers.dev` / `pages.dev` / `vercel.app` 都不通。

所以：纯静态托管在 GitHub Pages，页面直接用你的 Key 调接口。

## 它做什么

- 打开页面自动拉取 **5 家**平台的余额，算合计：DeepSeek、Kimi、智谱、阶跃星辰、OpenRouter
- **智谱会同时拉两条线**：现金/赠金/代金券余额，以及套餐用量窗口（5 小时 / 每周）的剩余百分比 + 重置时间
- **OpenRouter 是美元计价**，汇总时按你设定的汇率折算成人民币，页面上会标注用的汇率
- 卡片显示每个账户的充值余额 / 赠金 / 可用余额，带状态徽章
- 手动录入没有公开接口的平台（硅基流动、百度千帆、阿里云百炼、火山方舟、超算互联网、WorkBuddy、华为云码道、MiniMax、Qoder、TRAE），弹窗里有平台快捷芯片，点一下就填好名称和单位
- 到期前 7 天变黄提醒
- 导出 / 导入备份（换手机时用）
- 手机可「添加到主屏幕」，像 App 一样打开

## 数据与安全

- **API Key 只存在你自己手机的浏览器 localStorage 里**，不上传任何服务器、不进代码、不进 Git
- 页面调接口是浏览器直连 `api.deepseek.com` / `api.moonshot.cn`，中间没有第三方
- 页面代码只读余额（`GET`），不发起任何扣费或写操作
- 建议专门为这个看板新建一把 Key，将来想停就在平台后台吊销，不影响你其他地方

## 各平台现状（2026-12-17 实测）

| 平台 | 自动抓取 | 说明 |
|---|---|---|
| DeepSeek 官方 | ✅ | `GET /user/balance`，返回充值 / 赠金 / 总额。接口不提供赠金到期日 |
| Kimi（Moonshot） | ✅ | `GET /v1/users/me/balance`，返回可用 / 现金 / 代金券 |
| 智谱 BigModel | ✅ | 两条线：`GET /api/paas/v4/users/me/balance`（需 WebCrypto 现算 JWT，返回现金/赠金/代金券）+ `GET /api/monitor/usage/quota/limit`（套餐窗口剩余百分比，鉴权不带 Bearer）。Key 格式是 `id.secret`，不是 `sk-` 开头 |
| 阶跃星辰 StepFun | ✅ | `GET /v1/accounts`，返回 `balance`（可用）/ `total_cash_balance`（累计充值）/ `total_voucher_balance`（累计赠送）。注意后两个是累计值，不等同于可用余额，不参与合计 |
| OpenRouter | ✅ | `GET /api/v1/credits`，剩余 = `total_credits - total_usage`。美元计价，汇总按可配置汇率折算 |
| 硅基流动 | ❌ 已停用 | 官方 2026-08-14 停用 `GET /v1/user/info`，实测 HTTP 410 + code 20092，目前无替代接口。请到 `cloud.siliconflow.cn` 查看后用手动添加录入 |
| 百度千帆 | ❌ 手动 | 无余额接口（`/v2/charge/balance` 返回 404），只有用量统计 |
| 阿里云百炼 | ❌ 手动 | `QueryAccountBalance` 存在，但要 RAM AK/SK 做 RPC 签名，API Key 打不通（返回 `MissingTimestamp`） |
| 火山方舟 | ❌ 手动 | `QueryBalanceAcct` 存在，但要 AK/SK 做 V4 签名，Ark Key 返回 `InvalidAuthorization` |
| **华为云码道** | ❌ 手动 | 积分接口 `snap-access.cn-north-4.myhuaweicloud.com/snap-manager/v1/statistics/plugin` 存在，但要有两点同时满足才能用：① 华为云 AK/SK + STS token 做 **SDK-HMAC-SHA256 签名**（只带 x-auth-token 会被 APIG 拒）② 该域名**不返回任何 CORS 头**，浏览器直连必被拦。所以纯前端方案做不到 |
| 超算互联网 / WorkBuddy / MiniMax / Qoder / TRAE | ❌ 手动 | 无公开余额接口（MiniMax 各路径均 404），全部手动录入 |

> **为什么这几家不能「登录一次就一直自动」**
>
> 浏览器有硬性规定（同源策略 + CORS）：一方网站**不能**带着另一方网站的 Cookie 发请求。平台的登录态是 HttpOnly Session Cookie，JS 根本读不到，就算读到了，跨域请求也会被浏览器拦下。
>
> 要在网页里「替你登录各平台再抓数据」，必须有一个**服务端**做代理 —— 但你不接受 VPS，Cloudflare Worker 又不可达。所以这几家只能手动录入，页面里做了 6 个平台快捷芯片来把录入成本降到最低（点一下 → 只填金额和到期日）。

## 部署：GitHub Pages

1. 注册 / 登录 https://github.com
2. 右上角 **+** → **New repository**
   - Repository name 填 `quota`
   - 选 **Public**（Pages 免费版需要公开仓库）
   - 勾 **Add a README file**
   - **Create repository**
3. 进仓库 → **Add file** → **Upload files** → 把 `index.html` 拖进去 → **Commit changes**
4. 仓库 → **Settings** → 左侧 **Pages**
   - Source 选 **Deploy from a branch**
   - Branch 选 **main**，目录选 **/ (root)**
   - **Save**
5. 等 1–2 分钟，回到 **Settings → Pages**，顶部会出现地址：
   ```
   https://你的用户名.github.io/quota/
   ```
6. 手机浏览器打开这个地址 → 点右上角 **⚙ 设置** → 填入 DeepSeek / Kimi 的 Key → 保存并刷新

## 手机添加到主屏幕

- **Android Chrome**：右上角菜单 → 「添加到主屏幕」/「安装应用」
- 打开后是全屏无地址栏的 App 体感

## 本地验证

```bash
node tools/verify.mjs
```

102 项桩 DOM 断言，覆盖：无 Key 空态、保存 Key 后抓取、Bearer 头正确、金额合计、localStorage 持久化、401 保留旧值不写 0、恢复后清除错误、手动添加校验、即将到期/已过期状态、损坏数据降级、坏 JSON 不写 0、智谱 JWT 签名（用 Node crypto 独立验签比对）、套餐窗口百分比换算、单通道失败不影响另一通道、阶跃累计值不混入合计、OpenRouter 剩余计算与美元汇率折算、**按平台分组折叠与展开**、**手动项按平台名各自成组**、**智谱资源包 4 种字段结构兼容**。

> 测试脚本会先比对 `deploy/index.html` 与根目录 `index.html` 是否一致，不一致直接报错退出 —— 避免"改了 deploy 却测到旧副本"的坑。

## 界面：按平台分组 + 折叠

列表不再平铺。同一个平台的多个额度合并成一张「组头」，只显示：

- 平台名 + 状态色条（绿/橙/红，取组内最差的）
- 主余额（取 `primary` 项，**不累加**，避免把累计充值当成可用余额）
- 副标题：`N 项` / `N 项待处理` / `N 天后到期`
- 右侧 `▸`，点一下展开成 `▾`，才渲染明细卡片

分组键：API 项用 `provider` id；手动项用**平台名**（所以阿里云百炼、百度千帆、火山方舟各是一组，而不是全都堆进「手动录入」）。手动添加表单里有「所属平台」输入框，带 10 个平台的可选下拉。

## 智谱资源包

智谱是**三通道**适配：

1. **账本接口**（主入口）`https://www.bigmodel.cn/api/biz/account/query-customer-account-report`
   → `availableBalance` / `rechargeAmount` / `giveAmount`
2. **旧版 balance** `open.bigmodel.cn/api/paas/v4/users/me/balance` —— 部分账号 404，静默跳过
3. **Coding Plan 用量** `open.bigmodel.cn/api/monitor/usage/quota/limit` —— 只有订阅了才返回数据，「不存在 coding plan」视为未订阅，不算错误

错误分两类：`softMiss`（接口不存在 / 未订阅，静默跳过）与 `authErr`（Key 无效，必须报出）。避免把「你没订阅某个套餐」这种正常情况显示成红色报错。

资源包明细解析 `zhipuItemsFromPackages()` 做了宽松兼容，因为智谱不同账号/接口返回的字段名不一致：

| 用途 | 支持的字段名 |
|---|---|
| 容器 | `packageInfo[]` / `packages[]` / `packageList[]` / `data.list[]` / `balanceInfo.packageInfo[]` |
| 余量 | `remainingPoints` / `remainPoints` / `remaining` / `balance` / `remainAmount` / `remainBalance` |
| 总量 | `originPoints` / `totalPoints` / `total` / `originAmount` / `initBalance` |
| 名称 | `packageName` / `name` / `title` / `productName` / `packageType` |
| 到期 | `endTime` / `expireTime` / `expireAt` / `validEndTime` / `endDate` / `expiredTime` |

名称含「包/积分/点」时单位显示「点」，否则「元」；有总量时附带「总量 X · 已用 N%」。

**如果账本接口对某个账号不返回资源包明细**，会得到一个 `no_endpoint` 状态（橙色「无可用接口」徽标 + 引导文案），此时用「＋ 手动添加」录入一条即可。

设置面板里有一个 **「诊断智谱接口」** 按钮：点一下会依次请求 9 个候选接口，把每个的原始响应显示在一个可复制的文本框里（自动把 JWT / Key 打码），并标出哪些接口真的返回了数据。手机也能用。

## 结构

```
deploy/index.html   单文件应用（HTML + CSS + JS，无任何外部依赖）—— 真正发布的那份
deploy/sw.js        Service Worker（HTML 走 network-first，避免更新不生效）
deploy/*.png|svg    图标与 PWA 清单
tools/verify.mjs    桩 DOM + 桩 fetch 的验证脚本
tools/make-icons.mjs 手写 PNG 编码器，生成图标
```

## 已知限制

- 只在打开页面时刷新（没有后台定时）。手机锁屏期间不会更新，下次打开会拉最新值
- 页面重新可见且距上次刷新超过 10 分钟会自动拉一次
- 硅基流动无法自动获取（官方停用接口，非本程序问题）
- 华为云码道积分接口需要 AK/SK 做 SDK-HMAC-SHA256 签名，且该域名不返回 CORS 头，浏览器无法直连
- 换手机 / 清浏览器数据会丢 Key 和手动项，请先用「导出备份」存一份