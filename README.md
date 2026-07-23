# DocFlow Replay

DocFlow Replay는 더 안전한 RAG 재색인이 필요한 문서 수집 파이프라인을 위한 FastAPI + React 컨트롤 플레인입니다.

이 프로젝트는 데이터 서비스 AI 엔지니어 역할에 직접 대응되는 세 가지 운영 작업에 집중합니다:

• dead-letter queue에 쌓인 실패한 parse/chunk/embed/index 실행을 재실행(replay)
• 소스별 parser 및 chunking 프로파일을 마지막으로 정상 동작한 publish 설정과 비교
• trace 커버리지, retrieval eval 통과율, chunk-yield 드리프트, grounding 알림을 기준으로 재색인 publish를 게이팅

## Why this matters

일반적인 RAG 데모는 채팅에서 멈춥니다. 하지만 프로덕션 팀에는 여전히 수집/색인 운영이 필요합니다:

• 소스마다 다른 이기종 문서 parser와 chunking 규칙
• 파이프라인 단계가 실패했을 때 관측 가능한 replay 흐름
• 추측이 아니라 eval + 관측성에 기반한 publish 결정

이 프로젝트는 그런 신호들을 포트폴리오 산출물로서 눈에 보이게 만듭니다.

## Stack

• `backend/` — FastAPI, Pydantic, in-memory로 seed된 파이프라인 상태, replay + gate 엔드포인트
• `frontend/` — 실패한 실행, 설정 diff, publish gate를 위한 React (Vite) 운영자 대시보드

## Retrieval / pipeline signals shown

• 수집 및 색인 워크플로 형태: parse → chunk → embed → index → publish
• 이기종 코퍼스를 위한 소스별 chunking 설정 비교
• 재색인 publish 전의 eval / grounding 가드레일
• replay 액션을 위한 FastAPI 기반 오케스트레이션

## Run locally

1. 백엔드 시작
   • `cd backend`
   • `uv run uvicorn backend.main:app --reload`

2. 프론트엔드 시작
   • `cd frontend`
   • `npm install`
   • `npm run dev`

3. `http://127.0.0.1:5173` 열기

## Verify

• 백엔드 테스트: `cd backend && uv run pytest`
• 프론트엔드 빌드: `cd frontend && npm run build`

## Notes

• 현재 데이터는 in-memory로 seed되어 있어 replay 워크플로를 한 세션에서 쉽게 살펴볼 수 있습니다.
• 이 구조는 나중에 실제 queue / trace / eval 백엔드로 교체할 수 있도록 의도적으로 준비되어 있습니다.
