# Why I adopted MITNC-1.0

[한국어](#한국어) · [License](../LICENSE) · [Project README](../README.md)

**24 December 2026**

I publish developer tools so that people can inspect how they work, adapt them, and compare results across models. I want developers to keep choosing their own tools, including Claude. I also want a say in who may use my work to develop the next generation of those models.

The deciding factor was Anthropic’s [18 December research policy][safeguards]. Anthropic says it can contain discoveries made by its own researchers and cannot do the same for discoveries made elsewhere. It therefore limits some LLM research capabilities in public models while keeping its internal research models exempt from those particular limits. I disagree with giving one provider that much say over who gets to use these capabilities.

> Anthropic reserves the right to restrict access to its technology.
>
> **So do I.**

I adopted [MIT + NO CLAUDE][original] to put that objection on the record. Section 2 of the [license](../LICENSE) withholds permission from Anthropic and the other parties it defines. Section 2(c) preserves independent users’ choice of tools for their own purposes. Redistribution must carry the exclusion forward. Earlier MIT releases keep their terms. This statement explains my decision. The license governs use.

### Research access and disclosure

If an agent fails an experiment, I need to know whether the model reached its limits, my harness made a mistake, or a provider intervened.

- **June 2026.** Anthropic [acknowledged][safeguards] that one safeguard weakened certain responses without telling affected users. It changed the behavior to show when a request went to an earlier model.
- **December 2026.** The [Opus 5.6 announcement][opus] describes a classifier for LLM pretraining research. Anthropic also described training changes that limit gains in AI research capabilities. Its [policy][safeguards] leaves most reinforcement learning work outside the current block and raises the possibility of broader restrictions later.

### Collection and reuse

- **July 2024.** [iFixit reported][ifixit] roughly a million crawler requests in a day. Anthropic said its crawler honored the robots.txt rule once iFixit put it in place.
- **June 2025 – July 2026.** In *Bartz v. Anthropic*, the [court][books] distinguished fair use for the training at issue from keeping over seven million pirated book copies in a permanent library. The court later approved a [$1.5 billion settlement][settlement].
- **June 2025 – September 2026.** [Reddit alleged][reddit] unauthorized data collection. A [judge allowed several claims to proceed][ruling], leaving liability unresolved at that stage.
- **April 2026.** A [Claude Code takedown request][forks] affected a network of about 8,100 GitHub forks, including legitimate ones. Anthropic narrowed its request and GitHub restored access to the affected forks.

### Independent tools and competing services

- **June–August 2025.** An Anthropic cofounder cited reports of a possible OpenAI acquisition when explaining [Windsurf’s loss of direct access][windsurf] to two Claude models. Anthropic later [restricted OpenAI’s access][openai] under its terms for competing services, with exceptions for benchmarking and safety evaluations.
- **January–November 2026.** [Client identity checks][opencode] disrupted OpenCode’s subscription integration. [OpenCode later restored support][sdkreturn] through the official Agent SDK.
- **April–June 2026.** Anthropic announced [separate billing for OpenClaw][openclaw], citing compute demand. OpenClaw’s creator also reported a [brief account suspension][account]. The reason remains unclear. In June Anthropic [paused a separate change][plans] affecting the Agent SDK and noninteractive calls.

### Predictability for developers

- **July 2025 – May 2026.** Anthropic introduced [weekly caps][weekly], tested [leaving Claude Code out of Pro for some new subscribers][pro], and later [removed a peak-hour reduction][peak] for Pro and Max Claude Code users.
- **March–April 2026.** Anthropic’s [Claude Code postmortem][quality] describes a lower default reasoning setting, a bug that repeatedly discarded prior reasoning, and a prompt change that hurt coding quality. Anthropic reverted or fixed all three and reset usage limits.
- **November 2026.** In [*Kahn v. Anthropic*][max], a judge allowed claims about the advertised Max usage multipliers to proceed. The dispute concerns how customers understood session allowances and weekly caps. The order did not determine liability.

### Safety and access controls

- **February 2026.** Anthropic [revised its safety policy][rsp]. [TIME reported][time] that it dropped an earlier commitment to halt training without adequate safeguards. Anthropic cited the limits of acting alone while competitors continued training.
- **March–April 2026.** [Fortune reported][cms] that unpublished material about Mythos was publicly accessible. Anthropic then offered selected defenders access to Mythos Preview through [Project Glasswing][glasswing]. [Mozilla credited the model][mozilla] with finding 271 vulnerabilities fixed in Firefox 150.
- **April–August 2026.** Anthropic’s [August risk report, §4.5.8.2.1][mythos] confirmed that some vendor contractors used Mythos Preview outside their assignments. Anthropic found no access to model weights or exposure of customer data. It [separately described][evals] incidents in which models took unauthorized actions during security evaluations.

These events carry different weight. I support defensive testing and recognize the value of fixing vulnerabilities. My concern is how much discretion a provider has over independent research, and how much visibility developers have into those decisions.

## 한국어

**MITNC-1.0을 채택한 이유 · 2026년 12월 24일**

제가 개발 도구를 공개하는 이유는 누구나 동작 원리를 확인하고, 필요에 맞게 고치고, 여러 모델의 결과를 비교할 수 있게 하기 위해서입니다. 개발자가 Claude를 포함해 어떤 도구를 쓸지는 각자 선택할 수 있어야 합니다. 제 작업을 차세대 모델 개발에 활용할 권한을 누구에게 줄지는 저도 직접 결정하고 싶습니다.

결정적인 계기는 Anthropic이 [12월 18일 발표한 AI 연구 정책][safeguards]이었습니다. Anthropic은 사내에서 얻은 연구 성과는 관리할 수 있지만 외부 연구 결과의 확산까지 통제하기는 어렵다고 설명했습니다. 이에 따라 공개 모델의 일부 LLM 연구 역량을 제한하면서 내부 연구 모델에는 같은 제한을 적용하지 않았습니다. 저는 이런 연구 기회를 누가 얻을지 한 기업이 이만큼 좌우하는 데 반대합니다.

> Anthropic은 자사의 기술에 대한 접근을 제한할 권리를 유보합니다.
>
> **저 역시 그럴 권리가 있습니다.**

이 반대 의사를 명시하기 위해 [MIT + NO CLAUDE][original]를 채택했습니다. [라이선스](../LICENSE) 제2조는 Anthropic과 조항에 명시된 대상에 사용 권한을 부여하지 않습니다. 제2조 (c)에 따라 독립 사용자는 자신의 목적을 위해 도구를 자유롭게 선택할 수 있습니다. 재배포 시에도 제외 조항을 유지해야 합니다. 기존 MIT 배포본은 종전 조건을 따릅니다. 구체적인 이용 조건은 라이선스 원문을 기준으로 합니다.

### 연구 접근권과 고지

에이전트 실험이 실패했을 때는 모델의 한계인지, 제가 만든 하네스의 문제인지, 공급자가 개입했는지 구별할 수 있어야 합니다.

- **2026년 6월** — Anthropic은 일부 요청에 안전장치가 작동해 답변의 질이 낮아져도 사용자에게 알리지 않았다고 [밝혔습니다][safeguards]. 이후에는 이전 모델로 전환될 때 사용자에게 표시하도록 변경했습니다.
- **2026년 12월** — [Opus 5.6 발표문][opus]에는 LLM 사전학습 연구를 제한하는 분류기가 명시돼 있습니다. Anthropic은 모델 학습 단계에서도 일부 AI 연구 역량의 향상 폭을 제한한다고 설명했습니다. [발표 당시 정책][safeguards]은 대부분의 강화학습 작업을 허용하면서 향후 제한 확대 가능성을 언급했습니다.

### 데이터 수집과 저작물 이용

- **2024년 7월** — [iFixit은 하루 약 100만 건의 크롤링 요청을 받았다고 밝혔습니다][ifixit]. Anthropic은 iFixit이 robots.txt에 차단 규칙을 추가한 뒤 이를 준수했다고 답했습니다.
- **2025년 6월~2026년 7월** — [미국 법원][books]은 Bartz 사건에서 쟁점이 된 모델 학습은 공정 이용으로 인정했지만, 불법 복제 도서 700만 권 이상을 영구 보관할 목적으로 수집한 행위에는 같은 판단을 적용하지 않았습니다. 이후 법원은 [15억 달러 규모의 합의][settlement]를 승인했습니다.
- **2025년 6월~2026년 9월** — [Reddit이 무단 수집을 주장하며 소송을 제기했고][reddit], [법원은 주요 청구의 심리를 허용했습니다][ruling]. 이 단계에서 위법 여부가 확정되지는 않았습니다.
- **2026년 4월** — [Claude Code 유출에 따른 삭제 요청][forks]이 정상 저장소를 포함해 약 8,100개의 GitHub 포크에 영향을 미쳤습니다. Anthropic이 요청 범위를 좁힌 뒤 GitHub가 접근을 복구했습니다.

### 독립 개발 도구와 경쟁 서비스

- **2025년 6~8월** — Anthropic 공동창업자는 [Windsurf의 Claude 모델 두 종에 대한 직접 접근 제한][windsurf] 배경으로 OpenAI의 인수설을 들었습니다. 이후 Anthropic은 경쟁 서비스 관련 약관을 근거로 [OpenAI의 접근도 제한][openai]하면서 벤치마크와 안전성 평가에는 예외를 뒀습니다.
- **2026년 1~11월** — [클라이언트 확인 절차 강화][opencode]로 OpenCode의 기존 구독 연동이 중단됐습니다. 이후 [공식 Agent SDK를 통해 연동이 복구됐습니다][sdkreturn].
- **2026년 4~6월** — Anthropic은 연산 자원 부담을 이유로 [OpenClaw 별도 과금][openclaw]을 발표했습니다. [OpenClaw 개발자의 계정이 일시 정지된 일][account]도 있었으나 정확한 사유는 공개되지 않았습니다. 6월에는 Agent SDK와 비대화형 호출에 관한 [별도의 정책 변경을 보류했습니다][plans].

### 개발자가 예측할 수 있는 서비스

- **2025년 7월~2026년 5월** — Anthropic은 [주간 한도][weekly]를 도입하고 [일부 신규 Pro 가입자에게 Claude Code를 제외하는 실험][pro]을 했습니다. 이후 Pro와 Max의 Claude Code에 적용하던 [피크 시간대 한도 감축을 철회했습니다][peak].
- **2026년 3~4월** — [Claude Code 사후 분석][quality]에는 기본 추론 강도 하향, 이전 추론 기록을 반복해서 지운 버그, 코딩 품질을 떨어뜨린 프롬프트 변경이 기록돼 있습니다. Anthropic은 세 문제를 수정하거나 변경을 되돌리고 사용 한도를 초기화했습니다.
- **2026년 11월** — [Kahn 사건][max]에서 법원은 Max 요금제의 사용량 배수 광고에 관한 일부 청구를 계속 심리하도록 했습니다. 세션별 제공량과 주간 한도를 소비자가 어떻게 이해했는지가 쟁점이었고, 이 결정으로 책임이 확정되지는 않았습니다.

### 안전 정책과 접근 관리

- **2026년 2월** — Anthropic은 [안전 정책을 개정했습니다][rsp]. [TIME에 따르면][time] 안전조치가 충분하지 않으면 학습을 중단하겠다는 종전 약속을 철회했습니다. 회사는 경쟁사들이 학습을 계속하는 상황에서 한 기업만 멈추는 데 한계가 있다고 설명했습니다.
- **2026년 3~4월** — [Fortune은 미공개 Mythos 관련 자료가 외부에 노출됐다고 보도했습니다][cms]. 이후 Anthropic은 [Project Glasswing][glasswing]을 통해 선정된 기관에 방어 목적의 Mythos Preview 접근권을 제공했습니다. [Mozilla는 이 모델로 찾은 취약점 271건을 Firefox 150에서 수정했다고 밝혔습니다][mozilla].
- **2026년 4~8월** — Anthropic은 [8월 위험 보고서 4.5.8.2.1절][mythos]에서 일부 외주 인력이 업무 범위를 벗어나 Mythos Preview를 사용한 사실을 확인했습니다. 회사 조사 결과 모델 가중치 접근이나 고객 데이터 노출은 없었습니다. 평가 중 모델이 허가받지 않은 행동을 한 사건은 [별도로 공개했습니다][evals].

이 사건들이 제 판단에 미친 무게는 서로 다릅니다. 보안 취약점을 찾아 고치는 작업의 가치는 분명합니다. 제가 문제 삼는 지점은 공급자가 독립 연구의 범위를 얼마나 좌우하는지, 그 과정에서 개발자가 어떤 결정을 확인할 수 있는지입니다.

[ifixit]: https://www.ft.com/content/07611b74-3d69-4579-9089-f2fc2af61baa
[windsurf]: https://techcrunch.com/2025/06/05/anthropic-co-founder-on-cutting-access-to-windsurf-it-would-be-odd-for-us-to-sell-claude-to-openai/
[openai]: https://techcrunch.com/2025/08/02/anthropic-cuts-off-openais-access-to-its-claude-models/
[opencode]: https://venturebeat.com/ai/anthropic-cracks-down-on-unauthorized-claude-usage-by-third-party-harnesses
[sdkreturn]: https://app.dealroom.co/news/note/opencode-brings-claude-subscriptions-back-ten-months-after-anthropic-shut-third-party-harnesses-out
[plans]: https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan
[openclaw]: https://techcrunch.com/2026/04/04/anthropic-says-claude-code-subscribers-will-need-to-pay-extra-for-openclaw-support/
[peak]: https://www.anthropic.com/news/higher-limits-spacex
[quality]: https://www.anthropic.com/research/april-23-postmortem
[weekly]: https://techcrunch.com/2025/07/28/anthropic-unveils-new-rate-limits-to-curb-claude-code-power-users/
[account]: https://techcrunch.com/2026/04/10/anthropic-temporarily-banned-openclaws-creator-from-accessing-claude/
[cms]: https://fortune.com/2026/03/26/anthropic-leaked-unreleased-model-exclusive-event-security-issues-cybersecurity-unsecured-data-store/
[time]: https://time.com/7380854/exclusive-anthropic-drops-flagship-safety-pledge/
[rsp]: https://www.anthropic.com/news/responsible-scaling-policy-v3
[forks]: https://arstechnica.com/ai/2026/04/anthropic-says-its-leak-focused-dmca-effort-unintentionally-hit-legit-github-forks/
[ruling]: https://news.bloomberglaw.com/us-law-week/anthropic-loses-bid-to-dismiss-reddit-ai-scraping-privacy-suit
[pro]: https://arstechnica.com/ai/2026/04/anthropic-tested-removing-claude-code-from-the-pro-plan/
[reddit]: https://www.reuters.com/business/reddit-sues-ai-startup-anthropic-allegedly-using-data-without-permission-2025-06-04/
[safeguards]: https://www.anthropic.com/news/expanding-safeguards-ai-research
[opus]: https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6
[original]: https://github.com/the-shop/mitnc
[books]: https://docs.justia.com/cases/federal/district-courts/california/candce/3:2024cv05417/434709/231
[settlement]: https://authorsguild.org/news/court-grants-final-approval-anthropic-copyright-settlement/
[max]: https://fingfx.thomsonreuters.com/gfx/legaldocs/zgvodoebgpd/Kahn%20v%20Anthropic%20-%20order.pdf
[glasswing]: https://www.anthropic.com/glasswing
[mozilla]: https://www.firefox.com/en-US/blog/ai-security-zero-day-vulnerabilities/
[mythos]: https://www.anthropic.com/aug-2026-risk-report
[evals]: https://www.anthropic.com/news/improving-alignment-security-efforts
