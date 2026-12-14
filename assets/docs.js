/* docs.js — 문서 정의(입력 항목 + 본문 조립 규칙).
   모든 조항은 공개된 표준 서식 구조와 현행 법령 조문을 참고해 작성했습니다.
   법률 자문이 아니며, 개별 사안의 판단은 전문가 상담이 필요합니다. */
(function (global) {
  'use strict';

  var esc = U.esc, lines = U.lines, fmtDate = U.fmtDate, dotDate = U.dotDate;
  var amountKor = U.amountKor, won = U.won, parseAmount = U.parseAmount;

  function v(s) { return s && String(s).trim() ? esc(s).trim() : ''; }
  function dash(ph) { return '<span class="ph">' + (ph || '＿＿＿＿＿＿') + '</span>'; }
  function val(s, ph) { var t = v(s); return t || dash(ph); }

  // 여러 줄 주소 -> 한 줄
  function addr(s) { return v(s).replace(/\n/g, ' '); }

  function partyRows(sender, receiver) {
    return {
      kind: 'kv',
      rows: [
        ['발신인', sender],
        ['수신인', receiver]
      ]
    };
  }

  function signBlock(o) {
    return { kind: 'sign', date: o.date, role: o.role || '발신인', name: o.name, extra: o.extra || '' };
  }

  function attachBlock(list) {
    var arr = String(list || '').split('\n').filter(function (x) { return x.trim(); });
    if (!arr.length) return null;
    return { kind: 'attach', title: '첨부 서류', items: arr };
  }

  function clean(arr) { return arr.filter(Boolean); }

  /* ---------------------------------------------------------------- 1. 내용증명 */
  var NOTICE_TYPES = [
    { v: 'payment', t: '대금·공사비 지급 요구' },
    { v: 'refund', t: '환불·계약 해제 요구' },
    { v: 'deposit', t: '임대차 보증금 반환 요구' },
    { v: 'noise', t: '층간소음·생활방해 중단 요구' },
    { v: 'defect', t: '하자보수·교환 요구' }
  ];

  var notice = {
    id: 'notice',
    name: '내용증명',
    tag: '분쟁 대응',
    one: '돈 안 갚는 거래처, 환불 거부, 보증금 안 주는 집주인에게 보내는 첫 통지서',
    desc: '거래·계약 사실과 요구 사항을 정리해 우체국 내용증명으로 발송할 수 있는 형식으로 만듭니다. 발송 사실과 문서 내용이 우체국에 의해 증명되어, 이후 지급명령·소송의 증거가 됩니다.',
    fields: [
      { key: 'letterType', label: '내용증명 유형', type: 'select', group: '무엇을 요구하나요', options: NOTICE_TYPES, required: true, help: '유형을 고르면 본문이 그에 맞게 자동으로 조립됩니다. 문장은 자유롭게 고쳐 쓸 수 있습니다.' },
      { key: 'senderName', label: '보내는 사람 성명', type: 'text', group: '누가 · 누구에게', required: true, ph: '홍길동', width: 'half' },
      { key: 'senderTel', label: '보내는 사람 연락처', type: 'text', group: '누가 · 누구에게', ph: '010-0000-0000', width: 'half' },
      { key: 'senderAddr', label: '보내는 사람 주소', type: 'text', group: '누가 · 누구에게', required: true, ph: '서울특별시 ○○구 ○○로 1, 101동 1001호' },
      { key: 'senderEmail', label: '보내는 사람 이메일 (선택)', type: 'text', group: '누가 · 누구에게', ph: 'name@example.com', width: 'half' },
      { key: 'receiverName', label: '받는 사람 성명·상호', type: 'text', group: '누가 · 누구에게', required: true, ph: '김○○ / ○○상사', width: 'half' },
      { key: 'receiverAddr', label: '받는 사람 주소', type: 'text', group: '누가 · 누구에게', required: true, ph: '부산광역시 ○○구 ○○로 22' },
      { key: 'contractDate', label: '거래·계약이 있었던 날', type: 'date', group: '무슨 일이 있었나요', ph: '' },
      { key: 'contractDesc', label: '거래·계약 내용', type: 'textarea', group: '무슨 일이 있었나요', required: true, ph: '예: 귀하와 인테리어 도배 공사 계약을 체결하고(계약서 첨부), 2026년 11월 20일 공사를 완료하였습니다.', help: '날짜·물건·금액·이행 내용을 사실만 담백하게 적습니다. 감정 표현은 빼는 편이 좋습니다.' },
      { key: 'problemDesc', label: '현재 문제(상대가 하지 않은 일)', type: 'textarea', group: '무슨 일이 있었나요', ph: '예: 공사대금 잔금 3,000,000원을 2026년 11월 30일까지 지급하기로 하였으나, 현재까지 지급하지 않고 있습니다.', onlyIf: function (s) { return s.letterType !== 'noise'; } },
      { key: 'amount', label: '청구 금액', type: 'amount', group: '요구 사항', ph: '3,000,000', onlyIf: function (s) { return s.letterType !== 'noise'; }, help: '원 단위 숫자만 입력하면 한글 금액 표기(금삼백만원정)가 자동으로 붙습니다.' },
      { key: 'dueDate', label: '이행 기한', type: 'date', group: '요구 사항', required: true, help: '보통 발송 후 10~14일 뒤로 잡습니다. 기한이 있어야 "최고(催告)"로서 효력이 생깁니다.' },
      { key: 'accountInfo', label: '입금 계좌 (선택)', type: 'text', group: '요구 사항', ph: '○○은행 000-000-000000 (예금주: 홍길동)', onlyIf: function (s) { return s.letterType === 'payment' || s.letterType === 'refund' || s.letterType === 'deposit'; } },
      { key: 'demandDesc', label: '그 밖에 요구할 내용 (선택)', type: 'textarea', group: '요구 사항', ph: '예: 공사 하자 부분(욕실 타일 3개)의 무상 보수, 원상복구 완료 후 퇴거 확인서 발급 등' },
      { key: 'factsExtra', label: '추가로 남길 사실관계 (선택)', type: 'textarea', group: '요구 사항', ph: '문자·통화·카톡으로 오간 약속, 앞선 통보 일시 등' },
      { key: 'attachments', label: '첨부 서류', type: 'textarea', group: '마무리', ph: '1. 계약서 사본 1부\n2. 견적서 및 세금계산서 사본 1부\n3. 문자·카카오톡 대화 캡처 1부', help: '한 줄에 하나씩. 증빙이 없으면 첨부를 비워도 됩니다.' },
      { key: 'issueDate', label: '작성일', type: 'date', group: '마무리', required: true },
      { key: 'replyDays', label: '회신 요청 기한', type: 'select', group: '마무리', options: [{ v: '3', t: '3일 이내' }, { v: '7', t: '7일 이내' }], default: '3' }
    ],
    hints: function (s) {
      var out = [];
      if (s.letterType !== 'noise' && parseAmount(s.amount) > 0) {
        out.push(['청구 금액 표기', U.amountKor(s.amount)]);
      }
      out.push(['발송 방법', '인터넷우체국(내용증명) 또는 가까운 우체국 창구']);
      out.push(['창구 접수 시', '3부 출력 — 발신인 보관용 · 우체국 보관용 · 수신인 송달용']);
      out.push(['등기+배달증명', '배달증명까지 붙이면 도달 사실을 나중에 증명하기 쉽습니다']);
      return out;
    },
    checklist: [
      '출력은 A4 세로, 여백은 위 20mm·아래 40mm·좌우 15mm로 인쇄하세요(이 도구 기본값). 인쇄 창에서 "머리글/바닥글"을 끄면 인터넷우체국 업로드 규격에 맞습니다.',
      '인터넷우체국의 "내용증명" 화면에서 PDF를 올리거나 편집기에서 그대로 작성할 수 있습니다.',
      '발송 후에는 등기번호를 저장하고, 배달증명(또는 배달조회 화면)을 캡처해 두세요.',
      '상대가 기한 안에 이행하지 않으면, 이 내용증명 사본과 증빙을 붙여 지급명령을 신청할 수 있습니다(이 도구의 "지급명령 신청서" 이용).',
      '주소가 틀리면 반송되어 효력이 흔들립니다. 상대의 주민등록상 주소나 사업자등록증 주소를 확인하세요.'
    ],
    notes: [
      { t: '내용증명의 효력', d: '내용증명은 "이런 내용을 이런 날 보냈다"는 사실을 우체국이 증명해 주는 제도입니다. 그 자체로 상대를 강제하지는 않지만, 이행을 최고(催告)한 기록이 되어 소멸시효 중단·이행지체·계약해제의 근거가 됩니다.' },
      { t: '보내기 전 확인', d: '상대의 정확한 성명(법인은 법인명과 대표자명)과 주소를 확인하세요. 사업자라면 국세청 홈택스의 사업자등록 조회로 주소를 확인할 수 있습니다.' },
      { t: '하지 말아야 할 것', d: '협박·모욕·명예훼손으로 읽힐 표현, 허위 사실, 제3자 개인정보(주민등록번호 등) 기재는 피하세요. 사실과 요구 사항만 적습니다.' }
    ],
    build: function (s) {
      var t = s.letterType || 'payment';
      var sec = 0;                                  // 조항 번호 자동 증가
      function H(title) { return { kind: 'h', text: (++sec) + '. ' + title }; }
      var amt = parseAmount(s.amount);
      var due = fmtDate(s.dueDate) || '＿＿년 ＿＿월 ＿＿일';
      var body = [];
      body.push({ kind: 'p', text: '본인은 귀하에게 아래와 같이 통지합니다.' });

      body.push(H('사실관계'));
      var f1 = v(s.contractDate) ? fmtDate(s.contractDate) + ', ' : '';
      var d1 = v(s.contractDesc) || dash('거래·계약 내용');
      if (t === 'noise') {
        body.push({ kind: 'p', text: f1 + '본인과 귀하는 같은 건물에서 이웃으로 생활하고 있습니다. ' + d1 });
      } else {
        body.push({ kind: 'p', text: f1 + d1 });
      }
      if (v(s.problemDesc)) body.push({ kind: 'p', text: v(s.problemDesc) });

      if (t === 'payment') {
        body.push(H('요구 사항'));
        body.push({ kind: 'p', text: '귀하는 ' + due + '까지 본인에게 ' + (amt ? amountKor(amt) : dash('청구 금액')) + '을 지급하여 주시기 바랍니다.' });
        if (v(s.accountInfo)) body.push({ kind: 'p', text: '입금 계좌: ' + v(s.accountInfo) });
        body.push(H('이행하지 않을 경우'));
        body.push({ kind: 'p', text: '위 기한까지 지급하지 않을 경우, 본인은 민사소송법상 독촉절차에 따라 지급명령을 신청하고, 필요한 경우 가압류 등 보전처분과 강제집행 절차를 진행할 수 있습니다. 이 경우 위 금액에 대하여 약정이율 또는 법정이율에 따른 지연손해금과 절차 비용을 함께 청구할 예정임을 알려드립니다.' });
      } else if (t === 'refund') {
        body.push(H('계약 해제 및 환불 요구'));
        body.push({ kind: 'p', text: '본인은 위 거래에 대한 계약을 해제하며, 귀하는 ' + due + '까지 본인에게 ' + (amt ? amountKor(amt) : dash('환불 금액')) + '을 반환하여 주시기 바랍니다.' });
        body.push({ kind: 'p', text: '본인은 위 금액을 지급받은 날 또는 귀하의 요청이 있는 날부터 3일 이내에 수령한 물품을 귀하에게 반환할 준비가 되어 있습니다. 반환 비용은 귀하가 부담하여 주시기 바랍니다.' });
        if (v(s.accountInfo)) body.push({ kind: 'p', text: '환불 계좌: ' + v(s.accountInfo) });
        body.push(H('이행하지 않을 경우'));
        body.push({ kind: 'p', text: '위 기한까지 환불하지 않을 경우, 본인은 민법 제544조(이행지체로 인한 계약 해제)·제548조(원상회복) 및 전자상거래 등에서의 소비자보호에 관한 법률 제17조(청약철회)에 따른 권리를 행사하여 지급명령 신청, 소비자분쟁조정 신청 등 필요한 민사·행정 절차를 진행할 수 있습니다. 이에 드는 비용과 지연손해금도 함께 청구할 예정임을 알려드립니다.' });
      } else if (t === 'deposit') {
        body.push(H('목적물 인도'));
        body.push({ kind: 'p', text: '본인은 임대차 목적물을 원상태로 복구하여 ' + due + '까지 귀하에게 인도할 예정이며, 인도와 동시에 보증금 반환을 요구합니다.' });
        body.push(H('보증금 반환 요구'));
        body.push({ kind: 'p', text: '귀하는 위와 동시에 본인에게 ' + (amt ? amountKor(amt) : dash('보증금')) + '을 반환하여 주시기 바랍니다. 주택임대차보호법 제3조의2에 따라 확정일자를 갖춘 임차인은 보증금에 관하여 우선변제를 받을 수 있으며, 정당한 사유 없이 반환을 지체할 경우 그 책임은 귀하에게 있습니다.' });
        if (v(s.accountInfo)) body.push({ kind: 'p', text: '반환 계좌: ' + v(s.accountInfo) });
        body.push(H('이행하지 않을 경우'));
        body.push({ kind: 'p', text: '위 기한까지 반환하지 않을 경우, 본인은 주택임대차보호법 제3조의3에 따른 임차권등기명령 신청, 지급명령 신청 및 민사소송 등 필요한 절차를 진행할 수 있습니다. 이 경우 지연손해금(연 5%, 상사인 경우 연 6%)과 절차 비용을 함께 청구할 예정임을 알려드립니다.' });
      } else if (t === 'noise') {
        body.push(H('요구 사항'));
        body.push({ kind: 'p', text: '귀하는 ' + due + '까지 아래 사항을 이행하여 주시기 바랍니다.' });
        body.push({ kind: 'ol', items: [
          '야간(22시부터 06시까지) 및 새벽 시간대의 바닥 충격음·고성방가를 중단할 것',
          '바닥 충격음을 줄이기 위한 조치(매트·슬리퍼·가구 발 보호대 등)를 할 것',
          '반려동물 소음·악기 연주 등 지속적 소음이 발생하는 경우 시간대를 조정하거나 방음 조치를 할 것'
        ] });
        body.push(H('근거'));
        body.push({ kind: 'p', text: '공동주택 관리규약은 세대 간 소음 등 다른 입주민에게 피해를 주는 행위를 금지하고 있으며, 사회적 상당성을 넘는 소음은 민법 제750조에 따른 불법행위 책임이 발생할 수 있습니다.' });
        body.push(H('이행하지 않을 경우'));
        body.push({ kind: 'p', text: '위 기한까지 시정되지 않을 경우, 본인은 관리사무소·입주자대표회의에 공식 통보하고, 환경부 층간소음 이웃사이센터 상담 및 소음 측정, 민사상 손해배상 청구 등 필요한 절차를 진행할 수 있음을 알려드립니다.' });
      } else {
        body.push(H('요구 사항'));
        body.push({ kind: 'p', text: '귀하는 ' + due + '까지 아래 하자에 대한 무상 보수(또는 교환·환불)를 이행하여 주시기 바랍니다.' });
        body.push({ kind: 'p', text: v(s.demandDesc) || dash('하자 내용과 요구 사항') });
        body.push(H('근거'));
        body.push({ kind: 'p', text: '민법 제580조(매도인의 담보책임) 및 제667조(수급인의 담보책임)에 따라 본인은 하자보수를 청구할 수 있으며, 전자상거래로 구매한 경우 전자상거래 등에서의 소비자보호에 관한 법률상 청약철회·교환 권리가 있습니다.' });
        body.push(H('이행하지 않을 경우'));
        body.push({ kind: 'p', text: '위 기한까지 보수하지 않을 경우, 본인은 하자보수에 갈음하는 손해배상 청구, 계약 해제 및 환불, 소비자분쟁조정 신청 등 필요한 절차를 진행할 수 있음을 알려드립니다.' });
      }

      if (v(s.demandDesc) && t !== 'defect') {
        body.push(H('그 밖의 요구'));
        body.push({ kind: 'p', text: v(s.demandDesc) });
      }
      if (v(s.factsExtra)) {
        body.push({ kind: 'h', text: '추가 사실관계' });
        body.push({ kind: 'p', text: v(s.factsExtra) });
      }

      body.push(H('회신 요청'));
      body.push({ kind: 'p', text: '본 통지서를 받으신 후 ' + (s.replyDays || '3') + '일 이내에 위 내용에 대한 귀하의 입장을 서면 또는 문자로 회신하여 주시기 바랍니다.' });
      body.push({ kind: 'p', text: '위와 같이 통지합니다.' });

      var sender = val(s.senderName, '성명') + (v(s.senderAddr) ? '<br>' + addr(s.senderAddr) : '') + (v(s.senderTel) ? '<br>연락처 ' + v(s.senderTel) : '') + (v(s.senderEmail) ? '<br>' + v(s.senderEmail) : '');
      var receiver = val(s.receiverName, '성명·상호') + (v(s.receiverAddr) ? '<br>' + addr(s.receiverAddr) : '');

      return {
        title: '내 용 증 명',
        blocks: clean([
          { kind: 'doctitle', text: '내 용 증 명' },
          partyRows(sender, receiver),
          { kind: 'sp' }
        ].concat(body, [
          { kind: 'sp' },
          attachBlock(s.attachments),
          { kind: 'sign', date: fmtDate(s.issueDate) || '', role: '발신인', name: s.senderName || '＿＿＿＿＿' }
        ]))
      };
    }
  };

  /* ---------------------------------------------------------------- 2. 지급명령 */
  function filingFee(so) {
    var fee;
    if (so < 10000000) fee = so * 0.005;
    else if (so < 100000000) fee = so * 0.0045 + 5000;
    else if (so < 1000000000) fee = so * 0.004 + 55000;
    else fee = so * 0.0035 + 555000;
    if (fee < 1000) fee = 1000;
    return Math.floor(fee / 100) * 100;
  }

  var payment_order = {
    id: 'payment_order',
    name: '지급명령 신청서',
    tag: '법원 절차',
    one: '내용증명을 무시당했을 때, 변호사 없이 법원에서 지급명령을 받아내는 신청서',
    desc: '소송보다 간단하고 서면 인지액이 1심의 1/10인 독촉절차(민사소송법 제462조 이하) 신청서입니다. 송달료는 별도입니다. 상대가 2주 안에 이의신청을 하지 않으면 판결과 같은 집행력이 생깁니다.',
    fields: [
      { key: 'court', label: '접수할 법원', type: 'text', group: '법원', required: true, ph: '서울중앙지방법원', help: '원칙적으로 채무자 주소지 관할 지방법원 또는 시·군법원입니다. 주소지 구청 기준으로 확인하세요.' },
      { key: 'creditorName', label: '채권자(나) 성명', type: 'text', group: '당사자', required: true, ph: '홍길동', width: 'half' },
      { key: 'creditorRrn', label: '채권자 주민등록번호 (선택)', type: 'text', group: '당사자', ph: '비워 두고 인쇄 후 자필 권장', width: 'half', help: '개인정보 보호를 위해 비워 두고 인쇄 후 자필로 적는 것을 권장합니다. 입력값은 브라우저 밖으로 나가지 않습니다.' },
      { key: 'creditorAddr', label: '채권자 주소', type: 'text', group: '당사자', required: true, ph: '서울특별시 ○○구 ○○로 1, 101동 1001호' },
      { key: 'creditorTel', label: '채권자 연락처', type: 'text', group: '당사자', ph: '010-0000-0000', width: 'half' },
      { key: 'debtorName', label: '채무자(상대) 성명·상호', type: 'text', group: '당사자', required: true, ph: '김○○ / ○○상사', width: 'half' },
      { key: 'debtorRrn', label: '채무자 주민등록번호 (선택)', type: 'text', group: '당사자', ph: '비워 두고 인쇄 후 자필 권장', width: 'half', help: '개인정보 보호를 위해 비워 두고 인쇄 후 자필로 적는 것을 권장합니다. 상대의 번호를 모르면 비워 두세요.' },
      { key: 'debtorAddr', label: '채무자 주소', type: 'text', group: '당사자', required: true, ph: '부산광역시 ○○구 ○○로 22, 3층' },
      { key: 'debtorTel', label: '채무자 연락처 (선택)', type: 'text', group: '당사자', ph: '010-0000-0000', width: 'half' },
      { key: 'principal', label: '청구 금액(원금)', type: 'amount', group: '청구 내용', required: true, ph: '3,000,000', help: '이자·지연손해금은 소가에 넣지 않고 원금만으로 인지액을 계산합니다.' },
      { key: 'dueDate', label: '지급 기한(변제기)', type: 'date', group: '청구 내용' },
      { key: 'interestFrom', label: '지연손해금 기산일 (선택)', type: 'date', group: '청구 내용', help: '지연손해금을 함께 청구할 때만 입력하세요. 보통 변제기 다음 날 또는 내용증명 도달 다음 날로 잡습니다.' },
      { key: 'interestRate', label: '지연손해금 이율(연 %, 선택)', type: 'text', group: '청구 내용', ph: '예: 12 (비워 두면 원금만 청구)', help: '약정이율 또는 법정이율을 직접 판단해 입력하세요. 소송촉진특례법의 연 12%는 소장(지급명령)이 송달된 다음 날부터 적용되므로, 그 전 기간에는 약정이율이나 민법 법정이율(연 5%)을 따로 적는 편이 정확합니다.' },
      { key: 'reason', label: '청구 원인', type: 'textarea', group: '청구 내용', required: true, ph: '예: 2026년 10월 5일 피신청인과 도배 공사 계약을 체결하고 공사를 완료하였으나, 잔금 3,000,000원을 지급하지 않아 2026년 12월 2일 내용증명을 발송하였고, 현재까지 지급받지 못하였습니다.' },
      { key: 'attachments', label: '첨부 서류', type: 'textarea', group: '마무리', ph: '1. 계약서 사본 1부\n2. 내용증명 사본 1부\n3. 통장 거래내역 1부' },
      { key: 'issueDate', label: '작성일', type: 'date', group: '마무리', required: true }
    ],
    hints: function (s) {
      var p = parseAmount(s.principal);
      var out = [];
      if (p > 0) {
        var base = filingFee(p);
        var po = Math.max(1000, Math.floor((base / 10) / 100) * 100);
        out.push(['예상 인지액(종이 접수)', won(po)]);
        out.push(['전자소송 접수 시', won(Math.max(1000, Math.floor((po * 0.9) / 100) * 100))]);
        out.push(['송달료(예납)', '1회분 × 당사자 2명 × 6회분 — 법원 창구·전자소송 화면에서 확인']);
      }
      var ir = parseFloat(String(s.interestRate || '').replace(/[^0-9.]/g, ''));
      if (p > 0 && v(s.interestFrom) && ir > 0) {
        var it = U.interest(p, ir, s.interestFrom, U.todayISO());
        if (it.days > 0) out.push(['오늘까지 지연손해금(연 ' + ir + '%)', won(it.amount) + ' · ' + it.days + '일']);
      }
      out.push(['소가 기준', '원금 ' + (p ? won(p) : '—')]);
      return out;
    },
    checklist: [
      '인지액은 원금 기준 1심 인지액의 1/10이고, 송달료(당사자 수 × 6회분)는 따로 냅니다. 전자소송(ecfs.scourt.go.kr)으로 내면 인지액이 10분의 9로 줄어듭니다.',
      '송달료는 1회분 × 당사자 수 × 6회분을 미리 냅니다. 1회분 금액은 법원 안내 화면에서 확인하세요.',
      '신청서 2부(또는 전자문서)와 인지액 영수필확인서, 송달료 납부서, 증빙 사본을 함께 냅니다.',
      '법원이 지급명령 정본을 채무자에게 송달하면, 채무자는 2주 안에 이의신청을 할 수 있습니다. 이의가 없으면 확정되고 강제집행이 가능합니다.',
      '이의신청이 들어오면 소송으로 넘어가고, 1심 인지액과의 차액을 보정해야 합니다.'
    ],
    notes: [
      { t: '관할', d: '민사소송법 제464조에 따라 채무자의 보통재판적 소재지(주소지)를 관할하는 지방법원 또는 시·군법원이 원칙입니다. 접수 전 법원 전자민원센터의 "지급명령 절차안내"에서 관할과 비용을 한 번 더 확인하세요.' },
      { t: '인지액 계산', d: '민사소송 등 인지법 제2조·제7조 제2항: 1심 인지액(소가 1천만원 미만 0.5%, 1천만~1억 0.45%+5,000원, 1억~10억 0.4%+55,000원)의 10분의 1. 1,000원 미만은 1,000원, 100원 미만은 절사.' },
      { t: '이율', d: '소송촉진 등에 관한 특례법상 법정이율은 2019년 6월 1일부터 연 12%이며, 이 이율은 소장(지급명령 신청서)이 송달된 다음 날부터 적용됩니다.' }
    ],
    build: function (s) {
      var p = parseAmount(s.principal);
      var base = p ? filingFee(p) : 0;
      var po = p ? Math.max(1000, Math.floor((base / 10) / 100) * 100) : 0;
      var from = dotDate(s.interestFrom) || '＿＿. ＿＿. ＿＿.';
      var creditor = val(s.creditorName, '성명') + (v(s.creditorRrn) ? ' (' + v(s.creditorRrn) + ')' : '') + (v(s.creditorAddr) ? '<br>' + addr(s.creditorAddr) : '') + (v(s.creditorTel) ? '<br>연락처: ' + v(s.creditorTel) : '');
      var debtor = val(s.debtorName, '성명·상호') + (v(s.debtorRrn) ? ' (' + v(s.debtorRrn) + ')' : '') + (v(s.debtorAddr) ? '<br>' + addr(s.debtorAddr) : '') + (v(s.debtorTel) ? '<br>연락처: ' + v(s.debtorTel) : '');

      var ir = parseFloat(String(s.interestRate || '').replace(/[^0-9.]/g, ''));
      var claimLine = (v(s.interestFrom) && ir > 0)
        ? ('채무자는 채권자에게 ' + (p ? amountKor(p) : dash('청구 금액')) + ' 및 이에 대하여 ' + from + '부터 다 갚는 날까지 연 ' + ir + '%의 비율로 계산한 돈을 지급하라.')
        : ('채무자는 채권자에게 ' + (p ? amountKor(p) : dash('청구 금액')) + '을 지급하라.');
      var blocks = [
        { kind: 'doctitle', text: '지 급 명 령 신 청 서' },
        { kind: 'kv', rows: [['채권자', creditor], ['채무자', debtor]] },
        { kind: 'sp' },
        { kind: 'h', text: '청 구 취 지' },
        { kind: 'ol', items: [
          claimLine,
          '독촉절차 비용은 채무자가 부담한다.'
        ] },
        { kind: 'p', text: '라는 결정을 구합니다.' },
        { kind: 'sp' },
        { kind: 'h', text: '청 구 원 인' },
        { kind: 'p', text: v(s.reason) || dash('청구 원인을 적어 주세요') }
      ];
      if (v(s.dueDate)) {
        // 변제기가 아직 오지 않았는데 '지급하지 않았다'고 쓰면 사실과 달라진다
        var today = new Date(); today.setHours(0, 0, 0, 0);
        var due = new Date(s.dueDate + 'T00:00:00');
        blocks.push({
          kind: 'p',
          text: due < today
            ? '위 금액의 지급 기한은 ' + fmtDate(s.dueDate) + '이었으나, 채무자는 현재까지 이를 지급하지 않고 있습니다.'
            : '위 금액의 지급 기한은 ' + fmtDate(s.dueDate) + '입니다.'
        });
      }
      blocks.push({ kind: 'sp' });
      blocks.push({ kind: 'h', text: '첨 부 서 류' });
      var att = String(s.attachments || '1. 계약서 사본 1부\n2. 내용증명 사본 1부').split('\n').filter(function (x) { return x.trim(); });
      att.push('인지액 상당액 영수필확인서 1부');
      att.push('송달료 납부서 1부');
      blocks.push({ kind: 'ol', items: att.map(function (x) { return esc(x.replace(/^\s*\d+\.\s*/, '')); }) });
      blocks.push({ kind: 'p', text: '<span class="muted">※ 소가: ' + (p ? won(p) : '—') + ' / 인지액: ' + (po ? won(po) : '확인 필요') + ' (민사소송 등 인지법 제7조 제2항)</span>' });
      blocks.push({ kind: 'sp' });
      blocks.push({ kind: 'sign', date: fmtDate(s.issueDate) || '', role: '채권자', name: s.creditorName || '＿＿＿＿＿' });
      blocks.push({ kind: 'sp' });
      blocks.push({ kind: 'center', text: val(s.court, '○○지방법원') + ' 귀중' });
      return { title: '지 급 명 령 신 청 서', blocks: blocks };
    }
  };

  /* ---------------------------------------------------------------- 3. 용역계약서 */
  var service_contract = {
    id: 'service_contract',
    name: '용역(프리랜서) 계약서',
    tag: '계약서',
    one: '일은 하는데 계약서가 없어 대금·저작권·수정 범위로 싸우는 일을 막는 표준 계약서',
    desc: '외주·프리랜서·크몽 거래 전에 5분 만에 만드는 용역 계약서입니다. 대금 지급기일, 지연이자, 저작권 귀속, 수정 횟수, 비밀유지, 해지 조항까지 넣습니다.',
    fields: [
      { key: 'clientName', label: '발주자(갑) 상호·성명', type: 'text', group: '당사자', required: true, ph: '○○ 주식회사 / 홍길동', width: 'half' },
      { key: 'clientRep', label: '대표자 (선택)', type: 'text', group: '당사자', ph: '김대표', width: 'half' },
      { key: 'clientAddr', label: '발주자 주소', type: 'text', group: '당사자', ph: '서울특별시 ○○구 ○○로 1' },
      { key: 'freelancerName', label: '수급자(을) 성명·상호', type: 'text', group: '당사자', required: true, ph: '홍길동 (○○스튜디오)', width: 'half' },
      { key: 'freelancerBiz', label: '수급자 사업자등록번호 (선택)', type: 'text', group: '당사자', ph: '000-00-00000', width: 'half' },
      { key: 'freelancerAddr', label: '수급자 주소', type: 'text', group: '당사자', ph: '인천광역시 ○○구 ○○로 22' },
      { key: 'projectTitle', label: '용역명', type: 'text', group: '일의 내용', required: true, ph: '브랜드 인스타그램 릴스 10편 제작' },
      { key: 'scope', label: '업무 범위·산출물', type: 'textarea', group: '일의 내용', required: true, ph: '예: 15초 세로형 영상 10편(원본 mp4 + 자막 파일), 각 2회까지 수정', help: '여기가 계약서에서 제일 중요합니다. 산출물 개수·형식·수정 횟수를 숫자로 적으세요.' },
      { key: 'periodStart', label: '시작일', type: 'date', group: '일의 내용', width: 'half' },
      { key: 'periodEnd', label: '완료일', type: 'date', group: '일의 내용', width: 'half' },
      { key: 'amount', label: '용역 대금', type: 'amount', group: '대금', required: true, ph: '3,000,000' },
      { key: 'payTerms', label: '지급 방법', type: 'select', group: '대금', options: [
        { v: 'split', t: '착수금 + 잔금' },
        { v: 'done', t: '완료·검수 후 일시 지급' },
        { v: 'monthly', t: '월 단위 지급' }
      ], default: 'split' },
      { key: 'advanceRate', label: '착수금 비율(%)', type: 'text', group: '대금', ph: '30', onlyIf: function (s) { return (s.payTerms || 'split') === 'split'; } },
      { key: 'payDueDays', label: '검수 후 지급 기한(일)', type: 'text', group: '대금', ph: '7', help: '실무에서는 7~14일이 무난합니다. 하도급법 적용 거래는 60일을 넘길 수 없습니다.' },
      { key: 'delayRate', label: '대금 지연 시 이자(연 %)', type: 'text', group: '대금', ph: '12', default: '12', help: '비워 두지 않도록 12%를 미리 넣어 두었습니다. 이자제한법상 최고 20%까지 정할 수 있습니다.' },
      { key: 'copyright', label: '저작권·성과물 귀속', type: 'select', group: '권리', options: [
        { v: 'license', t: '을에게 저작권, 갑에게 사용권(2차 수정 가능)' },
        { v: 'transfer', t: '갑에게 저작권 전부 양도(대금 완납 시)' },
        { v: 'joint', t: '공동 보유' }
      ], default: 'license' },
      { key: 'revisions', label: '무상 수정 횟수', type: 'text', group: '권리', ph: '2', width: 'half' },
      { key: 'credit', label: '포트폴리오 사용', type: 'select', group: '권리', options: [
        { v: 'allow', t: '을이 작업물을 포트폴리오로 사용 가능' },
        { v: 'after', t: '공개 후에만 사용 가능' },
        { v: 'deny', t: '사용 불가' }
      ], default: 'allow', width: 'half' },
      { key: 'jurisdiction', label: '분쟁 시 관할 법원', type: 'text', group: '기타', ph: '서울중앙지방법원' },
      { key: 'specialTerms', label: '특약 사항 (선택)', type: 'textarea', group: '기타', ph: '예: 원고료와 별도로 교통비 실비 10만원 지급. 납품 지연 시 1일당 대금의 0.1% 감액.' },
      { key: 'issueDate', label: '계약일', type: 'date', group: '기타', required: true }
    ],
    hints: function (s) {
      var out = [];
      var amt = parseAmount(s.amount);
      if (amt) {
        out.push(['계약 금액 표기', U.amountKor(amt)]);
        if ((s.payTerms || 'split') === 'split' && parseAmount(s.advanceRate)) {
          var adv = Math.round(amt * parseAmount(s.advanceRate) / 100);
          out.push(['착수금 / 잔금', won(adv) + ' / ' + won(amt - adv)]);
        }
      }
      if (parseAmount(s.delayRate) > 20) out.push(['주의', '연 20%를 넘는 지연이자는 이자제한법상 문제가 될 수 있습니다']);
      return out;
    },
    checklist: [
      '양측이 같은 파일을 보관하도록 PDF로 만들어 이메일·카톡으로 주고받고, "확인했습니다" 답을 남기세요.',
      '도장이 없어도 서명·날인이나 본인 확인·진정성립이 입증되는 전자서명 등으로 효력이 다뤄질 수 있습니다. 다만 분쟁 예방을 위해 자필 서명본 또는 날짜·신원이 남는 형태로 보관하세요.',
      '대금은 계약서에 적힌 계좌로만 받고, 입금 내역을 남기세요.',
      '상대가 법인이라면 사업자등록증과 대표자명을 확인하고, 가능하면 법인 인감도장을 받으세요.',
      '산출물이 여러 개라면 납품 목록을 별지로 붙이고 수령 확인을 문자로 받아 두세요.'
    ],
    notes: [
      { t: '하도급법', d: '원사업자-수급사업자 관계로 하도급법이 적용되면 서면 발급 의무, 60일 내 대금 지급, 지연이자 지급 의무가 생깁니다. 이 계약서는 그보다 짧은 기한을 기본값으로 잡았습니다.' },
      { t: '근로자성', d: '계속적·종속적 업무라면 근로계약으로 판단될 수 있습니다. 업무 시간·장소·지휘를 회사가 통제한다면 계약서 이름과 무관하게 근로기준법이 적용될 수 있습니다.' },
      { t: '저작권', d: '저작권은 원칙적으로 창작자(을)에게 있습니다. 양도하려면 "저작재산권 전부를 양도한다"는 명시가 필요합니다(저작권법 제45조).' }
    ],
    build: function (s) {
      var amt = parseAmount(s.amount);
      var payTerms = s.payTerms || 'split';
      var delay = parseAmount(s.delayRate) || 12;
      var due = parseAmount(s.payDueDays) || 7;
      var rev = parseAmount(s.revisions);
      var copyText = {
        license: '성과물의 저작권은 을에게 귀속하고, 갑은 계약 목적 범위 안에서 이를 사용할 수 있다. 갑은 사용권 범위 안에서 성과물을 2차적으로 수정·편집할 수 있다.',
        transfer: '갑이 대금 전액을 지급한 때에 성과물에 관한 저작재산권 전부를 갑에게 양도하며, 을은 이에 필요한 권리 이전에 협조한다.',
        joint: '성과물의 저작권은 갑과 을이 공동으로 보유하며, 어느 일방이 제3자에게 이용을 허락하려면 상대방의 서면 동의를 받는다.'
      }[s.copyright || 'license'];
      var creditText = {
        allow: '을은 성과물을 자신의 포트폴리오로 사용할 수 있다.',
        after: '을은 성과물이 공개된 이후에 한하여 포트폴리오로 사용할 수 있다.',
        deny: '을은 갑의 사전 동의 없이 성과물을 포트폴리오로 사용할 수 없다.'
      }[s.credit || 'allow'];

      var payClause;
      if (payTerms === 'split') {
        var rate = parseAmount(s.advanceRate) || 30;
        var adv = Math.round(amt * rate / 100);
        payClause = '갑은 계약 체결 시 대금의 ' + rate + '%인 ' + won(adv) + '을 착수금으로 지급하고, 나머지 ' + won(amt - adv) + '은 검수 완료 후 ' + due + '일 이내에 지급한다.';
      } else if (payTerms === 'monthly') {
        payClause = '갑은 매월 말일 기준으로 작업분에 대한 대금을 산정하여 다음 달 ' + due + '일 이내에 지급한다.';
      } else {
        payClause = '갑은 성과물 검수 완료 후 ' + due + '일 이내에 대금 전액 ' + won(amt) + '을 지급한다.';
      }

      var blocks = [
        { kind: 'doctitle', text: '용 역 계 약 서' },
        { kind: 'p', text: val(s.clientName, '발주자') + '(이하 "갑"이라 한다)와 ' + val(s.freelancerName, '수급자') + '(이하 "을"이라 한다)는 아래와 같이 용역계약을 체결한다.' },
        { kind: 'kv', rows: [
          ['갑(발주자)', val(s.clientName, '상호·성명') + (v(s.clientRep) ? ' (대표 ' + v(s.clientRep) + ')' : '') + (v(s.clientAddr) ? '<br>' + addr(s.clientAddr) : '')],
          ['을(수급자)', val(s.freelancerName, '성명·상호') + (v(s.freelancerBiz) ? '<br>사업자등록번호 ' + v(s.freelancerBiz) : '') + (v(s.freelancerAddr) ? '<br>' + addr(s.freelancerAddr) : '')]
        ] },
        { kind: 'sp' },
        { kind: 'h', text: '제1조 (목적)' },
        { kind: 'p', text: '이 계약은 갑이 을에게 위탁하는 용역의 내용, 대금, 권리관계 및 당사자의 의무를 정함을 목적으로 한다.' },
        { kind: 'h', text: '제2조 (용역의 내용)' },
        { kind: 'p', text: '① 용역명: ' + val(s.projectTitle, '용역명') },
        { kind: 'p', text: '② 업무 범위 및 산출물: ' + (v(s.scope) || dash('업무 범위')) },
        { kind: 'p', text: '③ 수행 기간: ' + (v(s.periodStart) ? fmtDate(s.periodStart) : '＿＿년 ＿＿월 ＿＿일') + '부터 ' + (v(s.periodEnd) ? fmtDate(s.periodEnd) : '＿＿년 ＿＿월 ＿＿일') + '까지' },
        { kind: 'h', text: '제3조 (대금 및 지급)' },
        { kind: 'p', text: '① 용역 대금은 ' + (amt ? amountKor(amt) : dash('금액')) + '(부가가치세 별도)으로 한다.' },
        { kind: 'p', text: '② ' + payClause },
        { kind: 'p', text: '③ 갑이 대금 지급을 지체하는 경우, 갑은 지체된 금액에 대하여 그 다음 날부터 다 갚는 날까지 연 ' + delay + '%의 비율로 계산한 지연이자를 을에게 지급한다.' },
        { kind: 'h', text: '제4조 (검수)' },
        { kind: 'p', text: '① 갑은 성과물을 받은 날부터 ' + due + '일 이내에 검수하고 그 결과를 을에게 통지한다.' },
        { kind: 'p', text: '② 위 기간 안에 통지하지 않으면 검수를 완료한 것으로 본다.' },
        { kind: 'p', text: '③ 무상 수정은 ' + (rev ? rev + '회' : '＿＿회') + '까지로 하며, 그 범위를 넘는 수정이나 업무 범위의 변경은 별도 대금을 협의한다.' },
        { kind: 'h', text: '제5조 (권리의 귀속)' },
        { kind: 'p', text: '① ' + copyText },
        { kind: 'p', text: '② ' + creditText },
        { kind: 'p', text: '③ 을은 성과물 제작에 사용한 제3자의 저작물·폰트·음원을 적법하게 사용하였음을 보증한다.' },
        { kind: 'h', text: '제6조 (비밀유지)' },
        { kind: 'p', text: '양 당사자는 이 계약 및 용역 수행 과정에서 알게 된 상대방의 기술·영업·고객 정보를 제3자에게 누설하지 않으며, 계약 종료 후에도 같은 의무를 진다.' },
        { kind: 'h', text: '제7조 (계약의 해지)' },
        { kind: 'p', text: '① 어느 일방이 정당한 사유 없이 이 계약상 의무를 이행하지 않거나 이행할 수 없게 된 때에는 상대방은 서면으로 최고한 뒤 계약을 해지할 수 있다.' },
        { kind: 'p', text: '② 갑의 사정으로 중도 해지하는 경우, 갑은 해지 시점까지의 진행분에 상당하는 대금과 을이 실제로 지출한 비용을 지급한다.' },
        { kind: 'h', text: '제8조 (손해배상)' },
        { kind: 'p', text: '당사자가 이 계약을 위반하여 상대방에게 손해를 입힌 경우 그 손해를 배상한다. 다만 천재지변 등 불가항력으로 인한 경우는 예외로 한다.' },
        { kind: 'h', text: '제9조 (분쟁의 해결)' },
        { kind: 'p', text: '이 계약에 관한 분쟁은 상호 협의로 해결하며, 협의가 이루어지지 않는 경우 ' + val(s.jurisdiction, '○○지방법원') + '을 제1심 관할 법원으로 한다.' }
      ];
      if (v(s.specialTerms)) {
        blocks.push({ kind: 'h', text: '제10조 (특약)' });
        blocks.push({ kind: 'p', text: v(s.specialTerms) });
      }
      blocks.push({ kind: 'p', text: '<span class="muted">이 계약의 성립을 증명하기 위하여 계약서 2부를 작성하고 각 1부씩 보관한다.</span>' });
      blocks.push({ kind: 'sp' });
      blocks.push({ kind: 'sign2', date: fmtDate(s.issueDate) || '', left: { role: '갑(발주자)', name: s.clientName || '＿＿＿＿＿' }, right: { role: '을(수급자)', name: s.freelancerName || '＿＿＿＿＿' } });
      return { title: '용 역 계 약 서', blocks: blocks };
    }
  };

  /* ---------------------------------------------------------------- 4. 차용증 */
  var loan = {
    id: 'loan',
    name: '차용증(금전소비대차계약서)',
    tag: '계약서',
    one: '현금 빌려주고 카톡만 남기는 대신, 이자·변제기·지연이자까지 못 박는 문서',
    desc: '지인·가족 간 돈 거래, 사업자금 대여에 쓰는 표준 차용증입니다. 이자율 상한(연 20%) 경고와 변제기·분할상환·연대보증 항목을 포함합니다.',
    fields: [
      { key: 'lenderName', label: '대여자(빌려준 사람)', type: 'text', group: '당사자', required: true, ph: '홍길동', width: 'half' },
      { key: 'lenderAddr', label: '대여자 주소', type: 'text', group: '당사자', ph: '서울특별시 ○○구 ○○로 1' },
      { key: 'borrowerName', label: '차용자(빌린 사람)', type: 'text', group: '당사자', required: true, ph: '김○○', width: 'half' },
      { key: 'borrowerAddr', label: '차용자 주소', type: 'text', group: '당사자', ph: '부산광역시 ○○구 ○○로 22' },
      { key: 'borrowerTel', label: '차용자 연락처', type: 'text', group: '당사자', ph: '010-0000-0000', width: 'half' },
      { key: 'amount', label: '대여 금액', type: 'amount', group: '조건', required: true, ph: '10,000,000' },
      { key: 'loanDate', label: '대여일(돈 준 날)', type: 'date', group: '조건', required: true },
      { key: 'interestRate', label: '약정 이자(연 %)', type: 'text', group: '조건', ph: '0', help: '이자제한법상 최고이자율은 연 20%입니다. 0으로 두면 무이자입니다.' },
      { key: 'repayDate', label: '변제기(갚는 날)', type: 'date', group: '조건', required: true },
      { key: 'repayMethod', label: '변제 방법', type: 'select', group: '조건', options: [
        { v: 'lump', t: '만기 일시 상환' },
        { v: 'monthly', t: '매월 원리금 균등 분할' },
        { v: 'interest_only', t: '이자만 매월, 원금은 만기' }
      ], default: 'lump' },
      { key: 'delayRate', label: '지연손해금(연 %)', type: 'text', group: '조건', ph: '12', default: '12', help: '약정이 없으면 법정이율(민법 연 5%·상사 연 6%)이 적용됩니다. 12%를 미리 넣어 두었으니 필요하면 고치세요.' },
      { key: 'collateral', label: '담보·보증 (선택)', type: 'text', group: '보강', ph: '예: 연대보증인 김철수(010-0000-0000)' },
      { key: 'specialTerms', label: '특약 사항 (선택)', type: 'textarea', group: '보강', ph: '예: 2027년 3월까지 일부 상환 시 잔액에 대해서만 이자를 계산한다.' },
      { key: 'issueDate', label: '작성일', type: 'date', group: '보강', required: true }
    ],
    hints: function (s) {
      var out = [];
      var amt = parseAmount(s.amount);
      if (amt) out.push(['금액 표기', U.amountKor(amt)]);
      var ir = parseFloat(String(s.interestRate || '0').replace(/[^0-9.]/g, '')) || 0;
      if (ir > 20) out.push(['경고', '연 20% 초과 이자는 이자제한법 위반으로 무효·형사처벌 대상입니다']);
      if (amt && ir > 0 && v(s.loanDate) && v(s.repayDate)) {
        var it = U.interest(amt, ir, s.loanDate, s.repayDate);
        if (it.days > 0) out.push(['만기까지 이자(단리)', won(it.amount) + ' · ' + it.days + '일']);
        out.push(['만기 상환 총액', won(amt + it.amount)]);
      }
      out.push(['공증', '강제집행을 바로 받으려면 공증인가 법무법인에서 "강제집행 인낙" 공증을 받으세요']);
      return out;
    },
    checklist: [
      '돈은 반드시 계좌이체로 보내고, 이체 메모에 "대여금"이라고 남기세요. 현금이면 수령 확인란에 자필 서명을 받으세요.',
      '차용증은 2부를 만들어 각 1부씩 보관하고, 가능하면 채권자·채무자 모두 자필로 주소·주민등록번호를 적고 무인(拇印)을 찍습니다.',
      '공증(강제집행 인낙)을 받아 두면 상대가 안 갚을 때 소송 없이 강제집행이 가능합니다.',
      '이자율이 연 20%를 넘으면 초과 부분은 무효이고 형사처벌 대상입니다(이자제한법 제2조·제8조).',
      '돈을 갚기로 한 날부터 민사 채권은 10년, 상사 채권은 5년 안에 청구해야 하고, 이자 채권은 3년입니다(민법 제162조·제163조). 내용증명을 보내 시효를 중단시킬 수 있습니다.'
    ],
    notes: [
      { t: '법정이자율', d: '약정 이자가 없으면 민법상 연 5%(상사는 연 6%)가 적용됩니다. 무이자로 하려면 "이자 없이"라고 명시하세요.' },
      { t: '지연손해금', d: '약정이 없으면 민법 원칙에 따라 법정이율이 적용되지만, 소송에서는 소송촉진법상 12%가 문제될 수 있습니다. 미리 정해 두는 편이 안전합니다.' }
    ],
    build: function (s) {
      var amt = parseAmount(s.amount);
      var ir = String(s.interestRate == null ? '' : s.interestRate).replace(/[^0-9.]/g, '');
      ir = ir === '' ? '0' : ir;
      var delay = parseAmount(s.delayRate) || 12;
      var method = s.repayMethod || 'lump';
      var methodText = {
        lump: '차용자는 변제기일에 원금 전액을 일시에 상환한다.',
        monthly: '차용자는 대여일부터 매월 같은 날 원금과 이자를 균등 분할하여 상환하고, 잔액을 변제기일에 상환한다.',
        interest_only: '차용자는 매월 이자를 지급하고, 원금은 변제기일에 일시 상환한다.'
      }[method];

      var blocks = [
        { kind: 'doctitle', text: '금 전 소 비 대 차 계 약 서 (차 용 증)' },
        { kind: 'p', text: '아래 당사자는 다음과 같이 금전소비대차계약을 체결한다.' },
        { kind: 'kv', rows: [
          ['대여자(채권자)', val(s.lenderName, '성명') + (v(s.lenderAddr) ? '<br>' + addr(s.lenderAddr) : '')],
          ['차용자(채무자)', val(s.borrowerName, '성명') + (v(s.borrowerAddr) ? '<br>' + addr(s.borrowerAddr) : '') + (v(s.borrowerTel) ? '<br>연락처 ' + v(s.borrowerTel) : '')]
        ] },
        { kind: 'sp' },
        { kind: 'table', head: ['항목', '내용'], rows: [
          ['대여 금액', amt ? amountKor(amt) : dash('금액')],
          ['대여일', (v(s.loanDate) ? fmtDate(s.loanDate) : dash('날짜'))],
          ['변제기', (v(s.repayDate) ? fmtDate(s.repayDate) : dash('날짜'))],
          ['약정 이자', '연 ' + ir + '%'],
          ['변제 방법', method === 'lump' ? '만기 일시 상환' : method === 'monthly' ? '매월 분할 상환' : '이자 월 지급, 원금 만기 상환'],
          ['지연손해금', '연 ' + delay + '%']
        ] },
        { kind: 'h', text: '제1조 (목적)' },
        { kind: 'p', text: '대여자는 차용자에게 위 금액을 대여하고, 차용자는 이를 차용하여 위 조건에 따라 상환한다.' },
        { kind: 'h', text: '제2조 (이자)' },
        { kind: 'p', text: ir === '0' ? '이 계약은 무이자로 하며, 차용자는 이자를 지급하지 않는다.' : '차용자는 대여 금액에 대하여 대여일부터 다 갚는 날까지 연 ' + ir + '%의 비율로 계산한 이자를 지급한다.' },
        { kind: 'h', text: '제3조 (상환)' },
        { kind: 'p', text: '① ' + methodText },
        { kind: 'p', text: '② 상환은 대여자가 지정한 계좌로 이체하는 방법으로 하고, 이체 기록을 상환의 증거로 한다.' },
        { kind: 'h', text: '제4조 (지연손해금)' },
        { kind: 'p', text: '차용자가 변제기까지 상환하지 않은 경우, 차용자는 미상환 금액에 대하여 변제기 다음 날부터 다 갚는 날까지 연 ' + delay + '%의 비율로 계산한 지연손해금을 대여자에게 지급한다.' },
        { kind: 'h', text: '제5조 (기한의 이익 상실)' },
        { kind: 'p', text: '차용자가 이자를 2회 이상 지급하지 않거나, 주소를 통지하지 않고 이사하여 연락이 되지 않는 경우, 차용자는 기한의 이익을 잃고 즉시 잔액 전부를 상환하여야 한다.' }
      ];
      if (v(s.collateral)) {
        blocks.push({ kind: 'h', text: '제6조 (담보·보증)' });
        blocks.push({ kind: 'p', text: v(s.collateral) });
      }
      if (v(s.specialTerms)) {
        blocks.push({ kind: 'h', text: '제7조 (특약)' });
        blocks.push({ kind: 'p', text: v(s.specialTerms) });
      }
      blocks.push({ kind: 'p', text: '<span class="muted">위 계약을 증명하기 위하여 이 계약서 2부를 작성하고, 각 1부를 보관한다.</span>' });
      blocks.push({ kind: 'sp' });
      blocks.push({ kind: 'sign2', date: fmtDate(s.issueDate) || '', left: { role: '대여자', name: s.lenderName || '＿＿＿＿＿' }, right: { role: '차용자', name: s.borrowerName || '＿＿＿＿＿' } });
      return { title: '금 전 소 비 대 차 계 약 서', blocks: blocks };
    }
  };

  /* ---------------------------------------------------------------- 5. 임금 체불 */
  var wage = {
    id: 'wage',
    name: '임금 체불 지급 요구서',
    tag: '노동',
    one: '월급이 안 들어왔을 때, 사장에게 보내는 최고장 + 노동청 진정 준비물',
    desc: '근로기준법 제36조(14일 내 금품 청산)와 제37조(지연이자)를 근거로 미지급 임금을 요구하는 통지서입니다. 노동청 진정 전에 보내 두면 증거가 됩니다.',
    fields: [
      { key: 'workerName', label: '근로자 성명', type: 'text', group: '당사자', required: true, ph: '홍길동', width: 'half' },
      { key: 'workerTel', label: '근로자 연락처', type: 'text', group: '당사자', ph: '010-0000-0000', width: 'half' },
      { key: 'workerAddr', label: '근로자 주소', type: 'text', group: '당사자', ph: '서울특별시 ○○구 ○○로 1' },
      { key: 'companyName', label: '사업장 상호', type: 'text', group: '당사자', required: true, ph: '○○ 주식회사', width: 'half' },
      { key: 'companyRep', label: '대표자 성명', type: 'text', group: '당사자', ph: '김사장', width: 'half' },
      { key: 'companyAddr', label: '사업장 주소', type: 'text', group: '당사자', required: true, ph: '서울특별시 ○○구 ○○로 33, 4층' },
      { key: 'employmentStart', label: '입사일', type: 'date', group: '근무 정보', required: true },
      { key: 'employmentEnd', label: '퇴사일 (재직 중이면 비움)', type: 'date', group: '근무 정보' },
      { key: 'jobDesc', label: '직무·근무 형태', type: 'text', group: '근무 정보', ph: '예: 매장 관리, 주 5일 09시~18시' },
      { key: 'unpaidDesc', label: '미지급 내역', type: 'textarea', group: '청구 금액', required: true, ph: '2026년 10월분 임금 2,300,000원\n2026년 11월분 임금 2,300,000원', help: '한 줄에 한 건씩. 귀속 월과 금액을 정확히 적으세요.' },
      { key: 'amount', label: '미지급 총액', type: 'amount', group: '청구 금액', required: true, ph: '4,600,000' },
      { key: 'dueDate', label: '지급 요구 기한', type: 'date', group: '청구 금액', required: true },
      { key: 'retirePay', label: '퇴직금 별도 청구 (선택)', type: 'select', group: '청구 금액', options: [{ v: '', t: '해당 없음' }, { v: 'yes', t: '퇴직금도 함께 청구' }], default: '' },
      { key: 'issueDate', label: '작성일', type: 'date', group: '마무리', required: true }
    ],
    hints: function (s) {
      var out = [];
      var amt = parseAmount(s.amount);
      if (amt) {
        out.push(['청구 금액 표기', U.amountKor(amt)]);
        var it = U.interest(amt, 20, s.dueDate || U.todayISO(), U.todayISO());
        out.push(['지연이자율', '근로기준법 제37조 — 연 20%']);
        if (it.days > 0) out.push(['기한 경과 시 지연이자', won(it.amount) + ' · ' + it.days + '일']);
      }
      out.push(['신고', '고용노동부 노동포털(1350)에서 임금체불 진정 접수 가능']);
      return out;
    },
    checklist: [
      '근로계약서, 급여명세서, 통장 입금내역, 근무기록(카톡·출근부)을 모아 두세요. 노동청 진정의 핵심 증거입니다.',
      '이 요구서는 "최고장" 역할을 합니다. 발송 후 기한이 지나면 고용노동부 노동포털(1350)에서 진정을 접수하세요.',
      '퇴직 후라면 14일 이내 금품 청산 의무(근로기준법 제36조)가 있고, 지연 시 연 20% 이자(제37조)가 붙습니다.',
      '임금채권 소멸시효는 3년입니다. 미루지 말고 바로 움직이세요.',
      '임금을 지급하지 않은 사업주는 고용노동부 안내 기준 5년 이하의 징역 또는 5천만원 이하의 벌금에 처해질 수 있습니다. 노동청에 사실관계를 정확히 신고하세요.'
    ],
    notes: [
      { t: '근거 조문', d: '근로기준법 제36조(금품 청산), 제37조(지연이자), 제43조(임금 지급). 근로자가 퇴직하면 14일 안에 임금·퇴직금을 지급해야 합니다.' },
      { t: '진정 절차', d: '노동포털 → 민원신청 → 임금체불 진정. 사업장 관할 지방고용노동청이 조사하고, 필요하면 검찰 송치·체불액 지급명령으로 이어집니다.' }
    ],
    build: function (s) {
      var amt = parseAmount(s.amount);
      var wsec = 0;
      function W(title) { return { kind: 'h', text: (++wsec) + '. ' + title }; }
      var items = String(s.unpaidDesc || '').split('\n').filter(function (x) { return x.trim(); });
      var blocks = [
        { kind: 'doctitle', text: '임 금 체 불 지 급 요 구 서' },
        { kind: 'kv', rows: [
          ['요구인(근로자)', val(s.workerName, '성명') + (v(s.workerAddr) ? '<br>' + addr(s.workerAddr) : '') + (v(s.workerTel) ? '<br>연락처 ' + v(s.workerTel) : '')],
          ['수신인(사업주)', val(s.companyName, '상호') + (v(s.companyRep) ? ' (대표 ' + v(s.companyRep) + ')' : '') + (v(s.companyAddr) ? '<br>' + addr(s.companyAddr) : '')]
        ] },
        { kind: 'p', text: '본인은 귀 사업장에서 근무한 근로자로서, 아래와 같이 미지급 임금의 지급을 요구합니다.' },
        W('근무 사실'),
        { kind: 'p', text: '본인은 ' + (v(s.employmentStart) ? fmtDate(s.employmentStart) : dash('입사일')) + '부터 ' + (v(s.employmentEnd) ? fmtDate(s.employmentEnd) : '현재까지') + ' 귀 사업장에서 ' + (v(s.jobDesc) || dash('직무')) + '(으)로 근무하였습니다.' },
        W('미지급 임금'),
        { kind: 'ol', items: items.length ? items.map(function (x) { return esc(x.replace(/^\s*\d+\.\s*/, '')); }) : [dash('미지급 내역')] },
        { kind: 'p', text: '합계: <strong>' + (amt ? amountKor(amt) : dash('금액')) + '</strong>' + (s.retirePay === 'yes' ? ' (퇴직금 별도)' : '') }
      ];
      if (v(s.employmentEnd)) {
        blocks.push(W('법적 근거'));
        blocks.push({ kind: 'p', text: '근로기준법 제36조에 따라 사용자는 근로자가 퇴직한 때부터 14일 이내에 임금 전액을 지급하여야 합니다. 또한 같은 법 제37조에 따라 지급이 지연되는 금액에 대하여는 연 20%의 지연이자가 발생합니다.' });
        blocks.push(W('요구 사항'));
      } else {
        blocks.push(W('요구 사항'));
      }
      blocks.push({ kind: 'p', text: '귀하는 ' + (v(s.dueDate) ? fmtDate(s.dueDate) : dash('기한')) + '까지 본인에게 위 미지급 임금 ' + (amt ? won(amt) : '') + ' 및 이에 대한 지연이자를 지급하여 주시기 바랍니다.' });
      blocks.push(W('이행하지 않을 경우'));
      blocks.push({ kind: 'p', text: '위 기한까지 지급하지 않을 경우, 본인은 고용노동청에 임금체불 진정을 제기하고, 민사상 지급명령·소송 등 가능한 모든 법적 절차를 진행할 것입니다.' });
      blocks.push({ kind: 'p', text: '위와 같이 요구합니다.' });
      blocks.push({ kind: 'sp' });
      blocks.push({ kind: 'sign', date: fmtDate(s.issueDate) || '', role: '요구인', name: s.workerName || '＿＿＿＿＿' });
      return { title: '임 금 체 불 지 급 요 구 서', blocks: blocks };
    }
  };

  /* ---------------------------------------------------------------- 6. 개인정보 삭제 요구 */
  var privacy = {
    id: 'privacy',
    name: '개인정보 삭제·처리정지 요구서',
    tag: '개인정보',
    one: '내 번호·사진·후기가 엉뚱한 사이트에 올라가 있을 때, 지우게 만드는 요구서',
    desc: '개인정보보호법 제36조(정정·삭제), 제37조(처리정지)를 근거로 작성합니다. 쇼핑몰·커뮤니티·모르는 사이트에 남은 개인정보를 지우게 하는 첫 단계입니다.',
    fields: [
      { key: 'requesterName', label: '요구인 성명', type: 'text', group: '누가 요구하나요', required: true, ph: '홍길동', width: 'half' },
      { key: 'requesterTel', label: '연락처', type: 'text', group: '누가 요구하나요', required: true, ph: '010-0000-0000', width: 'half' },
      { key: 'requesterAddr', label: '주소', type: 'text', group: '누가 요구하나요', ph: '서울특별시 ○○구 ○○로 1' },
      { key: 'requesterEmail', label: '이메일 (회신 받을 곳)', type: 'text', group: '누가 요구하나요', required: true, ph: 'name@example.com' },
      { key: 'companyName', label: '상대 사업자·사이트 이름', type: 'text', group: '어디에', required: true, ph: '○○몰 / ○○커뮤니티', width: 'half' },
      { key: 'companyUrl', label: '사이트 주소', type: 'text', group: '어디에', ph: 'https://example.com', width: 'half' },
      { key: 'companyAddr', label: '사업자 주소 (선택)', type: 'text', group: '어디에', ph: '사업자정보확인에 표시된 주소' },
      { key: 'dataItems', label: '삭제·처리정지를 요구할 정보', type: 'textarea', group: '무엇을', required: true, ph: '예: 본인 이름, 휴대전화번호, 주소가 포함된 게시글 3건(2026-11-20 작성분) 및 첨부 사진' },
      { key: 'reason', label: '요구 사유 (선택)', type: 'textarea', group: '무엇을', ph: '예: 동의 없이 수집·게시되었고, 현재 서비스 이용 목적이 소멸하였습니다.' },
      { key: 'demandType', label: '요구 종류', type: 'select', group: '무엇을', options: [
        { v: 'delete', t: '삭제' },
        { v: 'stop', t: '처리정지' },
        { v: 'both', t: '삭제 + 처리정지' }
      ], default: 'both' },
      { key: 'dueDate', label: '회신·처리 기한', type: 'date', group: '마무리', required: true },
      { key: 'issueDate', label: '작성일', type: 'date', group: '마무리', required: true }
    ],
    hints: function () {
      return [
        ['법적 근거', '개인정보보호법 제36조(정정·삭제), 제37조(처리정지)'],
        ['처리 기한', '처리자는 지체 없이 조치하고 그 결과를 알려야 합니다'],
        ['안 되면', '개인정보보호위원회 신고(118) 또는 개인정보 분쟁조정위원회 조정 신청']
      ];
    },
    checklist: [
      '게시물 화면과 URL을 캡처해 두세요. 삭제되면 증거가 사라집니다.',
      '사이트 하단의 개인정보처리방침에서 개인정보 보호책임자·문의처를 확인해 그 주소로 보내면 더 빠릅니다.',
      '처리 결과를 받지 못하면 개인정보보호위원회(국번 없이 118)에 신고하거나 분쟁조정을 신청할 수 있습니다.',
      '명예훼손·모욕이 포함된 게시물은 삭제 요구와 별도로 수사기관 신고를 검토하세요.'
    ],
    notes: [
      { t: '근거', d: '개인정보보호법 제36조는 정보주체의 정정·삭제 요구권을, 제37조는 처리정지 요구권을 정하고 있습니다. 처리자는 지체 없이 조치하고 결과를 통지해야 합니다.' },
      { t: '주의', d: '본인 확인을 위해 신분증 사본을 요구받을 수 있습니다. 이때 주민등록번호 뒷자리와 주소는 가리고, "개인정보 확인 목적 외 사용 금지"를 적어 보내세요.' }
    ],
    build: function (s) {
      var type = s.demandType || 'both';
      var typeText = { delete: '삭제', stop: '처리정지', both: '삭제 및 처리정지' }[type];
      var blocks = [
        { kind: 'doctitle', text: '개 인 정 보 삭 제 · 처 리 정 지 요 구 서' },
        { kind: 'kv', rows: [
          ['요구인(정보주체)', val(s.requesterName, '성명') + (v(s.requesterAddr) ? '<br>' + addr(s.requesterAddr) : '') + (v(s.requesterTel) ? '<br>연락처 ' + v(s.requesterTel) : '') + (v(s.requesterEmail) ? '<br>이메일 ' + v(s.requesterEmail) : '')],
          ['수신인(개인정보처리자)', val(s.companyName, '상호') + (v(s.companyUrl) ? '<br>' + v(s.companyUrl) : '') + (v(s.companyAddr) ? '<br>' + addr(s.companyAddr) : '')]
        ] },
        { kind: 'p', text: '본인은 개인정보보호법 제36조 및 제37조에 따라 아래 개인정보의 ' + typeText + '를 요구합니다.' },
        { kind: 'h', text: '1. 대상 개인정보' },
        { kind: 'p', text: v(s.dataItems) || dash('대상 정보') },
        { kind: 'h', text: '2. 요구 사유' },
        { kind: 'p', text: (v(s.reason) ? v(s.reason) : '위 정보는 본인의 동의 없이 수집·게시되었거나, 수집 목적이 달성되어 보관할 필요가 없습니다.') },
        { kind: 'h', text: '3. 요구 사항' },
        { kind: 'ol', items: [
          '위 개인정보를 ' + typeText + '할 것',
          '위 정보가 검색엔진·제휴 사이트 등에 제공된 경우 그 목록과 함께 회수·삭제를 요청할 것',
          '조치 결과를 ' + (v(s.dueDate) ? fmtDate(s.dueDate) : dash('기한')) + '까지 본인의 이메일(' + (v(s.requesterEmail) || dash('이메일')) + ')로 통지할 것'
        ] },
        { kind: 'h', text: '4. 안내' },
        { kind: 'p', text: '개인정보보호법 제36조 제3항 및 제37조 제3항에 따라 귀하는 지체 없이 조치하고 그 결과를 본인에게 알려야 합니다. 정당한 사유 없이 요구에 따르지 않을 경우, 본인은 개인정보보호위원회에 신고하고 개인정보 분쟁조정위원회에 조정을 신청할 수 있음을 알려드립니다.' },
        { kind: 'p', text: '위와 같이 요구합니다.' },
        { kind: 'sp' },
        { kind: 'sign', date: fmtDate(s.issueDate) || '', role: '요구인', name: s.requesterName || '＿＿＿＿＿' },
        { kind: 'sp' },
        { kind: 'p', text: '<span class="muted">※ 본인 확인용 신분증 사본을 요구하는 경우, 주민등록번호 뒷자리와 상세 주소는 가린 상태로 제출하며 개인정보 확인 목적 외 사용을 금합니다.</span>' }
      ];
      return { title: '개 인 정 보 삭 제 요 구 서', blocks: blocks };
    }
  };

  global.DOCS = [notice, payment_order, service_contract, loan, wage, privacy];
  global.NOTICE_TYPES = NOTICE_TYPES;
})(window);
