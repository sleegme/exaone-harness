# EXAONE coding agent

EXAONE 멈춤 규칙(`guide.txt`)을 세 가지 모양으로 묶은 저장소다: 벤치마크용 Python 실행기 `agent.py`, pi에서 쓰는 패키지 `pi/`, 그리고 일반 사용자용 터미널 프로그램 `exaone`(`cli/`).

## exaone: 일반 사용자용 터미널 프로그램

`exaone`은 이 저장소의 멈춤 규칙을 기본으로 넣고, [pi](https://github.com/earendil-works/pi) 1.11.0에서 K-EXAONE 2.5에 필요한 것만 남긴 터미널 코딩 에이전트다.
**LG AI Research가 만들지 않은 서드파티 도구다.** 설치에 Node.js 22.19 이상이 필요하고, 확장 프로그램 설치나 다른 회사 모델 선택은 없으며 따로 설정을 만들 필요가 없다.

### 설치

```sh
curl -fLO https://github.com/sleegme/exaone-harness/releases/download/exaone-v0.1.1/exaone-0.1.1.tgz
npm install -g ./exaone-0.1.1.tgz
```

npm 12부터는 인터넷 주소로 바로 설치하는 것이 기본으로 막혀 있어서 파일을 먼저 받는다.
Linux에서만 확인했다. Windows와 macOS는 아직 돌려보지 않았다. 소스에서 직접 만들려면 `npm run pack`을 쓴다.

### 처음 실행

프로젝트 폴더에서 `exaone`을 치면 API 키를 물은 뒤 시작한다. 키는 화면에 보이지 않게 입력하고, 한 번만 넣으면 된다.
입력한 키는 `~/.exaone/agent/auth.json`에 저장되고(파일 권한 600, 나만 읽을 수 있다) `api.exaone.ai` 인증에만 쓰인다.
`EXAONE_API_KEY` 환경변수로도 키를 줄 수 있다. 저장된 키가 있으면 환경변수보다 저장된 키를 먼저 쓴다.

**주의: `exaone`은 모델이 요청한 셸 명령을 샌드박스 없이 내 권한으로 그대로 실행한다.** 확인 절차도 없다.

### 자주 쓰는 명령

```sh
exaone                    # 현재 폴더에서 대화 시작
exaone -p "질문"         # 답만 출력하고 끝냄 (스크립트용)
exaone -c                 # 이 폴더의 최근 대화 이어서
exaone login              # API 키 바꾸기 (exaone logout은 지우기)
exaone --help             # 도움말
```

대화 중에는 `/thinking`(사고 수준: `low`, `high`, `max`, 기본 `high`), `/new`, `/resume`, `/compact`, `/export`, `/hotkeys`, `/quit`을 쓴다.

### 지우기

```sh
exaone logout && npm uninstall -g exaone
```

`logout`이 저장한 API 키를 지운다. 대화 기록과 설정이 든 `~/.exaone`은 그대로 남으니, 필요하면 직접 지운다.

### 소스에서 빌드

```sh
npm ci && npm run build     # cli/dist/exaone.js (배포용: api.exaone.ai 고정)
npm run pack                # 빌드 후 exaone-0.1.1.tgz를 만든다
npm run typecheck           # cli/ 타입 검사 (strict, noEmit)
npm test                    # pi 팩 테스트 (실제 pi + 로컬 가짜 서버)
npm run test:cli            # 테스트용 사본과 배포용 사본을 포장·설치한 뒤 둘을 함께 검사하는 묶음 하나
```

`test:cli`는 매번 `EXAONE_EVIDENCE`(기본 `../exaone-cli-evidence`) 아래 새 폴더에 두 .tgz와 설치본, 로그를 남긴다.

테스트용 사본만이 `cli/test/mock-url.mjs`의 가짜 서버 주소를 넣어 빌드된다. 배포용 사본은 `api.exaone.ai`만 바라보며 환경변수로 바꿀 수 없다.
`exaone login`은 키 확인에 `GET /models`만 쓰고, API가 그 기능을 제공하지 않으면 확인하지 못했다고 말한 뒤 키를 저장한다. 확인에 토큰을 쓰는 호출은 없다.

### 벤치마크 점수에 대해

아래 비교표의 점수는 `agent.py`로 낸 것이다. `exaone`은 pi의 도구와 재시도, 맥락 압축을 그대로 쓰고 셸을 격리하지 않으므로 이 점수가 `exaone`의 점수가 아니다.

## 벤치마크 비교

![벤치마크별 통과 과제 수: A EXAONE 기본 3개, B EXAONE 하네스 15개, D gpt-6.2-sol 32개, E GLM-5.3 11개, F GLM-5.4 23개](docs/benchmark.png)

이 저장소의 `agent.py`, `guide.txt`, `harbor_agent.py`가 B열 점수를 낸 코드다. [Harbor](https://github.com/harbor-framework/harbor)로 80개 과제를 돌렸고,
속도 과제(algotune)와 gaia2는 2026-12-23에 다시 채점했다. F만 원래 채점 그대로다.
추론 강도가 서로 다르고(A·E max, B low, D xhigh, F high) 시작하지 못한 시도도 있어 같은 조건의 실력 비교는 아니다.
자세한 주의 사항은 그림 아래에 있다.

## Python 실행기

Python 3.10 이상과 Linux의 `bubblewrap`(`bwrap`)이 필요하다. Python 패키지 설치는 필요 없다.
이미 격리된 컨테이너 안에서는 `--no-bwrap`로 bwrap 셸 격리를 건너뛰고 작업 폴더 안에서 직접 실행한다.
기존 벤치 하네스에서 독립된 실행기이며, `guide.txt`는 `guide-weak-v3.txt`의 복사본이다.

작업 지시를 텍스트 파일에 쓰고 별도의 작업 폴더를 준비한다.

```sh
export EXAONE_API_KEY='실제 키는 환경변수로만 설정'
python3 agent.py --task task.txt --workdir ./my-task --model exa
```

모델은 기본값이 `exa`다. 정상 종료일 때만 stdout에 최종 답을 쓰고 exit 0으로 끝난다.
실패하면 stdout에는 답을 내지 않고 stderr와 JSON 보고서에 실패 이유를 남기며 exit 1로 끝난다.
보고서는 기본적으로 `logs/` 아래에 생성된다. `--output result.json`으로 위치를 지정할 수 있다.
보고서에는 작업 내용과 도구 출력이 들어가므로 커밋하지 않는다.

API 없이 전체 검증:

```sh
python3 tests.py
```

독립적인 스텁 CLI 실행은 OpenAI 형식의 응답 배열 JSON 파일로 재생한다.
`{"error":{"status":429,"retry_after":"0"}}` 항목도 넣을 수 있다.
테스트의 `cli_end_to_end`가 작은 덧셈 수정 작업, 실제 Python 검사, 중복 검사 차단과 최종 답까지 실행한다.

```sh
python3 agent.py --task task.txt --workdir ./my-task \
  --model stub --replay replay.json --output result.json
```

## 실행기가 강제하는 여섯 장치

1. 요청별 종료 이유·usage·역할·도구 유무를 보존한다. `length`, 빈 답, 잘못된 역할,
   턴 제한은 실패이며 `final`은 null이다. 단, 빈 답과 형식이 깨진 도구 호출(호출 id가 있는 것)은 연속 3번까지
   모델에게 알리고 이어서 진행한다. 잘린 도구 호출은 실행하지 않는다.
   최종 답은 도구 없는 정상 assistant `stop` 응답에서만 나온다.
   `<think>` 또는 `</think>`가 최종 본문에 섞여도 실패 처리한다.
2. EXAONE 응답은 SSE 스트림으로 받으며 실행기가 두 예산을 독립적으로 검사한다.
   `reasoning_content`가 한 턴의 `--reasoning-budget`을 초과하면 즉시 HTTP를 닫고
   `reasoning_budget_exceeded` 실패를 기록한다. `content`가 요청별 `--final-budget`을
   초과하면 `final_budget_exceeded` 실패다. 두 경우 모두 final은 null이고 도구도 실행하지 않는다.
   provider tokenizer가 없어 UTF-8 바이트 하나를 예산 단위 하나로 보수적으로 센다.
   따라서 한글·다중 바이트 문자 등은 실제 tokenizer보다 일찍 중단될 수 있다.
   보고서의 `counting=utf8_byte_upper_bound`와 `budget_usage`가 실제 과금 usage와 이를 구분한다.
   스트림 델타 단위로 검사하므로 초과를 드러낸 델타는 수신되지만 답이나 도구에 반영하지 않는다.
   추론 소비는 같은 턴의 전송 재시도에 누적되며 환급되지 않고, 다음 턴은 예산을 새로 받는다.
   예산을 정확히 소진한 뒤 같은 턴의 재시도는 `enable_thinking=false`, `max_tokens=final_tokens`다.
   제공자가 thinking을 무시해 다시 추론을 보내면 즉시 같은 실패로 중단한다.
   아직 추론 여유가 있으면 서버 max_tokens는 잔여 추론과 답변 예산의 합이지만,
   로컬 스트림 검사가 각각의 상한을 강제한다. 도구 호출 델타는 조립 후 정상 완료일 때만 실행한다.
   `independent_caps_supported=false`는 서버 독립 필드 미지원이고,
   `stream_caps_enforced=true`는 실행기 강제가 활성화되었다는 뜻이다.
   독립 필드를 지원하는 비스트리밍 클라이언트도 기존 인터페이스로 사용할 수 있다.
3. 전송 재시도는 모델 대화 밖에서 처리한다. 요청/시도 ID·시각·상태·대기를 따로 기록한다.
   429·5xx·네트워크 오류만 재시도하고 숫자/HTTP 날짜 `Retry-After`를 지킨다.
   전체 시간 예산을 넘는 대기는 시작하지 않는다. 개별 timeout도 잔여 예산 이내다.
   SSE 파싱 전에 모든 원시 줄(heartbeat·주석·빈 줄 포함)의 읽기 전후에
   같은 절대 마감 시간을 검사하고, 소켓 읽기 timeout을 매번 잔여 시간으로 줄인다.
   요청을 열기 전에 타이머를 시작하고 urllib 연결 생성 단계에서 소켓을 등록한다.
   DNS는 daemon 스레드에서 해석하고 호출자는 큐 결과를 남은 시간만 기다린다.
   마감이 지나면 OS resolver의 종료를 기다리지 않고 `transport_timeout`으로 반환한다.
   늦은 결과는 큐에만 저장되며 소켓을 생성하거나 연결하지 않는다.
   DNS·연결·헤더·본문은 같은 절대 마감을 쓰며 주소 재시도나 응답 수신 후에도 재설정하지 않는다.
   마감 타이머가 등록된 소켓을 shutdown/close하므로 느린 헤더나 줄바꿈 없는 본문도 중단한다.
   실제 연결은 프록시 환경변수를 사용하지 않는 전용 HTTPS opener로 수행한다.
   무응답·마감 초과는 전송 기록의 `error=transport_timeout`으로 남기고
   사용한 시간과 재시도 대기를 동일한 전체 예산에서 차감한다.
   `--retry-budget`(기본 300초), `--request-timeout`(900초), 최대 100회,
   `--concurrency`(1)의 공유 semaphore를 적용한다. 한 CLI의 모델 호출과 도구는 순차다.
   동시성 제한은 같은 executor를 공유하는 호출에 적용되며 여러 CLI 프로세스 사이 전역 제한은 아니다.
4. 실제 전송 시도 합계 `model_seconds`, 도구 합계 `tool_seconds`,
   재시도 대기 `retry_wait_seconds`, 전체 `wall_seconds`를 분리한다.
   모델 시간은 서버 내부 순수 추론 시간이 아니라 HTTP 왕복 시간이다.
5. 읽기·검색·쓰기의 경로를 resolve한 뒤 작업 폴더 경계를 검사한다.
   shell은 bubblewrap에서 실행한다.
   `/usr`의 실행기·라이브러리만 읽기 전용으로 제공하고 작업 폴더만 `/work`로 연결한다.
   작업 폴더 밖의 파일·환경변수 키와 네트워크는 보이지 않는다.
   `/proc`과 `/dev`는 격리된 실행 환경용이다. 도구의 경로는 상대 경로나 `/work/...`다.
   sandbox가 없거나 동작하지 않아도 host shell로 우회하지 않는다.
   작업 폴더는 통째로 `/work`에 연결되므로 `/`, 홈, `/tmp`를 작업 폴더로 주면 그 안의 파일이 그대로 보인다.
   별도의 폴더를 써야 한다. `/tmp/exa-harness`나 `/tmp/exa-bench`가 있으면 그와 겹치는 작업 폴더를 거부한다.
   보고서 출력 경로로는 두 폴더를 항상 거부한다.
6. 모든 shell 명령에 명령 문자열과 작업 파일 상태 해시를 적용한다.
   내용·경로·권한·symlink 대상이 같으면 재실행 대신 `UNCHANGED`와 이전 결과 요약을 준다.
   실패한 검사도 중복 실행하지 않는다. 파일 변경 후에는 재검사가 가능하다.
   `.git`, `__pycache__`, `.pytest_cache`, `.mypy_cache`는 상태에서 제외한다.
   나머지 작업 파일 전체를 관련 상태로 취급하므로 출력 파일도 변경이면 재실행을 허용한다.
   상태는 실행 전 해시이며 검사가 직접 파일을 바꾸면 새 상태의 검사로 간주하지 않는다.

## MCP 도구

`--mcp-file servers.json`에 `[{"name": "이름", "url": "http://..."}]`를 주면 각 서버의 도구를
`mcp_<이름>_<도구>`로 모델에 제공한다. streamable HTTP 서버만 지원한다.

## pi에서 쓰기

[pi](https://github.com/earendil-works/pi)에 이 저장소를 패키지로 설치하면 EXAONE 모델과 멈춤 규칙을 pi에서 쓸 수 있다. pi 1.11.0에서 확인했다.

```sh
export EXAONE_API_KEY='...'
pi install https://github.com/sleegme/exaone-harness
pi --provider exaone --model k-exaone_v2.5 --thinking low
```

아래 규칙은 EXAONE 모델을 쓸 때만 켜진다. 다른 모델에는 영향이 없다.

- `guide.txt`를 시스템 프롬프트에 넣는다.
- 프로젝트 파일이 그대로인데 같은 셸 명령을 같은 제한 시간으로 다시 부르면, 실행하지 않고 이전 결과를 한 번 돌려준다. 바로 다시 부르면 실행한다.
  새 메시지를 보내면 기억한 결과를 지운다. 파일이 20,000개를 넘는 폴더에서는 막지 않는다.
- 셸 명령의 기본 제한 시간은 60초다. 모델이 더 길게 지정할 수 있다.
- 빈 답이 오면 연속 3번까지 이어서 하라고 알린다.

추론 강도는 `low`, `high`, `max`만 된다. API가 나머지를 거절해서 pi의 기본값 `medium`은 `high`로 올라간다. B 점수는 `low`로 냈다.

`agent.py`와 같은 실행기는 아니다. 도구, 재시도, 문맥 압축은 pi의 것을 쓰고, 셸을 격리하지 않으며, 파일 변경은 내용 대신 크기와 수정 시각으로 판단한다.
따라서 위 벤치마크 점수는 pi에서 쓸 때의 점수가 아니다.

팩 테스트는 `npm install && npm test`로 돌린다. 실제 pi를 로컬 가짜 서버에 연결하며 EXAONE API는 호출하지 않는다.

## 테스트 범위

`tests.py`는 실제 EXAONE API를 호출하지 않는다. 실제 ExaClient의 HTTP를 SSE 재생으로 대체해
초과 시 조기 연결 종료를 검증한다. 스트리밍 추론/답변 초과, 턴별 예산과 thinking 해제,
부분 스트림 재시도 후 소비 보존, 종료 판정, 429/503 재시도와 시간 예산,
동시 호출 제한, 시간 분리, 실제 sandbox 탈출 거부, 중복 차단, 깨진 도구 호출 복구를 스텁으로 검사한다.
MCP 도구 호출은 localhost 서버로 검사한다.
느린 헤더·무응답·부분 본문·heartbeat는 localhost 서버와 실제 urllib/socket으로도 검사한다.
이 로컬 검사는 TLS만 우회하며 외부 DNS나 EXAONE에 접속하지 않는다.
별도 주입형 검사는 DNS가 계속 막힌 상태에서도 deadline에 반환하는 것과
늦은 해석 결과의 연결 차단, DNS 오류의 전송 오류 분류를 확인한다.

## 라이선스

이 프로젝트는 [MIT + NO CLAUDE (MITNC-1.0)](LICENSE) 조건으로 소스 코드를 공개한다.
독립 사용자는 자신의 작업에 Claude를 포함한 어떤 도구든 쓸 수 있다.
제2조는 Anthropic과 조항에 명시된 대상에 사용 권한을 부여하지 않는다.
재배포 시에도 이 제외 조항을 유지해야 한다.

이미 MIT로 공개한 버전(exaone 0.1.0 포함)은 MIT 그대로다. 함께 묶인 pi와 라이브러리는 각자의 라이선스를 따르며, 그 문구는 설치 파일의 `NOTICES.md`에 있다.

### MITNC를 채택한 이유

이 하네스를 공개한 이유는 누구나 에이전트의 동작을 검증하고 실험 결과를 비교할 수 있게 하기 위해서다.
Anthropic은 [2026년 12월 발표한 정책](https://www.anthropic.com/news/expanding-safeguards-ai-research)에서
공개 모델의 일부 LLM 연구 역량을 제한하면서 내부 연구 모델에는 같은 제한을 적용하지 않았다.
나는 이 차이에 반대한다는 뜻으로 MITNC를 채택했다.

> Anthropic reserves the right to restrict access to its technology.
>
> **So do I.**

[채택 배경과 출처](docs/WHY-MITNC.md#한국어) · [English](docs/WHY-MITNC.md)
