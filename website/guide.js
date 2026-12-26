(() => {
  const CLASH_SCRIPT = `function main(config) {
  const count = 5;          // 
  const startPort = 17891;  // 
  const allNames = (config.proxies || []).map(p => p.name);

  const accGroups = [];
  const accListeners = [];
  for (let i = 1; i <= count; i++) {
    const name = \`Account\${i}\`;
    accGroups.push({ name, type: "select", proxies: [...allNames] });
    accListeners.push({
      name: \`acc\${i}\`,
      type: "http",
      port: startPort + i - 1,
      listen: "127.0.0.1",
      proxy: name,
    });
  }

  config["proxy-groups"] = [...accGroups, ...(config["proxy-groups"] || [])];
  config.listeners = [...(config.listeners || []), ...accListeners];
  return config;
}`;

  const RESIN_TEMPLATES = `http://{account}:TOKEN@127.0.0.1:2260
socks5://user-session-{session}:pass@us.example.com:1000
socks5://user-session-{rand}:pass@us.example.com:1000
http://127.0.0.1:17891-17895`;

  const DOCKER_SYNC_CMD = `docker run -d --name headquarter-sync \\
  -p 8787:8787 -v headquarter_sync:/data \\
  ghcr.io/YOUR_ORG/headquarter-sync-server:latest`;

  const MCP_EXAMPLE = `Local MCP Server Endpoint:
http://127.0.0.1:<PORT>/mcp
Authorization: Bearer <TOKEN>

External Stdio MCP Preset (Playwright):
npx -y @playwright/mcp@latest`;

  const MAC_XATTR_CMD = `xattr -rd com.apple.quarantine /Applications/Headquarter.app`;

  const CHAPTERS = [
    {
      id: "accounts",
      num: "01",
      zh: {
        shortTitle: "AccountSign In",
        title: " · Account, GeneralSettings",
        subtitle: ", , ChatGPT Dot / XiaodouDirect, Import Cookie GeneralSettings",
        overview:
          "HeadquarterAccountActions(macOS / iOS  UUID  WKWebsiteDataStore, Windows  WebView2 , Android  MULTI_PROFILE). Sign InAccount, Cookie, LocalStorage Sign-in, . ",
        tags: ["Muse · Meta", "Hark", "Cue · Manus", "Xiaodou · Doubao", "ChatGPT · Dot", "Instinct", "Grok Bot", "Custom sites"],
        sections: [
          {
            id: "accounts-overview",
            num: "1.1",
            title: ", AccountOverview",
            subtitle: ", Custom, Direct Protocol WebView Switch",
            summary: "OpenHeadquarter: Nav, AccountGroup chatList, Web. ",
            bullets: [
              ["(macOS): ", "Open DMG 'Headquarter.app' /Applications ; '''', CommandRemoveNormalOpen. "],
              ["Account: ", "( Muse · Meta, Hark, Cue · Manus, Instinct, Grok Bot ), '+ ', OpenSign In. "],
              ["LightDirect ↔ WebView Switch: ", "Sign InDefaultLightDirect, ; ActionsWebSettings, Switch WebView . "],
              ["Custom: ", "AccountCompactStatus, Rate limitedAutoSwitchAccount; Manage. "],
            ],
            code: {
              label: "macOS Remove Gatekeeper Command",
              text: MAC_XATTR_CMD,
            },
            images: [
              { src: "./assets/desktop-v05-overview.png", caption: " 1-1:  — All platformsAccountList, " },
            ],
            callout: ": '+ Add custom site', Built-in AI , Configure AI Group chat. ",
          },
          {
            id: "accounts-native",
            num: "1.2",
            title: "ChatGPT · Dot Xiaodou()",
            subtitle: "Configure,  OAuth, DirectSync",
            summary: "GeneralWeb, Headquarter ChatGPT · Dot Xiaodou. ",
            bullets: [
              ["ChatGPT · Dot  OAuth Sign In: ", " ChatGPT · Dot '+ ', ' OAuth Sign In', DefaultBrowserDone OpenAI Auto localhost:1455  aeon . "],
              [" Dot : ", "AccountAutoSync 5 Limit, WkLimit Credits , Account, Chat AI Group chat. "],
              ["Xiaodou(): ", "'+ ': (Open),  /  / Xiaodou App ,  Cookie, Direct ProtocolWeb. "],
            ],
          },
          {
            id: "accounts-cookie",
            num: "1.3",
            title: "Import Cookie Sign In( Google OAuth Limit)",
            subtitle: " Cookie ,  Chrome ExportActions",
            summary: "( Muse · Meta) Google Sign In WebView Limit, BrowserSigned in Cookie ExportHeadquarter. ",
            bullets: [
              [" vs  Cookie ( Muse · Meta ): ", " muse.ai  Cookie Normal,  Space Sync,  .meta.com Auto('Rename'Custom);  muse.ai + meta.com  Cookie()Auto Meta SyncSigned in. "],
              ["Export: ", " Chrome  Get cookies.txt LOCALLY,  Export All Cookies( muse.ai  accountscenter.meta.com Copy),  Netscape cookies.txt  JSON . "],
              ["Auto: ", "'+ ''Import Cookie()''Create and open', Account'Account settings(Edit)'. HeadquarterAuto, Allow,  Cookie. "],
            ],
            images: [
              { src: "./assets/guide/desktop-cookie-import.png", caption: " 1-2: Add account —  Netscape cookies.txt  JSON Cookie Signed inStatus" },
            ],
          },
          {
            id: "accounts-settings",
            num: "1.4",
            title: "GeneralSettings, Auto, Notifications",
            subtitle: "Configure, , Refresh, CustomSave",
            summary: "Open'Settings', Manage. ",
            bullets: [
              ["GeneralSettings: ", "Switch/, , CloseMinimize,  Muse AutoDirect Protocol, 'Custom'(AI Save). "],
              ["Notifications: ", "CustomDone, ManageAutoRefresh, . "],
            ],
            images: [
              { src: "./assets/guide/desktop-v05-settings-general.png", caption: " 1-3: GeneralSettings — , UI Zoom, , Auto, Direct Protocol" },
              { src: "./assets/guide/desktop-v05-settings-notify.png", caption: " 1-4:  — , , Configure" },
            ],
          },
        ],
      },
      en: {
        shortTitle: "Accounts & Login",
        title: "Chapter 1 · Account Isolation, Login & Preferences",
        subtitle: "First-run setup, OS-native containers, ChatGPT Dot / Xiaodou protocols, Cookie import & settings",
        overview:
          "Headquarter assigns every account its own OS-native storage container (UUID WKWebsiteDataStore on macOS/iOS, isolated WebView2 folders on Windows, MULTI_PROFILE on Android) so cookies and sessions never collide.",
        tags: ["Muse · Meta", "Hark", "Cue · Manus", "Xiaodou", "ChatGPT · Dot", "Instinct", "Grok Bot", "Custom Sites"],
        sections: [
          {
            id: "accounts-overview",
            num: "1.1",
            title: "Installation, Isolated Accounts & Live Quota Dashboard",
            subtitle: "Three-pane workspace, custom provider ordering, and protocol ↔ WebView switching",
            summary: "Launch Headquarter to access the three-pane workspace: provider sidebar, isolated account/group list with live quotas, and the active conversation or web view.",
            bullets: [
              ["macOS First-Run Note:", "Drag Headquarter.app into /Applications before opening. If Gatekeeper flags the unnotarized build, run the xattr command below."],
              ["Add Isolated Accounts:", "Select any provider (Muse, Hark, Cue, Instinct, Grok Bot, etc.) and click + Add to launch a clean login container."],
              ["Lightweight Chat ↔ WebView:", "Protocol accounts default to fast lightweight messaging; switch to the embedded WebView anytime you need full web UI."],
              ["Quota Failover & Sorting:", "View live remaining quotas per row with automatic failover on exhaustion, and reorder providers freely."],
            ],
            code: { label: "Clear macOS Gatekeeper quarantine", text: MAC_XATTR_CMD },
            images: [
              { src: "./assets/desktop-v05-overview.png", caption: "Fig 1-1: Desktop three-pane workspace with live quotas" },
            ],
            callout: "Tip: Add any custom AI website via + Custom Site at the bottom of the sidebar.",
          },
          {
            id: "accounts-native",
            num: "1.2",
            title: "ChatGPT · Dot & Xiaodou Native Protocol Onboarding",
            subtitle: "OAuth loopback sign-in, SMS / QR login, and live multi-window quota sync",
            summary: "Connect ChatGPT · Dot and Xiaodou natively without loading heavy web UIs.",
            bullets: [
              ["ChatGPT · Dot OAuth:", "Click + Add → Official OAuth Login to sign in via your system browser with automatic localhost:1455 callback."],
              ["Dot Quota Breakdown:", "Hover any Dot account row to inspect 5-hour limits, weekly caps, and Credits balance."],
              ["Xiaodou (Doubao Native):", "Sign in via phone SMS verification, Douyin/Doubao/Xiaodou QR scan, or Cookie paste."],
            ],
          },
          {
            id: "accounts-cookie",
            num: "1.3",
            title: "Cookie Import Login (Bypass Google OAuth Blocks)",
            subtitle: "Single-domain vs dual-domain cookies and Chrome export workflow",
            summary: "When Google OAuth blocks embedded browsers, export cookies from Chrome and paste them directly.",
            bullets: [
              ["Single vs Dual Domain (Muse · Meta):", "muse.ai alone works for chat & quotas; adding meta.com automatically syncs your real Meta email and keeps Account Center signed in."],
              ["Recommended Exporter:", "Install Get cookies.txt LOCALLY in Chrome and export Netscape cookies.txt or JSON."],
              ["Automatic Filtering:", "Paste inside + Add → Import Cookies or edit an existing account. Only allowed domains for that provider are imported."],
            ],
            images: [
              { src: "./assets/guide/desktop-cookie-import.png", caption: "Fig 1-2: Direct Netscape/JSON cookie import during account creation" },
            ],
          },
          {
            id: "accounts-settings",
            num: "1.4",
            title: "General Settings, Notifications & Download Directory",
            subtitle: "UI zoom, tray mode, auto-approval, keep-alive intervals & custom download path",
            summary: "Open Settings in the bottom-left corner to customize workspace behavior and alerts.",
            bullets: [
              ["General & Downloads:", "Configure language, scaling, tray minimization, Muse auto-approve, protocol acceleration, and custom download folder."],
              ["Alerts & Keep-Alive:", "Set completion sounds, desktop notifications, refresh intervals, and global window shortcuts."],
            ],
            images: [
              { src: "./assets/guide/desktop-v05-settings-general.png", caption: "Fig 1-3: General settings" },
              { src: "./assets/guide/desktop-v05-settings-notify.png", caption: "Fig 1-4: Notification & keep-alive settings" },
            ],
          },
        ],
      },
    },

    {
      id: "group",
      num: "02",
      zh: {
        shortTitle: "Group chatRole",
        title: " · Multi-AI group chats Cue Role",
        subtitle: " AI Accounts, Built-in Brain API / CLI G, Role",
        overview:
          " AI Group chat:  Muse, Hark, Cue, ChatGPT · Dot, Xiaodou Claude/OpenAI API Local CLI , Parallel, Review, RelayCommander Dispatch. ",
        tags: ["Parallel", "Review", "A2A Relay", "Commander Dispatch 1–3 ", "@Auto-select account", " PDF Preview", "Cue Role"],
        sections: [
          {
            id: "group-modes",
            num: "2.1",
            title: " AI Group chat 4 Mode",
            subtitle: "Parallel, Review, A2A RelayCommander Dispatch @",
            summary: "'Multi-AI group chats +'('Contacts → My group chats +' + )G, CustomGroup chatList. ",
            bullets: [
              ["Mode 1 · Parallel: ", "GModelParallel, , . "],
              ["Mode 2 · Review: ", "Members, Auto, , . "],
              ["Mode 3 · A2A Relay: ", "Auto, . "],
              ["Mode 4 · Commander Dispatch(1–3 ): ", "'Commander', , , Settings 1–3 . "],
              ["@Members / @ / @: ", " @ , AutoAccount; Rate limitedFailed, AutoSwitch. "],
            ],
            images: [
              { src: "./assets/desktop-group-chat.png", caption: " 2-1: Multi-AI group chats — Account Agent,  A2A Relay, @" },
            ],
          },
          {
            id: "group-context",
            num: "2.2",
            title: "Shared context, (Skills), Save conclusions",
            subtitle: ", Attachment PDF ",
            summary: "Group chatManage,  token . ",
            bullets: [
              ["Shared context & (Skills): ", ",  Skills, MembersAuto; 'New topic'. "],
              ["This round: ", "'This round', Auto Markdown Notes. "],
              [" PDF : ", "Image, ,  PDF( 3 ,  ≤ 20MB); AI  PDF Preview, Copy AllSave to Downloads. "],
            ],
            callout: ": ChatGroup chatInsertMessages, ConfigureCustom sites. ",
          },
          {
            id: "group-cue-roles",
            num: "2.3",
            title: "Cue RoleGroup chatRole",
            subtitle: " Cue Account Agent CustomRole",
            summary: " Cue Session'Role',  Cue Account. ",
            bullets: [
              ["'Sync Agents'Role: ", " Cue SyncAccountConfigured Agent List,  Agent Session. "],
              ["'+ Role'Custom: ", "Role(System Prompt), CustomRole Topic, SwitchRoleSession. "],
              [" AI Group chat: ", "Edit AI Group chatMembersRoleSettings,  Cue Members Agent CustomRole, . "],
            ],
            images: [
              { src: "./assets/desktop-v05-cue-roles.png", caption: " 2-2: Cue Role —  Agent SyncCustomRole" },
            ],
          },
        ],
      },
      en: {
        shortTitle: "Groups & Roles",
        title: "Chapter 2 · Multi-AI Group Chat & Cue Multi-Roles",
        subtitle: "Combine web accounts, direct protocols, Built-in Brain & external API/CLI agents in one room",
        overview:
          "Orchestrate multiple AI platforms together with 4 collaboration modes, shared context & Skills, inline multi-page PDF previews, and per-member Cue role binding.",
        tags: ["Parallel", "Review Pipeline", "A2A Relay", "Commander 1–3 Rounds", "@channel Failover", "Inline PDF", "Cue Roles"],
        sections: [
          {
            id: "group-modes",
            num: "2.1",
            title: "Create Group Chats & 4 Orchestration Modes",
            subtitle: "Parallel, Review Pipeline, A2A Relay, Commander Delegation & smart @mentions",
            summary: "Create a group via + beside Group Chats in the sidebar (or Contacts → My Groups on mobile) and reorder groups anytime.",
            bullets: [
              ["Parallel:", "Query multiple models simultaneously to compare perspectives."],
              ["Review Pipeline:", "Run agents sequentially so each member reviews and improves the previous response."],
              ["A2A Relay:", "Hand off structured context across agents in multi-stage workflows."],
              ["Commander Delegation (1–3 Rounds):", "Designate a Commander to break down work, delegate subtasks, and synthesize final results."],
              ["@member / @channel / @all:", "@channel automatically picks the highest-quota healthy account with automatic cooldown failover."],
            ],
            images: [
              { src: "./assets/desktop-group-chat.png", caption: "Fig 2-1: Multi-AI group chat with A2A relay and rich media" },
            ],
          },
          {
            id: "group-context",
            num: "2.2",
            title: "Shared Context, Skills, Round Summaries & Rich Media",
            subtitle: "Keep multi-agent sessions focused with reusable Skills and inline PDF rendering",
            summary: "Manage shared rules, Skills, clean topics, and media attachments right from the group toolbar.",
            bullets: [
              ["Shared Context & Skills:", "Apply shared knowledge and reusable Skills across all members, or start a fresh New Topic."],
              ["Round Summaries:", "Capture key takeaways in one click and optionally save them to the Global Notebook."],
              ["Attachments & Inline PDF:", "Drop up to 3 files (≤ 20MB each); preview images, video, audio, and multi-page PDFs inline."],
            ],
            callout: "Tip: Quote any past message in 1-on-1 or group chats for pinpoint follow-ups.",
          },
          {
            id: "group-cue-roles",
            num: "2.3",
            title: "Cue Multi-Roles & Group Role Binding",
            subtitle: "Sync official cloud Agents or create isolated local personas under one Cue account",
            summary: "Use the Role Bar at the top of any Cue thread to maintain isolated specialist personas.",
            bullets: [
              ["Sync Official Agents:", "Pull cloud Agents configured on your Cue account, each backed by its own cloud thread."],
              ["+ Custom Role:", "Define local personas with custom system prompts and isolated history & Topics."],
              ["Bind in Group Chats:", "Assign a specific Cue Agent or custom role to each Cue member in group settings."],
            ],
            images: [
              { src: "./assets/desktop-v05-cue-roles.png", caption: "Fig 2-2: Cue Role Bar with cloud Agents and local personas" },
            ],
          },
        ],
      },
    },

    {
      id: "proxy",
      num: "03",
      zh: {
        shortTitle: "Proxies IP",
        title: " · Proxies, Rotate IP  Clash Verge ",
        subtitle: " iOS / Android Built-in sing-box, Account IP, Rotate IP",
        overview:
          " macOS, Windows  iOS, Android, HeadquarterBuilt-in sing-box . Test speed,  Resin Rotate IP, ,  Clash Verge . ",
        tags: ["Built-in sing-box", "Clash / Base64 ", "HTTP / HTTPS / SOCKS5", "IPv6 ", "Resin Rotate IP", "", " TUN"],
        sections: [
          {
            id: "proxy-pool",
            num: "3.1",
            title: "Built-inProxies()",
            subtitle: ", , Test speed,  TUN ' →  IP'",
            summary: "Switch'Proxies'('Settings → Manage pools'), '+ New pool', Built-inThis device, . ",
            bullets: [
              ["Subscription(): ", " Clash YAML / Base64  vmess:// / vless:// / ss:// / trojan:// / hysteria2:// / tuic:// 'Fetch nodes'; ( ||Singapore),  IPv6 Test speed('By latency'/'Keep working nodes'). "],
              [": ", "This device Clash /  TUN Mode, ' TUN Direct'Direct, . "],
              ["Fixed: ", "Account'Default'; 'Account settings → 'Fixed, EnableAuto. "],
              ["(): ", " IP ? Proxies'', ( http://127.0.0.1:7890)Save, Account''. "],
            ],
            images: [
              { src: "./assets/desktop-v05-proxy-pool.png", caption: " 3-1: Proxies — Subscription, Test speed, " },
            ],
          },
          {
            id: "proxy-resin",
            num: "3.2",
            title: "Manual nodes,  Resin Rotate IP ",
            subtitle: "Account IP, Rate limitedRefreshRotate IP",
            summary: "Manual nodes HTTP / HTTPS / SOCKS5 , AutoSession. ",
            bullets: [
              ["{account} / {session} Session: ", " Resin , AccountAuto IP; AccountRate limited, OpenAccountEdit'Rotate IP'Switch. "],
              ["{rand} : ", "Status, 'Mode'Auto. "],
              [": ", "iOS  Android Built-in sing-box, ProxiesAccount HTTP / HTTPS / SOCKS5 (Android WebView  ProxyController AccountSwitch, AttachmentSyncAccount). "],
            ],
            code: {
              label: "(Copy)",
              text: RESIN_TEMPLATES,
            },
          },
          {
            id: "proxy-clash",
            num: "3.3",
            title: "Clash Verge Account()",
            subtitle: "Done, Headquarter'Test and check IP'",
            summary: " Clash Verge ManageAccount,  HTTP . ",
            bullets: [
              [" 1  · : ", "Open Clash Verge → ''→ '''Edit',  JS SaveEnable(Default 17891–17895  5 ,  count  startPort). "],
              [" 2  · Account: ", " Clash Verge '', 'Account1''Account2'......, . "],
              [" 3  · HeadquarterTest speed IP: ", "OpenHeadquarterAccount'Account settings', 'Dedicated proxy(HTTP / HTTPS / SOCKS5)' http://127.0.0.1:17891 ～ 17895, 'Test and check IP'Account IP , 'Custom'. "],
            ],
            code: {
              label: "Clash Verge (JS)",
              text: CLASH_SCRIPT,
            },
            images: [
              { src: "./assets/guide/clash-verge-script.jpg", caption: " 3-2: Clash Verge Edit''" },
              { src: "./assets/guide/clash-verge-groups.jpg", caption: " 3-3: Account" },
            ],
            extraImages: [
              { src: "./assets/guide/proxy-muse1.jpg", caption: " 3-4: Account 1  17891 Test speed IP" },
              { src: "./assets/guide/proxy-muse2.jpg", caption: " 3-5: Account 2  17892 Test speed IP" },
              { src: "./assets/guide/proxy-muse3.jpg", caption: " 3-6: Account 3  17893 Test speed IP" },
            ],
          },
        ],
      },
      en: {
        shortTitle: "Proxy Pool & IPs",
        title: "Chapter 3 · Proxy Pool, Dynamic IP Rotation & Clash Verge",
        subtitle: "Embedded native sing-box on macOS, Windows, iOS & Android with 2-hop chaining and 1-click IP rotation",
        overview:
          "Parse Clash/Base64 subscriptions natively, benchmark real latency, assign dedicated exit IPs per account, rotate residential IPs with Resin templates, or chain through a global pre-proxy.",
        tags: ["Embedded sing-box", "Clash / Base64", "HTTP / HTTPS / SOCKS5", "IPv6", "Resin IP Rotation", "2-Hop Pre-Proxy", "Bypass TUN"],
        sections: [
          {
            id: "proxy-pool",
            num: "3.1",
            title: "Built-In Router Proxy Pool & 2-Hop Pre-Proxy (Recommended)",
            subtitle: "Subscription parsing, region filters, latency tests, bypass-TUN & pre-proxy chaining",
            summary: "Open Proxy Pool in the sidebar and click + New Pool to run isolated per-account local listeners without altering system proxy settings.",
            bullets: [
              ["Subscription Import:", "Paste Clash YAML / Base64 subscriptions or node links (vmess/vless/ss/trojan/hysteria2/tuic), filter by region, enable IPv6, and benchmark latency."],
              ["Bypass System TUN:", "Check Bypass System TUN when running Clash/Shadowrocket TUN to avoid routing loops."],
              ["Global Pre-Proxy (2-Hop):", "Enable Global Pre-Proxy at the top of Proxy Pool, then opt in per account to route residential exit IPs via a fast relay."],
            ],
            images: [
              { src: "./assets/desktop-v05-proxy-pool.png", caption: "Fig 3-1: Router Proxy Pool & 2-hop pre-proxy settings" },
            ],
          },
          {
            id: "proxy-resin",
            num: "3.2",
            title: "Manual Nodes, Port Ranges & Resin Dynamic IP Rotation",
            subtitle: "Sticky per-account exit IPs with one-click Rotate IP on rate limits",
            summary: "Add HTTP / HTTPS / SOCKS5 lines, port ranges, and placeholder templates.",
            bullets: [
              ["{account} / {session} Sticky IP:", "Locks a dedicated IP per account; click Rotate IP in Account Settings anytime to refresh."],
              ["{rand} Per-Connection Random:", "Rotates exit IP on every connection when Dynamic Rotation Mode is enabled."],
              ["Mobile Support:", "iOS and Android embed native sing-box for subscriptions and per-account proxies."],
            ],
            code: { label: "Dynamic Rotation & Port Range Syntax", text: RESIN_TEMPLATES },
          },
          {
            id: "proxy-clash",
            num: "3.3",
            title: "Clash Verge Multi-Port Script & Per-Account Binding",
            subtitle: "Map multiple local HTTP ports and verify each account's exit IP",
            summary: "Expose 17891–17895 in Clash Verge and bind each port to a distinct Headquarter account.",
            bullets: [
              ["Step 1 · Script:", "In Clash Verge → Profiles → right-click Global Extend Script → Edit File and paste the script below."],
              ["Step 2 · Pick Nodes:", "Under Proxies, pick a distinct node for each generated account group."],
              ["Step 3 · Bind & Verify:", "Fill http://127.0.0.1:17891–17895 into each account's Independent Proxy field and click Test & Check IP."],
            ],
            code: { label: "Clash Verge Global Extend Script (JS)", text: CLASH_SCRIPT },
            images: [
              { src: "./assets/guide/clash-verge-script.jpg", caption: "Fig 3-2: Edit Clash Verge global extend script" },
              { src: "./assets/guide/clash-verge-groups.jpg", caption: "Fig 3-3: Select distinct nodes per account group" },
            ],
            extraImages: [
              { src: "./assets/guide/proxy-muse1.jpg", caption: "Fig 3-4: Account 1 on port 17891" },
              { src: "./assets/guide/proxy-muse2.jpg", caption: "Fig 3-5: Account 2 on port 17892" },
              { src: "./assets/guide/proxy-muse3.jpg", caption: "Fig 3-6: Account 3 on port 17893" },
            ],
          },
        ],
      },
    },

    {
      id: "sync",
      num: "04",
      zh: {
        shortTitle: "Sync",
        title: " · Sync",
        subtitle: ", Cloudflare , Docker / CF Workers Sync, WebDAV  .maam ",
        overview:
          "Sign InAccount, Group chatConfigure, ProxiesNotes, Sign In. Sync AES-256-GCM End-to-end encryption, . ",
        tags: ["AES-256-GCM ", "", "CF ", "Docker / CF Sync", "WebDAV", ".maam ", "iOS / Android"],
        sections: [
          {
            id: "sync-lan",
            num: "4.1",
            title: ": Relay",
            subtitle: "Sync,  3  3 ",
            summary: "Open'Sync', Account iOS / Android . ",
            bullets: [
              ["SyncAccount: ", "'Select accounts'SyncMembers; 'Sync / ExportAccountConfigure'(DefaultClose, Sync). "],
              ["(Default): ", "'Start sharing'Auto TUN / (3  3 AutoClose); Copy maam-sync://... Sync. "],
              ["(): ", "Limit, 'Enable / Cloudflare Relay'( relay-worker/).  256-bit  # , . "],
            ],
            images: [
              { src: "./assets/guide/sync-panel-1.png", caption: " 4-1: 'Encrypted sync'" },
              { src: "./assets/guide/sync-select.jpg", caption: " 4-2: SyncAccountConfigure" },
              { src: "./assets/guide/sync-qr.jpg", caption: " 4-3: End-to-end encryption(3 Auto)" },
            ],
            wideThree: true,
          },
          {
            id: "sync-mobile",
            num: "4.2",
            title: "iOS / Android , Update",
            subtitle: "'', Account, ",
            summary: "Auto, , AllSyncAccount. ",
            bullets: [
              ["Sync: ", "Open'Me → Encrypted sync', 'Scan to sync', DoneAccount, Sign-inGroup chatConfigureSync. "],
              [": ", ", AccountSession sing-box ; Android New SHA-256 Update. "],
            ],
            images: [
              { src: "./assets/guide/mobile-sync-first.png", caption: " 4-4: Sync" },
              { src: "./assets/guide/android-muse-accounts.png", caption: " 4-5: AccountList" },
              { src: "./assets/guide/android-muse-chat.png", caption: " 4-6: Session" },
              { src: "./assets/guide/android-update-modal.png", caption: " 4-7: Android Update" },
            ],
          },
          {
            id: "sync-selfhost",
            num: "4.3",
            title: " WebSocket Sync(Docker / CF Workers), WebDAV  .maam ",
            subtitle: "Sync, Image//, Computer Use",
            summary: "'Sync → Cloud Auto Sync''Self-Hosted Sync'()'WebDAV', Settings ≥ 4 End-to-end encryptionAutoSync. ",
            bullets: [
              ["Docker : ", " GHCR ( sync-server/  docker compose up -d) WebSocket Sync. "],
              ["Cloudflare Workers : ", "' CF Sync',  CF Settings ALLOW_REGISTER / INVITE_CODE Custom. "],
              ["Configure: ", "Configure maam-cloud-cfg:// Configure, . "],
              [".maam : ", "Switch'Encrypted backup'SettingsExport .maam (ProxiesGlobal Notebook), . "],
            ],
            code: {
              label: "Docker Sync",
              text: DOCKER_SYNC_CMD,
            },
          },
        ],
      },
      en: {
        shortTitle: "Sync & Mobile",
        title: "Chapter 4 · Zero-Knowledge Sync & Mobile Guide",
        subtitle: "LAN QR direct transfer, encrypted relay, self-hosted WebSocket sync, WebDAV & .maam backups",
        overview:
          "Sync accounts, group chats, proxy pools, and notebooks across desktop and mobile with local AES-256-GCM encryption so servers only ever store ciphertext.",
        tags: ["AES-256-GCM", "LAN QR", "Encrypted Relay", "Docker / CF Sync", "WebDAV", ".maam Snapshot", "iOS / Android"],
        sections: [
          {
            id: "sync-lan",
            num: "4.1",
            title: "Desktop Selective Sharing: LAN QR & Encrypted Relay",
            subtitle: "Choose specific accounts and issue a short-lived one-time encrypted QR code",
            summary: "Open Sync on desktop to share selected accounts directly over LAN or via an optional encrypted relay.",
            bullets: [
              ["Selective Scope:", "Expand Select Accounts to choose members and decide whether to include proxy configs."],
              ["LAN Direct (Default):", "Auto-filters TUN adapters and creates a QR valid for 3 minutes or 3 pulls (or copy maam-sync:// between desktops)."],
              ["Cross-Network Relay (Optional):", "Enable the Cloudflare encrypted relay when off the same Wi-Fi; the 256-bit key remains strictly in the QR #fragment."],
            ],
            images: [
              { src: "./assets/guide/sync-panel-1.png", caption: "Fig 4-1: Desktop Sync panel" },
              { src: "./assets/guide/sync-select.jpg", caption: "Fig 4-2: Select accounts & proxy options" },
              { src: "./assets/guide/sync-qr.jpg", caption: "Fig 4-3: Short-lived encrypted QR code" },
            ],
            wideThree: true,
          },
          {
            id: "sync-mobile",
            num: "4.2",
            title: "Scan to Merge on iOS / Android & Mobile Daily Use",
            subtitle: "Add-only incremental merge preserves existing mobile accounts",
            summary: "Scan on iOS or Android to decrypt and merge accounts, sessions, and group configs.",
            bullets: [
              ["Scan on Mobile:", "Open Me → Encrypted Sync → Scan to Sync on iOS/Android."],
              ["Full Mobile Capabilities:", "Monitor live quotas, use isolated containers and embedded sing-box proxies, and verify Android updates via SHA-256."],
            ],
            images: [
              { src: "./assets/guide/mobile-sync-first.png", caption: "Fig 4-4: Mobile sync entry" },
              { src: "./assets/guide/android-muse-accounts.png", caption: "Fig 4-5: Mobile accounts & quotas" },
              { src: "./assets/guide/android-muse-chat.png", caption: "Fig 4-6: Isolated mobile chat" },
              { src: "./assets/guide/android-update-modal.png", caption: "Fig 4-7: SHA-256 verified update" },
            ],
          },
          {
            id: "sync-selfhost",
            num: "4.3",
            title: "Self-Hosted Realtime Sync (Docker / CF Workers), WebDAV & .maam",
            subtitle: "Millisecond WebSocket sync, encrypted media transfer & remote Computer Use",
            summary: "Connect a self-hosted sync server or WebDAV under Cloud Auto-Sync with a local passphrase (≥ 4 chars).",
            bullets: [
              ["Docker One-Liner:", "Run the official GHCR container below for private WebSocket sync & encrypted media storage."],
              ["Cloudflare Workers:", "Deploy serverlessly with one click from the Download section and optionally set ALLOW_REGISTER / INVITE_CODE."],
              ["One-Scan Pairing & .maam:", "Generate a maam-cloud-cfg:// QR to pair other devices, or export/import encrypted .maam snapshots."],
            ],
            code: { label: "Self-Hosted Sync Server (Docker)", text: DOCKER_SYNC_CMD },
          },
        ],
      },
    },

    {
      id: "brain",
      num: "05",
      zh: {
        shortTitle: "Brain·Computer Use·MCP",
        title: " · Built-in Brain, /Computer Use MCP ",
        subtitle: "6 Model, Brain 10 , Computer Use, Local MCP Server  MCP ",
        overview:
          "HeadquarterBuilt-in: 'Built-in Brain'('Me → Local Built-in Brain'), ManageModelBrain, Limit,  MCP . ",
        tags: ["6 Model", "Vision Vision", "10 ", "Brain", "E2EE Computer Use", "Local HTTP MCP", "Stdio / HTTP MCP"],
        sections: [
          {
            id: "brain-setup",
            num: "5.1",
            title: "ConfigureBuilt-in Brain()",
            subtitle: " OpenAI Model, AutoFetch ModelsListVision",
            summary: "ConfigureBuilt-in Brain, Automation; Configure, Muse / Hark / Cue AccountDesktop Control. ",
            bullets: [
              ["6 Presets:", "Built-in Magpie Local, OpenAI, OpenRouter, Gemini OpenAI, DeepSeek  Local Ollama,  OpenAI  Base URL. "],
              ["AutoFetch Models & Vision: ", " API Key AutoModelList, Model'Vision(Vision)'. "],
              [": ", "'Me → Local Built-in Brain'Configure, ConfiguredBrain; MessagesList 💻  Agent . "],
            ],
          },
          {
            id: "brain-computer-use",
            num: "5.2",
            title: "Remote PC(Computer Use)",
            subtitle: "10 , 3 , , macOS Limit",
            summary: "Switch'Built-in Brain → Desktop Control', 'AllowHeadquarter AI Assistant', Built-in Brain, Muse / Hark / Cue WebAssistant. ",
            bullets: [
              ["10 : ", "desktop_ui_tree( UI ), desktop_screenshot(), desktop_mouse(//), desktop_keyboard(), desktop_clipboard(), desktop_open(/), desktop_file(), desktop_shell(Command), desktop_browser(Browser), desktop_send_file(Current chat). "],
              ["3 Approval Policy: ", "'Auto GUI · Ask on Shell/Write (Recommended)''Ask Before Every Action''Auto All (Blocklist Only)', Configure(PasswordManage, )(0 Limit). "],
              ["macOS Limit: ", "macOS AutoScreen RecordingAccessibilityStatus; Automation,  Cmd/Ctrl + Shift + Esc AllActions. "],
              ["Computer Use: ", "Sign InSync, 'AllowSyncThis device'(DefaultClose),  iOS / Android Send, ,  AES-256-GCM End-to-end encryption. "],
            ],
            callout: ": DefaultClose,  Shell / ActionsDefault. ",
          },
          {
            id: "brain-mcp",
            num: "5.3",
            title: " MCP (Local MCP Server &  MCP Client)",
            subtitle: " Claude Code / Codex ,  Playwright  MCP",
            summary: "Switch'Built-in Brain → MCP ', Manage. ",
            bullets: [
              [" HTTP MCP Server(): ", "' HTTP MCP ', This device 127.0.0.1(MCP JSON-RPC 2.0,  2024-11-05), Enable Bearer Token AuthReset token; 'Copy Claude / Codex Config'. "],
              [": ", " MCP , Desktop Control(''ModeAllow,  Shell/). "],
              [" MCP Client(): ", " Stdio(Command,  npx -y @playwright/mcp@latest) HTTP( JSON / SSE  Bearer Token), Built-in Playwright Browser / Desktop Files / HTTP MCP ; 'Test connection'AutoList, EnableBuilt-in BrainAuto. "],
            ],
            code: {
              label: " MCP Server  Stdio ",
              text: MCP_EXAMPLE,
            },
          },
        ],
      },
      en: {
        shortTitle: "Brain · Control · MCP",
        title: "Chapter 5 · Built-in Brain, Computer Use & MCP Bridge",
        subtitle: "6 LLM presets, 10 desktop tools (works with or without brain), E2EE remote control & bidirectional MCP",
        overview:
          "Manage your Built-in Brain, local & remote desktop automation policies, and both outbound/inbound MCP servers from the Built-in Brain workspace.",
        tags: ["6 LLM Presets", "Vision", "10 Desktop Tools", "No-Brain Direct Drive", "E2EE Remote Control", "Local MCP Server", "Stdio / HTTP MCP"],
        sections: [
          {
            id: "brain-setup",
            num: "5.1",
            title: "Configure Built-in Brain (Optional) & Mobile Independence",
            subtitle: "6 presets, auto model discovery, Vision toggle & independent mobile configs",
            summary: "Set up a Built-in Brain for local tool-calling workflows, or drive Computer Use directly from Muse, Hark, and Cue.",
            bullets: [
              ["6 Quick Presets:", "Magpie Local, OpenAI, OpenRouter, Gemini-compatible, DeepSeek, and Ollama Local, plus any OpenAI-compatible base URL."],
              ["Auto Model Fetch & Vision:", "Fetch models automatically and enable Vision for screenshot comprehension."],
              ["Mobile Independence:", "Mobile settings stay local; tap any online 💻 Desktop Agent in mobile chats to control your computer remotely."],
            ],
          },
          {
            id: "brain-computer-use",
            num: "5.2",
            title: "Local & Cross-Device Computer Use",
            subtitle: "10 native desktop tools, 3 approval levels, app blocklists & instant kill switch",
            summary: "Enable desktop control under Built-in Brain → Computer Control so either the Built-in Brain or Muse/Hark/Cue can automate tasks safely.",
            bullets: [
              ["10 Native Tools:", "desktop_ui_tree, desktop_screenshot, desktop_mouse, desktop_keyboard, desktop_clipboard, desktop_open, desktop_file, desktop_shell, desktop_browser, and desktop_send_file."],
              ["3 Approval Policies:", "Auto GUI / Ask Shell (Recommended), Always Ask, or Auto All (blocklist-guarded), with foreground app blocklists and max-turn caps."],
              ["Instant Emergency Stop:", "Press Cmd/Ctrl + Shift + Esc anytime to halt automation immediately. macOS includes Screen Recording & Accessibility checks."],
              ["E2EE Remote Control:", "Opt in after signing in to self-hosted realtime sync to send commands, approve risky steps, and receive files from mobile over E2EE."],
            ],
            callout: "Security: Remote control is off by default and sensitive operations require explicit approval.",
          },
          {
            id: "brain-mcp",
            num: "5.3",
            title: "Bidirectional MCP Bridge (Server & Client)",
            subtitle: "Expose desktop tools to Claude Code / Codex and attach external Stdio/HTTP MCP servers",
            summary: "Configure both outbound and inbound MCP connections under Built-in Brain → MCP Tools.",
            bullets: [
              ["Local HTTP MCP Server:", "Listens strictly on 127.0.0.1 (JSON-RPC 2.0, 2024-11-05) with Bearer Token auth and 1-click Claude Code / Codex config copy."],
              ["Policy Enforcement:", "MCP calls strictly obey your Computer Control toggle and approval mode."],
              ["External MCP Client:", "Add Stdio processes (e.g. Playwright MCP) or HTTP/SSE servers with 1-click Test Connection & tool discovery."],
            ],
            code: { label: "Local MCP Endpoint & Stdio Preset", text: MCP_EXAMPLE },
          },
        ],
      },
    },

    {
      id: "ecosystem",
      num: "06",
      zh: {
        shortTitle: "··Notes",
        title: " · Browser, MessagesGlobal Notebook",
        subtitle: "Chrome / Edge WebAutomation, WeChat iLink / QQ Bot, AI  Markdown Notes",
        overview:
          "HeadquarterBrowser, ,  Markdown Global Notebook. ",
        tags: ["Chrome / Edge ", "AutoUpdate", "WebAutomation", "WeChat iLink", "QQ Bot", "AI Global Notebook"],
        sections: [
          {
            id: "eco-extension",
            num: "6.1",
            title: " Chrome / Edge Browser()",
            subtitle: "This device 127.0.0.1 , , WebAutomationUpdate",
            summary: "'Settings → Integrations',  Chrome  Edge WebHeadquarterAccount. ",
            bullets: [
              [" 1  · : ", "Open'Settings → Integrations', 'Apply & Enable'Pair token 127.0.0.1 . "],
              [" 2  · : ", "'Prepare & Open Extension Folder'Auto browser-extension ( GitHub Release  ZIP );  Chrome / Edge Open chrome://extensions, 'Mode', . "],
              [" 3  · : ", "Open, Pair token; HeadquarterAccount, Web, Global Notebook. "],
              ["WebAutomationAutoUpdate: ", "AccountActions(Password, , DeleteActions); HeadquarterAutoUpdate, . "],
            ],
            code: {
              label: "Chrome / Edge Manage",
              text: "chrome://extensions",
            },
          },
          {
            id: "eco-channels",
            num: "6.2",
            title: "Messages: WeChat iLink  QQ Bot",
            subtitle: "Open,  QQ HeadquarterChat AI Group chat",
            summary: "'Settings → Integrations'ManageMessages, . ",
            bullets: [
              ["WeChat iLink : ", "'+ Add WeChat iLink', (Direct Account AI Group chat)Mode( / All Member Replies), Done. "],
              ["QQ Bot: ", "'+ Add QQ Bot',  QQ  AppID  AppSecret(Mode)ConfigureSend, SaveEnable QQ . "],
            ],
          },
          {
            id: "eco-notebook",
            num: "6.3",
            title: "AI  Markdown Global Notebook",
            subtitle: ", , InsertUndo",
            summary: "'Notes'Manage Markdown ,  AI . ",
            bullets: [
              [": ", ", Pin, , Markdown PreviewExport .md ; ChatGroup chat AI 'Save to notebook', InsertNoteChatGroup chatShared context. "],
              ["LimitUndo: ", "DefaultAllow AI , Append Note;  AI DeleteNote, , 'Undo'. "],
            ],
            callout: ": Global NotebookSync .maam Encrypted backupSync. ",
          },
        ],
      },
      en: {
        shortTitle: "Extension & IM",
        title: "Chapter 6 · Browser Companion, IM Channels & Notebook",
        subtitle: "Chrome/Edge sidebar Q&A & page automation, WeChat iLink / QQ Bot remote chat & Markdown memory",
        overview:
          "Extend Headquarter into your browser sidebar and IM apps while capturing long-term knowledge inside an AI-accessible Markdown notebook.",
        tags: ["Chrome / Edge Extension", "Auto Hot-Update", "Web Automation", "WeChat iLink", "QQ Bot", "AI Global Notebook"],
        sections: [
          {
            id: "eco-extension",
            num: "6.1",
            title: "Chrome / Edge Browser Companion Extension",
            subtitle: "127.0.0.1 pairing, sidebar Q&A, step-by-step web automation & auto hot-updates",
            summary: "Enable the local bridge in Desktop Settings → Extensions & Channels to use any Headquarter account directly in your browser sidebar.",
            bullets: [
              ["Step 1 · Enable Bridge:", "Click Apply & Enable to generate a local port and pairing key on 127.0.0.1."],
              ["Step 2 · Load Unpacked:", "Click Prepare Extension Folder, open chrome://extensions with Developer Mode on, and drag browser-extension onto the page."],
              ["Step 3 · Sidebar Q&A & Automation:", "Enter the port and key to ask any account with page content/screenshots, save replies to Notebook, or run step-by-step page automation (passwords, payments, and deletions require confirmation). Hot-updates automatically when Headquarter upgrades."],
            ],
            code: { label: "Browser Extensions URL", text: "chrome://extensions" },
          },
          {
            id: "eco-channels",
            num: "6.2",
            title: "External IM Channels: WeChat iLink & QQ Bot",
            subtitle: "Trigger single accounts or multi-AI groups remotely from WeChat or QQ",
            summary: "Configure external messaging bridges under Settings → Extensions & Channels.",
            bullets: [
              ["WeChat iLink:", "Click + Add WeChat iLink, bind an account or group with Smart Summary or All Members reply mode, and scan via WeChat."],
              ["QQ Bot:", "Click + Add QQ Bot, enter QQ Open Platform AppID & AppSecret (sandbox supported), and configure a sender allowlist."],
            ],
          },
          {
            id: "eco-notebook",
            num: "6.3",
            title: "AI-Accessible Markdown Global Notebook",
            subtitle: "Cross-platform memory with one-click save, context injection & undoable AI edits",
            summary: "Keep structured Markdown notes accessible across all providers and devices.",
            bullets: [
              ["Organize & Reuse:", "Pin, tag, live-preview, and export .md; save any AI reply in one click or cite notes in 1-on-1 and group chats."],
              ["Safe AI Edits with Undo:", "AI can read, create, and append by default, while full rewrites or deletions require confirmation and support 1-click Undo."],
            ],
            callout: "Tip: Global Notebook syncs securely via self-hosted sync and .maam encrypted snapshots.",
          },
        ],
      },
    },
  ];

  const I18N = {
    zh: {
      skip: "",
      brand: "Headquarter",
      guide_badge: "",
      nav_home: "Back",
      nav_c1: "AccountSign In",
      nav_c2: "Group chatRole",
      nav_c3: "Proxies",
      nav_c4: "Sync",
      nav_c5: "BrainComputer Use",
      nav_c6: "Integrations",
      nav_download_btn: "",
      doc_kicker: "Headquarter v0.7.0  · ",
      back_home: "← Back",
      doc_title: "",
      doc_desc:
        "All 6  18 : , Account Import Cookie,  AI Group chat, Cue Role,  sing-box Proxies, Sync, /Remote PC MCP . . ",
      toc_title: "Nav",
      toc_meta: "6  · 18 ",
      zoom_hint: "",
      copy: "Copy",
      copied: "Copied",
      footer_sub: "Multi-Agent Account Manager",
      footer_community: "Community",
    },
    en: {
      skip: "Skip to content",
      brand: "Headquarter",
      guide_badge: "Visual Guide",
      nav_home: "Home",
      nav_c1: "Accounts",
      nav_c2: "Groups",
      nav_c3: "Proxies",
      nav_c4: "Sync",
      nav_c5: "Brain & MCP",
      nav_c6: "Ecosystem",
      nav_download_btn: "Download",
      doc_kicker: "Headquarter v0.7.0 Complete Handbook · Illustrated Walkthrough",
      back_home: "← Back to Home",
      doc_title: "Complete Features & Illustrated Guide",
      doc_desc:
        "All 6 core modules across 18 detailed sections: installation, OS-native account isolation, Cookie import, multi-AI group orchestration, Cue multi-roles, embedded sing-box proxy pools, zero-knowledge sync, Computer Use, and bidirectional MCP. Click any screenshot to zoom.",
      toc_title: "Contents",
      toc_meta: "6 Ch · 18 Sec",
      zoom_hint: "Click to zoom",
      copy: "Copy",
      copied: "Copied",
      footer_sub: "Multi-Agent Account Manager",
      footer_community: "Community",
    },
  };

  let currentLang = "zh";
  let tocObserver = null;

  function safeStorageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch {
      // ignore
    }
  }

  function applyTheme(theme) {
    if (theme === "dark" || theme === "light") {
      document.documentElement.setAttribute("data-theme", theme);
      safeStorageSet("headquarter-theme", theme);
    }
  }

  function getResolvedTheme() {
    const explicit = document.documentElement.getAttribute("data-theme");
    if (explicit === "dark" || explicit === "light") return explicit;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function openLightbox(src, caption) {
    const box = document.getElementById("lightbox");
    const img = document.getElementById("lightbox-img");
    const cap = document.getElementById("lightbox-caption");
    if (!box || !img || !cap) return;
    img.src = src;
    img.alt = caption || "";
    cap.textContent = caption || "";
    box.hidden = false;
  }

  function closeLightbox() {
    const box = document.getElementById("lightbox");
    if (box) box.hidden = true;
  }

  async function copyToClipboard(text, btn) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      const original = btn.textContent;
      btn.textContent = I18N[currentLang].copied;
      window.setTimeout(() => {
        btn.textContent = original;
      }, 1500);
    } catch {
      // ignore
    }
  }

  function buildGallery(images, wideThree) {
    const cols = Math.min(images.length, 4);
    const gallery = document.createElement("div");
    gallery.className = `guide-gallery cols-${cols}${wideThree ? " is-wide-thumbs" : ""}`;

    images.forEach((item) => {
      const fig = document.createElement("figure");
      fig.className = "guide-figure";
      fig.tabIndex = 0;
      fig.setAttribute("role", "button");
      fig.setAttribute("aria-label", `${item.caption} (${I18N[currentLang].zoom_hint})`);

      const img = document.createElement("img");
      img.src = item.src;
      img.alt = item.caption;
      img.loading = "lazy";

      const cap = document.createElement("figcaption");
      const capText = document.createElement("span");
      capText.textContent = item.caption;
      const hint = document.createElement("span");
      hint.className = "zoom-hint";
      hint.textContent = I18N[currentLang].zoom_hint;
      cap.append(capText, hint);

      fig.append(img, cap);
      const trigger = () => openLightbox(item.src, item.caption);
      fig.addEventListener("click", trigger);
      fig.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          trigger();
        }
      });

      gallery.appendChild(fig);
    });

    return gallery;
  }

  function setupTocTracking() {
    if (tocObserver) tocObserver.disconnect();
    if (!("IntersectionObserver" in window)) return;

    const links = new Map();
    document.querySelectorAll(".doc-toc-sublink").forEach((a) => {
      const id = a.getAttribute("href")?.slice(1);
      if (id) links.set(id, a);
    });

    tocObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            links.forEach((el) => el.classList.remove("is-active"));
            const active = links.get(entry.target.id);
            if (active) active.classList.add("is-active");
          }
        });
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
    );

    document.querySelectorAll(".doc-sub-card[id]").forEach((sec) => tocObserver.observe(sec));
  }

  function renderPage() {
    const quickEl = document.getElementById("doc-quick-links");
    const tocEl = document.getElementById("doc-toc-nav");
    const articleEl = document.getElementById("doc-article");
    if (!quickEl || !tocEl || !articleEl) return;

    quickEl.innerHTML = "";
    tocEl.innerHTML = "";
    articleEl.innerHTML = "";

    CHAPTERS.forEach((chapter) => {
      const ch = chapter[currentLang];

      const pill = document.createElement("a");
      pill.className = "doc-quick-pill glass-chip";
      pill.href = `#${chapter.id}`;
      const pillNum = document.createElement("span");
      pillNum.className = "mono";
      pillNum.textContent = chapter.num;
      const pillTxt = document.createElement("span");
      pillTxt.textContent = ch.shortTitle;
      pill.append(pillNum, pillTxt);
      quickEl.appendChild(pill);

      const tocGroup = document.createElement("div");
      tocGroup.className = "doc-toc-group";

      const tocChLink = document.createElement("a");
      tocChLink.className = "doc-toc-chlink";
      tocChLink.href = `#${chapter.id}`;
      const chNum = document.createElement("span");
      chNum.className = "doc-toc-num mono";
      chNum.textContent = chapter.num;
      const chTxt = document.createElement("span");
      chTxt.textContent = ch.shortTitle;
      tocChLink.append(chNum, chTxt);
      tocGroup.appendChild(tocChLink);

      const tocSubList = document.createElement("div");
      tocSubList.className = "doc-toc-sublist";
      ch.sections.forEach((sec) => {
        const subLink = document.createElement("a");
        subLink.className = "doc-toc-sublink";
        subLink.href = `#${sec.id}`;
        const sNum = document.createElement("span");
        sNum.className = "mono";
        sNum.textContent = sec.num;
        const sTxt = document.createElement("span");
        sTxt.textContent = sec.title;
        subLink.append(sNum, sTxt);
        tocSubList.appendChild(subLink);
      });
      tocGroup.appendChild(tocSubList);
      tocEl.appendChild(tocGroup);

      const chBlock = document.createElement("section");
      chBlock.className = "doc-chapter glass-panel";
      chBlock.id = chapter.id;

      const chHeader = document.createElement("header");
      chHeader.className = "doc-chapter-head";

      const chBadge = document.createElement("span");
      chBadge.className = "showcase-tag mono";
      chBadge.textContent = `CHAPTER ${chapter.num}`;

      const chH2 = document.createElement("h2");
      chH2.textContent = ch.title;

      const chSub = document.createElement("p");
      chSub.className = "doc-chapter-sub";
      chSub.textContent = ch.subtitle;

      const chOverview = document.createElement("p");
      chOverview.className = "doc-chapter-overview";
      chOverview.textContent = ch.overview;

      const chTags = document.createElement("div");
      chTags.className = "guide-tags";
      ch.tags.forEach((t) => {
        const chip = document.createElement("span");
        chip.className = "mini-glass";
        chip.textContent = t;
        chTags.appendChild(chip);
      });

      chHeader.append(chBadge, chH2, chSub, chOverview, chTags);
      chBlock.appendChild(chHeader);

      const secList = document.createElement("div");
      secList.className = "doc-sub-list";

      ch.sections.forEach((sec) => {
        const card = document.createElement("article");
        card.className = "doc-sub-card glass-subcard";
        card.id = sec.id;

        const head = document.createElement("div");
        head.className = "doc-sub-head";

        const num = document.createElement("span");
        num.className = "step-num mono";
        num.textContent = sec.num;

        const titles = document.createElement("div");
        titles.className = "doc-sub-titles";

        const h3 = document.createElement("h3");
        h3.textContent = sec.title;

        const sub = document.createElement("p");
        sub.className = "doc-sub-subtitle";
        sub.textContent = sec.subtitle;

        titles.append(h3, sub);
        head.append(num, titles);
        card.appendChild(head);

        if (sec.summary) {
          const p = document.createElement("p");
          p.className = "guide-step-summary";
          p.textContent = sec.summary;
          card.appendChild(p);
        }

        if (sec.bullets && sec.bullets.length) {
          const ul = document.createElement("ul");
          ul.className = "guide-step-list";
          sec.bullets.forEach(([lead, body]) => {
            const li = document.createElement("li");
            const strong = document.createElement("strong");
            strong.textContent = lead;
            li.append(strong, document.createTextNode(body));
            ul.appendChild(li);
          });
          card.appendChild(ul);
        }

        if (sec.code) {
          const codeBox = document.createElement("div");
          codeBox.className = "guide-code-block";

          const codeHead = document.createElement("div");
          codeHead.className = "guide-code-head";

          const label = document.createElement("span");
          label.textContent = sec.code.label;

          const copyBtn = document.createElement("button");
          copyBtn.className = "copy-btn";
          copyBtn.type = "button";
          copyBtn.textContent = I18N[currentLang].copy;
          copyBtn.addEventListener("click", () => copyToClipboard(sec.code.text, copyBtn));

          codeHead.append(label, copyBtn);

          const pre = document.createElement("pre");
          const code = document.createElement("code");
          code.className = "mono";
          code.textContent = sec.code.text;
          pre.appendChild(code);

          codeBox.append(codeHead, pre);
          card.appendChild(codeBox);
        }

        if (sec.images && sec.images.length) {
          card.appendChild(buildGallery(sec.images, Boolean(sec.wideThree)));
        }

        if (sec.extraImages && sec.extraImages.length) {
          card.appendChild(buildGallery(sec.extraImages, true));
        }

        if (sec.callout) {
          const callout = document.createElement("div");
          callout.className = "guide-callout";
          callout.textContent = sec.callout;
          card.appendChild(callout);
        }

        secList.appendChild(card);
      });

      chBlock.appendChild(secList);
      articleEl.appendChild(chBlock);
    });

    setupTocTracking();
  }

  function applyLanguage(lang) {
    currentLang = lang === "en" ? "en" : "zh";
    safeStorageSet("headquarter-lang", currentLang);
    document.documentElement.lang = currentLang === "en" ? "en" : "zh-CN";
    document.title =
      currentLang === "en"
        ? "Complete Features & Illustrated Guide · Headquarter"
        : " · Headquarter";

    const dict = I18N[currentLang];
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key && dict[key]) el.textContent = dict[key];
    });

    const langBtn = document.getElementById("lang-toggle");
    if (langBtn) langBtn.textContent = currentLang === "en" ? "" : "EN";

    renderPage();
  }

  function init() {
    const savedTheme = safeStorageGet("headquarter-theme");
    if (savedTheme) applyTheme(savedTheme);

    const savedLang = safeStorageGet("headquarter-lang");
    if (savedLang) {
      currentLang = savedLang === "en" ? "en" : "zh";
    } else if (navigator.language && !navigator.language.toLowerCase().startsWith("zh")) {
      currentLang = "en";
    }

    document.getElementById("theme-toggle")?.addEventListener("click", () => {
      applyTheme(getResolvedTheme() === "dark" ? "light" : "dark");
    });

    document.getElementById("lang-toggle")?.addEventListener("click", () => {
      applyLanguage(currentLang === "zh" ? "en" : "zh");
    });

    document.getElementById("lightbox-backdrop")?.addEventListener("click", closeLightbox);
    document.getElementById("lightbox-close")?.addEventListener("click", closeLightbox);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeLightbox();
    });

    applyLanguage(currentLang);

    if (window.location.hash) {
      const target = document.getElementById(window.location.hash.slice(1));
      if (target) {
        requestAnimationFrame(() => target.scrollIntoView());
      }
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
