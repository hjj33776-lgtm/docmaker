/* util.js — 공통 포맷 도구. 외부 라이브러리 0개, 네트워크 요청 0건. */
(function (global) {
  'use strict';

  var U = {};

  U.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  // 줄바꿈만 살리고 나머지는 escape
  U.lines = function (s) {
    return U.esc(s).replace(/\n{2,}/g, '\n').replace(/\n/g, '<br>');
  };

  U.parseAmount = function (v) {
    if (typeof v === 'number') return Math.round(v);
    var n = String(v == null ? '' : v).replace(/[^0-9]/g, '');
    return n ? parseInt(n, 10) : 0;
  };

  U.won = function (n) {
    var v = U.parseAmount(n);
    return v.toLocaleString('ko-KR') + '원';
  };

  U.wonNum = function (n) { return U.parseAmount(n).toLocaleString('ko-KR'); };

  var DIGIT = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
  var SMALL = ['', '십', '백', '천'];

  function readUnder10000(n) {
    var out = '', s = String(n), len = s.length;
    for (var i = 0; i < len; i++) {
      var d = +s[i];
      var pos = len - i - 1; // 0:일, 1:십, 2:백, 3:천
      if (d === 0) continue;
      out += (d === 1 ? '' : DIGIT[d]) + SMALL[pos];
    }
    return out;
  }

  // 12345678 -> 일천이백삼십사만오천육백칠십팔
  U.numToKor = function (n) {
    n = U.parseAmount(n);
    if (!n) return '영';
    var units = ['', '만', '억', '조'];
    var out = '', i = 0, rest = n;
    while (rest > 0) {
      var chunk = rest % 10000;
      if (chunk) {
        var read = readUnder10000(chunk);
        // 만·억·조 단위에서 1은 "일"을 살려 적는다 (10000 → 일만, 1억 → 일억)
        if (chunk === 1 && i > 0) read = '일';
        out = read + units[i] + out;
      }
      rest = Math.floor(rest / 10000);
      i++;
    }
    return out;
  };

  // 금액 표기: 금 3,000,000원(금삼백만원정)
  U.amountKor = function (n) {
    var v = U.parseAmount(n);
    if (!v) return '';
    return '금 ' + U.wonNum(v) + '원(금' + U.numToKor(v) + '원정)';
  };

  U.todayISO = function () {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };

  function parts(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) return null;
    return [m[1], String(+m[2]), String(+m[3])];
  }

  // 2026-12-14 -> 2026년 12월 14일
  U.fmtDate = function (iso) {
    var p = parts(iso);
    return p ? p[0] + '년 ' + p[1] + '월 ' + p[2] + '일' : '';
  };

  // 2026-12-14 -> 2026. 12. 14.
  U.dotDate = function (iso) {
    var p = parts(iso);
    return p ? p[0] + '. ' + p[1] + '. ' + p[2] + '.' : '';
  };

  // 이자·지연손해금 단리 계산 (일 단위, 1년 365일)
  U.interest = function (principal, annualRate, fromISO, toISO) {
    var a = new Date(fromISO), b = new Date(toISO);
    if (isNaN(a) || isNaN(b) || b <= a) return { days: 0, amount: 0 };
    var days = Math.round((b - a) / 86400000);
    var amount = Math.round(U.parseAmount(principal) * (annualRate / 100) * days / 365);
    return { days: days, amount: amount };
  };

  global.U = U;
})(window);
