(() => {
  const REPO = ""; // TODO: set to your own "owner/repo" for release downloads
  const RELEASE_BASE = `https://github.com/${REPO}/releases/latest/download/`;

  const OS_DOWNLOADS = {
    macos: {
      file: "account-manager-macos-universal.dmg",
      zh: " macOS ",
      en: "Download for macOS",
    },
    windows: {
      file: "account-manager-windows-x64-setup.exe",
      zh: " Windows ",
      en: "Download for Windows",
    },
    android: {
      file: "account-manager-android-universal-release.apk",
      zh: " Android APK",
      en: "Download Android APK",
    },
    ios: {
      file: "account-manager-ios-unsigned.ipa",
      zh: " iOS IPA",
      en: "Download iOS IPA",
    },
  };

  const SHOWCASE_DATA = {
    group: {
      image: "./assets/desktop-group-chat.png",
      tag: "GROUP ORCHESTRATION",
      zh: {
        alt: " AI Group chatPreview",
        title: " AI G, ",
        desc: "Parallel, Review, A2A RelayCommander Dispatch(1–3 )Mode.  @Members, @, @, Web, Direct Protocol, Built-in Brain API/CLI,  PDF Preview. ",
        points: [
          "AutoAccount, FailedAutoSwitch",
          "Shared context, (Skills), This roundNew topic",
          "CustomGroup chatList, Attachment",
        ],
      },
      en: {
        alt: "Multi-AI group chat orchestration preview",
        title: "Bring AI assistants from different platforms into one group",
        desc: "Supports Parallel, Review Pipeline, A2A Relay, and Commander Delegation (1–3 rounds). Mention @member, @channel, or @all across web, protocol, built-in brain, and external API/CLI agents with inline PDF & media previews.",
        points: [
          "Auto-selects highest-quota account per channel with failure cooldown failover",
          "Shared context, reusable Skills, round summaries, and clean topic isolation",
          "Custom provider & group ordering plus drag-and-drop file uploads",
        ],
      },
    },
    overview: {
      image: "./assets/desktop-v05-overview.png",
      tag: "ISOLATED ACCOUNTS & QUOTA",
      zh: {
        alt: "AccountOverviewPreview",
        title: "Account, Status",
        desc: "Account, Sign In, Session. Rate limitedAutoAccount, . ",
        points: [
          "Direct Protocol WebView Switch, LightWeb",
          "AccountSign-in, /AutoRefresh",
          "ExportSessionCustom",
        ],
      },
      en: {
        alt: "Accounts overview and quota dashboard preview",
        title: "Native per-account isolation with live quota visibility",
        desc: "Every account runs in its own OS-native storage container with one-click login, session keep-alive, and live quota monitoring. Automatically switches to the next healthy account on exhaustion.",
        points: [
          "Switch seamlessly between lightweight protocol messaging and embedded WebView",
          "Track live remaining quotas and login health with scheduled refresh",
          "Session export/import and custom download directory support",
        ],
      },
    },
    proxy: {
      image: "./assets/desktop-v05-proxy-pool.png",
      tag: "CROSS-PLATFORM PROXY POOL",
      zh: {
        alt: "ProxiesAccount IP Preview",
        title: "macOS / Windows / iOS / Android Proxies",
        desc: "Built-in sing-box , ,  HTTP / HTTPS / SOCKS5 ,  IPv6 , Account IP. ",
        points: [
          " Resin {account}/{session}/{rand} , Rotate IP",
          " TUN, ",
          "ProxiesConfigureEnd-to-end encryptionSync, ",
        ],
      },
      en: {
        alt: "Cross-platform proxy pool preview",
        title: "Embedded sing-box proxy pool across desktop and mobile",
        desc: "Native sing-box on macOS, Windows, iOS, and Android. Import Clash/Base64 subscriptions, add HTTP/HTTPS/SOCKS5 nodes, chain global pre-proxies, and toggle IPv6 per account.",
        points: [
          "Resin {account}/{session}/{rand} templates with one-click IP rotation",
          "Desktop bypass-TUN option to avoid conflicts with system VPN tools",
          "Sync proxy pools across devices via end-to-end encrypted sync",
        ],
      },
    },
    roles: {
      image: "./assets/desktop-v05-cue-roles.png",
      tag: "MULTI-ROLE ISOLATION",
      zh: {
        alt: "Cue RoleSessionPreview",
        title: "AccountRole, ",
        desc: "AssistantConfigure, (Skills), ,  AI Group chatReview, . ",
        points: [
          "Session, ",
          " MCP ",
          "Built-in AI  Markdown Global Notebook, Session",
        ],
      },
      en: {
        alt: "Cue multi-role isolation preview",
        title: "Dedicated roles, Skills, and isolated memory per assistant",
        desc: "Assign distinct personas, Skills, and isolated contexts to assistants under the same provider. Chat 1-on-1 or drop them into group chats as reviewers, executors, or commanders.",
        points: [
          "Persistent conversation history and generated media files",
          "Attach external MCP servers and local Computer Use tools",
          "Built-in AI-accessible Markdown notebook for long-term memory",
        ],
      },
    },
  };

  const I18N = {
    zh: {
      skip: "",
      brand: "Headquarter",
      nav_showcase: "",
      nav_capabilities: "",
      nav_guide: "",
      nav_security: "",
      nav_download: "",
      nav_faq: "G",
      hero_badge: "Tauri 2  · Apache-2.0 ",
      hero_title_1: ", G",
      hero_title_2: ". ",
      hero_desc:
        " AI Accounts, Smart switch;  AI Group chat, Built-in Brain, /Remote PC,  MCP Sync. ",
      hero_cta_primary: "Headquarter",
      hero_cta_guide: "",
      hero_cta_source: " →",
      metric_platforms: "macOS · Win · ",
      metric_tools: " / Remote PC",
      metric_crypto: "Sync",
      hero_social_group: "QQ / WeChat community",
      hero_window_tag: "Multi-AI group chats",
      float_1_title: "Direct Protocol",
      float_1_desc: "LightDirect ·  WebView",
      float_2_title: " / Computer Use",
      services_title: "Built-in",
      service_ext: "Built-in Brain / API / CLI / Custom sites",
      showcase_kicker: " · Preview",
      showcase_title: "Sign-in, , Group chat, ",
      tab_group: " AI Group chat",
      tab_overview: "AccountOverview",
      tab_proxy: "Proxies",
      tab_roles: "Cue Role",
      cap_kicker: "v0.7.0 ",
      cap_title: ", ",
      b1_badge: "Built-in Brain & Computer Use",
      b1_title: "Remote PC",
      b1_desc:
        "Configure Magpie / OpenAI / OpenRouter / Gemini / DeepSeek / Ollama Built-in Brain,  Muse / Hark / Cue Automation. SyncEnd-to-end encryptionComputer Use. ",
      b2_badge: " MCP ",
      b2_title: " Claude Code  MCP",
      b2_desc:
        " 127.0.0.1  Bearer Token Auth HTTP MCP Server, CopyConfigure;  Stdio / HTTP  Playwright,  MCP . ",
      b3_badge: "Proxies",
      b3_title: "ProxiesRotate IP",
      b3_desc:
        " iOS / Android Built-in sing-box,  Clash/Base64 , IPv6,  TUN, Resin {account}/{session}/{rand} Rotate IP . ",
      b3_chip: "Rotate IP",
      b4_badge: " & Sync",
      b4_title: ", Sync",
      b4_desc:
        "Built-in Chrome / Edge (AutoUpdateWebAutomation); WeChat iLink  QQ Bot; , Docker / Cloudflare Workers Sync, WebDAV  AI  Markdown Global Notebook. ",
      b4_c1: "Chrome / Edge ",
      b4_c2: "WeChat iLink / QQ Bot",
      b4_c3: "Docker / CF Workers Sync",
      b4_c4: "AI Global Notebook",
      guide_kicker: "",
      guide_title: "6  × 18 ",
      guide_open_page: "Open →",
      gt_accounts: "Account Sign-In Cookie",
      gt_group: " AI Group chat Cue Role",
      gt_proxy: "Proxies IP",
      gt_sync: "Sync",
      gt_brain: "Brain · Computer Use · MCP",
      gt_ecosystem: " ·  · Note",
      hub_c1_desc: ", ChatGPT Dot OAuth / XiaodouDirect,  Import CookieGeneralSettings. ",
      hub_c2_desc: "Parallel / Review / A2A / Commander 4 , @Auto,  PDF  Cue Role. ",
      hub_c3_desc: "Built-in sing-box , , Resin Rotate IP  Clash Verge . ",
      hub_c4_desc: ", CF , Docker / CF Sync, WebDAV  .maam . ",
      hub_c5_desc: "6 Model, 10 , Computer Use,  MCP Configure. ",
      hub_c6_desc: "Chrome / Edge Update, WeChat iLink / QQ Bot, AI Global Notebook. ",
      sec_kicker: "",
      sec_title: "Account, ",
      sec_1_t: "",
      sec_1_d:
        "macOS / iOS  UUID WKWebsiteDataStore, Windows  WebView2 , Android  MULTI_PROFILE,  Cookie . ",
      sec_2_t: " AES-256-GCM",
      sec_2_d:
        ", Self-Hosted SyncEnd-to-end encryption, , . ",
      sec_3_t: "",
      sec_3_d:
        "BrowserAutomationBuilt-in,  Shell, , DeleteActions,  Cmd/Ctrl+Shift+Esc . ",
      sec_4_t: "",
      sec_4_d:
        " Apache-2.0 All, GitHub Actions , Update SHA-256 . ",
      dl_kicker: "",
      dl_title: "HeadquarterAll platforms",
      dl_sub: "AccountSign-in, Auto. ",
      dl_releases: "All →",
      dl_rec: "",
      dl_macos_req: "macOS 14+ · Apple Silicon & Intel ",
      dl_macos_btn: " DMG",
      dl_win_req: "Windows 10 / 11 · x64 ",
      dl_win_btn: "",
      dl_android_req: "Android 7.0+ ·  ABI(Built-in sing-box)",
      dl_android_btn: " APK",
      dl_ios_req: "iOS 17+ ·  IPA(, Built-in sing-box)",
      dl_ios_btn: " IPA",
      dl_ext_title: "Chrome / Edge Browser",
      dl_ext_desc: "AccountWebAutomation, Prepare & Open Extension FolderAutoUpdate. ",
      dl_ext_btn: " ZIP",
      dl_cf_btn: " CF Sync",
      tip_mac_q: "macOS ''''? ",
      tip_mac_a: "'Headquarter.app' /Applications .  Apple , RemoveNormalOpen: ",
      tip_win_q: "Windows SmartScreen  iOS ",
      tip_win_a:
        "Windows  SmartScreen ' → '( WebView2 , Win11 ); iOS  Sideloadly / SideStore / AltStore 'Settings →  → VPN Manage'. ",
      copy: "Copy",
      copied: "Copied",
      faq_kicker: "G",
      faq_title: "Community",
      faq_1_q: "HeadquarterAccount? ? ",
      faq_1_a:
        "Headquarter(Apache-2.0), HeadquarterSign In AI AccountConfigure API Key, . ",
      faq_2_q: "Configure'Built-in Brain'? ",
      faq_2_a:
        ". Desktop Control, Muse, Hark, Cue /Web AI Assistant, ConfigureModel API. ",
      faq_3_q: "AccountDedicated proxy? ",
      faq_3_a:
        ". iOS  Android Built-in sing-box , , AccountConfigure HTTP / HTTPS / SOCKS5 . ",
      faq_4_q: "Sync? ",
      faq_4_a:
        " Docker  ghcr.io/YOUR_ORG/headquarter-sync-server:latest,  Cloudflare Workers;  WebDAV. ",
      faq_5_q: " Bug ? ",
      faq_5_a: "Community,  GitHub Issues , . ",
      comm_title: "Community",
      comm_desc: " ·  · Account",
      comm_x_desc: ", ",
      comm_qq: "QQ group 1",
      comm_qq2: "QQ group 2",
      comm_wechat: "WeChat group 1",
      comm_wechat2: "WeChat group 2",
      comm_wechat_tip: "G",
      comm_wechat2_tip: "2G",
      comm_show_qr: "",
      comm_hide_qr: "Collapse",
      footer_sub: "Multi-Agent Account Manager",
      footer_releases: "",
      footer_issues: "",
    },
    en: {
      skip: "Skip to content",
      brand: "Headquarter",
      nav_showcase: "Preview",
      nav_capabilities: "Features",
      nav_guide: "Guide",
      nav_security: "Security",
      nav_download: "Download",
      nav_faq: "Community",
      hero_badge: "Tauri 2 Native · Apache-2.0 Open Source",
      hero_title_1: "Isolated AI Accounts,",
      hero_title_2: "Orchestrated in One Window.",
      hero_desc:
        "OS-native container isolation for every AI account with live quota failover, multi-AI group chats, built-in brain, local & remote Computer Use, bidirectional MCP bridge, and zero-knowledge sync.",
      hero_cta_primary: "Download Headquarter",
      hero_cta_guide: "Visual Guide",
      hero_cta_source: "Source Code →",
      metric_platforms: "macOS · Win · Mobile",
      metric_tools: "Local / Remote Control",
      metric_crypto: "Zero-Knowledge Sync",
      hero_social_group: "QQ / WeChat Groups",
      hero_window_tag: "Multi-AI Group Chat",
      float_1_title: "Direct Protocol Engine",
      float_1_desc: "Lightweight · Switchable WebView",
      float_2_title: "Local & Remote Control",
      services_title: "Built-In Providers",
      service_ext: "Built-in Brain / API / CLI / Custom Sites",
      showcase_kicker: "Live Interface Preview",
      showcase_title: "Sessions, quotas, group chats & proxies in one screen",
      tab_group: "Group Orchestration",
      tab_overview: "Accounts & Quotas",
      tab_proxy: "Proxy Pool",
      tab_roles: "Cue Multi-Roles",
      cap_kicker: "v0.7.0 Capabilities",
      cap_title: "More than an account switcher — an agent workbench",
      b1_badge: "Built-in Brain & Computer Use",
      b1_title: "Local & Cross-Device Computer Control",
      b1_desc:
        "Configure Magpie, OpenAI, OpenRouter, Gemini, DeepSeek, or Ollama as the built-in brain — or let Muse, Hark, and Cue drive desktop tools directly. Control desktops remotely from mobile with E2EE.",
      b2_badge: "Bidirectional MCP Bridge",
      b2_title: "Connect Claude Code & External MCP",
      b2_desc:
        "Expose a loopback HTTP MCP Server with Bearer Token auth for Claude Code and Codex, while connecting external Stdio / HTTP MCP servers like Playwright and Filesystem.",
      b3_badge: "Cross-Platform Proxy Pool",
      b3_title: "Embedded sing-box & IP Rotation",
      b3_desc:
        "Native sing-box built into macOS, Windows, iOS, and Android. Supports Clash/Base64 subscriptions, IPv6, bypass-TUN, Resin dynamic IP rotation, and global pre-proxy chaining.",
      b3_chip: "1-Click Rotate IP",
      b4_badge: "Companion & Zero-Knowledge Sync",
      b4_title: "Browser Extension, IM Channels & Realtime Sync",
      b4_desc:
        "Chrome/Edge sidebar companion with hot-update & page automation, WeChat iLink & QQ Bot remote messaging, LAN QR, Docker / Cloudflare Workers self-hosted sync, WebDAV, and AI Markdown notebook.",
      b4_c1: "Chrome / Edge Extension",
      b4_c2: "WeChat iLink & QQ Bot",
      b4_c3: "Docker / CF Workers Sync",
      b4_c4: "AI Global Notebook",
      guide_kicker: "Features & Illustrated Guide",
      guide_title: "6 Chapters × 18 Illustrated Walkthroughs",
      guide_open_page: "Open Full Illustrated Guide →",
      gt_accounts: "Accounts & Cookies",
      gt_group: "Group Chat & Cue Roles",
      gt_proxy: "Proxy Pool & Exit IPs",
      gt_sync: "Multi-Device & Mobile",
      gt_brain: "Brain · Control · MCP",
      gt_ecosystem: "Extension · IM · Notebook",
      hub_c1_desc: "Native isolation, ChatGPT Dot OAuth / Xiaodou direct protocol, Cookie import & settings.",
      hub_c2_desc: "4 orchestration modes, @channel auto-failover, inline PDF previews & Cue role binding.",
      hub_c3_desc: "Embedded sing-box across 4 OSes, 2-hop pre-proxy, Resin IP rotation & Clash Verge script.",
      hub_c4_desc: "LAN QR transfer, encrypted relay, Docker / CF Workers realtime sync, WebDAV & .maam.",
      hub_c5_desc: "6 LLM presets, 10 desktop tools + kill switch, E2EE remote control & bidirectional MCP.",
      hub_c6_desc: "Chrome/Edge sidebar companion with hot-updates, WeChat/QQ channels & AI Markdown notebook.",
      sec_kicker: "Security & Privacy",
      sec_title: "Your credentials stay strictly under local control",
      sec_1_t: "OS-Native Isolation",
      sec_1_d:
        "Dedicated UUID WKWebsiteDataStore on macOS/iOS, isolated WebView2 profiles on Windows, and MULTI_PROFILE on Android keep every account strictly separated.",
      sec_2_t: "Zero-Knowledge AES-256-GCM",
      sec_2_d:
        "LAN QR, relay, and self-hosted sync encrypt payloads locally before transit. Encryption keys never reach servers.",
      sec_3_t: "Approvals & Emergency Stop",
      sec_3_d:
        "Built-in blocklists and tiered approval policies protect shell, file writes, payments, and deletions. Press Cmd/Ctrl+Shift+Esc to halt immediately.",
      sec_4_t: "Open Source & Verified",
      sec_4_d:
        "Apache-2.0 licensed with transparent GitHub Actions builds across all four platforms and SHA-256 verified in-app updates.",
      dl_kicker: "Get Started",
      dl_title: "Download Headquarter for every platform",
      dl_sub: "In-place upgrades preserve all accounts and sessions. Recommended build is highlighted automatically.",
      dl_releases: "All Releases →",
      dl_rec: "For You",
      dl_macos_req: "macOS 14+ · Apple Silicon & Intel Universal",
      dl_macos_btn: "Download DMG",
      dl_win_req: "Windows 10 / 11 · x64 Installer",
      dl_win_btn: "Download Setup",
      dl_android_req: "Android 7.0+ · Universal APK (sing-box inside)",
      dl_android_btn: "Download APK",
      dl_ios_req: "iOS 17+ · Unsigned IPA (sideload, sing-box inside)",
      dl_ios_btn: "Download IPA",
      dl_ext_title: "Chrome / Edge Browser Companion",
      dl_ext_desc: "Sidebar multi-account chat & page automation with automatic hot-updates from the desktop app.",
      dl_ext_btn: "Download Extension ZIP",
      dl_cf_btn: "Deploy CF Sync Worker",
      tip_mac_q: "macOS says the app is damaged or unverified?",
      tip_mac_a: "Move Headquarter.app into /Applications first, then clear the quarantine attribute since builds are not Apple-notarized:",
      tip_win_q: "Windows SmartScreen or iOS sideloading notes",
      tip_win_a:
        "On Windows SmartScreen click More info → Run anyway (WebView2 runtime required, built into Win11). On iOS sideload via Sideloadly / SideStore / AltStore and trust the profile in Settings.",
      copy: "Copy",
      copied: "Copied",
      faq_kicker: "FAQ & Community",
      faq_title: "Questions & Community",
      faq_1_q: "What accounts does Headquarter use? Is it free?",
      faq_1_a:
        "Headquarter is 100% free and open source (Apache-2.0). Sign in with your own AI service accounts or API keys; quotas come from your providers.",
      faq_2_q: "Can I use Computer Use without configuring Built-in Brain?",
      faq_2_a:
        "Yes. Once enabled, Muse, Hark, and Cue can invoke desktop automation tools directly without requiring an external LLM API key.",
      faq_3_q: "Does mobile support per-account proxies too?",
      faq_3_a:
        "Yes. Both iOS and Android embed native sing-box for Clash/Base64 subscriptions, per-account nodes, and HTTP / HTTPS / SOCKS5 proxies.",
      faq_4_q: "How do I self-host zero-knowledge realtime sync?",
      faq_4_a:
        "Run ghcr.io/YOUR_ORG/headquarter-sync-server:latest via Docker or click Deploy CF Sync Worker above. LAN QR and WebDAV are also built in.",
      faq_5_q: "Where can I report bugs or request new platforms?",
      faq_5_a: "Join the community groups on the right or open an issue on GitHub with your version, OS, and repro steps.",
      comm_title: "Community",
      comm_desc: "Feedback · Platform requests · Multi-agent workflows",
      comm_x_desc: "Follow updates, release previews & tips",
      comm_qq: "QQ Group 1",
      comm_qq2: "QQ Group 2",
      comm_wechat: "WeChat Group 1",
      comm_wechat2: "WeChat Group 2",
      comm_wechat_tip: "Scan to add & join",
      comm_wechat2_tip: "Scan to join Group 2",
      comm_show_qr: "Show QR",
      comm_hide_qr: "Hide QR",
      footer_sub: "Multi-Agent Account Manager",
      footer_releases: "Releases",
      footer_issues: "Issues",
    },
  };

  let currentLang = "zh";
  let activeTab = "group";
  let activeQr = null;
  let detectedOs = detectOs();

  const QR_INFO = {
    qq2: {
      src: "./assets/community-qr-2.jpg",
      zh: "QQ group 2(1130656944)",
      en: "QQ Group 2 (1130656944)",
    },
    wechat2: {
      src: "./assets/community-wechat-qr-2.jpg",
      zh: "WeChat group 2(G)",
      en: "WeChat Group 2 (Scan to join)",
    },
    qq: {
      src: "./assets/community-qr.jpg",
      zh: "QQ group 1(1134249277)",
      en: "QQ Group 1 (1134249277)",
    },
    wechat: {
      src: "./assets/community-wechat-qr.jpg",
      zh: "WeChat group 1(G)",
      en: "WeChat Group 1 (Scan to join)",
    },
  };

  function detectOs() {
    const ua = navigator.userAgent || "";
    const platform = navigator.platform || "";
    if (/Android/i.test(ua)) return "android";
    if (/iPhone|iPad|iPod/i.test(ua) || (platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
      return "ios";
    }
    if (/Win/i.test(platform) || /Windows/i.test(ua)) return "windows";
    if (/Mac/i.test(platform) || /Mac OS/i.test(ua)) return "macos";
    return null;
  }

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

  function positionShowcaseSlider() {
    const slider = document.getElementById("showcase-slider");
    const activeBtn = document.querySelector('[data-tab-group="showcase"] .tab-btn.is-active');
    if (!slider || !activeBtn) return;
    slider.style.width = `${activeBtn.offsetWidth}px`;
    slider.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
  }

  function renderShowcase(tabKey, animate = true) {
    const entry = SHOWCASE_DATA[tabKey] || SHOWCASE_DATA.group;
    const copy = entry[currentLang];
    const img = document.getElementById("showcase-image");
    const badge = document.getElementById("showcase-badge");
    const heading = document.getElementById("showcase-heading");
    const desc = document.getElementById("showcase-copy");
    const pointsEl = document.getElementById("showcase-points");

    if (badge) badge.textContent = entry.tag;
    if (heading) heading.textContent = copy.title;
    if (desc) desc.textContent = copy.desc;

    if (pointsEl) {
      pointsEl.innerHTML = "";
      copy.points.forEach((text) => {
        const li = document.createElement("li");
        li.textContent = text;
        pointsEl.appendChild(li);
      });
    }

    if (img) {
      const applyImg = () => {
        img.src = entry.image;
        img.alt = copy.alt;
        img.classList.remove("is-switching");
      };
      if (animate && img.getAttribute("src") !== entry.image) {
        img.classList.add("is-switching");
        window.setTimeout(applyImg, 130);
      } else {
        applyImg();
      }
    }

    document.querySelectorAll('[data-tab-group="showcase"] .tab-btn').forEach((btn) => {
      const isCurrent = btn.dataset.tab === tabKey;
      btn.classList.toggle("is-active", isCurrent);
      btn.setAttribute("aria-selected", String(isCurrent));
    });

    positionShowcaseSlider();
  }

  function updateOsRecommendation() {
    const heroBtn = document.getElementById("hero-download-btn");
    const heroLabel = document.getElementById("hero-download-label");
    document.querySelectorAll(".dl-card").forEach((card) => {
      card.classList.toggle("is-recommended", card.dataset.os === detectedOs);
    });

    if (detectedOs && OS_DOWNLOADS[detectedOs] && heroBtn && heroLabel) {
      const target = OS_DOWNLOADS[detectedOs];
      heroBtn.setAttribute("href", `${RELEASE_BASE}${target.file}`);
      heroLabel.textContent = target[currentLang];
    } else if (heroBtn && heroLabel) {
      heroBtn.setAttribute("href", "#download");
      heroLabel.textContent = I18N[currentLang].hero_cta_primary;
    }
  }

  function syncQrDrawer() {
    const drawer = document.getElementById("qr-drawer");
    const titleEl = document.getElementById("qr-drawer-title");
    const imgEl = document.getElementById("qr-drawer-img");
    const dict = I18N[currentLang];

    document.querySelectorAll("[data-qr-toggle]").forEach((btn) => {
      const isOpen = activeQr === btn.dataset.qrToggle;
      btn.classList.toggle("is-open", isOpen);
      btn.setAttribute("aria-expanded", String(isOpen));
      btn.textContent = isOpen ? dict.comm_hide_qr : dict.comm_show_qr;
    });

    if (!drawer || !titleEl || !imgEl) return;
    if (!activeQr || !QR_INFO[activeQr]) {
      drawer.hidden = true;
      return;
    }

    const info = QR_INFO[activeQr];
    titleEl.textContent = info[currentLang];
    imgEl.src = info.src;
    imgEl.alt = info[currentLang];
    drawer.hidden = false;
  }

  function applyLanguage(lang) {
    currentLang = lang === "en" ? "en" : "zh";
    safeStorageSet("headquarter-lang", currentLang);
    document.documentElement.lang = currentLang === "en" ? "en" : "zh-CN";
    document.title =
      currentLang === "en"
        ? "Headquarter · Multi-Agent Account Manager"
        : "Headquarter · AI Account";

    const dict = I18N[currentLang];
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key && dict[key]) el.textContent = dict[key];
    });

    const langBtn = document.getElementById("lang-toggle");
    if (langBtn) langBtn.textContent = currentLang === "en" ? "" : "EN";

    updateOsRecommendation();
    renderShowcase(activeTab, false);
    syncQrDrawer();
  }

  async function fetchLatestRelease() {
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && typeof data.tag_name === "string" && data.tag_name.trim()) {
        const pill = document.getElementById("release-version");
        if (pill) pill.textContent = data.tag_name.trim();
      }
    } catch {
      // keep fallback version
    }
  }

  function setupSheenCards() {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    document.querySelectorAll(".sheen-card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        card.style.setProperty("--my", `${e.clientY - rect.top}px`);
      });
    });
  }

  function setupReveal() {
    const items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -32px 0px" }
    );
    items.forEach((el) => observer.observe(el));
  }

  function setupCopyButtons() {
    document.querySelectorAll("[data-copy-target], [data-copy-text]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const targetId = btn.getAttribute("data-copy-target");
        const directText = btn.getAttribute("data-copy-text");
        const text = targetId ? document.getElementById(targetId)?.textContent?.trim() : directText;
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
      });
    });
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

    document.querySelectorAll('[data-tab-group="showcase"] .tab-btn').forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        if (!tab || tab === activeTab) return;
        activeTab = tab;
        renderShowcase(tab, true);
      });
    });

    document.querySelectorAll("[data-qr-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.qrToggle;
        activeQr = activeQr === key ? null : key;
        syncQrDrawer();
      });
    });

    document.getElementById("qr-drawer-close")?.addEventListener("click", () => {
      activeQr = null;
      syncQrDrawer();
    });

    window.addEventListener("resize", positionShowcaseSlider);

    applyLanguage(currentLang);
    setupSheenCards();
    setupReveal();
    setupCopyButtons();
    fetchLatestRelease();

    requestAnimationFrame(positionShowcaseSlider);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(positionShowcaseSlider);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
