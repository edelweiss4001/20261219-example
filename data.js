/**
 * 서울풍납초등학교 AI·에듀테크 활용 약속 — 콘텐츠 설정 파일
 *
 * 앞으로 학교명, 교표, 배지, 4컷 만화, 가치 설명, 상황 미션, 약속 문구 등
 * 내용을 바꿀 때는 이 파일(data.js)만 수정하면 앱 전체와 다짐서 PNG에 함께 반영됩니다.
 *
 * [경로 규칙]
 * - 그림·만화·음성 경로는 맨 앞에 '/' 없이 상대 경로로 적어 주세요. 예: "images/badge-1.png"
 *
 * [생성형 AI 제작 표시 규칙]
 * - 생성형 AI로 만든 그림·만화·목소리를 넣을 때는 해당 항목의 isAiGenerated 값을 true 로 바꿔 주세요.
 * - 앱이 자동으로 그림·만화·음성 바로 아래에 작은 회색 글씨로 '생성형 AI로 제작'을 표시합니다.
 */

window.APP_DATA = {
  // ── 기본 정보 ──────────────────────────────────────────
  schoolName: "서울풍납초등학교",
  appTitle: "AI·에듀테크 활용 약속",
  subtitle: "5대 핵심 가치 홀로그램 카드를 모아 나만의 다짐서를 완성해요.",
  sourceLine: "서울특별시교육청 「AI·에듀테크 공교육 도입 및 활용 가이드라인」을 바탕으로 만들었습니다.",
  sourceShort: "근거: 서울특별시교육청 「AI·에듀테크 공교육 도입 및 활용 가이드라인」(v1.0)",
  pledgeMessage: "나는 AI와 에듀테크를 바르고 안전하게, 함께 성장하는 도구로 활용할 것을 다짐합니다.",
  aiCreditText: "생성형 AI로 제작",
  badgeCreditText: "배지 그림: 생성형 AI로 제작",
  comicCreditText: "그림·목소리: 생성형 AI로 제작",
  privacyNotice: "이름·서명·진행 상황은 어디에도 저장되거나 전송되지 않습니다.",

  // ── 배경 그림 ──────────────────────────────────────────
  // 시작·가치 선택 화면에는 선명하게, 나머지 화면에는 같은 그림을 연하게 깔아 줍니다.
  background: {
    image: "images/card_binder_bg.jpg",
    creditText: "배경 그림: 생성형 AI로 제작",
  },

  // ── 교표 ───────────────────────────────────────────────
  emblem: {
    image: "images/emblem.png",
    label: "서울풍납초등학교 교표",
    isAiGenerated: false,
  },
  officeLogo: {
    image: "images/sen-logo.png",
    label: "서울특별시교육청",
  },

  // ── 다짐서 설정 ────────────────────────────────────────
  certificate: {
    title: "AI·에듀테크 활용 다짐서",
    subtitle: "5대 핵심 가치 약속 확인증",
    filePrefix: "서울풍납초_AI에듀테크_활용다짐서",
  },

  // ── 5대 핵심 가치 카드 ─────────────────────────────────
  // [순서 규칙] 만화(comicPanels) → 설명(description) → 미션(mission) → 약속(promises) → 배지(badge)
  // - comicPanels가 비어 있으면([]) 만화 단계를 자동으로 건너뛰고 설명부터 시작합니다.
  // - mission이 null이면 미션 단계를 자동으로 건너뜁니다.
  //
  // [나중에 만화 넣는 예시]
  // comicPanels: [
  //   { image: "images/value1-cut1.png", caption: "1컷 설명", isAiGenerated: true },
  //   { image: "images/value1-cut2.png", caption: "2컷 설명", isAiGenerated: true },
  //   { image: "images/value1-cut3.png", caption: "3컷 설명", isAiGenerated: true },
  //   { image: "images/value1-cut4.png", caption: "4컷 설명", isAiGenerated: true }
  // ],
  //
  // [나중에 상황 미션 넣는 예시]
  // mission: {
  //   title: "상황 미션",
  //   situation: "이런 상황이라면 어떻게 할까요?",
  //   image: "",
  //   isAiGenerated: false,
  //   choices: [
  //     { text: "선택지 1", isCorrect: false, feedback: "다시 생각해 보아요." },
  //     { text: "선택지 2", isCorrect: true, feedback: "잘 골랐어요!" }
  //   ]
  // },
  values: [
    {
      id: "agency",
      order: "01",
      name: "주도성",
      cardTag: "카드 01",
      color: "#22D3EE",
      colorSoft: "rgba(34, 211, 238, 0.24)",
      glow: "rgba(34, 211, 238, 0.5)",
      borderPrism: "rgba(103, 232, 249, 0.94)",
      badge: {
        image: "images/badge-agency.png",
        label: "주도성 배지",
        isAiGenerated: true,
      },
      comicPanels: [
        {
          image: "images/agency-cut-1.jpg",
          audio: "audio/agency-cut-1.wav",
          dialogue: "크롬북으로 자료를\n찾아봐야지!",
          bubblePos: "top-right",
          tailDir: "down-left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/agency-cut-2.jpg",
          audio: "audio/agency-cut-2.wav",
          dialogue: "오, 그냥 그대로\n적으면 되겠다!",
          bubblePos: "top-right-compact",
          tailDir: "left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/agency-cut-3.jpg",
          audio: "audio/agency-cut-3.wav",
          dialogue: "어? 맞을까? 책이랑\n선생님께 확인해야지!",
          bubblePos: "top-left",
          tailDir: "down-left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/agency-cut-4.jpg",
          audio: "audio/agency-cut-4.wav",
          dialogue: "직접 다시 확인했구나,\n정말 훌륭해!",
          bubblePos: "top-left-teacher",
          tailDir: "right",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
      ],
      description: "AI·에듀테크는 돕는 도구이고, 판단의 주인은 나예요.",
      descriptionSource: "핵심 가치·15쪽",
      mission: {
        type: "order",
        label: "미션",
        deviceTitle: "AI 과학 탐구 노트",
        title: "AI 도우미와 탐구하는 올바른 순서 맞히기",
        situation: "과학 수업, 디벗으로 식물 자라기를 조사할 차례예요.",
        instruction: "먼저 스스로 생각하고 성장까지 확인하도록, 할 일 카드를 알맞은 순서(1~5번)대로 눌러요.",
        items: [
          { id: "think", order: 1, emoji: "🤔", text: "문제에서 내가 아는 것을 먼저 떠올려 보기" },
          { id: "ask", order: 2, emoji: "💬", text: "떠오른 생각을 바탕으로 AI에게 궁금한 점 물어보기" },
          { id: "verify", order: 3, emoji: "📚", text: "AI가 알려 준 내용이 맞는지 교과서나 선생님께 확인하기" },
          { id: "write", order: 4, emoji: "✏️", text: "확인한 내용을 바탕으로 내 말로 정리해 적기" },
          { id: "reflect", order: 5, emoji: "🌱", text: "처음 생각과 지금 달라진 나의 성장 모습 돌아보기" },
        ],
        initialDeckOrder: ["ask", "verify", "think", "reflect", "write"],
        hint: "AI에게 묻기 전에 내 생각이 먼저, 정리해 적기 전에 다시 확인이 먼저예요!",
        completeTitle: "미션 완료!",
        learned: "AI를 쓰기 전에 스스로 먼저 생각하고, 찾은 내용은 다시 확인하며 내 성장 과정을 돌아보아요.",
        nextButtonLabel: "약속 보러 가기",
      },
      promises: [
        { text: "AI·에듀테크를 활용하기 전에 스스로 먼저 생각하는 시간을 갖겠습니다.", source: "활용 전·40쪽" },
        { text: "찾은 정보가 맞는지 책이나 선생님께 질문해 다시 확인하겠습니다.", source: "활용 중·40쪽" },
        { text: "학습 기록이 나의 성장 과정을 보여 주는지 스스로 확인하겠습니다.", source: "활용 후·41쪽" },
      ],
    },
    {
      id: "purpose",
      order: "02",
      name: "합목적성",
      cardTag: "카드 02",
      color: "#10B981",
      colorSoft: "rgba(16, 185, 129, 0.24)",
      glow: "rgba(16, 185, 129, 0.48)",
      borderPrism: "rgba(110, 231, 183, 0.94)",
      badge: {
        image: "images/badge-purpose.png",
        label: "합목적성 배지",
        isAiGenerated: true,
      },
      comicPanels: [
        {
          image: "images/purpose-cut-1.jpg",
          audio: "audio/purpose-cut-1.wav",
          dialogue: "오늘 배울 내용을\n크롬북으로 찾아야지!",
          bubblePos: "top-right-compact",
          tailDir: "left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/purpose-cut-2.jpg",
          audio: "audio/purpose-cut-2.wav",
          dialogue: "와, 재미있는\n영상부터 볼까?",
          bubblePos: "top-right-compact",
          tailDir: "left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/purpose-cut-3.jpg",
          audio: "audio/purpose-cut-3.wav",
          dialogue: "아차! 공부할 목표에\n맞게 써야지!",
          bubblePos: "top-right-compact",
          tailDir: "left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/purpose-cut-4.jpg",
          audio: "audio/purpose-cut-4.wav",
          dialogue: "목표에 맞게 잘\n활용했구나, 멋져!",
          bubblePos: "top-left-teacher",
          tailDir: "right",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
      ],
      description: "기술을 쓰는 것이 아니라 나의 배움과 성장에 맞게 써요.",
      descriptionSource: "핵심 가치·15쪽",
      mission: null,
      promises: [
        { text: "디벗과 AI·에듀테크를 수업 목적으로만 사용하겠습니다.", source: "활용 전·40쪽" },
        { text: "단순한 재미가 아니라 원래 해결하려던 학습 목표에 맞게 활용하겠습니다.", source: "활용 중·40쪽" },
        { text: "학습 목적 없이 무분별하게 사용하지 않도록 하겠습니다.", source: "활용 후·41쪽" },
      ],
    },
    {
      id: "inclusion",
      order: "03",
      name: "포용성",
      cardTag: "카드 03",
      color: "#8B5CF6",
      colorSoft: "rgba(139, 92, 246, 0.26)",
      glow: "rgba(139, 92, 246, 0.5)",
      borderPrism: "rgba(196, 181, 253, 0.94)",
      badge: {
        image: "images/badge-inclusion.png",
        label: "포용성 배지",
        isAiGenerated: true,
      },
      comicPanels: [
        {
          image: "images/inclusion-cut-1.jpg",
          audio: "audio/inclusion-cut-1.wav",
          dialogue: "크롬북으로 함께\n모둠 활동 시작하자!",
          bubblePos: "top-left-duo",
          tailDir: "down-left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/inclusion-cut-2.jpg",
          audio: "audio/inclusion-cut-2.wav",
          dialogue: "나 혼자 빨리\n끝내고 쉬어야지!",
          bubblePos: "top-left-duo",
          tailDir: "down-left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/inclusion-cut-3.jpg",
          audio: "audio/inclusion-cut-3.wav",
          dialogue: "앗, 친구가 어렵구나!\n같이 해 줄게!",
          bubblePos: "top-left-duo",
          tailDir: "down-left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/inclusion-cut-4.jpg",
          audio: "audio/inclusion-cut-4.wav",
          dialogue: "고마워! 함께하니까\n정말 재밌어!",
          bubblePos: "top-right-duo",
          tailDir: "down-right",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
      ],
      description: "누구도 빠지지 않고 모두가 함께 배우고 참여하도록 써요.",
      descriptionSource: "핵심 가치·15쪽",
      mission: null,
      promises: [
        { text: "선생님이나 친구와 함께 협력하는 자세를 먼저 생각하고 준비하겠습니다.", source: "활용 전·40쪽" },
        { text: "디벗과 AI·에듀테크를 쓰기 어려운 친구가 있으면 함께 도와주겠습니다.", source: "활용 중·40쪽" },
        { text: "나 혼자만의 성취가 아니라 친구들과 함께 성장하도록 노력하겠습니다.", source: "활용 후·41쪽" },
      ],
    },
    {
      id: "safety",
      order: "04",
      name: "안전성",
      cardTag: "카드 04",
      color: "#EC4899",
      colorSoft: "rgba(236, 72, 153, 0.26)",
      glow: "rgba(236, 72, 153, 0.5)",
      borderPrism: "rgba(249, 168, 212, 0.94)",
      badge: {
        image: "images/badge-safety.png",
        label: "안전성 배지",
        isAiGenerated: true,
      },
      comicPanels: [
        {
          image: "images/safety-cut-1.jpg",
          audio: "audio/safety-cut-1.wav",
          dialogue: "오늘도 안전하게\n크롬북 써야지!",
          bubblePos: "top-right-compact",
          tailDir: "left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/safety-cut-2.jpg",
          audio: "audio/safety-cut-2.wav",
          dialogue: "어? 이름이랑 비밀번호\n적으라네?",
          bubblePos: "top-right-compact",
          tailDir: "left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/safety-cut-3.jpg",
          audio: "audio/safety-cut-3.wav",
          dialogue: "멈춰! 개인정보는\n절대 안 적을래!",
          bubblePos: "top-right-compact",
          tailDir: "left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/safety-cut-4.jpg",
          audio: "audio/safety-cut-4.wav",
          dialogue: "바로 알려 주고\n잘 지켰구나, 최고야!",
          bubblePos: "top-left-teacher",
          tailDir: "right",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
      ],
      description: "몸과 마음, 소중한 개인정보를 안전하게 지키며 사용해요.",
      descriptionSource: "핵심 가치·15쪽",
      mission: null,
      promises: [
        { text: "나의 개인정보와 디벗 계정 정보를 다른 사람에게 알리거나 입력하지 않겠습니다.", source: "활용 전·40쪽" },
        { text: "수업 중 디벗으로 수업과 무관한 게임, 유튜브, SNS 등을 탐색하지 않겠습니다.", source: "활용 중·40쪽" },
        { text: "불편하거나 이상한 콘텐츠를 보았을 때 선생님이나 부모님께 바로 이야기하겠습니다.", source: "활용 후·41쪽" },
      ],
    },
    {
      id: "transparency",
      order: "05",
      name: "투명성",
      cardTag: "카드 05",
      color: "#F59E0B",
      colorSoft: "rgba(245, 158, 11, 0.24)",
      glow: "rgba(245, 158, 11, 0.48)",
      borderPrism: "rgba(252, 211, 77, 0.94)",
      badge: {
        image: "images/badge-transparency.png",
        label: "투명성 배지",
        isAiGenerated: true,
      },
      comicPanels: [
        {
          image: "images/transparency-cut-1.jpg",
          audio: "audio/transparency-cut-1.wav",
          dialogue: "찾은 자료로 멋진\n보고서 써야지!",
          bubblePos: "top-right-compact",
          tailDir: "left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/transparency-cut-2.jpg",
          audio: "audio/transparency-cut-2.wav",
          dialogue: "출처 빼고 내가 쓴\n것처럼 낼까?",
          bubblePos: "top-right-compact",
          tailDir: "left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/transparency-cut-3.jpg",
          audio: "audio/transparency-cut-3.wav",
          dialogue: "안 돼! 도움받은 곳을\n솔직히 적자!",
          bubblePos: "top-right-compact",
          tailDir: "left",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
        {
          image: "images/transparency-cut-4.jpg",
          audio: "audio/transparency-cut-4.wav",
          dialogue: "출처를 정직하게\n밝혀 줘서 고마워!",
          bubblePos: "top-left-teacher",
          tailDir: "right",
          isAiGenerated: true,
          isAudioAiGenerated: true,
        },
      ],
      description: "어디에 어떻게 썼는지 솔직하게 알려 믿음을 쌓아요.",
      descriptionSource: "핵심 가치·15쪽",
      mission: null,
      promises: [
        { text: "선생님께 디벗과 AI·에듀테크 활용 허용 범위를 미리 안내받겠습니다.", source: "활용 전·40쪽" },
        { text: "가져온 자료의 출처와 도움받은 부분을 정직하게 밝히고 표시하겠습니다.", source: "활용 중·40쪽" },
        { text: "가져온 자료의 출처와 내가 스스로 생각한 부분을 나누어 밝히겠습니다.", source: "활용 후·41쪽" },
      ],
    },
  ],
};
