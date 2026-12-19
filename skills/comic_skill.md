# 4컷 만화 제작 및 구현 스킬 (Comic Skill)

## 1. 개요
교육용 웹앱에서 각 핵심 가치의 도입부로 활용되는 **4컷 인스타툰/웹툰 스타일 만화와 캐릭터 음성**을 제작하고, 브라우저에서 자동 재생되는 말풍선 오디오 플레이어로 구현하는 표준 방법입니다.

---

## 2. 주인공 외모 설정 (캐릭터 일관성 유지 원칙)

5개 이상의 에피소드 전체에서 주인공의 얼굴, 머리 모양, 옷차림이 바뀌지 않도록 **고정 외모 시드 프롬프트**를 정의하여 모든 컷 생성 시 공통 접두사로 포함합니다.

```text
[고정 캐릭터 프롬프트 템플릿]
"A friendly 10-year-old Korean elementary school student protagonist:
- Hair: neat short dark brown hair, round soft bangs
- Face: bright expressive eyes, cheerful friendly smile, round face
- Outfit: mint green hooded sweatshirt with white drawstrings, comfortable denim pants, clean white sneakers
- Accessory: a lightweight student smart tablet (디벗) held in hand or placed on desk"
```

- **규칙 1**: 캐릭터의 옷 색상(예: 민트색 후드티)과 머리 스타일을 명확한 색상과 명사로 못 박아 둡니다.
- **규칙 2**: 4컷에 등장하는 선생님이나 짝 캐릭터도 "Warm smiling female teacher with round glasses and beige cardigan", "Cheerful boy classmate in yellow t-shirt"와 같이 고정 형용사를 씁니다.

---

## 3. 그림체와 배경 설정

### (1) 그림체 스타일 키워드
- **스타일**: `Modern Korean educational webtoon style, clean bold outlines, flat pastel cel-shading, soft warm lighting, cute and friendly proportions (chibi/semi-deformed, 3.5 to 4 heads tall)`.
- **금지 요소**: 실사풍(photorealistic), 과도한 3D 렌더링, 공포/기괴한 왜곡, 복잡한 그라디언트 난사.

### (2) 배경 및 소품
- **배경**: 한국 초등학교 교실 책상, 디지털 교실, 컴퓨터실, 모둠 활동 테이블, 칠판과 창문 풍경.
- **소품**: 크롬북/디벗 태블릿, 연필, 공책, 모둠 활동지, 수업 알림 팝업 화면.

### (3) 2×2 격자 생성 방식
- 가치마다 **2×2 격자(총 4컷)로 구성된 단일 1:1 정사각형 이미지**를 생성합니다.
- 프롬프트에 반드시 **`2x2 grid comic panel, 4 sequential narrative panels, clean panel borders, no text, no speech bubbles in image`**를 명시하여 이미지 자체에는 글씨를 넣지 않습니다.
- 4컷 이미지는 이후 이미지 툴을 통해 4장의 개별 컷(`value-cut-1.jpg` ~ `value-cut-4.jpg`)으로 자르거나 CSS 스프라이트로 분할하여 사용합니다.

---

## 4. 4컷 이야기 구성 조건 (교육적 서사 템플릿)

초등학생이 공감하고 스스로를 돌아볼 수 있도록 **[도입 → 유혹/갈등 → 결심/반전 → 성장/칭찬]**의 4단계를 반드시 지킵니다.

| 컷 번호 | 서사 단계 | 장면 내용 | 감정선 | 초등 대사 예시 |
| :---: | :---: | :---: | :---: | :--- |
| **1컷** | **도입 / 계획** | 수업 시작, 디벗을 켜고 오늘 배울 내용을 마주함 | 기대, 집중 | "오늘 배울 내용을 크롬북으로 찾아야지!" |
| **2컷** | **유혹 / 갈등** | 엉뚱한 재미(게임, 숏츠, 베끼기 등)의 유혹이나 실수 위기 | 호기심, 방심 | "와, 재미있는 추천 영상부터 먼저 볼까?" |
| **3컷** | **결심 / 반전** | "아차!" 스스로 멈추고 올바른 규칙과 가치를 떠올림 | 깨달음, 진지 | "아차! 재미가 아니라 공부할 목표에 맞게 써야지!" |
| **4컷** | **성장 / 칭찬** | 올바른 방법으로 멋지게 과제를 끝내고 인정받음 | 뿌듯함, 성취 | "목표에 맞게 참 잘 활용했구나, 멋져!" |

---

## 5. 그림 프롬프트와 대사 형식

### (1) 가치별 프롬프트 작성 템플릿
```text
[프롬프트 템플릿]
Title: [핵심 가치 이름] 4-panel educational webtoon
Characters: [주인공 고정 외모 프롬프트], [상대역 외모]
Art Style: Modern Korean educational webtoon, clear line art, pastel flat colors, cute and expressive.
Layout: 2x2 grid, 4 panels, clean borders, absolutely no text, no letters, no speech bubbles inside artwork.

- Panel 1 (Top-Left): [1컷 장면: 주인공이 디벗을 켜고 수업을 시작하는 모습]
- Panel 2 (Top-Right): [2컷 장면: 유혹이나 실수에 빠지려 하는 모습, 태블릿 화면 클로즈업]
- Panel 3 (Bottom-Left): [3컷 장면: '아차!' 하며 스스로 멈추고 올바른 행동을 선택하는 모습]
- Panel 4 (Bottom-Right): [4컷 장면: 선생님/친구와 함께 뿌듯하게 웃으며 과제를 완성한 모습]
```

### (2) 대사 작성 원칙
- **길이**: 컷당 **1~2문장**, 15~25자 이내의 간결한 구어체.
- **어조**: 초등학생이 실제로 쓰는 자연스럽고 긍정적인 말투 ("~해야지!", "~볼까?", "아차! ~하자!").
- **줄바꿈**: 모바일 화면에서도 말풍선이 예쁘게 감싸지도록 자연스러운 호흡 단위로 줄바꿈(`\n`) 지정.

---

## 6. 캐릭터 목소리 (오디오 생성 및 관리)

### (1) 인물별 음성 톤 가이드
- **학생 주인공**: 밝고 또렷하며 명랑한 10대 어린이 목소리 (자연스러운 억양, 호기심과 반성의 감정 표현).
- **선생님**: 부드럽고 다정하며 신뢰감을 주는 30대 여성/남성 교사 목소리 (칭찬과 격려의 따뜻한 톤).

### (2) 오디오 파일 저장 규칙
- 파일 형식: 웹 호환성이 높은 `wav` 또는 `mp3` 파일.
- 파일명 규칙: `[가치id]-cut-[컷번호].wav` (예: `agency-cut-1.wav`, `purpose-cut-3.wav`).
- 경로: 맨 앞 슬래시 없는 상대 경로 `audio/...` 사용.

---

## 7. 앱에 넣는 방식 (구현 아키텍처)

### (1) CSS 오버레이 말풍선 (Anti-Bake-In 원칙)
이미지 파일 안에 글씨를 구워 넣지(bake-in) 않고, **HTML/CSS 오버레이**로 말풍선을 띄웁니다:
- 텍스트 수정과 번역이 즉시 가능.
- 화면 크기에 따라 폰트 크기(`clamp`)와 말풍선 꼬리표(`pos-top-right`, `tail-left` 등)가 자동 정렬.

### (2) 오디오 동기화 & 자동 넘김 게이지
```javascript
// 오디오 재생 길이(audio.duration)를 읽어 게이지 바 너비와 전환 타이머 동기화
audio.onloadedmetadata = () => {
  const durMs = Math.round(audio.duration * 1000);
  progressBar.style.transition = `width ${durMs}ms linear`;
  progressBar.style.width = "100%";
};
audio.onended = () => {
  setTimeout(() => advanceToNextCut(), 300);
};
```
- 오디오가 끝나면 0.3초 여운 후 다음 컷으로 자동 전환.
- 4컷이 모두 끝나면 하단의 **[설명 보러 가기]** 버튼이 빛나며 활성화.

### (3) 사운드 On/Off 토글 지원
- 사용자가 상단 바의 소리 버튼을 끄면 오디오 재생을 즉시 멈추고, 컷당 고정 시간(예: 5초) 타이머로 전환하여 **소리 없이도 100% 동일하게 학습**할 수 있도록 구현.

### (4) 만화 모아보기 (독립 뷰어)
- 첫 화면의 `[만화 모아보기]` 버튼을 누르면 5편의 만화 썸네일 카드가 펼쳐지는 갤러리 제공.
- 학생의 정규 배지 획득 과정(`state.collected`)을 전혀 건드리지 않고, 언제든 좋아하는 만화를 다시 볼 수 있는 독립 상태(`state.comicsActiveId`)로 구동.

### (5) AI 제작 투명성 표기
- 만화 플레이어 하단 및 갤러리 하단에 작은 회색 글씨(`ai-credit`)로 **"생성형 AI로 제작"** 문구를 고정 표기.
