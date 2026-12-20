# 술자리 로고 — 잔 속 공산

소주잔 실루엣 안에 화투 풍경(붉은 하늘, 한지색 달, 먹색 산)을 담은 마크. 2026-12-20 사용자가 9개 시안 중 고르고 Gemini로 다듬은 이미지를 기준으로 기하를 맞춰 다시 그렸다.

- 색: 붉은 #c8372d, 한지 #f2ece1, 먹 #151412, 바탕 #17171b
- `public/logo.svg`: 원본 비율. `public/favicon.svg`: 16·32px용으로 벽·굽을 두껍게 하고 마크를 키운 판.
- 다시 만들기: `python3 -c "import sys; sys.path.insert(0,'art-src/logo'); import logo9; logo9.export('public')"` (cairosvg, Pillow 필요)
