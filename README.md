# docmaker — 1분 서식 자판기

`https://forms.pickteller.com/` 에 배포되는 정적 웹앱입니다. 빌드 도구·프레임워크 없이 HTML 1개 + CSS 1개 + JS 4개로 동작합니다.

## 서식별 주소 (딥링크)

| 서식 | 주소 | 별칭(`?doc=`) |
|---|---|---|
| 내용증명 | `/content-certified/` | `cert`, `notice`, `content-certified` |
| 지급명령 신청서 | `/payment-order/` | `payment`, `order` |
| 용역(프리랜서) 계약서 | `/service-contract/` | `service`, `contract` |
| 차용증 | `/iou/` | `loan`, `borrow` |
| 임금체불 지급 요구서 | `/unpaid-wages/` | `wage`, `unpaid` |
| 개인정보 삭제 요구서 | `/privacy-takedown/` | `privacy`, `takedown` |

- `https://forms.pickteller.com/?doc=cert` 처럼 들어와도 해당 서식이 열리고, 주소는 `/content-certified/`로 정리됩니다.
- `#payment_order` 해시 진입도 계속 동작합니다(랜딩의 옛 링크 호환).
- 서식 목록은 실제 `<a href>` 링크라 새 창으로 열거나 주소를 복사할 수 있습니다.

## 고칠 때

1. `index.html` / `assets/*` 수정
2. `python3 build_pages.py` — 서식별 정적 페이지(`/slug/index.html`)를 다시 만듭니다. 제목·설명·canonical·og, 자바스크립트 없이 읽히는 `noscript` 안내가 여기서 들어갑니다.
3. `python3 ../forms_check.py` — 헤드리스 크롬 점검(딥링크·모달·6종 렌더·가로 넘침·noscript). 91개 항목 통과해야 합니다.
4. 커밋 후 `main` 푸시 → GitHub Pages 자동 배포.

## 원칙

- 입력값은 브라우저 메모리에만 있고 서버 전송·쿠키·저장소 저장이 없습니다. (앱 코드에서 localStorage/sessionStorage를 쓰지 않습니다)
- 법률 자문·대리가 아닌 문서 작성 보조 도구입니다. 면책 고지는 첫 화면 안내줄 → 모달 → 각 서식 하단에 있습니다.
- 인지액은 민사소송 등 인지법 제2조·제7조 제2항(1심 인지액의 1/10, 1,000원 미만 1,000원, 100원 미만 절사)으로 계산합니다.
- 지연이자·지연손해금은 화면에 채워진 값을 사용자가 확인·수정합니다(비우면 법정이율 안내).
