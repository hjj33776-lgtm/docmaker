/* app.js — 화면 조립, 입력 상태, 미리보기, 인쇄. 서버 전송·저장 없음. */
(function () {
  'use strict';

  var DOCS = window.DOCS || [];
  var state = {};           // docId -> {key: value}
  var currentId = null;

  /* 서식별 공유·검색 주소 (정적 페이지 /slug/ + ?doc= 별칭) */
  var ROUTES = {
    notice: {
      slug: 'content-certified',
      aliases: ['notice', 'cert', 'certify', 'certification', 'content-certified', 'jeungmyeong'],
      title: '내용증명 양식 무료 작성 (대금·환불·보증금) — 1분 서식 자판기',
      desc: '돈 안 갚는 거래처, 환불 거부, 보증금 미반환 때 보낼 내용증명을 1분 만에 완성해 A4로 인쇄·PDF 저장하세요. 회원가입·결제 없이 무료, 입력값은 브라우저 안에서만 처리됩니다.'
    },
    payment_order: {
      slug: 'payment-order',
      aliases: ['payment_order', 'payment', 'payment-order', 'order', 'jigeup'],
      title: '지급명령 신청서 무료 작성 (인지액 자동 계산) — 1분 서식 자판기',
      desc: '미수금을 빠르게 받아내는 지급명령 신청서를 1분 만에 작성하고 인지액·송달료를 자동 계산하세요. 전자소송 접수 방법까지 단계별로 안내합니다.'
    },
    service_contract: {
      slug: 'service-contract',
      aliases: ['service_contract', 'service-contract', 'service', 'contract'],
      title: '프리랜서·용역 계약서 양식 무료 작성 — 1분 서식 자판기',
      desc: '작업 범위·수정 횟수·대금·저작권·지연손해금을 담은 용역계약서를 1분 만에 완성하세요. 분쟁을 막는 조항이 미리 들어 있고, A4로 바로 인쇄·PDF 저장됩니다.'
    },
    loan: {
      slug: 'iou',
      aliases: ['loan', 'iou', 'borrow', 'money-loan'],
      title: '차용증 양식 무료 작성 (이자·상환일 자동 계산) — 1분 서식 자판기',
      desc: '돈을 빌려줄 때 필요한 차용증을 1분 만에 작성하세요. 이자·지연손해금·상환 방법이 자동으로 계산되고 A4로 바로 인쇄·PDF 저장됩니다.'
    },
    wage: {
      slug: 'unpaid-wages',
      aliases: ['wage', 'unpaid', 'unpaid-wages', 'wages', 'imgeum'],
      title: '임금체불 지급 요구서 무료 작성 — 1분 서식 자판기',
      desc: '밀린 월급·퇴직금을 요구하는 임금체불 지급 요구서를 1분 만에 작성하세요. 노동청 진정 절차와 증거 준비 방법을 단계별로 안내합니다.'
    },
    privacy: {
      slug: 'privacy-takedown',
      aliases: ['privacy', 'privacy-takedown', 'takedown', 'delete', 'myeongye'],
      title: '게시글·개인정보 삭제 요구서 무료 작성 — 1분 서식 자판기',
      desc: '동의 없이 올라온 내 개인정보·게시글을 내려 달라는 삭제 요구서를 1분 만에 작성하세요. 사이트 운영자·개인정보보호위원회 신고 절차까지 안내합니다.'
    }
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  if (typeof window !== 'undefined') window.DOC_ROUTES = ROUTES;   // 빌드 도구가 서식별 주소·제목을 읽어 간다

  var SITE = 'https://forms.pickteller.com';   // canonical·og는 배포 주소로 고정(미리보기 주소가 새지 않게)
  function routeOf(id) { return ROUTES[id] || null; }
  function slugPath(id) { var r = routeOf(id); return r ? '/' + r.slug + '/' : '/'; }
  function idFromToken(t) {
    if (!t) return null;
    var key = String(t).trim().toLowerCase().replace(/^#/, '');
    if (!key) return null;
    if (ROUTES[key]) return key;
    var hit = Object.keys(ROUTES).filter(function (k) { return ROUTES[k].aliases.indexOf(key) >= 0; })[0];
    return hit || null;
  }

  /* 주소로 들어온 서식 판별 — /slug/ → ?doc= → #hash → body[data-doc] */
  function resolveRoute() {
    var path = (location.pathname || '/').replace(/^\/+|\/+$/g, '');
    var bySlug = Object.keys(ROUTES).filter(function (k) { return ROUTES[k].slug === path; })[0];
    if (bySlug) return { id: bySlug, clean: true };
    var byQuery = idFromToken(new URLSearchParams(location.search).get('doc'));
    if (byQuery) return { id: byQuery, clean: false, fromQuery: true };
    var byHash = idFromToken(location.hash);
    if (byHash) return { id: byHash, clean: false };
    var byBody = idFromToken(document.body.getAttribute('data-doc'));
    if (byBody) return { id: byBody, clean: true };
    return { id: (DOCS[0] || {}).id, clean: false };
  }

  function setMeta(attr, name, value) {
    var el = document.head.querySelector('meta[' + attr + '="' + name + '"]');
    if (!el) { el = document.createElement('meta'); el.setAttribute(attr, name); document.head.appendChild(el); }
    if (value) el.setAttribute('content', value);
  }

  function applyMeta(doc, keepRootCanonical) {
    var r = routeOf(doc.id);
    if (!r) return;
    var abs = SITE + slugPath(doc.id);
    document.title = r.title;
    setMeta('name', 'description', r.desc);
    setMeta('property', 'og:title', r.title);
    setMeta('property', 'og:description', r.desc);
    setMeta('name', 'twitter:title', r.title);
    if (!keepRootCanonical) {
      setMeta('property', 'og:url', abs);
      var link = document.head.querySelector('link[rel="canonical"]');
      if (link) link.setAttribute('href', abs);
    }
  }


  /* -------------------------------------------------- 날짜 기본값 */
  function isoPlus(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function defaultsFor(doc) {
    var s = {};
    doc.fields.forEach(function (f) {
      if (f.default != null) s[f.key] = f.default;
      if (f.type === 'select' && f.options && f.options.length && s[f.key] == null) s[f.key] = f.options[0].v;
      if (f.type === 'date') {
        if (f.key === 'issueDate' || f.key === 'loanDate' || f.key === 'periodStart' || f.key === 'employmentStart') s[f.key] = U.todayISO();
        else if (f.key === 'dueDate') s[f.key] = isoPlus(14);
        else if (f.key === 'repayDate') s[f.key] = isoPlus(180);
        else if (f.key === 'periodEnd') s[f.key] = isoPlus(30);
      }
      if (f.key === 'delayRate' && s[f.key] == null) s[f.key] = '12';
      if (f.key === 'replyDays' && s[f.key] == null) s[f.key] = '3';
    });
    return s;
  }

  /* -------------------------------------------------- 샘플 데이터 */
  var SAMPLES = {
    notice: {
      letterType: 'payment', senderName: '홍길동', senderTel: '010-0000-0000',
      senderAddr: '서울특별시 마포구 월드컵로 12, 101동 1001호', senderEmail: 'hong@example.com',
      receiverName: '김철수 (○○인테리어)', receiverAddr: '경기도 고양시 일산동구 중앙로 22, 2층',
      contractDate: isoPlus(-48),
      contractDesc: '귀하와 도배·장판 공사 계약을 체결하고 2026년 11월 20일 공사를 완료하였습니다. 공사대금 4,000,000원 중 계약금 1,000,000원은 받았고, 잔금 3,000,000원은 11월 30일까지 받기로 하였습니다.',
      problemDesc: '그러나 잔금 3,000,000원은 현재까지 지급되지 않았고, 12월 5일 통화에서도 지급 일정을 밝히지 않았습니다.',
      amount: '3000000', dueDate: isoPlus(10),
      accountInfo: '○○은행 000-000-000000 (예금주: 홍길동)',
      demandDesc: '',
      factsExtra: '',
      attachments: '1. 공사계약서 사본 1부\n2. 견적서 사본 1부\n3. 문자·통화 캡처 1부'
    },
    payment_order: {
      court: '서울동부지방법원', creditorName: '홍길동', creditorRrn: '', creditorAddr: '서울특별시 마포구 월드컵로 12, 101동 1001호', creditorTel: '010-0000-0000',
      debtorName: '김철수 (○○인테리어)', debtorRrn: '', debtorAddr: '경기도 고양시 일산동구 중앙로 22, 2층', debtorTel: '',
      principal: '3000000', dueDate: isoPlus(-14), interestFrom: isoPlus(-13), interestRate: '12',
      reason: '채무자와 2026년 10월 28일 도배·장판 공사 계약을 체결하고 2026년 11월 20일 공사를 완료하였으나, 잔금 3,000,000원을 지급하지 않았습니다. 2026년 12월 2일 내용증명을 발송하였고, 현재까지 지급받지 못하였습니다.',
      attachments: '1. 공사계약서 사본 1부\n2. 내용증명 사본 1부\n3. 통장 거래내역 1부'
    },
    service_contract: {
      clientName: '○○ 주식회사', clientRep: '김대표', clientAddr: '서울특별시 강남구 테헤란로 1, 5층',
      freelancerName: '홍길동', freelancerBiz: '000-00-00000', freelancerAddr: '서울특별시 마포구 월드컵로 12',
      projectTitle: '브랜드 인스타그램 릴스 10편 제작', scope: '15초 세로형 영상 10편(원본 mp4 + 자막 srt), 각 영상당 2회까지 무상 수정, 촬영 소스는 발주자가 제공',
      periodStart: U.todayISO(), periodEnd: isoPlus(30),
      amount: '3000000', payTerms: 'split', advanceRate: '30', payDueDays: '7', delayRate: '12',
      copyright: 'license', revisions: '2', credit: 'allow', jurisdiction: '서울중앙지방법원',
      specialTerms: '1. 납품 지연 시 1일당 대금의 0.1%를 감액한다.\n2. 발주자가 제공한 제품·로고 등 자료의 권리는 발주자에게 있다.'
    },
    loan: {
      lenderName: '홍길동', lenderAddr: '서울특별시 마포구 월드컵로 12',
      borrowerName: '김철수', borrowerAddr: '경기도 고양시 일산동구 중앙로 22', borrowerTel: '010-1111-2222',
      amount: '10000000', loanDate: U.todayISO(), interestRate: '5', repayDate: isoPlus(180),
      repayMethod: 'interest_only', delayRate: '12', collateral: '연대보증인 박영희 (010-3333-4444)',
      specialTerms: '중도 상환 시 잔액에 대하여만 이자를 계산한다.'
    },
    wage: {
      workerName: '홍길동', workerTel: '010-0000-0000', workerAddr: '서울특별시 마포구 월드컵로 12',
      companyName: '○○ 주식회사', companyRep: '김사장', companyAddr: '서울특별시 서초구 강남대로 33, 4층',
      employmentStart: '2025-03-02', employmentEnd: isoPlus(-20), jobDesc: '매장 관리, 주 5일 09시~18시',
      unpaidDesc: '2026년 10월분 임금 2,300,000원\n2026년 11월분 임금(1일~10일) 766,000원', amount: '3066000',
      dueDate: isoPlus(10), retirePay: 'yes'
    },
    privacy: {
      requesterName: '홍길동', requesterTel: '010-0000-0000', requesterAddr: '서울특별시 마포구 월드컵로 12',
      requesterEmail: 'hong@example.com', companyName: '○○커뮤니티', companyUrl: 'https://example.com',
      companyAddr: '서울특별시 강남구 역삼로 1',
      dataItems: '본인 이름, 휴대전화번호, 주소가 포함된 게시글 3건(2026년 11월 20일 작성분) 및 첨부 사진 2장',
      reason: '본인의 동의 없이 게시되었고, 현재 수집 목적이 소멸하였습니다.', demandType: 'both', dueDate: isoPlus(10)
    }
  };

  /* -------------------------------------------------- 렌더: 목록 */
  function renderRail() {
    var box = $('#doclist');
    box.innerHTML = '';
    DOCS.forEach(function (d) {
      // 버튼이 아니라 링크로 두면 주소를 공유·새 창으로 열 수 있고, 검색엔진도 서식별 페이지를 따라온다
      var b = document.createElement('a');
      b.className = 'docbtn';
      b.href = slugPath(d.id);
      b.setAttribute('data-id', d.id);
      b.setAttribute('aria-current', 'false');
      b.title = d.name + ' — ' + d.one;
      b.innerHTML = '<span class="d-name">' + U.esc(d.name) + '</span><span class="d-one">' + U.esc(d.one) + '</span>';
      b.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;   // 새 창으로 열기 존중
        e.preventDefault();
        selectDoc(d.id);
      });
      box.appendChild(b);
    });
  }

  /* -------------------------------------------------- 렌더: 폼 */
  function fieldControl(f, val) {
    var id = 'f_' + f.key;
    var req = f.required ? '<span class="req">*</span>' : '';
    var out = '<div class="field' + (f.width === 'half' ? ' half' : '') + '" data-key="' + f.key + '">';
    out += '<label for="' + id + '">' + U.esc(f.label) + req + '</label>';
    if (f.type === 'textarea') {
      out += '<textarea id="' + id + '" rows="3" placeholder="' + U.esc(f.ph || '') + '">' + U.esc(val) + '</textarea>';
    } else if (f.type === 'select') {
      out += '<select id="' + id + '">';
      f.options.forEach(function (o) {
        out += '<option value="' + U.esc(o.v) + '"' + (String(val) === String(o.v) ? ' selected' : '') + '>' + U.esc(o.t) + '</option>';
      });
      out += '</select>';
    } else {
      var type = f.type === 'date' ? 'date' : 'text';
      var im = f.type === 'amount' ? ' inputmode="numeric"' : '';
      out += '<input id="' + id + '" type="' + type + '"' + im + ' value="' + U.esc(val) + '" placeholder="' + U.esc(f.ph || '') + '" autocomplete="off">';
    }
    if (f.help) out += '<div class="help">' + U.esc(f.help) + '</div>';
    out += '</div>';
    return out;
  }

  function renderForm(doc) {
    var s = state[doc.id];
    var host = $('#form');
    host.innerHTML = '';

    var groups = [];
    doc.fields.forEach(function (f) {
      var g = f.group || '기본 정보';
      if (groups.indexOf(g) < 0) groups.push(g);
    });

    groups.forEach(function (g) {
      var wrap = document.createElement('div');
      wrap.className = 'group';
      var h = document.createElement('h2');
      h.textContent = g;
      wrap.appendChild(h);
      var fields = document.createElement('div');
      fields.className = 'fields';
      fields.innerHTML = doc.fields.filter(function (f) { return (f.group || '기본 정보') === g; })
        .map(function (f) { return fieldControl(f, s[f.key] == null ? '' : s[f.key]); }).join('');
      wrap.appendChild(fields);
      host.appendChild(wrap);
    });

    var err = document.createElement('div');
    err.className = 'errbar';
    err.id = 'errbar';
    host.appendChild(err);

    // 입력 이벤트
    $$('#form input, #form textarea, #form select').forEach(function (el) {
      var key = el.id.replace(/^f_/, '');
      el.addEventListener('input', function () {
        var v = el.value;
        if (el.getAttribute('inputmode') === 'numeric') {
          var n = U.parseAmount(v);
          el.value = n ? n.toLocaleString('ko-KR') : '';
          v = el.value;
        }
        s[key] = v;
        schedulePreview();
        updateConditional(doc);
        updateHints(doc);
        var f = doc.fields.filter(function (x) { return x.key === key; })[0];
        if (f && f.required) el.closest('.field').classList.remove('invalid');
      });
      el.addEventListener('change', function () {
        s[key] = el.value;
        updateConditional(doc);
        updateHints(doc);
        schedulePreview();
      });
    });
  }

  function updateConditional(doc) {
    var s = state[doc.id];
    doc.fields.forEach(function (f) {
      if (!f.onlyIf) return;
      var el = $('.field[data-key="' + f.key + '"]');
      if (!el) return;
      var show = !!f.onlyIf(s);
      el.classList.toggle('hidden', !show);
    });
  }

  function visibleFields(doc) {
    var s = state[doc.id];
    return doc.fields.filter(function (f) { return !f.onlyIf || f.onlyIf(s); });
  }

  function updateHints(doc) {
    var box = $('#hints');
    if (!doc.hints) { box.style.display = 'none'; return; }
    var rows = doc.hints(state[doc.id]) || [];
    if (!rows.length) { box.style.display = 'none'; return; }
    box.style.display = '';
    var html = '<h3>실시간 계산 · 안내</h3><dl>';
    rows.forEach(function (r) {
      html += '<div class="h-row"><dt>' + U.esc(r[0]) + '</dt><dd>' + U.esc(r[1]) + '</dd></div>';
    });
    html += '</dl>';
    box.innerHTML = html;
  }

  function renderStatic(doc) {
    $('#checklist').innerHTML = (doc.checklist || []).map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('');
    $('#notes').innerHTML = (doc.notes || []).map(function (n) {
      return '<p><b>' + U.esc(n.t) + '</b><br>' + U.esc(n.d) + '</p>';
    }).join('');
    $('#docTitle').textContent = doc.name;
    $('#docDesc').textContent = doc.desc;
    renderGuide(doc);
  }

  /* "이 문서, 이렇게 내세요" + 쉬운 말 풀이 */
  function renderGuide(doc) {
    var g = (window.GUIDES || {})[doc.id];
    var box = $('#guide');
    if (!g) { box.innerHTML = ''; box.style.display = 'none'; return; }
    box.style.display = '';
    var html = '<details class="guide" id="guideAcc"><summary class="guide-head">' +
      '<span class="guide-title">' + U.esc(g.title) + '</span>' +
      '<span class="guide-meta"><span>' + g.steps.length + '단계</span><span>걸리는 시간 · ' + U.esc(g.time) + '</span><span>드는 비용 · ' + U.esc(g.cost) + '</span></span>' +
      '</summary>';
    html += '<ol class="guide-steps">';
    g.steps.forEach(function (s, i) {
      html += '<li><span class="gn">' + (i + 1) + '</span><div class="gb"><b>' + U.esc(s.t) + '</b><p>' + s.d + '</p></div></li>';
    });
    html += '</ol>';
    if (g.glossary && g.glossary.length) {
      html += '<details class="glossary"><summary>어려운 말, 쉽게 풀어 보기 (' + g.glossary.length + ')</summary><dl>';
      g.glossary.forEach(function (x) {
        html += '<dt>' + U.esc(x[0]) + '</dt><dd>' + U.esc(x[1]) + '</dd>';
      });
      html += '</dl></details>';
    }
    html += '</details>';
    box.innerHTML = html;
  }

  /* -------------------------------------------------- 미리보기 */
  function blockHTML(b) {
    switch (b.kind) {
      case 'doctitle': return '<div class="doctitle">' + U.esc(b.text) + '</div>';
      case 'h': return '<h2 class="sec">' + U.esc(b.text) + '</h2>';
      case 'p': return '<p>' + b.text + '</p>';
      case 'center': return '<p class="center">' + b.text + '</p>';
      case 'ol': return '<ol' + (b.noNum ? ' class="plain"' : '') + '>' + b.items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>';
      case 'kv': return '<table class="kv">' + b.rows.map(function (r) { return '<tr><th>' + U.esc(r[0]) + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</table>';
      case 'table': return '<table class="grid"><thead><tr>' + b.head.map(function (h) { return '<th>' + U.esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + b.rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return (i === 0 ? '<th>' : '<td>') + c + (i === 0 ? '</th>' : '</td>'); }).join('') + '</tr>'; }).join('') + '</tbody></table>';
      case 'sp': return '<div class="sp"></div>';
      case 'sign': return '<div class="sign"><div class="date">' + U.esc(b.date) + '</div><div class="who"><span class="role">' + U.esc(b.role) + '</span><span class="name">' + U.esc(b.name) + '</span><span class="seal">(인)</span></div>' + (b.extra ? '<div class="center muted">' + U.esc(b.extra) + '</div>' : '') + '</div>';
      case 'sign2': return '<div class="sign2"><div class="date" style="text-align:center">' + U.esc(b.date) + '</div><table><tr>' +
        '<td><span class="role">' + U.esc(b.left.role) + '</span><span class="name">' + U.esc(b.left.name) + '</span><br><span class="seal">(인)</span></td>' +
        '<td><span class="role">' + U.esc(b.right.role) + '</span><span class="name">' + U.esc(b.right.name) + '</span><br><span class="seal">(인)</span></td>' +
        '</tr></table></div>';
      case 'attach': return '<div class="attach"><div class="t">' + U.esc(b.title) + '</div><ol class="plain">' + b.items.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ol></div>';
      default: return '';
    }
  }

  var rafId = null;
  function schedulePreview() {
    if (rafId) return;
    rafId = requestAnimationFrame(function () { rafId = null; renderPreview(); });
  }

  function renderPreview() {
    var doc = DOCS.filter(function (d) { return d.id === currentId; })[0];
    if (!doc) return;
    var out = doc.build(state[doc.id]);
    var html = out.blocks.map(blockHTML).join('');
    if (state[doc.id].__toolmark) html += '<div class="toolmark">1분 서식 자판기로 작성 · 법률 자문 아님</div>';
    $('#paper').innerHTML = html;
    autoFit();
    fitPaper();
  }

  /* 한 장에 살짝 넘치는 문서는 줄간격을 미세하게 줄여 한 장에 맞춘다.
     (6% 이상 넘치면 억지로 압축하지 않고 그대로 여러 장으로 둔다) */
  function autoFit() {
    var paper = $('#paper');
    if (!paper) return;
    var rootStyle = getComputedStyle(document.documentElement);
    var topMm = parseFloat(rootStyle.getPropertyValue('--pad-top')) || 20;
    var botMm = parseFloat(rootStyle.getPropertyValue('--pad-bottom')) || 40;
    var avail = (297 - topMm - botMm) * 3.7795;   // 인쇄 시 실제로 쓸 수 있는 본문 높이(px)
    var cs = getComputedStyle(paper);
    var padPx = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);

    // 측정 중에는 min-height 때문에 본문 높이가 가려지므로 잠시 해제한다
    paper.style.minHeight = '0px';
    paper.style.removeProperty('--fit-lh');
    function contentH() { return paper.scrollHeight - padPx; }

    var h = contentH();
    if (h > avail && h <= avail * 1.07) {
      for (var lh = 1.76; lh >= 1.58; lh -= 0.02) {
        paper.style.setProperty('--fit-lh', lh.toFixed(2));
        if (contentH() <= avail - 2) break;
      }
      if (contentH() > avail - 2) paper.style.removeProperty('--fit-lh');
    }
    paper.style.minHeight = '';
  }

  /* -------------------------------------------------- 화면 맞춤 */
  var zoomed = false;
  function fitPaper() {
    var paper = $('#paper'), wrap = $('.paper-wrap'), stage = $('#stage');
    if (!paper || !stage) return;
    var pw = paper.offsetWidth || 210 * 3.7795;  // 실제 레이아웃 폭(모바일은 100%)
    var avail = wrap.clientWidth;                // 미리보기 영역의 실제 폭
    if (zoomed || avail <= 80) {
      // 크게 보기·인쇄 직전·숨은 패널: 원래 크기 그대로
      paper.style.transformOrigin = 'top center';
      paper.style.transform = 'none';
      wrap.style.height = '';
    } else {
      var sc = Math.min(1, avail / pw);           // 좌우로 넘칠 때만 비율을 줄인다(넓으면 100%)
      paper.style.transformOrigin = 'top center';
      paper.style.transform = sc < 1 ? 'scale(' + sc + ')' : 'none';
      wrap.style.height = sc < 1 ? Math.ceil(paper.offsetHeight * sc) + 'px' : '';
    }
    wrap.classList.toggle('zoomed', zoomed);
  }
  window.addEventListener('resize', fitPaper);

  /* -------------------------------------------------- 검증 · 인쇄 */
  function validate() {
    var doc = DOCS.filter(function (d) { return d.id === currentId; })[0];
    var s = state[doc.id];
    var missing = [];
    $$('#form .field').forEach(function (el) { el.classList.remove('invalid'); });
    visibleFields(doc).forEach(function (f) {
      if (!f.required) return;
      var v = s[f.key];
      if (v == null || String(v).trim() === '') {
        missing.push(f);
        var el = $('.field[data-key="' + f.key + '"]');
        if (el) el.classList.add('invalid');
      }
    });
    var bar = $('#errbar');
    if (missing.length) {
      bar.textContent = '필수 항목 ' + missing.length + '개가 비어 있습니다: ' + missing.map(function (f) { return f.label; }).join(', ');
      bar.classList.add('show');
      var first = $('.field[data-key="' + missing[0].key + '"] input, .field[data-key="' + missing[0].key + '"] textarea, .field[data-key="' + missing[0].key + '"] select');
      if (first) { first.focus(); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      return false;
    }
    bar.classList.remove('show');
    return true;
  }

  function setPageMargins(top, bottom) {
    var st = $('#page-rule');
    if (!st) { st = document.createElement('style'); st.id = 'page-rule'; document.head.appendChild(st); }
    st.textContent = '@page { size: A4; margin: ' + top + 'mm 15mm ' + bottom + 'mm 15mm; }';
    document.documentElement.style.setProperty('--pad-top', top + 'mm');
    document.documentElement.style.setProperty('--pad-bottom', bottom + 'mm');
  }

  function printDoc() {
    if (!validate()) { toast('필수 항목을 채운 뒤 인쇄할 수 있습니다'); return; }
    renderPreview();
    window.print();
  }

  /* -------------------------------------------------- 텍스트 복사 */
  function blocksToText(blocks) {
    var out = [];
    blocks.forEach(function (b) {
      if (b.kind === 'p' || b.kind === 'center') out.push(b.text.replace(/<br>/g, '\n').replace(/<[^>]+>/g, ''));
      else if (b.kind === 'h' || b.kind === 'doctitle') out.push('', b.text);
      else if (b.kind === 'ol') b.items.forEach(function (x, i) { out.push((b.noNum ? '' : (i + 1) + '. ') + x.replace(/<[^>]+>/g, '')); });
      else if (b.kind === 'kv') b.rows.forEach(function (r) { out.push(r[0] + ': ' + r[1].replace(/<br>/g, ' / ').replace(/<[^>]+>/g, '')); });
      else if (b.kind === 'table') { out.push(b.head.join(' | ')); b.rows.forEach(function (r) { out.push(r.map(function (c) { return c.replace(/<[^>]+>/g, ''); }).join(' | ')); }); }
      else if (b.kind === 'sign') out.push('', b.date, b.role + ' ' + b.name + ' (인)');
      else if (b.kind === 'sign2') out.push('', b.date, b.left.role + ' ' + b.left.name + ' (인)    ' + b.right.role + ' ' + b.right.name + ' (인)');
      else if (b.kind === 'attach') { out.push('', b.title); b.items.forEach(function (x) { out.push(x); }); }
    });
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function copyText() {
    var doc = DOCS.filter(function (d) { return d.id === currentId; })[0];
    var txt = blocksToText(doc.build(state[doc.id]).blocks);
    function done() { toast('문서 전체를 텍스트로 복사했습니다'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, fallback);
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.top = '-1000px';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('복사가 차단되었습니다. 미리보기에서 직접 선택해 복사하세요'); }
      document.body.removeChild(ta);
    }
  }

  /* -------------------------------------------------- toast */
  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2800);
    // 모바일 하단 액션바를 가리지 않도록 위치 조정
    t.style.bottom = window.innerWidth <= 760 ? '74px' : '72px';
  }

  /* -------------------------------------------------- 문서 선택 */
  function selectDoc(id, opts) {
    var doc = DOCS.filter(function (d) { return d.id === id; })[0] || DOCS[0];
    currentId = doc.id;
    if (!state[doc.id]) state[doc.id] = defaultsFor(doc);
    $$('.docbtn').forEach(function (b) { b.setAttribute('aria-current', String(b.getAttribute('data-id') === doc.id)); });
    renderStatic(doc);
    renderForm(doc);
    updateConditional(doc);
    updateHints(doc);
    setPageMargins(doc.id === 'notice' || doc.id === 'privacy' ? 20 : 18, doc.id === 'notice' ? 40 : 22);
    renderPreview();
    applyMeta(doc, opts && opts.keepRootCanonical);
    if (opts && opts.updateUrl !== false && history.replaceState) history.replaceState(null, '', slugPath(doc.id));
    else if (opts && opts.updateUrl !== false && !history.replaceState) location.hash = doc.id;
  }

  /* -------------------------------------------------- 초기화 */
  function init() {
    renderRail();

    var route = resolveRoute();
    var startId = route.id;
    var atRoot = (location.pathname || '/').replace(/^\/+|\/+$/g, '') === '' || /^index\.html$/.test((location.pathname || '').split('/').pop());

    $('#btnPrint').addEventListener('click', printDoc);
    $('#btnPrint2').addEventListener('click', printDoc);
    $('#btnCopy').addEventListener('click', copyText);
    $('#btnZoom').addEventListener('click', function () {
      zoomed = !zoomed;
      this.textContent = zoomed ? '전체 보기' : '크게 보기';
      fitPaper();
      if (zoomed) $('#stage').scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    $('#btnSample').addEventListener('click', function () {
      var sample = SAMPLES[currentId];
      if (!sample) return;
      state[currentId] = Object.assign(defaultsFor(DOCS.filter(function (d) { return d.id === currentId; })[0]), sample);
      selectDoc(currentId);
      toast('예시 값을 채웠습니다 — 실제 내용으로 고쳐 쓰세요');
    });
    $('#btnClear').addEventListener('click', function () {
      var doc = DOCS.filter(function (d) { return d.id === currentId; })[0];
      state[currentId] = defaultsFor(doc);
      selectDoc(currentId);
      toast('입력을 지웠습니다 (저장된 내용 없음)');
    });
    $('#btnInfo').addEventListener('click', function () { $('#modal').classList.add('show'); });
    $('#modalClose').addEventListener('click', function () { $('#modal').classList.remove('show'); });
    $('#modalBg').addEventListener('click', function () { $('#modal').classList.remove('show'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('#modal').classList.remove('show'); });

    $$('.mobile-tabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.mobile-tabs button').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        $('#app').setAttribute('data-pane', b.getAttribute('data-pane'));
        setTimeout(fitPaper, 30);
      });
    });

    // 초보자 안내는 스스로 열지 않는다 — 한 줄 띠만 띄우고, 누를 때만 펼친다
    var bar = $('#quickbar');
    if (bar) {
      bar.hidden = false;
      $('#qbClose').addEventListener('click', function () { bar.hidden = true; });
      $('#qbMore').addEventListener('click', function () { $('#modal').classList.add('show'); });
    }

    // 인쇄 직전에는 종이를 원래 크기로 돌려놓는다(화면 축소·확대 상태와 무관하게 A4 그대로)
    window.addEventListener('beforeprint', function () {
      var paper = $('#paper'), wrap = $('.paper-wrap');
      if (paper) paper.style.transform = 'none';
      if (wrap) { wrap.style.height = ''; }
    });
    window.addEventListener('afterprint', fitPaper);

    // ?doc= · #hash로 들어온 경우 주소를 서식별 정적 주소(/slug/)로 정리해 공유·검색에 쓰게 한다
    var linkedEntry = !route.clean && !!(idFromToken(new URLSearchParams(location.search).get('doc')) || idFromToken(location.hash));
    selectDoc(startId, { updateUrl: linkedEntry, keepRootCanonical: atRoot && !linkedEntry });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
