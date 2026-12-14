(function () {
  'use strict';

  var DATA = window.AC_DATA || {};
  var STORAGE_KEY = 'ai_career_stable_v1';
  var APP_VERSION = '2026.12-stable';

  function defaultState() {
    return {
      profile: {
        name: '',
        school: '',
        grade: '大二',
        major: '',
        targetRole: '',
        city: '',
        skills: { tech: 45, intern: 30, project: 40, algo: 35, info: 35 },
        checkinDates: [],
        points: 0
      },
      diagnosis: null,
      plan: null,
      practice: { mode: 'interview', current: 0, history: [] },
      packageResult: null,
      resume: { text: '', targetRole: '', jd: '', result: null },
      interview: { role: '', category: '技术面', round: null, lastScore: null },
      match: { resume: '', jd: '', city: '', industry: '', result: null },
      course: { track: 'frontend', completed: [], quizAnswers: null },
      assessment: null,
      applications: [],
      notes: [],
      posts: [],
      likedPosts: [],
      savedJobs: [],
      customJobs: [],
      login: null,
      settings: { fontSize: 'normal', reduceMotion: false }
    };
  }

  function loadState() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      var saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return base;
      Object.keys(base).forEach(function (key) {
        if (Array.isArray(base[key])) {
          if (Array.isArray(saved[key])) base[key] = saved[key];
        } else if (base[key] && typeof base[key] === 'object') {
          if (saved[key] && typeof saved[key] === 'object') {
            base[key] = Object.assign({}, base[key], saved[key]);
          }
        } else if (typeof saved[key] !== 'undefined') {
          base[key] = saved[key];
        }
      });
      var def = defaultState();
      base.profile.skills = Object.assign({}, def.profile.skills, (saved.profile && saved.profile.skills) || {});
      base.profile.checkinDates = Array.isArray(base.profile.checkinDates) ? base.profile.checkinDates : [];
      base.settings = Object.assign({}, def.settings, base.settings || {});
      return base;
    } catch (err) {
      return base;
    }
  }

  var state = loadState();
  var uiState = {
    assistantTab: 'diagnose',
    jobTab: 'opportunities',
    jobFilter: '全部',
    jobQuery: '',
    kbCategory: '全部',
    kbQuery: '',
    communityTopic: '全部'
  };
  var currentRoute = 'home';
  var swRegistration = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      toast('本地存储不可用，请检查浏览器隐私设置', 'warn');
      return false;
    }
  }

  function $(selector, scope) {
    return (scope || document).querySelector(selector);
  }

  function $$(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function nowLabel() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function clamp(num, min, max) {
    return Math.max(min, Math.min(max, Number(num) || 0));
  }

  function pct(value, total) {
    if (!total) return 0;
    return Math.round((value / total) * 100);
  }

  function safeUrl(url) {
    var u = String(url || '').trim();
    return /^https?:\/\//i.test(u) ? u : '#';
  }

  function toast(message, type) {
    var wrap = document.getElementById('toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'toast-wrap';
      wrap.className = 'toast-wrap';
      wrap.setAttribute('aria-live', 'polite');
      document.body.appendChild(wrap);
    }
    var item = document.createElement('div');
    item.className = 'toast ' + (type || '');
    item.textContent = message;
    wrap.appendChild(item);
    window.setTimeout(function () {
      item.style.opacity = '0';
      item.style.transform = 'translateY(6px)';
      window.setTimeout(function () { item.remove(); }, 220);
    }, 2600);
  }

  function copyText(text) {
    var value = String(text || '');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(function () { toast('已复制到剪贴板', 'ok'); }).catch(function () { fallbackCopy(value); });
    } else {
      fallbackCopy(value);
    }
  }

  function fallbackCopy(value) {
    try {
      var ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast('已复制到剪贴板', 'ok');
    } catch (err) {
      toast('复制失败，请手动选择文本', 'warn');
    }
  }

  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function fileNameDate() {
    return todayISO().replace(/-/g, '');
  }

  function applyPreferences() {
    document.documentElement.setAttribute('data-font', state.settings.fontSize === 'large' ? 'large' : 'normal');
    document.documentElement.setAttribute('data-motion', state.settings.reduceMotion ? 'reduce' : 'normal');
  }

  var ICONS = {
    home: '<path d="M3 10.8 12 3l9 7.8"/><path d="M5.5 9.5V21h13V9.5"/><path d="M9.5 21v-6h5v6"/>',
    sparkles: '<path d="m12 3-1.4 4.1L6.5 8.5l4.1 1.4L12 14l1.4-4.1 4.1-1.4-4.1-1.4L12 3Z"/><path d="m19 14-.8 2.2L16 17l2.2.8L19 20l.8-2.2L22 17l-2.2-.8L19 14Z"/><path d="m5 13-.7 1.8L2.5 15.5l1.8.7L5 18l.7-1.8 1.8-.7-1.8-.7L5 13Z"/>',
    building: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h2a2 2 0 0 1 2 2v10"/><path d="M8 7h4M8 11h4M8 15h4M8 19h4M2 21h20"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    course: '<path d="m3 6 9-3 9 3-9 3-9-3Z"/><path d="M7 8.5V14c3 2.7 7 2.7 10 0V8.5"/><path d="M21 6v8"/>',
    brain: '<path d="M9.5 4A3.5 3.5 0 0 0 6 7.5c0 .5.1 1 .3 1.4A3.5 3.5 0 0 0 5 12a3.5 3.5 0 0 0 1.7 3 3.5 3.5 0 0 0 2.3 5H12V4H9.5Z"/><path d="M14.5 4A3.5 3.5 0 0 1 18 7.5c0 .5-.1 1-.3 1.4A3.5 3.5 0 0 1 19 12a3.5 3.5 0 0 1-1.7 3 3.5 3.5 0 0 1-2.3 5H12V4h2.5Z"/><path d="M8 9h2M14 9h2M8 15h2M14 15h2"/>',
    clipboard: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    shield: '<path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10Z"/><path d="m9 12 2 2 4-5"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 1 1 5.8 1c0 2-2.9 2.2-2.9 4M12 18h.01"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/>',
    login: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2 7.5 14 3 9.6l6.2-.9L12 3Z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    flame: '<path d="M12 22c4 0 7-2.9 7-7 0-2.7-1.4-5.2-3.7-6.7.2 1.8-.8 3.4-2.3 4.2.1-3.6-1.6-7.1-4.5-9.5.1 3.1-1.2 5.7-3 8.1A6.8 6.8 0 0 0 5 15c0 4.1 3 7 7 7Z"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 9a7 7 0 0 1 11.5-2L20 12M4 12l2.4 5a7 7 0 0 0 11.5-2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    map: '<path d="M12 21s7-5.2 7-12a7 7 0 1 0-14 0c0 6.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>',
    message: '<path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="M10.3 3.6 2.2 17a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7h.01"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>'
  };

  function icon(name, size) {
    var path = ICONS[name] || ICONS.info;
    var s = size || 18;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }

  var NAV_GROUPS = [
    { label: '', items: [
      { route: 'home', href: '/', label: '首页', icon: 'home' },
      { route: 'assistant', href: '/assistant/', label: '助手', icon: 'sparkles' },
      { route: 'jobs', href: '/jobs/', label: '信息中枢', icon: 'building' },
      { route: 'kb', href: '/kb/', label: '知识库', icon: 'book' },
      { route: 'community', href: '/community/', label: '社区', icon: 'users' }
    ] },
    { label: '我的成长', items: [
      { route: 'profile', href: '/profile/', label: '个人档案', icon: 'user' },
      { route: 'resume', href: '/resume/', label: '简历工坊', icon: 'file' },
      { route: 'interview', href: '/interview/', label: '模拟面试', icon: 'mic' },
      { route: 'match', href: '/match/', label: '岗位匹配', icon: 'target' },
      { route: 'course', href: '/course/', label: '课程学习', icon: 'course' },
      { route: 'assessment', href: '/assessment/', label: '自我测评', icon: 'brain' },
      { route: 'apply', href: '/apply/', label: '投递清单', icon: 'clipboard' },
      { route: 'insight', href: '/insight/', label: '需求洞察', icon: 'chart' }
    ] },
    { label: '系统', items: [
      { route: 'admin', href: '/admin/', label: '管理', icon: 'shield' },
      { route: 'help', href: '/help/', label: '帮助', icon: 'help' },
      { route: 'settings', href: '/settings/', label: '设置', icon: 'settings' }
    ] }
  ];

  var ROUTE_MAP = {
    '/': 'home',
    '/assistant': 'assistant',
    '/jobs': 'jobs',
    '/kb': 'kb',
    '/community': 'community',
    '/profile': 'profile',
    '/resume': 'resume',
    '/interview': 'interview',
    '/match': 'match',
    '/course': 'course',
    '/assessment': 'assessment',
    '/apply': 'apply',
    '/insight': 'insight',
    '/admin': 'admin',
    '/help': 'help',
    '/settings': 'settings',
    '/login': 'login',
    '/404': '404'
  };

  function normalizeRoute(pathname) {
    var p = (pathname || '/').replace(/\/+$/, '') || '/';
    if (p.slice(-11) === '/index.html') p = p.slice(0, -11) || '/';
    if (p === '/index.html') p = '/';
    if (p === '/404.html') return '404';
    return ROUTE_MAP[p] || '404';
  }

  function getInitials(name) {
    var s = String(name || '').trim();
    if (!s) return '学';
    return s.slice(0, 1).toUpperCase();
  }

  function userDisplayName() {
    if (state.login && (state.login.name || state.login.email)) {
      return state.login.name || state.login.email.split('@')[0];
    }
    return state.profile.name || '同学';
  }

  function userRoleLabel() {
    if (state.login && state.login.role) return state.login.role;
    return '本地访客';
  }

  function profileCompleteness() {
    var p = state.profile;
    var fields = [p.name, p.school, p.grade, p.major, p.targetRole, p.city];
    var filled = fields.filter(function (v) { return String(v || '').trim().length > 0; }).length;
    return Math.round((filled / fields.length) * 100);
  }

  function streakCount() {
    var dates = Array.isArray(state.profile.checkinDates) ? state.profile.checkinDates.slice() : [];
    if (!dates.length) return 0;
    var set = {};
    dates.forEach(function (d) { set[d] = true; });
    var cursor = new Date();
    var today = todayISO();
    if (!set[today]) cursor.setDate(cursor.getDate() - 1);
    var count = 0;
    for (var i = 0; i < 366; i++) {
      var y = cursor.getFullYear();
      var m = String(cursor.getMonth() + 1).padStart(2, '0');
      var d = String(cursor.getDate()).padStart(2, '0');
      var key = y + '-' + m + '-' + d;
      if (!set[key]) break;
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }

  function pageHead(eyebrow, title, lead, actions) {
    return '<header class="page-head"><div><div class="page-eyebrow">' + icon('sparkles', 14) + ' ' + esc(eyebrow) + '</div><h1>' + esc(title) + '</h1><p class="page-lead">' + esc(lead) + '</p></div>' + (actions ? '<div class="page-actions">' + actions + '</div>' : '') + '</header>';
  }

  function pill(text, tone) {
    return '<span class="pill ' + (tone ? 'pill-' + tone : '') + '">' + esc(text) + '</span>';
  }

  function emptyState(title, desc) {
    return '<div class="empty-state"><strong>' + esc(title) + '</strong><span>' + esc(desc || '') + '</span></div>';
  }

  function noticeBox(text, tone) {
    var iconName = tone === 'warn' ? 'alert' : tone === 'accent' ? 'sparkles' : 'shield';
    return '<div class="notice ' + (tone || '') + '">' + icon(iconName, 17) + '<div>' + esc(text) + '</div></div>';
  }

  function statBox(label, value, note) {
    return '<div class="stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value">' + esc(value) + '</div>' + (note ? '<div class="stat-note">' + esc(note) + '</div>' : '') + '</div>';
  }

  function progressBar(value, tone) {
    var v = clamp(value, 0, 100);
    return '<div class="bar ' + (tone || '') + '" role="progressbar" aria-valuenow="' + v + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + v + '%"></i></div>';
  }

  function renderSidebar(route) {
    var html = '<aside class="sidebar" id="sidebar" aria-label="主导航">';
    html += '<div class="sidebar-head"><a href="/" class="brand-mark" aria-label="AI学职同伴首页">学</a><div class="brand-copy"><div class="brand-name"><a href="/">AI学职同伴</a></div><div class="brand-sub">面向双非学生的 AI Copilot</div></div></div>';
    html += '<nav class="sidebar-nav">';
    NAV_GROUPS.forEach(function (group) {
      if (group.label) html += '<div class="nav-group-label">' + esc(group.label) + '</div>';
      group.items.forEach(function (item) {
        var active = item.route === route ? ' active' : '';
        var badge = '';
        if (item.route === 'apply' && state.applications.length) badge = '<span class="nav-badge">' + state.applications.length + '</span>';
        if (item.route === 'jobs' && state.savedJobs.length) badge = '<span class="nav-badge">' + state.savedJobs.length + '</span>';
        html += '<a class="nav-item' + active + '" href="' + item.href + '"' + (active ? ' aria-current="page"' : '') + '>' + icon(item.icon, 17) + '<span>' + esc(item.label) + '</span>' + badge + '</a>';
      });
    });
    html += '</nav>';
    html += '<div class="sidebar-foot"><div class="sidebar-status"><span class="status-dot"></span><span>稳定公网版 · 本地保存</span></div>';
    if (state.login) {
      html += '<div class="user-mini"><div class="avatar">' + esc(getInitials(userDisplayName())) + '</div><div class="user-mini-copy"><div class="user-mini-name">' + esc(userDisplayName()) + '</div><div class="user-mini-role">' + esc(userRoleLabel()) + '</div></div><button class="logout-link" type="button" data-action="logout" title="退出登录" aria-label="退出登录">' + icon('logout', 16) + '</button></div>';
    } else {
      html += '<a class="user-mini" href="/login/"><div class="avatar">' + esc(getInitials(userDisplayName())) + '</div><div class="user-mini-copy"><div class="user-mini-name">' + esc(userDisplayName()) + '</div><div class="user-mini-role">点击登录 / 切换角色</div></div>' + icon('arrow', 15) + '</a>';
    }
    html += '</div></aside>';
    return html;
  }

  function renderShell(route) {
    var html = '<a class="skip-link" href="#main-content">跳到主要内容</a><div class="app-shell">';
    html += renderSidebar(route);
    html += '<div class="sidebar-overlay" id="sidebar-overlay" data-action="nav-close"></div>';
    html += '<div class="main-wrap">';
    html += '<header class="mobile-topbar"><button class="menu-btn" type="button" data-action="nav-toggle" aria-label="打开导航">' + icon('menu', 20) + '</button><a class="mobile-brand" href="/"><span class="brand-mark" style="width:28px;height:28px;border-radius:9px;font-size:13px">学</span><span>AI学职同伴</span></a><a class="icon-btn" href="/login/" aria-label="登录">' + icon('login', 17) + '</a></header>';
    html += '<main class="page-container" id="main-content" tabindex="-1"></main>';
    html += '<footer class="site-footer"><div class="footer-inner"><span>AI学职同伴 · 稳定公网版 ' + esc(APP_VERSION) + ' · 无外部资源依赖</span><span>数据仅保存在当前浏览器 · 请通过官方渠道核对招聘原文</span></div></footer>';
    html += '</div></div><div id="toast-wrap" class="toast-wrap" aria-live="polite"></div>';
    return html;
  }

  function renderApp() {
    applyPreferences();
    currentRoute = normalizeRoute(window.location.pathname);
    var app = document.getElementById('app');
    if (!app) return;
    if (currentRoute === 'login') {
      app.innerHTML = renderLoginPage();
      return;
    }
    app.innerHTML = renderShell(currentRoute);
    var page = document.getElementById('main-content');
    if (page) {
      var renderer = PAGE_RENDERERS[currentRoute] || PAGE_RENDERERS['404'];
      page.innerHTML = renderer();
    }
    window.scrollTo(0, 0);
  }

  function refreshPage() {
    renderApp();
  }

  function openModal(title, body, footer) {
    closeModal();
    var wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.id = 'app-modal';
    wrap.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div class="modal-head"><div><h2 id="modal-title" style="margin:0;font-size:20px">' + esc(title) + '</h2></div><button class="icon-btn" type="button" data-action="close-modal" aria-label="关闭">' + icon('close', 17) + '</button></div><div>' + body + '</div>' + (footer ? '<div class="form-actions">' + footer + '</div>' : '') + '</div>';
    document.body.appendChild(wrap);
    var first = wrap.querySelector('input, select, textarea, button');
    if (first) first.focus();
  }

  function closeModal() {
    var modal = document.getElementById('app-modal');
    if (modal) modal.remove();
  }

  var SKILL_DEFS = [
    { key: 'tech', name: '技术栈', target: 78 },
    { key: 'intern', name: '实习经历', target: 70 },
    { key: 'project', name: '项目经历', target: 78 },
    { key: 'algo', name: '算法能力', target: 72 },
    { key: 'info', name: '信息差', target: 68 }
  ];

  function recommendRoles(targetRole, major) {
    var text = String((targetRole || '') + ' ' + (major || '')).toLowerCase();
    if (/前端|front|web|全栈/.test(text)) return ['前端开发工程师', '全栈开发实习生', 'Web 产品开发'];
    if (/后端|java|go|python|软件|开发|计算机|程序/.test(text)) return ['后端开发工程师', '软件测试工程师', '研发实习生'];
    if (/数据|分析|统计|bi|算法/.test(text)) return ['数据分析师', '数据运营助理', 'BI 分析实习生'];
    if (/产品|运营|市场|媒体|传播|电商/.test(text)) return ['产品助理', '用户运营', '项目运营助理'];
    if (/财务|会计|审计|金融|经济/.test(text)) return ['财务助理', '审计助理', '商务运营'];
    return ['管培生 / 项目助理', '运营助理', '专业相关实习岗'];
  }

  function computeDiagnosis(form) {
    var fd = new FormData(form);
    var targetRole = String(fd.get('targetRole') || state.profile.targetRole || '目标岗位').trim();
    var major = String(fd.get('major') || state.profile.major || '').trim();
    var grade = String(fd.get('grade') || state.profile.grade || '大二');
    var skills = {};
    SKILL_DEFS.forEach(function (def) {
      skills[def.key] = clamp(fd.get('skill_' + def.key), 0, 100);
    });
    var radar = SKILL_DEFS.map(function (def) {
      return { key: def.key, name: def.name, current: skills[def.key], target: def.target, gap: Math.max(0, def.target - skills[def.key]) };
    });
    var readiness = Math.round(radar.reduce(function (sum, item) { return sum + item.current; }, 0) / radar.length);
    var result = {
      date: todayISO(),
      targetRole: targetRole,
      major: major,
      grade: grade,
      skills: skills,
      radar: radar,
      readiness: readiness,
      roles: recommendRoles(targetRole, major)
    };
    state.profile.grade = grade;
    state.profile.major = major;
    state.profile.targetRole = targetRole;
    state.profile.skills = skills;
    state.diagnosis = result;
    saveState();
    return result;
  }

  function renderDiagnosisResult(result) {
    if (!result) return '';
    var html = '<div class="card mt-16"><div class="card-title-row"><div><h3>五维能力雷达</h3><p class="card-sub">诊断结果已保存到当前浏览器，可继续生成成长路径。</p></div>' + pill('准备度 ' + result.readiness + '%', 'accent') + '</div>';
    html += '<div class="dim-list">';
    result.radar.forEach(function (item) {
      html += '<div class="dim-row"><div class="dim-name">' + esc(item.name) + '</div><div class="bar ' + (item.gap >= 40 ? '' : 'forest') + '"><i style="width:' + clamp(item.current, 0, 100) + '%"></i></div><div class="dim-score">' + item.current + '</div></div>';
    });
    html += '</div><div class="divider"></div>';
    html += '<div class="mb-12"><strong>优先补齐方向</strong><p class="small muted mb-0 mt-8">' + result.radar.slice().sort(function (a, b) { return b.gap - a.gap; }).slice(0, 2).map(function (x) { return x.name + '（差 ' + x.gap + ' 分）'; }).join('、') + '</p></div>';
    html += '<div><strong>建议关注岗位</strong><div class="tag-row mt-8">' + result.roles.map(function (r) { return pill(r, 'forest'); }).join('') + '</div></div>';
    html += '<div class="form-actions"><button class="btn btn-primary" type="button" data-action="assistant-tab" data-tab="plan">生成 30/60/90 天路径 ' + icon('arrow', 15) + '</button></div></div>';
    return html;
  }

  function buildPlan(diagnosis) {
    var d = diagnosis || {
      radar: SKILL_DEFS.map(function (def) { return { name: def.name, current: 40, gap: def.target - 40 }; })
    };
    var sorted = d.radar.slice().sort(function (a, b) { return b.gap - a.gap; });
    var first = sorted[0] ? sorted[0].name : '核心能力';
    var second = sorted[1] ? sorted[1].name : '项目经历';
    function action(id, type, title, desc) { return { id: id, type: type, title: title, desc: desc, done: false }; }
    var plan = {
      date: todayISO(),
      focus: [first, second],
      milestones: [
        {
          title: '0—30 天 · 夯实基础',
          dayRange: '0—30',
          actions: [
            action('p1a1', 'learn', '补齐 ' + first + ' 基础', '列出目标岗位 JD 中的 5 个高频要求，完成一套系统学习与错题整理。'),
            action('p1a2', 'project', '完成第一个可展示小作品', '范围小但完整：有 README、运行说明、截图或在线地址。'),
            action('p1a3', 'resume', '建立简历主版本', '把课程、社团、竞赛和项目按“背景—行动—结果”写成 1 页初稿。')
          ]
        },
        {
          title: '31—60 天 · 补强证据',
          dayRange: '31—60',
          actions: [
            action('p2a1', 'project', '围绕 ' + second + ' 做一次真实交付', '找老师、社团或小团队的真实问题，留下可核验的交付物。'),
            action('p2a2', 'interview', '完成 6 次模拟面试', '每周至少 2 次，使用 STAR 结构复盘知识盲区与表达问题。'),
            action('p2a3', 'info', '建立稳定信息渠道', '每周固定查看学校就业网、国家大学生就业服务平台和企业官方校招页。')
          ]
        },
        {
          title: '61—90 天 · 开始转化',
          dayRange: '61—90',
          actions: [
            action('p3a1', 'apply', '小批量定向投递', '优先选择匹配度较高的岗位，记录投递版本、时间和反馈。'),
            action('p3a2', 'learn', '按面试反馈迭代', '把被问到但答不好的问题整理成补强清单，一周内完成 70%。'),
            action('p3a3', 'offer', '复盘转化数据', '每周复盘投递数、回复率、面试率和主要失分点，调整方向。')
          ]
        }
      ]
    };
    state.plan = plan;
    saveState();
    return plan;
  }

  function renderPlanResult(plan) {
    if (!plan) return emptyState('还没有成长路径', '先完成破局诊断，再点击“生成成长路径”。');
    var html = '<div class="notice accent mb-16">' + icon('target', 17) + '<div><strong>本轮重点：</strong>' + esc((plan.focus || []).join('、')) + '。你可以勾选已完成的行动，进度会自动保存在本机。</div></div>';
    html += '<div class="timeline">';
    plan.milestones.forEach(function (m) {
      var doneCount = m.actions.filter(function (a) { return a.done; }).length;
      html += '<div class="timeline-item"><div class="flex items-center justify-between gap-8"><div><div class="timeline-day">' + esc(m.dayRange) + ' 天</div><h3 style="margin:0">' + esc(m.title) + '</h3></div>' + pill(doneCount + '/' + m.actions.length, doneCount === m.actions.length ? 'forest' : 'gold') + '</div>';
      m.actions.forEach(function (a) {
        html += '<label class="action-check"><input type="checkbox" data-plan-action="' + esc(a.id) + '"' + (a.done ? ' checked' : '') + '><span><strong>' + esc(a.title) + '</strong><br><span class="muted">' + esc(a.desc) + '</span></span></label>';
      });
      html += '</div>';
    });
    html += '</div><div class="form-actions"><button class="btn btn-secondary" type="button" data-action="plan-regenerate">重新生成路径</button><button class="btn btn-primary" type="button" data-action="assistant-tab" data-tab="practice">去实战练兵 ' + icon('arrow', 15) + '</button></div>';
    return html;
  }

  function practiceCategory(mode) {
    if (mode === 'algorithm') return '技术面';
    if (mode === 'project') return '行为面';
    return '综合面';
  }

  function renderPracticePanel() {
    var mode = state.practice.mode || 'interview';
    var labels = { interview: '模拟面试', algorithm: '算法刷题', project: '项目实战' };
    var category = practiceCategory(mode);
    var bank = (DATA.interviewBank && DATA.interviewBank[category]) || [];
    var idx = bank.length ? (Number(state.practice.current) || 0) % bank.length : 0;
    var q = bank[idx] || { q: '暂无题目', tips: [] };
    var html = '<div class="segmented mb-16" role="tablist" aria-label="练兵模式">';
    ['interview', 'algorithm', 'project'].forEach(function (m) {
      html += '<button class="seg-btn' + (m === mode ? ' active' : '') + '" type="button" data-action="practice-mode" data-mode="' + m + '">' + labels[m] + '</button>';
    });
    html += '</div>';
    html += '<div class="card"><div class="card-title-row"><div><div class="page-eyebrow">' + esc(category) + ' · 第 ' + (idx + 1) + ' / ' + bank.length + ' 题</div><h3>' + esc(q.q) + '</h3></div>' + pill(labels[mode], 'accent') + '</div>';
    html += '<div class="tag-row mb-12">' + (q.tips || []).map(function (t) { return pill(t, 'muted'); }).join('') + '</div>';
    html += '<form data-form="practice-save"><div class="field"><label for="practice-answer">你的回答</label><textarea id="practice-answer" name="answer" class="tall" placeholder="按 STAR 结构写下你的回答：背景 / 任务 / 行动 / 结果 / 复盘…" required></textarea></div><div class="form-grid mt-12"><div class="field"><label for="practice-score">自评分（1—5）</label><select id="practice-score" name="score"><option value="3">3 分 · 基本完整</option><option value="4">4 分 · 结构清晰</option><option value="5">5 分 · 证据充分</option><option value="2">2 分 · 还需补充</option><option value="1">1 分 · 暂未组织好</option></select></div><div class="field"><label>快速检查</label><div class="small muted">是否先给结论？是否有个人行动？是否有结果证据？</div></div></div><div class="form-actions"><button class="btn btn-primary" type="submit">' + icon('check', 15) + '保存本次练习</button><button class="btn btn-secondary" type="button" data-action="practice-next">换一题 ' + icon('refresh', 15) + '</button></div></form></div>';
    var history = state.practice.history || [];
    if (history.length) {
      html += '<div class="section-head"><div><h2>最近练习</h2><p>记录仅保存在当前浏览器。</p></div></div><div class="list-stack">';
      history.slice(0, 3).forEach(function (item) {
        html += '<div class="item-card"><div class="item-top"><div><div class="item-title">' + esc(item.question) + '</div><div class="item-sub">' + esc(item.time) + ' · ' + esc(item.category) + '</div></div>' + pill(item.score + ' 分', 'forest') + '</div><div class="item-body">' + esc(item.answer) + '</div></div>';
      });
      html += '</div>';
    }
    return html;
  }

  function buildPackageResult(text, targetRole) {
    var role = String(targetRole || state.profile.targetRole || '目标岗位').trim();
    var lines = String(text || '').split(/\r?\n|[；;]/).map(function (s) { return s.trim(); }).filter(Boolean);
    var strongVerbs = ['主导', '推进', '搭建', '优化', '完成', '设计', '分析', '实现', '组织'];
    var bullets = lines.slice(0, 6).map(function (line, index) {
      var cleaned = line.replace(/^(负责|参与|协助|做了|帮助)\s*/, '').replace(/[。；;]+$/, '');
      var verb = strongVerbs[index % strongVerbs.length];
      var hasNumber = /\d/.test(cleaned);
      return verb + cleaned + (hasNumber ? '。' : '，并补充真实量化结果（规模 / 效率 / 转化 / 评价）。');
    });
    if (!bullets.length) bullets = ['围绕 ' + role + ' 的核心要求，补充一段真实经历后再生成。'];
    var result = {
      date: todayISO(),
      role: role,
      bullets: bullets,
      star: {
        s: '场景：在什么背景、团队规模和约束下发生？',
        t: '任务：你需要解决的核心问题和目标是什么？',
        a: lines.slice(0, 3).join('；') || '行动：你具体采用了哪些方法、做了什么关键决策？',
        r: '结果：用真实数字说明交付、效率、转化或评价变化；最后补充一条复盘。'
      }
    };
    state.packageResult = result;
    saveState();
    return result;
  }

  function renderPackageResult(result) {
    if (!result) return emptyState('还没有包装结果', '粘贴一段真实经历，系统会按 STAR 结构生成可编辑草稿。');
    var text = result.bullets.join('\n') + '\n\nSTAR 提纲\nS ' + result.star.s + '\nT ' + result.star.t + '\nA ' + result.star.a + '\nR ' + result.star.r;
    var html = '<div class="card mt-16"><div class="card-title-row"><div><h3>简历要点草稿</h3><p class="card-sub">目标方向：' + esc(result.role) + '。请保留真实事实，不要编造数字。</p></div>' + pill('可编辑草稿', 'gold') + '</div><div class="code-block" id="package-output">' + esc(text) + '</div><div class="form-actions"><button class="btn btn-primary" type="button" data-action="copy-package">' + icon('copy', 15) + '复制全部</button><a class="btn btn-secondary" href="/resume/">去简历工坊</a></div></div>';
    return html;
  }

  function renderAssistantPage() {
    var tab = uiState.assistantTab;
    var valid = ['diagnose', 'plan', 'practice', 'info', 'package'];
    if (valid.indexOf(tab) === -1) tab = 'diagnose';
    var tabs = [['diagnose', '破局诊断'], ['plan', '路径规划'], ['practice', '实战练兵'], ['info', '信息差'], ['package', '成果包装']];
    var html = pageHead('AI 学职工作台', '把差距变成可执行的下一步', '无需登录，所有结果保存在当前浏览器。选择诊断、规划、练兵或成果包装开始。', '<a class="btn btn-secondary" href="/profile/">完善个人档案</a>');
    html += '<div class="tabs" role="tablist" aria-label="助手功能">';
    tabs.forEach(function (t) {
      html += '<button class="tab' + (t[0] === tab ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (t[0] === tab ? 'true' : 'false') + '" data-action="assistant-tab" data-tab="' + t[0] + '">' + t[1] + '</button>';
    });
    html += '</div><div class="tab-panel">';
    if (tab === 'diagnose') {
      var s = state.profile.skills || {};
      html += '<div class="split"><div class="card"><h3>五维差距扫描</h3><p class="small muted">用 2 分钟完成一次自评，系统会生成能力条、短板排序和岗位建议。</p><form data-form="diagnose"><div class="form-grid"><div class="field"><label for="d-grade">年级</label><select id="d-grade" name="grade">' + ['大一', '大二', '大三', '大四', '研究生', '已毕业'].map(function (g) { return '<option' + (g === state.profile.grade ? ' selected' : '') + '>' + g + '</option>'; }).join('') + '</select></div><div class="field"><label for="d-major">专业</label><input id="d-major" type="text" name="major" value="' + esc(state.profile.major) + '" placeholder="如：软件工程 / 电子商务"></div><div class="field full"><label for="d-target">目标岗位</label><input id="d-target" type="text" name="targetRole" value="' + esc(state.profile.targetRole) + '" placeholder="如：前端开发工程师（校招）" required></div></div><div class="divider"></div>';
      SKILL_DEFS.forEach(function (def) {
        html += '<div class="field mb-12"><label for="skill_' + def.key + '">' + def.name + ' 当前水平 <span class="muted">（建议目标 ' + def.target + '）</span></label><div class="range-row"><input id="skill_' + def.key + '" type="range" min="0" max="100" step="5" name="skill_' + def.key + '" value="' + clamp(s[def.key] != null ? s[def.key] : 40, 0, 100) + '" oninput="this.nextElementSibling.textContent=this.value"><span class="range-value">' + clamp(s[def.key] != null ? s[def.key] : 40, 0, 100) + '</span></div></div>';
      });
      html += '<div class="form-actions"><button class="btn btn-primary btn-lg" type="submit">' + icon('sparkles', 17) + '生成破局诊断</button></div></form></div><div>' + (state.diagnosis ? renderDiagnosisResult(state.diagnosis) : '<div class="card"><div class="empty-state" style="border:0;background:transparent"><strong>等待你的第一次诊断</strong><span>完成后将在这里显示能力差距与岗位建议。</span></div></div>') + '</div></div>';
    } else if (tab === 'plan') {
      var hasPlan = !!state.plan;
      html += '<div class="card mb-16"><div class="card-title-row"><div><h3>30 / 60 / 90 天成长路径</h3><p class="card-sub">' + (state.diagnosis ? '已读取你的诊断结果，将优先补齐差距最大的两个维度。' : '尚未完成诊断，将基于默认画像生成示例路径。') + '</p></div>' + (hasPlan ? pill('已生成', 'forest') : pill('待生成', 'gold')) + '</div><div class="form-actions"><button class="btn btn-primary" type="button" data-action="plan-generate">' + icon('sparkles', 15) + (hasPlan ? '重新生成路径' : '生成成长路径') + '</button><button class="btn btn-secondary" type="button" data-action="assistant-tab" data-tab="diagnose">先做诊断</button></div></div>';
      html += renderPlanResult(state.plan);
    } else if (tab === 'practice') {
      html += renderPracticePanel();
    } else if (tab === 'info') {
      html += noticeBox('以下机会来自已整理的高校就业信息源，仅作演示；投递前请打开原文核对截止时间与岗位要求。', 'warn');
      html += '<div class="list-stack mt-16">';
      DATA.opportunities.slice(0, 4).forEach(function (job) {
        html += '<div class="item-card"><div class="item-top"><div><div class="item-title">' + esc(job.company) + ' · ' + esc(job.title) + '</div><div class="item-sub">' + esc(job.degree) + ' · ' + esc(job.salary) + ' · 来源 ' + esc(job.sourceSite) + '</div></div><a class="btn btn-sm btn-secondary" href="' + esc(job.url) + '" target="_blank" rel="noopener">查看原文 ' + icon('external', 13) + '</a></div><div class="quote-box">' + esc(job.quote) + '</div></div>';
      });
      html += '</div><div class="form-actions"><a class="btn btn-primary" href="/jobs/">进入信息中枢 ' + icon('arrow', 15) + '</a></div>';
    } else if (tab === 'package') {
      html += '<div class="split"><div class="card"><h3>把经历讲成 STAR 故事</h3><p class="small muted">粘贴真实经历，用行动动词和结果证据重写，不虚构事实。</p><form data-form="package"><div class="field mb-12"><label for="pkg-role">目标岗位</label><input id="pkg-role" name="targetRole" type="text" value="' + esc(state.packageResult ? state.packageResult.role : state.profile.targetRole) + '" placeholder="如：产品经理 / 测试工程师"></div><div class="field"><label for="pkg-text">原始经历</label><textarea id="pkg-text" name="text" class="tall" placeholder="例如：负责社团公众号运营，策划了三期招新内容，报名人数增加…"></textarea><div class="field-hint">每行一段经历，建议保留真实数据。</div></div><div class="form-actions"><button class="btn btn-primary" type="submit">' + icon('sparkles', 15) + '生成包装草稿</button></div></form></div><div>' + renderPackageResult(state.packageResult) + '</div></div>';
    }
    html += '</div>';
    return html;
  }

  function renderHomePage() {
    var p = state.profile;
    var complete = profileCompleteness();
    var streak = streakCount();
    var hello = userDisplayName();
    var html = '<section class="hero"><div class="hero-kicker">' + icon('sparkles', 13) + ' 公开稳定版 · 无外部资源依赖</div><h1>' + esc(hello) + '，你的双非破局同伴</h1><p class="hero-lead">3 分钟看清能力差距，拿到一条能执行的成长路径。所有工具和记录都保存在当前浏览器，不依赖第三方字体、脚本或接口。</p><div class="hero-actions"><a class="btn btn-primary btn-lg" href="/assistant/?tab=diagnose">' + icon('target', 17) + '开始破局诊断</a><a class="btn btn-secondary btn-lg" href="/jobs/">' + icon('building', 17) + '查看信息中枢</a><a class="btn btn-ghost btn-lg" href="/resume/">简历工坊 ' + icon('arrow', 15) + '</a></div><div class="hero-metrics">' + statBox('档案完整度', complete + '%', complete < 100 ? '补全后推荐更准确' : '档案已完整') + statBox('连续打卡', streak + ' 天', '每天 +10 积分') + statBox('诊断状态', state.diagnosis ? '已完成' : '待开始', state.diagnosis ? '准备度 ' + state.diagnosis.readiness + '%' : '约 2 分钟') + statBox('投递记录', String(state.applications.length), state.applications.length ? '在投递清单管理' : '先积累目标岗位') + '</div></section>';
    if (complete < 100) {
      html += '<div class="mt-16">' + noticeBox('完善年级、专业和目标岗位后，诊断、匹配和岗位推荐会更贴合你的情况。', 'accent') + '</div>';
    }
    html += '<div class="section-head"><div><h2>六个核心工具</h2><p>从诊断到投递，按你的节奏逐步完成。</p></div><a class="link-accent" href="/assistant/">进入助手 ' + icon('arrow', 14) + '</a></div><section class="grid grid-3">';
    (DATA.features || []).forEach(function (f) {
      var href = f.href || ('/assistant/?tab=' + f.tab);
      html += '<a class="card card-lift feature-card" href="' + href + '"><div class="feature-icon">' + icon(f.key === 'jobs' ? 'building' : f.key, 20) + '</div><div><h3>' + esc(f.title) + '</h3><p>' + esc(f.desc) + '</p></div>' + icon('arrow', 16) + '</a>';
    });
    html += '</section>';
    html += '<div class="section-head"><div><h2>近期可核对机会</h2><p>带来源摘录的高校就业信息，投递前请打开原文确认。</p></div><a class="link-accent" href="/jobs/">查看全部 ' + icon('arrow', 14) + '</a></div><div class="grid grid-3">';
    (DATA.opportunities || []).slice(0, 3).forEach(function (job) {
      html += '<a class="card card-lift" href="' + esc(job.url) + '" target="_blank" rel="noopener"><div class="tag-row mb-12">' + pill(job.type, 'accent') + pill('来源 ' + job.sourceSite, 'muted') + '</div><h3>' + esc(job.company) + '</h3><p class="small muted">' + esc(job.title) + '</p><p class="small mb-0">' + esc(job.salary) + ' · ' + esc(job.degree) + '</p></a>';
    });
    html += '</div>';
    html += '<div class="section-head"><div><h2>权威政策信号</h2><p>公平就业与反歧视政策摘要，保留原文链接。</p></div><a class="link-accent" href="/jobs/">政策依据 ' + icon('arrow', 14) + '</a></div><div class="grid grid-2">';
    (DATA.policies || []).slice(0, 2).forEach(function (pol) {
      html += '<div class="card"><div class="tag-row mb-12">' + pill('政策依据', 'forest') + pill(pol.date || '官方发布', 'muted') + '</div><h3>' + esc(pol.title) + '</h3><p class="small muted">' + esc(pol.issuer) + '</p><div class="quote-box">' + esc(pol.quote) + '</div><div class="mt-12"><a class="link-accent" href="' + esc(pol.url) + '" target="_blank" rel="noopener">查看原文 ' + icon('external', 13) + '</a></div></div>';
    });
    html += '</div>';
    html += '<div class="section-head"><div><h2>从今天开始</h2><p>每次只做一个小动作，持续积累证据。</p></div></div><div class="grid grid-4">' + '<a class="card card-lift" href="/assessment/"><div class="stat-label">第 1 步</div><h3>认识自己</h3><p class="small muted mb-0">完成 16 题倾向测评</p></a>' + '<a class="card card-lift" href="/assistant/?tab=diagnose"><div class="stat-label">第 2 步</div><h3>找到差距</h3><p class="small muted mb-0">生成五维能力画像</p></a>' + '<a class="card card-lift" href="/resume/"><div class="stat-label">第 3 步</div><h3>整理证据</h3><p class="small muted mb-0">完成简历 ATS 诊断</p></a>' + '<a class="card card-lift" href="/apply/"><div class="stat-label">第 4 步</div><h3>管理投递</h3><p class="small muted mb-0">记录每一次反馈</p></a>' + '</div>';
    return html;
  }

  function allOpportunities() {
    return (state.customJobs || []).concat(DATA.opportunities || []);
  }

  function renderJobCards() {
    var jobs = allOpportunities();
    var filter = uiState.jobFilter || '全部';
    var query = String(uiState.jobQuery || '').trim().toLowerCase();
    if (filter === '已收藏') {
      jobs = jobs.filter(function (j) { return state.savedJobs.indexOf(j.id) !== -1; });
    } else if (filter !== '全部') {
      jobs = jobs.filter(function (j) { return j.type === filter || (j.tags || []).indexOf(filter) !== -1; });
    }
    if (query) {
      jobs = jobs.filter(function (j) {
        return [j.company, j.title, j.quote, j.degree, j.location, (j.tags || []).join(' ')].join(' ').toLowerCase().indexOf(query) !== -1;
      });
    }
    if (!jobs.length) return emptyState('没有匹配的机会', '可以切换筛选条件，或清除搜索关键词后重试。');
    return jobs.map(function (job) {
      var saved = state.savedJobs.indexOf(job.id) !== -1;
      var custom = job.custom ? pill('本地贡献', 'gold') : '';
      return '<article class="item-card"><div class="item-top"><div><div class="tag-row mb-12">' + pill(job.type || '机会', 'accent') + (job.tags || []).slice(0, 2).map(function (t) { return pill(t, 'muted'); }).join('') + custom + '</div><div class="item-title">' + esc(job.company) + ' · ' + esc(job.title) + '</div><div class="item-sub">' + esc(job.degree || '学历见原文') + ' · ' + esc(job.salary || '详见原文') + ' · 来源 ' + esc(job.sourceSite || '用户贡献') + '</div></div><button class="icon-btn" type="button" data-action="job-save" data-id="' + esc(job.id) + '" aria-label="' + (saved ? '取消收藏' : '收藏') + '" title="' + (saved ? '取消收藏' : '收藏') + '">' + icon('star', 16) + '</button></div>' + (job.quote ? '<div class="quote-box">' + esc(job.quote) + '</div>' : '') + '<div class="item-foot">' + (job.url && job.url !== '#' ? '<a class="btn btn-sm btn-primary" href="' + esc(safeUrl(job.url)) + '" target="_blank" rel="noopener">打开原文 ' + icon('external', 13) + '</a>' : '') + (job.quote ? '<button class="btn btn-sm btn-secondary" type="button" data-action="job-copy" data-id="' + esc(job.id) + '">' + icon('copy', 13) + '复制来源摘录</button>' : '') + (saved ? pill('已收藏', 'forest') : '') + '</div></article>';
    }).join('');
  }

  function renderJobsPage() {
    var tab = uiState.jobTab || 'opportunities';
    var tabs = [['opportunities', '机会岗位'], ['policies', '政策依据'], ['sources', '官方来源'], ['contribute', '贡献与审核']];
    var html = pageHead('信息中枢', '可核对的机会与证据', '宁缺毋滥：只展示能追溯来源的信息。投递前请打开原文确认最新状态。', '<a class="btn btn-secondary" href="/assistant/?tab=info">让助手筛选</a>');
    html += noticeBox('招聘信息具有时效性，以下内容为来源摘录与演示数据，不构成投递承诺；请以政府、高校就业网和企业官方原文为准。', 'warn');
    html += '<div class="tabs mt-16" role="tablist">';
    tabs.forEach(function (t) {
      html += '<button class="tab' + (t[0] === tab ? ' active' : '') + '" type="button" data-action="job-tab" data-tab="' + t[0] + '">' + t[1] + '</button>';
    });
    html += '</div><div class="tab-panel">';
    if (tab === 'opportunities') {
      html += '<div class="card flat mb-16"><div class="flex flex-wrap items-center justify-between gap-12"><div class="segmented" id="job-filters">';
      ['全部', '实习', '校招', '已收藏'].forEach(function (f) {
        html += '<button class="seg-btn' + (f === uiState.jobFilter ? ' active' : '') + '" type="button" data-action="job-filter" data-filter="' + f + '">' + f + '</button>';
      });
      html += '</div><div class="flex items-center gap-8" style="min-width:220px;flex:1;max-width:360px">' + icon('search', 16) + '<input type="search" data-search="job" value="' + esc(uiState.jobQuery) + '" placeholder="搜索公司、岗位或关键词" aria-label="搜索岗位"></div></div></div>';
      html += '<div class="grid grid-2" id="job-results">' + renderJobCards() + '</div>';
    } else if (tab === 'policies') {
      html += '<div class="list-stack">';
      (DATA.policies || []).forEach(function (pol) {
        html += '<article class="item-card"><div class="tag-row mb-12">' + pill('政策依据', 'forest') + pill(pol.date || '官方发布', 'muted') + '</div><div class="item-title">' + esc(pol.title) + '</div><div class="item-sub">' + esc(pol.issuer) + ' · 来源 ' + esc(pol.site) + '</div><div class="quote-box">' + esc(pol.quote) + '</div><div class="item-foot"><a class="btn btn-sm btn-primary" href="' + esc(pol.url) + '" target="_blank" rel="noopener">查看官方原文 ' + icon('external', 13) + '</a></div></article>';
      });
      html += '</div>';
    } else if (tab === 'sources') {
      html += '<div class="grid grid-3">';
      (DATA.sources || []).forEach(function (src) {
        html += '<a class="card card-lift" href="' + esc(src.url) + '" target="_blank" rel="noopener"><div class="tag-row mb-12">' + pill(src.category === 'gov' ? '政府与公共就业' : src.category === 'company' ? '企业官方' : '招聘平台', src.category === 'gov' ? 'forest' : 'gold') + '</div><h3>' + esc(src.name) + '</h3><p class="small muted">' + esc(src.desc) + '</p><span class="link-accent">访问来源 ' + icon('external', 13) + '</span></a>';
      });
      html += '</div>';
    } else {
      html += '<div class="split"><div class="card"><h3>贡献一条本地机会</h3><p class="small muted">本版本为纯静态站点，你添加的内容只保存在当前浏览器，不会上传服务器，也不会公开展示给其他人。</p><form data-form="custom-job"><div class="form-grid"><div class="field"><label for="cj-company">公司 / 机构</label><input id="cj-company" name="company" type="text" required placeholder="如：某科技有限公司"></div><div class="field"><label for="cj-title">岗位 / 机会名称</label><input id="cj-title" name="title" type="text" required placeholder="如：2027 届软件测试工程师"></div><div class="field"><label for="cj-type">类型</label><select id="cj-type" name="type"><option>校招</option><option>实习</option><option>竞赛</option><option>政策</option></select></div><div class="field"><label for="cj-url">原文链接</label><input id="cj-url" name="url" type="url" placeholder="https://…"></div><div class="field full"><label for="cj-quote">来源摘录 / 核对说明</label><textarea id="cj-quote" name="quote" placeholder="粘贴公告原文中的关键要求或摘录…"></textarea></div></div><div class="form-actions"><button class="btn btn-primary" type="submit">' + icon('plus', 15) + '保存到本地机会库</button></div></form></div><div class="card"><h3>我的本地贡献</h3>';
      if (!state.customJobs.length) {
        html += emptyState('还没有本地贡献', '左侧添加后会出现在“机会岗位”中。');
      } else {
        html += '<div class="list-stack">' + state.customJobs.map(function (j) {
          return '<div class="item-card"><div class="item-top"><div><div class="item-title">' + esc(j.company) + ' · ' + esc(j.title) + '</div><div class="item-sub">' + esc(j.type) + ' · 仅当前浏览器可见</div></div><button class="icon-btn" type="button" data-action="custom-job-delete" data-id="' + esc(j.id) + '" aria-label="删除">' + icon('trash', 15) + '</button></div></div>';
        }).join('') + '</div>';
      }
      html += '</div></div>';
    }
    html += '</div>';
    return html;
  }

  function renderKbList() {
    var category = uiState.kbCategory || '全部';
    var query = String(uiState.kbQuery || '').trim().toLowerCase();
    var list = (DATA.kbArticles || []).filter(function (a) {
      var catOk = category === '全部' || a.category === category;
      var text = [a.title, a.summary, a.content.join(' '), a.category].join(' ').toLowerCase();
      return catOk && (!query || text.indexOf(query) !== -1);
    });
    if (!list.length) return emptyState('没有找到相关条目', '换一个关键词或分类试试。');
    return list.map(function (a) {
      return '<details class="faq-item"><summary class="faq-q"><span>' + esc(a.title) + ' ' + pill(a.category, 'gold') + '</span>' + icon('chevron', 16) + '</summary><div class="faq-a"><p>' + esc(a.summary) + '</p>' + a.content.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div></details>';
    }).join('');
  }

  function renderKbPage() {
    var cats = ['全部', '简历', '面试', '求职策略', '双非破局', '政策', '学习方法'];
    var html = pageHead('知识库', '把经验变成可执行的方法', '12 篇本地知识卡片，覆盖简历、面试、求职节奏、双非破局与政策常识。', '<a class="btn btn-secondary" href="/assistant/?tab=diagnose">先做一次诊断</a>');
    html += '<div class="split"><div><div class="card flat mb-16"><div class="flex flex-wrap items-center justify-between gap-12"><div class="tabs" style="padding:4px" id="kb-cats">';
    cats.forEach(function (c) {
      html += '<button class="tab' + (c === uiState.kbCategory ? ' active' : '') + '" type="button" data-action="kb-category" data-category="' + c + '">' + c + '</button>';
    });
    html += '</div><div class="flex items-center gap-8" style="min-width:200px;flex:1;max-width:280px">' + icon('search', 16) + '<input type="search" data-search="kb" value="' + esc(uiState.kbQuery) + '" placeholder="搜索知识条目" aria-label="搜索知识库"></div></div></div><div id="kb-results">' + renderKbList() + '</div></div><aside class="card"><div class="card-title-row"><div><h3>我的笔记</h3><p class="card-sub">仅保存在当前浏览器</p></div>' + pill(String(state.notes.length) + ' 条', 'forest') + '</div><form data-form="note-add"><div class="field"><label for="note-content">记录一条复盘或待办</label><textarea id="note-content" name="content" placeholder="例如：本周投递 5 个岗位，记录回复率…" required></textarea></div><div class="form-actions"><button class="btn btn-primary btn-sm" type="submit">' + icon('plus', 14) + '添加笔记</button></div></form><div class="divider"></div>';
    if (!state.notes.length) {
      html += '<p class="small muted">还没有笔记。把面试问题、简历修改点或岗位线索记在这里。</p>';
    } else {
      html += '<div class="list-stack">' + state.notes.map(function (n) {
        return '<div class="item-card"><div class="item-top"><div class="item-sub">' + esc(n.time) + '</div><button class="icon-btn" style="width:29px;height:29px" type="button" data-action="note-delete" data-id="' + esc(n.id) + '" aria-label="删除笔记">' + icon('trash', 14) + '</button></div><div class="item-body" style="white-space:pre-wrap">' + esc(n.content) + '</div></div>';
      }).join('') + '</div>';
    }
    html += '</aside></div>';
    return html;
  }

  function combinedPosts() {
    var seed = (DATA.communitySeeds || []).map(function (p) {
      var liked = (state.likedPosts || []).indexOf(p.id) !== -1;
      return Object.assign({}, p, { liked: liked, likes: p.likes + (liked ? 1 : 0), seed: true });
    });
    var mine = (state.posts || []).map(function (p) { return Object.assign({}, p, { seed: false }); });
    return mine.concat(seed);
  }

  function renderCommunityPosts() {
    var topic = uiState.communityTopic || '全部';
    var posts = combinedPosts().filter(function (p) { return topic === '全部' || p.topic === topic; });
    if (!posts.length) return emptyState('这个话题还没有内容', '欢迎写下你的第一条经验。');
    return '<div class="grid grid-2">' + posts.map(function (p) {
      return '<article class="item-card"><div class="item-top"><div class="flex items-center gap-8"><div class="avatar" style="background:var(--accent)">' + esc(getInitials(p.author)) + '</div><div><div class="item-title">' + esc(p.author) + '</div><div class="item-sub">' + esc(p.school || '同学') + ' · ' + esc(p.time || '') + '</div></div></div>' + pill(p.topic, 'gold') + '</div><div class="item-body" style="font-size:13px;white-space:pre-wrap">' + esc(p.content) + '</div><div class="item-foot"><button class="btn btn-sm btn-secondary" type="button" data-action="community-like" data-id="' + esc(p.id) + '">' + icon('star', 13) + (p.liked ? '已赞 ' : '点赞 ') + p.likes + '</button>' + (p.seed ? pill('示例经验', 'muted') : '<button class="btn btn-sm btn-ghost" type="button" data-action="community-delete" data-id="' + esc(p.id) + '">' + icon('trash', 13) + '删除</button>') + '</div></article>';
    }).join('') + '</div>';
  }

  function renderCommunityPage() {
    var topics = ['全部', '实习经验', '简历修改', '面试复盘', '信息渠道', '双非破局', '心态调整'];
    var html = pageHead('同伴社区', '分享真实经验，少走一点弯路', '社区内容为本地示例与当前浏览器发布，不连接远程服务器，不会上传隐私数据。', '<a class="btn btn-secondary" href="/kb/">查看知识库</a>');
    html += '<div class="split"><div><div class="tabs mb-16" id="community-topics">';
    topics.forEach(function (t) {
      html += '<button class="tab' + (t === uiState.communityTopic ? ' active' : '') + '" type="button" data-action="community-topic" data-topic="' + t + '">' + t + '</button>';
    });
    html += '</div><div id="community-results">' + renderCommunityPosts() + '</div></div><aside class="card"><h3>发布一条经验</h3><p class="small muted">内容只保存在当前浏览器，可以在右侧随时删除。</p><form data-form="community-post"><div class="field mb-12"><label for="cp-author">昵称</label><input id="cp-author" name="author" type="text" value="' + esc(state.login ? userDisplayName() : state.profile.name) + '" placeholder="如：小林" required></div><div class="field mb-12"><label for="cp-topic">话题</label><select id="cp-topic" name="topic"><option>实习经验</option><option>简历修改</option><option>面试复盘</option><option>信息渠道</option><option>双非破局</option><option>心态调整</option></select></div><div class="field"><label for="cp-content">内容</label><textarea id="cp-content" name="content" placeholder="分享一条真实经验或复盘…" required></textarea></div><div class="form-actions"><button class="btn btn-primary" type="submit">' + icon('plus', 15) + '发布到本机</button></div></form></aside></div>';
    return html;
  }

  function renderCalendar() {
    var now = new Date();
    var year = now.getFullYear();
    var month = now.getMonth();
    var first = new Date(year, month, 1).getDay();
    var days = new Date(year, month + 1, 0).getDate();
    var today = todayISO();
    var html = '<div class="calendar">';
    ['日', '一', '二', '三', '四', '五', '六'].forEach(function (d) { html += '<div class="cal-head">' + d + '</div>'; });
    for (var i = 0; i < first; i++) html += '<div></div>';
    for (var day = 1; day <= days; day++) {
      var key = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      var cls = 'cal-day';
      if (state.profile.checkinDates.indexOf(key) !== -1) cls += ' active';
      if (key === today) cls += ' today';
      html += '<div class="' + cls + '">' + day + '</div>';
    }
    html += '</div>';
    return html;
  }

  function renderProfilePage() {
    var p = state.profile;
    var complete = profileCompleteness();
    var streak = streakCount();
    var checkedToday = p.checkinDates.indexOf(todayISO()) !== -1;
    var html = pageHead('个人档案', '让建议更贴近你的真实情况', '档案只保存在当前浏览器。填写年级、专业和目标岗位，诊断、匹配和规划会更准确。', '<button class="btn btn-secondary" type="button" data-action="profile-export">' + icon('download', 15) + '导出档案</button>');
    html += '<div class="grid grid-4 mb-16">' + statBox('档案完整度', complete + '%', complete === 100 ? '信息已完整' : '建议补全 6 项') + statBox('连续打卡', streak + ' 天', '每天 +10 积分') + statBox('累计积分', String(p.points || 0), '本地成长记录') + statBox('当前等级', p.points >= 100 ? '积分破百' : p.points >= 30 ? '坚持打卡' : '初来乍到', '继续积累解锁更多') + '</div>';
    html += '<div class="split"><div class="card"><div class="card-title-row"><div><h3>基本信息</h3><p class="card-sub">填写后会同步到诊断与目标岗位推荐</p></div>' + pill(complete + '% 完整', complete === 100 ? 'forest' : 'gold') + '</div><form data-form="profile-save"><div class="form-grid"><div class="field"><label for="pr-name">称呼</label><input id="pr-name" name="name" type="text" value="' + esc(p.name) + '" placeholder="如：小林"></div><div class="field"><label for="pr-school">学校</label><input id="pr-school" name="school" type="text" value="' + esc(p.school) + '" placeholder="如：某某大学"></div><div class="field"><label for="pr-grade">年级</label><select id="pr-grade" name="grade">' + ['大一', '大二', '大三', '大四', '研究生', '已毕业'].map(function (g) { return '<option' + (g === p.grade ? ' selected' : '') + '>' + g + '</option>'; }).join('') + '</select></div><div class="field"><label for="pr-major">专业</label><input id="pr-major" name="major" type="text" value="' + esc(p.major) + '" placeholder="如：软件工程"></div><div class="field"><label for="pr-role">目标岗位</label><input id="pr-role" name="targetRole" type="text" value="' + esc(p.targetRole) + '" placeholder="如：测试工程师"></div><div class="field"><label for="pr-city">期望城市</label><input id="pr-city" name="city" type="text" value="' + esc(p.city) + '" placeholder="如：广州 / 深圳 / 远程"></div></div><div class="form-actions"><button class="btn btn-primary" type="submit">' + icon('check', 15) + '保存档案</button><a class="btn btn-secondary" href="/assistant/?tab=diagnose">去做诊断</a></div></form></div><div><div class="card mb-16"><div class="card-title-row"><div><h3>每日打卡</h3><p class="card-sub">' + (checkedToday ? '今天已经完成打卡' : '完成后获得 10 积分') + '</p></div><button class="btn ' + (checkedToday ? 'btn-secondary' : 'btn-primary') + '" type="button" data-action="checkin"' + (checkedToday ? ' disabled' : '') + '>' + icon('flame', 15) + (checkedToday ? '今日已打卡' : '打卡 +10') + '</button></div>' + renderCalendar() + '</div>';
    html += '<div class="card"><h3>成长徽章</h3><div class="grid grid-2">';
    var badges = [
      ['初来乍到', '完成首次档案设置', complete > 0],
      ['坚持打卡', '连续打卡 ≥ 3 天', streak >= 3],
      ['打卡达人', '连续打卡 ≥ 7 天', streak >= 7],
      ['诊断完成', '完成一次破局诊断', !!state.diagnosis],
      ['简历就绪', '完成一次简历诊断', !!(state.resume && state.resume.result)],
      ['信息达人', '收藏至少 1 个机会', state.savedJobs.length > 0]
    ];
    badges.forEach(function (b) {
      html += '<div class="stat" style="opacity:' + (b[2] ? '1' : '.5') + '"><div class="stat-label">' + (b[2] ? icon('trophy', 15) + ' 已解锁' : '未解锁') + '</div><div class="strong small">' + esc(b[0]) + '</div><div class="stat-note">' + esc(b[1]) + '</div></div>';
    });
    html += '</div></div></div></div>';
    return html;
  }

  var KNOWN_SKILLS = ['javascript', 'typescript', 'react', 'vue', 'node.js', 'node', 'java', 'python', 'c++', 'sql', 'mysql', 'postgresql', 'redis', 'linux', 'git', 'docker', 'html', 'css', 'spring', 'django', 'flask', 'excel', 'tableau', 'power bi', '数据分析', '数据清洗', '需求分析', '产品设计', '原型', '项目管理', '软件测试', '自动化测试', '沟通', '协作', '英语', '算法', '数据结构', '机器学习', '人工智能', '财务分析', '会计', '审计', '新媒体', '文案', '用户运营', '内容运营', '产品运营'];

  function extractKeywords(jd, targetRole) {
    var source = String((jd || '') + ' ' + (targetRole || '')).toLowerCase();
    var found = KNOWN_SKILLS.filter(function (k) { return source.indexOf(k.toLowerCase()) !== -1; });
    var tokens = source.match(/[a-z][a-z0-9+#.-]{1,20}|[\u4e00-\u9fff]{2,6}/g) || [];
    var stop = ['我们', '岗位职责', '任职要求', '负责', '要求', '优先', '能力', '工作', '相关', '以上', '熟悉', '掌握', '良好', '具备', '以及', '能够', '进行', '参与', '完成', '团队', '公司', '专业', '学历', '本科', '经验', '能够', '具有', '优先考虑', '岗位', '招聘', '候选人', '机会', '包括', '支持', '进行', '根据', '通过'];
    var freq = {};
    tokens.forEach(function (t) {
      var w = t.toLowerCase();
      if (stop.indexOf(w) === -1 && w.length >= 2) freq[w] = (freq[w] || 0) + 1;
    });
    Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).forEach(function (w) {
      if (found.length < 8 && found.indexOf(w) === -1 && /^[a-z]/.test(w)) found.push(w);
    });
    return found.slice(0, 10);
  }

  function analyzeResume(text, jd, targetRole) {
    var body = String(text || '');
    var keywords = extractKeywords(jd, targetRole);
    var lower = body.toLowerCase();
    var matched = keywords.filter(function (k) { return lower.indexOf(k.toLowerCase()) !== -1; });
    var missing = keywords.filter(function (k) { return matched.indexOf(k) === -1; });
    var sections = ['教育', '项目', '实习', '技能', '证书', '校园', '经历', '自我评价'].filter(function (k) { return body.indexOf(k) !== -1; });
    var structure = Math.min(100, Math.round((sections.length / 5) * 100));
    var metricMatches = body.match(/\d+(?:\.\d+)?\s*(?:%|％|人|次|天|月|年|万|k|K|ms|秒|小时|倍|元|份|个)/g) || [];
    var metrics = Math.min(100, metricMatches.length * 28);
    var keywordScore = keywords.length ? Math.round((matched.length / keywords.length) * 100) : (targetRole ? 55 : 35);
    var actionVerbs = ['负责', '主导', '推动', '搭建', '完成', '设计', '优化', '分析', '实现', '组织', '协作', '策划', '开发', '测试', '上线'];
    var verbCount = actionVerbs.filter(function (v) { return body.indexOf(v) !== -1; }).length;
    var lengthScore = body.length >= 260 && body.length <= 1800 ? 100 : body.length >= 120 ? 70 : 35;
    var relevance = Math.round((Math.min(100, verbCount * 14) + lengthScore) / 2);
    var overall = Math.round(structure * 0.25 + metrics * 0.25 + keywordScore * 0.3 + relevance * 0.2);
    var suggestions = [];
    if (structure < 65) suggestions.push('补齐“教育背景 / 项目经历 / 实习经历 / 技能证书”等清晰标题，优先使用单栏结构。');
    if (metrics < 60) suggestions.push('每段经历至少补充一个真实量化结果，如人数、效率提升、转化率、周期或排名。');
    if (missing.length) suggestions.push('如与真实经历相符，把以下关键词自然写入项目或技能描述：' + missing.slice(0, 6).join('、') + '。');
    if (relevance < 65) suggestions.push('每段经历前使用行动动词，并写清你个人的职责，而不是只罗列团队事项。');
    if (!suggestions.length) suggestions.push('整体结构较完整。下一步可以围绕目标岗位删减无关内容，把最重要的证据放到前半页。');
    var lines = body.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l.length > 12; });
    var draftLines = lines.slice(0, 5).map(function (line) {
      return line.replace(/^(负责|参与|协助)/, '主导/推进').replace(/[。；;]+$/, '');
    });
    var draft = draftLines.length ? draftLines.join('\n') : '请先粘贴简历内容，系统会在这里生成可编辑要点草稿。';
    return {
      date: todayISO(),
      overall: overall,
      dimensions: [
        { name: '结构可读性', score: structure, weight: 25 },
        { name: '成果量化', score: metrics, weight: 25 },
        { name: '关键词覆盖', score: keywordScore, weight: 30 },
        { name: '岗位相关性', score: relevance, weight: 20 }
      ],
      keywords: keywords,
      matched: matched,
      missing: missing,
      sections: sections,
      draft: draft,
      suggestions: suggestions
    };
  }

  function renderResumeResult(result) {
    if (!result) return emptyState('等待 ATS 诊断', '导入或粘贴简历，填写目标岗位后生成诊断报告。');
    var html = '<div class="card"><div class="flex items-center justify-between gap-12 mb-16"><div><div class="stat-label">综合竞争力</div><div class="stat-value" style="font-size:38px">' + result.overall + '<span style="font-size:15px;color:var(--muted)"> / 100</span></div></div>' + pill(result.overall >= 75 ? '状态良好' : result.overall >= 55 ? '建议继续优化' : '需要重点补齐', result.overall >= 75 ? 'forest' : 'gold') + '</div>';
    html += '<div class="dim-list">';
    result.dimensions.forEach(function (d) {
      html += '<div class="dim-row"><div class="dim-name">' + esc(d.name) + '</div><div class="bar ' + (d.score >= 70 ? 'forest' : '') + '"><i style="width:' + clamp(d.score, 0, 100) + '%"></i></div><div class="dim-score">' + d.score + '</div></div>';
    });
    html += '</div><div class="divider"></div>';
    html += '<div class="mb-16"><strong>未覆盖关键词</strong><div class="tag-row mt-8">' + (result.missing.length ? result.missing.map(function (k) { return pill(k, 'danger'); }).join('') : pill('关键词覆盖良好', 'forest')) + '</div></div>';
    html += '<div><strong>优化建议</strong><ul class="small mt-8">' + result.suggestions.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>';
    html += '<div class="divider"></div><div class="card-title-row"><div><h3>简历要点草稿</h3><p class="card-sub">请保留真实事实，不要编造数据</p></div><div class="page-actions"><button class="btn btn-sm btn-secondary" type="button" data-action="resume-copy">' + icon('copy', 13) + '复制草稿</button><button class="btn btn-sm btn-secondary" type="button" data-action="resume-print">' + icon('download', 13) + '打印 / 存为 PDF</button></div></div><div class="code-block resume-print-area" id="resume-draft">' + esc(result.draft) + '</div></div>';
    return html;
  }

  function renderResumePage() {
    var r = state.resume;
    var html = pageHead('简历工坊', '让简历更容易被机器和 HR 读懂', '支持粘贴文本或导入 TXT / Markdown。诊断结果完全在浏览器本地计算，不上传简历。', '<a class="btn btn-secondary" href="/assistant/?tab=package">去成果包装</a>');
    html += '<div class="split"><div class="card"><h3>导入简历并填写目标岗位</h3><form data-form="resume-analyze"><div class="form-grid"><div class="field"><label for="rs-role">目标岗位</label><input id="rs-role" name="targetRole" type="text" value="' + esc(r.targetRole || state.profile.targetRole) + '" placeholder="如：前端开发工程师（校招）" required></div><div class="field"><label for="rs-file">导入文本文件（可选）</label><input id="rs-file" type="file" accept=".txt,.md,text/plain" data-file="resume"></div><div class="field full"><label for="rs-text">简历全文</label><textarea id="rs-text" name="text" class="tall" placeholder="粘贴教育背景、项目经历、实习经历、技能证书等内容…" required>' + esc(r.text) + '</textarea><div class="field-hint">PDF / DOCX 请复制文字后粘贴；本版本不会上传文件。</div></div><div class="field full"><label for="rs-jd">岗位 JD（可选，建议粘贴）</label><textarea id="rs-jd" name="jd" placeholder="粘贴目标岗位职责和任职要求，关键词匹配会更准确…">' + esc(r.jd) + '</textarea></div></div><div class="form-actions"><button class="btn btn-primary btn-lg" type="submit">' + icon('sparkles', 17) + '开始优化与评分</button><button class="btn btn-secondary" type="button" data-action="resume-sample">填入示例简历</button></div></form></div><div>' + renderResumeResult(r.result) + '</div></div>';
    return html;
  }

  function analyzeMatch(resume, jd, city, industry, targetRole) {
    var r = String(resume || '');
    var j = String(jd || '');
    var kws = extractKeywords(j, targetRole);
    var matched = kws.filter(function (k) { return r.toLowerCase().indexOf(k.toLowerCase()) !== -1; });
    var skill = kws.length ? Math.round((matched.length / kws.length) * 100) : 55;
    var experienceSignals = ['实习', '项目', '竞赛', '校园', '志愿', '作品', '团队', '负责', '主导'].filter(function (k) { return r.indexOf(k) !== -1; }).length;
    var experience = Math.min(100, 35 + experienceSignals * 12);
    var locationText = String(city || '');
    var location = !locationText ? 72 : ((j + ' ' + r).indexOf(locationText) !== -1 ? 95 : 62);
    var industryText = String(industry || '');
    var industryScore = !industryText ? 72 : ((j + ' ' + r).indexOf(industryText) !== -1 ? 92 : 60);
    var trajectory = Math.min(100, 40 + (targetRole && (j + ' ' + r).indexOf(targetRole) !== -1 ? 35 : 0) + matched.length * 5);
    var overall = Math.round(skill * 0.35 + experience * 0.2 + location * 0.1 + industryScore * 0.1 + trajectory * 0.25);
    var verdict = overall >= 75 ? '建议投递' : overall >= 55 ? '补齐后再投' : '暂不建议';
    var tone = overall >= 75 ? 'forest' : overall >= 55 ? 'gold' : 'danger';
    var missing = kws.filter(function (k) { return matched.indexOf(k) === -1; });
    return {
      date: todayISO(),
      overall: overall,
      verdict: verdict,
      tone: tone,
      dimensions: [
        { name: '技能匹配', score: skill },
        { name: '经验证据', score: experience },
        { name: '地域匹配', score: location },
        { name: '行业匹配', score: industryScore },
        { name: '职业轨迹', score: trajectory }
      ],
      matched: matched,
      missing: missing,
      advice: overall >= 75 ? '核心条件匹配度较高，可以结合简历版本尽快投递，并在面试中准备对应的项目证据。' : overall >= 55 ? '建议先补齐缺失关键词对应的真实经历或作品，再针对该岗位调整简历。' : '当前证据与该岗位差距较大，建议换一个更匹配的方向，或先完成一个相关项目。'
    };
  }

  function renderMatchResult(result) {
    if (!result) return emptyState('等待匹配报告', '粘贴简历与岗位 JD，生成五维匹配报告。');
    var html = '<div class="card"><div class="flex items-center justify-between gap-12 mb-16"><div><div class="stat-label">综合匹配度</div><div class="stat-value" style="font-size:38px">' + result.overall + '<span style="font-size:15px;color:var(--muted)">%</span></div></div>' + pill(result.verdict, result.tone) + '</div><div class="dim-list">';
    result.dimensions.forEach(function (d) {
      html += '<div class="dim-row"><div class="dim-name">' + esc(d.name) + '</div><div class="bar ' + (d.score >= 70 ? 'forest' : '') + '"><i style="width:' + clamp(d.score, 0, 100) + '%"></i></div><div class="dim-score">' + d.score + '</div></div>';
    });
    html += '</div><div class="divider"></div><p class="small">' + esc(result.advice) + '</p><div><strong>待补齐关键词</strong><div class="tag-row mt-8">' + (result.missing.length ? result.missing.map(function (k) { return pill(k, 'danger'); }).join('') : pill('关键词匹配良好', 'forest')) + '</div></div></div>';
    return html;
  }

  function renderMatchPage() {
    var m = state.match;
    var html = pageHead('岗位匹配', '投递前，先算清匹配度和差距', '基于简历与 JD 的关键词、经验、地域、行业和职业轨迹生成五维评分，完全本地计算。', '<a class="btn btn-secondary" href="/resume/">先优化简历</a>');
    html += '<div class="split"><div class="card"><h3>输入简历与岗位 JD</h3><form data-form="match-run"><div class="form-grid"><div class="field"><label for="mt-role">目标岗位</label><input id="mt-role" name="targetRole" type="text" value="' + esc(state.profile.targetRole) + '" placeholder="如：数据分析师"></div><div class="field"><label for="mt-city">期望地点</label><input id="mt-city" name="city" type="text" value="' + esc(m.city || state.profile.city) + '" placeholder="如：广州 / 远程"></div><div class="field"><label for="mt-industry">期望行业</label><input id="mt-industry" name="industry" type="text" value="' + esc(m.industry) + '" placeholder="如：互联网 / 制造业"></div><div class="field"><label for="mt-file">导入简历文本（可选）</label><input id="mt-file" type="file" accept=".txt,.md,text/plain" data-file="match"></div><div class="field full"><label for="mt-resume">简历文本</label><textarea id="mt-resume" name="resume" class="tall" placeholder="粘贴简历内容…" required>' + esc(m.resume || (state.resume && state.resume.text) || '') + '</textarea></div><div class="field full"><label for="mt-jd">岗位 JD</label><textarea id="mt-jd" name="jd" class="tall" placeholder="粘贴完整岗位描述与任职要求…" required>' + esc(m.jd) + '</textarea></div></div><div class="form-actions"><button class="btn btn-primary btn-lg" type="submit">' + icon('target', 17) + '生成匹配报告</button></div></form></div><div>' + renderMatchResult(m.result) + '</div></div>';
    return html;
  }

  function renderInterviewPage() {
    var iv = state.interview;
    var categories = Object.keys(DATA.interviewBank || {});
    var round = iv.round || [];
    var html = pageHead('模拟面试', '用一轮结构化练习，找到表达盲区', '从技术、行为、综合和英文题库中抽题，按 STAR 记录回答与自评分。', '<a class="btn btn-secondary" href="/resume/">先准备简历</a>');
    html += '<div class="card mb-16"><h3>生成本轮面试</h3><form data-form="interview-generate"><div class="form-grid"><div class="field"><label for="iv-role">目标岗位</label><input id="iv-role" name="role" type="text" value="' + esc(iv.role || state.profile.targetRole) + '" placeholder="如：Java 后端开发（校招）" required></div><div class="field"><label for="iv-cat">面试类型</label><select id="iv-cat" name="category">' + categories.map(function (c) { return '<option' + (c === iv.category ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div><div class="field"><label for="iv-count">本轮题数</label><select id="iv-count" name="count"><option value="2">2 题 · 快速热身</option><option value="3" selected>3 题 · 标准一轮</option><option value="4">4 题 · 强化训练</option></select></div></div><div class="form-actions"><button class="btn btn-primary" type="submit">' + icon('sparkles', 15) + '生成本轮面试</button>' + (round.length ? '<button class="btn btn-secondary" type="button" data-action="interview-shuffle">换一组题 ' + icon('refresh', 14) + '</button>' : '') + '</div></form></div>';
    if (!round.length) {
      html += emptyState('还没有进行中的面试', '填写目标岗位和面试类型，生成第一轮定向问题。');
      return html;
    }
    html += '<div class="notice accent mb-16">' + icon('info', 17) + '<div>本轮共 ' + round.length + ' 题。先写关键词，再按 STAR 补充具体行动与结果；提交后会保存自评分。</div></div>';
    html += '<form data-form="interview-save">';
    round.forEach(function (item, idx) {
      html += '<div class="card mb-16"><div class="card-title-row"><div><div class="page-eyebrow">第 ' + (idx + 1) + ' 题 · ' + esc(item.category) + '</div><h3>' + esc(item.q) + '</h3></div>' + pill('STAR', 'gold') + '</div><div class="tag-row mb-12">' + (item.tips || []).map(function (t) { return pill(t, 'muted'); }).join('') + '</div><div class="field"><label for="iv-ans-' + idx + '">你的回答</label><textarea id="iv-ans-' + idx + '" name="answer_' + idx + '" class="tall" placeholder="背景 / 任务 / 行动 / 结果 / 复盘…" required></textarea></div><div class="form-actions"><label class="small strong" for="iv-score-' + idx + '">自评分</label><select id="iv-score-' + idx + '" name="score_' + idx + '" style="width:auto"><option value="3">3 分 · 基本完整</option><option value="4">4 分 · 结构清晰</option><option value="5">5 分 · 证据充分</option><option value="2">2 分 · 需要补充</option><option value="1">1 分 · 尚未展开</option></select></div></div>';
    });
    html += '<div class="form-actions"><button class="btn btn-primary btn-lg" type="submit">' + icon('check', 17) + '提交本轮并保存评分</button></div></form>';
    if (iv.lastScore != null) {
      html += '<div class="notice mt-16">' + icon('trophy', 17) + '<div>上一轮平均自评分：<strong>' + esc(iv.lastScore) + ' / 5</strong>。建议优先重做得分最低的一题，把回答压缩成“结论—行动—结果”。</div></div>';
    }
    return html;
  }

  function currentTrack() {
    var id = state.course.track || 'frontend';
    return (DATA.courseTracks || []).filter(function (t) { return t.id === id; })[0] || (DATA.courseTracks || [])[0];
  }

  function renderCoursePage() {
    var track = currentTrack();
    if (!track) return emptyState('课程数据不可用', '请刷新页面重试。');
    var completed = (state.course.completed || []).filter(function (k) { return k.indexOf(track.id + ':') === 0; });
    var progress = pct(completed.length, track.modules.length);
    var html = pageHead('课程学习', '把学习资料变成可执行的学习包', '选择一个方向，按模块推进；包含学习清单、抽认卡和小测，全部离线可用。', '<a class="btn btn-secondary" href="/kb/">查看学习方法</a>');
    html += '<div class="tabs mb-16" role="tablist">';
    (DATA.courseTracks || []).forEach(function (t) {
      html += '<button class="tab' + (t.id === track.id ? ' active' : '') + '" type="button" data-action="course-track" data-track="' + t.id + '">' + esc(t.name) + '</button>';
    });
    html += '</div>';
    html += '<div class="grid grid-4 mb-16">' + statBox('学习方向', track.name, track.goal) + statBox('模块进度', progress + '%', completed.length + ' / ' + track.modules.length + ' 个模块') + statBox('抽认卡', String(track.cards.length) + ' 张', '点击卡片翻转') + statBox('小测', String(track.quiz.length) + ' 题', '提交后立即解析') + '</div>';
    html += '<div class="split"><div><div class="card mb-16"><div class="card-title-row"><div><h3>学习模块</h3><p class="card-sub">勾选已完成模块，进度自动保存</p></div>' + pill(progress + '%', 'forest') + '</div>' + progressBar(progress, 'forest') + '<div class="mt-16">';
    track.modules.forEach(function (m, idx) {
      var key = track.id + ':' + idx;
      var done = state.course.completed.indexOf(key) !== -1;
      html += '<label class="action-check"><input type="checkbox" data-course-module="' + esc(key) + '"' + (done ? ' checked' : '') + '><span><strong>模块 ' + (idx + 1) + '</strong> · ' + esc(m) + '</span></label>';
    });
    html += '</div></div>';
    html += '<div class="card"><h3>14 天学习节奏</h3><div class="timeline mt-12">';
    var checkpoints = ['第 1—3 天：建立知识地图，完成第一个基础模块', '第 4—7 天：完成一个最小练习或小作品', '第 8—11 天：围绕薄弱点做专项练习与错题整理', '第 12—14 天：完成小测、复盘并更新简历亮点'];
    checkpoints.forEach(function (c, i) {
      html += '<div class="timeline-item"><div class="timeline-day">阶段 ' + (i + 1) + '</div><div class="small">' + esc(c) + '</div></div>';
    });
    html += '</div></div></div><div>';
    html += '<div class="card mb-16"><h3>抽认卡</h3><div class="grid">';
    track.cards.forEach(function (card, i) {
      html += '<div class="flashcard" role="button" tabindex="0" data-action="flashcard" data-front="' + esc(card.front) + '" data-back="' + esc(card.back) + '"><div class="fc-label">卡片 ' + (i + 1) + ' · 点击翻转</div><div class="fc-text">' + esc(card.front) + '</div><div class="fc-hint">先回忆答案，再点击查看</div></div>';
    });
    html += '</div></div>';
    html += '<div class="card"><h3>随堂小测</h3><form data-form="course-quiz"><div class="mt-12">';
    track.quiz.forEach(function (q, qi) {
      var saved = state.course.quizAnswers && state.course.quizAnswers.track === track.id ? state.course.quizAnswers.answers[qi] : null;
      var submitted = !!(state.course.quizAnswers && state.course.quizAnswers.track === track.id && state.course.quizAnswers.submitted);
      html += '<div class="quiz-question"><div class="strong small">' + (qi + 1) + '. ' + esc(q.q) + '</div><div class="quiz-options">';
      q.options.forEach(function (opt, oi) {
        var cls = 'quiz-option';
        if (submitted) {
          if (oi === q.answer) cls += ' correct';
          else if (saved == oi && oi !== q.answer) cls += ' wrong';
        }
        html += '<label class="' + cls + '"><input type="radio" name="q_' + qi + '" value="' + oi + '"' + (saved == oi ? ' checked' : '') + ' required><span>' + esc(opt) + '</span></label>';
      });
      html += '</div>';
      if (submitted) html += '<div class="small mt-8 ' + (saved == q.answer ? 'forest-text' : 'accent-text') + '">' + (saved == q.answer ? '回答正确。' : '回答不正确。') + esc(q.explain) + '</div>';
      html += '</div>';
    });
    html += '</div><div class="form-actions"><button class="btn btn-primary" type="submit">' + icon('check', 15) + '提交并查看解析</button></div></form></div></div></div>';
    return html;
  }

  function renderAssessmentResult(result) {
    if (!result) return emptyState('还没有测评结果', '完成左侧 16 道题，生成你的兴趣、价值观与工作方式画像。');
    var html = '<div class="card"><div class="card-title-row"><div><h3>你的倾向画像</h3><p class="card-sub">' + esc(result.date) + ' · 结果仅用于自我探索</p></div>' + pill('已保存', 'forest') + '</div><div class="dim-list">';
    result.dimensions.forEach(function (d) {
      var value = Math.round(d.score * 20);
      html += '<div class="dim-row"><div class="dim-name">' + esc(d.name) + '</div><div class="bar forest"><i style="width:' + clamp(value, 0, 100) + '%"></i></div><div class="dim-score">' + d.score.toFixed(1) + '</div></div>';
    });
    html += '</div><div class="divider"></div><div class="mb-16"><strong>性格与工作偏好</strong><p class="small muted mt-8 mb-0">' + esc(result.summary) + '</p></div><div><strong>推荐探索方向</strong><div class="tag-row mt-8">' + result.tracks.map(function (t) { return pill(t, 'accent'); }).join('') + '</div></div><div class="notice mt-16">' + icon('info', 17) + '<div>测评结果不是职业定论。建议结合真实项目体验和岗位 JD，再做最终选择。</div></div></div>';
    return html;
  }

  function renderAssessmentPage() {
    var questions = DATA.assessmentQuestions || [];
    var html = pageHead('自我测评', '探索兴趣、价值观与工作方式', '16 道题，约 3 分钟。没有标准答案，请按第一感受选择。', '<a class="btn btn-secondary" href="/assistant/?tab=diagnose">继续做能力诊断</a>');
    html += '<div class="split"><div class="card"><h3>Likert 量表（1 = 非常不同意，5 = 非常同意）</h3><form data-form="assessment-run"><div class="mt-12">';
    var scale = ['1', '2', '3', '4', '5'];
    questions.forEach(function (q, idx) {
      var saved = state.assessment && state.assessment.answers && state.assessment.answers[q.id] ? state.assessment.answers[q.id] : 3;
      html += '<div class="likert"><div><div class="strong small">' + (idx + 1) + '. ' + esc(q.text) + '</div><div class="tiny muted">' + (q.dim === 'interest' ? '兴趣倾向' : q.dim === 'values' ? '价值取向' : '工作方式') + '</div></div><div class="likert-scale">';
      scale.forEach(function (n) {
        html += '<label title="' + n + ' 分"><input type="radio" name="' + q.id + '" value="' + n + '"' + (String(saved) === n ? ' checked' : '') + '>' + n + '</label>';
      });
      html += '</div></div>';
    });
    html += '</div><div class="form-actions"><button class="btn btn-primary btn-lg" type="submit">' + icon('brain', 17) + '生成我的画像</button></div></form></div><div>' + renderAssessmentResult(state.assessment) + '</div></div>';
    return html;
  }

  function renderApplyPage() {
    var statuses = ['待核对', '待人工投递', '已投递', '已回复', '已结束'];
    var apps = state.applications || [];
    var html = pageHead('投递清单', '把每一次投递变成可复盘的记录', '记录岗位、版本、匹配分和状态变化；支持导出 CSV。所有记录仅保存在当前浏览器。', '<button class="btn btn-secondary" type="button" data-action="apply-export">' + icon('download', 15) + '导出 CSV</button>');
    html += '<div class="grid grid-4 mb-16">' + statBox('全部记录', String(apps.length), '本地保存') + statBox('已投递', String(apps.filter(function (a) { return a.status === '已投递' || a.status === '已回复'; }).length), '含已回复') + statBox('已回复', String(apps.filter(function (a) { return a.status === '已回复'; }).length), '持续跟进') + statBox('待核对', String(apps.filter(function (a) { return a.status === '待核对' || a.status === '待人工投递'; }).length), '准备材料') + '</div>';
    html += '<div class="card mb-16"><h3>添加投递记录</h3><form data-form="apply-add"><div class="form-grid"><div class="field"><label for="ap-company">公司</label><input id="ap-company" name="company" type="text" required placeholder="公司 / 机构名称"></div><div class="field"><label for="ap-role">岗位名称</label><input id="ap-role" name="role" type="text" required placeholder="岗位名称"></div><div class="field"><label for="ap-link">岗位链接（可选）</label><input id="ap-link" name="link" type="url" placeholder="https://…"></div><div class="field"><label for="ap-score">匹配分（可选）</label><input id="ap-score" name="score" type="number" min="0" max="100" placeholder="0—100"></div><div class="field"><label for="ap-status">当前状态</label><select id="ap-status" name="status">' + statuses.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></div><div class="field"><label for="ap-note">备注</label><input id="ap-note" name="note" type="text" placeholder="联系人 / 截止时间 / 待补关键词"></div></div><div class="form-actions"><button class="btn btn-primary" type="submit">' + icon('plus', 15) + '添加到投递清单</button></div></form></div>';
    html += '<div class="kanban">';
    statuses.forEach(function (status) {
      var list = apps.filter(function (a) { return a.status === status; });
      html += '<section class="kanban-col"><div class="kanban-head"><span>' + status + '</span>' + pill(String(list.length), 'muted') + '</div>';
      if (!list.length) html += '<div class="small muted" style="padding:8px 4px">暂无记录</div>';
      list.forEach(function (app) {
        html += '<div class="kanban-card"><strong>' + esc(app.company) + '</strong><span class="small">' + esc(app.role) + '</span><p>' + (app.score ? '匹配分 ' + esc(app.score) + ' · ' : '') + esc(app.note || '暂无备注') + '</p><div class="kanban-actions"><select aria-label="更改状态" data-apply-status="' + esc(app.id) + '" style="padding:5px 7px;font-size:11px">' + statuses.map(function (s) { return '<option' + (s === app.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select><button class="icon-btn" style="width:29px;height:29px" type="button" data-action="apply-delete" data-id="' + esc(app.id) + '" aria-label="删除记录">' + icon('trash', 14) + '</button></div>' + (app.link ? '<div class="mt-8"><a class="link-accent" href="' + esc(safeUrl(app.link)) + '" target="_blank" rel="noopener">打开岗位 ' + icon('external', 12) + '</a></div>' : '') + '</div>';
      });
      html += '</section>';
    });
    html += '</div>';
    return html;
  }

  function renderInsightPage() {
    var survey = DATA.surveySummary || { branches: [], features: [], n: 0 };
    var apps = state.applications || [];
    var html = pageHead('需求洞察', 'AI 学职需求与个人成长洞察', '左侧为 174 份问卷的公开摘要，右侧为当前浏览器里的个人使用数据。所有图表均由本地 CSS 绘制，不依赖外部图表库。', '<button class="btn btn-secondary" type="button" data-action="insight-export">' + icon('download', 15) + '导出洞察数据</button>');
    html += '<div class="grid grid-4 mb-16">' + statBox('问卷样本', String(survey.n || 174), '2026 年调研摘要') + statBox('个人准备度', state.diagnosis ? state.diagnosis.readiness + '%' : '—', state.diagnosis ? '来自破局诊断' : '尚未诊断') + statBox('投递记录', String(apps.length), apps.filter(function (a) { return a.status === '已回复'; }).length + ' 条已回复') + statBox('本地行动', String(state.profile.checkinDates.length + state.notes.length + state.posts.length), '打卡 + 笔记 + 社区') + '</div>';
    html += '<div class="split"><div><div class="card mb-16"><div class="card-title-row"><div><h3>需求分层（N = ' + esc(survey.n || 174) + '）</h3><p class="card-sub">A 学习成长型 / B 求职冲刺型 / C 紧急求职型</p></div>' + pill('问卷摘要', 'forest') + '</div><div class="flex items-center gap-16 flex-wrap"><div class="donut"><div class="donut-copy"><strong>' + esc(survey.n || 174) + '</strong><span>份有效样本</span></div></div><div style="flex:1;min-width:190px">';
    (survey.branches || []).forEach(function (b) {
      html += '<div class="flex items-center justify-between gap-12 small" style="padding:5px 0"><span><strong>' + esc(b.code) + ' · ' + esc(b.label) + '</strong></span><span>' + esc(b.n) + ' 人 · ' + esc(b.pct) + '%</span></div>';
    });
    html += '</div></div><div class="divider"></div><div class="grid grid-3">';
    (survey.branches || []).forEach(function (b) {
      html += '<div class="stat"><div class="stat-label">' + esc(b.code) + ' 类 · ' + esc(b.pct) + '%</div><div class="strong small">' + esc(b.label) + '</div><div class="stat-note" style="margin-top:7px;line-height:1.55">' + esc(b.summary) + '</div></div>';
    });
    html += '</div></div><div class="card"><h3>高需求功能评分（5 分制）</h3><div class="chart-bars mt-16">';
    (survey.features || []).forEach(function (f) {
      html += '<div class="chart-row"><div class="small strong">' + esc(f.label) + '</div><div class="bar gold"><i style="width:' + Math.round((f.score / 5) * 100) + '%"></i></div><div class="dim-score">' + esc(f.score.toFixed(2)) + '</div></div>';
    });
    html += '</div><p class="tiny muted mt-16 mb-0">说明：问卷为分支设计，A 分支的痛点与学习功能题不适用于 B / C 分支，因此不合并不同题项。</p></div></div>';
    html += '<div><div class="card mb-16"><h3>我的行动漏斗</h3><div class="dim-list mt-16">';
    var steps = [['完成档案', profileCompleteness(), profileCompleteness() + '%'], ['完成诊断', state.diagnosis ? 100 : 0, state.diagnosis ? '已完成' : '待开始'], ['完成简历诊断', state.resume && state.resume.result ? 100 : 0, state.resume && state.resume.result ? state.resume.result.overall + ' 分' : '待开始'], ['记录投递', apps.length ? Math.min(100, apps.length * 20) : 0, apps.length + ' 条']];
    steps.forEach(function (s) {
      html += '<div class="dim-row"><div class="dim-name">' + esc(s[0]) + '</div><div class="bar ' + (s[1] >= 80 ? 'forest' : '') + '"><i style="width:' + clamp(s[1], 0, 100) + '%"></i></div><div class="dim-score">' + esc(s[2]) + '</div></div>';
    });
    html += '</div></div><div class="card mb-16"><h3>我的能力雷达记录</h3>' + (state.diagnosis ? '<div class="dim-list mt-16">' + state.diagnosis.radar.map(function (r) { return '<div class="dim-row"><div class="dim-name">' + esc(r.name) + '</div><div class="bar"><i style="width:' + clamp(r.current, 0, 100) + '%"></i></div><div class="dim-score">' + r.current + '</div></div>'; }).join('') + '</div>' : '<p class="small muted mt-12 mb-0">完成一次破局诊断后，这里会显示你的五维能力画像。</p>') + '</div><div class="card"><h3>投递状态分布</h3>';
    var statuses = ['待核对', '待人工投递', '已投递', '已回复', '已结束'];
    if (!apps.length) html += '<p class="small muted mt-12 mb-0">还没有投递记录。</p>';
    else {
      html += '<div class="chart-bars mt-16">' + statuses.map(function (s) { var c = apps.filter(function (a) { return a.status === s; }).length; return '<div class="chart-row"><div class="small strong">' + s + '</div><div class="bar forest"><i style="width:' + pct(c, apps.length) + '%"></i></div><div class="dim-score">' + c + '</div></div>'; }).join('') + '</div>';
    }
    html += '</div></div></div>';
    return html;
  }

  function renderAdminPage() {
    var html = pageHead('管理面板', '本地演示与数据检查', '本版本是纯静态站点，没有远程后台。这里用于查看和导出当前浏览器里的本地记录。', '<button class="btn btn-secondary" type="button" data-action="admin-export">' + icon('download', 15) + '导出全部本地数据</button>');
    html += noticeBox('管理员、教师审核和云端同步依赖远程服务，在稳定公网版中默认关闭。此页面只展示和检查本地数据，不会修改 GitHub Pages 内容。', 'warn');
    html += '<div class="grid grid-4 mt-16 mb-16">' + statBox('本地用户', state.login ? '已登录' : '访客', state.login ? userDisplayName() + ' · ' + userRoleLabel() : '点击登录切换角色') + statBox('本地机会', String(state.customJobs.length), '贡献与审核记录') + statBox('社区发布', String(state.posts.length), '当前浏览器本地内容') + statBox('投递记录', String(state.applications.length), '可导出 CSV') + '</div>';
    html += '<div class="card mb-16"><h3>本地贡献记录</h3>';
    if (!state.customJobs.length && !state.posts.length && !state.notes.length) {
      html += '<p class="small muted mt-12 mb-0">暂无本地贡献。可在“信息中枢 → 贡献与审核”、社区或知识库中创建。</p>';
    } else {
      html += '<div class="table-wrap mt-12"><table><thead><tr><th>类型</th><th>内容</th><th>时间</th></tr></thead><tbody>';
      state.customJobs.forEach(function (j) { html += '<tr><td>' + pill('本地机会', 'gold') + '</td><td>' + esc(j.company + ' · ' + j.title) + '</td><td>本地保存</td></tr>'; });
      state.posts.forEach(function (p) { html += '<tr><td>' + pill('社区帖子', 'accent') + '</td><td>' + esc(p.author + ' · ' + p.topic + ' · ' + p.content.slice(0, 48)) + '</td><td>' + esc(p.time) + '</td></tr>'; });
      state.notes.forEach(function (n) { html += '<tr><td>' + pill('知识笔记', 'forest') + '</td><td>' + esc(n.content.slice(0, 80)) + '</td><td>' + esc(n.time) + '</td></tr>'; });
      html += '</tbody></table></div>';
    }
    html += '</div><div class="card"><h3>系统状态</h3><div class="kv mt-12"><dt>版本</dt><dd>' + esc(APP_VERSION) + '</dd><dt>托管方式</dt><dd>GitHub Pages 静态 CDN</dd><dt>外部请求</dt><dd>无（页面与资源全部同源）</dd><dt>到期时间</dt><dd>无到期限制</dd><dt>数据存储</dt><dd>浏览器 localStorage</dd><dt>Service Worker</dt><dd>' + ('serviceWorker' in navigator ? '浏览器支持，可离线缓存' : '当前浏览器不支持') + '</dd></div></div>';
    return html;
  }

  function renderHelpPage() {
    var html = pageHead('帮助中心', '快速上手与常见问题', '这个版本的核心目标是稳定打开、离线可用、不依赖第三方资源。下面是你最可能需要知道的说明。', '<a class="btn btn-primary" href="/assistant/?tab=diagnose">立即开始</a>');
    html += '<div class="grid grid-4 mb-24">' + '<a class="card card-lift" href="/assistant/?tab=diagnose"><div class="stat-label">步骤 1</div><h3>能力诊断</h3><p class="small muted mb-0">完成五维自评</p></a>' + '<a class="card card-lift" href="/resume/"><div class="stat-label">步骤 2</div><h3>简历诊断</h3><p class="small muted mb-0">检查结构与关键词</p></a>' + '<a class="card card-lift" href="/jobs/"><div class="stat-label">步骤 3</div><h3>核对机会</h3><p class="small muted mb-0">查看来源摘录</p></a>' + '<a class="card card-lift" href="/apply/"><div class="stat-label">步骤 4</div><h3>管理投递</h3><p class="small muted mb-0">记录状态与复盘</p></a>' + '</div>';
    var faqs = [
      ['这个网站为什么更稳定？', '页面采用纯静态 HTML、CSS 和 JavaScript，托管在 GitHub Pages 全球 CDN，不加载 Google Fonts、第三方统计、外部脚本或远程 AI 接口，因此不会因为某个外部服务超时而卡住首屏。'],
      ['我的数据保存在哪里？会不会上传？', '所有档案、诊断、笔记、投递记录都保存在当前浏览器的 localStorage。站点没有远程后端，不会把内容上传到服务器；换浏览器或清除站点数据后不会同步。'],
      ['为什么换电脑后记录不见了？', '因为稳定公网版默认不做跨设备云同步。你可以到“设置”导出 JSON 文件，再在另一台设备上导入或保存。'],
      ['可以离线打开吗？', '首次访问后，Service Worker 会缓存页面和脚本。之后即使网络暂时中断，已访问过的页面也可能继续打开；清理浏览器缓存或使用隐私模式时不会保留离线缓存。'],
      ['岗位信息是实时的吗？', '站内岗位来自整理后的高校就业信息摘录，招聘状态会变化。投递前请点击“打开原文”，以政府、高校就业网和企业官方页面为准，并注意保护个人信息。'],
      ['登录是真的账号系统吗？', '不是远程账号系统。登录页提供本地角色演示，用于在侧栏和社区里显示不同身份，不会发送密码，也不能跨设备登录。请勿在本地演示中输入真实密码。'],
      ['为什么有些 AI 功能没有调用大模型？', '为了保证任何网络下都能打开，本版本使用本地规则引擎生成诊断、规划、ATS 分析、面试和匹配结果。它不虚构远程回答，结果更可控；完整 AI 能力可在网络允许时由项目维护者另行部署。'],
      ['模拟面试和匹配评分的依据是什么？', '依据你填写的文本、关键词覆盖、结构完整度、量化表达和自评结果计算，用于辅助整理思路，不代表真实招聘结论。'],
      ['如何避免简历隐私泄露？', '不要在不信任的设备上保存敏感信息；使用公共电脑后，请到“设置 → 清空所有本地数据”。']
    ];
    html += '<div class="split"><div><h2>常见问题</h2>';
    faqs.forEach(function (f, i) {
      html += '<details class="faq-item"' + (i === 0 ? ' open' : '') + '><summary class="faq-q"><span>' + esc(f[0]) + '</span>' + icon('chevron', 16) + '</summary><div class="faq-a">' + esc(f[1]) + '</div></details>';
    });
    html += '</div><div class="card"><h3>使用提示</h3><ul class="small muted mt-12"><li>先完善“个人档案”，诊断和岗位建议会更贴近你的情况。</li><li>所有按钮和表单都在浏览器本地运行，不需要登录。</li><li>如果某个外部岗位链接打不开，网站本身仍可正常使用，请直接搜索公司名称和岗位名称。</li><li>遇到显示异常，可先刷新页面；仍异常时到“设置”检查字体和动画选项。</li><li>招聘公告、截止时间和录取条件务必以官方原文为准。</li></ul><div class="divider"></div><h3>技术信息</h3><div class="kv mt-12"><dt>站点版本</dt><dd>' + esc(APP_VERSION) + '</dd><dt>运行方式</dt><dd>纯静态 + 本地存储</dd><dt>外部依赖</dt><dd>0</dd><dt>支持浏览器</dt><dd>Chrome / Edge / Safari / Firefox 现代版本</dd></div></div></div>';
    return html;
  }

  function renderSettingsPage() {
    var sizeKB = Math.max(1, Math.round(JSON.stringify(state).length / 1024));
    var html = pageHead('设置', '显示、数据与离线状态', '这里的设置只影响当前浏览器。字体放大和减少动画会立即生效。', '<button class="btn btn-secondary" type="button" data-action="settings-update">' + icon('refresh', 15) + '检查页面更新</button>');
    html += '<div class="split"><div><div class="card mb-16"><h3>显示设置</h3><div class="divider"></div><div class="flex items-center justify-between gap-16 mb-12"><div><div class="strong small">字体大小</div><div class="tiny muted">适合投影或视力不便时使用</div></div><div class="segmented"><button class="seg-btn' + (state.settings.fontSize !== 'large' ? ' active' : '') + '" type="button" data-action="settings-font" data-size="normal">标准</button><button class="seg-btn' + (state.settings.fontSize === 'large' ? ' active' : '') + '" type="button" data-action="settings-font" data-size="large">大号</button></div></div><div class="flex items-center justify-between gap-16"><div><div class="strong small">减少动画</div><div class="tiny muted">关闭卡片上浮与过渡动画</div></div><button class="btn btn-sm ' + (state.settings.reduceMotion ? 'btn-primary' : 'btn-secondary') + '" type="button" data-action="settings-motion">' + (state.settings.reduceMotion ? '已开启' : '关闭中') + '</button></div></div>';
    html += '<div class="card"><h3>本地数据</h3><div class="kv mt-12"><dt>当前存储</dt><dd>约 ' + sizeKB + ' KB</dd><dt>账号状态</dt><dd>' + (state.login ? esc(userDisplayName()) + ' · ' + esc(userRoleLabel()) : '本地访客') + '</dd><dt>离线缓存</dt><dd>' + (swRegistration ? 'Service Worker 已注册' : ('serviceWorker' in navigator ? '将在加载完成后启用' : '浏览器不支持')) + '</dd></div><div class="form-actions"><button class="btn btn-secondary" type="button" data-action="settings-export">' + icon('download', 15) + '导出全部数据</button><button class="btn btn-danger" type="button" data-action="settings-clear">' + icon('trash', 15) + '清空所有本地数据</button></div><p class="tiny muted mt-12 mb-0">清空会删除档案、诊断、简历、笔记、社区发布和投递记录，无法恢复。建议先导出备份。</p></div></div>';
    html += '<div><div class="card mb-16"><h3>稳定版说明</h3><div class="kv mt-12"><dt>站点类型</dt><dd>静态公网站点</dd><dt>托管平台</dt><dd>GitHub Pages</dd><dt>是否到期</dt><dd>无 2 个月到期限制</dd><dt>云同步</dt><dd>默认关闭</dd><dt>外部请求</dt><dd>0</dd></div></div><div class="card"><h3>隐私与安全</h3><p class="small muted mt-12">页面不会向任何第三方发送简历、笔记或个人档案。招聘原文链接只会在你主动点击时打开外部网站。</p><div class="notice">' + icon('shield', 17) + '<div>请勿在公共设备上保存真实手机号、身份证号或账号密码。</div></div></div></div></div>';
    return html;
  }

  function renderLoginPage() {
    var isLogged = !!state.login;
    var mode = uiState.loginMode || 'login';
    var html = '<div class="login-wrap"><div style="width:min(430px,100%)"><div class="login-card">';
    html += '<div class="login-logo">学</div><h1 style="text-align:center;font-size:26px">' + (isLogged ? '当前已登录' : (mode === 'login' ? '登录本地账号' : '创建本地账号')) + '</h1>';
    html += '<p class="small muted" style="text-align:center">' + (isLogged ? '你正在使用本地角色演示，数据仍保存在当前浏览器。' : '仅用于页面角色演示，不会发送密码，也不会跨设备同步。') + '</p>';
    if (isLogged) {
      html += '<div class="card flat mt-16" style="text-align:center"><div class="avatar" style="width:46px;height:46px;margin:0 auto 10px;font-size:16px">' + esc(getInitials(userDisplayName())) + '</div><div class="strong">' + esc(userDisplayName()) + '</div><div class="small muted">' + esc(state.login.email || '') + ' · ' + esc(userRoleLabel()) + '</div><div class="form-actions" style="justify-content:center"><a class="btn btn-primary" href="/">返回首页</a><button class="btn btn-secondary" type="button" data-action="logout">退出登录</button></div></div>';
    } else {
      html += '<form data-form="login-submit" class="mt-16"><input type="hidden" name="mode" value="' + mode + '">';
      if (mode === 'register') html += '<div class="field mb-12"><label for="lg-name">昵称</label><input id="lg-name" name="name" type="text" required placeholder="如：小林"></div>';
      html += '<div class="field mb-12"><label for="lg-email">邮箱</label><input id="lg-email" name="email" type="email" required placeholder="name@example.com"></div><div class="field"><label for="lg-password">密码（至少 6 位）</label><input id="lg-password" name="password" type="password" minlength="6" required placeholder="仅用于本地校验，不会保存"></div><div class="form-actions"><button class="btn btn-primary btn-lg" style="width:100%" type="submit">' + (mode === 'login' ? '登录' : '创建并登录') + '</button></div></form>';
      html += '<button class="btn btn-ghost" style="width:100%;margin-top:10px" type="button" data-action="login-mode" data-mode="' + (mode === 'login' ? 'register' : 'login') + '">' + (mode === 'login' ? '还没有账号？创建本地账号' : '已有账号？返回登录') + '</button>';
      html += '<div class="demo-accounts"><div class="small strong">快速体验角色（点击即登录）</div>';
      var demos = [['学生', 'student@demo.local', '小林', '学生'], ['高校老师', 'teacher@demo.local', '陈老师', '教师'], ['系统维护员', 'admin@demo.local', '管理员', '管理员']];
      demos.forEach(function (d) {
        html += '<button class="demo-account" type="button" data-action="demo-login" data-email="' + d[1] + '" data-name="' + d[2] + '" data-role="' + d[3] + '"><strong>' + d[0] + '</strong><span class="muted">' + d[1] + '</span><span>' + d[3] + '</span></button>';
      });
      html += '</div>';
    }
    html += '<div class="mt-16" style="text-align:center"><a class="link-accent" href="/">' + icon('arrow', 14) + ' 免登录直接使用全部工具</a></div>';
    html += '</div><p class="tiny muted" style="text-align:center;margin-top:16px">AI学职同伴 · 稳定公网版 · 所有数据只保存在当前浏览器</p></div></div>';
    return html;
  }

  function renderNotFoundPage() {
    var html = pageHead('404', '这个页面没有找到', '可能是链接写错或页面已调整。你可以返回首页，或从下方进入常用功能。', '<a class="btn btn-primary" href="/">返回首页</a>');
    html += '<div class="card"><div class="grid grid-4">' + '<a class="card card-lift" href="/assistant/"><h3>助手</h3><p class="small muted mb-0">诊断 / 规划 / 练兵</p></a>' + '<a class="card card-lift" href="/jobs/"><h3>信息中枢</h3><p class="small muted mb-0">机会与政策证据</p></a>' + '<a class="card card-lift" href="/resume/"><h3>简历工坊</h3><p class="small muted mb-0">ATS 诊断与优化</p></a>' + '<a class="card card-lift" href="/help/"><h3>帮助中心</h3><p class="small muted mb-0">使用说明与常见问题</p></a>' + '</div></div>';
    return html;
  }

  var PAGE_RENDERERS = {
    home: renderHomePage,
    assistant: renderAssistantPage,
    jobs: renderJobsPage,
    kb: renderKbPage,
    community: renderCommunityPage,
    profile: renderProfilePage,
    resume: renderResumePage,
    interview: renderInterviewPage,
    match: renderMatchPage,
    course: renderCoursePage,
    assessment: renderAssessmentPage,
    apply: renderApplyPage,
    insight: renderInsightPage,
    admin: renderAdminPage,
    help: renderHelpPage,
    settings: renderSettingsPage,
    '404': renderNotFoundPage
  };

  function refreshKeepScroll() {
    var y = window.scrollY || 0;
    renderApp();
    window.setTimeout(function () { window.scrollTo(0, y); }, 0);
  }

  function generateInterviewRound(role, category, count, seed) {
    var bank = (DATA.interviewBank && DATA.interviewBank[category]) || (DATA.interviewBank && DATA.interviewBank['综合面']) || [];
    var total = Math.min(Math.max(1, Number(count) || 3), bank.length || 1);
    var offset = Math.abs(Number(seed) || 0) % (bank.length || 1);
    var round = [];
    for (var i = 0; i < total; i++) {
      var item = bank[(offset + i) % (bank.length || 1)] || { q: '暂无题目', tips: [] };
      round.push({ q: item.q, tips: item.tips || [], category: category });
    }
    return { role: role, category: category, count: total, round: round };
  }

  function csvEscape(value) {
    return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';
  }

  function handleGlobalClick(event) {
    if (event.target && event.target.id === 'app-modal') {
      closeModal();
      return;
    }
    var el = event.target.closest ? event.target.closest('[data-action]') : null;
    if (!el) return;
    if (el.tagName === 'A' && el.getAttribute('href') && el.getAttribute('href') !== '#') return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (action === 'nav-toggle') {
      var sidebar = document.getElementById('sidebar');
      var overlay = document.getElementById('sidebar-overlay');
      if (sidebar) sidebar.classList.add('open');
      if (overlay) overlay.classList.add('show');
    } else if (action === 'nav-close') {
      var sb = document.getElementById('sidebar');
      var ov = document.getElementById('sidebar-overlay');
      if (sb) sb.classList.remove('open');
      if (ov) ov.classList.remove('show');
    } else if (action === 'close-modal') {
      closeModal();
    } else if (action === 'logout') {
      state.login = null;
      saveState();
      toast('已退出本地账号', 'ok');
      if (currentRoute === 'login') refreshPage();
      else window.location.href = '/';
    } else if (action === 'login-mode') {
      uiState.loginMode = el.getAttribute('data-mode') || 'login';
      refreshPage();
    } else if (action === 'demo-login') {
      state.login = { email: el.getAttribute('data-email') || '', name: el.getAttribute('data-name') || '演示用户', role: el.getAttribute('data-role') || '学生' };
      saveState();
      window.location.href = '/';
    } else if (action === 'assistant-tab') {
      uiState.assistantTab = el.getAttribute('data-tab') || 'diagnose';
      if (currentRoute === 'assistant') {
        try { history.replaceState(null, '', '/assistant/?tab=' + encodeURIComponent(uiState.assistantTab)); } catch (err) {}
      }
      refreshPage();
    } else if (action === 'plan-generate' || action === 'plan-regenerate') {
      buildPlan(state.diagnosis);
      refreshPage();
      toast('已生成 30/60/90 天成长路径', 'ok');
    } else if (action === 'practice-mode') {
      state.practice.mode = el.getAttribute('data-mode') || 'interview';
      state.practice.current = 0;
      saveState();
      refreshPage();
    } else if (action === 'practice-next') {
      var pCat = practiceCategory(state.practice.mode || 'interview');
      var pBank = (DATA.interviewBank && DATA.interviewBank[pCat]) || [];
      state.practice.current = (Number(state.practice.current) || 0) + 1;
      if (pBank.length) state.practice.current = state.practice.current % pBank.length;
      saveState();
      refreshPage();
    } else if (action === 'copy-package') {
      var pkgOut = document.getElementById('package-output');
      if (pkgOut) copyText(pkgOut.textContent || '');
    } else if (action === 'job-tab') {
      uiState.jobTab = el.getAttribute('data-tab') || 'opportunities';
      refreshPage();
    } else if (action === 'job-filter') {
      uiState.jobFilter = el.getAttribute('data-filter') || '全部';
      refreshPage();
    } else if (action === 'job-save') {
      var idx = state.savedJobs.indexOf(id);
      if (idx === -1) state.savedJobs.push(id); else state.savedJobs.splice(idx, 1);
      saveState();
      refreshKeepScroll();
      toast(idx === -1 ? '已收藏到本地' : '已取消收藏', 'ok');
    } else if (action === 'job-copy') {
      var found = allOpportunities().filter(function (j) { return j.id === id; })[0];
      if (found) copyText((found.quote || '') + '\n来源：' + (found.sourceUrl || found.url || ''));
    } else if (action === 'custom-job-delete') {
      state.customJobs = state.customJobs.filter(function (j) { return j.id !== id; });
      saveState();
      refreshPage();
      toast('已删除本地贡献', 'ok');
    } else if (action === 'kb-category') {
      uiState.kbCategory = el.getAttribute('data-category') || '全部';
      refreshPage();
    } else if (action === 'note-delete') {
      state.notes = state.notes.filter(function (n) { return n.id !== id; });
      saveState();
      refreshPage();
      toast('已删除笔记', 'ok');
    } else if (action === 'community-topic') {
      uiState.communityTopic = el.getAttribute('data-topic') || '全部';
      refreshPage();
    } else if (action === 'community-like') {
      var seed = (DATA.communitySeeds || []).filter(function (p) { return p.id === id; })[0];
      if (seed) {
        var li = state.likedPosts.indexOf(id);
        if (li === -1) state.likedPosts.push(id); else state.likedPosts.splice(li, 1);
      } else {
        var post = state.posts.filter(function (p) { return p.id === id; })[0];
        if (post) {
          post.liked = !post.liked;
          post.likes = Math.max(0, (Number(post.likes) || 0) + (post.liked ? 1 : -1));
        }
      }
      saveState();
      var listEl = document.getElementById('community-results');
      if (listEl) listEl.innerHTML = renderCommunityPosts();
    } else if (action === 'community-delete') {
      state.posts = state.posts.filter(function (p) { return p.id !== id; });
      saveState();
      refreshPage();
      toast('已删除本地帖子', 'ok');
    } else if (action === 'checkin') {
      var today = todayISO();
      if (state.profile.checkinDates.indexOf(today) === -1) {
        state.profile.checkinDates.push(today);
        state.profile.points = (Number(state.profile.points) || 0) + 10;
        saveState();
        refreshPage();
        toast('打卡成功，积分 +10', 'ok');
      }
    } else if (action === 'profile-export') {
      downloadFile('AI学职同伴-个人档案-' + fileNameDate() + '.json', JSON.stringify(state.profile, null, 2), 'application/json;charset=utf-8');
      toast('已导出个人档案', 'ok');
    } else if (action === 'resume-sample') {
      var sampleText = ['教育背景：某某大学 软件工程 本科 2023.09—2027.06', '项目经历：校园二手交易平台（个人项目）', '负责前端页面开发与接口联调，使用 React、TypeScript 和 Node.js 完成商品发布、搜索与收藏流程。', '通过图片懒加载和列表分页，将首屏加载时间从 3.2 秒优化到 1.5 秒；上线后累计 120 名同学使用。', '实习经历：某科技有限公司 前端开发实习生 2026.07—2026.09', '参与运营后台组件开发，独立完成 6 个业务页面，配合测试修复 15 个问题。', '技能证书：JavaScript、TypeScript、React、Git、英语 CET-6'].join('\n');
      var sampleJd = ['岗位职责：负责 Web 前端页面开发、组件封装与性能优化；与产品、后端协作完成需求交付。', '任职要求：熟悉 HTML、CSS、JavaScript、TypeScript、React，了解 Git 和前端工程化，具备良好的沟通与协作能力。'].join('\n');
      var rsText = document.getElementById('rs-text');
      var rsRole = document.getElementById('rs-role');
      var rsJd = document.getElementById('rs-jd');
      if (rsText) rsText.value = sampleText;
      if (rsRole) rsRole.value = '前端开发工程师（校招）';
      if (rsJd) rsJd.value = sampleJd;
      toast('已填入示例简历与 JD，可继续修改后诊断', 'ok');
    } else if (action === 'resume-copy') {
      var draftEl = document.getElementById('resume-draft');
      if (draftEl) copyText(draftEl.textContent || '');
    } else if (action === 'resume-print') {
      window.print();
    } else if (action === 'interview-shuffle') {
      state.interview.seed = (Number(state.interview.seed) || 0) + 1;
      if (state.interview.round && state.interview.round.length) {
        var old = state.interview.round[0];
        var pack = generateInterviewRound(state.interview.role || state.profile.targetRole, old.category || state.interview.category, state.interview.round.length, state.interview.seed);
        state.interview.round = pack.round;
      }
      saveState();
      refreshPage();
      toast('已换一组面试题', 'ok');
    } else if (action === 'course-track') {
      state.course.track = el.getAttribute('data-track') || 'frontend';
      state.course.quizAnswers = null;
      saveState();
      refreshPage();
    } else if (action === 'flashcard') {
      var flipped = el.getAttribute('data-flipped') === '1';
      var front = el.getAttribute('data-front') || '';
      var back = el.getAttribute('data-back') || '';
      var textEl = el.querySelector('.fc-text');
      var labelEl = el.querySelector('.fc-label');
      if (textEl) textEl.textContent = flipped ? front : back;
      if (labelEl) labelEl.textContent = flipped ? '点击返回问题' : '答案 · 点击返回问题';
      el.setAttribute('data-flipped', flipped ? '0' : '1');
    } else if (action === 'apply-export') {
      var rows = [['公司', '岗位', '状态', '匹配分', '链接', '备注', '创建时间']];
      state.applications.forEach(function (a) { rows.push([a.company, a.role, a.status, a.score || '', a.link || '', a.note || '', a.createdAt || '']); });
      var csv = '\ufeff' + rows.map(function (r) { return r.map(csvEscape).join(','); }).join('\r\n');
      downloadFile('AI学职同伴-投递清单-' + fileNameDate() + '.csv', csv, 'text/csv;charset=utf-8');
      toast('已导出投递清单 CSV', 'ok');
    } else if (action === 'apply-delete') {
      state.applications = state.applications.filter(function (a) { return a.id !== id; });
      saveState();
      refreshKeepScroll();
      toast('已删除投递记录', 'ok');
    } else if (action === 'insight-export') {
      var insight = { exportedAt: nowLabel(), survey: DATA.surveySummary, personal: { diagnosis: state.diagnosis, applications: state.applications, checkinCount: state.profile.checkinDates.length, notes: state.notes.length, posts: state.posts.length } };
      downloadFile('AI学职同伴-洞察数据-' + fileNameDate() + '.json', JSON.stringify(insight, null, 2), 'application/json;charset=utf-8');
      toast('已导出洞察数据', 'ok');
    } else if (action === 'admin-export' || action === 'settings-export') {
      downloadFile('AI学职同伴-全部本地数据-' + fileNameDate() + '.json', JSON.stringify(state, null, 2), 'application/json;charset=utf-8');
      toast('已导出全部本地数据', 'ok');
    } else if (action === 'settings-font') {
      state.settings.fontSize = el.getAttribute('data-size') || 'normal';
      saveState();
      applyPreferences();
      refreshKeepScroll();
    } else if (action === 'settings-motion') {
      state.settings.reduceMotion = !state.settings.reduceMotion;
      saveState();
      applyPreferences();
      refreshKeepScroll();
    } else if (action === 'settings-clear') {
      openModal('确认清空所有本地数据？', '<p class="small muted">这将删除当前浏览器中的个人档案、诊断、简历、笔记、社区发布、收藏和投递记录，且无法恢复。</p><div class="notice warn">' + icon('alert', 17) + '<div>建议先导出备份。清空后页面会返回首页。</div></div>', '<button class="btn btn-secondary" type="button" data-action="close-modal">取消</button><button class="btn btn-danger" type="button" data-action="settings-clear-confirm">确认清空</button>');
    } else if (action === 'settings-clear-confirm') {
      try { localStorage.removeItem(STORAGE_KEY); } catch (err) {}
      state = defaultState();
      closeModal();
      toast('本地数据已清空', 'ok');
      window.location.href = '/';
    } else if (action === 'settings-update') {
      if (swRegistration && swRegistration.update) {
        swRegistration.update().then(function () { toast('已检查更新，刷新页面即可使用最新版本', 'ok'); }).catch(function () { toast('当前已是最新版本', 'ok'); });
      } else {
        toast('刷新页面即可获取最新版本', 'ok');
      }
    }
  }

  function handleGlobalSubmit(event) {
    var form = event.target.closest ? event.target.closest('form[data-form]') : null;
    if (!form) return;
    event.preventDefault();
    var kind = form.getAttribute('data-form');
    var fd = new FormData(form);
    try {
      if (kind === 'diagnose') {
        computeDiagnosis(form);
        refreshPage();
        toast('破局诊断已生成', 'ok');
      } else if (kind === 'practice-save') {
        var answer = String(fd.get('answer') || '').trim();
        if (!answer) { toast('请先写下你的回答', 'warn'); return; }
        var mode = state.practice.mode || 'interview';
        var cat = practiceCategory(mode);
        var bank = (DATA.interviewBank && DATA.interviewBank[cat]) || [];
        var idx = bank.length ? (Number(state.practice.current) || 0) % bank.length : 0;
        var question = bank[idx] ? bank[idx].q : '练习题';
        state.practice.history.unshift({ id: uid('practice'), time: nowLabel(), category: cat, question: question, answer: answer, score: Number(fd.get('score')) || 3 });
        state.practice.history = state.practice.history.slice(0, 30);
        saveState();
        refreshPage();
        toast('本次练习已保存', 'ok');
      } else if (kind === 'package') {
        buildPackageResult(String(fd.get('text') || ''), String(fd.get('targetRole') || ''));
        refreshPage();
        toast('已生成 STAR 包装草稿', 'ok');
      } else if (kind === 'custom-job') {
        var url = String(fd.get('url') || '').trim();
        state.customJobs.unshift({ id: uid('custom'), company: String(fd.get('company') || '').trim(), title: String(fd.get('title') || '').trim(), type: String(fd.get('type') || '校招'), url: url, sourceUrl: url, sourceSite: '本地贡献', quote: String(fd.get('quote') || '').trim(), tags: ['本地贡献'], custom: true });
        saveState();
        uiState.jobTab = 'opportunities';
        refreshPage();
        toast('已保存到本地机会库', 'ok');
      } else if (kind === 'note-add') {
        var note = String(fd.get('content') || '').trim();
        if (!note) return;
        state.notes.unshift({ id: uid('note'), time: nowLabel(), content: note });
        saveState();
        refreshPage();
        toast('笔记已添加', 'ok');
      } else if (kind === 'community-post') {
        var content = String(fd.get('content') || '').trim();
        if (!content) return;
        state.posts.unshift({ id: uid('post'), author: String(fd.get('author') || '同学').trim(), school: state.profile.school || userRoleLabel(), topic: String(fd.get('topic') || '实习经验'), content: content, time: todayISO(), likes: 0, liked: false });
        saveState();
        refreshPage();
        toast('已发布到本机社区', 'ok');
      } else if (kind === 'profile-save') {
        state.profile.name = String(fd.get('name') || '').trim();
        state.profile.school = String(fd.get('school') || '').trim();
        state.profile.grade = String(fd.get('grade') || '大二');
        state.profile.major = String(fd.get('major') || '').trim();
        state.profile.targetRole = String(fd.get('targetRole') || '').trim();
        state.profile.city = String(fd.get('city') || '').trim();
        saveState();
        refreshPage();
        toast('个人档案已保存', 'ok');
      } else if (kind === 'resume-analyze') {
        var rText = String(fd.get('text') || '').trim();
        var rRole = String(fd.get('targetRole') || '').trim();
        var rJd = String(fd.get('jd') || '').trim();
        if (!rText) { toast('请先粘贴简历内容', 'warn'); return; }
        state.resume = { text: rText, targetRole: rRole, jd: rJd, result: analyzeResume(rText, rJd, rRole) };
        saveState();
        refreshPage();
        toast('简历 ATS 诊断已完成', 'ok');
      } else if (kind === 'match-run') {
        var mResume = String(fd.get('resume') || '').trim();
        var mJd = String(fd.get('jd') || '').trim();
        if (!mResume || !mJd) { toast('请同时填写简历和岗位 JD', 'warn'); return; }
        state.match = { resume: mResume, jd: mJd, city: String(fd.get('city') || '').trim(), industry: String(fd.get('industry') || '').trim(), result: analyzeMatch(mResume, mJd, fd.get('city'), fd.get('industry'), fd.get('targetRole')) };
        saveState();
        refreshPage();
        toast('岗位匹配报告已生成', 'ok');
      } else if (kind === 'interview-generate') {
        var ivRole = String(fd.get('role') || '').trim();
        var ivCat = String(fd.get('category') || '综合面');
        var ivCount = Number(fd.get('count')) || 3;
        state.interview.seed = Number(state.interview.seed) || 0;
        var pack = generateInterviewRound(ivRole, ivCat, ivCount, state.interview.seed);
        state.interview.role = ivRole;
        state.interview.category = ivCat;
        state.interview.round = pack.round;
        saveState();
        refreshPage();
        toast('本轮面试题已生成', 'ok');
      } else if (kind === 'interview-save') {
        var round = state.interview.round || [];
        if (!round.length) return;
        var totalScore = 0;
        round.forEach(function (item, index) {
          var ans = String(fd.get('answer_' + index) || '').trim();
          var sc = Number(fd.get('score_' + index)) || 3;
          totalScore += sc;
          state.practice.history.unshift({ id: uid('practice'), time: nowLabel(), category: item.category || state.interview.category, question: item.q, answer: ans, score: sc });
        });
        state.practice.history = state.practice.history.slice(0, 30);
        state.interview.lastScore = (totalScore / round.length).toFixed(1);
        saveState();
        refreshPage();
        toast('本轮面试已保存', 'ok');
      } else if (kind === 'course-quiz') {
        var track = currentTrack();
        if (!track) return;
        var answers = [];
        var correct = 0;
        track.quiz.forEach(function (q, qi) {
          var val = Number(fd.get('q_' + qi));
          answers.push(val);
          if (val === q.answer) correct += 1;
        });
        state.course.quizAnswers = { track: track.id, answers: answers, submitted: true, score: correct };
        saveState();
        refreshPage();
        toast('答对 ' + correct + ' / ' + track.quiz.length + ' 题', correct === track.quiz.length ? 'ok' : 'warn');
      } else if (kind === 'assessment-run') {
        var questions = DATA.assessmentQuestions || [];
        var buckets = { interest: [], values: [], style: [] };
        var answerMap = {};
        questions.forEach(function (q) {
          var val = clamp(fd.get(q.id), 1, 5);
          answerMap[q.id] = val;
          buckets[q.dim].push(val);
        });
        function avg(arr) { return arr.length ? arr.reduce(function (a, b) { return a + b; }, 0) / arr.length : 3; }
        var interest = avg(buckets.interest);
        var values = avg(buckets.values);
        var style = avg(buckets.style);
        var tech = (answerMap.q1 + answerMap.q2 + answerMap.q3) / 3;
        var creative = (answerMap.q4 + answerMap.q5 + answerMap.q6) / 3;
        var tracks = [];
        if (tech >= creative + 0.25) tracks = ['技术研发', '软件测试', '数据分析', '工程支持'];
        else if (creative >= tech + 0.25) tracks = ['产品助理', '用户运营', '内容策划', '项目协调'];
        else tracks = ['综合管培', '项目助理', '专业相关岗位', '运营支持'];
        var summary = (interest >= 4 ? '你对探索、动手或创造有较强兴趣，愿意主动理解复杂问题。' : '你的兴趣仍在探索中，建议多尝试小项目来验证真实偏好。') + ' ' + (values >= 4 ? '你重视持续成长、真实影响力与清晰反馈。' : '你在成长、影响与稳定之间寻求平衡。') + ' ' + (style >= 4 ? '你偏好结构化拆解、及时复盘与明确关键路径。' : '你能在不确定中灵活调整，适合边尝试边校准。');
        state.assessment = { date: todayISO(), answers: answerMap, dimensions: [{ name: '兴趣倾向', score: interest }, { name: '价值取向', score: values }, { name: '工作方式', score: style }], summary: summary, tracks: tracks };
        saveState();
        refreshPage();
        toast('你的倾向画像已生成', 'ok');
      } else if (kind === 'apply-add') {
        var company = String(fd.get('company') || '').trim();
        var role = String(fd.get('role') || '').trim();
        if (!company || !role) { toast('请填写公司和岗位名称', 'warn'); return; }
        state.applications.unshift({ id: uid('app'), company: company, role: role, link: String(fd.get('link') || '').trim(), score: String(fd.get('score') || '').trim(), status: String(fd.get('status') || '待核对'), note: String(fd.get('note') || '').trim(), createdAt: nowLabel() });
        saveState();
        refreshPage();
        toast('已添加到投递清单', 'ok');
      } else if (kind === 'login-submit') {
        var email = String(fd.get('email') || '').trim().toLowerCase();
        var password = String(fd.get('password') || '');
        var name = String(fd.get('name') || '').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('请输入有效邮箱地址', 'warn'); return; }
        if (password.length < 6) { toast('密码至少 6 位', 'warn'); return; }
        var loginRole = /admin|维护/.test(email) ? '管理员' : /teacher|老师/.test(email) ? '教师' : '学生';
        state.login = { email: email, name: name || email.split('@')[0], role: loginRole };
        saveState();
        window.location.href = '/';
      }
    } catch (err) {
      toast('操作失败：' + (err && err.message ? err.message : '请重试'), 'warn');
    }
  }

  function handleGlobalChange(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;
    if (el.hasAttribute('data-plan-action')) {
      var aid = el.getAttribute('data-plan-action');
      if (state.plan && state.plan.milestones) {
        state.plan.milestones.forEach(function (m) {
          m.actions.forEach(function (a) { if (a.id === aid) a.done = el.checked; });
        });
        saveState();
        if (el.checked) toast('行动已标记完成', 'ok');
      }
    } else if (el.hasAttribute('data-apply-status')) {
      var appId = el.getAttribute('data-apply-status');
      state.applications.forEach(function (a) { if (a.id === appId) a.status = el.value; });
      saveState();
      refreshKeepScroll();
      toast('投递状态已更新', 'ok');
    } else if (el.hasAttribute('data-course-module')) {
      var key = el.getAttribute('data-course-module');
      var idx = state.course.completed.indexOf(key);
      if (el.checked && idx === -1) state.course.completed.push(key);
      if (!el.checked && idx !== -1) state.course.completed.splice(idx, 1);
      saveState();
      refreshKeepScroll();
    } else if (el.hasAttribute('data-file')) {
      var file = el.files && el.files[0];
      if (!file) return;
      var targetId = el.getAttribute('data-file') === 'match' ? 'mt-resume' : 'rs-text';
      var reader = new FileReader();
      reader.onload = function () {
        var target = document.getElementById(targetId);
        if (target) target.value = String(reader.result || '');
        toast('已导入文本，请继续填写后分析', 'ok');
      };
      reader.onerror = function () { toast('文件读取失败', 'warn'); };
      reader.readAsText(file);
    }
  }

  function handleGlobalInput(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;
    var kind = el.getAttribute('data-search');
    if (kind === 'job') {
      uiState.jobQuery = el.value || '';
      var jobResults = document.getElementById('job-results');
      if (jobResults) jobResults.innerHTML = renderJobCards();
    } else if (kind === 'kb') {
      uiState.kbQuery = el.value || '';
      var kbResults = document.getElementById('kb-results');
      if (kbResults) kbResults.innerHTML = renderKbList();
    }
  }

  function handleGlobalKeydown(event) {
    if (event.key === 'Escape') {
      var sb = document.getElementById('sidebar');
      var ov = document.getElementById('sidebar-overlay');
      if (sb) sb.classList.remove('open');
      if (ov) ov.classList.remove('show');
      closeModal();
    }
    if ((event.key === 'Enter' || event.key === ' ') && document.activeElement && document.activeElement.matches && document.activeElement.matches('[data-action="flashcard"]')) {
      event.preventDefault();
      document.activeElement.click();
    }
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').then(function (reg) {
        swRegistration = reg;
      }).catch(function () {});
    }
  }

  function boot() {
    var legacy = { '/diagnose': 'diagnose', '/plan': 'plan', '/practice': 'practice', '/info': 'info', '/package': 'package' };
    var path = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    if (legacy[path]) {
      uiState.assistantTab = legacy[path];
      try { history.replaceState(null, '', '/assistant/?tab=' + uiState.assistantTab); } catch (err) {}
    }
    if (path === '/analytics') {
      try { history.replaceState(null, '', '/insight/'); } catch (err) {}
    }
    var params = new URLSearchParams(window.location.search || '');
    var tabParam = params.get('tab');
    if (tabParam && ['diagnose', 'plan', 'practice', 'info', 'package'].indexOf(tabParam) !== -1) {
      uiState.assistantTab = tabParam;
    }
    document.addEventListener('click', handleGlobalClick);
    document.addEventListener('submit', handleGlobalSubmit);
    document.addEventListener('change', handleGlobalChange);
    document.addEventListener('input', handleGlobalInput);
    document.addEventListener('keydown', handleGlobalKeydown);
    renderApp();
    registerServiceWorker();
    var page = document.getElementById('main-content');
    if (page) page.focus({ preventScroll: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
