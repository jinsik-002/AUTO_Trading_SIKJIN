const $ = (id) => document.getElementById(id);
let INITIAL_EQUITY = 1000; // 투자 금액 입력값 (백테스트 실행 시 갱신)
const today = new Date();
const threeMonthsAgo = new Date(today);
threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
$('endDate').value = today.toISOString().slice(0, 10);
$('startDate').value = threeMonthsAgo.toISOString().slice(0, 10);

let latestChart = null;

// ---- 전략별 권장 레버리지 · 복리 (전략 소개의 연구 결과 기준) : 전략을 고르면 기본값으로 채움 (직접 바꿀 수 있음) ----
const RECOMMENDED = {
	turtle: { leverage: 3, compound: false, why: '5년 연구: 3배·복리 OFF +363% (MDD −40%) · 이 전략은 복리 ON이면 수익이 줄어듦' },
	altTrend: { leverage: 2, compound: false, why: '1년 연구: 2배 권장 · 2배·복리 OFF +454% (MDD −21%)' },
	altTrend11: { leverage: 1, compound: false, why: '3년 연구: 1배·복리 OFF +1,038% (실제 펀딩비, MDD −23%) · 2배 이상은 시작 시점이 나쁘면 강제청산 위험' },
	altTrend12: { leverage: 1, compound: false, why: '7년 연구(2020~2026): 20종목 · 1배·복리 OFF +183% (MDD −15.8%) · 7년 모두 플러스 · 2배부터 강제청산 발생 · 투자 금액 200 USDT 이상 권장' },
	ai3alt: { leverage: 1, compound: false, why: '5년 연구(2022~2026, 각 해 새로 시작 · 실제 펀딩비 포함 · 2026-12-27 개정 v36): 5종목 · 1배·복리 OFF 매년 +115 ~ +217% · 매년 MDD 투자 금액 대비 −12% 이내 (5년 연속 +849%, MDD 투자 금액 대비 −11.9% · 고점 대비 −8.1%) · 2배부터 강제청산 발생 · 2020~2021년을 넣은 7년은 MDD −17% · 1,000 USDT 이상 권장' },
	ai1: { leverage: 1, compound: true, why: '연구 기준 1배 · 복리 ON' },
	ai2: { leverage: 1, compound: false, why: '1배 · 복리 OFF 권장 (복리 ON은 MDD −48% · 2배부터 강제청산 위험)' },
	ai2k: { leverage: 1, compound: false, why: 'F8 연구(2026-06-25 ~ 12-29, 수수료 0.05% · 실제 펀딩비): 1배·복리 OFF +702% · 투자 금액 대비 최대 낙폭 −41% · 두 칸이라 주말 등은 노출 2배 · 2배는 투자 금액 대비 −82% · 복리 ON은 MDD −35%' },
	ai2v2: { leverage: 1, compound: false, why: '연구(2026-05-29 ~ 12-24 SOXL 선물, 수수료 0.05% · 실제 펀딩비): 1배·복리 OFF +196% · MDD 고점 대비 −13.5% (투자 금액 대비 −21.0%) · 하루 손익 흔들림 AI2의 절반 · 2배는 투자 금액 대비 MDD −42%' },
	ai2v3: { leverage: 1, compound: false, why: '연구(2026-05-29 ~ 12-29 SOXL 선물, 수수료 0.05% · 실제 펀딩비): 1배·복리 OFF +171% · MDD 고점 대비 −12.3% (투자 금액 대비 −16.9%) · 6 ~ 12월 7달 중 6달 +15% 이상 · 하루 손익 흔들림 V2의 0.7배 · AI1 칸은 추세 방향으로만 진입 · 숏 청산 때 바로 롱 반전(12-29) · 투자 금액 × 레버리지 800 USDT 이상 권장 (AI1 칸 1/3 분할 익절 최소 주문)' },
	ai2b: { leverage: 1, compound: true, why: '7년 연구: 1배·복리 ON +504% (MDD −18.6%) · 투자 금액 × 레버리지 2,000 USDT 이상 권장' },
	ai2e: { leverage: 2, compound: false, why: '7년(~12-30, 1.1 규칙): 2배·복리 OFF +380% (MDD −6.5%) · 네 슬리브가 투자 금액을 1/4씩 쓰므로 2배여도 슬리브당 최대 1/2 · 투자 금액 × 레버리지 1,600 USDT 이상 권장' },
	aiv1: { leverage: 1, compound: false, why: '6.5년 연구(2020-06~2026-12, 상장폐지 종목 포함): 1배·복리 OFF +243% (연 +37%) · MDD 투자금 대비 −28.1% · 고점 대비 −15.8% · 학습 연 36% / 검증 연 38% · 2배는 투자금 대비 MDD −56% · 투자 금액 600 USDT 이상 권장(최소 주문 금액)' },
	aiv1p: { leverage: 1, compound: false, why: '6.5년 연구(2020-06~2026-12, 상장폐지 종목 포함): 1배·복리 OFF +200% (연 +31%) · MDD 투자금 대비 −16.0% · 고점 대비 −8.2% · 샤프 1.76 (V1 1.39) · 2배는 투자금 대비 MDD −32% · 1배는 투자 금액 700 USDT 이상, 300 ~ 500 USDT면 2배 권장(최소 주문 금액)' },
	aiscalp: { leverage: 1, compound: false, why: '6년 연구(2021-01 ~ 2026-12, 1분봉): 1배·복리 OFF +180.8% · 승률 82.7% (404건) · MDD 투자금 대비 −20.9% · 고점 대비 −12.4% · 학습 +146.7% / 검증 +34.1% · 2배는 투자금 대비 MDD −41.7%' },
	aixag: { leverage: 5, compound: false, why: '7년 연구: 5배·복리 OFF +236% (MDD −5.8%, 샤프 2.23, [XAG]_1.1 2027-01-01) · 8개 슬리브가 투자 금액을 비중대로 나눠 쓰므로 5배여도 슬리브마다 자기 몫 × 5배까지만 · 복리 ON은 낙폭이 커짐(3배 ON MDD −7.6% · 5배 ON −19%) · 투자 금액 × 레버리지 2,000 USDT 이상 권장(최소 주문 금액)' },
};
const RECOMMENDED_DEFAULT = { leverage: 1, compound: false, why: '연구 기준 1배 · 복리 OFF' };
function applyRecommended(strategy) {
	const r = RECOMMENDED[strategy] ?? RECOMMENDED_DEFAULT;
	$('leverage').value = String(r.leverage);
	$('compounding').value = r.compound ? 'on' : 'off';
	$('leverageHint').textContent = `권장 ${r.leverage}배`;
	$('compoundHint').textContent = `권장 ${r.compound ? 'ON' : 'OFF'}`;
	$('leverageHint').title = $('compoundHint').title = `이 전략의 권장값: ${r.why}`;
}
// ---- 알트코인 급등락 전략: 종목 입력 대신 최대 동시 보유 종목 수 (기본 5) ----
const ALT_SLOT_DEFAULT = 5;
const altSlotOptions = (max, def) => { $('altSlots').innerHTML = Array.from({ length: max }, (_, i) => i + 1).map(n => `<option value="${n}"${n === def ? ' selected' : ''}>${n}종목${n === def ? ' (기본)' : ''}</option>`).join(''); };
altSlotOptions(20, ALT_SLOT_DEFAULT);
const ALT_SLOT_DEFAULT11 = 10; // V1.1: 최대 10종목 기준으로 연구
const ALT_SLOT_DEFAULT12 = 20; // V1.2: 최대 20종목(롱 12 · 숏 8) 기준으로 연구
const isV1Strategy = strategy => strategy === 'aiv1' || strategy === 'aiv1p'; // AI 내멋대로 전략 V1 · V1.1 (V1.1 = 과열 감산 + 5일 뒤 절반 익절, 나머지 규칙 같음)
function toggleAi3LevFields(strategy = $('strategy').value) { // AI3 레버리지 방식 (모든 종목 같은 배수 · 종목별) — 종목별일 때만 크기 기준 금액
	$('ai3LevModeField').hidden = strategy !== 'ai3alt';
	$('ai3SizeBaseField').hidden = strategy !== 'ai3alt' || $('ai3LevMode').value !== 'sym';
	$('ai3SizeBase').placeholder = `비우면 투자 금액 (최대 ${ALT_AI3_PLEV.baseMax}배)`;
}
$('ai3LevMode').addEventListener('change', () => toggleAi3LevFields());
function toggleAltFields(strategy) {
	const alt = isAltStrategy(strategy);
	$('symbolField').hidden = alt || isV1Strategy(strategy) || strategy === 'aiscalp'; // AI 내멋대로 전략 V1 · V1.1: 거래대금 상위 16종목을 날마다 자동 선택 (최대 6종목 고정) · AI 초단타: XRP · SOL 고정
	$('altSlotsField').hidden = !alt;
	toggleAi3LevFields(strategy);
	if (!alt) return;
	if (strategy === 'ai3alt') return altSlotOptions(ALT_AI3.slots, ALT_AI3.slots); // AI3: 최대 5종목까지만 (기본 5)
	const def = strategy === 'altTrend12' ? ALT_SLOT_DEFAULT12 : strategy === 'altTrend11' ? ALT_SLOT_DEFAULT11 : ALT_SLOT_DEFAULT;
	altSlotOptions(20, def); $('altSlots').value = String(def);
}
$('strategy').addEventListener('change', () => {
	const strategy = $('strategy').value;
	applyRecommended(strategy); toggleAltFields(strategy);
	const hourlyOnly = strategy === 'turtle3' || strategy === 'ai1' || strategy === 'ai2' || strategy === 'ai2k' || strategy === 'ai2v2' || strategy === 'ai2v3' || strategy === 'ai2b' || strategy === 'ai2e' || strategy === 'aixag' || isV1Strategy(strategy) || isAltStrategy(strategy);
	$('interval').disabled = hourlyOnly || strategy === 'turtle' || strategy === 'aiscalp';
	if (hourlyOnly) $('interval').value = '1h';
	if (strategy === 'aiscalp') $('interval').value = '1m'; // AI 초단타: 1분봉 전용 (XRP · SOL)
	else if ($('interval').value === '1m') $('interval').value = '1h'; // 1분봉은 AI 초단타 전용 (다른 전략은 1분봉 데이터가 너무 많음)
	if (strategy === 'turtle') { $('interval').value = TURTLE12_PARAMS.interval; $('symbol').value = TURTLE12_SYMBOL; } // 터틀 VER1.2: BTC 30분봉 기준 (종목은 바꿀 수 있음)
	$('symbol').disabled = isAltStrategy(strategy) || isV1Strategy(strategy) || strategy === 'aiscalp'; // 다종목 전략: 거래량 상위 종목을 자동 선택
	if (strategy === 'ai1') $('symbol').value = AI1_SYMBOL; // 선택 시 SOXLB 로 맞춤 (이후 직접 변경 가능)
	if (strategy === 'ai2') $('symbol').value = AI2_SYMBOL;
	if (strategy === 'ai2k') $('symbol').value = AI2K_SYMBOL;
	if (strategy === 'ai2v2') $('symbol').value = AI2V2_SYMBOL; // AI전략2 V2: SOXLUSDT 1시간봉 기준
	if (strategy === 'ai2v3') $('symbol').value = AI2V3_SYMBOL; // AI전략2 V3: SOXLUSDT 1시간봉 기준
	if (strategy === 'ai2b') $('symbol').value = AI2B_SYMBOL; // AI전략2 (BTC): BTCUSDT 1시간봉 기준 (종목은 바꿀 수 있음)
	if (strategy === 'ai2e') $('symbol').value = AI2E_SYMBOL; // AI전략2 (ETH): ETHUSDT 1시간봉 기준
	if (strategy === 'aixag') $('symbol').value = XAG_SYMBOL; // AI전략(XAG): XAGUSDT(은) 1시간봉 기준
	if (!['turtle', 'aiHighWin', 'turtle2', 'turtle3', 'turtleSupplement1', 'turtleSupplement2', 'ai1', 'ai2', 'ai2k', 'ai2v2', 'ai2v3', 'ai2b', 'ai2e', 'aixag', 'aiv1', 'aiv1p', 'aiscalp', 'altTrend', 'altTrend11', 'altTrend12', 'ai3alt'].includes(strategy)) return;
	const end = new Date();
	const start = new Date(end);
	start.setFullYear(start.getFullYear() - (strategy === 'turtle' ? 5 : strategy === 'ai2b' || strategy === 'ai2e' || strategy === 'aixag' ? 7 : 1)); // 터틀 VER1.2 는 최적화한 5년, AI전략2 (BTC · ETH) · AI전략(XAG) 는 연구한 7년 구간
	$('endDate').value = end.toISOString().slice(0, 10);
	$('startDate').value = start.toISOString().slice(0, 10);
});

// ---- 전략 영구 삭제 (삭제 목록을 브라우저 localStorage 에 저장, 복원 기능 없음) ----
const HIDDEN_STRATEGIES_KEY = 'backtest.hiddenStrategies';
const ALL_STRATEGY_OPTIONS = [...$('strategy').options].map(option => ({ value: option.value, label: option.textContent }));
function loadHiddenStrategies() {
	try { const list = JSON.parse(localStorage.getItem(HIDDEN_STRATEGIES_KEY) || '[]'); return Array.isArray(list) ? list : []; }
	catch { return []; }
}
function saveHiddenStrategies(list) {
	try { localStorage.setItem(HIDDEN_STRATEGIES_KEY, JSON.stringify(list)); } catch { /* 저장 불가 환경에서는 이번 세션에만 적용 */ }
}
// 삭제 목록 공유: 실거래 서버(실거래기 화면 · /sim 으로 연 시뮬레이터)에 저장해 PC · Tailscale 기기 · 실거래기 · 시뮬레이터가 함께 쓴다.
// 서버 없이 연 시뮬레이터(python -m http.server 등)는 이 브라우저에만 저장하고, 나중에 /sim 으로 열면 서버 목록에 합친다.
const SYNC_TOKEN = document.querySelector('meta[name="api-token"]')?.content || '';
const canSyncHidden = () => !!SYNC_TOKEN && !SYNC_TOKEN.startsWith('__');
async function syncHiddenStrategies(add) {
	if (!canSyncHidden()) return false;
	try {
		const res = await fetch(add ? '/api/strategies/hide' : '/api/strategies/hidden', add
			? { method: 'POST', headers: { 'X-Token': SYNC_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ strategies: add }) }
			: { headers: { 'X-Token': SYNC_TOKEN } });
		const data = await res.json();
		if (!res.ok || !Array.isArray(data.hiddenStrategies)) return false;
		applyServerHidden(data.hiddenStrategies);
		return true;
	} catch { return false; }
}
// 서버 목록과 이 브라우저 목록을 합친다 (삭제는 되돌릴 수 없으므로 합집합). 이 브라우저에만 있던 삭제는 서버에도 올린다.
function applyServerHidden(serverList) {
	const local = loadHiddenStrategies(), merged = [...new Set([...local, ...serverList])];
	if (merged.length !== local.length) { saveHiddenStrategies(merged); renderStrategyOptions(); }
	const onlyLocal = local.filter(value => !serverList.includes(value));
	if (onlyLocal.length) syncHiddenStrategies(onlyLocal);
}
function renderStrategyOptions(preferred) {
	const select = $('strategy'), hidden = new Set(loadHiddenStrategies());
	const visible = ALL_STRATEGY_OPTIONS.filter(option => !hidden.has(option.value));
	if (!visible.length) visible.push(...ALL_STRATEGY_OPTIONS); // 다른 화면에서 이 화면의 전략이 모두 삭제된 경우: 지우지 않고 전체 표시
	const previous = preferred ?? select.value;
	select.innerHTML = visible.map(option => `<option value="${option.value}">${option.label}</option>`).join('');
	select.value = visible.some(option => option.value === previous) ? previous : visible[0]?.value ?? '';
	$('deleteStrategy').disabled = visible.length <= 1;
	if (select.value !== previous) select.dispatchEvent(new Event('change'));
}
$('deleteStrategy').addEventListener('click', () => {
	const select = $('strategy'), option = select.selectedOptions[0];
	if (!option) return;
	if (select.options.length <= 1) { alert('전략은 최소 1개는 남아 있어야 합니다.'); return; }
	if (!confirm(`'${option.textContent}' 전략을 정말 삭제할까요?\n\n영구 삭제되며 되돌릴 수 없습니다.`)) return;
	saveHiddenStrategies([...new Set([...loadHiddenStrategies(), option.value])]);
	renderStrategyOptions();
	syncHiddenStrategies([option.value]).then(ok => { if (canSyncHidden() && !ok) alert('서버에 삭제를 저장하지 못했습니다. 이 화면에서는 삭제됐고, 다음에 연결되면 다른 기기에도 반영됩니다.'); });
	setStatus(`'${option.textContent}' 전략을 영구 삭제했습니다`);
});

function setStatus(text, live = false) {
	const el = $('status');
	el.className = live ? 'status live' : 'status';
	el.innerHTML = `<span></span>${text}`;
}

function normalizeSymbol(value) {
	const symbol = value.trim().toUpperCase().replace(/[\s/_-]/g, '');
	if (!symbol) return '';
	const quotes = ['USDT', 'USDC', 'BUSD', 'FDUSD', 'TUSD', 'BTC', 'ETH', 'BNB', 'TRY', 'EUR', 'BRL', 'GBP', 'AUD', 'DAI'];
	return quotes.some((quote) => symbol.length > quote.length && symbol.endsWith(quote)) ? symbol : `${symbol}USDT`;
}

function sizingCapital(equity, compound) {
	return compound ? Math.max(0, equity) : INITIAL_EQUITY;
}

// ---- 레버리지 / 강제청산 (교차 마진 기준) ----
// 레버리지 L배: 위험 기반 수량과 최대 포지션 한도(자산×L)를 모두 L배로 늘린다. 1배면 기존과 동일.
// 강제청산: 계좌 자산 + 미실현손익이 유지증거금(포지션 가치의 0.5%) 이하가 되는 가격.
const MAX_LEVERAGE = 50, MAINTENANCE_MARGIN = .005; // 레버리지 최대 50배 (2026-12-28 · 실거래 TOOL 과 같은 한도)
let LEVERAGE = 1;
function liquidationPrice(side, entry, qty, equity) {
	if (!side || qty <= 0) return null;
	return side === 1 ? (entry * qty - equity) / (qty * (1 - MAINTENANCE_MARGIN)) : (equity + entry * qty) / (qty * (1 + MAINTENANCE_MARGIN));
}
// 이번 봉에서 손절보다 먼저 강제청산 가격에 닿으면 체결가를, 아니면 null 을 반환
function liquidationFill(row, side, entry, qty, equity, stop) {
	const liq = liquidationPrice(side, entry, qty, equity);
	if (liq == null) return null;
	if (side === 1) {
		if (liq <= 0) return null;
		if (row.open <= liq) return row.open;
		if (stop && stop >= liq) return null;
		return row.low <= liq ? liq : null;
	}
	if (row.open >= liq) return row.open;
	if (stop && stop <= liq) return null;
	return row.high >= liq ? liq : null;
}

// ---- 펀딩비 (무기한 선물, 8시간마다 00·08·16 UTC) ----
// 펀딩 시각에 포지션을 보유 중이면 포지션 가치 × 펀딩비율 만큼 정산: 비율 > 0 이면 롱이 지불·숏이 수령, < 0 이면 반대.
// 각 봉 시작 시점에 직전 봉 시작 이후 (prev, now] 에 있었던 펀딩 이벤트를 그 봉 시가로 정산한다.
const FIXED_FUNDING_RATE = .0001, FUNDING_INTERVAL = 8 * 3600000;
let FUNDING = { times: [], prefix: [0] };
function setFundingSchedule(events) {
	const sorted = [...events].sort((a, b) => a.time - b.time), prefix = [0];
	for (const event of sorted) prefix.push(prefix[prefix.length - 1] + event.rate);
	FUNDING = { times: sorted.map(event => event.time), prefix };
}
function fixedFundingEvents(start, end, rate = FIXED_FUNDING_RATE) {
	const events = [];
	for (let t = Math.ceil(start / FUNDING_INTERVAL) * FUNDING_INTERVAL; t <= end; t += FUNDING_INTERVAL) events.push({ time: t, rate });
	return events;
}
function fundingCountUpTo(time) { // time 이하인 펀딩 이벤트 개수 (이진 탐색)
	let lo = 0, hi = FUNDING.times.length;
	while (lo < hi) { const mid = (lo + hi) >> 1; if (FUNDING.times[mid] <= time) lo = mid + 1; else hi = mid; }
	return lo;
}
function fundingRateBetween(from, to) { return FUNDING.prefix[fundingCountUpTo(to)] - FUNDING.prefix[fundingCountUpTo(from)]; }
// 포지션이 이번 봉 시작까지 보유되었을 때 정산할 펀딩비 (양수 = 지불)
function fundingPayment(side, qty, price, previousTime, time) {
	if (!side || previousTime == null) return 0;
	const rate = fundingRateBetween(previousTime, time);
	return rate ? side * qty * price * rate : 0;
}
async function fetchFundingRates(symbol, start, end) {
	const events = [];
	let cursor = start.getTime();
	const endMs = end.getTime();
	while (cursor < endMs) {
		const url = new URL('https://fapi.binance.com/fapi/v1/fundingRate');
		url.search = new URLSearchParams({ symbol, startTime: String(cursor), endTime: String(endMs), limit: '1000' });
		const response = await fetch(url), data = await response.json();
		if (!response.ok || !Array.isArray(data)) return null;
		if (!data.length) break;
		for (const item of data) events.push({ time: Math.round(Number(item.fundingTime) / 60000) * 60000, rate: Number(item.fundingRate) });
		cursor = Number(data[data.length - 1].fundingTime) + 1;
		if (data.length < 1000) break;
	}
	return events.length ? events : null;
}

async function fetchKlines(symbol, interval, start, end) {
	const rows = [];
	let cursor = start.getTime();
	const endMs = end.getTime();
	while (cursor < endMs) {
		const url = new URL('https://api.binance.com/api/v3/klines');
		url.search = new URLSearchParams({ symbol, interval, startTime: String(cursor), endTime: String(endMs), limit: '1000' });
		let response;
		try { response = await fetch(url); }
		catch { throw new Error('바이낸스에 연결하지 못했습니다. 인터넷 연결을 확인하세요.'); }
		let data;
		try { data = await response.json(); }
		catch { throw new Error(`바이낸스 응답을 읽을 수 없습니다 (HTTP ${response.status}).`); }
		if (!response.ok) {
			if (data.code === -1121) return fetchFuturesCandles(symbol, interval, start, end); // 현물이 없는 종목(예: KORUUSDT) → 선물 캔들
			if (data.code === -1003) throw new Error('바이낸스 요청 한도를 초과했습니다. 잠시 후 다시 시도하세요.');
			throw new Error(`바이낸스 요청 실패 (${data.code ?? response.status}): ${data.msg ?? '요청을 확인하세요.'}`);
		}
		if (!Array.isArray(data)) throw new Error(`${symbol} 캔들 데이터 형식이 올바르지 않습니다.`);
		if (!data.length) break;
		rows.push(...data);
		cursor = Number(data[data.length - 1][6]) + 1;
	}
	return rows.map((row) => ({
		time: Number(row[0]), open: Number(row[1]), high: Number(row[2]), low: Number(row[3]),
		close: Number(row[4]), volume: Number(row[5]),
	}));
}

// 현물 거래쌍이 없는 종목: USDⓈ-M 선물 캔들 (주식·ETF 기초 TradFi 선물은 액면분할 보정)
async function fetchFuturesCandles(symbol, interval, start, end) {
	const rows = [];
	let cursor = start.getTime();
	const endMs = end.getTime();
	while (cursor < endMs) {
		const url = new URL('https://fapi.binance.com/fapi/v1/klines');
		url.search = new URLSearchParams({ symbol, interval, startTime: String(cursor), endTime: String(endMs), limit: '1500' });
		let response;
		try { response = await fetch(url); }
		catch { throw new Error('바이낸스 선물 API에 연결하지 못했습니다. 인터넷 연결을 확인하세요.'); }
		const data = await response.json().catch(() => null);
		if (!response.ok) {
			if (data?.code === -1121) throw new Error(`${symbol}은 바이낸스 현물·선물 거래쌍이 아닙니다.`);
			throw new Error(`바이낸스 선물 요청 실패 (${data?.code ?? response.status}): ${data?.msg ?? '요청을 확인하세요.'}`);
		}
		if (!Array.isArray(data)) throw new Error(`${symbol} 선물 캔들 데이터 형식이 올바르지 않습니다.`);
		if (!data.length) break;
		rows.push(...data);
		cursor = Number(data[data.length - 1][6]) + 1;
		if (data.length < 1500) break;
	}
	const out = adjustSplits(rows.map((row) => ({
		time: Number(row[0]), open: Number(row[1]), high: Number(row[2]), low: Number(row[3]),
		close: Number(row[4]), volume: Number(row[5]),
	})));
	out.source = 'futures';
	return out;
}
// 액면분할·병합 보정: 직전 종가 ÷ 이번 시가가 흔한 분할 비율(±10%)이면 그 이전 가격을 비율로 나눔 (예: KORUUSDT 2026-07-15 20:1). 마지막 봉 가격은 그대로
const SPLIT_RATIOS = [2, 3, 4, 5, 8, 10, 15, 20, 25, 30, 40, 50, 100];
function adjustSplits(rows) {
	const n = rows.length, factors = new Array(n).fill(1), splits = [];
	let f = 1;
	for (let i = n - 1; i > 0; i--) {
		const pc = rows[i - 1].close, o = rows[i].open;
		if (pc > 0 && o > 0) {
			const r = pc / o;
			for (const R of SPLIT_RATIOS) {
				if (Math.abs(Math.log(r / R)) < 0.1) { f /= R; splits.push({ time: rows[i].time, ratio: `${R}:1 분할` }); break; }
				if (Math.abs(Math.log(r * R)) < 0.1) { f *= R; splits.push({ time: rows[i].time, ratio: `1:${R} 병합` }); break; }
			}
		}
		factors[i - 1] = f;
	}
	const out = f === 1 ? rows.slice() : rows.map((row, i) => factors[i] === 1 ? row : { ...row, open: row.open * factors[i], high: row.high * factors[i], low: row.low * factors[i], close: row.close * factors[i] });
	out.splits = splits.reverse();
	return out;
}

function trueRange(row, previous) {
	return Math.max(row.high - row.low, Math.abs(row.high - previous.close), Math.abs(row.low - previous.close));
}

function atrSeries(rows, period = 20) {
	const values = new Array(rows.length).fill(0);
	for (let i = 1; i < rows.length; i++) {
		const tr = trueRange(rows[i], rows[i - 1]);
		values[i] = i === 1 ? tr : values[i - 1] + (tr - values[i - 1]) / period;
	}
	return values;
}

function emaSeries(rows, period) {
	const values = new Array(rows.length);
	for (let i = 0; i < rows.length; i++) {
		values[i] = i === 0 ? rows[i].close : values[i - 1] + (2 / (period + 1)) * (rows[i].close - values[i - 1]);
	}
	return values;
}

function priorChannel(rows, period, field, upper) {
	const result = new Array(rows.length).fill(NaN);
	for (let i = period; i < rows.length; i++) {
		let value = upper ? -Infinity : Infinity;
		for (let j = i - period; j < i; j++) value = upper ? Math.max(value, rows[j][field]) : Math.min(value, rows[j][field]);
		result[i] = value;
	}
	return result;
}

function createTrader(compound, commissionRate) {
	return {
		equity: INITIAL_EQUITY, side: 0, qty: 0, entry: 0, entryFee: 0, entryTime: 0, stop: 0, units: 0,
		equityCurve: [], trades: [], ignoreStop: false, lastTime: null, positionFunding: 0, fundingTotal: 0,
		open(row, side, riskDistance, riskPercent = 1) {
			const available = Math.max(0, this.equity);
			const qtyByRisk = sizingCapital(this.equity, compound) * riskPercent / 100 / riskDistance * LEVERAGE;
			this.qty = Math.min(qtyByRisk, available * LEVERAGE / row.close);
			if (this.qty <= 0) return false;
			this.side = side;
			this.entry = row.close;
			this.entryTime = row.time;
			this.entryFee = this.qty * row.close * commissionRate;
			this.equity -= this.entryFee;
			this.stop = side === 1 ? row.close - riskDistance : row.close + riskDistance;
			this.units = 1;
			return true;
		},
		close(row, price, reason) {
			const exitFee = this.qty * price * commissionRate;
			const grossPnl = this.side === 1 ? (price - this.entry) * this.qty : (this.entry - price) * this.qty;
			this.equity += grossPnl - exitFee;
			this.trades.push({
				entryTime: this.entryTime, exitTime: row.time, side: this.side === 1 ? '롱' : '숏',
				entry: this.entry, exit: price, qty: this.qty, reason, pnl: grossPnl - this.entryFee - exitFee - this.positionFunding, funding: this.positionFunding,
			});
			this.side = 0; this.qty = 0; this.entry = 0; this.entryFee = 0; this.stop = 0; this.units = 0; this.positionFunding = 0;
		},
		mark(row) {
			const previousTime = this.lastTime; this.lastTime = row.time;
			if (this.side) {
				const payment = fundingPayment(this.side, this.qty, row.open, previousTime, row.time);
				this.equity -= payment; this.positionFunding += payment; this.fundingTotal += payment;
			}
			if (this.side) {
				const fill = liquidationFill(row, this.side, this.entry, this.qty, this.equity, this.ignoreStop ? 0 : this.stop);
				if (fill != null) { this.close(row, fill, '강제 청산'); this.equity = Math.max(0, this.equity); }
			}
			const unrealized = this.side === 1 ? (row.close - this.entry) * this.qty : this.side === -1 ? (this.entry - row.close) * this.qty : 0;
			this.equityCurve.push({ time: row.time, equity: this.equity + unrealized });
		},
		finish(rows, endIndex = rows.length) {
			if (this.side) this.close(rows[endIndex - 1], rows[endIndex - 1].close, endIndex < rows.length ? '검증 구간 종료' : '기간 종료');
			return { initial: INITIAL_EQUITY, finalEquity: this.equity, equityCurve: this.equityCurve, trades: this.trades, fundingTotal: this.fundingTotal };
		},
	};
}

function runTurtle(rows, commissionRate, compound, directions, params = { entry: 20, exit: 10, stop: 2, risk: 1, ema: 0 }, endIndex = rows.length) {
	const atr = atrSeries(rows), upperEntry = priorChannel(rows, params.entry, 'high', true), lowerEntry = priorChannel(rows, params.entry, 'low', false);
	const upperExit = priorChannel(rows, params.exit, 'high', true), lowerExit = priorChannel(rows, params.exit, 'low', false);
	const ema = params.ema ? emaSeries(rows, params.ema) : null;
	const trader = createTrader(compound, commissionRate);
	for (let i = 0; i < endIndex; i++) {
		const row = rows[i]; trader.mark(row);
		if (i <= params.entry || !atr[i]) continue;
		if (trader.side === 1) {
			if (row.low <= trader.stop) { trader.close(row, Math.min(row.open, trader.stop), 'ATR 손절'); continue; }
			if (row.close < lowerExit[i]) { trader.close(row, row.close, `${params.exit}봉 채널 청산`); continue; }
			trader.stop = Math.max(trader.stop, row.close - atr[i] * params.stop);
		} else if (trader.side === -1) {
			if (row.high >= trader.stop) { trader.close(row, Math.max(row.open, trader.stop), 'ATR 손절'); continue; }
			if (row.close > upperExit[i]) { trader.close(row, row.close, `${params.exit}봉 채널 청산`); continue; }
			trader.stop = Math.min(trader.stop, row.close + atr[i] * params.stop);
		}
		if (trader.side) continue;
		if (directions.long && row.close > upperEntry[i] && (!ema || row.close > ema[i])) trader.open(row, 1, atr[i] * params.stop, params.risk);
		else if (directions.short && row.close < lowerEntry[i] && (!ema || row.close < ema[i])) trader.open(row, -1, atr[i] * params.stop, params.risk);
	}
	return trader.finish(rows, endIndex);
}

// ---- 터틀전략 1_VER1.1 (BTC 7년 12시간봉 최적화 · 보조 지표 없는 순수 돌파 추세추종) ----
// 롱: 종가 > 직전 40봉 최고가 → 진입, 종가 < 직전 30봉 최저가 → 청산
// 숏: 종가 < 직전 30봉 최저가 → 진입, 종가 > 직전 15봉 최고가 → 청산
// 손절: 진입 신호 봉 종가 ∓ 3N 고정 (N = 직전 20봉 True Range 단순평균 → 앞쪽 이력 길이와 무관해 실거래와 같은 값)
// 포지션: 투자 금액(복리 ON 이면 자산) × 레버리지 전액. 청산한 봉에는 다시 진입하지 않음.
// 실거래(TEST_2_REAL strategies.decide_turtle11)·비교(compare.sim_turtle11)와 같은 계산
const TURTLE11_PARAMS = { interval: '12h', longEntry: 40, longExit: 30, shortEntry: 30, shortExit: 15, atr: 20, stop: 3 };
const TURTLE11_SYMBOL = 'BTCUSDT';
const TURTLE11_WARM = Math.max(TURTLE11_PARAMS.longEntry, TURTLE11_PARAMS.longExit, TURTLE11_PARAMS.shortEntry, TURTLE11_PARAMS.shortExit, TURTLE11_PARAMS.atr + 1);
function channelAt(rows, i, period, field, upper) {
	let value = upper ? -Infinity : Infinity;
	for (let j = i - period; j < i; j++) value = upper ? Math.max(value, rows[j][field]) : Math.min(value, rows[j][field]);
	return value;
}
function turtle11Levels(rows, i, p = TURTLE11_PARAMS) {
	if (i < TURTLE11_WARM) return null;
	let sum = 0;
	for (let j = i - p.atr + 1; j <= i; j++) sum += trueRange(rows[j], rows[j - 1]);
	const N = sum / p.atr;
	if (!(N > 0)) return null;
	return { N, longEntry: channelAt(rows, i, p.longEntry, 'high', true), longExit: channelAt(rows, i, p.longExit, 'low', false),
		shortEntry: channelAt(rows, i, p.shortEntry, 'low', false), shortExit: channelAt(rows, i, p.shortExit, 'high', true) };
}
function runTurtle11(rows, commissionRate, compound, directions, startIndex = 0, p = TURTLE11_PARAMS) {
	const trader = createTrader(compound, commissionRate);
	for (let i = startIndex; i < rows.length; i++) {
		const row = rows[i]; trader.mark(row);
		const lv = turtle11Levels(rows, i, p);
		if (!lv) continue;
		const c = row.close;
		if (trader.side === 1) {
			if (row.low <= trader.stop) { trader.close(row, Math.min(row.open, trader.stop), 'ATR 손절'); continue; }
			if (c < lv.longExit) { trader.close(row, c, `${p.longExit}봉 채널 청산`); continue; }
		} else if (trader.side === -1) {
			if (row.high >= trader.stop) { trader.close(row, Math.max(row.open, trader.stop), 'ATR 손절'); continue; }
			if (c > lv.shortExit) { trader.close(row, c, `${p.shortExit}봉 채널 청산`); continue; }
		}
		if (trader.side || trader.equity <= 0) continue;
		const side = directions.long && c > lv.longEntry ? 1 : directions.short && c < lv.shortEntry ? -1 : 0;
		if (side && trader.open(row, side, c, 100)) trader.stop = c - side * p.stop * lv.N; // 수량 = 투자 금액(복리 ON: 자산) × 레버리지 ÷ 종가
	}
	return trader.finish(rows);
}

// ---- 터틀전략 1_VER1.2 (BTC) : 30분봉 터틀 돌파 + 50일 추세 + 변동성 확대 · N(ATR) 목표 익절/손절 ----
// 롱: 종가 > 직전 5봉 최고가 · 종가 > 50일(2400봉) 단순이동평균 · 변동성 확대 N(ATR20) > ATR100 → 신호 봉 종가 진입
// 숏: 종가 < 직전 5봉 최저가 · 종가 < 50일 이동평균 · 같은 변동성 조건
// 청산: 익절 = 진입 종가 ± 2.75N, 손절 = ∓ 4.5N (둘 다 진입 때 고정, 실거래는 거래소 주문). 한 봉에서 둘 다 닿으면 손절 먼저(보수적).
// 포지션: 투자 금액(복리 ON 이면 자산) × 레버리지 전액. 청산한 봉에는 다시 진입하지 않음.
// 모든 값은 직전 고정 개수 봉의 단순 합(앞쪽 이력 길이와 무관) → 실거래(TEST_2_REAL strategies.decide_turtle12)·비교(compare.sim_turtle12)와 같은 값
const TURTLE12_PARAMS = { interval: '30m', entry: 5, trend: 2400, atr: 20, atrSlow: 100, volRatio: 1, takeProfit: 2.75, stop: 4.5 };
const TURTLE12_SYMBOL = 'BTCUSDT';
const TURTLE12_WARM = Math.max(TURTLE12_PARAMS.trend - 1, TURTLE12_PARAMS.atrSlow, TURTLE12_PARAMS.entry);
function turtle12Levels(rows, i, p = TURTLE12_PARAMS) {
	if (i < TURTLE12_WARM) return null;
	let tr = 0, trSlow = 0, sum = 0;
	for (let j = i - p.atr + 1; j <= i; j++) tr += trueRange(rows[j], rows[j - 1]);
	for (let j = i - p.atrSlow + 1; j <= i; j++) trSlow += trueRange(rows[j], rows[j - 1]);
	for (let j = i - p.trend + 1; j <= i; j++) sum += rows[j].close;
	const N = tr / p.atr, slow = trSlow / p.atrSlow;
	if (!(N > 0)) return null;
	return { N, slow, sma: sum / p.trend, high: channelAt(rows, i, p.entry, 'high', true), low: channelAt(rows, i, p.entry, 'low', false), expanding: N > p.volRatio * slow };
}
function turtle12Signal(rows, i, directions, p = TURTLE12_PARAMS) {
	const lv = turtle12Levels(rows, i, p);
	if (!lv || !lv.expanding) return null;
	const c = rows[i].close;
	const side = directions.long && c > lv.high && c > lv.sma ? 1 : directions.short && c < lv.low && c < lv.sma ? -1 : 0;
	return side ? { side, N: lv.N, stop: c - side * p.stop * lv.N, target: c + side * p.takeProfit * lv.N } : null;
}
function runTurtle12(rows, commissionRate, compound, directions, startIndex = 0, p = TURTLE12_PARAMS) {
	const trader = createTrader(compound, commissionRate);
	for (let i = startIndex; i < rows.length; i++) {
		const row = rows[i], held = trader.side;
		trader.mark(row);
		if (held && !trader.side) continue; // 강제 청산된 봉: 다시 진입하지 않음
		if (trader.side === 1) {
			if (row.low <= trader.stop) trader.close(row, Math.min(row.open, trader.stop), 'ATR 손절');
			else if (row.high >= trader.target) trader.close(row, Math.max(row.open, trader.target), '목표 익절');
			continue;
		}
		if (trader.side === -1) {
			if (row.high >= trader.stop) trader.close(row, Math.max(row.open, trader.stop), 'ATR 손절');
			else if (row.low <= trader.target) trader.close(row, Math.min(row.open, trader.target), '목표 익절');
			continue;
		}
		if (trader.equity <= 0) continue;
		const sig = turtle12Signal(rows, i, directions, p);
		if (sig && trader.open(row, sig.side, row.close, 100)) { trader.stop = sig.stop; trader.target = sig.target; } // 수량 = 투자 금액(복리 ON: 자산) × 레버리지 ÷ 종가
	}
	return trader.finish(rows);
}

// AI전략2 (BTC_50일선 추세돌파): BTC 7년(2019-12~2026-12) 1시간봉 연구
// 국면: 50일(1200봉) 단순이동평균 위 = 롱만 / 아래 = 숏만. 진입: 종가가 직전 3봉 최고가(숏은 최저가) 돌파 → 그 봉 종가에 진입.
// 주말(UTC 토·일 시작 봉 = 한국시간 토 09:00 ~ 월 09:00) 신규 진입 없음. N = 직전 20봉 True Range 단순평균 (진입 때 고정).
// 청산: 손절 진입 종가 ∓ 3N, 익절 ± 12N (실거래는 거래소 주문). 한 봉에서 둘 다 닿으면 손절 먼저(보수적).
//       봉 마감 후: 잠금 전 48시간이 지났으면 종가 청산(시간 청산) → 아니면 유리한 쪽 극값이 ± 2N 에 닿았는지 보고 손절을 ± 1N 으로(수익 잠금).
//       이미 종가가 새 손절가를 넘었으면 그 종가에 청산. 청산한 봉에는 다시 진입하지 않음.
// 신호 강도별 크기 (곡선을 고르게): 종가가 150일(3600봉) 단순이동평균과 같은 쪽이고 그 선에서 15N 이내 = 강한 신호 → 1N 움직임 = 투자 금액의 1%,
//       그 밖 = 약한 신호 → 0.25%. 수량 = (복리 ON: 자산, OFF: 투자 금액) × 위험% ÷ N × 레버리지, 자산 × 레버리지 ÷ 종가 이하.
// 모든 값은 직전 고정 개수 봉의 단순 합 → 실거래(TEST_2_REAL strategies.decide_ai2b)·비교(compare.sim_ai2b)와 같은 값
const AI2B_PARAMS = { interval: '1h', trend: 1200, entry: 3, atr: 20, stop: 3, takeProfit: 12, lockAt: 2, lockStop: 1, stale: 48, strong: 3600, far: 15, risk: 1, weakRisk: 0.25 };
const AI2B_SYMBOL = 'BTCUSDT';
const AI2B_WARM = Math.max(AI2B_PARAMS.trend - 1, AI2B_PARAMS.strong - 1, AI2B_PARAMS.atr, AI2B_PARAMS.entry);
function ai2bWeekend(ms) { const d = (Math.floor(ms / 86400000) + 4) % 7; return d === 0 || d === 6; }
function ai2bSignal(rows, i, directions, p = AI2B_PARAMS) {
	if (i < AI2B_WARM || ai2bWeekend(rows[i].time)) return null;
	let tr = 0, total = 0;
	for (let j = i - p.atr + 1; j <= i; j++) tr += trueRange(rows[j], rows[j - 1]);
	for (let j = i - p.trend + 1; j <= i; j++) total += rows[j].close;
	const N = tr / p.atr, sma = total / p.trend, c = rows[i].close;
	if (!(N > 0)) return null;
	const hi = channelAt(rows, i, p.entry, 'high', true), lo = channelAt(rows, i, p.entry, 'low', false);
	const side = directions.long && c > hi && c > sma ? 1 : directions.short && c < lo && c < sma ? -1 : 0;
	if (!side) return null;
	let total2 = 0;
	for (let j = i - p.strong + 1; j <= i; j++) total2 += rows[j].close;
	const gap = side * (c - total2 / p.strong), strong = gap > 0 && gap < p.far * N; // 150일선에서 진입 방향으로 떨어진 거리
	return { side, N, stop: c - side * p.stop * N, target: c + side * p.takeProfit * N, lockAt: c + side * p.lockAt * N, lockStop: c + side * p.lockStop * N, strong, risk: strong ? p.risk : p.weakRisk };
}
function runAi2b(rows, commissionRate, compound, directions, startIndex = 0, p = AI2B_PARAMS) {
	const trader = createTrader(compound, commissionRate);
	let x = null;
	for (let i = startIndex; i < rows.length; i++) {
		const row = rows[i], held = trader.side;
		trader.mark(row);
		if (held && !trader.side) continue; // 강제 청산된 봉: 다시 진입하지 않음
		if (trader.side) {
			const s = trader.side, stopReason = x.locked ? '수익 잠금 청산' : 'ATR 손절';
			if (s === 1 && row.low <= trader.stop) { trader.close(row, Math.min(row.open, trader.stop), stopReason); continue; }
			if (s === 1 && row.high >= trader.target) { trader.close(row, Math.max(row.open, trader.target), '목표 익절'); continue; }
			if (s === -1 && row.high >= trader.stop) { trader.close(row, Math.max(row.open, trader.stop), stopReason); continue; }
			if (s === -1 && row.low <= trader.target) { trader.close(row, Math.min(row.open, trader.target), '목표 익절'); continue; }
			if (!x.locked) {
				if (row.time - x.t0 >= p.stale * 3600000) { trader.close(row, row.close, '시간 청산'); continue; }
				if (s * ((s === 1 ? row.high : row.low) - x.lockAt) >= 0) {
					x.locked = true; trader.stop = x.lockStop;
					if (s * (row.close - trader.stop) <= 0) trader.close(row, row.close, '수익 잠금 청산');
				}
			}
			continue;
		}
		if (trader.equity <= 0) continue;
		const sig = ai2bSignal(rows, i, directions, p);
		if (sig && trader.open(row, sig.side, sig.N, sig.risk)) { // 수량 = 기준 금액 × 위험% ÷ N × 레버리지 (강한 신호 1%, 약한 신호 0.25%)
			trader.stop = sig.stop; trader.target = sig.target;
			x = { t0: row.time, locked: false, lockAt: sig.lockAt, lockStop: sig.lockStop };
		}
	}
	return trader.finish(rows);
}

// [ETH]_1.1_4중 추세돌파 (2026-12-31): ETH 7년(2019-12~2026-12) 1시간봉 연구. 투자 금액을 1/4씩 쓰는 독립 슬리브 4개 (AI전략1 처럼 한 종목을 나눠 씀)
// ① 1봉 돌파: 종가 > 직전 1봉 최고가(숏 < 최저가) + 종가가 40일(960봉) 단순이동평균 위(숏 아래) + 주말(UTC 토·일 시작 봉) 진입 없음
// ② 켈트너48 띠: 종가가 48시간 EMA ± 3.5N 밖(level: 새로 뚫을 필요 없음) + 40일 이동평균 방향
// ③ 켈트너12a 띠: 12시간 EMA ± 2N 밖 + 20일(480봉) · ④ 켈트너12b 띠: 12시간 EMA ± 3.5N 밖 + 50일(1200봉)
// R2: 봉 마감 종가가 직전 72봉(그 봉 제외) 최고가 대비 −18% 이하 또는 최저가 대비 +18% 이상이면 그 봉부터 7일(봉 시각 차 < 168시간) 네 슬리브 모두 새 숏 없음
// (1.0 = 1봉 돌파 + 켈트너24 · 켈트너48 교차 돌파 각 1/3 — 실거래 strategies.AI2E_SLEEVES_V1 이 전환 때 열린 포지션 관리에만 씀)
// 크기: 종가가 200일(4800봉) 이동평균과 같은 쪽이고 그 선에서 10N 이내 = 강한 신호 → 1N = 슬리브 금액의 1%, 그 밖 = 0.25% (× 레버리지, 슬리브 자산 × 레버리지 ÷ 종가 이하)
// 청산: 손절 진입 종가 ∓ k·N, 목표 ± m·N (봉 안: 손절 먼저). 봉 마감: 진입 뒤 극값이 잠금 가격(± lockAt·N)에 닿으면 손절 = 진입 종가 ± lockStop·N,
//       그 뒤 극값 ∓ trail·N 으로 따라감 (불리하게는 안 옮김). 종가가 새 손절가를 넘었으면 종가 청산. 청산한 봉에는 그 슬리브 재진입 없음.
// 수익 보호 (2026-12-25 개선, ① 1봉 돌파의 약한 신호 거래만): 잠금 전 극값이 진입 종가 ± protectAt·N 에 닿으면 손절 = ± protectStop·N ('수익 보호 청산')
// N = 직전 20봉 True Range 단순평균 (진입 때 고정). EMA 는 직전 1000봉 전 종가에서 시작 → 실거래(strategies.ai2e_*)·비교(compare.sim_ai2e)와 같은 값
const AI2E_SYMBOL = 'ETHUSDT';
const AI2E_COMMON = { interval: '1h', atr: 20, strong: 4800, far: 10, risk: 1, weakRisk: .25, emaWin: 1000 };
const AI2E_SLEEVES = [
	{ name: '1봉 돌파', kind: 'breakout', entry: 1, trend: 960, weekend: true, stop: 4, takeProfit: 12, lockAt: 3, lockStop: 2, trail: 6, protectAt: 2, protectStop: .5, r2: true, weight: 1 / 4 },
	{ name: '켈트너48 띠', kind: 'keltner', level: true, ema: 48, mult: 3.5, trend: 960, weekend: false, stop: 6, takeProfit: 8, lockAt: 4, lockStop: 2, trail: 6, r2: true, weight: 1 / 4 },
	{ name: '켈트너12a 띠', kind: 'keltner', level: true, ema: 12, mult: 2, trend: 480, weekend: false, stop: 2, takeProfit: 12, lockAt: 5, lockStop: 3, trail: 8, r2: true, weight: 1 / 4 },
	{ name: '켈트너12b 띠', kind: 'keltner', level: true, ema: 12, mult: 3.5, trend: 1200, weekend: false, stop: 3, takeProfit: 8, lockAt: 3, lockStop: 1, trail: 8, r2: true, weight: 1 / 4 },
];
const AI2E_R2 = { look: 72, move: .18, days: 7 }; // R2 (strategies.AI2E_R2 와 같은 값)
const AI2E_WARM = Math.max(AI2E_COMMON.strong - 1, AI2E_COMMON.emaWin + 1, AI2E_COMMON.atr + 1);
function ai2eN(rows, i, p = AI2E_COMMON) {
	let tr = 0;
	for (let j = i - p.atr + 1; j <= i; j++) tr += trueRange(rows[j], rows[j - 1]);
	return tr / p.atr;
}
function ai2eEma(rows, i, period, p = AI2E_COMMON) {
	const a = 2 / (period + 1);
	let e = rows[i - p.emaWin].close;
	for (let j = i - p.emaWin + 1; j <= i; j++) e += a * (rows[j].close - e);
	return e;
}
function ai2eR2Hit(rows, j, p = AI2E_R2) { // R2 사건: 봉 j 종가가 직전 72봉(봉 j 제외) 최고가 대비 −18% 이하 또는 최저가 대비 +18% 이상 (strategies.ai2e_r2_hit)
	const k = p.look;
	if (j < k) return false;
	let hi = -Infinity, lo = Infinity;
	for (let x = j - k; x < j; x++) { if (rows[x].high > hi) hi = rows[x].high; if (rows[x].low < lo) lo = rows[x].low; }
	const c = rows[j].close;
	return c / hi - 1 <= -p.move || c / lo - 1 >= p.move;
}
function ai2eR2Blocks(rows, p = AI2E_R2) { // 봉마다 R2 창 안인가 = 가장 최근 사건 봉과의 시각 차 < 7일 (strategies.ai2e_r2_blocks)
	const out = new Array(rows.length);
	let last = null;
	for (let j = 0; j < rows.length; j++) {
		if (ai2eR2Hit(rows, j, p)) last = rows[j].time;
		out[j] = last !== null && rows[j].time - last < p.days * 86400000;
	}
	return out;
}
function ai2eSignal(rows, i, sl, directions, p = AI2E_COMMON, r2 = null) { // r2: ai2eR2Blocks 결과 (null = R2 끔)
	if (i < AI2E_WARM || (sl.weekend && ai2bWeekend(rows[i].time))) return null;
	const N = ai2eN(rows, i, p);
	if (!(N > 0)) return null;
	const c = rows[i].close;
	let up, dn;
	if (sl.kind === 'breakout') {
		up = c > channelAt(rows, i, sl.entry, 'high', true);
		dn = c < channelAt(rows, i, sl.entry, 'low', false);
	} else if (sl.level) { // 1.1 띠: 종가가 띠 밖이면 진입
		const e0 = ai2eEma(rows, i, sl.ema, p);
		up = c > e0 + sl.mult * N;
		dn = c < e0 - sl.mult * N;
	} else {
		const N1 = ai2eN(rows, i - 1, p), c1 = rows[i - 1].close, e0 = ai2eEma(rows, i, sl.ema, p), e1 = ai2eEma(rows, i - 1, sl.ema, p);
		up = c > e0 + sl.mult * N && c1 <= e1 + sl.mult * N1;
		dn = c < e0 - sl.mult * N && c1 >= e1 - sl.mult * N1;
	}
	if (!((up && directions.long) || (dn && directions.short))) return null;
	let total = 0;
	for (let j = i - sl.trend + 1; j <= i; j++) total += rows[j].close;
	const sma = total / sl.trend;
	const side = up && directions.long && c > sma ? 1 : dn && directions.short && c < sma ? -1 : 0;
	if (!side) return null;
	if (side < 0 && sl.r2 && r2 && r2[i]) return null; // R2: 급변동 뒤 7일 새 숏 없음
	let total2 = 0;
	for (let j = i - p.strong + 1; j <= i; j++) total2 += rows[j].close;
	const gap = side * (c - total2 / p.strong), strong = 0 < gap && gap < p.far * N; // 200일선에서 진입 방향으로 떨어진 거리
	const protect = sl.protectAt != null && !strong; // 수익 보호: 약한 신호 거래만 (2026-12-25 개선)
	return { side, N, stop: c - side * sl.stop * N, target: c + side * sl.takeProfit * N, lockAt: c + side * sl.lockAt * N, lockStop: c + side * sl.lockStop * N,
		trail: sl.trail, protectAt: protect ? c + side * sl.protectAt * N : null, protectStop: protect ? c + side * sl.protectStop * N : null,
		strong, risk: strong ? p.risk : p.weakRisk };
}
function ai2eStopReason(side, stop, x) {
	if (x && x.lockStop != null) {
		if (side * (stop - x.lockStop) > 0) return '추적 손절';
		if (side * (stop - x.lockStop) >= 0) return '수익 잠금 청산';
	}
	if (x && x.protectStop != null && side * (stop - x.protectStop) >= 0) return '수익 보호 청산';
	return 'ATR 손절';
}
function ai2eManage(side, stop, x, ext, close) { // 봉 마감 손절 갱신 → { stop, reason(청산이면) }
	let next = stop, locked = side * (stop - x.lockStop) >= 0;
	if (!locked && x.protectAt != null && side * (ext - x.protectAt) >= 0 && side * (x.protectStop - next) > 0) { // 수익 보호 (약한 신호 거래만)
		next = x.protectStop;
		if (side * (close - next) <= 0) return { stop: next, reason: '수익 보호 청산' };
	}
	if (!locked && side * (ext - x.lockAt) >= 0) {
		next = x.lockStop; locked = true;
		if (side * (close - next) <= 0) return { stop: next, reason: '수익 잠금 청산' };
	}
	if (locked && x.trail) {
		const ns = ext - side * x.trail * x.N;
		if (side * (ns - next) > 0) next = ns;
		if (side * (close - next) <= 0) return { stop: next, reason: '추적 손절' };
	}
	return { stop: next, reason: null };
}
function runAi2eSleeve(rows, commissionRate, compound, directions, sl, capital, startIndex = 0, p = AI2E_COMMON, r2 = null) {
	let equity = capital, side = 0, qty = 0, entry = 0, entryFee = 0, entryTime = 0, stop = 0, target = 0, x = null, ext = 0;
	let positionFunding = 0, fundingTotal = 0, lastTime = null;
	const equityCurve = [], trades = [];
	const closeAll = (row, price, reason) => {
		const fee = qty * price * commissionRate, gross = side * (price - entry) * qty;
		equity += gross - fee;
		trades.push({ entryTime, exitTime: row.time, side: side === 1 ? '롱' : '숏', entry, exit: price, qty, reason: `[${sl.name}] ${reason}`,
			pnl: gross - fee - entryFee - positionFunding, funding: positionFunding });
		side = 0; qty = 0; entry = 0; entryFee = 0; stop = 0; positionFunding = 0;
	};
	for (let i = startIndex; i < rows.length; i++) {
		const row = rows[i], held = side, previousTime = lastTime;
		lastTime = row.time;
		if (side) {
			const payment = fundingPayment(side, qty, row.open, previousTime, row.time);
			equity -= payment; positionFunding += payment; fundingTotal += payment;
			const fill = liquidationFill(row, side, entry, qty, equity, stop);
			if (fill != null) { closeAll(row, fill, '강제 청산'); equity = Math.max(0, equity); }
		}
		equityCurve.push({ time: row.time, equity: equity + (side ? side * (row.close - entry) * qty : 0) });
		if (held && !side) continue; // 강제 청산된 봉: 다시 진입하지 않음
		if (side) {
			const s = side;
			if (s * ((s === 1 ? row.low : row.high) - stop) <= 0) { closeAll(row, s === 1 ? Math.min(row.open, stop) : Math.max(row.open, stop), ai2eStopReason(s, stop, x)); continue; }
			if (s * ((s === 1 ? row.high : row.low) - target) >= 0) { closeAll(row, s === 1 ? Math.max(row.open, target) : Math.min(row.open, target), '목표 익절'); continue; }
			ext = s === 1 ? Math.max(ext, row.high) : Math.min(ext, row.low);
			const m = ai2eManage(s, stop, x, ext, row.close);
			stop = m.stop;
			if (m.reason) closeAll(row, row.close, m.reason);
			continue;
		}
		if (equity <= 0) continue;
		const sig = ai2eSignal(rows, i, sl, directions, p, r2);
		if (!sig) continue;
		const base = compound ? Math.max(0, equity) : capital;
		const size = Math.min(base * sig.risk / 100 / sig.N * LEVERAGE, Math.max(0, equity) * LEVERAGE / row.close);
		if (!(size > 0) || !isFinite(size)) continue;
		side = sig.side; qty = size; entry = row.close; entryTime = row.time;
		entryFee = qty * entry * commissionRate; equity -= entryFee;
		stop = sig.stop; target = sig.target; ext = row.close;
		x = { lockAt: sig.lockAt, lockStop: sig.lockStop, trail: sig.trail, N: sig.N, protectAt: sig.protectAt, protectStop: sig.protectStop };
	}
	if (side) closeAll(rows[rows.length - 1], rows[rows.length - 1].close, '기간 종료');
	return { initial: capital, finalEquity: equity, equityCurve, trades, fundingTotal };
}
function runAi2e(rows, commissionRate, compound, directions, startIndex = 0) {
	const r2 = ai2eR2Blocks(rows); // R2 창 — 한 번만 계산 (실거래 compare.sim_ai2e 와 같음)
	const sleeves = AI2E_SLEEVES.map(sl => ({ sl, result: runAi2eSleeve(rows, commissionRate, compound, directions, sl, INITIAL_EQUITY * sl.weight, startIndex, AI2E_COMMON, r2) }));
	const first = sleeves[0].result.equityCurve;
	const equityCurve = first.map((point, k) => ({ time: point.time, equity: sleeves.reduce((sum, { result }) => sum + result.equityCurve[k].equity, 0) }));
	const trades = sleeves.flatMap(({ result }) => result.trades).sort((a, b) => a.exitTime - b.exitTime || a.entryTime - b.entryTime);
	return { initial: INITIAL_EQUITY, finalEquity: sleeves.reduce((sum, { result }) => sum + result.finalEquity, 0), equityCurve, trades,
		fundingTotal: sleeves.reduce((sum, { result }) => sum + result.fundingTotal, 0),
		sleeves: sleeves.map(({ sl, result }) => ({ name: sl.name, stats: runStats(result) })) }; // 슬리브 금액(initial = 투자 금액 × 1/4) 대비
}

// AI전략(XAG_8중 세션): 은(XAGUSDT) 1시간봉 7년(2019-12 ~ 2026-12) 연구 — 투자 금액을 비중대로 나눈 슬리브 8개가 독립 거래 (모든 시각 UTC)
// 비중 개정 2026-12-29: 변동성 균형 + 뉴욕장 되돌림 상한 15% (이전 5/5/5/7/15/22/13/28%) — strategies.py XAG_SLEEVES 와 같은 값
// 은은 하루 중 시간대마다 성격이 다르다: 아시아 시간 큰 움직임은 이어지고(모멘텀), 런던 시간 전일 고저 돌파는 이어지며,
// 뉴욕장 후반~마감(17~23시)에 크게 움직인 만큼은 자정 전후에 되돌아간다(되돌림). 여기에 느린 추세 3개를 섞어 서로 다른 날 수익을 낸다.
// kind: kc 켈트너 돌파 · dc 채널 돌파 · pd 06~12시 전 평일 고저 첫 돌파 · am 07시 아시아 구간 모멘텀 · ov 되돌림 (금요일 밤 제외)
// 공통: 토·일(UTC) 봉에서는 진입하지 않음 · N = 봉 i 까지 평일 봉 20개 True Range 평균(주말 봉 건너뜀) · trend > 0 이면 종가가 그 봉 수 이동평균과 같은 쪽만
// 청산: 손절 진입 종가 ∓ stop·N, 목표 ± takeProfit·N (0 = 없음, 봉 안: 손절 먼저). 봉 마감: 잠금 전 stale 시간이 지나면 종가 청산,
//       극값이 ± lockAt·N 에 닿으면 손절 = ± lockStop·N 으로 잠그고 그 뒤 극값 ∓ trail·N 으로 따라감. 청산한 봉에는 그 슬리브 재진입 없음.
// 크기: 1N = 슬리브 금액의 risk% × 레버리지 (슬리브 자산 × 레버리지 ÷ 종가 이하) → 실거래(strategies.xag_*)·비교(compare.sim_xag)와 같은 값
const XAG_SYMBOL = 'XAGUSDT';
/* 전략 이름 (2026-12-30): '[종목]_버전_이름' — 실거래기(TEST_2_REAL) static/app.js STRATEGY_META · strategies.STRATEGY_VERSIONS 와 같은 이름 · 버전.
 * 전략 규칙을 고치면 세 곳 모두 버전을 1.1 · 1.2 … 로 올림 */
const STRATEGY_NAMES = {
	ai2k: ['KORU', '1.0', '서울세션스위칭'],
	ai2v3: ['SOXL', '1.0', 'SOXL_V2 2칸 + AI1 2칸'],
	ai2b: ['BTC', '1.0', '50일선 추세돌파'],
	ai2e: ['ETH', '1.1', '4중 추세돌파'],
	aixag: ['XAG', '1.1', '8중 세션'],
	ai3alt: ['알트코인', '1.0', '급등 반전 · 롱숏 · 최대 {slots}종목'],
};
const sName = (s, slots) => { const m = STRATEGY_NAMES[s]; return m ? `[${m[0]}]_${m[1]}_${m[2].replace('{slots}', slots || 5)}` : s; };
const XAG_COMMON = { interval: '1h', atr: 20, emaWin: 1000 };
const XAG_SLEEVES = [
	{ name: '추세 켈트너168', kind: 'kc', ema: 168, mult: 3, trend: 0, stop: 5, takeProfit: 20, lockAt: 5, lockStop: 1, trail: 8, stale: 0, risk: .35, minVol: 0, weight: .06 },
	{ name: '추세 72봉 돌파', kind: 'dc', entry: 72, trend: 480, stop: 5, takeProfit: 30, lockAt: 4, lockStop: 2, trail: 8, stale: 0, risk: .35, minVol: 0, weight: .06 },
	{ name: '추세 48봉 돌파', kind: 'dc', entry: 48, trend: 0, stop: 5, takeProfit: 30, lockAt: 4, lockStop: 2, trail: 8, stale: 0, risk: .35, minVol: 0, weight: .06 },
	{ name: '런던 전일고저 돌파', kind: 'pd', from: 6, to: 12, trend: 240, stop: 4, takeProfit: 0, lockAt: 0, lockStop: 0, trail: 0, stale: 24, risk: 1, minVol: 0, weight: .04 },
	{ name: '아시아 모멘텀', kind: 'am', at: 7, k: 2, trend: 480, stop: 2, takeProfit: 2, lockAt: 0, lockStop: 0, trail: 0, stale: 12, risk: 1, minVol: .35, weight: .12 },
	{ name: '개장 되돌림 1시간', kind: 'ov', at: 23, win: 7, k: 1.5, trend: 0, stop: 2, takeProfit: 0, lockAt: 0, lockStop: 0, trail: 0, stale: 1, risk: 1, minVol: .45, weight: .35 },
	{ name: '개장 되돌림 12시간', kind: 'ov', at: 23, win: 4, k: 1, trend: 0, stop: 2, takeProfit: 2, lockAt: 0, lockStop: 0, trail: 0, stale: 12, risk: 1, minVol: .4, weight: .16 },
	{ name: '뉴욕장 되돌림', kind: 'ov', at: 22, win: 9, k: 2, trend: 480, stop: 5, takeProfit: 1, lockAt: 0, lockStop: 0, trail: 0, stale: 12, risk: 1, minVol: 0, weight: .15 },
];
const XAG_WARM = Math.max(XAG_COMMON.emaWin + 1, 480 + 1, 72 + 1);
// [XAG]_1.1 (2027-01-01): 추세 칸 3개(kc · dc)만 — 7년 연구 5배 · OFF +288% → +239%, MDD 투자 금액 대비 −18.3 → −12.1% (잔고 대비 −8.0 → −5.8%)
//  겹침 줄이기: 추세 칸이 진입할 때 다른 추세 칸이 같은 방향 포지션을 n개 들고 있으면 위험% × XAG_OVERLAP[min(n, 2)] (첫 번째 1 · 두 번째부터 0.5)
//   봉마다 모든 칸의 청산 · 손절 갱신을 먼저 하고 칸 순서대로 진입 (같은 봉에 앞 칸이 먼저 진입했으면 그것도 셈)
//  분할 익절: 진입 종가 ± 3N 에 닿으면 그때 수량의 1/3 을 팔고 나머지는 그대로 (봉 안: 손절 먼저 → 분할 → 전량 목표) — strategies.py XAG_OVERLAP · XAG_PART 와 같은 값
const XAG_TREND_KINDS = ['kc', 'dc'];
const XAG_OVERLAP = [1, .5, .5];
const XAG_PART = { at: 3, frac: 1 / 3, minNotional: 5 }; // 1/3 × 분할 가격 < 5 USDT(바이낸스 최소 주문 금액)면 분할 없이 그대로
const xagOverlapFac = n => XAG_OVERLAP[Math.min(n, XAG_OVERLAP.length - 1)];
const XAG_BN_START = 1767780000000; // 바이낸스 XAGUSDT 첫 1시간봉 (2026-01-07 10:00 UTC) — 그 전은 xag_hist.js (histdata 현물 1시간봉)
const XAG_FUND_MEAN = .0000813;     // 바이낸스 이전 구간 펀딩 가정: 4시간마다 +0.00813% (2026 바이낸스 실제 평균, 연구와 같음)
const xagDay = t => Math.floor(t / 86400000);
const xagWeekday = t => (Math.floor(t / 86400000) + 3) % 7; // 월=0 … 일=6 (UTC)
const xagHour = t => Math.floor(t / 3600000) % 24;
function xagN(rows, i, p = XAG_COMMON) { // 평일 봉 20개 TR 평균 (가까운 봉부터 더함)
	let tot = 0, k = 0, j = i;
	while (k < p.atr && j >= 1) {
		if (xagWeekday(rows[j].time) < 5) { tot += trueRange(rows[j], rows[j - 1]); k++; }
		j--;
	}
	return k === p.atr ? tot / p.atr : 0;
}
function xagSma(rows, i, n) {
	let tot = 0;
	for (let j = i - n + 1; j <= i; j++) tot += rows[j].close;
	return tot / n;
}
function xagEma(rows, i, period, p = XAG_COMMON) {
	const a = 2 / (period + 1);
	let e = rows[i - p.emaWin].close;
	for (let j = i - p.emaWin + 1; j <= i; j++) e += a * (rows[j].close - e);
	return e;
}
function xagPrevWeekdayRange(rows, i) { // 봉 i 의 UTC 날 바로 전 평일의 고가·저가 (그 날 봉이 앞에서 잘렸으면 null)
	const d = xagDay(rows[i].time);
	let j = i;
	while (j >= 0 && xagDay(rows[j].time) === d) j--;
	while (j >= 0 && xagWeekday(rows[j].time) >= 5) j--;
	if (j < 0) return null;
	const pd = xagDay(rows[j].time);
	let hi = -1e300, lo = 1e300;
	while (j >= 0 && xagDay(rows[j].time) === pd) { hi = Math.max(hi, rows[j].high); lo = Math.min(lo, rows[j].low); j--; }
	return j < 0 ? null : { hi, lo };
}
function xagFirstToday(rows, i, cond) { // 오늘(UTC) 봉 가운데 봉 i 가 cond 를 처음 만족하는가
	const d = xagDay(rows[i].time);
	for (let j = i - 1; j >= 0 && xagDay(rows[j].time) === d; j--) if (cond(rows[j])) return false;
	return true;
}
function xagSignal(rows, i, sl, directions) {
	if (i < XAG_WARM) return null;
	const r = rows[i], t = r.time, c = r.close, hr = xagHour(t), wd = xagWeekday(t), k = sl.kind;
	if (wd >= 5) return null; // 토·일 봉 진입 없음
	if (k === 'pd' && !(sl.from <= hr && hr < sl.to)) return null;
	if (k === 'am' && hr !== sl.at) return null;
	if (k === 'ov' && (hr !== sl.at || wd === 4)) return null; // 되돌림: 금요일 밤 제외
	const N = xagN(rows, i);
	if (!(N > 0)) return null;
	if (sl.minVol && N / c * 100 < sl.minVol) return null;
	let up = false, dn = false;
	if (k === 'kc') {
		const N1 = xagN(rows, i - 1), c1 = rows[i - 1].close, e0 = xagEma(rows, i, sl.ema), e1 = xagEma(rows, i - 1, sl.ema);
		up = c > e0 + sl.mult * N && c1 <= e1 + sl.mult * N1;
		dn = c < e0 - sl.mult * N && c1 >= e1 - sl.mult * N1;
	} else if (k === 'dc') {
		let hi = -1e300, lo = 1e300;
		for (let j = i - sl.entry; j < i; j++) { hi = Math.max(hi, rows[j].high); lo = Math.min(lo, rows[j].low); }
		up = c > hi; dn = c < lo;
	} else if (k === 'pd') {
		const rg = xagPrevWeekdayRange(rows, i);
		if (!rg) return null;
		up = c > rg.hi && xagFirstToday(rows, i, x => x.close > rg.hi);
		dn = c < rg.lo && xagFirstToday(rows, i, x => x.close < rg.lo);
	} else if (k === 'am') {
		const j0 = i - hr; // 오늘 0시 봉
		if (j0 < 0 || xagDay(rows[j0].time) !== xagDay(t) || xagHour(rows[j0].time) !== 0) return null;
		const move = rows[i - 1].close - rows[j0].open; // 0시 시가 → 직전 봉 종가 (아시아 구간)
		up = move > sl.k * N; dn = move < -sl.k * N;
	} else if (k === 'ov') {
		const move = c - rows[i - sl.win].close;
		up = move < -sl.k * N; dn = move > sl.k * N; // 내렸으면 롱 · 올랐으면 숏 (되돌림)
	}
	if (sl.trend) {
		const sma = xagSma(rows, i, sl.trend);
		up = up && c > sma; dn = dn && c < sma;
	}
	const side = up && directions.long ? 1 : dn && directions.short ? -1 : 0;
	if (!side) return null;
	return { side, N, stop: c - side * sl.stop * N, target: sl.takeProfit ? c + side * sl.takeProfit * N : null,
		lockAt: sl.lockAt ? c + side * sl.lockAt * N : null, lockStop: sl.lockAt ? c + side * sl.lockStop * N : null,
		trail: sl.trail, stale: sl.stale, risk: sl.risk };
}
function xagManage(side, stop, x, ext, close, barTime, entryBarTime) { // 봉 마감 관리 → { stop, reason(청산이면) }
	let next = stop, locked = x.lockStop != null && side * (stop - x.lockStop) >= 0;
	if (!locked) {
		if (x.stale && barTime - entryBarTime >= x.stale * HOUR) return { stop: next, reason: '시간 청산' };
		if (x.lockAt != null && side * (ext - x.lockAt) >= 0) {
			next = x.lockStop; locked = true;
			if (side * (close - next) <= 0) return { stop: next, reason: '수익 잠금 청산' };
		}
	}
	if (locked && x.trail) {
		const ns = ext - side * x.trail * x.N;
		if (side * (ns - next) > 0) next = ns;
		if (side * (close - next) <= 0) return { stop: next, reason: '추적 손절' };
	}
	return { stop: next, reason: null };
}
// 슬리브 하나의 상태 (투자 금액 × 비중) — 봉마다 xagSleeveBar(청산) → xagSleeveEnter(진입) 순서로 runXag 가 부름
function xagSleeve(sl, capital) {
	return { sl, capital, equity: capital, side: 0, qty: 0, initialQty: 0, entry: 0, entryFee: 0, entryTime: 0, stop: 0, target: null, x: null, ext: 0,
		part: null, partDone: false, realized: 0, positionFunding: 0, fundingTotal: 0, lastTime: null, equityCurve: [], trades: [],
		trend: XAG_TREND_KINDS.includes(sl.kind) };
}
function xagClose(k, row, price, reason, commissionRate) {
	const fee = k.qty * price * commissionRate, gross = k.side * (price - k.entry) * k.qty;
	k.equity += gross - fee;
	k.trades.push({ entryTime: k.entryTime, exitTime: row.time, side: k.side === 1 ? '롱' : '숏', entry: k.entry, exit: price, qty: k.initialQty,
		reason: `[${k.sl.name}] ${reason}${k.partDone ? ' (1/3 익절 후)' : ''}`, pnl: k.realized + gross - fee - k.entryFee - k.positionFunding, funding: k.positionFunding });
	k.side = 0; k.qty = 0; k.entry = 0; k.entryFee = 0; k.stop = 0; k.target = null; k.positionFunding = 0; k.realized = 0; k.partDone = false;
}
// 봉 i 의 (1) 단계: 펀딩 · 강제 청산 → 손절 → 분할 익절 → 목표 → 봉 마감 관리. 이 봉을 빈 채로 시작했으면 true (그 칸만 이 봉에 진입 판단)
function xagSleeveBar(k, row, commissionRate) {
	const held = k.side, previousTime = k.lastTime;
	k.lastTime = row.time;
	if (k.side) {
		const payment = fundingPayment(k.side, k.qty, row.open, previousTime, row.time);
		k.equity -= payment; k.positionFunding += payment; k.fundingTotal += payment;
		const fill = liquidationFill(row, k.side, k.entry, k.qty, k.equity, k.stop);
		if (fill != null) { xagClose(k, row, fill, '강제 청산', commissionRate); k.equity = Math.max(0, k.equity); }
	}
	k.equityCurve.push({ time: row.time, equity: k.equity + (k.side ? k.side * (row.close - k.entry) * k.qty : 0) });
	if (!held) return true;
	if (!k.side) return false; // 강제 청산된 봉: 다시 진입하지 않음
	const s = k.side;
	if (s * ((s === 1 ? row.low : row.high) - k.stop) <= 0) { xagClose(k, row, s === 1 ? Math.min(row.open, k.stop) : Math.max(row.open, k.stop), ai2eStopReason(s, k.stop, k.x), commissionRate); return false; }
	if (k.part != null && !k.partDone && s * ((s === 1 ? row.high : row.low) - k.part) >= 0 && k.qty * XAG_PART.frac * k.part < XAG_PART.minNotional) k.part = null;
	else if (k.part != null && !k.partDone && s * ((s === 1 ? row.high : row.low) - k.part) >= 0) { // [XAG]_1.1 3N 1/3 분할 익절 (손절 그대로)
		const price = s === 1 ? Math.max(row.open, k.part) : Math.min(row.open, k.part);
		const part = k.qty * XAG_PART.frac, fee = part * price * commissionRate, gross = s * (price - k.entry) * part, share = k.entryFee * XAG_PART.frac;
		k.equity += gross - fee; k.realized += gross - fee - share; k.entryFee -= share; k.qty -= part; k.partDone = true;
	}
	if (k.target != null && s * ((s === 1 ? row.high : row.low) - k.target) >= 0) { xagClose(k, row, s === 1 ? Math.max(row.open, k.target) : Math.min(row.open, k.target), '목표 익절', commissionRate); return false; }
	k.ext = s === 1 ? Math.max(k.ext, row.high) : Math.min(k.ext, row.low);
	const m = xagManage(s, k.stop, k.x, k.ext, row.close, row.time, k.entryTime);
	k.stop = m.stop;
	if (m.reason) xagClose(k, row, row.close, m.reason, commissionRate);
	return false;
}
// 봉 i 의 (2) 단계: 진입 — 추세 칸은 같은 방향 다른 추세 칸 수만큼 위험% 를 줄이고 분할 익절 가격을 정함
function xagSleeveEnter(k, all, rows, i, commissionRate, compound, directions) {
	if (k.equity <= 0) return;
	const row = rows[i], sig = xagSignal(rows, i, k.sl, directions);
	if (!sig) return;
	let risk = sig.risk, part = null;
	if (k.trend) {
		const n = all.filter(o => o !== k && o.trend && o.side === sig.side).length;
		risk = sig.risk * xagOverlapFac(n);
		part = row.close + sig.side * XAG_PART.at * sig.N;
	}
	const base = compound ? Math.max(0, k.equity) : k.capital;
	const size = Math.min(base * risk / 100 / sig.N * LEVERAGE, Math.max(0, k.equity) * LEVERAGE / row.close);
	if (!(size > 0) || !isFinite(size)) return;
	k.side = sig.side; k.qty = size; k.initialQty = size; k.entry = row.close; k.entryTime = row.time;
	k.entryFee = k.qty * k.entry * commissionRate; k.equity -= k.entryFee; k.realized = 0; k.partDone = false; k.part = part;
	k.stop = sig.stop; k.target = sig.target; k.ext = row.close;
	k.x = { lockAt: sig.lockAt, lockStop: sig.lockStop, trail: sig.trail, N: sig.N, stale: sig.stale };
}
function runXag(rows, commissionRate, compound, directions, startIndex = 0) {
	const K = XAG_SLEEVES.map(sl => xagSleeve(sl, INITIAL_EQUITY * sl.weight));
	for (let i = startIndex; i < rows.length; i++) {
		const free = [];
		for (const k of K) if (xagSleeveBar(k, rows[i], commissionRate)) free.push(k);
		for (const k of free) xagSleeveEnter(k, K, rows, i, commissionRate, compound, directions);
	}
	const last = rows[rows.length - 1];
	for (const k of K) if (k.side) xagClose(k, last, last.close, '기간 종료', commissionRate);
	const sleeves = K.map(k => ({ sl: k.sl, result: { initial: k.capital, finalEquity: k.equity, equityCurve: k.equityCurve, trades: k.trades, fundingTotal: k.fundingTotal } }));
	const first = sleeves[0].result.equityCurve;
	const equityCurve = first.map((point, j) => ({ time: point.time, equity: sleeves.reduce((sum, { result }) => sum + result.equityCurve[j].equity, 0) }));
	const trades = sleeves.flatMap(({ result }) => result.trades).sort((a, b) => a.exitTime - b.exitTime || a.entryTime - b.entryTime);
	return { initial: INITIAL_EQUITY, finalEquity: sleeves.reduce((sum, { result }) => sum + result.finalEquity, 0), equityCurve, trades,
		fundingTotal: sleeves.reduce((sum, { result }) => sum + result.fundingTotal, 0),
		sleeves: sleeves.map(({ sl, result }) => ({ name: sl.name, weight: sl.weight, stats: runStats(result) })) }; // 슬리브 금액(투자 금액 × 비중) 대비
}
// 연도별(UTC) 수익 · 그해 MDD · 거래 수 (복리 OFF: 투자 금액 대비 · ON: 그해 시작 자산 대비, MDD 는 그해 시작 자산부터 잰 최고점 대비)
function xagYearly(result, compound) {
	const out = [], curve = result.equityCurve;
	let k = 0, startEquity = result.initial;
	while (k < curve.length) {
		const year = new Date(curve[k].time).getUTCFullYear();
		let peak = startEquity, mdd = 0, last = startEquity;
		for (; k < curve.length && new Date(curve[k].time).getUTCFullYear() === year; k++) {
			last = curve[k].equity; peak = Math.max(peak, last);
			if (peak > 0) mdd = Math.min(mdd, (last - peak) / peak * 100);
		}
		const trades = result.trades.filter(trade => new Date(trade.exitTime).getUTCFullYear() === year).length;
		out.push({ year, ret: (last - startEquity) / (compound ? startEquity : result.initial) * 100, mdd, trades });
		startEquity = last;
	}
	return out;
}
// 은 이력(xag_hist.js, 바이낸스 상장 전 histdata 1시간봉)을 처음 필요할 때 한 번만 불러옴 → [{time, open, high, low, close, volume: 0}]
let XAG_HIST_ROWS = null;
function decodeXagHist(h) {
	const out = new Array(h.n), d = h.d;
	let prevClose = h.first;
	for (let i = 0; i < h.n; i++) {
		const base = i ? prevClose : h.first, o = base + d[4 * i], hi = base + d[4 * i + 1], lo = base + d[4 * i + 2], c = base + d[4 * i + 3];
		out[i] = { time: h.start + i * h.step, open: o / h.scale, high: hi / h.scale, low: lo / h.scale, close: c / h.scale, volume: 0 };
		prevClose = c;
	}
	return out;
}
async function loadXagHistory() {
	if (XAG_HIST_ROWS) return XAG_HIST_ROWS;
	if (!(typeof window !== 'undefined' && window.XAG_HIST)) {
		await new Promise((resolve, reject) => {
			const script = document.createElement('script');
			script.src = 'xag_hist.js';
			script.onload = resolve;
			script.onerror = () => reject(new Error('은 이력 파일(xag_hist.js)을 불러오지 못했습니다.'));
			document.head.appendChild(script);
		});
	}
	if (!window.XAG_HIST) throw new Error('은 이력 파일(xag_hist.js) 형식이 올바르지 않습니다.');
	XAG_HIST_ROWS = decodeXagHist(window.XAG_HIST);
	return XAG_HIST_ROWS;
}
// XAGUSDT 1시간봉: 2026-01-07 10:00 UTC 전은 은 현물 이력, 그 뒤는 바이낸스 선물 캔들 → { rows, histBars, histNote }
async function fetchXagRows(start, end) {
	const startMs = start.getTime(), endMs = end.getTime();
	let hist = [], histNote = '';
	if (startMs < XAG_BN_START) {
		try { hist = (await loadXagHistory()).filter(row => row.time >= startMs && row.time < XAG_BN_START && row.time < endMs); }
		catch (error) { histNote = `⚠ ${error.message} 바이낸스 상장(2026-01-07) 뒤 구간만 계산했습니다. `; }
	}
	const live = endMs > XAG_BN_START ? await fetchKlines(XAG_SYMBOL, '1h', new Date(Math.max(startMs, XAG_BN_START)), end) : [];
	const firstLive = live.length ? live[0].time : Infinity;
	return { rows: hist.filter(row => row.time < firstLive).concat(live), histBars: hist.length, histNote };
}
// 펀딩: 실제 펀딩비 앞(바이낸스 상장 전) 구간은 4시간마다 XAG_FUND_MEAN 가정 (연구와 같음)
function xagFundingEvents(events, firstTime, lastTime) {
	const realFrom = events && events.length ? Math.min(...events.map(event => event.time)) : Infinity, out = [];
	for (let t = Math.ceil(firstTime / (4 * HOUR)) * 4 * HOUR; t < Math.min(realFrom, lastTime + 1); t += 4 * HOUR) out.push({ time: t, rate: XAG_FUND_MEAN });
	return out.concat(events || []);
}

// 터틀전략2: 터틀전략1의 개선판 (고정 규칙, 파라미터 최적화 없음)
// 1) EMA200 추세 필터: 롱은 EMA200 위, 숏은 아래에서만 진입
// 2) 55봉 돌파 진입 / 20봉 채널 청산 (원조 터틀 시스템 2)
// 3) 초기 손절 2N, 위험 1% 사이징 (N = 진입 시점 ATR20)
// 4) +1.5N 도달 시 1/3 분할 익절 → 남은 물량 손절을 진입가 -0.3N 으로 상향 (포지션 전체는 수익 확정)
// 거래 내역은 포지션 1건 = 1거래로 기록하므로 승률이 부풀려지지 않는다.
const TURTLE2_PARAMS = { entry: 55, exit: 20, ema: 200, stop: 2, risk: 1, takeProfit: 1.5, takeFraction: 1/3, lockStop: .3, volumeRatio: 0 };
function volumeAverage(rows, length = 20) {
	const out = new Array(rows.length).fill(0);
	let sum = 0;
	for (let i = 0; i < rows.length; i++) { sum += rows[i].volume; if (i >= length) sum -= rows[i - length].volume; if (i >= length - 1) out[i] = sum / length; }
	return out;
}
function runTurtle2(rows, commissionRate, compound, directions, params = TURTLE2_PARAMS) {
	const p = params, atr = atrSeries(rows), ema = emaSeries(rows, p.ema), avgVolume = p.volumeRatio ? volumeAverage(rows) : null;
	const upperEntry = priorChannel(rows, p.entry, 'high', true), lowerEntry = priorChannel(rows, p.entry, 'low', false);
	const upperExit = priorChannel(rows, p.exit, 'high', true), lowerExit = priorChannel(rows, p.exit, 'low', false);
	let equity = INITIAL_EQUITY, side = 0, qty = 0, initialQty = 0, entry = 0, entryTime = 0, entryFee = 0, stop = 0, N = 0, realized = 0, partialDone = false, positionFunding = 0, fundingTotal = 0;
	const equityCurve = [], trades = [];
	const closeAll = (row, price, reason) => {
		const fee = qty * price * commissionRate, gross = side === 1 ? (price - entry) * qty : (entry - price) * qty;
		equity += gross - fee;
		trades.push({ entryTime, exitTime: row.time, side: side === 1 ? '롱' : '숏', entry, exit: price, qty: initialQty,
			reason: partialDone ? `${reason} (1/3 익절 후)` : reason, pnl: realized + gross - fee - entryFee - positionFunding, funding: positionFunding });
		side = 0; qty = 0; entryFee = 0; realized = 0; partialDone = false; positionFunding = 0;
	};
	const takePartial = price => {
		const part = qty * p.takeFraction, fee = part * price * commissionRate, gross = side === 1 ? (price - entry) * part : (entry - price) * part;
		const feeShare = entryFee * p.takeFraction;
		equity += gross - fee; realized += gross - fee - feeShare; entryFee -= feeShare; qty -= part; partialDone = true;
		stop = side === 1 ? Math.max(stop, entry - N * p.lockStop) : Math.min(stop, entry + N * p.lockStop);
	};
	const warmup = Math.max(p.entry, p.ema) + 1;
	for (let i = 0; i < rows.length; i++) {
		const row = rows[i];
		if (side && i > 0) {
			const payment = fundingPayment(side, qty, row.open, rows[i - 1].time, row.time);
			equity -= payment; positionFunding += payment; fundingTotal += payment;
		}
		if (side) {
			const fill = liquidationFill(row, side, entry, qty, equity, stop);
			if (fill != null) { closeAll(row, fill, '강제 청산'); equity = Math.max(0, equity); }
		}
		equityCurve.push({ time: row.time, equity: equity + (side === 1 ? (row.close - entry) * qty : side === -1 ? (entry - row.close) * qty : 0) });
		if (i < warmup || !atr[i]) continue;
		if (side === 1) {
			if (row.low <= stop) { closeAll(row, Math.min(row.open, stop), partialDone ? '보호 손절' : 'ATR 손절'); continue; }
			if (!partialDone && row.high >= entry + N * p.takeProfit) takePartial(Math.max(row.open, entry + N * p.takeProfit));
			if (row.close < lowerExit[i]) { closeAll(row, row.close, `${p.exit}봉 채널 청산`); continue; }
		} else if (side === -1) {
			if (row.high >= stop) { closeAll(row, Math.max(row.open, stop), partialDone ? '보호 손절' : 'ATR 손절'); continue; }
			if (!partialDone && row.low <= entry - N * p.takeProfit) takePartial(Math.min(row.open, entry - N * p.takeProfit));
			if (row.close > upperExit[i]) { closeAll(row, row.close, `${p.exit}봉 채널 청산`); continue; }
		}
		if (side) continue;
		if (avgVolume && row.volume < avgVolume[i] * p.volumeRatio) continue;
		const long = directions.long && row.close > upperEntry[i] && row.close > ema[i];
		const short = directions.short && row.close < lowerEntry[i] && row.close < ema[i];
		if (!long && !short) continue;
		const s = long ? 1 : -1, risk = atr[i] * p.stop;
		const size = Math.min(sizingCapital(equity, compound) * p.risk / 100 / risk * LEVERAGE, Math.max(0, equity) * LEVERAGE / row.close);
		if (size <= 0) continue;
		side = s; qty = initialQty = size; entry = row.close; entryTime = row.time; N = atr[i];
		entryFee = size * row.close * commissionRate; equity -= entryFee;
		stop = s === 1 ? entry - risk : entry + risk;
	}
	if (side) closeAll(rows[rows.length - 1], rows[rows.length - 1].close, '기간 종료');
	return { initial: INITIAL_EQUITY, finalEquity: equity, equityCurve, trades, fundingTotal };
}

// 터틀전략3: SOXLBUSDT 1시간봉 전용으로 터틀전략1을 최적화한 고정 파라미터
// 탐색: SOXLB 1h 2026-07-07~2026-12-11 (3,768봉), 앞 70% 학습 / 뒤 30% 검증, 랜덤 3만 + 전수 3.4만 조합
// 선택: 학습·검증·전체에서 모두 일관되게 좋은 값 (요소별 평균) + 이웃 설정 전부 검증 구간 수익 확인
// 채택: 15봉 돌파 / 10봉 청산, 손절 2N, EMA100 추세 필터, 거래량 20봉 평균 이상, +1.5N 1/3 익절 후 손절 진입가-0.3N
// 미채택(효과 없음/악화): RSI 필터, ADX 필터, 미국장 시간 제한, 주말 제외, 추적손절, 시간손절
const TURTLE3_SYMBOL = 'SOXLBUSDT';
const TURTLE3_PARAMS = { entry: 15, exit: 10, ema: 100, stop: 2, risk: 1, takeProfit: 1.5, takeFraction: 1/3, lockStop: .3, volumeRatio: 1 };
function runTurtle3(rows, commissionRate, compound, directions) {
	return runTurtle2(rows, commissionRate, compound, directions, TURTLE3_PARAMS);
}

// ===== AI전략1: SOXLB 1시간봉 전용, 슈퍼트렌드 + MACD 2개 슬리브 포트폴리오 (터틀 미사용) =====
// 연구: SOXLB 1h 2026-07-07~12-11, 비터틀 6개 계열(RSI 눌림목·볼린저·슈퍼트렌드·MACD·EMA크로스·미국장 개장) 약 9만 조합 탐색,
//       앞 70% 학습 / 뒤 30% 검증. 평균회귀 계열은 SOXLB에서 손실 → 추세 계열 2개(슈퍼트렌드, MACD)만 채택.
// 구성: 자본을 50:50 으로 나눈 두 개의 독립 슬리브. 각 슬리브 위험 1.5% (= 전체 자본의 0.75%).
// 공통 청산: 손절 k×ATR14 → +1.5N 에서 1/3 분할익절 → 남은 물량 손절을 진입가-0.3N 으로 상향 → 최대 48봉 보유 후 종가 청산.
const AI1_SYMBOL = 'SOXLBUSDT';
const AI1_SLEEVES = [
	{ name: '슈퍼트렌드', kind: 'supertrend', period: 10, multiplier: 3, ema: 100, stop: 1, weight: .5, risk: 1.5, takeProfit: 1.5, takeFraction: 1/3, lockStop: .3, maxHold: 48 },
	{ name: 'MACD', kind: 'macd', fast: 12, slow: 26, signal: 9, ema: 0, stop: 2, weight: .5, risk: 1.5, takeProfit: 1.5, takeFraction: 1/3, lockStop: .3, maxHold: 48 },
];
function supertrendDirection(rows, period, multiplier) {
	const atr = atrSeries(rows, period), dir = new Array(rows.length).fill(1);
	let upper = 0, lower = 0;
	for (let i = 1; i < rows.length; i++) {
		const mid = (rows[i].high + rows[i].low) / 2, basicLower = mid - multiplier * atr[i], basicUpper = mid + multiplier * atr[i];
		lower = rows[i - 1].close > lower ? Math.max(basicLower, lower) : basicLower;
		upper = rows[i - 1].close < upper ? Math.min(basicUpper, upper) : basicUpper;
		dir[i] = dir[i - 1] === 1 ? (rows[i].close < lower ? -1 : 1) : (rows[i].close > upper ? 1 : -1);
	}
	return dir;
}
function emaOfValues(values, period) {
	const out = new Array(values.length);
	for (let i = 0; i < values.length; i++) out[i] = i ? out[i - 1] + 2 / (period + 1) * (values[i] - out[i - 1]) : values[i];
	return out;
}
// 진입 신호 배열(+1 롱 / -1 숏 / 0)과 지표 준비 기간을 만든다
function ai1Signals(rows, sleeve) {
	const signals = new Array(rows.length).fill(0), ema = sleeve.ema ? emaSeries(rows, sleeve.ema) : null;
	if (sleeve.kind === 'supertrend') {
		const dir = supertrendDirection(rows, sleeve.period, sleeve.multiplier);
		for (let i = 1; i < rows.length; i++) {
			if (dir[i] === dir[i - 1]) continue;
			if (dir[i] === 1 && (!ema || rows[i].close > ema[i])) signals[i] = 1;
			if (dir[i] === -1 && (!ema || rows[i].close < ema[i])) signals[i] = -1;
		}
		return { signals: ai1EntryFilter(rows, sleeve, signals), warmup: Math.max(sleeve.ema, 60) };
	}
	const closes = rows.map(row => row.close), fast = emaOfValues(closes, sleeve.fast), slow = emaOfValues(closes, sleeve.slow);
	const line = fast.map((value, i) => value - slow[i]), signalLine = emaOfValues(line, sleeve.signal);
	for (let i = 1; i < rows.length; i++) {
		const up = line[i - 1] <= signalLine[i - 1] && line[i] > signalLine[i], down = line[i - 1] >= signalLine[i - 1] && line[i] < signalLine[i];
		if (up && (!ema || rows[i].close > ema[i])) signals[i] = 1;
		else if (down && (!ema || rows[i].close < ema[i])) signals[i] = -1;
	}
	return { signals: ai1EntryFilter(rows, sleeve, signals), warmup: Math.max(sleeve.ema, sleeve.slow * 3, 60) };
}
// AI전략2 V3 의 AI1 칸 진입 조건 (sleeve 에 trendSma · boxBars 가 있을 때만, AI전략1 은 그대로) — 실거래 strategies.ai1_entry_filter 와 같음
// trendSma: 종가가 trendSma 봉 단순이동평균(이 봉 포함)보다 위면 롱 신호만 · 아래면 숏 신호만 / boxBars · boxAtr: 최근 boxBars 봉 고저폭 < ATR14 × boxAtr (박스)면 신호 없음
function ai1EntryFilter(rows, sleeve, signals) {
	const ts = sleeve.trendSma, bb = sleeve.boxBars;
	if (!ts && !bb) return signals;
	const out = signals.slice(), atr = bb ? atrSeries(rows, 14) : null;
	for (let i = 0; i < out.length; i++) {
		const x = out[i];
		if (!x) continue;
		if (ts) {
			if (i < ts - 1) { out[i] = 0; continue; }
			let m = 0;
			for (let k = i - ts + 1; k <= i; k++) m += rows[k].close;
			m /= ts;
			const c = rows[i].close;
			if ((c > m ? 1 : c < m ? -1 : 0) !== x) { out[i] = 0; continue; }
		}
		if (bb && i >= bb - 1 && atr[i] > 0) {
			let hi = -Infinity, lo = Infinity;
			for (let k = i - bb + 1; k <= i; k++) { hi = Math.max(hi, rows[k].high); lo = Math.min(lo, rows[k].low); }
			if (hi - lo < sleeve.boxAtr * atr[i]) out[i] = 0;
		}
	}
	return out;
}
// 슬리브 1개 실행 (레버리지·강제청산·펀딩비 반영). 진입은 신호 봉 종가.
function runAI1Sleeve(rows, commissionRate, compound, directions, sleeve, capital, startIndex = 0) { // startIndex: 이 봉부터 거래 (AI전략2 V3 는 시작일 전 1년 이력으로 신호 계산)
	const p = sleeve, atr = atrSeries(rows, 14), { signals, warmup } = ai1Signals(rows, sleeve);
	let equity = capital, side = 0, qty = 0, initialQty = 0, entry = 0, entryTime = 0, entryIndex = 0, entryFee = 0, stop = 0, N = 0;
	let realized = 0, partialDone = false, positionFunding = 0, fundingTotal = 0;
	const equityCurve = [], trades = [];
	const closeAll = (row, price, reason) => {
		const fee = qty * price * commissionRate, gross = side === 1 ? (price - entry) * qty : (entry - price) * qty;
		equity += gross - fee;
		trades.push({ entryTime, exitTime: row.time, side: side === 1 ? '롱' : '숏', entry, exit: price, qty: initialQty,
			reason: `[${p.name}] ${reason}${partialDone ? ' (1/3 익절 후)' : ''}`, pnl: realized + gross - fee - entryFee - positionFunding, funding: positionFunding });
		side = 0; qty = 0; entryFee = 0; realized = 0; partialDone = false; positionFunding = 0;
	};
	const takePartial = price => {
		const part = qty * p.takeFraction, fee = part * price * commissionRate, gross = side === 1 ? (price - entry) * part : (entry - price) * part, feeShare = entryFee * p.takeFraction;
		equity += gross - fee; realized += gross - fee - feeShare; entryFee -= feeShare; qty -= part; partialDone = true;
		stop = side === 1 ? Math.max(stop, entry - N * p.lockStop) : Math.min(stop, entry + N * p.lockStop);
	};
	for (let i = startIndex; i < rows.length; i++) {
		const row = rows[i];
		if (side && i > 0) { const payment = fundingPayment(side, qty, row.open, rows[i - 1].time, row.time); equity -= payment; positionFunding += payment; fundingTotal += payment; }
		if (side) { const fill = liquidationFill(row, side, entry, qty, equity, stop); if (fill != null) { closeAll(row, fill, '강제 청산'); equity = Math.max(0, equity); } }
		equityCurve.push({ time: row.time, equity: equity + (side === 1 ? (row.close - entry) * qty : side === -1 ? (entry - row.close) * qty : 0) });
		if (i < warmup || !atr[i]) continue;
		if (side === 1) {
			if (row.low <= stop) { closeAll(row, Math.min(row.open, stop), partialDone ? '보호 손절' : 'ATR 손절'); continue; }
			if (!partialDone && row.high >= entry + N * p.takeProfit) takePartial(Math.max(row.open, entry + N * p.takeProfit));
			if (i - entryIndex >= p.maxHold) closeAll(row, row.close, `${p.maxHold}봉 시간청산`);
		} else if (side === -1) {
			if (row.high >= stop) { closeAll(row, Math.max(row.open, stop), partialDone ? '보호 손절' : 'ATR 손절'); continue; }
			if (!partialDone && row.low <= entry - N * p.takeProfit) takePartial(Math.min(row.open, entry - N * p.takeProfit));
			if (i - entryIndex >= p.maxHold) closeAll(row, row.close, `${p.maxHold}봉 시간청산`);
		}
		if (side) continue;
		const s = signals[i];
		if (!s || (s === 1 && !directions.long) || (s === -1 && !directions.short)) continue;
		const risk = atr[i] * p.stop, base = compound ? Math.max(0, equity) : capital;
		const size = Math.min(base * p.risk / 100 / risk * LEVERAGE, Math.max(0, equity) * LEVERAGE / row.close);
		if (size <= 0) continue;
		side = s; qty = initialQty = size; entry = row.close; entryTime = row.time; entryIndex = i; N = atr[i];
		entryFee = size * row.close * commissionRate; equity -= entryFee;
		stop = s === 1 ? entry - risk : entry + risk;
	}
	if (side) closeAll(rows[rows.length - 1], rows[rows.length - 1].close, '기간 종료');
	return { initial: capital, finalEquity: equity, equityCurve, trades, fundingTotal };
}
function runAIStrategy1(rows, commissionRate, compound, directions) {
	const sleeves = AI1_SLEEVES.map(sleeve => ({ sleeve, result: runAI1Sleeve(rows, commissionRate, compound, directions, sleeve, INITIAL_EQUITY * sleeve.weight) }));
	const equityCurve = rows.map((row, i) => ({ time: row.time, equity: sleeves.reduce((sum, { result }) => sum + result.equityCurve[i].equity, 0) }));
	const trades = sleeves.flatMap(({ result }) => result.trades).sort((a, b) => a.exitTime - b.exitTime || a.entryTime - b.entryTime);
	return { initial: INITIAL_EQUITY, finalEquity: sleeves.reduce((sum, { result }) => sum + result.finalEquity, 0), equityCurve, trades,
		fundingTotal: sleeves.reduce((sum, { result }) => sum + result.fundingTotal, 0),
		sleeves: sleeves.map(({ sleeve, result }) => ({ name: sleeve.name, stats: runStats({ ...result, finalEquity: result.finalEquity / sleeve.weight, equityCurve: result.equityCurve.map(point => ({ ...point, equity: point.equity / sleeve.weight })) }) })) };
}

// ---- AI전략2 (SOXLB_뉴욕세션스위칭): 일 단위 국면 × 미국 정규장 세션 ----
// 날짜·시각은 뉴욕 현지 시간 기준 (서머타임 자동 반영). 정규장 구간 = 평일 09:00~16:00 ET 봉 (09:00 봉에 09:30 개장 포함)
// 단기 국면 S: 현재가 vs 3·4·5·7일 전 일봉 종가 다수결 (동률이면 0 → 무포지션)
// 장기 국면 L: 현재가 vs 일봉 종가 EMA30
// 다음 봉 포지션: S 상승·L 상승 → 계속 롱 / S 상승 → 정규장만 롱 / S 하락 → 정규장 숏·장외 시간 롱
const AI2_SYMBOL = 'SOXLBUSDT';
const AI2_SIZE_PCT = 100; // AI전략2 (SOXLB · KORU) 진입 크기: 투자 금액(복리 ON 이면 자산) × 레버리지의 100% (전액)
const AI2_PARAMS = { mom: [3, 4, 5, 7], longEma: 30, sessionStart: 9, sessionEnd: 16 };
// AI전략2 (SOXL · KORU) 국면 계산용 이력: 시작일 전 365일 봉도 받아 계산 (실거래 engine._ai2_history · 비교 화면 compare.warmup_ms 와 같은 1년)
// — 기간을 짧게 잡아도 장기 국면(일봉 EMA30) · 단기 국면(3~7일 전 종가)이 실거래와 같음. 거래 · 자산은 시작일부터
const AI2_WARM_DAYS = 365;
const NY_PARTS = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short', hourCycle: 'h23' });
function nyClock(time) {
	const p = {}; for (const part of NY_PARTS.formatToParts(new Date(time))) p[part.type] = part.value;
	return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), weekend: p.weekday === 'Sat' || p.weekday === 'Sun' };
}
function ai2InSession(clock, p = AI2_PARAMS) { return !clock.weekend && clock.hour >= p.sessionStart && clock.hour < p.sessionEnd; }
// 각 봉 종가 시점의 국면 (완료된 뉴욕 일봉만 사용 → 미래 정보 없음)과 다음 봉의 정규장 여부
function ai2Signals(rows, p = AI2_PARAMS) {
	const closes = [], out = [], alpha = 2 / (p.longEma + 1);
	let ema = null;
	for (let i = 0; i < rows.length; i++) {
		const row = rows[i], now = nyClock(row.time), next = nyClock(row.time + HOUR);
		if (now.date !== next.date) { closes.push(row.close); ema = ema == null ? row.close : ema + alpha * (row.close - ema); } // 이 봉이 뉴욕 날짜의 마지막 봉
		const k = closes.length;
		let vote = 0;
		for (const days of p.mom) if (k - days >= 0) vote += row.close > closes[k - days] ? 1 : -1;
		const short = Math.sign(vote), long = k >= p.longEma ? (row.close > ema ? 1 : -1) : 0;
		const nextSession = ai2InSession(next, p);
		let desired = 0;
		if (short > 0) desired = long > 0 ? 1 : nextSession ? 1 : 0;
		else if (short < 0) desired = nextSession ? -1 : 1;
		out.push({ short, long, nextSession, session: ai2InSession(now, p), desired });
	}
	return out;
}
function runAIStrategy2(rows, commissionRate, compound, directions, startIndex = 0, p = AI2_PARAMS) {
	const signals = ai2Signals(rows, p), trader = createTrader(compound, commissionRate); // 국면은 받은 봉 전체(시작일 전 이력 포함)로 계산
	for (let i = startIndex; i < rows.length; i++) {
		const row = rows[i], s = signals[i]; trader.mark(row);
		let want = s.desired;
		if ((want === 1 && !directions.long) || (want === -1 && !directions.short)) want = 0;
		if (want === trader.side) continue;
		if (trader.side) {
			const prev = signals[i - 1];
			const reason = prev && prev.short !== s.short ? '단기 국면 전환' : s.nextSession && !s.session ? '정규장 시작 전환' : !s.nextSession && s.session ? '정규장 마감 전환' : '장기 국면 전환';
			trader.close(row, row.close, reason);
		}
		if (want && trader.equity > 0 && trader.open(row, want, row.close, AI2_SIZE_PCT)) trader.stop = 0; // 전액 노출 (투자 금액 × 레버리지), 가격 손절 없음
	}
	return trader.finish(rows);
}

// ---- AI전략2 (KORU_서울세션스위칭): 한국장 숏 · 미국 정규장은 추세 방향 · 그 외 시간 롱
const AI2K_SYMBOL = 'KORUUSDT';
const AI2K_PARAMS = { mom: [4, 5, 6, 7], krStart: 8, krEnd: 15, usStart: 9, usEnd: 16 };
function kstClock(time) { const h = Math.floor(time / HOUR) + 9; return { hour: h % 24, weekday: (Math.floor(h / 24) + 3) % 7 }; } // 한국 시각 (UTC+9 고정), 요일 0=월
function ai2kSegment(time, ny, p = AI2K_PARAMS) { // time 에 시작하는 봉: 'kr' 평일 08:00~15:00 KST / 'us' 평일 09:00~16:00 ET / 'off'
	const k = kstClock(time);
	if (k.weekday < 5 && k.hour >= p.krStart && k.hour < p.krEnd) return 'kr';
	return !ny.weekend && ny.hour >= p.usStart && ny.hour < p.usEnd ? 'us' : 'off';
}
// F8 (2026-12-30 반영 · 연구 _research/koruimp): 지금 규칙(desired)에 조각 7개를 더하고 KORUUSDT 하나를 두 칸이 나눠 씀
//   칸1 '기본' (투자 금액 × 레버리지): 방향 = 아래 x 의 부호 · 칸2 '추가' (투자 금액 × 레버리지): x 가 ±2 일 때만 같은 방향 (자산은 두 칸 공용)
//   결정 시각 T = 봉 마감 (KST 고정 UTC+9). 계산 순서 (실거래 strategies.ai2k_signals · 연구 indep17.weights17 과 같음):
//   ① x = 지금 규칙 ② 주말 2배: 토 08:00 ≤ T < 월 08:00 → +2 ③ 월요일 11:00 ≤ T < 14:00 한국장 → +1
//   ④ 숏 펀딩 보호: x < 0 이고 lf ≤ −0.1%/시간 → 0 (lf = 봉 시작 시각까지(같은 시각 포함) 정산된 마지막 펀딩 ÷ 그 정산과 바로 앞 정산의 간격(시간))
//   ⑤ R15: 평일 T = 15:00, 그날 08:00 → 15:00 종가 변화가 지난 평일 20번의 하위 20% (선형 분위) 이하 → 15~16시 +2
//      R16: R15 가 발동한 날, 16:00 ≤ T < 미국장 시작 (평일 장외) 동안 +1 → 0
//   ⑥ R08: 화~금 T = 08:00, 전 평일 15:00 → 07:00 종가 변화가 지난 화~금 20번의 상위 20% 이상 → 08~09시 −2 (x 가 −1 일 때만)
//      R08E: R08 이 발동한 날, 15:00 ≤ T < 미국장 시작 (평일 장외) 동안 +1 → 0 (같은 날 R15 면 15~16시는 +2 가 먼저)
//   ⑦ 롱 펀딩 보호: x > 0 이고 lf ≥ +0.1%/시간 → 0
//   종가는 분할 보정값 · 기록은 시각으로 찾음 (그 봉이 없으면 그날은 기록도 신호도 없음)
//   펀딩 보호는 '펀딩비' 설정(실제 · 고정 · 끔)과 따로 늘 실제 정산 기록으로 계산 (fetchAi2kFunding)
const AI2K_F8 = { n: 20, q15: .2, q08: .8, fund: .001, monFrom: 11, monTo: 14 };
const AI2K_SLEEVES = [{ name: '기본', weight: 1 }, { name: '추가', weight: 1 }]; // 칸 비중 = 투자 금액 × 1 (합 2 — V2 의 반반과 다름)
function ai2kQlin(v, q) { // 선형 보간 분위 (numpy 'linear') — strategies.ai2k_qlin 과 같은 식
	const s = [...v].sort((a, b) => a - b), pos = (s.length - 1) * q, lo = Math.floor(pos), hi = Math.min(lo + 1, s.length - 1);
	return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}
function ai2kFundingEvents(list) { // 정산 기록 → 시각(분 반올림) 순 [{time, rate}] · 같은 시각은 하나 (strategies.ai2k_funding_events 와 같음)
	const m = new Map();
	for (const e of list || []) m.set(Math.floor(e.time / 60000 + .5) * 60000, e.rate);
	return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([time, rate]) => ({ time, rate }));
}
function ai2kSignals(rows, p = AI2K_PARAMS, fund = [], pre = false) {
	rows = adjustSplits(rows);
	const F = AI2K_F8, closes = [], out = [], at = new Map(), h15 = [], h08 = [];
	let r16 = false, e08 = null, j = -1;
	for (let i = 0; i < rows.length; i++) {
		const row = rows[i], now = nyClock(row.time), next = nyClock(row.time + HOUR);
		if (now.date !== next.date) closes.push(row.close); // 뉴욕 날짜의 마지막 봉 → 일봉 종가
		const k = closes.length;
		let vote = 0;
		for (const days of p.mom) if (k - days >= 0) vote += row.close > closes[k - days] ? 1 : -1;
		const trend = Math.sign(vote), seg = ai2kSegment(row.time + HOUR, next, p), desired = seg === 'kr' ? -1 : seg === 'us' ? trend : 1;
		// ---- F8
		const T = row.time + HOUR, c = row.close, { hour: hh, weekday: wd } = kstClock(T);
		at.set(T, c);
		while (j + 1 < fund.length && fund[j + 1].time <= row.time) j++;
		let lf = 0;
		if (j >= 1) lf = fund[j].rate / Math.max(1, Math.floor((fund[j].time - fund[j - 1].time) / HOUR + .5));
		let x = desired;
		const tags = [], info = {};
		if ((wd === 5 && hh >= 8) || wd === 6 || (wd === 0 && hh < 8)) { x = 2; tags.push('wkd'); }
		if (wd === 0 && hh >= F.monFrom && hh < F.monTo && seg === 'kr') { x = 1; tags.push('mon'); }
		if (x < 0 && lf <= -F.fund) { x = 0; tags.push('fs'); }
		if (wd < 5 && hh === 15) {
			const ck = at.get(T - 7 * HOUR);
			if (ck !== undefined && !(pre && i === rows.length - 1)) {
				const r = c / ck - 1, q = h15.length >= F.n ? ai2kQlin(h15.slice(-F.n), F.q15) : null, hit = q !== null && r <= q;
				h15.push(r); info.r15 = r; info.q15 = q;
				if (hit && x === 1 && seg === 'off') { x = 2; tags.push('r15'); }
				r16 = hit;
			}
		} else if (seg !== 'off' || wd >= 5) r16 = false;
		else if (r16 && x === 1) { x = 0; tags.push('r16'); }
		if (wd >= 1 && wd <= 4 && hh === 8 && seg === 'kr') {
			const ck = at.get(T - 17 * HOUR), c7 = at.get(T - HOUR);
			if (ck !== undefined && c7 !== undefined) {
				const r = c7 / ck - 1, q = h08.length >= F.n ? ai2kQlin(h08.slice(-F.n), F.q08) : null, hit = q !== null && r >= q;
				h08.push(r); info.r08 = r; info.q08 = q;
				if (hit && x === -1) { x = -2; tags.push('r08'); }
				if (hit) { e08 = Math.floor((T + 9 * HOUR) / DAY); if (!tags.includes('r08')) tags.push('r08day'); }
			}
		}
		if (e08 !== null && Math.floor((T + 9 * HOUR) / DAY) === e08 && wd < 5 && hh >= 15 && seg === 'off' && x === 1) { x = 0; tags.push('r08e'); }
		if (x > 0 && lf >= F.fund) { x = 0; tags.push('fl'); }
		out.push({ trend, seg, segNow: ai2kSegment(row.time, now, p), desired, x, lf, tags, ...info });
	}
	return out;
}
function ai2kReason(s) {
	if (s.seg !== s.segNow) return s.seg === 'kr' ? '한국장 시작 전환' : s.seg === 'us' ? '미국장 시작 전환' : s.segNow === 'kr' ? '한국장 종료 전환' : '미국장 마감 전환';
	return '추세 전환';
}
function ai2kTargets(s, directions) { // F8 칸별 목표 [칸1, 칸2] (방향 OFF 면 두 칸 모두 0) — strategies.ai2k_targets
	let x = s.x;
	if ((x > 0 && !directions.long) || (x < 0 && !directions.short)) x = 0;
	const t1 = Math.sign(x);
	return [t1, x - t1];
}
function ai2kF8Reason(s, sleeve, barTime) { // F8 칸 청산 이름 — strategies.ai2k_f8_reason
	const { hour: hh, weekday: wd } = kstClock(barTime + HOUR), tags = s.tags;
	if (tags.includes('fs') || tags.includes('fl')) return '펀딩 보호 쉼';
	if (sleeve === '추가') return wd === 0 && hh === 8 ? '주말 2배 끝' : hh === 16 ? 'R15 2배 끝' : hh === 9 ? 'R08 숏 2배 끝' : '추가 칸 정리';
	if (s.seg !== s.segNow) return ai2kReason(s); // 시간대가 바뀌는 청산은 시간대 이름 (R08 날 15:00 숏 청산도 '한국장 종료 전환')
	if (tags.includes('r16')) return 'R15 날 저녁 쉼';
	if (tags.includes('r08e')) return 'R08 날 저녁 쉼';
	if (tags.includes('mon')) return '월요일 11시 롱 전환';
	if (wd === 0 && hh === 14 && s.seg === 'kr') return '월요일 14시 숏 복귀';
	return ai2kReason(s);
}
// 두 칸 (각 투자 금액 × 레버리지 · 자산 공용): 봉마다 칸1 → 칸2 펀딩 · 강제 청산 확인 → 목표와 다른 칸을 칸1 → 칸2 순서로 청산 → 진입
// (실거래 engine.process_ai2k · 비교 compare.sim_ai2k 와 같은 순서. 진입 수량 = min(기준 금액, 자산) × 레버리지 ÷ 종가, 기준 금액 = 투자 금액 · 복리 ON 이면 자산)
function runAIStrategy2K(rows, commissionRate, compound, directions, startIndex = 0, p = AI2K_PARAMS, fund = []) {
	const signals = ai2kSignals(rows, p, fund); // 추세 · R15 · R08 기록은 받은 봉 전체(시작일 전 이력 포함)로 계산
	const sl = AI2K_SLEEVES.map(s => ({ ...s, side: 0, qty: 0, entry: 0, entryFee: 0, entryTime: 0, positionFunding: 0, trades: 0, pnl: 0 }));
	const equityCurve = [], trades = [];
	let equity = INITIAL_EQUITY, fundingTotal = 0, lastTime = null;
	const closeSl = (x, row, price, reason) => {
		const fee = x.qty * price * commissionRate, gross = x.side * (price - x.entry) * x.qty, pnl = gross - fee - x.entryFee - x.positionFunding;
		equity += gross - fee;
		trades.push({ entryTime: x.entryTime, exitTime: row.time, side: x.side === 1 ? '롱' : '숏', entry: x.entry, exit: price, qty: x.qty,
			reason: `[${x.name}] ${reason}`, pnl, funding: x.positionFunding, sleeve: x.name });
		x.trades++; x.pnl += pnl;
		x.side = 0; x.qty = 0; x.entry = 0; x.entryFee = 0; x.positionFunding = 0;
	};
	for (let i = startIndex; i < rows.length; i++) {
		const row = rows[i], s = signals[i], previousTime = lastTime, held = sl.map(x => x.side);
		lastTime = row.time;
		for (const x of sl) {
			if (!x.side) continue;
			const payment = fundingPayment(x.side, x.qty, row.open, previousTime, row.time);
			equity -= payment; x.positionFunding += payment; fundingTotal += payment;
			const fill = liquidationFill(row, x.side, x.entry, x.qty, equity, 0);
			if (fill != null) { closeSl(x, row, fill, '강제 청산'); equity = Math.max(0, equity); }
		}
		equityCurve.push({ time: row.time, equity: equity + sl.reduce((u, x) => u + (x.side ? x.side * (row.close - x.entry) * x.qty : 0), 0) });
		const want = ai2kTargets(s, directions);
		sl.forEach((x, k) => {
			if (held[k] && !x.side) want[k] = null; // 강제 청산된 봉: 그 칸은 다시 진입하지 않음
			else if (x.side && x.side !== want[k]) closeSl(x, row, row.close, ai2kF8Reason(s, x.name, row.time));
		});
		sl.forEach((x, k) => {
			if (!want[k] || x.side || !(equity > 0)) return;
			const base = compound ? Math.max(0, equity) : INITIAL_EQUITY * x.weight;
			const size = Math.min(base * AI2_SIZE_PCT / 100 / row.close * LEVERAGE, Math.max(0, equity) * LEVERAGE / row.close); // 칸 = 투자 금액 × 레버리지 전액
			if (!(size > 0) || !isFinite(size)) return;
			x.side = want[k]; x.qty = size; x.entry = row.close; x.entryTime = row.time; x.entryFee = size * row.close * commissionRate; equity -= x.entryFee;
		});
	}
	const last = rows[rows.length - 1];
	for (const x of sl) if (x.side) closeSl(x, last, last.close, '기간 종료');
	return { initial: INITIAL_EQUITY, finalEquity: equity, equityCurve, trades, fundingTotal, signals,
		sleeves: sl.map(x => ({ name: x.name, weight: x.weight, trades: x.trades, pnl: x.pnl })) };
}

// ---- AI전략2 V2 (SOXL_변곡점 2칸): 투자 금액을 반씩 쓰는 두 칸이 SOXLUSDT 하나를 나눠 씀 (1시간봉 마감 판단 · 가격 손절 없음)
// 실거래(strategies.ai2v2_signals · ai2v2_step · engine.process_ai2v2) · 비교(compare.sim_ai2v2)와 같은 계산 순서
// ① 합의 칸: MACD 히스토그램 부호 4종 × 박스 4종 × 방향 전환 4종 = 64개 구성원 투표 (SMA50 위면 롱 표만 · 아래면 숏 표만,
//    최근 n봉 고저폭 < k × ATR14(박스 횡보) 이거나 최근 n봉 부호가 k번 넘게 뒤집힌 구성원은 0). 쉬고 있으면 합의 ≥ 0.7 롱 · ≤ −0.7 숏, 들고 있으면 0.25 아래로 약해지면 청산
// ② 초반 칸: 종가가 직전 24봉 최고가(숏은 최저가)를 넘으면 (SMA50 방향만) 바로 진입 → 3봉 안에 라인 합의(종가가 EMA10·20·30 위/아래 × 박스 4종 = 12개) 50% 이상이면 확인,
//    못 하면 청산 · 확인 전 진입 종가에서 1 ATR 넘게 밀리면 청산(가짜 돌파, 그 봉에는 돌파 재진입 없음) · 확인 뒤 라인 합의 25% 미만이면 청산 · 라인 합의 70% 이상이면 돌파 없이도 진입
// 연구(2026-05 ~ 12 SOXL 선물 + 2024-04 ~ 2026-05 SOXL ETF 정규장): 반반 섞으면 합의 칸 혼자보다 큰 상승·하락 초반을 더 일찍 잡고(20% 이상 스윙의 47% → 33% 지점), 월별 수익이 고르게 됨
const AI2V2_SYMBOL = 'SOXLUSDT';
const AI2V2_PARAMS = { macd: [[10, 24, 9], [12, 26, 9], [12, 26, 12], [16, 34, 9]], box: [[18, 5], [18, 6], [24, 5], [24, 6]],
	flip: [[36, 3], [48, 2], [48, 3], [48, 4]], sma: 50, atr: 14, enter: .7, exit: .25,
	emas: [10, 20, 30], brk: 24, confirmBars: 3, confirm: .5, protect: 1, lineExit: .25, lineEnter: .7, fastEma: 8, fastAtr: 3.5 };
const AI2V2_SLEEVES = [{ name: '합의', kind: 'cons', weight: .5 }, { name: '초반', kind: 'early', weight: .5 }];
const AI2V2_FAST_REASON = '빠른 청산 (수익 3.5 ATR 뒤 EMA8 역돌파)';
const AI2V2_NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', weekday: 'short', hourCycle: 'h23' });
function ai2v2Closed(closeTime) { // 봉 마감 시각이 미국장 휴장 구간(뉴욕 금 17:00 ~ 월 04:00, 서머타임 반영)인지 — 이때는 새 진입 없음 (strategies.ai2v2_closed 와 같음)
	const p = {}; for (const part of AI2V2_NY.formatToParts(new Date(closeTime))) p[part.type] = part.value;
	const wd = p.weekday, hh = Number(p.hour);
	return (wd === 'Fri' && hh >= 17) || wd === 'Sat' || wd === 'Sun' || (wd === 'Mon' && hh < 4);
}
function ai2v2Ema(x, n) {
	const a = 2 / (n + 1), out = new Array(x.length);
	let e = x.length ? x[0] : 0;
	for (let i = 0; i < x.length; i++) { if (i) e = e + a * (x[i] - e); out[i] = e; }
	return out;
}
function ai2v2Signals(rows, p = AI2V2_PARAMS) { // 각 봉 종가 시점 { count, members, dir, line, lineMembers, hi, lo, atr, close, fast(EMA8), closed(휴장) } — 받은 봉 전체로 계산 (분할 보정 후)
	rows = adjustSplits(rows);
	const n = rows.length;
	if (!n) return [];
	const c = rows.map(r => r.close), h = rows.map(r => r.high), lo = rows.map(r => r.low);
	const atr = new Array(n);
	let a = h[0] - lo[0]; atr[0] = a;
	for (let i = 1; i < n; i++) { const tr = Math.max(h[i] - lo[i], Math.abs(h[i] - c[i - 1]), Math.abs(lo[i] - c[i - 1])); a = a + (tr - a) / p.atr; atr[i] = a; }
	const boxOk = p.box.map(([bn, bk]) => { // 박스 판단 전(봉 부족)은 통과
		const ok = new Array(n).fill(true);
		for (let i = bn - 1; i < n; i++) {
			let mx = -Infinity, mn = Infinity;
			for (let j = i - bn + 1; j <= i; j++) { if (h[j] > mx) mx = h[j]; if (lo[j] < mn) mn = lo[j]; }
			ok[i] = atr[i] <= 0 || (mx - mn) / atr[i] >= bk;
		}
		return ok;
	});
	const dirs = new Array(n).fill(0);
	for (let i = p.sma - 1; i < n; i++) {
		let s = 0;
		for (let k = i - p.sma + 1; k <= i; k++) s += c[k];
		const m = s / p.sma;
		dirs[i] = c[i] > m ? 1 : c[i] < m ? -1 : 0;
	}
	const signs = p.macd.map(([f, sl, g]) => {
		const ef = ai2v2Ema(c, f), es = ai2v2Ema(c, sl), line = ef.map((x, i) => x - es[i]), sig = ai2v2Ema(line, g);
		return line.map((x, i) => x - sig[i] > 0 ? 1 : x - sig[i] < 0 ? -1 : 0);
	});
	const flipOk = signs.map(sg => {
		const cum = new Array(n + 1).fill(0); // 부호 뒤집힘 누적 (0 은 뒤집힘으로 세지 않음)
		for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + (i && sg[i] !== sg[i - 1] && sg[i] !== 0 && sg[i - 1] !== 0 ? 1 : 0);
		return p.flip.map(([fn, fk]) => { const ok = new Array(n); for (let i = 0; i < n; i++) ok[i] = i < fn - 1 || cum[i + 1] - cum[i + 1 - fn] <= fk; return ok; });
	});
	const emas = p.emas.map(e => ai2v2Ema(c, e)), fast = ai2v2Ema(c, p.fastEma);
	let flips = null;
	if (p.flipWin) { // V3 다툼 구간: 최근 flipWin 봉(이 봉 포함) 동안 50시간 이동평균 방향(위/아래)이 바뀐 횟수 (0 = 계산 전은 세지 않음)
		const fc = new Array(n + 1).fill(0);
		for (let i = 0; i < n; i++) fc[i + 1] = fc[i] + (i && dirs[i] !== dirs[i - 1] && dirs[i] && dirs[i - 1] ? 1 : 0);
		flips = new Array(n);
		for (let i = 0; i < n; i++) flips[i] = fc[i + 1] - fc[Math.max(0, i + 1 - p.flipWin)];
	}
	const members = p.macd.length * p.box.length * p.flip.length, lineMembers = p.emas.length * p.box.length, N = p.brk, out = [];
	for (let i = 0; i < n; i++) {
		const d = dirs[i];
		let cnt = 0, ln = 0;
		if (d) {
			let nb = 0;
			for (let j = 0; j < p.box.length; j++) if (boxOk[j][i]) nb++;
			if (nb) {
				for (let b = 0; b < signs.length; b++) {
					if (signs[b][i] !== d) continue;
					let nf = 0;
					for (let q = 0; q < p.flip.length; q++) if (flipOk[b][q][i]) nf++;
					cnt += d * nb * nf;
				}
				for (const e of emas) { const x = c[i] - e[i]; if ((x > 0 && d === 1) || (x < 0 && d === -1)) ln += d * nb; }
			}
		}
		let hi = null, lw = null;
		if (i >= N + 1) { hi = -Infinity; lw = Infinity; for (let j = i - N; j < i; j++) { if (h[j] > hi) hi = h[j]; if (lo[j] < lw) lw = lo[j]; } }
		out.push({ count: cnt, members, dir: d, line: ln, lineMembers, hi, lo: lw, atr: atr[i], close: c[i], fast: fast[i], closed: ai2v2Closed(rows[i].time + HOUR) });
		if (flips) out[i].flips = flips[i];
	}
	return out;
}
const ai2v2Off = (side, directions) => (side === 1 && !directions.long) || (side === -1 && !directions.short);
function ai2v2Step(sl, sig, i, side, entI, directions, last = null, p = AI2V2_PARAMS) { // 칸 sl 의 봉 i 마감 판단 → { reason(청산 사유 또는 null), enter(1/-1/0) }
	// last = 그 칸의 마지막 청산이 빠른 청산이었으면 { side, index } (그 뒤 진입하면 null) — 같은 방향 '라인 합의 70%' 재진입을 라인 합의가 한 번 풀릴 때까지 막음
	const s = sig[i];
	let reason = null, enter = 0;
	if (sl.kind === 'cons') {
		const a = s.count / s.members;
		if (side) {
			if (side * a < p.exit) reason = side * a <= -p.enter ? '반대 추세 전환' : '추세 약화 (합의 25% 미만)';
			else if (ai2v2Off(side, directions)) reason = '진입 방향 꺼짐';
		}
		if ((!side || reason) && !s.closed) enter = a >= p.enter ? 1 : a <= -p.enter ? -1 : 0;
	} else {
		if (s.hi == null) return { reason: null, enter: 0 }; // 직전 24봉이 아직 없음
		const L = s.lineMembers, a = s.line / L;
		let blk = 0;
		if (last && last.index != null && last.index >= 0 && last.index <= i) {
			blk = last.side;
			for (let j = last.index + 1; j <= i; j++) if (last.side * sig[j].line / L < p.lineExit) { blk = 0; break; }
		}
		let failed = false; // 이 봉에 가짜 돌파로 청산 → 이 봉에는 돌파 재진입 없음 (라인 합의 70% 진입은 허용)
		if (side) {
			const known = entI != null && entI >= 0 && entI <= i;
			let conf = true; // 진입 봉이 받은 이력보다 오래됨 = 이미 확인된 포지션
			if (known) { conf = false; for (let j = entI; j <= i; j++) if (side * sig[j].line / L >= p.confirm) { conf = true; break; } }
			if (conf) { if (side * a < p.lineExit) reason = '추세 약화 (라인 합의 25% 미만)'; }
			else {
				const e = sig[entI];
				if (side * (s.close - e.close) < -p.protect * e.atr) { reason = `가짜 돌파 보호 청산 (${p.protect} ATR 역행)`; failed = true; } // 기본 1 ATR · V3 반전 롱 2 ATR
				else if (i - entI >= p.confirmBars) { reason = `돌파 확인 실패 (${p.confirmBars}봉 안에 라인 합의 50% 미달)`; failed = true; } // 기본 3봉 · V3 반전 롱 6봉
			}
			if (!reason && known) { // 빠른 청산: 진입 뒤 최고(숏 최저) 종가가 진입 종가에서 진입 봉 ATR × 3.5 넘게 갔고, 종가가 EMA8 을 거꾸로 깸
				const e = sig[entI];
				let best = -Infinity; for (let j = entI; j <= i; j++) best = Math.max(best, side * sig[j].close);
				if (best - side * e.close >= p.fastAtr * e.atr && side * (s.close - s.fast) < 0) { reason = AI2V2_FAST_REASON; blk = side; }
			}
			if (!reason && ai2v2Off(side, directions)) reason = '진입 방향 꺼짐';
		}
		if ((!side || reason) && !s.closed && (p.flipMin == null || s.flips >= p.flipMin)) { // 미국장 휴장(뉴욕 금 17시 ~ 월 04시 마감 봉)에는 새 진입 없음 · V3 는 다툼 구간에서만
			const d = s.dir;
			if (a >= p.lineEnter && d === 1 && blk !== 1) enter = 1;
			else if (a <= -p.lineEnter && d === -1 && blk !== -1) enter = -1;
			else if (!failed && s.close > s.hi && d === 1 && a > -p.lineExit) enter = 1;
			else if (!failed && s.close < s.lo && d === -1 && a < p.lineExit) enter = -1;
		}
	}
	if (enter && ai2v2Off(enter, directions)) enter = 0;
	return { reason, enter };
}
function runAi2v2Sleeve(rows, commissionRate, compound, directions, sl, capital, sig, startIndex = 0, p = AI2V2_PARAMS, rev = false) { // rev: V3 숏 청산 → 롱 반전 (ai2v3Step)
	let equity = capital, side = 0, qty = 0, entry = 0, entryFee = 0, entryTime = 0, entryIndex = -1, revPos = false; // revPos = 지금 포지션이 반전 롱
	let positionFunding = 0, fundingTotal = 0, lastTime = null, lastFast = null;
	const equityCurve = [], trades = [];
	const closeAll = (row, price, reason) => {
		const fee = qty * price * commissionRate, gross = side * (price - entry) * qty;
		equity += gross - fee;
		trades.push({ entryTime, exitTime: row.time, side: side === 1 ? '롱' : '숏', entry, exit: price, qty, reason: `[${sl.name}] ${reason}`,
			pnl: gross - fee - entryFee - positionFunding, funding: positionFunding, ...(revPos ? { reversal: true } : {}) });
		side = 0; qty = 0; entry = 0; entryFee = 0; positionFunding = 0; entryIndex = -1; revPos = false;
	};
	for (let i = startIndex; i < rows.length; i++) {
		const row = rows[i], held = side, previousTime = lastTime;
		lastTime = row.time;
		if (side) {
			const payment = fundingPayment(side, qty, row.open, previousTime, row.time);
			equity -= payment; positionFunding += payment; fundingTotal += payment;
			const fill = liquidationFill(row, side, entry, qty, equity, 0);
			if (fill != null) { closeAll(row, fill, '강제 청산'); equity = Math.max(0, equity); }
		}
		equityCurve.push({ time: row.time, equity: equity + (side ? side * (row.close - entry) * qty : 0) });
		if (held && !side) continue; // 강제 청산된 봉: 다시 진입하지 않음
		const { reason, enter, isRev } = rev ? ai2v3Step(sl, sig, i, side, side ? entryIndex : null, directions, lastFast, p, revPos && side === 1)
			: ai2v2Step(sl, sig, i, side, side ? entryIndex : null, directions, lastFast, p);
		if (reason) { if (reason === AI2V2_FAST_REASON) lastFast = { side, index: i }; closeAll(row, row.close, reason); } // 봉 마감 종가 청산 → 같은 봉 진입 가능 (V3: 숏 청산 → 롱 반전)
		if (!enter || !(equity > 0)) continue;
		const base = compound ? Math.max(0, equity) : capital;
		const size = Math.min(base * AI2_SIZE_PCT / 100 / row.close * LEVERAGE, Math.max(0, equity) * LEVERAGE / row.close); // 칸 금액 × 레버리지 전액
		if (!(size > 0) || !isFinite(size)) continue;
		side = enter; qty = size; entry = row.close; entryTime = row.time; entryIndex = i; lastFast = null; revPos = !!isRev;
		entryFee = qty * entry * commissionRate; equity -= entryFee;
	}
	if (side) closeAll(rows[rows.length - 1], rows[rows.length - 1].close, '기간 종료');
	return { initial: capital, finalEquity: equity, equityCurve, trades, fundingTotal };
}
function runAIStrategy2V2(rows, commissionRate, compound, directions, startIndex = 0) {
	const sig = ai2v2Signals(rows); // 받은 봉 전체(시작일 전 1년 이력 포함)로 계산 — 실거래와 같은 1년 이력
	const sleeves = AI2V2_SLEEVES.map(sl => ({ sl, result: runAi2v2Sleeve(rows, commissionRate, compound, directions, sl, INITIAL_EQUITY * sl.weight, sig, startIndex) }));
	const first = sleeves[0].result.equityCurve;
	const equityCurve = first.map((point, k) => ({ time: point.time, equity: sleeves.reduce((sum, { result }) => sum + result.equityCurve[k].equity, 0) }));
	const trades = sleeves.flatMap(({ result }) => result.trades).sort((a, b) => a.exitTime - b.exitTime || a.entryTime - b.entryTime);
	return { initial: INITIAL_EQUITY, finalEquity: sleeves.reduce((sum, { result }) => sum + result.finalEquity, 0), equityCurve, trades,
		fundingTotal: sleeves.reduce((sum, { result }) => sum + result.fundingTotal, 0),
		sleeves: sleeves.map(({ sl, result }) => ({ name: sl.name, weight: sl.weight, stats: runStats(result) })) }; // 칸 금액(투자 금액 × 1/2) 대비
}

// ---- AI전략2 V3 (SOXL_V2 2칸 + AI1 2칸): 투자 금액을 네 칸이 나눠 SOXLUSDT 하나를 거래 (1시간봉 마감 판단 · 실거래는 순포지션 주문)
// 실거래(strategies.AI2V3_* · engine.process_ai2v3) · 비교(compare.sim_ai2v3)와 같은 계산 순서
// ① 합의 칸 1/3: V2 합의 칸 그대로 ② 초반 칸 1/3: V2 초반 칸 + '다툼 구간' — 최근 120봉(이 봉 포함) 동안 50시간 이동평균 방향(종가 위/아래)이 4번 이상 바뀌었을 때만 새 진입
//    (돌파 · 라인 합의 70% 진입 모두, 청산은 V2 그대로). 연구: 한 방향으로 길게 가는 구간의 24봉 돌파는 이미 늦은 진입이 많아 9월 손실의 주원인
// ③ 슈퍼트렌드 칸 · ④ MACD 칸 각 1/6: AI전략1 두 슬리브 규칙 (신호는 SOXLUSDT 선물 캔들, 손절 · 1/3 분할 익절 · 48봉 시간청산)
//    + 진입 조건 (2026-12-25 개선, AI2V3_AI1_FILTER): 50시간 이동평균 방향으로만 진입 · 슈퍼트렌드 칸은 최근 24봉 고저폭 < ATR14 × 5 (박스)면 쉼
// 연구(2026-05 ~ 12 SOXL 선물 + 2024-04 ~ 2026-05 SOXL ETF): AI1 은 V2 와 다른 때 벌어(하루 손익 상관 0.46 · ETF 0.32) 달마다 고르게 됨
const AI2V3_SYMBOL = 'SOXLUSDT';
const AI2V3_PARAMS = { ...AI2V2_PARAMS, flipWin: 120, flipMin: 4 };
const AI2V3_V2_SLEEVES = [{ name: '합의', kind: 'cons', weight: 1 / 3 }, { name: '초반', kind: 'early', weight: 1 / 3 }];
const AI2V3_AI1_FILTER = { '슈퍼트렌드': { trendSma: 50, boxBars: 24, boxAtr: 5 }, 'MACD': { trendSma: 50 } };
const AI2V3_AI1_SLEEVES = AI1_SLEEVES.map(sleeve => ({ ...sleeve, weight: 1 / 6, ...AI2V3_AI1_FILTER[sleeve.name] }));
// 2026-12-29 개선 (AI2V3_REV · ai2v3Step = strategies.AI2V3_REV · ai2v3_step): 숏 청산 = 롱 반전 — 하락 추세가 약해져 숏을 닫는 봉에 바로 롱 진입 (롱 청산은 숏으로 뒤집지 않음)
// ① 합의 칸: 숏이 '추세 약화 (합의 25% 미만)'로 청산되고 같은 봉 일반 진입이 없으면 그 봉 종가에 롱. 반전 롱은 합의가 25% 이상이 되기 전까지(진입 다음 봉부터)
//    합의 −50% 이하일 때만 청산(−70% 이하면 '반대 추세 전환') — 반전 직후엔 합의가 0 근처라 일반 규칙이면 바로 닫히기 때문. 25% 이상이 되면 일반 규칙
// ② 초반 칸: 숏이 추세 약화(라인 합의 25% 미만) · 가짜 돌파 보호 청산 · 돌파 확인 실패로 청산되고 같은 봉 일반 진입이 없으면, 다툼 구간일 때 롱. 반전 롱은 확인 6봉 · 확인 전 보호 2 ATR
// 두 칸 모두 미국장 휴장 시간 마감 봉에는 반전하지 않음 · LONG OFF 면 반전 없음
// 연구 (1배 · 복리 OFF · 수수료 0.05%): 선물 2026-05-29 ~ 12-29 +149.2 → +170.7% (투자 금액 대비 MDD −15.0 → −16.9%) · ETF 2024-04 ~ 2026-05 +111.9 → +148.4% (−28.1 → −26.4%)
const AI2V3_REV = { X: .5, confirmBars: 6, protect: 2 };
const AI2V3_REV_EXIT = '반전 롱 역행 청산 (합의 −50% 이하)';
function ai2v3Trig(kind, p) { // 반전하는 숏 청산 사유 (숏은 반전 포지션이 아니므로 기본 확인 봉 수 · 보호 ATR 문구)
	return kind === 'cons' ? ['추세 약화 (합의 25% 미만)']
		: ['추세 약화 (라인 합의 25% 미만)', `가짜 돌파 보호 청산 (${p.protect} ATR 역행)`, `돌파 확인 실패 (${p.confirmBars}봉 안에 라인 합의 50% 미달)`];
}
function ai2v3Step(sl, sig, i, side, entI, directions, last = null, p = AI2V3_PARAMS, rev = false, on = true) { // → { reason, enter, isRev(그 진입이 반전인지) }
	// rev = 지금 포지션이 반전으로 연 롱인지 · on = 이 봉에 반전 규칙을 쓰는지 (시뮬레이터는 늘 · 실거래 비교는 새 판으로 판단한 봉부터)
	const s = sig[i], cons = sl.kind === 'cons', R = AI2V3_REV;
	rev = !!rev && side === 1;
	const q = rev && !cons ? { ...p, confirmBars: R.confirmBars, protect: R.protect } : p; // 초반 칸 반전 롱: 확인 6봉 · 보호 2 ATR
	let { reason, enter } = ai2v2Step(sl, sig, i, side, entI, directions, last, q);
	if (rev && cons && entI != null && entI >= 0 && entI < i) {
		let pend = true; // 반전 롱이 진입 다음 봉부터 아직 합의 25%에 못 감 → 합의 −50% 이하일 때만 청산
		for (let j = entI + 1; j <= i; j++) if (side * sig[j].count / sig[j].members >= p.exit) { pend = false; break; }
		if (pend) {
			const sa = side * s.count / s.members;
			reason = sa <= -R.X ? (sa <= -p.enter ? '반대 추세 전환' : AI2V3_REV_EXIT) : ai2v2Off(side, directions) ? '진입 방향 꺼짐' : null;
			enter = reason ? ai2v2Step(sl, sig, i, 0, null, directions, last, p).enter : 0;
		}
	}
	if (on && side === -1 && reason && !enter && ai2v3Trig(sl.kind, p).includes(reason) && !s.closed && directions.long && (cons || s.flips >= p.flipMin))
		return { reason, enter: 1, isRev: true };
	return { reason, enter, isRev: false };
}
function runAIStrategy2V3(rows, commissionRate, compound, directions, startIndex = 0) {
	const sig = ai2v2Signals(rows, AI2V3_PARAMS); // 받은 봉 전체(시작일 전 1년 이력 포함)로 계산 — 실거래와 같은 1년 이력
	const sleeves = [
		...AI2V3_V2_SLEEVES.map(sl => ({ sl, result: runAi2v2Sleeve(rows, commissionRate, compound, directions, sl, INITIAL_EQUITY * sl.weight, sig, startIndex, AI2V3_PARAMS, true) })), // 숏 청산 → 롱 반전
		...AI2V3_AI1_SLEEVES.map(sl => ({ sl, result: runAI1Sleeve(rows, commissionRate, compound, directions, sl, INITIAL_EQUITY * sl.weight, startIndex) })),
	];
	const first = sleeves[0].result.equityCurve;
	const equityCurve = first.map((point, k) => ({ time: point.time, equity: sleeves.reduce((sum, { result }) => sum + result.equityCurve[k].equity, 0) }));
	const trades = sleeves.flatMap(({ result }) => result.trades).sort((a, b) => a.exitTime - b.exitTime || a.entryTime - b.entryTime);
	return { initial: INITIAL_EQUITY, finalEquity: sleeves.reduce((sum, { result }) => sum + result.finalEquity, 0), equityCurve, trades,
		fundingTotal: sleeves.reduce((sum, { result }) => sum + result.fundingTotal, 0),
		sleeves: sleeves.map(({ sl, result }) => ({ name: sl.name, weight: sl.weight, stats: runStats(result) })) }; // 칸 금액 대비
}

function prepareTurtleImprovementIndicators(rows, entryPeriods, exitPeriods, emaPeriods) {
	const atr=atrSeries(rows),trend=trendData(rows),upper=new Map(),lower=new Map(),ema=new Map();
	for(const period of new Set([...entryPeriods,...exitPeriods])){
		upper.set(period,priorChannel(rows,period,'high',true));
		lower.set(period,priorChannel(rows,period,'low',false));
	}
	for(const period of emaPeriods){if(period)ema.set(period,emaSeries(rows,period));}
	return {atr,adx:trend.adx,upper,lower,ema};
}

function runTurtleImprovement2(rows,commissionRate,compound,directions,params,indicators,startIndex=0,endIndex=rows.length){
	const trader=createTrader(compound,commissionRate),upperEntry=indicators.upper.get(params.entry),lowerEntry=indicators.lower.get(params.entry);
	const upperExit=indicators.upper.get(params.exit),lowerExit=indicators.lower.get(params.exit),ema=params.ema?indicators.ema.get(params.ema):null;
	const warmup=Math.max(params.entry,params.ema*2,50);
	for(let i=startIndex;i<endIndex;i++){
		const row=rows[i],atr=indicators.atr[i];trader.mark(row);
		if(i<warmup||atr<=0)continue;
		if(trader.side===1){
			if(row.low<=trader.stop){trader.close(row,Math.min(row.open,trader.stop),'ATR 추적손절');continue;}
			if(row.close<lowerExit[i]){trader.close(row,row.close,`${params.exit}봉 채널 청산`);continue;}
			trader.stop=Math.max(trader.stop,row.close-atr*params.stop);
		}else if(trader.side===-1){
			if(row.high>=trader.stop){trader.close(row,Math.max(row.open,trader.stop),'ATR 추적손절');continue;}
			if(row.close>upperExit[i]){trader.close(row,row.close,`${params.exit}봉 채널 청산`);continue;}
			trader.stop=Math.min(trader.stop,row.close+atr*params.stop);
		}
		if(trader.side)continue;
		const trendStrong=indicators.adx[i]>=params.adx;
		const long=directions.long&&row.close>upperEntry[i]&&trendStrong&&(!ema||row.close>ema[i]);
		const short=directions.short&&row.close<lowerEntry[i]&&trendStrong&&(!ema||row.close<ema[i]);
		if(long)trader.open(row,1,atr*params.stop,params.risk);
		else if(short)trader.open(row,-1,atr*params.stop,params.risk);
	}
	return trader.finish(rows,endIndex);
}

function optimizeTurtleImprovement2(rows,commissionRate,compound,directions){
	const split=Math.floor(rows.length*.7),trainingRows=rows.slice(0,split),validationRows=rows.slice(split);
	const entries=[20,30,40,55],exits=[5,10,15],stops=[1.5,2,2.5,3],emas=[0,50,100,150],adxLevels=[0,15,20],risks=[.5,1];
	const indicators=prepareTurtleImprovementIndicators(rows,entries,exits,emas),candidates=[];
	const configurations=entries.length*exits.length*stops.length*emas.length*adxLevels.length*risks.length;
	for(const entry of entries)for(const exit of exits)for(const stop of stops)for(const ema of emas)for(const adx of adxLevels)for(const risk of risks){
		if(exit>=entry)continue;
		const params={entry,exit,stop,ema,adx,risk};
		const candidate=runTurtleImprovement2(rows,commissionRate,compound,directions,params,indicators,0,split),stats=runStats(candidate);
		if(stats.trades<8)continue;
		const score=stats.total+stats.winRate*.15-Math.abs(stats.mdd)*.35;
		candidates.push({params,stats,score});
	}
	if(!candidates.length)throw new Error('보완2 학습 구간에서 유효한 설정을 찾지 못했습니다.');
	candidates.sort((a,b)=>b.score-a.score);
	const selected=candidates[0],baseline=runTurtle(rows,commissionRate,compound,directions),full=runTurtleImprovement2(rows,commissionRate,compound,directions,selected.params,indicators),validation=runTurtleImprovement2(rows,commissionRate,compound,directions,selected.params,indicators,split,rows.length);
	full.optimization={kind:'turtleSupplement2',params:selected.params,score:selected.score,training:selected.stats,baseline:runStats(baseline),validation:runStats(validation),validationTrades:validation.trades.length,configurations,split};
	return full;
}

function runTurtleSupplement1(rows, commissionRate, compound, directions) {
	const params={entry:20,exit:10,stop:2,risk:1};
	const atr=atrSeries(rows),upperEntry=priorChannel(rows,params.entry,'high',true),lowerEntry=priorChannel(rows,params.entry,'low',false);
	const upperExit=priorChannel(rows,params.exit,'high',true),lowerExit=priorChannel(rows,params.exit,'low',false),ema=emaSeries(rows,20);
	const trader=createTrader(compound,commissionRate),baseline=runTurtle(rows,commissionRate,compound,directions,params);
	for(let i=0;i<rows.length;i++){
		const row=rows[i];trader.mark(row);
		if(i<=params.entry||!atr[i])continue;
		if(trader.side===1){
			if(row.low<=trader.stop){trader.close(row,Math.min(row.open,trader.stop),'ATR 손절');continue;}
			if(row.close<lowerExit[i]){trader.close(row,row.close,`${params.exit}봉 채널 청산`);continue;}
			const losing=row.close<trader.entry;
			if(losing&&row.close<ema[i]&&ema[i]<ema[i-1]){trader.close(row,row.close,'손실보완 EMA 반전');continue;}
			trader.stop=Math.max(trader.stop,row.close-atr[i]*params.stop);
		}else if(trader.side===-1){
			if(row.high>=trader.stop){trader.close(row,Math.max(row.open,trader.stop),'ATR 손절');continue;}
			if(row.close>upperExit[i]){trader.close(row,row.close,`${params.exit}봉 채널 청산`);continue;}
			const losing=row.close>trader.entry;
			if(losing&&row.close>ema[i]&&ema[i]>ema[i-1]){trader.close(row,row.close,'손실보완 EMA 반전');continue;}
			trader.stop=Math.min(trader.stop,row.close+atr[i]*params.stop);
		}
		if(trader.side)continue;
		if(directions.long&&row.close>upperEntry[i])trader.open(row,1,atr[i]*params.stop,params.risk);
		else if(directions.short&&row.close<lowerEntry[i])trader.open(row,-1,atr[i]*params.stop,params.risk);
	}
	const result=trader.finish(rows),baseStats=runStats(baseline),supplementStats=runStats(result);
	result.comparison={baseline:baseStats,supplement:supplementStats};
	return result;
}

function runMaCross(rows, commissionRate, compound, directions) {
	const fast = new Array(rows.length).fill(0), slow = new Array(rows.length).fill(0);
	let trader = createTrader(compound, commissionRate);
	trader.ignoreStop = true; // 골든크로스 전략은 손절 주문이 없으므로 강제청산 판단 시 손절가를 고려하지 않는다
	for (let i = 0; i < rows.length; i++) {
		const row = rows[i];
		if (i >= 10) fast[i] = rows.slice(i - 10, i).reduce((sum, item) => sum + item.close, 0) / 10;
		if (i >= 20) slow[i] = rows.slice(i - 20, i).reduce((sum, item) => sum + item.close, 0) / 20;
		trader.mark(row);
		if (i < 21) continue;
		const golden = fast[i - 1] <= slow[i - 1] && fast[i] > slow[i];
		const death = fast[i - 1] >= slow[i - 1] && fast[i] < slow[i];
		if (trader.side === 1 && death) { trader.close(row, row.close, '데드크로스'); if (directions.short) trader.open(row, -1, row.close * .02); }
		else if (trader.side === -1 && golden) { trader.close(row, row.close, '골든크로스'); if (directions.long) trader.open(row, 1, row.close * .02); }
		else if (!trader.side && golden && directions.long) trader.open(row, 1, row.close * .02);
		else if (!trader.side && death && directions.short) trader.open(row, -1, row.close * .02);
	}
	return trader.finish(rows);
}

function trendData(rows) {
	const atr = atrSeries(rows), plus = new Array(rows.length).fill(0), minus = new Array(rows.length).fill(0), adx = new Array(rows.length).fill(0);
	let smoothPlus = 0, smoothMinus = 0, smoothTr = 0, previousAdx = 0;
	for (let i = 1; i < rows.length; i++) {
		const up = rows[i].high - rows[i - 1].high, down = rows[i - 1].low - rows[i].low, tr = trueRange(rows[i], rows[i - 1]);
		const plusDm = up > down && up > 0 ? up : 0, minusDm = down > up && down > 0 ? down : 0;
		if (i === 1) { smoothTr = tr; smoothPlus = plusDm; smoothMinus = minusDm; }
		else { smoothTr += (tr - smoothTr) / 14; smoothPlus += (plusDm - smoothPlus) / 14; smoothMinus += (minusDm - smoothMinus) / 14; }
		plus[i] = smoothTr ? smoothPlus / smoothTr * 100 : 0; minus[i] = smoothTr ? smoothMinus / smoothTr * 100 : 0;
		const sum = plus[i] + minus[i], dx = sum ? Math.abs(plus[i] - minus[i]) / sum * 100 : 0;
		previousAdx = i === 1 ? dx : previousAdx + (dx - previousAdx) / 14; adx[i] = previousAdx;
	}
	return { atr, plus, minus, adx };
}

function runTrend(rows, commissionRate, compound, directions, params, endIndex = rows.length) {
	const data = trendData(rows), fast = emaSeries(rows, params.fast), slow = emaSeries(rows, params.slow), trader = createTrader(compound, commissionRate);
	for (let i = 0; i < endIndex; i++) {
		const row = rows[i]; trader.mark(row);
		const long = directions.long && i > params.slow * 2 && fast[i] > slow[i] && row.close > fast[i] && data.plus[i] > data.minus[i] && data.adx[i] >= params.adx;
		const short = directions.short && i > params.slow * 2 && fast[i] < slow[i] && row.close < fast[i] && data.minus[i] > data.plus[i] && data.adx[i] >= params.adx;
		if (trader.side === 1 && (!long || row.low <= trader.stop)) {
			trader.close(row, row.low <= trader.stop ? Math.min(row.open, trader.stop) : row.close, row.low <= trader.stop ? 'ATR 손절' : '추세 약화');
			if (short) trader.open(row, -1, data.atr[i] * params.stop);
		} else if (trader.side === -1 && (!short || row.high >= trader.stop)) {
			trader.close(row, row.high >= trader.stop ? Math.max(row.open, trader.stop) : row.close, row.high >= trader.stop ? 'ATR 손절' : '추세 약화');
			if (long) trader.open(row, 1, data.atr[i] * params.stop);
		} else if (!trader.side && long) trader.open(row, 1, data.atr[i] * params.stop);
		else if (!trader.side && short) trader.open(row, -1, data.atr[i] * params.stop);
		if (trader.side === 1) trader.stop = Math.max(trader.stop, row.close - data.atr[i] * params.stop);
		if (trader.side === -1) trader.stop = Math.min(trader.stop, row.close + data.atr[i] * params.stop);
	}
	return trader.finish(rows, endIndex);
}

/* ---------- 알트코인 급등락 추세추종 전략 (다종목 포트폴리오 · 바이낸스 USDT 무기한 선물 · 1시간봉) ----------
 * 매시간 직전 24시간 거래대금 순위 1~50위 알트만 감시한다 (BTC·ETH·BNB·SOL·XRP·TRX·스테이블·지수 제외).
 * 숏: 최근 L봉 안에 X% 이상 급등한 종목이 직전 n봉 최저가를 종가로 깨면 → 급등 후 새로 시작된 하락 추세를 추종.
 * 롱: 최근 L2봉 안에 Y% 이상 급락한 종목이 직전 m봉 최고가를 종가로 넘으면 → 급락 후 반등 추세를 추종.
 * 신호 다음 봉 시가 진입 · 손절 stop×ATR(14) · 거래당 손실을 투자 금액의 2%(risk ÷ $1,000)로 맞추는 위험 기반 수량(종목당 최대 투자 금액의 1/5)
 * · 최대 hold봉 보유 후 청산 · 동시 보유 최대 5종목 · 신호가 많으면 급등/급락 폭이 큰 종목 우선.
 */
const ALT_EXCLUDED_BASES = new Set(['BTC','ETH','BNB','SOL','XRP','TRX','USDC','FDUSD','BUSD','TUSD','USDP','DAI','USDE','USD1','RLUSD','XAU','XAG','PAXG','XAUT','EUR','GBP','BFUSD','XPT','XPD']);
const ALT_CAPITAL = 1000, ALT_TOP = 50, ALT_WARMUP_DAYS = 30, ALT_DAILY_RANK = 80, ALT_PRE_DAYS = 8, ALT_POST_DAYS = 4, ALT_POST_DAYS11 = 9; // V1.1 롱은 최대 168시간 보유 → 순위권 이탈 뒤에도 9일치 1시간봉
// 2세대 규칙 (TEST_2_REAL/alt2.py 와 같은 값 — 바꾸면 양쪽을 함께 바꿀 것)
const ALT2 = { top: 50, slots: 20, minAgeH: 168, cool: 24, atrN: 14, volBars: 24, maintenance: .005 };
const ALT_FAMILIES = [
	{ key: 'B', label: '급락 후 반등 돌파', d: 1, L: 24, X: 20, brk: 6, stop: 5, tgt: .75, mode: 'retrace', hold: 72 },
	{ key: 'M', label: '급등 추세 연장', d: 1, L: 48, X: 30, brk: 48, stop: 10, tgt: 1, mode: 'extend', hold: 72 },
];
// V1.1 (TEST_2_REAL/alt2.py FAMILIES11 · REGIME11 · regime_at · target_atr · lock_stop 와 같은 값 · 같은 계산 순서)
// 국면: 신호 봉의 BTCUSDT 선물 1시간봉 종가 > 최근 480봉(20일) 단순 평균 → 롱 신호만 / 아니면 숏 신호만
const ALT_FAMILIES11 = [
	{ key: 'U', sig: 'M', label: '급등 추세 연장', d: 1, L: 48, X: 30, brk: 6, stop: 3, be: 1.5, lock: .3, tgtAtr: 0, hold: 168 },
	{ key: 'D', sig: 'D', label: '급락 추세 연장', d: -1, L: 48, X: 10, brk: 6, stop: 4, be: 1.5, lock: .3, tgtAtr: 3, hold: 72 },
];
const ALT_REGIME11 = { symbol: 'BTCUSDT', sma: 480 };
// V1.2 (TEST_2_REAL/alt2.py FAMILIES12 · V12 · side_caps · vol_ok 와 같은 값 · 같은 계산 순서). 국면은 V1.1 과 같음
const ALT_FAMILIES12 = [
	{ key: 'M2', sig: 'M', label: '급등 추세 연장', d: 1, L: 48, X: 50, brk: 48, stop: 10, tgt: 1, mode: 'extend', hold: 72 },
	{ key: 'B2', sig: 'B', label: '거래량 급락 반등', d: 1, L: 24, X: 15, brk: 6, vn: 48, vmin: 4, stop: 3, be: 1.5, lock: .3, tgtAtr: 3, hold: 72 },
	{ key: 'P', sig: 'P', label: '급등 후 붕괴', d: -1, L: 12, X: 20, brk: 3, stop: 3, tgt: .3, mode: 'retrace', hold: 48 },
];
const ALT_V12 = { longShare: .6, shortShare: .4, newPerBar: 2 };
const altSideCaps = slots => ({ 1: Math.max(1, Math.floor(slots * ALT_V12.longShare + 1e-9)), '-1': Math.max(1, Math.floor(slots * ALT_V12.shortShare + 1e-9)) });
// 이전 AI3 (첫 버전): 이미 열린 포지션 표시용으로만 남김
const ALT_FAMILIES_AI3_OLD = [
	{ key: 'WS', sig: 'WS', label: '급등 윗꼬리 반전', d: -1, L: 12, X: 7, Y: .6, brk: 0, vn: 24, vmin: 4, stop: 2, be: 3, lock: 1, tgtAtr: 6, hold: 120 },
	{ key: 'M3', sig: 'M', label: '거래량 급등 추세', d: 1, L: 48, X: 30, brk: 48, vn: 24, vmin: 3, stop: 3, be: 2, lock: .5, tgtAtr: 6, hold: 120 },
	{ key: 'P3', sig: 'P', label: '약세장 급등 붕괴', d: -1, L: 12, X: 15, brk: 1, reg: -1, stop: 3, tgt: .3, mode: 'retrace', hold: 48 },
];
// AI3 개정 (TEST_2_REAL/alt2.py FAMILIES_AI3 · AI3 · ai3_notional 과 같은 값 · 같은 계산 순서): 연도별 새로 시작 백테스트로 고른 안정형
// 신호 강도 큰 순(V1.x 와 같은 순서) · 한 봉 새 진입 최대 2종목 · 재진입 대기 없음 · M4 는 BTC 20일선 위, P4 는 아래에서만 · 거래당 손절 위험 1.5% (P4 0.5%)
// 2026-12-23 (실거래 AI3 v32): 숏② P4 만 거래당 위험 0.5% (계열 risk) — 7년 연구에서 수익은 거의 같고 MDD −66.8% → −55.2%
// 2026-12-26 (실거래 AI3 v33, 손실은 짧게 · 이익은 크게): 숏① WS4 cut 조기 손절(수익 잠금 전 봉 마감가가 진입가보다 1×ATR 넘게 불리 → 그 봉 종가 청산)
//   · 롱① M3 lock 0 본전 잠금(2×ATR 유리 → 손절을 진입가로, 전: 진입가 + 0.5×ATR) — alt2.cut_hit · lock_reason 과 같음
// 2026-12-26 (실거래 AI3 v34, MDD 줄이기 · 진입만): 롱① M3 crowd [24, 10] 쏠림 필터(판단 봉 직전 24봉 동안 감시 대상 M3 신호 10건 이상이면 그 봉 M3 진입 안 함)
//   · maxPos 3 (M3 동시 보유 최대 3종목) — alt2.crowd_count · entry_order(block, fam_caps) 와 같음
// 2026-12-26 (실거래 AI3 v35, MDD 20% 아래 · 진입 크기만): 새 진입 금액 × 낙폭 배수(자산이 고점보다 투자 금액의 4% 넘게 낮으면 줄이기 시작, 12% 이상 0.6배)
//   × BTC 변동성 배수(BTC 1시간 로그수익 72봉 표준편차 > 그 값의 720봉 평균 × 1.6 → 0.5배) — alt2.AI3_SIZE · size_mults · btc_vol 과 같음
const ALT_FAMILIES_AI3 = [
	{ key: 'WS4', sig: 'WS', label: '급등 윗꼬리 반전', d: -1, L: 12, X: 10, Y: .6, brk: 0, vn: 24, vmin: 6, stop: 2, cut: 1, be: 2, lock: .5, tgtAtr: 6, hold: 120 },
	{ key: 'M3', sig: 'M', label: '거래량 급등 추세', d: 1, L: 48, X: 30, brk: 48, vn: 24, vmin: 3, stop: 3, be: 2, lock: 0, tgtAtr: 6, hold: 120, crowd: [24, 10], maxPos: 3 },
	{ key: 'M4', sig: 'M', label: '급등 추세 연장', d: 1, L: 48, X: 50, brk: 48, reg: 1, stop: 10, tgt: 1, mode: 'extend', hold: 72 },
	{ key: 'P4', sig: 'P', label: '급등 후 붕괴', d: -1, L: 12, X: 20, brk: 3, reg: -1, stop: 3, tgt: .3, mode: 'retrace', hold: 48, risk: .005 },
];
const ALT_AI3 = { cool: 0, slots: 5, risk: .015, newPerBar: 2 };
const ALT_AI3_SIZE = { dd: [4, 12, 0.6], bvol: [72, 720, 1.6, 0.5] }, ALT_AI3_BTC_PRE = 96; // v35 진입 크기 · BTC 변동성 계산에 시작일 30일 전보다 4일(96봉) 더 앞의 BTC 1시간봉
// 2026-12-27 (실거래 AI3 v36, 수익은 지키고 MDD 줄이기 — alt2.AI3_RISK36 · AI3_SIZE36 · AI3_PART36 · AI3_SIG 와 같은 값 · 같은 계산 순서):
//   거래당 위험 1.7%(P4 1.7%/3) · 종목 상한 투자금/종목 수 × 1.5 · 낙폭 배수 6% → 16% 0.3배 · 신호 크기 배수(판단 봉 주문 흐름 · 현물 비중 · 롱숏 쏠림) · WS4 1/3 익절
const ALT_AI3_V36 = { risk: .017, P4: .017 / 3, capMult: 1.5 };
const ALT_AI3_SIZE36 = { dd: [6, 16, 0.3], bvol: [72, 720, 1.6, 0.5] };
const ALT_AI3_PART36 = { WS4: [1, .33] }; // 계열: [진입가에서 유리한 쪽 ATR 배수, 수량 비율 (거래소 단위로 내림)]
const ALT_AI3_SIG = [ // [계열들, 특징, 비교, 경계, 배수] — 계열마다 이 순서로 곱함 (특징 자료가 없으면 그 규칙만 건너뜀)
	[['M3'], 'tbr1', '<', .509, .25],     // M3: 판단 봉 시장가 매수 비율(taker buy quote ÷ 거래대금) < 50.9% → ×0.25
	[['WS4'], 'ssh3', '<', .068, .25],    // WS4: 현물 비중(최근 3봉 현물 거래대금 ÷ 선물 거래대금, 현물 없음 = 0) < 6.8% → ×0.25
	[['M3'], 'sshr', '>=', .5, .5],       // M3: 현물 비중 순위(감시 대상 안 백분위) 상위 절반 → ×0.5
	[['M3'], 'qv24r', '>=', .93, 1.5],    // M3: 24시간 거래대금 순위 상위 7% → ×1.5
	[['M4'], 'tbr1', '<', .5155, .5],     // M4: 시장가 매수 비율 < 51.55% → ×0.5
	[['M3', 'M4'], 'gacc', '>=', 1, .5],  // 롱: 전체 계정 롱숏 비율(판단 봉 마감 5분 전) ≥ 1 → ×0.5
	[['WS4'], 'gacc', '<', 1, .5],        // 숏: 전체 계정 롱숏 비율 < 1 → ×0.5
	[['M3'], 'tposg', '<', 1, .5],        // M3: 상위 트레이더 포지션 롱숏 ÷ 전체 계정 롱숏 < 1 → ×0.5
	[['WS4'], 'oi1', '>=', .113, 1.3],    // WS4: 미결제약정 1시간 +11.3% 이상 → ×1.3
];
const ALT_SIG_LABEL = { tbr1: '판단 봉 시장가 매수 비율', ssh3: '현물 거래대금 비중(3봉)', sshr: '현물 비중 순위', qv24r: '24시간 거래대금 순위', gacc: '전체 계정 롱숏 비율', tposg: '상위 트레이더 포지션 롱숏 ÷ 전체 계정 롱숏', oi1: '미결제약정 1시간 변화' };
const altSigText = () => ['WS4', 'M3', 'M4'].map(k => `${k} ` + ALT_AI3_SIG.filter(([fs]) => fs.includes(k)).map(([, n, op, thr, m]) => `${ALT_SIG_LABEL[n]} ${op} ${thr} → ×${m}`).join(', ')).join(' / ');
const ALT_SIG_NEED = Object.fromEntries(['WS4', 'M3', 'M4', 'P4'].map(k => [k, [...new Set(ALT_AI3_SIG.filter(([fs]) => fs.includes(k)).map(x => x[1]))]]));
const ALT_SPOT_PREFIX = ['1000000', '1000', '1M']; // 선물 → 현물 짝: 접두사를 뗀 이름부터, 없으면 그대로 (alt2.spot_names)
const altSpotNames = sym => [...new Set([...ALT_SPOT_PREFIX.filter(x => sym.startsWith(x)).map(x => sym.slice(x.length)), sym])];
// AI3 종목당 포지션 금액 = min(투자금/종목 수 × 레버리지, 투자금 × 위험 비율 ÷ (손절 거리 / 가격)) — alt2.ai3_notional 과 같음
// risk: 계열 위험 비율 (없으면 ALT_AI3.risk 1.5%) — P4 는 0.5% · v36: 1.7% (P4 1.7%/3), capMult 1.5 (종목 상한 × 1.5)
function altAi3Notional(baseCap, slots, lev, stopMult, atr, px, risk, capMult = 1) {
	let ntl = baseCap / slots * lev * capMult;
	if (stopMult > 0 && altNz(atr) && atr > 0 && px > 0) ntl = Math.min(ntl, baseCap * (risk ?? ALT_AI3.risk) / (stopMult * atr / px));
	return ntl;
}
// AI3 종목별 레버리지 방식 (레버리지 방식 = 종목별): 같은 거래를 더 적은 투자 금액(증거금)으로 — alt2.AI3_PLEV · ai3_plev · ai3_base 와 같은 계산
//   종목 레버리지 = floor(1 ÷ (손절 거리 비율 + 0.05)), 1 ~ 최대 레버리지(레버리지 입력값, 1 ~ 10배) → 강제청산가가 늘 손절가보다 가격의 약 4.5% 더 멀다
//   포지션 금액은 '크기 기준 금액'(투자 금액의 1 ~ 3배, 비우면 투자 금액) 기준으로 1배 방식과 같은 식 (종목 상한도 레버리지를 곱하지 않음) · 낙폭 배수의 낙폭 %(복리 OFF)도 크기 기준 금액 대비
const ALT_AI3_PLEV = { buf: 0.05, max: 10, baseMax: 3 };
function altAi3Plev(stopMult, atr, px, lmax) {
	if (!(stopMult > 0 && altNz(atr) && atr > 0 && px > 0)) return 1;
	return Math.max(1, Math.min(Math.trunc(lmax), Math.floor(1 / (stopMult * atr / px + ALT_AI3_PLEV.buf))));
}
const altAi3Base = (capital, eq, compound, sb) => compound ? Math.max(0, eq) * sb / capital : sb; // 크기 기준 금액 (복리 ON: 평가 자산 × 크기 기준 ÷ 투자 금액)
// AI3 v35 진입 크기 — alt2.dd_pct · dd_mult · btc_vol · size_mults 와 같은 계산 · 같은 순서
const altDdPct = (eq, pk, capital, compound) => { const den = compound ? pk : capital; return den > 0 ? Math.max(0, (pk - eq) / den * 100) : 0; }; // 고점 대비 낙폭 % (OFF: 투자 금액 대비 · ON: 고점 자산 대비)
function altDdMult(pct, rule = ALT_AI3_SIZE.dd) { // 낙폭 x1% 이하 1배 · x2% 이상 m배 · 사이는 직선
	const [x1, x2, m] = rule;
	if (pct <= x1) return 1;
	return 1 - (1 - m) * Math.min(1, (pct - x1) / (x2 - x1));
}
function altBtcVol(btc, t, rule = ALT_AI3_SIZE.bvol, memo = null) { // BTC 1시간 로그수익 n봉 표준편차(모집단) v(t) > thr × v 의 N봉 평균 → hi. 빈 봉 · 기록 부족 → null (배수 1)
	const [n, N, thr] = rule;
	const vs = k => {
		if (memo && memo.has(k)) return memo.get(k);
		let v = null;
		if (k >= n && k < btc.length) {
			const xs = [];
			let ok = true;
			for (let j = k - n + 1; j <= k; j++) {
				const a = btc[j - 1], b = btc[j];
				if (!(altNz(a) && altNz(b) && a > 0 && b > 0)) { ok = false; break; }
				xs.push(Math.log(b / a));
			}
			if (ok) {
				let tot = 0;
				for (const x of xs) tot += x;
				const mu = tot / n;
				let q = 0;
				for (const x of xs) q += (x - mu) * (x - mu);
				v = Math.sqrt(q / n);
			}
		}
		if (memo) memo.set(k, v);
		return v;
	};
	const cur = vs(t);
	if (cur == null || t - N + 1 < 0) return null;
	let tot = 0;
	for (let k = t - N + 1; k <= t; k++) { const v = vs(k); if (v == null) return null; tot += v; }
	const avg = tot / N;
	return { hi: cur > thr * avg, v: cur, avg };
}
const altSizeMults = (eq, pk, capital, compound, bv, rule = ALT_AI3_SIZE) => [altDdMult(altDdPct(eq, pk, capital, compound), rule.dd), bv && bv.hi ? rule.bvol[3] : 1]; // [낙폭 배수, 변동성 배수]
// AI3 v36 신호 크기 특징 — alt2.ssh3 · rank_mid · ai3_feats · sig_mult · part_qty 와 같은 계산
// P.spot[s]: undefined = 현물 자료를 받지 못함(→ null, 규칙 건너뜀) · false = 현물 짝 없음(→ 0) · { q, c } 현물 1시간봉 거래대금 · 종가
// P.met[s]: { g, p, oi } = Map(봉 번호 → 그 봉 마감 5분 전 전체 계정 롱숏 · 상위 트레이더 포지션 롱숏 · 미결제약정)
function altSsh3(P, s, t) {
	const d = P.data[s];
	if (!d || t < 0) return null;
	let any = false, f = 0;
	for (let k = Math.max(0, t - 2); k <= t; k++) if (altNz(d.v[k])) { any = true; f += d.v[k]; }
	if (!any || !(f > 0)) return null;
	const sp = P.spot ? P.spot[s] : undefined;
	if (sp === undefined || sp === null) return null;
	if (sp === false || !altNz(sp.c[t])) return 0;
	let q = 0;
	for (let k = Math.max(0, t - 2); k <= t; k++) if (altNz(sp.q[k])) q += sp.q[k];
	return q / f;
}
function altRankMid(vals, v) { // vals 안 v 의 백분위 (같은 값은 가운데)
	let lt = 0, le = 0;
	for (const x of vals) { if (x < v) lt++; if (x <= v) le++; }
	return (lt + le) / 2 / vals.length;
}
const altVol24 = (P, s, t) => P.data[s].prefix[t + 1] - P.data[s].prefix[Math.max(0, t + 1 - ALT2.volBars)];
function altAi3Feats(P, t, s, key, univ) { // univ: 그 봉 감시 대상 종목 번호들 (altStates)
	const need = ALT_SIG_NEED[key] || [], x = {}, d = P.data[s];
	if (need.includes('tbr1')) { const q = d.v[t], b = d.tb ? d.tb[t] : NaN; x.tbr1 = altNz(q) && q > 0 && altNz(b) ? b / q : null; }
	if (need.includes('ssh3')) x.ssh3 = altSsh3(P, s, t);
	if (need.includes('sshr')) {
		const own = altSsh3(P, s, t), vals = [];
		for (const u of univ) { const v = altSsh3(P, u, t); if (v != null) vals.push(v); }
		x.sshr = own != null && vals.length >= 5 ? altRankMid(vals, own) : null;
	}
	if (need.includes('qv24r')) {
		const us = new Set(univ); us.add(s);
		const vals = [...us].map(u => altVol24(P, u, t));
		x.qv24r = vals.length >= 10 ? altRankMid(vals, altVol24(P, s, t)) : null;
	}
	const m = P.met ? P.met[s] : null, g = m ? m.g.get(t) : undefined;
	if (need.includes('gacc')) x.gacc = altNz(g) ? g : null;
	if (need.includes('tposg')) { const pv = m ? m.p.get(t) : undefined; x.tposg = altNz(pv) && altNz(g) && g > 0 ? pv / g : null; }
	if (need.includes('oi1')) { const a = m ? m.oi.get(t) : undefined, b = m ? m.oi.get(t - 1) : undefined; x.oi1 = altNz(a) && altNz(b) && b > 0 ? a / b - 1 : null; }
	return x;
}
function altSigMult(key, x) {
	let m = 1;
	for (const [fams, name, op, thr, mm] of ALT_AI3_SIG) {
		if (!fams.includes(key)) continue;
		const v = x[name];
		if (v == null) continue;
		if (op === '<' ? v < thr : v >= thr) m *= mm;
	}
	return m;
}
function altPartQty(q, frac, flt) { // 부분 익절 수량 (거래소 단위로 내림 · 최소 수량 미만이면 0 — 줄이기 전용이라 최소 주문 금액은 보지 않음)
	if (!flt) return q * frac;
	const x = altQtyFloor(q * frac, flt.step);
	return x > 0 && x >= flt.minQty && x < q ? x : 0;
}
const altUtcDay = ms => new Date(ms).toISOString().slice(0, 10);
const ALT_VERSION_FAMS = { v10: ALT_FAMILIES, v11: ALT_FAMILIES11, v12: ALT_FAMILIES12, ai3: ALT_FAMILIES_AI3 };
const ALT_FAMILY = Object.fromEntries([...ALT_FAMILIES, ...ALT_FAMILIES11, ...ALT_FAMILIES12, ...ALT_FAMILIES_AI3_OLD, ...ALT_FAMILIES_AI3].map(f => [f.key, f]));
const ALT_STRATEGY_VERSION = { altTrend: 'v10', altTrend11: 'v11', altTrend12: 'v12', ai3alt: 'ai3' };
function isAltStrategy(strategy) { return strategy in ALT_STRATEGY_VERSION; } // 알트 다종목 전략 (V1.0 · V1.1 · V1.2 · AI3)
// AI3: 이번 봉에 볼 계열 (LONG/SHORT 설정 · 계열별 BTC 국면 조건) — alt2.fams_now 와 같음
const altFamsNow = (version, reg, allowed) => ALT_VERSION_FAMS[version].filter(f => allowed.has(f.d) && (f.reg == null || f.reg === reg));
const altCache = new Map();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const altWeightLog = [], altFundingLog = [];
// 바이낸스 한도 아래로 요청 속도 제한: 일반 요청 가중치 2,400/1분 → 2,000/1분, 펀딩비 조회 500회/5분 → 450회/5분
async function altThrottle(log, weight, limit, windowMs) {
	for (;;) {
		const now = Date.now();
		while (log.length && now - log[0][0] > windowMs) log.shift();
		const used = log.reduce((sum, [, w]) => sum + w, 0);
		if (used + weight <= limit || !log.length) { log.push([now, weight]); return; }
		await sleep(Math.max(200, windowMs - (now - log[0][0]) + 50));
	}
}
async function fapiJson(path, params, weight = 1) {
	const url = new URL(`https://fapi.binance.com${path}`);
	url.search = new URLSearchParams(params);
	for (let attempt = 0; ; attempt++) {
		if (path === '/fapi/v1/fundingRate') await altThrottle(altFundingLog, 1, 450, 300000);
		else await altThrottle(altWeightLog, weight, 2000, 60000);
		let response;
		try { response = await fetch(url); }
		catch { if (attempt >= 4) throw new Error('바이낸스 선물 API에 연결하지 못했습니다. 인터넷 연결을 확인하세요.'); await sleep(1500 * (attempt + 1)); continue; }
		if (response.status === 429 || response.status === 418) { if (attempt >= 4) throw new Error('바이낸스 요청 한도를 초과했습니다. 잠시 후 다시 시도하세요.'); await sleep(30000); continue; }
		const data = await response.json().catch(() => null);
		if (!response.ok || data == null) throw new Error(`바이낸스 선물 요청 실패 (${data?.code ?? response.status}): ${data?.msg ?? '요청을 확인하세요.'}`);
		return data;
	}
}
async function mapLimit(items, limit, fn) {
	const results = new Array(items.length);
	let next = 0;
	await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (next < items.length) { const index = next++; results[index] = await fn(items[index], index); }
	}));
	return results;
}
async function fetchFuturesKlines(symbol, interval, startMs, endMs) { // [startMs, endMs) 구간, 남은 봉 수에 맞춰 가중치가 낮은 limit 사용
	const key = `${symbol}|${interval}|${startMs}|${endMs}`;
	if (altCache.has(key)) return altCache.get(key);
	const step = interval === '1d' ? DAY : HOUR, rows = [];
	let cursor = startMs;
	while (cursor < endMs) {
		const remaining = Math.ceil((endMs - cursor) / step);
		const limit = remaining < 100 ? 99 : remaining < 500 ? 499 : 1000, weight = limit === 99 ? 1 : limit === 499 ? 2 : 5;
		const data = await fapiJson('/fapi/v1/klines', { symbol, interval, startTime: String(cursor), endTime: String(endMs - 1), limit: String(limit) }, weight);
		if (!Array.isArray(data) || !data.length) break;
		for (const k of data) rows.push({ time: Number(k[0]), open: Number(k[1]), high: Number(k[2]), low: Number(k[3]), close: Number(k[4]), volume: Number(k[5]), quoteVolume: Number(k[7]), takerBuyQuote: k.length > 10 ? Number(k[10]) : NaN });
		cursor = Number(data[data.length - 1][0]) + step;
		if (data.length < limit) break;
	}
	altCache.set(key, rows);
	return rows;
}
async function fetchFundingRange(symbol, startMs, endMs) { // [startMs, endMs] 구간의 펀딩비 이벤트
	const key = `funding|${symbol}|${startMs}|${endMs}`;
	if (altCache.has(key)) return altCache.get(key);
	const events = [];
	let cursor = startMs;
	while (cursor <= endMs) {
		const data = await fapiJson('/fapi/v1/fundingRate', { symbol, startTime: String(cursor), endTime: String(endMs), limit: '1000' }, 1);
		if (!Array.isArray(data) || !data.length) break;
		for (const item of data) events.push({ time: Math.round(Number(item.fundingTime) / 60000) * 60000, rate: Number(item.fundingRate) });
		if (data.length < 1000) break;
		cursor = Number(data[data.length - 1].fundingTime) + 1;
	}
	altCache.set(key, events);
	return events;
}
function isEligibleAlt(info) {
	return info.contractType === 'PERPETUAL' && info.quoteAsset === 'USDT' && info.status === 'TRADING' && (info.underlyingType ?? 'COIN') === 'COIN'
		&& !ALT_EXCLUDED_BASES.has(info.baseAsset) && /^[A-Z0-9]+$/.test(info.symbol);
}
// 매시간 순위에 들 수 있는 종목·구간만 1시간봉을 받는다: 날짜별 일봉 거래대금 상위 ALT_DAILY_RANK 위 안에 든 날의
// 앞 ALT_PRE_DAYS일(지표 준비) ~ 뒤 ALT_POST_DAYS일(최대 보유 시간) 구간. 전 종목 1년치를 받는 것과 결과가 같고 요청량은 약 40%.
// (오늘 거래량 순위로 고르면 과거 시점에는 알 수 없는 정보가 섞이므로 날짜별 순위를 사용)
async function loadAltUniverse(startMs, endMs, progress, postDays = ALT_POST_DAYS) {
	const warmStart = startMs - ALT_WARMUP_DAYS * DAY;
	progress('선물 종목 목록 수집 중');
	const info = await fapiJson('/fapi/v1/exchangeInfo', {}, 1);
	const eligible = info.symbols.filter(isEligibleAlt).map(item => item.symbol);
	const onboard = new Map(info.symbols.filter(isEligibleAlt).map(item => [item.symbol, item.onboardDate ?? null]));
	const filters = new Map(info.symbols.filter(isEligibleAlt).map(item => [item.symbol, altMarketFilters(item)]));
	let done = 0;
	const daily = await mapLimit(eligible, 6, async symbol => { const rows = await fetchFuturesKlines(symbol, '1d', warmStart, endMs); progress(`알트 ${eligible.length}종목 일봉 거래대금 수집 ${++done}/${eligible.length}`); return rows; });
	const dayCount = Math.ceil((endMs - warmStart) / DAY), volumes = Array.from({ length: dayCount }, () => []);
	daily.forEach((rows, index) => rows.forEach(row => { const j = Math.round((row.time - warmStart) / DAY); if (j >= 0 && j < dayCount) volumes[j].push([row.quoteVolume, index]); }));
	const windows = eligible.map(() => new Uint8Array(dayCount));
	volumes.forEach((list, j) => {
		list.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
		for (const [, index] of list.slice(0, ALT_DAILY_RANK)) windows[index].fill(1, Math.max(0, j - ALT_PRE_DAYS), Math.min(dayCount, j + postDays + 1));
	});
	const symbols = [], runs = [];
	eligible.forEach((symbol, index) => {
		const w = windows[index], list = [];
		for (let j = 0; j < dayCount; j++) if (w[j]) { let k = j; while (k + 1 < dayCount && w[k + 1]) k++; list.push([warmStart + j * DAY, Math.min(endMs, warmStart + (k + 1) * DAY)]); j = k; }
		if (list.length) { symbols.push(symbol); runs.push(list); }
	});
	done = 0;
	const hourly = await mapLimit(symbols, 6, async (symbol, index) => {
		const rows = [];
		for (const [a, b] of runs[index]) rows.push(...await fetchFuturesKlines(symbol, '1h', a, b));
		progress(`알트 ${symbols.length}종목 1시간봉 수집 ${++done}/${symbols.length} (1시간봉 약 5분 + 펀딩비 약 5분, 이후 재실행은 캐시 사용)`);
		return rows;
	});
	return { symbols, hourly, warmStart, eligibleCount: eligible.length, onboard, filters, runs };
}
// ---- AI3 v36 자료: 현물 1시간봉 (선물 1시간봉과 같은 구간) · 선물 5분 통계 (진입한 종목 · 판단 봉 날짜만, 공개 데이터 일별 zip · 최근 사흘은 선물 API) ----
const altSpotLog = [];
async function spotJson(path, params, weight = 2) {
	const url = new URL(`https://api.binance.com${path}`);
	url.search = new URLSearchParams(params);
	for (let attempt = 0; ; attempt++) {
		await altThrottle(altSpotLog, weight, 3000, 60000);
		let response;
		try { response = await fetch(url); }
		catch { if (attempt >= 4) throw new Error('바이낸스 현물 API에 연결하지 못했습니다. 인터넷 연결을 확인하세요.'); await sleep(1500 * (attempt + 1)); continue; }
		if (response.status === 429 || response.status === 418) { if (attempt >= 4) throw new Error('바이낸스 요청 한도를 초과했습니다. 잠시 후 다시 시도하세요.'); await sleep(30000); continue; }
		const data = await response.json().catch(() => null);
		if (!response.ok || data == null) throw new Error(`바이낸스 현물 요청 실패 (${data?.code ?? response.status}): ${data?.msg ?? '요청을 확인하세요.'}`);
		return data;
	}
}
async function fetchSpotKlines(symbol, startMs, endMs) { // [startMs, endMs) 현물 1시간봉: 시각 · 종가 · 거래대금
	const key = `spot|${symbol}|${startMs}|${endMs}`;
	if (altCache.has(key)) return altCache.get(key);
	const rows = [];
	let cursor = startMs;
	while (cursor < endMs) {
		const data = await spotJson('/api/v3/klines', { symbol, interval: '1h', startTime: String(cursor), endTime: String(endMs - 1), limit: '1000' }, 2);
		if (!Array.isArray(data) || !data.length) break;
		for (const k of data) rows.push({ time: Number(k[0]), close: Number(k[4]), quoteVolume: Number(k[7]) });
		cursor = Number(data[data.length - 1][0]) + HOUR;
		if (data.length < 1000) break;
	}
	altCache.set(key, rows);
	return rows;
}
async function altLoadSpot(P, runs, progress) { // P.spot 채우기 (현물 짝 = 지금 현물 거래소 목록에 있는 이름, alt2.spot_names 순서)
	let names;
	try { names = new Set((await spotJson('/api/v3/exchangeInfo', {}, 20)).symbols.map(x => x.symbol)); }
	catch (error) { P.spot = null; return { ok: false, msg: error.message, paired: 0, failed: 0 }; }
	P.spot = new Array(P.symbols.length);
	let done = 0, paired = 0, failed = 0;
	await mapLimit(P.symbols, 6, async (sym, i) => {
		const nm = altSpotNames(sym).find(x => names.has(x));
		if (!nm) P.spot[i] = false;
		else {
			try {
				const q = new Float64Array(P.T).fill(NaN), c = new Float64Array(P.T).fill(NaN);
				for (const [a, b] of runs[i]) for (const r of await fetchSpotKlines(nm, a, b)) {
					const t = Math.round((r.time - P.gridStart) / HOUR);
					if (t >= 0 && t < P.T && (r.time - P.gridStart) % HOUR === 0) { q[t] = r.quoteVolume; c[t] = r.close; }
				}
				P.spot[i] = { q, c }; paired++;
			} catch { failed++; }
		}
		progress(`현물 1시간봉 수집 ${++done}/${P.symbols.length} (AI3 v36 현물 비중 · 이후 재실행은 캐시 사용)`);
	});
	return { ok: true, paired, failed };
}
const ALT_MET_VISION = 'https://data.binance.vision/data/futures/um/daily/metrics';
async function fetchMetricsDay(symbol, day) { // 그날(UTC) 5분 통계 [[시각 ms, 미결제약정, 전체 계정 롱숏, 상위 트레이더 포지션 롱숏]] (없으면 [])
	const key = `met|${symbol}|${day}`;
	if (altCache.has(key)) return altCache.get(key);
	let response = null;
	for (let attempt = 0; ; attempt++) {
		try { response = await fetch(`${ALT_MET_VISION}/${symbol}/${symbol}-metrics-${day}.zip`); break; }
		catch { if (attempt >= 2) throw new Error('바이낸스 공개 데이터(data.binance.vision)에 연결하지 못했습니다.'); await sleep(1500 * (attempt + 1)); }
	}
	let rows = [];
	const num = x => (x == null || x.trim() === '' ? NaN : Number(x));
	if (response.ok) {
		const text = await scalpUnzip(await response.arrayBuffer());
		for (const line of text.split('\n')) {
			const c = line.split(',');
			if (c.length < 8 || !(c[0].charCodeAt(0) >= 48 && c[0].charCodeAt(0) <= 57)) continue;
			const ms = Date.parse(c[0].trim().replace(' ', 'T') + 'Z');
			if (Number.isFinite(ms)) rows.push([ms, num(c[2]), num(c[6]), num(c[5])]);
		}
	} else if (response.status === 404 && Date.parse(day + 'T00:00:00Z') >= Date.now() - 3 * DAY) { // 아직 공개 파일이 없는 최근 날: 선물 API (최근 30일만)
		const a = Date.parse(day + 'T00:00:00Z'), by = new Map();
		const get = async (path, field, j) => {
			const list = await fapiJson(path, { symbol, period: '5m', startTime: String(a), endTime: String(a + DAY - 1), limit: '500' }, 1);
			for (const x of Array.isArray(list) ? list : []) { const ms = Number(x.timestamp); if (!by.has(ms)) by.set(ms, [ms, NaN, NaN, NaN]); by.get(ms)[j] = Number(x[field]); }
		};
		await get('/futures/data/openInterestHist', 'sumOpenInterest', 1);
		await get('/futures/data/globalLongShortAccountRatio', 'longShortRatio', 2);
		await get('/futures/data/topLongShortPositionRatio', 'longShortRatio', 3);
		rows = [...by.values()].sort((x, y) => x[0] - y[0]);
	} else if (response.status !== 404) throw new Error(`바이낸스 공개 데이터 요청 실패 (${response.status})`);
	altCache.set(key, rows);
	return rows;
}
async function altLoadMet(P, need, progress) { // need: ['종목 번호|UTC 날짜'] → P.met 채우기 (받은 날 · 못 받은 날 모두 다시 받지 않음) → 새로 확인한 날 수
	const todo = [...new Set(need)].filter(k => !P.metDays.has(k));
	if (!todo.length) return 0;
	let done = 0;
	await mapLimit(todo, 6, async key => {
		const [si, day] = key.split('|'), s = Number(si);
		let rows = null;
		try { rows = await fetchMetricsDay(P.symbols[s], day); } catch { rows = null; P.metFailed = (P.metFailed || 0) + 1; }
		if (rows && rows.length) {
			const m = P.met[s] || (P.met[s] = { g: new Map(), p: new Map(), oi: new Map() });
			for (const [ms, oi, g, pv] of rows) {
				if (Math.round(ms / 60000) % 60 !== 55) continue; // 봉 마감 5분 전 (hh:55) 값만
				const t = Math.round((ms - 55 * 60000 - P.gridStart) / HOUR);
				if (t < 0 || t >= P.T) continue;
				if (altNz(oi)) m.oi.set(t, oi);
				if (altNz(g)) m.g.set(t, g);
				if (altNz(pv)) m.p.set(t, pv);
			}
		}
		P.metDays.add(key);
		progress(`롱숏 비율 · 미결제약정 5분 통계 ${++done}/${todo.length} (AI3 v36 신호 크기 · 진입 판단 봉 날짜만)`);
	});
	return todo.length;
}
// 거래소 시장가 수량 규칙 (실거래 binance_client.market_qty · alt2.market_filters 와 같은 우선순위)
function altMarketFilters(item) {
	const f = Object.fromEntries((item.filters || []).map(x => [x.filterType, x]));
	const lot = f.LOT_SIZE || {}, mlot = f.MARKET_LOT_SIZE || {};
	const step = Number(mlot.stepSize || lot.stepSize || 0) > 0 ? (mlot.stepSize || lot.stepSize) : (lot.stepSize || '0');
	const minQty = Number(mlot.minQty || lot.minQty || 0) > 0 ? Number(mlot.minQty || lot.minQty) : Number(lot.minQty || 0);
	return { step: String(step), minQty, maxQty: Number(mlot.maxQty || lot.maxQty || 0), minNotional: Number(f.MIN_NOTIONAL?.notional ?? 5) };
}
// 수량 내림 (alt2.qty_floor 와 같은 계산: 단위의 100만분의 1 이내 부족분은 올림)
function altQtyFloor(value, stepText) {
	const step = Number(stepText);
	if (!(step > 0)) return value;
	const decimals = (stepText.split('.')[1] || '').replace(/0+$/, '').length;
	const units = value / step;
	let n = Math.floor(units);
	if (units - n > 1 - 1e-6) n += 1;
	return Number((n * step).toFixed(decimals));
}
function altOrderQty(ntl, px, flt) {
	if (!flt) return ntl / px;
	let q = altQtyFloor(ntl / px, flt.step);
	if (flt.maxQty > 0 && q > flt.maxQty) q = altQtyFloor(flt.maxQty, flt.step);
	return q <= 0 || q < flt.minQty || q * px < flt.minNotional ? 0 : q;
}
function altPrepare(symbols, hourly, gridStart, gridEnd, onboard = new Map()) {
	const T = Math.floor((gridEnd - gridStart) / HOUR) + 1, S = symbols.length, times = new Float64Array(T);
	for (let t = 0; t < T; t++) times[t] = gridStart + t * HOUR;
	const make = () => { const a = new Float64Array(T); a.fill(NaN); return a; };
	const data = hourly.map(rows => {
		const o = make(), h = make(), l = make(), c = make(), v = make(), tb = make();
		for (const row of rows) { const t = Math.round((row.time - gridStart) / HOUR); if (t < 0 || t >= T) continue; o[t] = row.open; h[t] = row.high; l[t] = row.low; c[t] = row.close; v[t] = row.quoteVolume; tb[t] = row.takerBuyQuote == null ? NaN : row.takerBuyQuote; }
		// 24시간 거래대금 = 누적합 차이 (alt2.py Grid.vol24 와 같은 계산 순서)
		const prefix = new Float64Array(T + 1);
		let acc = 0;
		for (let t = 0; t < T; t++) { acc += Number.isNaN(v[t]) ? 0 : v[t]; prefix[t + 1] = acc; }
		return { o, h, l, c, v, tb, prefix };
	});
	return { symbols, data, T, S, times, gridStart, onboard };
}
// ---- 2세대 규칙 (TEST_2_REAL/alt2.py 와 한 줄씩 같은 계산: 실거래·비교 기능과 거래 단위로 일치해야 함) ----
const altNz = x => x !== undefined && x !== null && !Number.isNaN(x);
function altAtrAt(h, l, c, t, n = ALT2.atrN) { // 최근 14봉 True Range 단순 평균 (빈 봉 있으면 NaN)
	if (t - n < 0) return NaN;
	let total = 0;
	for (let k = t - n + 1; k <= t; k++) {
		const hk = h[k], lk = l[k], pc = c[k - 1];
		if (!(altNz(hk) && altNz(lk) && altNz(pc))) return NaN;
		total += Math.max(hk - lk, Math.abs(hk - pc), Math.abs(lk - pc));
	}
	return total / n;
}
function altVolOk(fam, v, t) { // V1.2 거래량 확인: 신호 봉 거래대금 ≥ 직전 vn봉 평균 × vmin (빈 봉·평균 0 이면 신호 없음)
	if (!fam.vmin) return true;
	const n = fam.vn;
	if (!v || t - n < 0 || !altNz(v[t])) return false;
	let total = 0;
	for (let k = t - n; k < t; k++) { if (!altNz(v[k])) return false; total += v[k]; }
	const mean = total / n;
	return mean > 0 && v[t] / mean >= fam.vmin;
}
function altSignalAt(fam, h, l, c, t, v = null) { // 봉 t 종가 기준 [신호 강도 %, 기준가] 또는 null (v: 거래대금, V1.2 거래량 확인용)
	const L = fam.L, brk = fam.brk;
	if (t - Math.max(L, brk) < 0) return null;
	const base = c[t - L], close = c[t];
	if (!(altNz(base) && altNz(close)) || base <= 0) return null;
	const kind = fam.sig ?? fam.key;
	if (kind === 'WS') { // AI3 급등 윗꼬리 반전 (숏): 최근 L봉 최고가 / L봉 전 종가 −1 ≥ X · 신호 봉 윗꼬리 비율 ≥ Y
		let high = -Infinity;
		for (let k = t - L + 1; k <= t; k++) { if (!altNz(h[k])) return null; high = Math.max(high, h[k]); }
		if (!altNz(l[t])) return null;
		const rng = h[t] - l[t];
		if (!(rng > 0) || (h[t] - close) / rng < fam.Y) return null;
		const mag = (high / base - 1) * 100;
		return mag >= fam.X && altVolOk(fam, v, t) ? [mag, base] : null;
	}
	if (kind === 'D' || kind === 'P') { // 숏: 종가 < 직전 brk봉 최저가 (D 급락 추세 연장 V1.1 · P 급등 후 붕괴 V1.2)
		let priorLow = Infinity;
		for (let k = t - brk; k < t; k++) { if (!altNz(l[k])) return null; priorLow = Math.min(priorLow, l[k]); }
		if (!(close < priorLow)) return null;
		let mag;
		if (kind === 'D') mag = (1 - close / base) * 100;
		else {
			let high = -Infinity;
			for (let k = t - L + 1; k <= t; k++) { if (!altNz(h[k])) return null; high = Math.max(high, h[k]); }
			mag = (high / base - 1) * 100;
		}
		return mag >= fam.X && altVolOk(fam, v, t) ? [mag, base] : null;
	}
	let prior = -Infinity;
	for (let k = t - brk; k < t; k++) { if (!altNz(h[k])) return null; prior = Math.max(prior, h[k]); }
	if (!(close > prior)) return null;
	let mag;
	if (kind === 'B') {
		let low = Infinity;
		for (let k = t - L + 1; k <= t; k++) { if (!altNz(l[k])) return null; low = Math.min(low, l[k]); }
		mag = (1 - low / base) * 100;
	} else mag = (close / base - 1) * 100;
	return mag >= fam.X && altVolOk(fam, v, t) ? [mag, base] : null;
}
// 계열별 익절가: tgtAtr 이 있으면 ATR 배수(V1.1 · V1.2 B2), 아니면 되돌림/연장(V1.0 · V1.2 M2·P) — alt2.target_of 와 같음
const altTargetOf = (fam, entry, base, atr, d) => 'tgtAtr' in fam ? altTargetAtr(fam, entry, atr, d) : altTargetPrice(fam, entry, base, d);
function altTargetPrice(fam, entry, base, d) {
	if (fam.tgt <= 0 || !altNz(base)) return null;
	if (fam.mode === 'retrace') return d * (base - entry) > 0 ? entry + fam.tgt * (base - entry) : null;
	const mv = Math.abs(entry - base);
	if (mv <= 0) return null;
	const t = entry + d * fam.tgt * mv;
	return t > 0 ? t : null;
}
function altRegimeAt(btc, t, n = ALT_REGIME11.sma) { // V1.1 국면: 1 롱 / -1 숏 / null (BTC 빈 봉 → 진입 없음)
	if (!btc || t - n + 1 < 0) return null;
	let total = 0;
	for (let k = t - n + 1; k <= t; k++) { const x = btc[k]; if (!altNz(x)) return null; total += x; }
	return btc[t] > total / n ? 1 : -1;
}
function altTargetAtr(fam, entry, atr, d) {
	if (!fam.tgtAtr || !altNz(atr)) return null;
	const x = entry + d * fam.tgtAtr * atr;
	return x > 0 ? x : null;
}
function altLockStop(Q, fam, h, l) { // V1.1 봉 마감: 진입 후 최고가(숏은 최저가)가 진입가 ± be×ATR 에 닿았으면 손절을 진입가 ± lock×ATR 로 (한 번만)
	const d = Q.d, a = Q.a;
	if (!(fam.be && altNz(a) && a > 0)) return null;
	if (d > 0) { if (altNz(h) && h > Q.ext) Q.ext = h; }
	else if (altNz(l) && l < Q.ext) Q.ext = l;
	if (Q.armed || d * (Q.ext - Q.e) < fam.be * a) return null;
	Q.armed = true;
	const ns = Q.e + d * fam.lock * a;
	if (Q.stop == null || d * (ns - Q.stop) > 0) { Q.stop = ns; return ns; }
	return null;
}
// 수익 잠금으로 옮긴 손절의 청산 이름: 잠금 가격이 진입가(lock 0, AI3 M3)면 '본전 손절' (alt2.lock_reason 과 같음)
const altLockReason = fam => fam && fam.lock === 0 ? '본전 손절' : '수익 잠금 청산';
// AI3 조기 손절: 계열에 cut 이 있고 수익 잠금 전이고 봉 마감가가 진입가보다 cut×ATR 넘게 불리 (alt2.cut_hit 과 같음)
const altCutHit = (fam, d, entry, atr, close, armed) => !!(fam && fam.cut) && !armed && altNz(atr) && atr > 0 && altNz(close) && d * (close - entry) < -fam.cut * atr;
const altLiqPrice = (entry, d, lev) => lev <= 1 ? null : d > 0 ? entry * (1 - 1 / lev) / (1 - ALT2.maintenance) : entry * (1 + 1 / lev) / (1 + ALT2.maintenance);
function altStates(P, t, fams = ALT_FAMILIES, sides = null) { // 봉 t 의 감시 대상(거래대금 1~50위 · 상장 168시간 이상)과 신호 (sides: V1.1 볼 방향)
	const { data, symbols, times, onboard } = P, live = [];
	for (let s = 0; s < data.length; s++) if (altNz(data[s].c[t])) live.push([data[s].prefix[t + 1] - data[s].prefix[Math.max(0, t + 1 - ALT2.volBars)], symbols[s], s]);
	live.sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
	const out = [];
	for (let i = 0; i < live.length && i < ALT2.top; i++) {
		const [, sym, s] = live[i], ob = onboard.get(sym);
		if (ob == null || times[t] - ob < ALT2.minAgeH * HOUR) continue;
		const { h, l, c, v } = data[s], signals = [];
		for (const fam of fams) { if (sides && !sides.has(fam.d)) continue; const x = altSignalAt(fam, h, l, c, t, v); if (x) signals.push([x[0], x[1], fam.key]); }
		out.push({ s, sym, rank: i + 1, atr: altAtrAt(h, l, c, t), signals });
	}
	return out;
}
// AI3 v34 쏠림 필터: 봉 t 의 감시 대상(altStates 와 같은 기준) 중 계열 fam 신호가 난 종목 수 — alt2.crowd_count 와 같음 (t < 0 이면 0)
const altCrowdCount = (P, t, fam) => t < 0 ? 0 : altStates(P, t, [fam]).filter(x => x.signals.length).length;
function altCandidates(states, fams = ALT_FAMILIES, prio = false) { // V1.x: 신호 강도 큰 순 → 같으면 종목명 역순 → 목록 앞 신호 먼저. AI3(prio): 계열 순 → 신호 강도 큰 순 → 종목명 순
	const order = Object.fromEntries(fams.map((f, i) => [f.key, i])), out = [];
	for (const x of states) for (const [mag, base, k] of x.signals) out.push({ mag, sym: x.sym, s: x.s, k, base, atr: x.atr });
	if (prio) out.sort((a, b) => order[a.k] - order[b.k] || b.mag - a.mag || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
	else out.sort((a, b) => b.mag - a.mag || (a.sym < b.sym ? 1 : a.sym > b.sym ? -1 : 0) || order[a.k] - order[b.k]);
	return out;
}
// 레버리지 L배: 종목당 증거금 = (복리 ON: 평가 자산 / OFF: 투자 금액) / 최대 종목 수(slots) (격리 마진), 포지션 = 증거금 × L. P.filters 가 있으면 거래소 수량 단위로 내림.
// 새 진입은 사용 가능 잔고(지갑 잔고 - 사용 중 증거금) 안에서만. 청산가(유지증거금 0.5%)가 손절보다 가까우면 먼저 강제청산.
// 평가 자산이 0 이하가 되면 전 포지션 정리 후 거래 중단.
function altSimulate(P, t0, t1, fee, leverage = 1, capital = ALT_CAPITAL, compound = false, slots = ALT2.slots, version = 'v10', directions = null, opts = {}) {
	const ai3 = version === 'ai3', { data, symbols, times } = P, lev = leverage, cool = ai3 ? ALT_AI3.cool : ALT2.cool;
	const v12 = version === 'v12', v11 = version === 'v11' || v12, fams = ALT_VERSION_FAMS[version]; // v11: BTC 국면 · 수익 잠금 (V1.1 · V1.2)
	const locking = v11 || ai3; // 수익 잠금 (V1.1 · V1.2 · AI3)
	const caps = v12 ? altSideCaps(slots) : null;
	const allowed = new Set([[1, 'long'], [-1, 'short']].filter(([, k]) => !directions || directions[k] !== false).map(([x]) => x));
	const symLev = ai3 && opts.levMode === 'sym', sb = symLev ? (Number(opts.sizeBase) || capital) : null; // AI3 종목별 레버리지 방식 · 크기 기준 금액 (비우면 투자 금액) — alt2.simulate lev_mode · size_base
	let cash = capital, pending = [], pos = [], fundingTotal = 0, halted = false, liquidations = 0;
	const lastExit = new Map(), trades = [], equityCurve = [];
	// 실거래 최소 투자 금액 안내용 기록 (결과 계산에는 영향 없음): 진입 시도마다 '주문되려면 필요한 투자 금액 = 투자 금액 × 최소 주문 수량 ÷ 전략이 정한 수량(잔고 부족 · 단위 내림 전)'.
	// 최소 주문 미만으로 건너뛴 신호가 다음 봉에도 이어지면 같은 신호로 보고 한 번만 센다.
	const minOrder = { need: [], skipped: 0, noRule: 0, cashShort: 0 }, lastSkip = new Map();
	// AI3 v34 쏠림 필터: 판단 봉 t 직전 fam.crowd[0] 봉(t 제외)의 감시 대상 계열 신호 수 합 (봉별 수는 한 번만 계산) — alt2.simulate crowd_sum 과 같음
	const crowdMemo = new Map();
	let pk = null; // AI3 v35: 봉 마감 자산 고점 (첫 봉부터) — alt2.simulate pk 와 같음
	const metNeed = new Set(); // AI3 v36: 신호 크기에 필요한데 아직 받지 않은 5분 통계 ('종목 번호|UTC 날짜') — runAltBacktest 가 받아서 다시 계산
	const bvMemo = new Map(), btcV = P.btcVol || P.btc, btcOff = P.btcVol ? P.btcVolOff : 0; // BTC 변동성: 시작 30일 전보다 앞 봉까지 받은 배열 (없으면 국면용 배열)
	const crowdSum = (t, fam) => {
		let n = 0;
		for (let k = t - fam.crowd[0]; k < t; k++) {
			const key = fam.key + '|' + k;
			let v = crowdMemo.get(key);
			if (v === undefined) { v = altCrowdCount(P, k, ALT_FAMILY[fam.key]); crowdMemo.set(key, v); }
			n += v;
		}
		return n;
	};
	const closeTrade = (Q, t, price, reason) => {
		const g = Q.d * (price - Q.e) * Q.q - Q.q * price * fee;
		cash += g; Q.pnl += g; Q.fees += Q.q * price * fee; lastExit.set(Q.s, t);
		const fam = ALT_FAMILY[Q.k];
		trades.push({ symbol: symbols[Q.s], s: Q.s, entryTime: times[Q.t], exitTime: times[t], entryBar: Q.t, exitBar: t, side: Q.d > 0 ? '롱' : '숏', d: Q.d,
			entry: Q.e, exit: price, qty: Q.q0 ?? Q.q, notional: Q.ntl, lev: Q.lev, reason: `[${symbols[Q.s].replace(/USDT$/, '')}] ${reason}${Q.part ? ' (1/3 익절 후)' : ''}`, pnl: Q.pnl, funding: Q.fund,
			fees: Q.fees, fam: Q.k, famLabel: fam.label, signal: Q.mag, stop: Q.stop0, target: Q.tgt, sigMult: Q.sig,
			...(Q.part ? { partPrice: Q.part[0], partQty: Q.part[1], partTime: times[Q.part[2]], exitQty: Q.q } : {}) });
	};
	for (let t = t0; t < t1; t++) {
		if (pending.length) {
			const eqNow = cash + pos.reduce((sum, Q) => sum + Q.d * (Q.last - Q.e) * Q.q, 0);
			let mDd = 1, mBv = 1; // AI3 v35 진입 크기 배수 (판단 봉 t-1 마감 기준)
			if (ai3 && pk != null) [mDd, mBv] = altSizeMults(eqNow, pk, symLev ? sb : capital, compound, btcV ? altBtcVol(btcV, t - 1 + btcOff, ALT_AI3_SIZE.bvol, bvMemo) : null, ALT_AI3_SIZE36); // v36: 낙폭 6 → 16% · 0.3배
			for (const [s, k, mag, nAtr, base, mSig] of pending) {
				const px = data[s].o[t];
				if (!altNz(px)) continue;
				const fam = ALT_FAMILY[k], d = fam.d;
				if (ai3 && !(altNz(nAtr) && nAtr > 0)) continue; // 실거래와 같음: ATR 을 못 구하면 진입 안 함
				const margin = (compound ? Math.max(0, eqNow) : capital) / slots;
				let ntl = margin * lev;
				const plev = symLev ? altAi3Plev(fam.stop, nAtr, px, lev) : lev; // 이 포지션의 거래소 레버리지 (종목별 방식: 손절 거리로 정함)
				if (ai3) ntl = altAi3Notional(symLev ? altAi3Base(capital, eqNow, compound, sb) : compound ? Math.max(0, eqNow) : capital, slots, symLev ? 1 : lev, fam.stop, nAtr, px, k === 'P4' ? ALT_AI3_V36.P4 : ALT_AI3_V36.risk, ALT_AI3_V36.capMult); // AI3 v36: 거래당 손절 위험 1.7% (P4 1.7%/3) · 종목 상한 × 1.5
				const want = ai3 ? ntl * mDd * mBv * mSig : ntl; // 전략이 정한 주문 금액 (잔고 부족으로 줄기 전, AI3 는 진입 크기 · 신호 크기 배수 포함) — 최소 주문 안내용
				const avail = cash - pos.reduce((sum, Q) => sum + Q.ntl / Q.lev, 0); // 사용 중 증거금 = 포지션마다 금액 ÷ 그 포지션 레버리지
				ntl = Math.min(ntl, Math.max(0, avail) * plev);
				if (ai3) { // AI3 v35: × 낙폭 배수 × BTC 변동성 배수 (alt2.simulate 와 같은 순서 — 투자금 여유로 줄인 뒤) · v36: × 신호 크기 배수
					ntl = ntl * mDd * mBv;
					ntl = ntl * mSig;
				}
				if (ntl <= 0) continue;
				const flt = P.filters ? P.filters[s] : null; // 거래소 수량 단위로 내림 (실거래 · alt2.order_qty 와 같은 계산)
				const q = altOrderQty(ntl, px, flt);
				if (!flt) minOrder.noRule++;
				else {
					const need = capital * minOrderQty(px, flt) / (want / px);
					if (q > 0) minOrder.need.push(need);
					else if (need <= capital + 1e-9) minOrder.cashShort++; // 잔고가 모자라 줄어든 주문: 투자 금액을 늘려도 같은 비율이라 최소 주문 안내에서 제외
					else { const key = s + '|' + k; if (lastSkip.get(key) !== t - 1) { minOrder.need.push(need); minOrder.skipped++; } lastSkip.set(key, t); }
				}
				if (q <= 0) continue;
				if (P.filters) ntl = q * px;
				cash -= ntl * fee;
				const dist = fam.stop > 0 && altNz(nAtr) ? fam.stop * nAtr : 0;
				const stop = dist > 0 ? px - d * dist : null;
				const tgt = altTargetOf(fam, px, base, nAtr, d);
				let pt = null, pq = null;
				if (ai3 && ALT_AI3_PART36[k]) { // AI3 v36 부분 익절: 진입가 ± trig×ATR 에 수량 frac (거래소 단위로 내림 · 최소 수량 미만이면 없음)
					const [trig, frac] = ALT_AI3_PART36[k];
					pq = altPartQty(q, frac, flt);
					pt = pq > 0 ? px + d * trig * nAtr : null;
				}
				pos.push({ s, d, k, e: px, q, ntl, stop, stop0: stop, tgt, lev: plev, liq: altLiqPrice(px, d, plev), t,
					pnl: -ntl * fee, fees: ntl * fee, fund: 0, last: px, mag, a: nAtr, ext: px, armed: false, q0: q, pt, pq, part: null, sig: mSig });
			}
			pending = [];
		}
		const keep = [];
		for (const Q of pos) {
			const { o, h, l, c, f } = data[Q.s];
			if (!altNz(c[t])) { keep.push(Q); continue; }
			if (f && f[t] && Q.t < t) { const pay = Q.q * o[t] * f[t] * Q.d; cash -= pay; Q.pnl -= pay; Q.fund += pay; fundingTotal += pay; }
			const lq = Q.liq, st = Q.stop, d = Q.d;
			if (lq != null) {
				const hit = st == null ? ((d > 0 && l[t] <= lq) || (d < 0 && h[t] >= lq))
					: ((d > 0 && l[t] <= lq && lq >= st) || (d < 0 && h[t] >= lq && lq <= st) || (d > 0 && l[t] <= st && Math.min(o[t], st) <= lq) || (d < 0 && h[t] >= st && Math.max(o[t], st) >= lq));
				if (hit) { liquidations++; closeTrade(Q, t, lq, `강제 청산 (격리 ${Q.lev}배)`); continue; }
			}
			if (st != null) {
				const whyStop = Q.armed ? altLockReason(ALT_FAMILY[Q.k]) : 'ATR 손절';
				if (d > 0 && l[t] <= st) { closeTrade(Q, t, Math.min(o[t], st), whyStop); continue; }
				if (d < 0 && h[t] >= st) { closeTrade(Q, t, Math.max(o[t], st), whyStop); continue; }
			}
			if (Q.pt != null && ((d < 0 && l[t] <= Q.pt) || (d > 0 && h[t] >= Q.pt))) { // AI3 v36 1/3 익절 (손절보다 뒤 · 목표가보다 먼저, 같은 봉 목표가도 가능)
				const pp = d < 0 ? Math.min(o[t], Q.pt) : Math.max(o[t], Q.pt), qp = Q.pq;
				const g = d * (pp - Q.e) * qp - qp * pp * fee;
				cash += g; Q.pnl += g; Q.fees += qp * pp * fee;
				Q.ntl = Q.ntl * (Q.q - qp) / Q.q; Q.q -= qp; Q.pt = null; Q.part = [pp, qp, t];
			}
			const tg = Q.tgt;
			if (tg != null) {
				if (d < 0 && l[t] <= tg) { closeTrade(Q, t, Math.min(o[t], tg), '목표가 익절'); continue; }
				if (d > 0 && h[t] >= tg) { closeTrade(Q, t, Math.max(o[t], tg), '목표가 익절'); continue; }
			}
			const hold = ALT_FAMILY[Q.k].hold;
			if (hold > 0 && t - Q.t + 1 >= hold) { closeTrade(Q, t, c[t], `${hold}시간 보유 청산`); continue; }
			if (ai3 && altCutHit(ALT_FAMILY[Q.k], Q.d, Q.e, Q.a, c[t], Q.armed)) { closeTrade(Q, t, c[t], '조기 손절'); continue; } // 봉 마감: AI3 조기 손절 (수익 잠금 전)
			if (locking) { // 봉 마감: 수익 잠금 (다음 봉부터 적용)
				const ns = altLockStop(Q, ALT_FAMILY[Q.k], h[t], l[t]);
				if (ns != null && Q.d * (c[t] - ns) <= 0 && t + 1 < t1) {
					// 마감가가 이미 새 손절가를 지남 → 실거래는 손절 주문이 거부되어 봉 마감 직후 시장가 청산(= 다음 봉 시가). 다음 봉 진입보다 먼저 자리·증거금을 돌려준다
					const px1 = altNz(o[t + 1]) ? o[t + 1] : c[t];
					if (f && f[t + 1]) { const pay = Q.q * px1 * f[t + 1] * Q.d; cash -= pay; Q.pnl -= pay; Q.fund += pay; fundingTotal += pay; }
					closeTrade(Q, t + 1, px1, altLockReason(ALT_FAMILY[Q.k]));
					continue;
				}
			}
			keep.push(Q);
		}
		pos = keep;
		let unreal = 0;
		for (const Q of pos) { const px = data[Q.s].c[t]; if (altNz(px)) Q.last = px; unreal += Q.d * (Q.last - Q.e) * Q.q; }
		if (lev > 1 && cash + unreal <= 0 && !halted) { // 계좌 자산 소진: 전부 정리하고 거래 중단
			for (const Q of pos) closeTrade(Q, t, Q.last, '계좌 자산 소진 청산');
			pos = []; unreal = 0; cash = 0; halted = true;
		}
		equityCurve.push({ time: times[t], equity: cash + unreal, bar: t });
		if (ai3) pk = pk == null ? cash + unreal : Math.max(pk, cash + unreal); // AI3 v35: 봉 마감 자산 고점
		let free = slots - pos.length;
		if (free > 0 && t + 1 < t1 && !halted) {
			const seen = new Set(pos.map(Q => Q.s));
			let states;
			if (ai3) states = altStates(P, t, altFamsNow(version, altRegimeAt(P.btc, t), allowed)); // AI3: P3 만 BTC 약세장에서
			else if (v11) { const reg = altRegimeAt(P.btc, t); states = altStates(P, t, fams, new Set(reg == null ? [] : [reg].filter(x => allowed.has(x)))); }
			else states = altStates(P, t);
			// V1.2: 방향별 최대 보유(롱 = 슬롯 × 0.6 · 숏 = 슬롯 × 0.4) · 한 봉 새 진입 최대 2종목 (alt2.entry_order 와 같은 순서)
			const sideN = { 1: pos.filter(Q => Q.d > 0).length, '-1': pos.filter(Q => Q.d < 0).length };
			let picked = 0;
			const cands = altCandidates(states, fams), univ = ai3 ? states.map(z => z.s) : null;
			// AI3 v34: M3 쏠림 필터 (직전 24봉 감시 대상 M3 신호 10건 이상 → 이 봉 M3 진입 안 함) · M3 최대 보유 3종목 (같은 봉에 고른 것 포함) — alt2.entry_order block · fam_caps 와 같음
			const block = new Set(), famCap = {}, famN = {};
			if (ai3) {
				for (const Q of pos) famN[Q.k] = (famN[Q.k] || 0) + 1;
				for (const f of fams) {
					if (f.maxPos) famCap[f.key] = f.maxPos;
					if (f.crowd && cands.some(x => x.k === f.key) && crowdSum(t, f) >= f.crowd[1]) block.add(f.key);
				}
			}
			for (const x of cands) { // 신호 강도 큰 순 (V1.x · AI3 개정 공통)
				if (free <= 0 || (v12 && picked >= ALT_V12.newPerBar) || (ai3 && picked >= ALT_AI3.newPerBar)) break;
				if (seen.has(x.s) || (cool && t - (lastExit.get(x.s) ?? -1e9) <= cool)) continue;
				if (block.has(x.k) || (famCap[x.k] != null && (famN[x.k] || 0) >= famCap[x.k])) continue;
				if (caps) { const d = ALT_FAMILY[x.k].d; if (sideN[d] >= caps[d]) continue; sideN[d]++; }
				let mSig = 1;
				if (ai3) { // AI3 v36 신호 크기 배수 (판단 봉 t 마감 자료)
					mSig = altSigMult(x.k, altAi3Feats(P, t, x.s, x.k, univ));
					const need = ALT_SIG_NEED[x.k] || [];
					if (P.metDays && (need.includes('gacc') || need.includes('tposg') || need.includes('oi1'))) {
						for (const ms of [times[t] + 55 * 60000, ...(need.includes('oi1') ? [times[t] - 5 * 60000] : [])]) {
							const key = x.s + '|' + altUtcDay(ms);
							if (!P.metDays.has(key)) metNeed.add(key);
						}
					}
				}
				pending.push([x.s, x.k, x.mag, x.atr, x.base, mSig]); seen.add(x.s); free--; picked++; famN[x.k] = (famN[x.k] || 0) + 1;
			}
		}
	}
	const openAtEnd = pos.length;
	for (const Q of pos) closeTrade(Q, t1 - 1, Q.last, '기간 종료');
	return { initial: capital, finalEquity: cash, equityCurve, trades, fundingTotal, openAtEnd, liquidations, halted, minOrder, metNeed: [...metNeed] };
}
// 펀딩비 이벤트를 봉 시작 시점에 정산되도록 종목별 배열에 넣는다 (이벤트 시각 이후 첫 봉 시가에 정산)
function altSetFunding(P, eventsBySymbol) {
	P.data.forEach((d, s) => {
		const f = new Float64Array(P.T), events = eventsBySymbol.get(P.symbols[s]);
		if (events) for (const event of events) { const bar = Math.ceil((event.time - P.gridStart) / HOUR); if (bar >= 0 && bar < P.T) f[bar] += event.rate; }
		d.f = f;
	});
}

async function runAltBacktest({ start, end, commission, leverage, fundingMode, capital = ALT_CAPITAL, compound = false, slots = ALT_SLOT_DEFAULT, version = 'v10', directions = null, levMode = 'all', sizeBase = null }) {
	const v12 = version === 'v12', v11 = version === 'v11' || v12, ai3 = version === 'ai3'; // BTC 국면 사용 (V1.1 · V1.2 · AI3)
	const progress = text => setStatus(text, true);
	const startMs = Math.floor(start.getTime() / HOUR) * HOUR;
	const gridEnd = Math.min(Math.floor(end.getTime() / HOUR) * HOUR, Math.floor(Date.now() / HOUR) * HOUR - HOUR); // 마감된 봉까지만
	if (gridEnd - startMs < 7 * DAY) throw new Error('알트코인 전략은 최소 7일 이상 기간이 필요합니다.');
	const { symbols, hourly, warmStart, eligibleCount, onboard, filters, runs } = await loadAltUniverse(startMs, gridEnd + HOUR, progress, version === 'v11' || ai3 ? ALT_POST_DAYS11 : ALT_POST_DAYS); // AI3 는 최대 120시간 보유
	if (!symbols.length) throw new Error('후보 알트코인을 찾지 못했습니다.');
	progress(`${symbols.length}종목 신호 계산 중`); await sleep(30);
	const P = altPrepare(symbols, hourly, warmStart, gridEnd, onboard), t0 = Math.round((startMs - warmStart) / HOUR);
	P.filters = symbols.map(symbol => filters.get(symbol) ?? null);
	if (v11 || ai3) { // 국면 판단용 BTCUSDT 선물 1시간봉 (같은 격자 · 빈 봉 NaN)
		progress(ai3 ? 'BTC 1시간봉 수집 중 (국면 판단: 20일 이동평균 · 진입 크기: BTC 변동성)' : 'BTC 1시간봉 수집 중 (국면 판단: 20일 이동평균)');
		const btcFrom = ai3 ? warmStart - ALT_AI3_BTC_PRE * HOUR : warmStart; // AI3 v35: 변동성(72봉 × 720봉 평균)이 첫 판단부터 계산되게 4일 더 앞부터
		const btcRows = await fetchFuturesKlines(ALT_REGIME11.symbol, '1h', btcFrom, gridEnd + HOUR);
		P.btc = new Float64Array(P.T).fill(NaN);
		for (const row of btcRows) { const t = Math.round((row.time - warmStart) / HOUR); if (t >= 0 && t < P.T) P.btc[t] = row.close; }
		if (ai3) {
			P.btcVolOff = ALT_AI3_BTC_PRE;
			P.btcVol = new Float64Array(P.T + ALT_AI3_BTC_PRE).fill(NaN);
			for (const row of btcRows) { const t = Math.round((row.time - btcFrom) / HOUR); if (t >= 0 && t < P.btcVol.length) P.btcVol[t] = row.close; }
		}
	}
	let spotInfo = null;
	if (ai3) { // AI3 v36 신호 크기: 현물 1시간봉 (선물과 같은 구간) · 5분 통계는 진입 판단 봉 날짜만 (계산하면서 필요한 날을 모아 받고 다시 계산)
		progress('현물 종목 목록 수집 중 (AI3 v36 현물 비중)');
		spotInfo = await altLoadSpot(P, runs, progress);
		P.met = new Array(symbols.length); P.metDays = new Set(); P.metFailed = 0;
	}
	const lev = Math.max(1, Number(leverage) || 1);
	const symLev = ai3 && levMode === 'sym', sb = symLev ? (Number(sizeBase) || capital) : null; // AI3 종목별 레버리지 방식
	const sim0 = () => altSimulate(P, t0, P.T, commission, lev, capital, compound, slots, version, directions, { levMode: symLev ? 'sym' : 'all', sizeBase: sb });
	const sim = async () => { // AI3: 새로 필요해진 5분 통계를 받아 다시 계산 (진입 종목은 크기와 거의 무관해 1 ~ 2번이면 끝)
		let r = sim0();
		for (let k = 0; ai3 && k < 6 && r.metNeed.length; k++) { if (!await altLoadMet(P, r.metNeed, progress)) break; r = sim0(); }
		return r;
	};
	let result, fundingLabel = '펀딩비 미반영';
	if (fundingMode === 'off') result = await sim();
	else if (fundingMode !== 'actual') {
		const fixed = fixedFundingEvents(warmStart, gridEnd + HOUR);
		altSetFunding(P, new Map(symbols.map(symbol => [symbol, fixed])));
		result = await sim();
		fundingLabel = '고정 펀딩비 0.01% / 8시간';
	} else {
		// 펀딩비가 잔고(증거금 여유·계좌 소진)에 영향을 주므로 시뮬레이션 안에서 정산한다.
		// 실제로 보유한 구간의 펀딩비만 받아오고, 받아온 펀딩비로 다시 돌려 새로 생긴 보유 구간이 없을 때까지 반복한다.
		const covered = new Map(), eventMap = new Map(), failed = new Set(), GAP = 30 * DAY;
		const isCovered = (symbol, a, b) => (covered.get(symbol) || []).some(([x, y]) => x <= a && b <= y);
		let fetched = 0;
		for (let round = 0; round < 8; round++) {
			result = await sim();
			const need = new Map();
			for (const trade of result.trades) {
				const a = trade.entryTime - HOUR, b = trade.exitTime + HOUR;
				if (isCovered(trade.symbol, a, b)) continue;
				if (!need.has(trade.symbol)) need.set(trade.symbol, []);
				need.get(trade.symbol).push([a, b]);
			}
			if (!need.size) break;
			const jobs = [];
			for (const [symbol, list] of need) {
				list.sort((x, y) => x[0] - y[0]);
				const merged = [];
				for (const [a, b] of list) { const last = merged[merged.length - 1]; if (last && a - last[1] <= GAP) last[1] = Math.max(last[1], b); else merged.push([a, b]); }
				for (const [a, b] of merged) jobs.push([symbol, a, b]);
			}
			let done = 0;
			await mapLimit(jobs, 3, async ([symbol, a, b]) => {
				let list = null;
				try { list = await fetchFundingRange(symbol, a, b); } catch { list = null; }
				if (!list) { failed.add(symbol); list = fixedFundingEvents(a, b).filter(event => event.time >= a && event.time <= b); } // 조회 실패 구간만 고정값 (빈 결과 = 그 구간에 정산 없음)
				if (!eventMap.has(symbol)) eventMap.set(symbol, new Map());
				for (const event of list) eventMap.get(symbol).set(event.time, event.rate);
				if (!covered.has(symbol)) covered.set(symbol, []);
				covered.get(symbol).push([a, b]);
				fetched++;
				progress(`보유 구간 펀딩비 수집 ${++done}/${jobs.length} (${round + 1}회차)`);
			});
			altSetFunding(P, new Map([...eventMap].map(([symbol, map]) => [symbol, [...map].map(([time, rate]) => ({ time, rate }))])));
		}
		const tradedSymbols = new Set(result.trades.map(trade => trade.symbol));
		const missing = [...tradedSymbols].filter(symbol => failed.has(symbol)).length;
		fundingLabel = `실제 펀딩비 (거래 종목 ${tradedSymbols.size}개의 보유 구간, 조회 ${fetched}회${missing ? `, ${missing}개 종목 일부 구간은 조회 실패로 고정 0.01%` : ''})`;
	}
	const stats = runStats(result), uniqueSymbols = new Set(result.trades.map(trade => trade.symbol)).size;
	const famStats = k => { const list = result.trades.filter(trade => trade.fam === k); return { n: list.length, pnl: list.reduce((sum, trade) => sum + trade.pnl, 0), win: list.length ? list.filter(trade => trade.pnl > 0).length / list.length * 100 : 0 }; };
	const fb = famStats(v11 ? 'U' : 'B'), fm = famStats(v11 ? 'D' : 'M');
	const avgHold = result.trades.length ? result.trades.reduce((sum, trade) => sum + (trade.exitBar - trade.entryBar + 1), 0) / result.trades.length : 0;
	const money = value => `${value >= 0 ? '+' : '-'}$${Math.abs(value).toFixed(2)}`;
	const B = ALT_FAMILY.B, M = ALT_FAMILY.M, margin = capital / slots;
	const U11 = ALT_FAMILY.U, D11 = ALT_FAMILY.D, sideText = !directions || (directions.long && directions.short) ? '롱·숏' : directions.long ? '롱만' : '숏만';
	const rules11 = `국면: BTCUSDT 1시간봉 종가 > 최근 ${ALT_REGIME11.sma}봉(20일) 평균이면 롱 신호만, 아니면 숏 신호만 (${sideText}) / ` +
		`롱 ${U11.label}: 종가가 ${U11.L}시간 전보다 +${U11.X}% 이상 + 직전 ${U11.brk}봉 최고가 돌파 → 손절 ${U11.stop}×ATR · 익절 없음 · 최대 ${U11.hold}시간 / ` +
		`숏 ${D11.label}: 종가가 ${D11.L}시간 전보다 −${D11.X}% 이상 + 직전 ${D11.brk}봉 최저가 이탈 → 손절 ${D11.stop}×ATR · 익절 ${D11.tgtAtr}×ATR · 최대 ${D11.hold}시간 / ` +
		`수익 잠금: 봉 마감 때 진입 후 최고가(숏은 최저가)가 진입가 ± ${U11.be}×ATR에 닿았으면 손절을 진입가 ± ${U11.lock}×ATR로 올림(다음 봉부터) · 다음 봉 시가 진입 · 신호 강도 큰 순 · 같은 종목 재진입 ${ALT2.cool}시간 대기`;
	const M2 = ALT_FAMILY.M2, B2 = ALT_FAMILY.B2, P12 = ALT_FAMILY.P, caps12 = altSideCaps(slots);
	const rules12 = `국면: BTCUSDT 1시간봉 종가 > 최근 ${ALT_REGIME11.sma}봉(20일) 평균이면 롱 신호만, 아니면 숏 신호만 (${sideText}) / ` +
		`롱① ${M2.label}: 종가가 ${M2.L}시간 전보다 +${M2.X}% 이상 + 직전 ${M2.brk}봉 최고가 돌파 → 손절 ${M2.stop}×ATR · 상승폭만큼 더 오르면 익절 · 최대 ${M2.hold}시간 / ` +
		`롱② ${B2.label}: ${B2.L}시간 전 종가보다 최근 ${B2.L}시간 최저가 −${B2.X}% 이상 + 직전 ${B2.brk}봉 최고가 돌파 + 신호 봉 거래대금이 직전 ${B2.vn}봉 평균의 ${B2.vmin}배 이상 → 손절 ${B2.stop}×ATR · 익절 ${B2.tgtAtr}×ATR · ${B2.be}×ATR 유리하면 손절을 진입가 + ${B2.lock}×ATR로 · 최대 ${B2.hold}시간 / ` +
		`숏 ${P12.label}: 최근 ${P12.L}시간 최고가가 ${P12.L}시간 전 종가보다 +${P12.X}% 이상 + 종가가 직전 ${P12.brk}봉 최저가 이탈 → 손절 ${P12.stop}×ATR · ${P12.L}시간 전 가격 쪽으로 ${P12.tgt * 100}% 되돌리면 익절 · 최대 ${P12.hold}시간 / ` +
		`동시 보유 롱 최대 ${caps12[1]} · 숏 최대 ${caps12[-1]} · 한 봉 새 진입 최대 ${ALT_V12.newPerBar}종목 · 다음 봉 시가 진입 · 신호 강도 큰 순 · 같은 종목 재진입 ${ALT2.cool}시간 대기`;
	const WS4 = ALT_FAMILY.WS4, M3 = ALT_FAMILY.M3, M4 = ALT_FAMILY.M4, P4 = ALT_FAMILY.P4;
	const rulesAi3 = `신호 강도 큰 순 · 한 봉 새 진입 최대 ${ALT_AI3.newPerBar}종목 (${sideText}) / ` +
		`숏 WS4 ${WS4.label}: 최근 ${WS4.L}시간 최고가가 ${WS4.L}시간 전 종가보다 +${WS4.X}% 이상 + 신호 봉 윗꼬리가 봉 길이의 ${WS4.Y * 100}% 이상 + 신호 봉 거래대금이 직전 ${WS4.vn}봉 평균의 ${WS4.vmin}배 이상 → 손절 ${WS4.stop}×ATR · 익절 ${WS4.tgtAtr}×ATR · ${WS4.be}×ATR 유리하면 손절을 진입가 − ${WS4.lock}×ATR로 · 수익 잠금 전 봉 마감가가 진입가보다 ${WS4.cut}×ATR 넘게 불리하면 그 봉 종가에 조기 손절 · 진입가 − ${ALT_AI3_PART36.WS4[0]}×ATR에서 수량의 ${ALT_AI3_PART36.WS4[1] * 100}%(거래소 단위로 내림) 먼저 익절(손절은 그대로) · 최대 ${WS4.hold}시간 / ` +
		`롱 M3 ${M3.label}: 종가가 ${M3.L}시간 전보다 +${M3.X}% 이상 + 직전 ${M3.brk}봉 최고가 돌파 + 신호 봉 거래대금이 직전 ${M3.vn}봉 평균의 ${M3.vmin}배 이상 → 손절 ${M3.stop}×ATR · 익절 ${M3.tgtAtr}×ATR · ${M3.be}×ATR 유리하면 손절을 진입가(본전)로 · 최대 ${M3.hold}시간 · 신호 봉 전 ${M3.crowd[0]}시간 감시 종목 M3 신호가 ${M3.crowd[1]}건 이상이면 M3 진입 안 함 · M3 동시 최대 ${M3.maxPos}종목 / ` +
		`롱 M4 ${M4.label}: BTCUSDT 1시간봉 종가 > 최근 ${ALT_REGIME11.sma}봉(20일) 평균일 때만 · 종가가 ${M4.L}시간 전보다 +${M4.X}% 이상 + 직전 ${M4.brk}봉 최고가 돌파 → 손절 ${M4.stop}×ATR · 상승폭만큼 더 오르면 익절 · 최대 ${M4.hold}시간 / ` +
		`숏 P4 ${P4.label}: BTCUSDT 1시간봉 종가 ≤ 최근 ${ALT_REGIME11.sma}봉 평균일 때만 · 최근 ${P4.L}시간 최고가가 ${P4.L}시간 전 종가보다 +${P4.X}% 이상 + 종가가 직전 ${P4.brk}봉 최저가 이탈 → 손절 ${P4.stop}×ATR · ${P4.L}시간 전 가격 쪽으로 ${P4.tgt * 100}% 되돌리면 익절 · 최대 ${P4.hold}시간 / ` +
		`수량: 손절에 걸려도 ${symLev ? `크기 기준 금액($${fmtUsd(sb)}${compound ? ' × 평가 자산 ÷ 투자 금액' : ''})` : compound ? '평가 자산' : '투자 금액'}의 ${+(ALT_AI3_V36.risk * 100).toFixed(2)}%(숏② P4는 ${+(ALT_AI3_V36.P4 * 100).toFixed(3)}%)만 잃도록 정하고 최대 ${symLev ? '크기 기준 금액' : compound ? '평가 자산' : '투자 금액'}/${slots} × ${ALT_AI3_V36.capMult}${symLev ? ` · 종목별 레버리지 = floor(1 ÷ (손절 거리 비율 + ${ALT_AI3_PLEV.buf * 100}%)), 1 ~ ${lev}배 (강제청산가가 손절가보다 늘 더 멀리)` : ' × 레버리지'} · 진입 크기 × 낙폭 배수(봉 마감 평가 자산이 최고값보다 ${compound ? '최고값' : '투자 금액'}의 ${ALT_AI3_SIZE36.dd[0]}% 이하로 줄었으면 1배 · ${ALT_AI3_SIZE36.dd[1]}% 이상 ${ALT_AI3_SIZE36.dd[2]}배 · 사이는 직선) × BTC 변동성 배수(BTC 1시간 로그 수익률 ${ALT_AI3_SIZE36.bvol[0]}봉 표준편차가 그 ${ALT_AI3_SIZE36.bvol[1]}봉 평균의 ${ALT_AI3_SIZE36.bvol[2]}배 초과면 ${ALT_AI3_SIZE36.bvol[3]}배) × 신호 크기 배수(판단 봉 마감 기준 · 롱숏 비율 · 미결제약정은 마감 5분 전 5분 통계 · 자료가 없으면 그 규칙만 건너뜀: ${altSigText()}) · 수익 잠금 · 본전 잠금은 봉 마감 때 판단해 다음 봉부터 적용 · 봉 마감 순서: 보유 시간 청산 → 조기 손절 → 수익 잠금 · 다음 봉 시가 진입 · 같은 종목 재진입 대기 없음 · 다른 전략이 가진 종목은 실거래에서 다음 순위로 대체`;
	const rules = ai3 ? rulesAi3 : v12 ? rules12 : v11 ? rules11 : `B 급락 후 반등 돌파: ${B.L}시간 전 종가보다 최근 ${B.L}시간 최저가가 −${B.X}% 이상 + 종가가 직전 ${B.brk}봉 최고가 돌파 → 롱, 손절 ${B.stop}×ATR · 급락분 ${B.tgt * 100}% 회복 시 익절 · 최대 ${B.hold}시간` +
		` / M 급등 추세 연장: 종가가 ${M.L}시간 전 종가보다 +${M.X}% 이상 + 직전 ${M.brk}봉 최고가 돌파(신고가) → 롱, 손절 ${M.stop}×ATR · 상승폭만큼 더 오르면 익절 · 최대 ${M.hold}시간` +
		` · 다음 봉 시가 진입 · 신호 강도 큰 순 · 같은 종목 재진입 ${ALT2.cool}시간 대기`;
	const levDist = symLev && result.trades.length ? (() => { const m = new Map(); for (const x of result.trades) m.set(x.lev, (m.get(x.lev) || 0) + 1); return ` · 종목별 레버리지 평균 ${(result.trades.reduce((sum, x) => sum + x.lev, 0) / result.trades.length).toFixed(2)}배 (${[...m].sort((a, b) => a[0] - b[0]).map(([v, n]) => `${v}배 ${n}건`).join(' · ')})`; })() : '';
	const famLine = (k, name) => { const f = famStats(k); return `${name} ${k} ${f.n}건 ${money(f.pnl)} (승률 ${f.win.toFixed(1)}%)`; };
	const famText = ai3 ? [famLine('WS4', '숏'), famLine('M3', '롱'), famLine('M4', '롱'), famLine('P4', '숏')].join(' · ') : v12 ? `롱① M2 ${famStats('M2').n}건 ${money(famStats('M2').pnl)} (승률 ${famStats('M2').win.toFixed(1)}%) · 롱② B2 ${famStats('B2').n}건 ${money(famStats('B2').pnl)} (승률 ${famStats('B2').win.toFixed(1)}%) · 숏 P ${famStats('P').n}건 ${money(famStats('P').pnl)} (승률 ${famStats('P').win.toFixed(1)}%)`
		: `${v11 ? '롱' : 'B'} ${fb.n}건 ${money(fb.pnl)} (승률 ${fb.win.toFixed(1)}%) · ${v11 ? '숏' : 'M'} ${fm.n}건 ${money(fm.pnl)} (승률 ${fm.win.toFixed(1)}%)`;
	const validationText = `${ai3 ? sName('ai3alt', slots) + ' (v36 규칙: 숏 2종 + 롱 2종 · 거래당 위험 1.7%, 숏② P4 0.567% · WS4 1/3 익절 · WS4 조기 손절 · M3 본전 잠금 · M3 쏠림 필터 · M3 최대 3종목 · 진입 크기: 낙폭 · BTC 변동성 · 주문 흐름 · 롱숏 비율 · 최대 5종목)' : v12 ? '알트코인 급등락 추세추종 V1.2 (롱 2종 + 숏 1종 · 국면 전환 · 거래량 확인)' : v11 ? '알트코인 급등락 추세추종 V1.1 (롱·숏 국면 전환)' : '알트코인 급등락 추세추종 V1.0 (롱 전용)'} · 투자 금액 $${fmtUsd(capital)} · 최대 ${slots}종목 · 종목당 증거금 ${compound ? '평가 자산' : '투자 금액'}/${slots} (시작 $${fmtUsd(margin)} × ${lev}배 = 포지션 $${fmtUsd(margin * lev)}) · 매시간 24시간 거래대금 1~${ALT2.top}위 알트 감시 (선물 ${eligibleCount}종목 중 후보 ${symbols.length}종목). ${rules}. ` +
		`결과: ${famText}${ai3 ? ` · 청산 이유 ${Object.entries(result.trades.reduce((m, x) => { const r = x.reason.replace(/^\[[^\]]*\] /, ''); m[r] = (m[r] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r} ${n}건`).join(' · ')}` : ''} · 거래 종목 ${uniqueSymbols}개 · 평균 보유 ${avgHold.toFixed(1)}시간 · 강제청산 ${result.liquidations}건${levDist}${result.halted ? ' · 계좌 자산이 0이 되어 거래 중단' : ''}${result.openAtEnd ? ` · 기간 종료 시 보유 ${result.openAtEnd}건은 종가 청산` : ''}. ` +
		`${fundingLabel} · 펀딩비 순${result.fundingTotal >= 0 ? '지불' : '수령'} ${money(-result.fundingTotal)}. 복리 ${compound ? 'ON' : 'OFF'}. ` +
		(symLev ? `레버리지 방식: 종목별 (최대 ${lev}배 · 크기 기준 금액 $${fmtUsd(sb)} — 포지션 크기는 크기 기준 금액으로 정하고, 수익률 · MDD는 투자 금액 $${fmtUsd(capital)} 기준). ` : '') +
		(ai3 ? `v36 신호 크기 자료: 현물 1시간봉 ${spotInfo && spotInfo.ok ? `짝 ${spotInfo.paired}종목${spotInfo.failed ? ` · 받지 못한 ${spotInfo.failed}종목은 현물 비중 규칙 건너뜀` : ''} (현물 짝이 없는 종목은 현물 비중 0)` : `받지 못함 (${spotInfo?.msg || '오류'} — 현물 비중 규칙 모두 건너뜀)`} · 롱숏 비율 · 미결제약정 5분 통계(data.binance.vision 일별 파일, 파일이 아직 없는 최근 3일은 바이낸스 선물 API) ${P.metDays.size}일${P.metFailed ? ` · 받지 못한 ${P.metFailed}일은 그 규칙 건너뜀` : ''}${result.metNeed.length ? ` · 아직 확인하지 못한 날 ${result.metNeed.length}개` : ''} (공개 5분 통계는 2021-12 무렵부터라 그 전에는 롱숏 · 미결제약정 규칙 없이 계산). ` : '') +
		`수량은 실거래처럼 거래소 시장가 수량 단위로 내리고 최소 주문 금액 미만이면 진입하지 않습니다(현재 거래소 규칙 기준). 실거래(SIKJIN Real Trader)도 같은 규칙·같은 계산식이며, 실거래 VS 시뮬레이션 비교 화면에서 거래 단위로 맞춰 볼 수 있습니다. 현재 상장 중인 선물만 받을 수 있어 기간 중 상장폐지된 종목은 빠져 있습니다(생존 편향).`;
	const rowsBySymbol = new Map();
	for (const symbol of new Set(result.trades.map(trade => trade.symbol))) {
		const s = symbols.indexOf(symbol), { o, h, l, c } = P.data[s], rows = [];
		for (let t = t0; t < P.T; t++) if (!Number.isNaN(c[t])) rows.push({ time: P.times[t], open: o[t], high: h[t], low: l[t], close: c[t] });
		rowsBySymbol.set(symbol, rows);
	}
	return { result, validationText, rowsBySymbol, stats, candidates: symbols.length };
}
// ---- AI 내멋대로 전략 V1: 대형 코인 추세 돌파 포트폴리오 ----
// TEST_2_REAL/aiv1.py 와 한 줄씩 같은 계산 (실거래 engine · 실거래 VS 시뮬레이션 비교와 거래 단위로 일치해야 함 — 바꾸면 양쪽 모두)
// 감시: 매일 UTC 0시, USDT 코인 무기한 선물 중 상장 365일 이상 · 직전 30일 평균 일 거래대금 상위 16종목 (스테이블코인 · 금은 토큰 제외)
// 진입(롱만): BTC 종가 > EMA1000 일 때, 1시간봉 종가 > 직전 240봉 최고가 · 종가 > EMA2000 → 다음 봉 시가 · 우선순위 30일 모멘텀 ÷ 변동성
// 청산: 진입가 − 4×ATR24 손절 → 봉 마감마다 최고가 − 12×ATR24 로 따라 올림 · BTC 종가 ≤ EMA1000 이면 전부 청산 · 최대 6종목
const V1 = { top: 16, minAgeDays: 365, volDays: 30, breakout: 240, ema: 2000, emaWin: 6000, btcEma: 1000, atrN: 24, prioN: 720,
	stop: 4, trail: 12, risk: 0.005, capPos: 0.5, slots: 6, maxExLev: 10, maxMult: 3, regime: 'BTCUSDT',
	// 개선판 (aiv1 과 같은 값): EL = 직전 완전한 UTC 일봉 과열(종가/20일 평균 - 1 > 20%) · 거래대금 급증(5일/50일 평균 > 1) 이면 각각 위험 ×0.5
	// 절반 익절 = 진입 120봉 뒤 첫 이익 마감(종가 > 진입가) → 다음 봉 시가 절반 매도 → 손절을 진입가로
	elSma: 20, elExt: 0.2, elVolShort: 5, elVolLong: 50, elCut: 0.5, partBars: 120, partFrac: 0.5 };
const V1_NEED_BARS = V1.emaWin + 1; // 판단 봉 포함 필요한 1시간봉 수
const V1_EXCLUDED_BASES = new Set(['USDC', 'FDUSD', 'BUSD', 'TUSD', 'USDP', 'DAI', 'USDE', 'USD1', 'RLUSD', 'BFUSD', 'XAU', 'XAG', 'PAXG', 'XAUT', 'EUR', 'GBP', 'XPT', 'XPD']);
const V1_REASON = { stop: 'ATR 손절', trail: '추적 손절', regime: 'BTC 약세 전환 청산', be: '본전 손절', partTag: ' (절반 익절 후)' };
function v1Eligible(info) { // aiv1.eligible: BTC · ETH 포함 (스테이블코인 · 금은 토큰 · 특수 문자 종목 제외)
	return info.contractType === 'PERPETUAL' && info.quoteAsset === 'USDT' && info.status === 'TRADING' && (info.underlyingType ?? 'COIN') === 'COIN'
		&& !V1_EXCLUDED_BASES.has(info.baseAsset) && /^[A-Z0-9]+$/.test(info.symbol ?? '');
}
// UTC 날짜 번호 day(ms ÷ DAY)에 시작하는 봉들이 쓸 감시 종목 (순위 순). daily: Map(sym → Map(날짜 번호 → 거래대금)) · onboard: Map(sym → 상장 ms)
function v1RankDay(daily, onboard, day, top = V1.top) {
	const cut = day * DAY - V1.minAgeDays * DAY, out = [];
	for (const s of [...daily.keys()].sort()) {
		const rows = daily.get(s), ob = onboard.get(s);
		if (ob == null || ob > cut || !rows.has(day - 1)) continue;
		let total = 0;
		for (let k = day - V1.volDays; k < day; k++) { const v = rows.get(k); if (v !== undefined) total += v; }
		const mean = total / V1.volDays;
		if (mean > 0) out.push([mean, s]);
	}
	out.sort((a, b) => (b[0] - a[0]) || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
	return out.slice(0, top).map(x => x[1]);
}
function v1EmaAt(c, t, n, win = V1.emaWin) { // win 봉 전 종가에서 시작한 EMA(n). 창 안에 빈 봉이 있으면 NaN
	if (t - win < 0) return NaN;
	const a = 2 / (n + 1);
	let e = c[t - win];
	if (!altNz(e)) return NaN;
	for (let j = t - win + 1; j <= t; j++) { const x = c[j]; if (!altNz(x)) return NaN; e += a * (x - e); }
	return e;
}
function v1AtrAt(h, l, c, t, n = V1.atrN) { // t 까지 n봉 True Range 단순 평균 (빈 봉 있으면 NaN)
	if (t - n < 0) return NaN;
	let total = 0;
	for (let k = t - n + 1; k <= t; k++) {
		const hk = h[k], lk = l[k], pc = c[k - 1];
		if (!(altNz(hk) && altNz(lk) && altNz(pc))) return NaN;
		total += Math.max(hk - lk, Math.abs(hk - pc), Math.abs(lk - pc));
	}
	return total / n;
}
function v1PrioAt(c, t, n = V1.prioN) { // 30일 모멘텀 ÷ 변동성 (계산할 수 없으면 -9)
	if (t - n < 0) return -9;
	let s = 0, s2 = 0;
	for (let j = t - n + 1; j <= t; j++) {
		const a = c[j - 1], b = c[j];
		if (!(altNz(a) && altNz(b)) || a <= 0 || b <= 0) return -9;
		const r = Math.log(b / a); s += r; s2 += r * r;
	}
	const v = (s2 - s * s / n) / (n - 1);
	if (!(v > 0)) return -9;
	return s / (Math.sqrt(v) * Math.sqrt(n));
}
function v1HighMax(h, n = V1.breakout) { // hm[t] = 직전 n봉(t-n ~ t-1) 최고가 (빈 봉이 섞이면 NaN) — 슬라이딩 최대값
	const T = h.length, out = new Float64Array(T).fill(NaN), dq = new Int32Array(T);
	let head = 0, tail = 0, lastGap = -1;
	for (let t = 0; t < T; t++) {
		const k = t - 1;
		if (k >= 0) {
			if (altNz(h[k])) { while (tail > head && h[dq[tail - 1]] <= h[k]) tail--; dq[tail++] = k; }
			else lastGap = k;
		}
		while (tail > head && dq[head] < t - n) head++;
		if (t - n >= 0 && lastGap < t - n && tail > head) out[t] = h[dq[head]];
	}
	return out;
}
function v1Signal(d, t) { // 종목 자료 d (o · h · l · c · hm, 같은 번호) 의 봉 t 마감 진입 신호 → {atr, prio, close} 또는 null
	const c = d.c, close = c[t];
	if (!altNz(close)) return null;
	const hi = d.hm[t];
	if (!altNz(hi) || !(close > hi)) return null;
	const atr = v1AtrAt(d.h, d.l, c, t);
	if (!(atr > 0)) return null;
	const e = v1EmaAt(c, t, V1.ema);
	if (!altNz(e) || !(close > e)) return null;
	return { atr, prio: v1PrioAt(c, t), close };
}
function v1RegimeAt(btc, t) { // BTC 국면: 1 (종가 > EMA1000) / -1 (이하) / 0 (빈 봉 → 판단 없음)
	if (!btc || t < 0 || t >= btc.length || !altNz(btc[t])) return 0;
	const e = v1EmaAt(btc, t, V1.btcEma);
	if (!altNz(e)) return 0;
	return btc[t] > e ? 1 : -1;
}
function v1Size(base, mult, atr, px, w = 1) { // [포지션 금액, 손절 거리]: 위험 = base × 0.5% × 배수 × w(EL 배수, 끄면 1), 최대 base × 50% × 배수
	const dist = V1.stop * atr;
	const ntl = base * V1.risk * mult * w * px / dist;
	return [Math.min(ntl, base * V1.capPos * mult), dist];
}
function v1DailyBars(t0, c, q) { // aiv1.daily_bars: [[UTC 날 시작, 그날 마지막 종가, 그날 거래대금 합]] — 24개 1시간봉이 모두 있는 날만 (t0 = 배열 0번 봉 시각)
	const out = [];
	let cur = null, n = 0, qs = 0, last = null;
	for (let i = 0; i < c.length; i++) {
		const d = Math.floor((t0 + i * HOUR) / DAY);
		if (d !== cur) { if (cur !== null && n === 24) out.push([cur * DAY, last, qs]); cur = d; n = 0; qs = 0; last = null; }
		if (altNz(c[i])) { n++; qs += altNz(q[i]) ? q[i] : 0; last = c[i]; }
	}
	if (cur !== null && n === 24) out.push([cur * DAY, last, qs]);
	return out;
}
function v1ElWeight(days, index, tClose, since) { // aiv1.el_weight: EL 진입 크기 배수 (1 · 0.5 · 0.25), since 이전에 시작한 날은 안 씀
	const k = index.get((Math.floor(tClose / DAY) - 1) * DAY);
	if (k === undefined) return 1;
	let lo = 0;
	while (lo <= k && days[lo][0] < since) lo++;
	let w = 1;
	const n1 = V1.elSma;
	if (k - n1 + 1 >= lo) {
		let m = 0;
		for (let j = k - n1 + 1; j <= k; j++) m += days[j][1];
		m /= n1;
		if (days[k][1] / m - 1 > V1.elExt) w *= V1.elCut;
	}
	const ns = V1.elVolShort, nl = V1.elVolLong;
	if (k - nl + 1 >= lo) {
		let vs = 0, vl = 0;
		for (let j = k - ns + 1; j <= k; j++) vs += days[j][2];
		for (let j = k - nl + 1; j <= k; j++) vl += days[j][2];
		vs /= ns; vl /= nl;
		if (vl > 0 && vs / vl > 1) w *= V1.elCut;
	}
	return w;
}
function v1El(P, s, t) { // aiv1.Grid.el: 봉 t 마감 진입의 EL 배수 (거래대금 q 가 없으면 1) — 실거래 6001봉 창 안의 날만
	const d = P.data[s];
	if (!d || !d.q) return 1;
	if (!d.days) { d.days = v1DailyBars(P.gridStart + d.off * HOUR, d.c, d.q); d.dayIndex = new Map(d.days.map((x, k) => [x[0], k])); }
	return v1ElWeight(d.days, d.dayIndex, P.times[t] + HOUR, P.times[t] - (V1_NEED_BARS - 1) * HOUR);
}
function v1PartQty(q, px, flt) { // aiv1.part_qty: 절반 익절 수량 (거래소 단위로 내림). 절반 · 남는 수량이 최소 주문 미만이면 0 = 생략
	const want = q * V1.partFrac;
	if (!flt) return want;
	const qs = altOrderQty(want * px, px, flt);
	return qs <= 0 || q - qs < Number(flt.minQty) - 1e-12 ? 0 : qs;
}
function v1StopReason(Q, atClose = false) { // aiv1.stop_reason
	if (Q.be && Q.stop === Q.e) return V1_REASON.be;
	if (atClose) return V1_REASON.trail;
	return Q.trailed ? V1_REASON.trail : V1_REASON.stop;
}
const v1ExLev = (dist, px) => Math.max(1, Math.min(V1.maxExLev, Math.floor(px / (2 * dist)))); // 격리 레버리지: 청산 거리 ≥ 손절 거리 × 2
// P: {symbols, data: [{off, o, h, l, c, hm, fund}], T, times, gridStart, btc, filters} — 종목 배열은 격자 번호 off 부터 (aiv1.Grid 와 같은 값)
const v1At = (d, arr, t) => { const i = t - d.off; return i >= 0 && i < arr.length ? arr[i] : NaN; };
function v1SignalSym(d, t) { const i = t - d.off; return i >= 0 && i < d.c.length ? v1Signal(d, i) : null; }
function v1Simulate(P, t0, t1, capital, universe, { mult = 1, fee = 0.0005, compound = false, slip = 0, closeAtEnd = true, el = false, part = false } = {}) {
	const { data, symbols, times } = P;
	let cash = capital, pos = [], pending = [], exits = [], fundingTotal = 0;
	const trades = [], equityCurve = [], minOrder = { need: [], skipped: 0, noRule: 0, cashShort: 0, partSkipped: 0 }, lastSkip = new Map();
	const fill = (px, side) => side === 1 ? px * (1 + slip) : px * (1 - slip);
	const payFunding = (Q, t, px) => {
		const fr = data[Q.s].fund ? data[Q.s].fund.get(t) : undefined;
		if (fr && Q.t < t) { const pay = Q.q * px * fr; cash -= pay; Q.pnl -= pay; Q.fund += pay; fundingTotal += pay; }
	};
	const takePart = (Q, t, price) => { // 절반 익절 (시가 시장가) → 손절을 진입가로. 최소 주문 미만이면 생략 (전량 유지 · 본전 손절 없음)
		Q.psch = false; Q.pdone = true;
		const px = fill(price, -1), flt = P.filters ? P.filters[Q.s] : null, qs = v1PartQty(Q.q, px, flt);
		if (qs <= 0) { minOrder.partSkipped++; return; }
		const g = (px - Q.e) * qs - qs * px * fee;
		cash += g; Q.pnl += g; Q.fees += qs * px * fee;
		Q.ntl *= (Q.q - qs) / Q.q; Q.q -= qs;
		Q.part = { bar: t, time: times[t], price: px, ref: price, qty: qs };
		if (Q.e > Q.stop) { Q.stop = Q.e; Q.be = true; }
	};
	const close = (Q, t, price, why) => {
		if (Q.part) why += V1_REASON.partTag;
		const px = fill(price, -1);
		const g = (px - Q.e) * Q.q - Q.q * px * fee;
		cash += g; Q.pnl += g; Q.fees += Q.q * px * fee;
		trades.push({ symbol: symbols[Q.s], s: Q.s, entryTime: times[Q.t], signalTime: times[Q.t - 1], exitTime: times[t], entryBar: Q.t, exitBar: t,
			side: '롱', d: 1, entry: Q.e, entryRef: Q.ref, exit: px, exitRef: price, qty: Q.q0, qtyExit: Q.q, notional: Q.ntl,
			reason: `[${symbols[Q.s].replace(/USDT$/, '')}] ${why}`, why, pnl: Q.pnl, funding: Q.fund, fees: Q.fees,
			stop: Q.stop0, stopLast: Q.stop, lev: Q.lev, prio: Q.prio, atr: Q.a, w: Q.w, qty0: Q.q0, partial: Q.part || null });
	};
	let t = t0;
	for (; t < t1; t++) {
		// 1) 직전 봉 마감에 정한 시장가 청산 (국면 전환 · 추적 손절가를 이미 지난 마감) → 이 봉 시가
		if (exits.length) {
			for (const [Q, why] of exits) {
				const o = v1At(data[Q.s], data[Q.s].o, t), px = altNz(o) ? o : Q.last;
				payFunding(Q, t, px); close(Q, t, px, why);
			}
			const gone = new Set(exits.map(x => x[0]));
			pos = pos.filter(Q => !gone.has(Q)); exits = [];
		}
		// 1b) 직전 봉 마감에 정한 절반 익절 → 이 봉 시가 (시가가 이미 손절가 이하면 거래소 손절이 먼저 = 아래 봉 안 손절에서 전량 청산)
		for (const Q of pos) {
			if (!Q.psch) continue;
			const o = v1At(data[Q.s], data[Q.s].o, t);
			if (altNz(o) && o > Q.stop) { payFunding(Q, t, o); Q.fbar = t; takePart(Q, t, o); }
		}
		// 2) 직전 봉 마감에 고른 진입 → 이 봉 시가
		if (pending.length) {
			const eqNow = cash + pos.reduce((sum, Q) => sum + (Q.last - Q.e) * Q.q, 0);
			const base = compound ? Math.max(0, eqNow) : capital;
			for (const [prio, s, atr, w] of pending) {
				const d = data[s], o = v1At(d, d.o, t);
				if (!altNz(o)) continue;
				const pre = fill(o, 1), px = fill(o, 1); // 수량 계산 가격 · 진입가
				let [ntl, dist] = v1Size(base, mult, atr, pre, w);
				const want = ntl, lev = v1ExLev(dist, pre);
				const avail = cash - pos.reduce((sum, Q) => sum + Q.ntl / Q.lev, 0);
				ntl = Math.min(ntl, Math.max(0, avail) * lev);
				if (ntl <= 0) continue;
				const flt = P.filters ? P.filters[s] : null;
				const q = altOrderQty(ntl, pre, flt);
				if (P.filters) { // 실거래 최소 투자 금액 안내용 기록 (결과 계산에는 영향 없음)
					if (!flt) minOrder.noRule++;
					else {
						const need = capital * minOrderQty(pre, flt) / (want / pre);
						if (q > 0) minOrder.need.push(need);
						else if (need <= capital + 1e-9) minOrder.cashShort++;
						else { if (lastSkip.get(s) !== t - 1) { minOrder.need.push(need); minOrder.skipped++; } lastSkip.set(s, t); }
					}
				}
				if (q <= 0) continue;
				if (P.filters) ntl = q * px;
				cash -= ntl * fee;
				const stop = px - dist;
				pos.push({ s, e: px, ref: o, q, q0: q, ntl, lev, stop, stop0: stop, trailed: false, ext: px, t, a: atr, prio, pnl: -ntl * fee, fees: ntl * fee, fund: 0, last: px, w });
			}
			pending = [];
		}
		// 3) 보유 포지션: 펀딩 → 봉 안 손절 → 봉 마감 추적 손절
		const keep = [];
		for (const Q of pos) {
			const d = data[Q.s], o = v1At(d, d.o, t), h = v1At(d, d.h, t), l = v1At(d, d.l, t), c = v1At(d, d.c, t);
			if (!altNz(c)) { keep.push(Q); continue; }
			if (Q.fbar !== t) payFunding(Q, t, o);
			if (l <= Q.stop) { close(Q, t, Math.min(o, Q.stop), v1StopReason(Q)); continue; }
			if (h > Q.ext) Q.ext = h;
			const i = t - d.off, a = v1AtrAt(d.h, d.l, d.c, i);
			if (!Number.isNaN(a)) { const ts = Q.ext - V1.trail * a; if (ts > Q.stop) { Q.stop = ts; Q.trailed = true; } }
			Q.last = c;
			if (part && !Q.pdone && t - Q.t >= V1.partBars && c > Q.e) Q.psch = true;
			keep.push(Q);
		}
		pos = keep;
		const unreal = pos.reduce((sum, Q) => sum + (Q.last - Q.e) * Q.q, 0);
		equityCurve.push({ time: times[t], equity: cash + unreal, bar: t });
		if (t + 1 >= t1) break;
		// 4) 봉 마감 판단: 국면 → 청산 · 추적 손절가를 이미 지난 마감 → 청산 · 새 진입
		const reg = v1RegimeAt(P.btc, t);
		if (reg === -1) exits = pos.map(Q => [Q, V1_REASON.regime]);
		else exits = pos.filter(Q => { const c = v1At(data[Q.s], data[Q.s].c, t); return altNz(c) && c <= Q.stop; }).map(Q => [Q, v1StopReason(Q, true)]);
		if (reg !== 1) continue;
		const held = new Set(pos.map(Q => Q.s)), free = V1.slots - (pos.length - exits.length);
		if (free <= 0) continue;
		const cands = [];
		for (const s of universe.get(Math.floor(times[t] / DAY)) || []) {
			if (held.has(s)) continue;
			const x = v1SignalSym(data[s], t);
			if (x) cands.push([x.prio, s, x.atr]);
		}
		cands.sort((a, b) => (b[0] - a[0]) || (symbols[a[1]] < symbols[b[1]] ? -1 : symbols[a[1]] > symbols[b[1]] ? 1 : 0));
		pending = cands.slice(0, free).map(([p, s, a]) => [p, s, a, el ? v1El(P, s, t) : 1]);
	}
	const openAtEnd = pos.length, open = [];
	if (closeAtEnd) { for (const Q of pos) close(Q, t1 - 1, Q.last, '기간 종료'); pos = []; }
	for (const Q of pos) open.push({ symbol: symbols[Q.s], entryTime: times[Q.t], entry: Q.e, qty: Q.q0, qtyNow: Q.q, partial: Q.part || null, w: Q.w, stop: Q.stop, mark: Q.last, unrealized: (Q.last - Q.e) * Q.q, pnl: Q.pnl + (Q.last - Q.e) * Q.q, lev: Q.lev });
	const finalEquity = cash + pos.reduce((sum, Q) => sum + (Q.last - Q.e) * Q.q, 0);
	return { initial: capital, finalEquity, equityCurve, trades, open, fundingTotal, openAtEnd, liquidations: 0, halted: false, minOrder };
}
// 감시 종목(날짜별 상위 16)과 그 종목들의 1시간봉: 일봉 거래대금으로 날짜별 순위 → 순위에 든 종목만 '처음 든 날 6001봉 전 ~ 끝' 1시간봉을 받는다
async function loadV1Universe(startMs, endMs, progress) { // [startMs, endMs) 구간 봉을 시뮬레이션 (endMs = 마지막 마감 봉 + 1시간)
	progress('선물 종목 목록 수집 중');
	const info = await fapiJson('/fapi/v1/exchangeInfo', {}, 1);
	const startDay = Math.floor(startMs / DAY), endDay = Math.floor((endMs - HOUR) / DAY);
	const items = info.symbols.filter(v1Eligible);
	const onboard = new Map(items.map(item => [item.symbol, item.onboardDate ?? null]));
	const filters = new Map(items.map(item => [item.symbol, altMarketFilters(item)]));
	const pool = items.filter(item => item.onboardDate != null && item.onboardDate <= endDay * DAY - V1.minAgeDays * DAY).map(item => item.symbol); // 기간 안에 상장 365일을 못 넘는 종목은 순위에 들 수 없음
	let done = 0;
	const dailyRows = await mapLimit(pool, 6, async symbol => { const rows = await fetchFuturesKlines(symbol, '1d', (startDay - V1.volDays) * DAY, endDay * DAY); progress(`선물 ${pool.length}종목 일봉 거래대금 수집 ${++done}/${pool.length}`); return rows; });
	const daily = new Map(pool.map((symbol, i) => [symbol, new Map(dailyRows[i].map(row => [Math.floor(row.time / DAY), row.quoteVolume]))]));
	const byDay = new Map(), first = new Map();
	for (let day = startDay; day <= endDay; day++) {
		const list = v1RankDay(daily, onboard, day);
		byDay.set(day, list);
		for (const s of list) if (!first.has(s)) first.set(s, day);
	}
	const symbols = [...first.keys()].sort();
	done = 0;
	const hourly = await mapLimit(symbols, 6, async symbol => {
		const rows = await fetchFuturesKlines(symbol, '1h', first.get(symbol) * DAY - V1_NEED_BARS * HOUR, endMs);
		progress(`감시 종목 ${symbols.length}개 1시간봉 수집 ${++done}/${symbols.length} (종목마다 지표 준비 6,001봉 포함 · 이후 재실행은 캐시 사용)`);
		return rows;
	});
	return { symbols, hourly, byDay, first, onboard, filters, eligibleCount: items.length, poolCount: pool.length };
}
function v1Prepare(symbols, hourly, first, gridStart, gridEnd) { // 격자 [gridStart, gridEnd] · 종목마다 '처음 감시된 날 6001봉 전'부터의 배열
	const T = Math.floor((gridEnd - gridStart) / HOUR) + 1, times = new Float64Array(T);
	for (let t = 0; t < T; t++) times[t] = gridStart + t * HOUR;
	const data = symbols.map((symbol, k) => {
		const from = Math.max(gridStart, first.get(symbol) * DAY - V1_NEED_BARS * HOUR), off = Math.round((from - gridStart) / HOUR), n = T - off;
		const mk = () => new Float64Array(n).fill(NaN), o = mk(), h = mk(), l = mk(), c = mk(), q = mk();
		for (const row of hourly[k]) { const i = Math.round((row.time - from) / HOUR); if (i < 0 || i >= n || row.time - from !== i * HOUR) continue; o[i] = row.open; h[i] = row.high; l[i] = row.low; c[i] = row.close; q[i] = row.quoteVolume ?? NaN; }
		return { off, o, h, l, c, q, hm: v1HighMax(h), fund: null };
	});
	return { symbols, data, T, times, gridStart };
}
function v1SetFunding(P, eventsBySymbol) { // 펀딩 시각 이후 첫 봉 시가에 정산 (aiv1 funding {sym: {bar: rate}} 와 같은 봉 번호)
	P.data.forEach((d, s) => {
		const events = eventsBySymbol.get(P.symbols[s]), m = new Map();
		if (events) for (const event of events) { const bar = Math.ceil((event.time - P.gridStart) / HOUR); if (bar >= 0 && bar < P.T) m.set(bar, (m.get(bar) || 0) + event.rate); }
		d.fund = m;
	});
}
async function runV1Backtest({ start, end, commission, leverage, fundingMode, capital, compound, improved = false }) {
	const progress = text => setStatus(text, true);
	const startMs = Math.floor(start.getTime() / DAY) * DAY;
	const gridEnd = Math.min(Math.floor(end.getTime() / HOUR) * HOUR, Math.floor(Date.now() / HOUR) * HOUR - HOUR); // 마감된 봉까지만
	if (gridEnd - startMs < 7 * DAY) throw new Error('AI 내멋대로 전략 V1 은 최소 7일 이상 기간이 필요합니다.');
	const mult = Math.round(Number(leverage) || 1);
	if (!(mult >= 1 && mult <= V1.maxMult)) throw new Error(`AI 내멋대로 전략 V1 의 레버리지(위험 배수)는 1~${V1.maxMult}배입니다.`);
	const U = await loadV1Universe(startMs, gridEnd + HOUR, progress);
	if (!U.symbols.length) throw new Error('감시 종목을 찾지 못했습니다.');
	progress('BTC 1시간봉 수집 중 (국면 판단: EMA1000)');
	const gridStart = startMs - V1_NEED_BARS * HOUR, t0 = V1_NEED_BARS;
	const btcRows = await fetchFuturesKlines(V1.regime, '1h', gridStart, gridEnd + HOUR);
	progress(`${U.symbols.length}종목 신호 계산 중`); await sleep(30);
	const P = v1Prepare(U.symbols, U.hourly, U.first, gridStart, gridEnd);
	P.filters = U.symbols.map(symbol => U.filters.get(symbol) ?? null);
	P.btc = new Float64Array(P.T).fill(NaN);
	for (const row of btcRows) { const t = Math.round((row.time - gridStart) / HOUR); if (t >= 0 && t < P.T) P.btc[t] = row.close; }
	const index = new Map(U.symbols.map((symbol, k) => [symbol, k]));
	const universe = new Map([...U.byDay].map(([day, list]) => [day, list.map(symbol => index.get(symbol))]));
	const sim = () => v1Simulate(P, t0, P.T, capital, universe, { mult, fee: commission, compound, el: improved, part: improved });
	let result, fundingLabel = '펀딩비 미반영';
	if (fundingMode === 'off') result = sim();
	else if (fundingMode !== 'actual') {
		const fixed = fixedFundingEvents(gridStart, gridEnd + HOUR);
		v1SetFunding(P, new Map(U.symbols.map(symbol => [symbol, fixed])));
		result = sim();
		fundingLabel = '고정 펀딩비 0.01% / 8시간';
	} else { // 보유한 구간의 펀딩비만 받아 다시 계산 (새로 생긴 보유 구간이 없을 때까지)
		const covered = new Map(), eventMap = new Map(), failed = new Set(), GAP = 30 * DAY;
		const isCovered = (symbol, a, b) => (covered.get(symbol) || []).some(([x, y]) => x <= a && b <= y);
		let fetched = 0;
		for (let round = 0; round < 8; round++) {
			result = sim();
			const need = new Map();
			for (const trade of result.trades) {
				const a = trade.entryTime - HOUR, b = trade.exitTime + HOUR;
				if (isCovered(trade.symbol, a, b)) continue;
				if (!need.has(trade.symbol)) need.set(trade.symbol, []);
				need.get(trade.symbol).push([a, b]);
			}
			if (!need.size) break;
			const jobs = [];
			for (const [symbol, list] of need) {
				list.sort((x, y) => x[0] - y[0]);
				const merged = [];
				for (const [a, b] of list) { const last = merged[merged.length - 1]; if (last && a - last[1] <= GAP) last[1] = Math.max(last[1], b); else merged.push([a, b]); }
				for (const [a, b] of merged) jobs.push([symbol, a, b]);
			}
			let done = 0;
			await mapLimit(jobs, 3, async ([symbol, a, b]) => {
				let list = null;
				try { list = await fetchFundingRange(symbol, a, b); } catch { list = null; }
				if (!list) { failed.add(symbol); list = fixedFundingEvents(a, b).filter(event => event.time >= a && event.time <= b); }
				if (!eventMap.has(symbol)) eventMap.set(symbol, new Map());
				for (const event of list) eventMap.get(symbol).set(event.time, event.rate);
				if (!covered.has(symbol)) covered.set(symbol, []);
				covered.get(symbol).push([a, b]);
				fetched++;
				progress(`보유 구간 펀딩비 수집 ${++done}/${jobs.length} (${round + 1}회차)`);
			});
			v1SetFunding(P, new Map([...eventMap].map(([symbol, map]) => [symbol, [...map].map(([time, rate]) => ({ time, rate }))])));
		}
		const traded = new Set(result.trades.map(trade => trade.symbol));
		const missing = [...traded].filter(symbol => failed.has(symbol)).length;
		fundingLabel = `실제 펀딩비 (거래 종목 ${traded.size}개의 보유 구간, 조회 ${fetched}회${missing ? `, ${missing}개 종목 일부 구간은 조회 실패로 고정 0.01%` : ''})`;
	}
	const stats = runStats(result), money = value => `${value >= 0 ? '+' : '-'}$${Math.abs(value).toFixed(2)}`;
	const why = k => { const list = result.trades.filter(trade => trade.why.replace(V1_REASON.partTag, '') === k); return `${k} ${list.length}건 ${money(list.reduce((sum, trade) => sum + trade.pnl, 0))}`; };
	const avgHold = result.trades.length ? result.trades.reduce((sum, trade) => sum + (trade.exitBar - trade.entryBar + 1), 0) / result.trades.length : 0;
	const uniqueSymbols = new Set(result.trades.map(trade => trade.symbol)).size;
	const levs = result.trades.map(trade => trade.lev).sort((a, b) => a - b), medLev = levs.length ? levs[Math.floor(levs.length / 2)] : null;
	const baseText = compound ? '평가 자산' : '투자 금액';
	const rules = `감시: 매일 UTC 0시(한국 9시), 바이낸스 USDT 코인 무기한 선물 중 상장 ${V1.minAgeDays}일 이상 · 직전 ${V1.volDays}일 평균 일 거래대금 상위 ${V1.top}종목 (스테이블코인 · 금은 토큰 제외, BTC · ETH 포함) / ` +
		`국면: BTCUSDT 1시간봉 종가 > EMA${V1.btcEma} 일 때만 새 진입, 종가 ≤ EMA${V1.btcEma} 이 되면 보유 포지션 전부 청산 / ` +
		`진입(롱만): 1시간봉 종가 > 직전 ${V1.breakout}봉(10일) 최고가 · 종가 > EMA${V1.ema} → 다음 봉 시가 · 후보가 많으면 30일 모멘텀 ÷ 변동성 큰 순 · 동시 보유 최대 ${V1.slots}종목 / ` +
		`수량: 손절에 걸리면 ${baseText}의 ${(V1.risk * 100 * mult).toFixed(1)}%를 잃도록 (손절 거리 ${V1.stop}×ATR24) · 종목당 최대 ${baseText}의 ${V1.capPos * 100 * mult}% / ` +
		`청산: 진입가 − ${V1.stop}×ATR 손절 → 봉 마감마다 진입 후 최고가 − ${V1.trail}×ATR 로 따라 올림(내리지 않음) · 익절 없음 / ` +
		`거래소 마진: 격리 · 종목 레버리지는 손절 거리의 2배 밖에 청산가가 오도록 자동(1~${V1.maxExLev}배)` +
		(improved ? ` / V1.1 과열 감산: 직전에 끝난 UTC 하루(1시간봉 24개 모두 있는 날) 종가 ÷ ${V1.elSma}일 평균 − 1 > ${V1.elExt * 100}% 이면 ×${V1.elCut}, 최근 ${V1.elVolShort}일 ÷ ${V1.elVolLong}일 평균 거래대금 > 1 이면 ×${V1.elCut} (위험에 곱함) / ` +
			`V1.1 절반 익절: 진입 ${V1.partBars}봉(5일) 뒤 처음으로 종가 > 진입가로 마감하면 다음 봉 시가에 절반 매도 → 손절을 진입가로 (${V1_REASON.be}). 절반 또는 남는 수량이 최소 주문 미만이면 생략` : '');
	const validationText = `AI 내멋대로 전략 ${improved ? 'V1.1 (대형 코인 추세 돌파 포트폴리오 · 과열 감산 · 5일 뒤 절반 익절' : 'V1 (대형 코인 추세 돌파 포트폴리오'} · 롱 전용) · 투자 금액 $${fmtUsd(capital)} · 위험 배수 ${mult}배(레버리지 설정) · 감시 종목 누적 ${U.symbols.length}개 (선물 ${U.eligibleCount}종목 중). ${rules}. ` +
		`결과: ${why(V1_REASON.trail)} · ${why(V1_REASON.stop)} · ${why(V1_REASON.regime)}${improved ? ` · ${why(V1_REASON.be)} · 절반 익절 ${result.trades.filter(trade => trade.partial).length}건${result.minOrder && result.minOrder.partSkipped ? ` (최소 주문 미만 생략 ${result.minOrder.partSkipped}건)` : ''}` : ''} · 거래 종목 ${uniqueSymbols}개 · 평균 보유 ${avgHold.toFixed(1)}시간${medLev ? ` · 거래소 레버리지 중앙값 ${medLev}배` : ''}${result.openAtEnd ? ` · 기간 종료 시 보유 ${result.openAtEnd}건은 종가 청산` : ''}. ` +
		`${fundingLabel} · 펀딩비 순${result.fundingTotal >= 0 ? '지불' : '수령'} ${money(-result.fundingTotal)}. 복리 ${compound ? 'ON' : 'OFF'}. ` +
		`수량은 실거래처럼 거래소 시장가 수량 단위로 내리고 최소 주문 금액 미만이면 진입하지 않습니다(현재 거래소 규칙 기준). 실거래(SIKJIN Real Trader)도 같은 규칙 · 같은 계산식입니다. 현재 상장 중인 선물만 받을 수 있어 기간 중 상장 폐지된 종목은 빠져 있습니다(생존 편향).`;
	const rowsBySymbol = new Map();
	for (const symbol of new Set(result.trades.map(trade => trade.symbol))) {
		const d = P.data[index.get(symbol)], rows = [];
		for (let t = Math.max(t0, d.off); t < P.T; t++) { const i = t - d.off; if (!Number.isNaN(d.c[i])) rows.push({ time: P.times[t], open: d.o[i], high: d.h[i], low: d.l[i], close: d.c[i] }); }
		rowsBySymbol.set(symbol, rows);
	}
	return { result, validationText, rowsBySymbol, stats, candidates: U.symbols.length, mult };
}

// ---- AI 초단타 전략 (XRP·SOL 급락 반등 · 1분봉) ----
// TEST_2_REAL/aiscalp.py 와 한 줄씩 같은 계산 (실거래 engine.scalp_on_bar · 실거래 VS 시뮬레이션 비교와 거래 단위로 일치해야 함 — 바꾸면 모두)
const SCALP = { symbols: ['XRPUSDT', 'SOLUSDT'], body: 0.02, drop: 0.03, win: 15, tp: 0.4, sl: 2.0, hold: 60, cool: 24 * 3600000, frac: 0.5, maxMult: 3, maxExLev: 10 };
const SCALP_REASON = { tp: '반등 목표 익절', sl: '급락 손절', time: '60분 시간 청산', end: '기간 종료' };
const MINUTE = 60000;
function scalpSignalAt(o, h, l, c, i, win = SCALP.win) { // 봉 i 마감 신호 → D (없으면 null)
	if (i < win - 1) return null;
	const oo = o[i], cc = c[i], ll = l[i];
	if (!(oo > 0 && cc > 0)) return null;
	if (!(cc / oo - 1 <= -SCALP.body)) return null;
	let mh = h[i - win + 1];
	for (let k = i - win + 2; k <= i; k++) if (h[k] > mh) mh = h[k];
	const D = 1 - cc / mh;
	if (!(D >= SCALP.drop)) return null;
	if (!(Math.min(oo, cc) - ll <= oo - cc)) return null;
	return D;
}
const scalpTp = (entry, D) => entry * (1 + SCALP.tp * D);
const scalpSl = (entry, D) => entry * (1 - SCALP.sl * D);
const scalpExLev = D => Math.max(1, Math.min(SCALP.maxExLev, Math.floor(1 / (2 * SCALP.sl * D)))); // 청산 거리가 손절 거리(2·D)의 2배 이상
const scalpSize = (base, mult) => base * SCALP.frac * mult; // 종목당 주문 금액
const scalpWindowOk = (t, i, win = SCALP.win) => i >= win - 1 && t[i] - t[i - win + 1] === (win - 1) * MINUTE;
// data: {종목: {t, o, h, l, c}} 1분봉 (시각 오름차순 · 빠진 봉은 그냥 없음) · start/end: 신호 봉 시각 [start, end) · funding: {종목: Map(봉 시각 → 비율)}
function scalpSimulate(data, capital, { mult = 1, fee = 0.0005, compound = false, start = null, end = null, funding = null, filters = null, slip = 0, closeAtEnd = true } = {}) {
	const syms = SCALP.symbols.filter(s => data[s] && data[s].t.length);
	const ptr = {}, size = {};
	for (const s of syms) { ptr[s] = 0; size[s] = data[s].t.length; }
	let lastT = null;
	for (const s of syms) { const tl = data[s].t[size[s] - 1]; if (lastT === null || tl > lastT) lastT = tl; }
	let cash = capital, fundTotal = 0, coolUntil = -1, daySeen = null;
	const pos = new Map(), trades = [], curve = [], cools = [], minOrder = { need: [], skipped: 0, noRule: 0, cashShort: 0 };
	const fill = (px, side) => side === 1 ? px * (1 + slip) : px * (1 - slip);
	const unreal = () => { let u = 0; for (const Q of pos.values()) u += (Q.last - Q.e) * Q.q; return u; };
	const close = (Q, T, price, why, exitTime) => {
		const px = fill(price, -1);
		const g = (px - Q.e) * Q.q - Q.q * px * fee;
		cash += g; Q.pnl += g; Q.fees += Q.q * px * fee;
		trades.push({ symbol: Q.s, side: '롱', d: 1, signalTime: Q.sig, entryTime: Q.t, exitTime, exitBar: T, entry: Q.e, entryRef: Q.ref, exit: px, exitRef: price,
			qty: Q.q, notional: Q.ntl, reason: `[${Q.s.replace(/USDT$/, '')}] ${why}`, why, pnl: Q.pnl, funding: Q.fund, fees: Q.fees, tp: Q.tp, sl: Q.sl, D: Q.D, lev: Q.lev,
			bars: (T - Q.t) / MINUTE + 1 });
	};
	for (;;) {
		let T = null;
		const at = {};
		for (const s of syms) { const p = ptr[s]; if (p < size[s]) { const tm = data[s].t[p]; if (T === null || tm < T) T = tm; } }
		if (T === null) break;
		for (const s of syms) { const p = ptr[s]; if (p < size[s] && data[s].t[p] === T) { at[s] = p; ptr[s] = p + 1; } }
		// 1) 보유 포지션: 펀딩 → 봉 안 손절 → 봉 안 익절 → 60번째 봉 마감 시간 청산
		let exited = false;
		for (const s of syms) {
			const Q = pos.get(s);
			if (!Q || T < Q.t) continue;
			const i = at[s];
			if (i === undefined) continue;
			const d = data[s], o = d.o[i], h = d.h[i], l = d.l[i], c = d.c[i];
			const fr = funding && funding[s] ? funding[s].get(T) : undefined;
			if (fr && Q.t < T) { const pay = Q.q * o * fr; cash -= pay; Q.pnl -= pay; Q.fund += pay; fundTotal += pay; }
			if (l <= Q.sl) { close(Q, T, Math.min(o, Q.sl), SCALP_REASON.sl, T); coolUntil = Math.max(coolUntil, T + MINUTE + SCALP.cool); cools.push({ symbol: s, bar: T, until: coolUntil }); }
			else if (h >= Q.tp) close(Q, T, Math.max(o, Q.tp), SCALP_REASON.tp, T);
			else if (T >= Q.tend) close(Q, T, c, SCALP_REASON.time, T + MINUTE);
			else { Q.last = c; continue; }
			pos.delete(s); exited = true;
		}
		const day = Math.floor(T / DAY);
		if (pos.size || exited || day !== daySeen || T === lastT) { daySeen = day; curve.push({ time: T, equity: cash + unreal() }); }
		// 2) 봉 마감 판단: 신호 → 다음 봉 시가 진입
		if ((start !== null && T < start) || (end !== null && T >= end)) continue;
		if (T + MINUTE < coolUntil) continue;
		let base = null;
		for (const s of syms) {
			if (pos.has(s)) continue;
			const i = at[s];
			if (i === undefined) continue;
			const d = data[s], t = d.t;
			const D = scalpSignalAt(d.o, d.h, d.l, d.c, i);
			if (D === null || i + 1 >= size[s] || t[i + 1] !== T + MINUTE || !scalpWindowOk(t, i)) continue;
			if (base === null) base = compound ? Math.max(0, cash) : capital;
			const o1 = d.o[i + 1], pre = fill(o1, 1), px = fill(o1, 1); // 수량 계산 가격 · 진입가
			const want = scalpSize(base, mult), lev = scalpExLev(D);
			let margin = 0;
			for (const Q of pos.values()) margin += Q.ntl / Q.lev;
			const avail = cash - margin;
			let ntl = Math.min(want, Math.max(0, avail) * lev);
			if (ntl <= 0) continue;
			const flt = filters ? (filters[s] ?? null) : null;
			const q = altOrderQty(ntl, pre, flt);
			if (filters) {
				if (!flt) minOrder.noRule++;
				else {
					const need = capital * minOrderQty(pre, flt) / (want / pre);
					if (q > 0) minOrder.need.push(need);
					else if (need <= capital + 1e-9) minOrder.cashShort++;
					else { minOrder.need.push(need); minOrder.skipped++; }
				}
			}
			if (q <= 0) continue;
			if (filters) ntl = q * px;
			cash -= ntl * fee;
			pos.set(s, { s, e: px, ref: o1, q, ntl, lev, D, tp: scalpTp(px, D), sl: scalpSl(px, D), t: T + MINUTE, tend: T + MINUTE + (SCALP.hold - 1) * MINUTE,
				sig: T, pnl: -ntl * fee, fees: ntl * fee, fund: 0, last: px });
		}
	}
	const openAtEnd = pos.size, open = [];
	if (closeAtEnd && lastT !== null) {
		for (const Q of [...pos.values()]) close(Q, lastT, Q.last, SCALP_REASON.end, lastT + MINUTE);
		pos.clear();
		if (curve.length && curve[curve.length - 1].time === lastT) curve[curve.length - 1] = { time: lastT, equity: cash };
	}
	for (const Q of pos.values()) open.push({ symbol: Q.s, entryTime: Q.t, entry: Q.e, qty: Q.q, stop: Q.sl, target: Q.tp, mark: Q.last, unrealized: (Q.last - Q.e) * Q.q, pnl: Q.pnl + (Q.last - Q.e) * Q.q, lev: Q.lev, D: Q.D });
	return { initial: capital, finalEquity: cash + unreal(), equityCurve: curve, trades, open, fundingTotal: fundTotal, openAtEnd, minOrder, cooldowns: cools, liquidations: 0, halted: false };
}
// 1분봉: 지난 기간은 바이낸스 공개 데이터(data.binance.vision) 월별 · 일별 zip (선물 API 요청 한도와 무관), 최근 2~3일만 선물 API
const SCALP_VISION = 'https://data.binance.vision/data/futures/um';
const SCALP_FIRST_DAY = Date.UTC(2021, 0, 1); // 연구 시작일 (두 종목 모두 1분봉 파일이 있는 기간부터)
let SCALP_CACHE = {}; // 종목 → {from, upto, t, o, h, l, c}: 마지막으로 받은 1분봉 [from, upto) — 같은 기간 안에서 다시 실행하면 다시 받지 않고, 끝이 늘어나면 새로 마감된 봉만 더 받음
async function scalpUnzip(buffer) { // zip 첫 파일의 글자 (중앙 디렉터리로 위치 · 크기를 읽고 브라우저 내장 압축 해제)
	const u8 = new Uint8Array(buffer), dv = new DataView(buffer);
	let eocd = -1;
	for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
	if (eocd < 0) throw new Error('zip 형식 오류');
	const cd = dv.getUint32(eocd + 16, true);
	if (dv.getUint32(cd, true) !== 0x02014b50) throw new Error('zip 형식 오류');
	const method = dv.getUint16(cd + 10, true), csize = dv.getUint32(cd + 20, true), lho = dv.getUint32(cd + 42, true);
	if (dv.getUint32(lho, true) !== 0x04034b50) throw new Error('zip 형식 오류');
	const at = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true), raw = u8.subarray(at, at + csize);
	if (method === 0) return new TextDecoder().decode(raw);
	if (method !== 8) throw new Error('zip 압축 방식 오류');
	return await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}
function scalpParseInto(text, cols, k, startMs, endMs) { // 바이낸스 klines CSV → cols 뒤에 이어 쓰기 (머리글 · 범위 밖 · 이미 있는 봉은 건너뜀) → 새 봉 수
	const { t, o, h, l, c } = cols;
	let i = 0;
	while (i < text.length) {
		let j = text.indexOf('\n', i);
		if (j < 0) j = text.length;
		const c0 = text.charCodeAt(i);
		if (c0 >= 48 && c0 <= 57) {
			const p = text.slice(i, j).split(',', 5);
			let tm = Number(p[0]);
			if (tm > 1e14) tm = Math.floor(tm / 1000); // 마이크로초로 바뀐 파일 대비
			if (tm >= startMs && tm < endMs && (k === 0 || tm > t[k - 1]) && k < t.length) { t[k] = tm; o[k] = Number(p[1]); h[k] = Number(p[2]); l[k] = Number(p[3]); c[k] = Number(p[4]); k++; }
		}
		i = j + 1;
	}
	return k;
}
async function scalpFileText(symbol, kind, tag) { // kind: monthly | daily · 아직 안 올라왔거나 없으면 null
	let response;
	for (let attempt = 0; ; attempt++) {
		try { response = await fetch(`${SCALP_VISION}/${kind}/klines/${symbol}/1m/${symbol}-1m-${tag}.zip`); break; }
		catch { if (attempt >= 2) throw new Error('바이낸스 공개 데이터(data.binance.vision)에 연결하지 못했습니다. 인터넷 연결을 확인하세요.'); await sleep(1500 * (attempt + 1)); }
	}
	if (response.status === 404 || response.status === 403) return null;
	if (!response.ok) throw new Error(`바이낸스 공개 데이터 요청 실패 (HTTP ${response.status})`);
	return await scalpUnzip(await response.arrayBuffer());
}
async function scalpApiInto(symbol, startMs, endMs, cols, k) { // [startMs, endMs) 1분봉 (선물 API · 요청당 가중치 5) → 새 봉 수
	let cursor = startMs;
	while (cursor < endMs) {
		const data = await fapiJson('/fapi/v1/klines', { symbol, interval: '1m', startTime: String(cursor), endTime: String(endMs - 1), limit: '1000' }, 5);
		if (!Array.isArray(data) || !data.length) break;
		for (const row of data) {
			const tm = Number(row[0]);
			if (tm >= startMs && tm < endMs && (k === 0 || tm > cols.t[k - 1]) && k < cols.t.length) { cols.t[k] = tm; cols.o[k] = Number(row[1]); cols.h[k] = Number(row[2]); cols.l[k] = Number(row[3]); cols.c[k] = Number(row[4]); k++; }
		}
		cursor = Number(data[data.length - 1][0]) + MINUTE;
		if (data.length < 1000) break;
	}
	return k;
}
async function scalpLoadRange(symbol, startMs, endMs, progress) { // [startMs, endMs) 1분봉 → {t, o, h, l, c, gapDays} (빠진 봉은 그냥 없음 · 중간 사본 없이 바로 채움)
	const n = Math.max(0, Math.ceil((endMs - startMs) / MINUTE));
	const cols = { t: new Float64Array(n), o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n) };
	const today = Math.floor(Date.now() / DAY) * DAY, fileEnd = Math.min(endMs, today - DAY); // 어제 0시(UTC) 전까지는 파일 (어제 파일은 오늘 오전에야 올라옴)
	let k = 0, cursor = startMs, gapDays = 0;
	while (cursor < fileEnd) {
		const d = new Date(cursor), y = d.getUTCFullYear(), m = d.getUTCMonth(), monthEnd = Date.UTC(y, m + 1, 1), tag = `${y}-${pad2(m + 1)}`;
		const text = monthEnd <= fileEnd ? await scalpFileText(symbol, 'monthly', tag) : null;
		if (text !== null) { k = scalpParseInto(text, cols, k, startMs, endMs); cursor = monthEnd; progress(`${symbol} 1분봉 ${tag} 받는 중 (바이낸스 공개 데이터 월별 파일)`); continue; }
		const dayStart = Math.floor(cursor / DAY) * DAY, dayTag = `${tag}-${pad2(d.getUTCDate())}`;
		const dayText = await scalpFileText(symbol, 'daily', dayTag);
		if (dayText === null) {
			if (dayStart >= today - 3 * DAY) break; // 최근 며칠 파일이 아직 안 올라옴 → 여기부터 선물 API
			gapDays++; cursor = dayStart + DAY; continue; // 오래전 날짜 파일이 없음 → 그날은 빈 봉 (판단 안 함)
		}
		k = scalpParseInto(dayText, cols, k, startMs, endMs); cursor = dayStart + DAY; progress(`${symbol} 1분봉 ${dayTag} 받는 중 (일별 파일)`);
	}
	if (cursor < endMs) { progress(`${symbol} 최근 1분봉 받는 중 (선물 API)`); k = await scalpApiInto(symbol, cursor, endMs, cols, k); }
	return { t: cols.t.subarray(0, k), o: cols.o.subarray(0, k), h: cols.h.subarray(0, k), l: cols.l.subarray(0, k), c: cols.c.subarray(0, k), gapDays };
}
const scalpLowerBound = (t, x) => { let lo = 0, hi = t.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (t[mid] < x) lo = mid + 1; else hi = mid; } return lo; };
async function loadScalp1m(symbol, from, endMs, progress) { // [from, endMs) → {t, o, h, l, c} (Float64Array)
	let hit = SCALP_CACHE[symbol];
	if (hit && !(hit.from <= from && hit.upto > from)) { delete SCALP_CACHE[symbol]; hit = null; } // 다른 기간 → 지난 데이터는 버리고 (메모리) 새로 받음
	if (!hit) {
		const got = await scalpLoadRange(symbol, from, endMs, progress);
		hit = SCALP_CACHE[symbol] = { from, upto: endMs, t: got.t, o: got.o, h: got.h, l: got.l, c: got.c, gapDays: got.gapDays };
	} else if (hit.upto < endMs) { // 끝만 늘어남 (종료일이 오늘이면 다시 실행할 때마다) → 새로 마감된 봉만 받아 이어 붙임
		const tail = await scalpLoadRange(symbol, hit.upto, endMs, progress), n = hit.t.length, m = tail.t.length, join = (a, b) => { const out = new Float64Array(n + m); out.set(a); out.set(b, n); return out; };
		hit = SCALP_CACHE[symbol] = { from: hit.from, upto: endMs, t: join(hit.t, tail.t), o: join(hit.o, tail.o), h: join(hit.h, tail.h), l: join(hit.l, tail.l), c: join(hit.c, tail.c), gapDays: hit.gapDays + tail.gapDays };
	}
	const a = scalpLowerBound(hit.t, from), b = scalpLowerBound(hit.t, endMs);
	return { t: hit.t.subarray(a, b), o: hit.o.subarray(a, b), h: hit.h.subarray(a, b), l: hit.l.subarray(a, b), c: hit.c.subarray(a, b), gapDays: hit.gapDays };
}
async function runScalpBacktest({ start, end, commission, leverage, fundingMode, capital, compound }) {
	const progress = text => setStatus(text, true);
	const mult = Math.round(Number(leverage) || 1);
	if (!(mult >= 1 && mult <= SCALP.maxMult)) throw new Error(`AI 초단타 전략의 레버리지(주문 금액 배수)는 1~${SCALP.maxMult}배입니다.`);
	const startMs = Math.max(SCALP_FIRST_DAY, Math.floor(start.getTime() / MINUTE) * MINUTE), clamped = start.getTime() < SCALP_FIRST_DAY;
	const endMs = Math.min(Math.floor(end.getTime() / MINUTE) * MINUTE + MINUTE, Math.floor((Date.now() - 5000) / MINUTE) * MINUTE); // 마감된 지 5초 넘은 1분봉까지만
	if (endMs - startMs < DAY) throw new Error('AI 초단타 전략은 최소 1일 이상 기간이 필요합니다 (연구 데이터와 같은 2021-01-01부터 가능).');
	const from = startMs - (SCALP.win - 1) * MINUTE, data = {};
	for (const symbol of SCALP.symbols) data[symbol] = await loadScalp1m(symbol, from, endMs, progress);
	if (!SCALP.symbols.some(s => data[s].t.length)) throw new Error('1분봉 데이터를 받지 못했습니다.');
	progress('바이낸스 선물 주문 규칙 확인 중');
	const info = await fapiJson('/fapi/v1/exchangeInfo', {}, 1), filters = {};
	for (const item of info.symbols) if (SCALP.symbols.includes(item.symbol)) filters[item.symbol] = altMarketFilters(item);
	let funding = null, fundingLabel = '펀딩비 미반영';
	const toBars = events => { const m = new Map(); for (const ev of events) { const b = Math.ceil(ev.time / MINUTE) * MINUTE; m.set(b, (m.get(b) || 0) + ev.rate); } return m; };
	if (fundingMode === 'fixed') { const ev = fixedFundingEvents(startMs, endMs + MINUTE); funding = {}; for (const s of SCALP.symbols) funding[s] = toBars(ev); fundingLabel = '고정 펀딩비 0.01% / 8시간'; }
	else if (fundingMode === 'actual') {
		funding = {};
		let failed = 0;
		for (const s of SCALP.symbols) {
			progress(`${s} 펀딩비 수집 중`);
			let ev = null;
			try { ev = await fetchFundingRange(s, startMs, endMs + MINUTE); } catch { ev = null; }
			if (!ev) { failed++; ev = fixedFundingEvents(startMs, endMs + MINUTE); }
			funding[s] = toBars(ev);
		}
		fundingLabel = `실제 펀딩비${failed ? ` (${failed}종목 조회 실패 → 고정 0.01%)` : ''}`;
	}
	progress('급락 신호 · 거래 계산 중'); await sleep(30);
	const result = scalpSimulate(data, capital, { mult, fee: commission, compound, start: startMs, end: endMs, funding, filters });
	const stats = runStats(result), money = value => `${value >= 0 ? '+' : '-'}$${Math.abs(value).toFixed(2)}`;
	let peak = capital, mddCap = 0;
	for (const point of result.equityCurve) { peak = Math.max(peak, point.equity); mddCap = Math.min(mddCap, (point.equity - peak) / capital * 100); }
	const why = k => { const list = result.trades.filter(trade => trade.why === k); return `${k} ${list.length}건 ${money(list.reduce((sum, trade) => sum + trade.pnl, 0))}`; };
	const bySym = s => { const list = result.trades.filter(trade => trade.symbol === s), w = list.filter(trade => trade.pnl > 0).length; return `${s.replace(/USDT$/, '')} ${list.length}건 (승률 ${list.length ? (w / list.length * 100).toFixed(0) : 0}%) ${money(list.reduce((sum, trade) => sum + trade.pnl, 0))}`; };
	const holds = result.trades.map(trade => trade.bars).sort((a, b) => a - b), medHold = holds.length ? holds[Math.floor(holds.length / 2)] : 0;
	const days = (endMs - startMs) / DAY, perYear = result.trades.length / Math.max(days, 1) * 365;
	const years = [];
	if (days > 400) {
		for (let y = new Date(startMs).getUTCFullYear(); y <= new Date(endMs - 1).getUTCFullYear(); y++) {
			const a = Date.UTC(y, 0, 1), b = Date.UTC(y + 1, 0, 1), list = result.trades.filter(trade => trade.entryTime >= a && trade.entryTime < b);
			const pts = result.equityCurve.filter(point => point.time >= a && point.time < b), first = result.equityCurve.find(point => point.time >= a);
			const base = compound ? (first ? first.equity : capital) : capital;
			let pk = first ? first.equity : capital, md = 0;
			for (const point of pts) { pk = Math.max(pk, point.equity); md = Math.min(md, (point.equity - pk) / base * 100); }
			years.push(`${y} ${formatPct(list.reduce((sum, trade) => sum + trade.pnl, 0) / base * 100)} / MDD ${formatPct(md)} / ${list.length}건`);
		}
	}
	const baseText = compound ? '평가 자산(투자 금액 + 실현손익)' : '투자 금액';
	const rules = `XRPUSDT · SOLUSDT 1분봉 마감마다: 몸통 ≤ −${SCALP.body * 100}%인 장대 음봉 · 신호 봉 포함 최근 ${SCALP.win}분 최고가 대비 하락률 D ≥ ${SCALP.drop * 100}% · 아래꼬리 ≤ 몸통이면 다음 봉 시가에 롱 / ` +
		`익절 진입가 × (1 + ${SCALP.tp}·D) · 손절 진입가 × (1 − ${SCALP.sl}·D) (같은 봉에 둘 다 닿으면 손절로 계산) · ${SCALP.hold}분 안에 못 닿으면 ${SCALP.hold}번째 봉 종가 청산 / ` +
		`손절이 나면 두 종목 모두 24시간 새 진입 없음 / 종목당 1포지션 · 주문 금액 = ${baseText} × ${SCALP.frac * 100}% × 레버리지 ${mult}배 / 거래소 마진: 격리 · 종목 레버리지는 손절 거리의 2배 밖에 청산가가 오도록 자동(1~${SCALP.maxExLev}배)`;
	const gapDays = Math.max(...SCALP.symbols.map(s => data[s].gapDays || 0));
	const validationText = `AI 초단타 전략 (XRP·SOL 급락 반등 · 1분봉 · 롱 전용) · 투자 금액 $${fmtUsd(capital)} · 레버리지(주문 금액 배수) ${mult}배 · 1분봉 ${(data[SCALP.symbols[0]].t.length + data[SCALP.symbols[1]].t.length).toLocaleString('ko-KR')}개` +
		`${clamped ? ' (1분봉 연구 데이터가 2021-01-01부터라 시작일을 2021-01-01로 맞춤)' : ''}${gapDays ? ` · 공개 데이터 파일이 없는 날 ${gapDays}일은 판단 없음` : ''}. ${rules}. ` +
		`결과: 거래 ${result.trades.length}건${days >= 60 ? ` (연 약 ${perYear.toFixed(0)}건)` : ''} · 승률 ${stats.winRate.toFixed(1)}% · ${why(SCALP_REASON.tp)} · ${why(SCALP_REASON.time)} · ${why(SCALP_REASON.sl)}` +
		`${result.openAtEnd ? ` · 기간 종료 시 보유 ${result.openAtEnd}건은 종가 청산` : ''} · 종목별 ${SCALP.symbols.map(bySym).join(' · ')} · 보유 시간 중앙값 ${medHold}분 · 손절 뒤 24시간 쉬기 ${result.cooldowns.length}번. ` +
		`MDD 투자금 대비 ${formatPct(mddCap)} · 고점 대비 ${formatPct(stats.mdd)} (보유 중에는 1분봉 종가로 평가). ${years.length ? `연도별 (${compound ? '그해 시작 자산' : '투자 금액'} 대비 수익 / 그해 MDD / 거래) ${years.join(' · ')}. ` : ''}` +
		`${funding ? `${fundingLabel} · 펀딩비 순${result.fundingTotal >= 0 ? '지불' : '수령'} ${money(-result.fundingTotal)}` : `${fundingLabel} (보유 시간이 대부분 몇 분이라 영향 작음)`}. 복리 ${compound ? 'ON' : 'OFF'}. ` +
		`수량은 실거래처럼 거래소 시장가 수량 단위로 내리고 최소 주문 금액 미만이면 진입하지 않습니다. 실거래(SIKJIN Real Trader)도 같은 규칙 · 같은 계산식이며, 실거래는 봉 마감 약 1.5초 뒤 시장가로 들어가 시가보다 평균 몇 bp 불리할 수 있습니다. ` +
		`1분봉은 바이낸스 공개 데이터(data.binance.vision) 월별 · 일별 파일, 최근 이틀만 선물 API에서 받습니다. 차트는 거래마다 앞뒤 3시간의 1분봉만 이어 붙여 보여 줍니다.`;
	const rowsBySymbol = scalpChartRows(data, result.trades);
	return { result, validationText, rowsBySymbol, stats, mult };
}
function scalpChartRows(data, trades) { // 거래 앞뒤 3시간 1분봉만 (1년치 1분봉 전체를 차트 객체로 만들면 무거움) — 처음 볼 때 만든다
	const built = new Map(), PAD = 3 * HOUR;
	const build = symbol => {
		const d = data[symbol], list = trades.filter(trade => trade.symbol === symbol).map(trade => [trade.entryTime - PAD, trade.exitTime + PAD]).sort((a, b) => a[0] - b[0]);
		const spans = [];
		for (const [a, b] of list) { const last = spans[spans.length - 1]; if (last && a <= last[1]) last[1] = Math.max(last[1], b); else spans.push([a, b]); }
		const rows = [];
		for (const [a, b] of spans) {
			let lo = 0, hi = d.t.length;
			while (lo < hi) { const mid = (lo + hi) >> 1; if (d.t[mid] < a) lo = mid + 1; else hi = mid; }
			for (let i = lo; i < d.t.length && d.t[i] <= b; i++) rows.push({ time: d.t[i], open: d.o[i], high: d.h[i], low: d.l[i], close: d.c[i] });
		}
		return rows;
	};
	return { has: symbol => !!data[symbol] && trades.some(trade => trade.symbol === symbol), get: symbol => { if (!built.has(symbol)) built.set(symbol, build(symbol)); return built.get(symbol); } };
}
const fmtUsd = value => Number(value.toFixed(2)).toLocaleString('en-US');
function runStats(result) {
	const values = result.equityCurve.map(point => point.equity), initial = result.initial ?? INITIAL_EQUITY;
	let peak = values[0] || initial, mdd = 0;
	for (const value of values) { peak = Math.max(peak, value); mdd = Math.min(mdd, (value / peak - 1) * 100); }
	const total = (result.finalEquity / initial - 1) * 100;
	const wins = result.trades.filter(trade => trade.pnl > 0).length;
	return { total, mdd, winRate: result.trades.length ? wins / result.trades.length * 100 : 0, trades: result.trades.length };
}

function optimize(rows, commissionRate, compound, directions, kind) {
	const split = Math.floor(rows.length * .7), trainingRows = rows.slice(0, split), validationRows = rows.slice(split), candidates = [];
	let paramsList = [];
	if (kind === 'aiTrend') {
		for (const fast of [8, 12, 16]) for (const slow of [30, 45, 60, 90]) for (const adx of [15, 20, 25]) for (const stop of [1.5, 2, 2.5]) paramsList.push({ fast, slow, adx, stop });
	} else {
		for (const fast of [20, 50, 100]) for (const rsiLength of [7, 14]) for (const rsiLevel of [25, 30, 35, 40]) for (const target of [.4, .6, .8]) for (const stop of [1.5, 2]) paramsList.push({ fast, slow: Math.max(fast + 30, 100), rsiLength, rsiLevel, target, stop });
	}
	const execute = (data, params) => kind === 'aiTrend' ? runTrend(data, commissionRate, compound, directions, params)
		: runHighWin(data, commissionRate, compound, directions, params);
	for (const params of paramsList) {
		const result = execute(trainingRows, params), stats = runStats(result);
		if (stats.trades < (kind === 'aiTrend' ? 3 : kind === 'aiHighWin' ? 10 : 8)) continue;
		const score = stats.total + stats.winRate * .15 - Math.abs(stats.mdd) * .35;
		candidates.push({ params, stats, score });
	}
	if (!candidates.length) throw new Error('학습 구간에서 유효한 설정을 찾지 못했습니다. 기간을 늘리거나 다른 봉 간격을 선택하세요.');
	let selected, qualified = false;
	if (kind === 'aiHighWin') {
		const eligible = candidates.filter(candidate => candidate.stats.winRate >= 80);
		qualified = eligible.length > 0;
		selected = eligible.sort((a,b) => b.stats.total-a.stats.total || b.stats.mdd-a.stats.mdd)[0]
			|| candidates.sort((a,b) => b.stats.winRate-a.stats.winRate || b.stats.total-a.stats.total)[0];
	} else selected = candidates.sort((a,b) => b.score-a.score)[0];
	const full = execute(rows, selected.params), validation = execute(validationRows, selected.params);
	full.optimization = { kind, params: selected.params, score: selected.score, training: selected.stats, validation: runStats(validation), configurations: paramsList.length, split, qualified };
	return full;
}

function runHighWin(rows, commissionRate, compound, directions, params, endIndex = rows.length) {
	const fast = emaSeries(rows, params.fast), slow = emaSeries(rows, params.slow), atr = atrSeries(rows), rsi = new Array(rows.length).fill(50);
	let gain = 0, loss = 0;
	for (let i = 1; i < rows.length; i++) {
		const change = rows[i].close - rows[i - 1].close;
		gain += (Math.max(0, change) - gain) / params.rsiLength;
		loss += (Math.max(0, -change) - loss) / params.rsiLength;
		rsi[i] = loss ? 100 - 100 / (1 + gain / loss) : 100;
	}
	const trader = createTrader(compound, commissionRate);
	for (let i = 0; i < endIndex; i++) {
		const row = rows[i]; trader.mark(row);
		if (trader.side === 1 && (row.low <= trader.stop || row.high >= trader.target)) {
			const price = row.low <= trader.stop ? Math.min(row.open, trader.stop) : trader.target;
			trader.close(row, price, row.low <= trader.stop ? 'ATR 손절' : '목표 수익'); continue;
		}
		if (trader.side === -1 && (row.high >= trader.stop || row.low <= trader.target)) {
			const price = row.high >= trader.stop ? Math.max(row.open, trader.stop) : trader.target;
			trader.close(row, price, row.high >= trader.stop ? 'ATR 손절' : '목표 수익'); continue;
		}
		if (trader.side || i < params.slow) continue;
		const long = directions.long && fast[i] > slow[i] && rsi[i] <= params.rsiLevel;
		const short = directions.short && fast[i] < slow[i] && rsi[i] >= 100 - params.rsiLevel;
		if (!long && !short) continue;
		const side = long ? 1 : -1;
		if (trader.open(row, side, atr[i] * params.stop)) trader.target = side === 1 ? row.close + atr[i] * params.target : row.close - atr[i] * params.target;
	}
	const result = trader.finish(rows, endIndex);
	return result;
}

function metrics(result) {
	const stats = runStats(result), profit1000 = stats.total / 100 * (result.initial ?? INITIAL_EQUITY);
	let peak = result.equityCurve[0]?.equity || (result.initial ?? INITIAL_EQUITY);
	const drawdown = result.equityCurve.map(point => { peak = Math.max(peak, point.equity); return (point.equity / peak - 1) * 100; });
	return { ...stats, profit1000, drawdown };
}

function renderPeriodReturns(curve, initial = INITIAL_EQUITY) {
	const aggregate = length => {
		const last = new Map();
		curve.forEach(point => last.set(new Date(point.time).toISOString().slice(0, length), point.equity));
		let previous = initial;
		return [...last.entries()].sort(([a],[b]) => a.localeCompare(b)).map(([period,equity]) => {
			const amount = equity - previous, rate = previous > 0 ? amount / previous * 100 : 0;
			previous = equity; return { period, amount, rate };
		});
	};
	const render = (id, items) => { $(id).innerHTML = [...items].reverse().map(item => `<tr class="period-row" data-period="${item.period}" data-amount="${item.amount}" data-rate="${item.rate}" tabindex="0" title="클릭하면 이 기간의 투자 성과와 청산 거래를 봅니다"><td>${item.period} <span class="period-more">›</span></td><td class="${item.amount>=0?'positive':'negative'}">${item.amount>=0?'+':'-'}$${Math.abs(item.amount).toFixed(2)}</td><td class="${item.rate>=0?'positive':'negative'}">${formatPct(item.rate)}</td></tr>`).join(''); };
	render('dailyReturnsBody', aggregate(10)); render('monthlyReturnsBody', aggregate(7));
}

function formatPct(value) { return `${value>=0?'+':''}${value.toFixed(2)}%`; }
function setMetric(id, value, className = '') { $(id).textContent = value; $(id).className = className; }
function setText(id, value) { $(id).textContent = value; }

function drawLine(canvas, values, isDrawdown = false) {
	const rect = canvas.getBoundingClientRect(), ratio = window.devicePixelRatio || 1;
	canvas.width = Math.round(rect.width * ratio); canvas.height = Math.round(rect.height * ratio);
	const ctx = canvas.getContext('2d'); ctx.setTransform(ratio,0,0,ratio,0,0); ctx.clearRect(0,0,rect.width,rect.height);
	if (!values.length) return;
	const left=45,right=10,top=10,bottom=22,w=rect.width-left-right,h=rect.height-top-bottom;
	let min=Math.min(...values),max=Math.max(...values); if(isDrawdown){min=Math.min(-10,min);max=0;}else{min=Math.min(0,min);}
	if(max===min)max=min+1;
	ctx.font='10px Segoe UI';ctx.strokeStyle='#252b31';ctx.fillStyle='#87909a';
	for(let i=0;i<5;i++){const y=top+h*i/4,v=max-(max-min)*i/4;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(rect.width-right,y);ctx.stroke();ctx.fillText(`${v.toFixed(1)}%`,2,y+3);}
	ctx.beginPath();values.forEach((value,i)=>{const x=left+i/Math.max(1,values.length-1)*w,y=top+(max-value)/(max-min)*h;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.strokeStyle=isDrawdown?'#e15d64':'#27b36a';ctx.lineWidth=2;ctx.stroke();
}

function statsForResult(result) {
	const stats=metrics(result);
	setMetric('totalReturn',formatPct(stats.total),stats.total>=0?'positive':'negative');
	setMetric('mdd',formatPct(stats.mdd),'negative');
	setMetric('profit1000',`${stats.profit1000>=0?'+':'-'}$${Math.abs(stats.profit1000).toFixed(2)}`,stats.profit1000>=0?'positive':'negative');
	setMetric('winRate',formatPct(stats.winRate));setMetric('tradeCount',String(result.trades.length));
	const initial=result.initial??INITIAL_EQUITY;
	LAST_RESULT=result;
	renderPeriodReturns(result.equityCurve,initial);
	drawLine($('equityChart'),result.equityCurve.map(point=>(point.equity/initial-1)*100));
	drawLine($('drawdownChart'),result.equityCurve.map((point,index,all)=>{const peak=Math.max(...all.slice(0,index+1).map(item=>item.equity));return (point.equity/peak-1)*100;}),true);
}

const formatTradePrice = p => Math.abs(p) >= 1 ? p.toFixed(4) : p.toPrecision(4); // 알트처럼 아주 싼 코인도 유효숫자 4자리
function renderTrades(trades) {
	$('tradesBody').innerHTML=trades.map((trade,index)=>({trade,index})).slice(-300).reverse().map(({trade,index})=>`<tr class="trade-row" data-index="${index}" tabindex="0" title="클릭하면 차트에서 해당 거래로 이동합니다"><td>${new Date(trade.entryTime).toLocaleString('ko-KR')}</td><td>${new Date(trade.exitTime).toLocaleString('ko-KR')}</td><td>${trade.side==='롱'?'롱 · LONG BUY → LONG SELL':'숏 · SHORT BUY → SHORT SELL'}</td><td>${formatTradePrice(trade.entry)}</td><td>${formatTradePrice(trade.exit)}</td><td>${trade.qty.toFixed(4)}</td><td>${trade.reason}</td><td class="${trade.pnl>=0?'positive':'negative'}">${trade.pnl>=0?'+':''}${trade.pnl.toFixed(2)}</td></tr>`).join('')||'<tr><td colspan="8" class="empty">거래가 없습니다.</td></tr>';
}

/* ---------- 실거래 최소 투자 금액 안내 (바이낸스 선물 최소 주문 · 레버리지 고려) ----------
 * 실거래 프로그램(TEST_2)은 전략이 계산한 수량을 거래소 수량 단위로 내린 뒤, 최소 수량 · 최소 주문 금액에 못 미치면 진입하지 않는다 → 이 시뮬레이션과 달라짐.
 * 시뮬레이터 수량은 투자 금액에 비례하므로(레버리지 · 복리 · 기간이 같을 때) 거래마다
 * '실거래에서 주문되려면 필요한 투자 금액 = 이번 투자 금액 × 그 가격의 최소 주문 수량 ÷ 시뮬레이션 수량'을 구해 안내한다 (결과 계산에는 영향 없음). */
const FUTURES_SYMBOL_MAP = { SOXLBUSDT: 'SOXLUSDT' }; // 신호(현물) → 주문(선물) 종목 — 실거래 engine.SYMBOL_MAP 과 같음
let FUTURES_RULES = null, FUTURES_RULES_AT = 0, MINCAP_STATE = null, MINCAP_TICKET = 0;
const escHtml = text => String(text ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
async function futuresRules() {
	if (FUTURES_RULES && Date.now() - FUTURES_RULES_AT < 3600000) return FUTURES_RULES;
	const response = await fetch('https://fapi.binance.com/fapi/v1/exchangeInfo');
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	const rules = new Map();
	for (const s of (await response.json()).symbols) {
		const f = Object.fromEntries((s.filters || []).map(x => [x.filterType, x])), lot = f.LOT_SIZE || {}, mlot = f.MARKET_LOT_SIZE || lot;
		rules.set(s.symbol, { status: s.status, contractType: s.contractType, step: String(Number(mlot.stepSize) > 0 ? mlot.stepSize : lot.stepSize),
			minQty: String(Number(mlot.minQty) > 0 ? mlot.minQty : lot.minQty), minNotional: Number(f.MIN_NOTIONAL?.notional ?? 5) });
	}
	FUTURES_RULES = rules; FUTURES_RULES_AT = Date.now();
	return rules;
}
const isPerpetual = r => !!r && (r.contractType === 'PERPETUAL' || r.contractType === 'TRADIFI_PERPETUAL') && r.status === 'TRADING';
const futuresSymbolFor = (symbol, rules) => isPerpetual(rules.get(symbol)) ? symbol : isPerpetual(rules.get(FUTURES_SYMBOL_MAP[symbol])) ? FUTURES_SYMBOL_MAP[symbol] : null;
// 이 가격에서 주문할 수 있는 가장 작은 수량: 수량 단위의 배수 · 최소 수량 이상 · 수량 × 가격 ≥ 최소 주문 금액
function minOrderQty(price, rule) {
	const step = Number(rule.step), decimals = ((rule.step.split('.')[1] || '').replace(/0+$/, '')).length;
	return Number(Math.max(Number(rule.minQty), Math.ceil(rule.minNotional / price / step - 1e-9) * step).toFixed(decimals));
}
async function renderMinCapNote(result, symbol, run) {
	const el = $('minCapNote'), ticket = MINCAP_TICKET;
	const show = (cls, html) => { el.hidden = false; el.className = `strategy-note mincap-note ${cls}`; el.innerHTML = html; };
	if (run.alt) { // 알트: 시뮬레이션이 종목마다 거래소 규칙으로 이미 수량을 내리고 최소 주문 미만은 건너뜀 → 그 기록(minOrder)으로 안내
		const m = result.minOrder;
		if (!m || !m.need.length) { el.hidden = true; MINCAP_STATE = null; return; }
		MINCAP_STATE = { ...run, need: [...m.need].sort((a, b) => a - b), noRule: m.noRule, used: new Map() };
		updateMinCapNote();
		return;
	}
	let rules;
	try { rules = await futuresRules(); }
	catch (error) { if (ticket === MINCAP_TICKET) show('', `바이낸스 선물 주문 규칙을 불러오지 못해 실거래 최소 투자 금액을 계산하지 못했습니다 (${escHtml(error.message)}).`); return; }
	if (ticket !== MINCAP_TICKET) return; // 그사이 새로 실행함
	const sym = futuresSymbolFor(symbol, rules);
	if (!sym) { show('warn', `${escHtml(symbol)} 은(는) 바이낸스 USDⓈ-M 무기한 선물에 없어 실거래 프로그램으로 거래할 수 없습니다.`); return; }
	const rule = rules.get(sym), need = result.trades.filter(t => t.qty > 0 && t.entry > 0).map(t => run.capital * minOrderQty(t.entry, rule) / t.qty);
	if (!need.length) { el.hidden = true; MINCAP_STATE = null; return; }
	MINCAP_STATE = { ...run, need: need.sort((a, b) => a - b), noRule: 0, used: new Map([[sym, rule]]) };
	updateMinCapNote();
}
function updateMinCapNote() {
	const s = MINCAP_STATE, el = $('minCapNote');
	if (!s) return;
	const n = s.need.length, skipped = c => s.need.filter(v => v > c + 1e-9).length, unit = s.alt ? '회' : '건', what = s.alt ? '진입' : '거래', subj = s.alt ? '진입이' : '거래가';
	const round = v => v < 100 ? Math.ceil(v / 5) * 5 : v < 1000 ? Math.ceil(v / 10) * 10 : Math.ceil(v / 50) * 50;
	const all = round(s.need[n - 1]), p95 = round(s.need[Math.max(0, Math.ceil(n * .95) - 1)]);
	const k = skipped(s.capital), pct = c => Math.round(c / n * 100);
	const rule = s.alt
		? `종목마다 그 종목의 바이낸스 선물 최소 주문(대부분 주문 금액 5 USDT 이상)으로 계산 · ${s.scalp ? `종목당 주문 금액 = 투자 금액(복리 ON이면 평가 자산) × ${SCALP.frac * 100}% × 레버리지 ${s.leverage}배` : s.v1 ? `종목당 주문 금액 = 손절(4×ATR)에 걸리면 투자 금액의 ${(V1.risk * 100 * s.leverage).toFixed(1)}%를 잃는 크기(보통 투자 금액의 ${(4 * s.leverage).toFixed(0)} ~ ${(23 * s.leverage).toFixed(0)}%, 최대 ${V1.capPos * 100 * s.leverage}%)` : s.levMode === 'sym' ? `종목당 주문 금액 = 크기 기준 금액($${fmtUsd(s.sizeBase)}) × 손절 위험 ${+(ALT_AI3_V36.risk * 100).toFixed(2)}% ÷ 손절 거리 비율, 최대 크기 기준 금액 ÷ ${s.slots}종목 × ${ALT_AI3_V36.capMult} (종목별 레버리지 방식 — 투자 금액을 바꿀 때 크기 기준 금액도 같은 비율로 바꾼다고 보고 계산)` : `종목당 주문 금액 = 투자 금액 ÷ 최대 ${s.slots}종목 × 레버리지${s.ai3 ? ` ([알트코인]은 손절 위험 ${+(ALT_AI3_V36.risk * 100).toFixed(2)}% 기준이라 더 작음)` : ''}`}${s.noRule ? ` · 거래소 규칙이 없는 종목(상장 폐지 등) 진입 ${s.noRule}회는 제외` : ''}`
		: (() => { const [sym, r] = [...s.used][0]; return `바이낸스 ${escHtml(sym)} 선물 최소 주문: 수량 ${escHtml(r.step)} 단위 · 주문 금액 ${r.minNotional} USDT 이상`; })();
	const now = !k ? `<span class="positive">이번 투자 금액 $${fmtUsd(s.capital)}이면 모든 ${subj} 실거래에서도 주문됩니다</span>`
		: s.alt ? `<span class="negative">이번 투자 금액 $${fmtUsd(s.capital)}이면 ${k}회(${pct(k)}%)가 최소 주문 미만이라 진입하지 못합니다</span> (이 시뮬레이션도 실거래처럼 건너뛰고 계산한 결과입니다)`
		: `<span class="negative">이번 투자 금액 $${fmtUsd(s.capital)}이면 ${k}건(${pct(k)}%)이 최소 주문 미만이라 실거래에서는 진입하지 못해 결과가 이 시뮬레이션과 달라집니다</span>`;
	// 다시 실행하기 전에 투자 금액만 바꾼 경우: 레버리지 · 복리(· 최대 종목 수)가 같으면 수량이 투자 금액에 비례하므로 바로 계산
	const input = Number($('capital').value);
	const sameRun = Number($('leverage').value) === s.leverage && ($('compounding').value === 'on') === s.compound && (!s.alt || s.v1 || s.scalp || Number($('altSlots').value) === s.slots) && (!s.ai3 || ($('ai3LevMode').value === 'sym' ? 'sym' : 'all') === (s.levMode || 'all')); // V1 은 최대 6종목 · AI 초단타는 2종목 고정 · AI3 레버리지 방식
	const typed = !sameRun ? ` · 레버리지 · 복리${s.alt && !s.v1 && !s.scalp ? ' · 최대 종목 수' : ''}를 바꿨으니 다시 실행해야 맞는 금액이 나옵니다`
		: input > 0 && input !== s.capital ? ` · 입력한 $${fmtUsd(input)}(다시 실행 전)이면 ${skipped(input) ? `<span class="negative">${skipped(input)}${unit}(${pct(skipped(input))}%) 진입 못함</span>` : '<span class="positive">모두 주문됨</span>'}` : '';
	el.className = `strategy-note mincap-note ${k ? 'warn' : 'ok'}`;
	el.innerHTML = `<b>실거래 최소 투자 금액</b> (이 백테스트 ${what} ${n}${unit} · 레버리지 ${s.levMode === 'sym' ? `종목별 ≤${s.leverage}배 · 크기 기준 $${fmtUsd(s.sizeBase)}` : `${s.leverage}배`} · 복리 ${s.compound ? 'ON' : 'OFF'}): 모든 ${subj} 주문되려면 <b>$${fmtUsd(all)}</b> 이상${p95 < all ? ` (${what}의 95%는 $${fmtUsd(p95)} 이상이면 주문)` : ''} — ${now}${typed}.`
		+ `<br><span class="mincap-rule">${rule}. ${s.levMode === 'sym' ? '종목별 레버리지 방식에서는 레버리지(최대)를 올려도 주문 수량은 그대로이고 증거금만 줄어듭니다. 크기 기준 금액을 올리면 주문 수량이 커져 필요한 금액이 줄지만, 그만큼 투자 금액 대비 위험도 커집니다.' : '레버리지를 올리면 같은 투자 금액으로 주문 수량이 커져 필요한 금액이 줄지만, 그만큼 거래당 위험도 커집니다.'} 가격 · 변동성이 바뀌면 달라지므로 여유 있게 넣으세요.</span>`;
	el.hidden = false;
}
for (const id of ['capital', 'leverage', 'compounding', 'altSlots', 'ai3LevMode']) { $(id).addEventListener('input', updateMinCapNote); $(id).addEventListener('change', updateMinCapNote); }

// AI3 종목별 레버리지 방식 입력: 레버리지 = 종목별 최대 레버리지 (1 ~ ALT_AI3_PLEV.max) · 크기 기준 금액 = 투자 금액 ~ 투자 금액 × baseMax (비우면 투자 금액)
function ai3LevInput(ai3, capital, leverage) {
	if (!ai3 || $('ai3LevMode').value !== 'sym') return { levMode: 'all', sizeBase: null };
	if (!(Number.isInteger(leverage) && leverage >= 1 && leverage <= ALT_AI3_PLEV.max)) throw new Error(`종목별 레버리지 방식의 최대 레버리지는 1 ~ ${ALT_AI3_PLEV.max}배 정수로 입력하세요.`);
	const raw = $('ai3SizeBase').value.trim(), sizeBase = raw === '' ? capital : Number(raw);
	if (!Number.isFinite(sizeBase) || sizeBase < capital - 1e-9 || sizeBase > capital * ALT_AI3_PLEV.baseMax + 1e-9) throw new Error(`크기 기준 금액은 투자 금액($${fmtUsd(capital)}) ~ 투자 금액의 ${ALT_AI3_PLEV.baseMax}배($${fmtUsd(capital * ALT_AI3_PLEV.baseMax)}) 사이로 입력하세요 (비우면 투자 금액).`);
	return { levMode: 'sym', sizeBase };
}
async function runBacktest() {
	const button=$('runButton');button.disabled=true;setStatus('바이낸스 데이터 수집 중');
	$('minCapNote').hidden=true;MINCAP_STATE=null;MINCAP_TICKET++; // 이전 결과의 최소 금액 안내는 새 결과가 나올 때까지 숨김
	try {
		const symbol=normalizeSymbol($('symbol').value),interval=$('interval').value;
		const start=new Date(`${$('startDate').value}T00:00:00Z`),end=new Date(`${$('endDate').value}T23:59:59Z`);
		const commission=Number($('commission').value)/100,compound=$('compounding').value==='on';
		const directions={long:$('longMode').value==='on',short:$('shortMode').value==='on'};
		const leverage=Number($('leverage').value);
		if(!Number.isFinite(leverage)||leverage<1||leverage>MAX_LEVERAGE)throw new Error(`레버리지는 1~${MAX_LEVERAGE}배 사이로 입력하세요.`);
		LEVERAGE=leverage;
		const capital=Number($('capital').value);
		if(!Number.isFinite(capital)||capital<10||capital>100000000)throw new Error('투자 금액은 $10 ~ $100,000,000 사이로 입력하세요.');
		INITIAL_EQUITY=capital;$('profitLabel').textContent=`$${fmtUsd(capital)} 기준 수익금`;
		if(!symbol||end<=start)throw new Error('종목과 기간을 확인하세요.');
		if(!directions.long&&!directions.short)throw new Error('LONG 또는 SHORT 중 하나는 ON으로 선택하세요.');
		if(isV1Strategy($('strategy').value)){ // AI 내멋대로 전략 V1 · V1.1: 날마다 거래대금 상위 16종목 · 최대 6종목 · 롱 전용
			const improved=$('strategy').value==='aiv1p'; // V1.1: 과열 감산(EL) + 5일 뒤 절반 익절
			if(interval!=='1h')throw new Error('AI 내멋대로 전략 V1 은 1시간봉 전용입니다.');
			const v1=await runV1Backtest({start,end,commission,leverage,fundingMode:$('funding').value,capital,compound,improved});
			statsForResult(v1.result);renderTrades(v1.result.trades);
			const chartSymbol=v1.result.trades.length?v1.result.trades[v1.result.trades.length-1].symbol:null;
			if(chartSymbol)loadTradeChart(v1.rowsBySymbol.get(chartSymbol),v1.result.trades,{symbol:chartSymbol,rowsBySymbol:v1.rowsBySymbol});
			$('periodLabel').textContent=`감시 종목 누적 ${v1.candidates}개 · 1h · 투자 금액 $${fmtUsd(capital)} · 위험 배수 ${v1.mult}배 · 최대 ${V1.slots}종목 · 롱 전용${improved?' · 과열 감산 · 5일 뒤 절반 익절':''} · 복리 ${compound?'ON':'OFF'}`;
			$('strategyNote').hidden=false;$('strategyNote').textContent=v1.validationText;
			renderMinCapNote(v1.result,null,{capital,leverage,compound,alt:true,slots:V1.slots,v1:true}); // 실거래 최소 투자 금액 (종목마다 바이낸스 최소 주문)
			setStatus(`감시 종목 ${v1.candidates}개 백테스트 완료 · 거래 ${v1.result.trades.length}건${improved?` · 절반 익절 ${v1.result.trades.filter(trade=>trade.partial).length+v1.result.open.filter(p=>p.partial).length}건`:''}`,true);
			return;
		}
		if($('strategy').value==='aiscalp'){ // AI 초단타 전략: XRP · SOL 1분봉 급락 반등 · 롱 전용
			if(interval!=='1m')throw new Error('AI 초단타 전략은 1분봉 전용입니다.');
			const sc=await runScalpBacktest({start,end,commission,leverage,fundingMode:$('funding').value,capital,compound});
			statsForResult(sc.result);renderTrades(sc.result.trades);
			const chartSymbol=sc.result.trades.length?sc.result.trades[sc.result.trades.length-1].symbol:null;
			if(chartSymbol)loadTradeChart(sc.rowsBySymbol.get(chartSymbol),sc.result.trades,{symbol:chartSymbol,rowsBySymbol:sc.rowsBySymbol});
			$('periodLabel').textContent=`XRPUSDT · SOLUSDT · 1m · 투자 금액 $${fmtUsd(capital)} · 레버리지(주문 금액 배수) ${sc.mult}배 · 종목당 1포지션 · 롱 전용 · 복리 ${compound?'ON':'OFF'}${chartSymbol?' · 차트는 거래 앞뒤 3시간만':''}`;
			$('strategyNote').hidden=false;$('strategyNote').textContent=sc.validationText;
			renderMinCapNote(sc.result,null,{capital,leverage,compound,alt:true,slots:2,scalp:true}); // 실거래 최소 투자 금액 (종목마다 바이낸스 최소 주문)
			setStatus(`XRP · SOL 1분봉 백테스트 완료 · 거래 ${sc.result.trades.length}건`,true);
			return;
		}
		if(isAltStrategy($('strategy').value)){
			const altVer=ALT_STRATEGY_VERSION[$('strategy').value],altV11=altVer!=='v10'; // V1.1 · V1.2: BTC 국면으로 롱·숏 · AI3: 롱·숏 설정 사용
			if(interval!=='1h')throw new Error('알트코인 급등락 추세추종 전략은 1시간봉 전용입니다.');
			if(end<=start)throw new Error('기간을 확인하세요.');
			const fundingMode=$('funding').value;
			const slots=Number($('altSlots').value)||ALT_SLOT_DEFAULT;
			if(altVer==='ai3'&&!(slots>=1&&slots<=ALT_AI3.slots))throw new Error(`[알트코인] 급등 반전은 최대 ${ALT_AI3.slots}종목까지만 허용합니다.`);
			const {levMode,sizeBase}=ai3LevInput(altVer==='ai3',capital,leverage); // AI3 종목별 레버리지 방식 (아니면 'all' · null)
			const alt=await runAltBacktest({start,end,commission,leverage,fundingMode,capital,compound,slots,version:altVer,directions:altV11?directions:null,levMode,sizeBase});
			statsForResult(alt.result);renderTrades(alt.result.trades);
			const chartSymbol=alt.result.trades.length?alt.result.trades[alt.result.trades.length-1].symbol:null;
			if(chartSymbol)loadTradeChart(alt.rowsBySymbol.get(chartSymbol),alt.result.trades,{symbol:chartSymbol,rowsBySymbol:alt.rowsBySymbol});
			$('periodLabel').textContent=`알트 ${alt.candidates}종목 · 1h · 투자 금액 $${fmtUsd(capital)} · ${levMode==='sym'?`레버리지 종목별 ≤${leverage}x · 크기 기준 $${fmtUsd(sizeBase)}`:`레버리지 ${leverage}x`} · 최대 ${slots}종목 · ${altVer==='ai3'?(directions.long&&directions.short?'롱·숏':directions.long?'롱만':'숏만'):altV11?(directions.long&&directions.short?'롱·숏 (BTC 20일선 국면)':directions.long?'롱만':'숏만'):'롱 전용'} · 복리 ${compound?'ON':'OFF'}`;
			$('strategyNote').hidden=false;$('strategyNote').textContent=alt.validationText;
			renderMinCapNote(alt.result,null,{capital,leverage,compound,alt:true,slots,ai3:altVer==='ai3',levMode,sizeBase}); // 실거래 최소 투자 금액 (종목마다 바이낸스 최소 주문)
			setStatus(`알트 ${alt.candidates}종목 백테스트 완료 · 거래 ${alt.result.trades.length}건`,true);
			return;
		}
		if($('strategy').value==='turtle3'&&interval!=='1h')throw new Error('터틀전략3은 1시간봉 전용입니다.');
		if($('strategy').value==='ai1'&&interval!=='1h')throw new Error('AI전략1은 1시간봉 전용입니다.');
		if($('strategy').value==='ai2'&&interval!=='1h')throw new Error('AI전략2는 1시간봉 전용입니다.');
		if($('strategy').value==='ai2k'&&interval!=='1h')throw new Error(`${sName('ai2k')}은 1시간봉 전용입니다.`);
		if($('strategy').value==='ai2v2'&&interval!=='1h')throw new Error('AI전략2 V2(SOXL)는 1시간봉 전용입니다.');
		if($('strategy').value==='ai2v3'&&interval!=='1h')throw new Error(`${sName('ai2v3')}은 1시간봉 전용입니다.`);
		if($('strategy').value==='ai2b'&&interval!=='1h')throw new Error(`${sName('ai2b')}는 1시간봉 전용입니다.`);
		if($('strategy').value==='ai2e'&&interval!=='1h')throw new Error(`${sName('ai2e')}는 1시간봉 전용입니다.`);
		if($('strategy').value==='aixag'&&interval!=='1h')throw new Error(`${sName('aixag')}은 1시간봉 전용입니다.`);
		if($('strategy').value==='turtle'&&interval!==TURTLE12_PARAMS.interval)throw new Error('터틀전략 1_VER1.2는 30분봉 전용입니다.');
		$('symbol').value=symbol;
		// 터틀 VER1.2: 시작일 전 2400봉(50일)을 함께 받아 이동평균·N을 계산 → 시작일 첫 봉부터 실거래와 같은 판단 (거래·자산은 시작일부터)
		// AI전략2 (BTC): 시작일 전 3600봉(150일)을 함께 받아 같은 방식으로 계산
		// AI전략2 (SOXL · KORU) · AI전략2 V2 · V3: 시작일 전 365일 봉을 함께 받아 국면 · 지표 계산 (실거래와 같은 1년 이력)
		const warmMs=$('strategy').value==='turtle'?(TURTLE12_WARM+1)*30*60000:$('strategy').value==='ai2b'?(AI2B_WARM+1)*HOUR:$('strategy').value==='ai2e'?(AI2E_WARM+1)*HOUR:$('strategy').value==='aixag'?(XAG_WARM+1)*HOUR:($('strategy').value==='ai2'||$('strategy').value==='ai2k'||$('strategy').value==='ai2v2'||$('strategy').value==='ai2v3')?AI2_WARM_DAYS*DAY:0; // AI전략2 (ETH): 200일(4800봉) 이동평균 준비 · AI전략(XAG): 1000봉 EMA 준비
		// AI전략(XAG) · XAGUSDT: 바이낸스 상장(2026-01-07) 전은 은 현물 1시간봉 이력(xag_hist.js)을 이어 붙여 7년 검증
		const xagData=$('strategy').value==='aixag'&&symbol===XAG_SYMBOL?await fetchXagRows(new Date(start.getTime()-warmMs),end):null;
		const loaded=xagData?xagData.rows:await fetchKlines(symbol,interval,new Date(start.getTime()-warmMs),end);
		const startIndex=warmMs?Math.max(0,loaded.findIndex(row=>row.time>=start.getTime())):0;
		const rows=startIndex>0?loaded.slice(startIndex):loaded;if(rows.length<25)throw new Error(`${symbol} 데이터가 부족합니다 (${rows.length}봉).`);
		const fundingMode=$('funding').value,firstTime=rows[0].time,lastTime=rows[rows.length-1].time;
		let fundingLabel='펀딩비 미반영';
		if(fundingMode==='off')setFundingSchedule([]);
		else{
			let events=null;
			if(fundingMode==='actual'){setStatus('바이낸스 선물 펀딩비 수집 중');try{events=await fetchFundingRates(symbol,new Date(firstTime),new Date(lastTime));}catch{events=null;}}
			const xagFund=fundingMode==='actual'&&xagData&&firstTime<XAG_BN_START; // AI전략(XAG): 바이낸스 상장 전은 실제 펀딩비가 없어 연구와 같이 4시간마다 평균 펀딩 가정
			if(xagFund){const real=events||[],avg=real.length?real.reduce((sum,event)=>sum+event.rate,0)/real.length*100:0;setFundingSchedule(xagFundingEvents(real,firstTime,lastTime));fundingLabel=real.length?`실제 펀딩비 ${real.length}회 (평균 ${avg.toFixed(4)}% / 회) + 그 전(바이낸스 상장 전) 4시간마다 +${(XAG_FUND_MEAN*100).toFixed(5)}% 가정`:`선물 펀딩비 기록을 받지 못해 전 구간 4시간마다 +${(XAG_FUND_MEAN*100).toFixed(5)}% 가정`;}
			else if(events){setFundingSchedule(events);const avg=events.reduce((sum,event)=>sum+event.rate,0)/events.length*100;fundingLabel=`실제 펀딩비 ${events.length}회 (평균 ${avg.toFixed(4)}% / 8시간)`;}
			else{setFundingSchedule(fixedFundingEvents(firstTime,lastTime));fundingLabel=fundingMode==='actual'?`선물 펀딩비 기록이 없어 고정 0.01% / 8시간 적용`:'고정 펀딩비 0.01% / 8시간';}
		}
		const strategy=$('strategy').value;
		let result,validationText='';
		if(strategy==='turtle'){
			result=runTurtle12(loaded,commission,compound,directions,startIndex);
			const v=runStats(result),hold=(rows[rows.length-1].close/rows[0].close-1)*100;
			const longs=result.trades.filter(trade=>trade.side==='롱'),shorts=result.trades.filter(trade=>trade.side==='숏');
			const sum=list=>list.reduce((total,trade)=>total+trade.pnl,0),signedUsd=v=>`${v>=0?'+':'-'}$${fmtUsd(Math.abs(v))}`,win=list=>list.length?list.filter(t=>t.pnl>0).length/list.length*100:0;
			const tps=result.trades.filter(trade=>trade.reason==='목표 익절').length,stops=result.trades.filter(trade=>trade.reason==='ATR 손절').length;
			const months=Math.max(1e-9,(rows[rows.length-1].time-rows[0].time)/(30.44*24*HOUR));
			validationText=`${symbol!==TURTLE12_SYMBOL?`⚠ ${TURTLE12_SYMBOL} 30분봉 5년 데이터로 정한 규칙을 ${symbol}에 적용한 결과입니다. 종목이 다르면 성과가 크게 다를 수 있습니다. `:''}터틀전략 1_VER1.2 (BTC) · 30분봉 · 롱: 종가가 직전 ${TURTLE12_PARAMS.entry}봉 최고가 돌파 + 종가 > 50일 이동평균 / 숏: 종가가 직전 ${TURTLE12_PARAMS.entry}봉 최저가 돌파 + 종가 < 50일 이동평균 / 공통: 변동성 확대(N > ${TURTLE12_PARAMS.volRatio===1?'':TURTLE12_PARAMS.volRatio+' × '}ATR100)일 때만 / 익절 진입 종가 ± ${TURTLE12_PARAMS.takeProfit}N · 손절 ∓ ${TURTLE12_PARAMS.stop}N 고정 / 진입 금액: 투자 금액${compound?'(복리: 자산)':''} × 레버리지 전액. 같은 구간 단순 보유 ${formatPct(hold)} → VER1.2 ${formatPct(v.total)} / 승률 ${formatPct(v.winRate)} / MDD ${formatPct(v.mdd)} / ${v.trades}건 (월 ${(v.trades/months).toFixed(1)}건) · 롱 ${longs.length}건 ${signedUsd(sum(longs))} (승률 ${formatPct(win(longs))}) · 숏 ${shorts.length}건 ${signedUsd(sum(shorts))} (승률 ${formatPct(win(shorts))}) · 익절 ${tps}건 · 손절 ${stops}건.`;
		}
		else if(strategy==='ai2e'){
			result=runAi2e(loaded,commission,compound,directions,startIndex);
			const v=runStats(result),hold=(rows[rows.length-1].close/rows[0].close-1)*100;
			const longs=result.trades.filter(trade=>trade.side==='롱'),shorts=result.trades.filter(trade=>trade.side==='숏');
			const sum=list=>list.reduce((total,trade)=>total+trade.pnl,0),signedUsd=v=>`${v>=0?'+':'-'}$${fmtUsd(Math.abs(v))}`,win=list=>list.length?list.filter(t=>t.pnl>0).length/list.length*100:0;
			const count=reason=>result.trades.filter(trade=>trade.reason.endsWith('] '+reason)).length;
			const months=Math.max(1e-9,(rows[rows.length-1].time-rows[0].time)/(30.44*24*HOUR));
			const sleeveText=result.sleeves.map(item=>`${item.name} ${formatPct(item.stats.total)} / MDD ${formatPct(item.stats.mdd)} / ${item.stats.trades}건`).join(' · ');
			validationText=`${symbol!==AI2E_SYMBOL?`⚠ ${AI2E_SYMBOL} 1시간봉 7년 데이터로 정한 규칙을 ${symbol}에 적용한 결과입니다. 종목이 다르면 성과가 크게 다를 수 있습니다. `:''}${sName('ai2e')} · 1시간봉 · 투자 금액을 1/4씩 쓰는 네 슬리브: ① 1봉 돌파(40일선 방향, 주말 진입 없음) ② 켈트너48 띠(종가가 48시간 EMA ± 3.5N 밖, 40일선 방향) ③ 켈트너12a 띠(12시간 EMA ± 2N 밖, 20일선 방향) ④ 켈트너12b 띠(12시간 EMA ± 3.5N 밖, 50일선 방향) / R2: 종가가 직전 72시간 최고가보다 18% 이상 낮거나 최저가보다 18% 이상 높으면 7일 동안 새 숏 없음 / 크기: 200일선과 같은 쪽이고 10N 이내면 1N = 슬리브 금액${compound?'(복리: 슬리브 자산)':''}의 1%, 아니면 0.25% (× 레버리지) / 청산(손절 · 목표 · 잠금 → 잠금 손절 · 추적) ① ∓4N · ±12N · 3N → ±2N · 6N ② ∓6N · ±8N · 4N → ±2N · 6N ③ ∓2N · ±12N · 5N → ±3N · 8N ④ ∓3N · ±8N · 3N → ±1N · 8N / ① 약한 신호 거래는 잠금 전 2N 유리하면 손절 ±0.5N(수익 보호). 슬리브별 (각 슬리브 금액 기준) ${sleeveText}. 같은 구간 단순 보유 ${formatPct(hold)} → ${sName('ai2e')} ${formatPct(v.total)} / 승률 ${formatPct(v.winRate)} / MDD ${formatPct(v.mdd)} / ${v.trades}건 (월 ${(v.trades/months).toFixed(1)}건) · 롱 ${longs.length}건 ${signedUsd(sum(longs))} (승률 ${formatPct(win(longs))}) · 숏 ${shorts.length}건 ${signedUsd(sum(shorts))} (승률 ${formatPct(win(shorts))}) · 수익 잠금 청산 ${count('수익 잠금 청산')}건 · 수익 보호 청산 ${count('수익 보호 청산')}건 · 추적 손절 ${count('추적 손절')}건 · 목표 익절 ${count('목표 익절')}건 · ATR 손절 ${count('ATR 손절')}건.`;
		}
		else if(strategy==='aixag'){
			result=runXag(loaded,commission,compound,directions,startIndex);
			const v=runStats(result),hold=(rows[rows.length-1].close/rows[0].close-1)*100;
			const longs=result.trades.filter(trade=>trade.side==='롱'),shorts=result.trades.filter(trade=>trade.side==='숏');
			const sum=list=>list.reduce((total,trade)=>total+trade.pnl,0),signedUsd=v=>`${v>=0?'+':'-'}$${fmtUsd(Math.abs(v))}`,win=list=>list.length?list.filter(t=>t.pnl>0).length/list.length*100:0;
			const months=Math.max(1e-9,(rows[rows.length-1].time-rows[0].time)/(30.44*24*HOUR));
			const sleeveText=result.sleeves.map(item=>`${item.name}(${Math.round(item.weight*100)}%) ${formatPct(item.stats.total)} / MDD ${formatPct(item.stats.mdd)} / ${item.stats.trades}건`).join(' · ');
			const yearText=xagYearly(result,compound).map(y=>`${y.year} ${formatPct(y.ret)} / MDD ${formatPct(y.mdd)} / ${y.trades}건`).join(' · ');
			const firstLive=rows.find(row=>row.time>=XAG_BN_START);
			const dataText=xagData?(xagData.histBars?`데이터: ${new Date(rows[0].time).toISOString().slice(0,10)} ~ 2026-01-07 은 현물(XAG/USD, histdata) 1시간봉 + 그 뒤 바이낸스 XAGUSDT 선물 1시간봉${firstLive?'':' (바이낸스 구간 없음)'}. `:''):`⚠ ${XAG_SYMBOL} 1시간봉 7년 데이터로 정한 규칙을 ${symbol}에 적용한 결과입니다. 은의 거래 시간대 특성을 쓰는 전략이라 다른 종목에서는 의미가 없습니다. `;
			validationText=`${xagData?xagData.histNote:''}${dataText}${sName('aixag')} · 1시간봉 · 시각 UTC · 토·일 진입 없음 · 투자 금액을 비중대로 나눈 8개 슬리브: 추세 3개(켈트너168 · 72봉 돌파 · 48봉 돌파, 각 6%, 1N = 슬리브 금액의 0.35%) · 런던 06~12시 전 평일 고저 첫 돌파(4%) · 아시아 07시 모멘텀(12%) · 23시 되돌림 1시간(35%) · 23시 되돌림 12시간(16%) · 22시 뉴욕장 되돌림(15%, 2026-12-29 비중 개정) (세션 1N = 슬리브 금액${compound?'(복리: 슬리브 자산)':''}의 1%, 모두 × 레버리지 · 슬리브 자산 × 레버리지 한도). 슬리브별 (각 슬리브 금액 기준) ${sleeveText}. 연도별 (${compound?'그해 시작 자산':'투자 금액'} 대비 수익 / 그해 MDD / 거래) ${yearText}. 같은 구간 단순 보유 ${formatPct(hold)} → ${sName('aixag')} ${formatPct(v.total)} / 승률 ${formatPct(v.winRate)} / MDD ${formatPct(v.mdd)} / ${v.trades}건 (월 ${(v.trades/months).toFixed(1)}건) · 롱 ${longs.length}건 ${signedUsd(sum(longs))} (승률 ${formatPct(win(longs))}) · 숏 ${shorts.length}건 ${signedUsd(sum(shorts))} (승률 ${formatPct(win(shorts))}).`;
		}
		else if(strategy==='ai2b'){
			result=runAi2b(loaded,commission,compound,directions,startIndex);
			const v=runStats(result),hold=(rows[rows.length-1].close/rows[0].close-1)*100;
			const longs=result.trades.filter(trade=>trade.side==='롱'),shorts=result.trades.filter(trade=>trade.side==='숏');
			const sum=list=>list.reduce((total,trade)=>total+trade.pnl,0),signedUsd=v=>`${v>=0?'+':'-'}$${fmtUsd(Math.abs(v))}`,win=list=>list.length?list.filter(t=>t.pnl>0).length/list.length*100:0;
			const count=reason=>result.trades.filter(trade=>trade.reason===reason).length;
			const months=Math.max(1e-9,(rows[rows.length-1].time-rows[0].time)/(30.44*24*HOUR));
			validationText=`${symbol!==AI2B_SYMBOL?`⚠ ${AI2B_SYMBOL} 1시간봉 7년 데이터로 정한 규칙을 ${symbol}에 적용한 결과입니다. 종목이 다르면 성과가 크게 다를 수 있습니다. `:''}${sName('ai2b')} · 1시간봉 · 50일(1200봉) 이동평균 위 = 롱만 / 아래 = 숏만 · 종가가 직전 ${AI2B_PARAMS.entry}봉 최고가(숏은 최저가) 돌파 시 진입 · 주말(한국시간 토 09:00 ~ 월 09:00) 신규 진입 없음 / 손절 진입 종가 ∓ ${AI2B_PARAMS.stop}N · 익절 ± ${AI2B_PARAMS.takeProfit}N · ${AI2B_PARAMS.lockAt}N 유리해지면 손절을 진입가 ± ${AI2B_PARAMS.lockStop}N으로 올림(수익 잠금) · 잠금 전 ${AI2B_PARAMS.stale}시간 지나면 종가 청산 / 크기: 종가가 150일(3600봉) 이동평균과 같은 쪽이고 그 선에서 ${AI2B_PARAMS.far}N 이내면 강한 신호 → 1N = 투자 금액${compound?'(복리: 자산)':''}의 ${AI2B_PARAMS.risk}%, 아니면 ${AI2B_PARAMS.weakRisk}% (× 레버리지, 자산 한도). 같은 구간 단순 보유 ${formatPct(hold)} → ${sName('ai2b')} ${formatPct(v.total)} / 승률 ${formatPct(v.winRate)} / MDD ${formatPct(v.mdd)} / ${v.trades}건 (월 ${(v.trades/months).toFixed(1)}건) · 롱 ${longs.length}건 ${signedUsd(sum(longs))} (승률 ${formatPct(win(longs))}) · 숏 ${shorts.length}건 ${signedUsd(sum(shorts))} (승률 ${formatPct(win(shorts))}) · 목표 익절 ${count('목표 익절')}건 · 수익 잠금 청산 ${count('수익 잠금 청산')}건 · ATR 손절 ${count('ATR 손절')}건 · 시간 청산 ${count('시간 청산')}건.`;
		}
		else if(strategy==='ai2'){
			result=runAIStrategy2(loaded,commission,compound,directions,startIndex);
			const ai=runStats(result),hold=(rows[rows.length-1].close/rows[0].close-1)*100;
			const longs=result.trades.filter(trade=>trade.side==='롱'),shorts=result.trades.filter(trade=>trade.side==='숏');
			const sum=list=>list.reduce((total,trade)=>total+trade.pnl,0),signedUsd=v=>`${v>=0?'+':'-'}$${fmtUsd(Math.abs(v))}`;
			validationText=`${symbol!==AI2_SYMBOL?`⚠ ${AI2_SYMBOL}(SOXL) 1시간봉 기준으로 만든 전략을 ${symbol}에 적용한 결과입니다. 미국 정규장 시간에 움직이는 미국 주식·ETF 기초 종목이 아니면 의미가 없습니다. `:''}AI전략2 (SOXLB_뉴욕세션스위칭) · 뉴욕 시간 기준 일봉으로 국면 판단: 단기 = 현재가 vs 3·4·5·7일 전 종가 다수결, 장기 = 일봉 EMA30 (실거래와 같이 시작일 전 1년치 봉까지 써서 계산, 거래는 시작일부터). 단기·장기 모두 상승 → 계속 롱 / 단기 상승 → 미국 정규장(평일 09:00~16:00 ET)만 롱 / 단기 하락 → 정규장 숏 + 장외 시간 롱. 진입 시 투자 금액 × 레버리지 전액, 가격 손절 없음. 같은 구간 단순 보유 ${formatPct(hold)} → AI전략2 ${formatPct(ai.total)} / 승률 ${formatPct(ai.winRate)} / MDD ${formatPct(ai.mdd)} / ${ai.trades}건 (롱 ${longs.length}건 ${signedUsd(sum(longs))} · 숏 ${shorts.length}건 ${signedUsd(sum(shorts))}). 정규장 시작·마감 시각의 봉 마감 직후 바로 주문해야 성과가 납니다.`;
		}
		else if(strategy==='ai2k'){
			// F8 펀딩 보호: '펀딩비' 설정(실제 · 고정 · 끔)과 따로 늘 실제 정산 기록으로 계산 (준비 구간 3일 전부터 · 실거래 engine._ai2k_funding 과 같은 자료)
			setStatus('펀딩 보호용 실제 펀딩 기록 수집 중');
			let fev=null;try{fev=await fetchFundingRates(symbol,new Date(loaded[0].time-3*DAY),new Date(lastTime+HOUR));}catch{fev=null;}
			const fund=ai2kFundingEvents(fev);
			result=runAIStrategy2K(loaded,commission,compound,directions,startIndex,AI2K_PARAMS,fund);
			const ai=runStats(result),hold=(rows[rows.length-1].close/rows[0].close-1)*100;
			const longs=result.trades.filter(trade=>trade.side==='롱'),shorts=result.trades.filter(trade=>trade.side==='숏');
			const sum=list=>list.reduce((total,trade)=>total+trade.pnl,0),signedUsd=v=>`${v>=0?'+':'-'}$${fmtUsd(Math.abs(v))}`;
			const src=loaded.source==='futures'?`${symbol}은 현물이 없어 선물 캔들로 계산했습니다${loaded.splits?.length?` (액면분할 보정: ${loaded.splits.map(x=>`${new Date(x.time).toISOString().slice(0,10)} ${x.ratio}`).join(', ')})`:''}. `:'';
			const sg=result.signals.slice(startIndex),cnt=tag=>sg.filter(x=>x.tags.includes(tag)).length;
			const wkd=sg.filter((x,k)=>x.tags.includes('wkd')&&!(sg[k-1]&&sg[k-1].tags.includes('wkd'))).length;
			const sleeveText=result.sleeves.map(x=>`칸${x.name==='기본'?'1':'2'}(${x.name}) ${x.trades}건 ${signedUsd(x.pnl)}`).join(' · ');
			const fundText=fund.length?`펀딩 보호는 실제 정산 기록 ${fund.length}회로 계산(펀딩비 설정과 따로).`:'⚠ 펀딩 보호 계산 불가 — 실제 펀딩 기록을 받지 못해 펀딩 보호 없이 계산했습니다(실거래와 다를 수 있음).';
			validationText=`${symbol!==AI2K_SYMBOL?`⚠ ${AI2K_SYMBOL}(KORU) 1시간봉 기준으로 만든 전략을 ${symbol}에 적용한 결과입니다. 한국 증시 시간에 움직이는 한국 주식·ETF 기초 종목이 아니면 의미가 없습니다. `:''}${src}${sName('ai2k')} (F8 2026-12-30) · 기본 방향: 평일 한국장(08:00~15:00 KST) 숏 / 미국 정규장(평일 09:00~16:00 ET) 추세 방향(현재가 vs 4·5·6·7일 전 뉴욕 일봉 종가 다수결, 동률이면 무포지션) / 그 외 시간 롱. F8 조각: 주말(토 08시~월 08시) 롱 2배 · 월요일 11~14시 롱 · R15(평일 08→15시 하락이 지난 평일 20번의 하위 20%면 15~16시 롱 2배, 그날 16시~미국장 시작 전은 쉼) · R08(화~금 전날 15시→07시 상승이 지난 20번의 상위 20%면 08~09시 숏 2배, 그날 15시~미국장 시작 전은 쉼) · 펀딩 보호(내는 쪽 펀딩이 시간당 0.1% 이상이면 쉼). 칸1(기본) · 칸2(추가)가 각각 투자 금액 × 레버리지로 진입(최대 노출 2배, 자산 공용), 가격 손절 없음 · 실거래와 같이 시작일 전 봉까지 써서 계산. 이 기간 주말 ${wkd}번 · R15 ${cnt('r15')}번 · R08 ${cnt('r08')}번 · 저녁 쉼 ${cnt('r16')+cnt('r08e')}봉 · 펀딩 보호 ${cnt('fs')+cnt('fl')}봉. ${fundText} 같은 구간 단순 보유 ${formatPct(hold)} → ${sName('ai2k')} ${formatPct(ai.total)} / 승률 ${formatPct(ai.winRate)} / MDD ${formatPct(ai.mdd)} / ${ai.trades}건 (${sleeveText} · 롱 ${longs.length}건 ${signedUsd(sum(longs))} · 숏 ${shorts.length}건 ${signedUsd(sum(shorts))}).`;
		}
		else if(strategy==='ai2v2'){
			result=runAIStrategy2V2(loaded,commission,compound,directions,startIndex);
			const v=runStats(result),hold=(rows[rows.length-1].close/rows[0].close-1)*100;
			const longs=result.trades.filter(trade=>trade.side==='롱'),shorts=result.trades.filter(trade=>trade.side==='숏');
			const sum=list=>list.reduce((total,trade)=>total+trade.pnl,0),signedUsd=v=>`${v>=0?'+':'-'}$${fmtUsd(Math.abs(v))}`,win=list=>list.length?list.filter(t=>t.pnl>0).length/list.length*100:0;
			const count=reason=>result.trades.filter(trade=>trade.reason.endsWith('] '+reason)).length;
			const months=Math.max(1e-9,(rows[rows.length-1].time-rows[0].time)/(30.44*24*HOUR));
			const sleeveText=result.sleeves.map(item=>`${item.name} 칸 ${formatPct(item.stats.total)} / MDD ${formatPct(item.stats.mdd)} / 승률 ${formatPct(item.stats.winRate)} / ${item.stats.trades}건`).join(' · ');
			validationText=`${symbol!==AI2V2_SYMBOL?`⚠ ${AI2V2_SYMBOL} 1시간봉 기준으로 만든 전략을 ${symbol}에 적용한 결과입니다. 종목이 다르면 성과가 크게 다를 수 있습니다. `:''}AI전략2 V2 (SOXL_변곡점 2칸) · 1시간봉 · 투자 금액을 반씩 쓰는 두 칸 (50시간 이동평균 위 = 롱만 · 아래 = 숏만, 실거래와 같이 시작일 전 1년 봉까지 써서 계산): ① 합의 칸 — MACD 4종 히스토그램 부호 × 박스 횡보 4종 × 잦은 방향 전환 4종 = 64개 구성원 합의 70% 이상 진입 · 25% 미만 청산 ② 초반 칸 — 종가가 직전 24봉 최고가(숏은 최저가)를 넘으면 바로 진입 → 3봉 안에 EMA10·20·30 라인 합의 50% 이상이면 확인(못 하면 청산) · 확인 전 1 ATR 역행 청산 · 확인 뒤 라인 합의 25% 미만 청산 · 수익이 진입 ATR × 3.5를 넘은 뒤 종가가 EMA8을 거꾸로 깨면 빠른 청산 / 뉴욕 금 17시 ~ 월 04시(미국장 휴장)에 마감하는 봉은 새 진입 없음 / 칸 금액${compound?'(복리: 칸 자산)':''} × 레버리지 전액, 가격 손절 없음. 칸별 (각 칸 금액 기준) ${sleeveText}. 같은 구간 단순 보유 ${formatPct(hold)} → AI전략2 V2 ${formatPct(v.total)} / 승률 ${formatPct(v.winRate)} / MDD ${formatPct(v.mdd)} / ${v.trades}건 (월 ${(v.trades/months).toFixed(1)}건) · 롱 ${longs.length}건 ${signedUsd(sum(longs))} (승률 ${formatPct(win(longs))}) · 숏 ${shorts.length}건 ${signedUsd(sum(shorts))} (승률 ${formatPct(win(shorts))}) · 추세 약화 청산 ${count('추세 약화 (합의 25% 미만)')+count('추세 약화 (라인 합의 25% 미만)')}건 · 돌파 확인 실패 ${count('돌파 확인 실패 (3봉 안에 라인 합의 50% 미달)')}건 · 가짜 돌파 보호 청산 ${count('가짜 돌파 보호 청산 (1 ATR 역행)')}건 · 빠른 청산 ${count(AI2V2_FAST_REASON)}건.`;
		}
		else if(strategy==='ai2v3'){
			result=runAIStrategy2V3(loaded,commission,compound,directions,startIndex);
			const v=runStats(result),hold=(rows[rows.length-1].close/rows[0].close-1)*100;
			const longs=result.trades.filter(trade=>trade.side==='롱'),shorts=result.trades.filter(trade=>trade.side==='숏');
			const sum=list=>list.reduce((total,trade)=>total+trade.pnl,0),signedUsd=v=>`${v>=0?'+':'-'}$${fmtUsd(Math.abs(v))}`,win=list=>list.length?list.filter(t=>t.pnl>0).length/list.length*100:0;
			const months=Math.max(1e-9,(rows[rows.length-1].time-rows[0].time)/(30.44*24*HOUR));
			const partials=result.trades.filter(trade=>trade.reason.includes('익절 후')).length,revs=result.trades.filter(trade=>trade.reversal);
			const sleeveText=result.sleeves.map(item=>`${item.name} 칸(${item.weight>.3?'1/3':'1/6'}) ${formatPct(item.stats.total)} / MDD ${formatPct(item.stats.mdd)} / 승률 ${formatPct(item.stats.winRate)} / ${item.stats.trades}건`).join(' · ');
			validationText=`${symbol!==AI2V3_SYMBOL?`⚠ ${AI2V3_SYMBOL} 1시간봉 기준으로 만든 전략을 ${symbol}에 적용한 결과입니다. 종목이 다르면 성과가 크게 다를 수 있습니다. `:''}${sName('ai2v3')} · 1시간봉 · 투자 금액을 네 칸이 나눠 씀 (실거래와 같이 시작일 전 1년 봉까지 써서 계산): ① 합의 칸(1/3) — V2 합의 칸 그대로 (50시간 이동평균 방향 · MACD 4종 × 박스 4종 × 방향 전환 4종 = 64개 구성원 합의 70% 이상 진입 · 25% 미만 청산) ② 초반 칸(1/3) — V2 초반 칸(24봉 돌파 진입 · 3봉 안 라인 합의 50% 확인 · 1 ATR 역행 청산 · 라인 합의 25% 미만 청산 · 수익 3.5 ATR 뒤 EMA8 역돌파 빠른 청산)에 다툼 구간 조건: 최근 120봉 동안 50시간 이동평균 방향이 4번 이상 바뀌었을 때만 새 진입 / ①② 칸 금액${compound?'(복리: 칸 자산)':''} × 레버리지 전액 · 가격 손절 없음 · 뉴욕 금 17시 ~ 월 04시 마감 봉은 새 진입 없음 · 숏 청산 → 롱 반전(12-29 개선: 숏을 닫는 봉에 일반 진입이 없으면 같은 봉 종가에 롱 — 합의 칸 반전 롱은 합의 25%에 닿기 전까지 −50% 이하일 때만 청산, 초반 칸 반전 롱은 6봉 확인 · 2 ATR 역행 청산) ③ 슈퍼트렌드 칸 · ④ MACD 칸(각 1/6) — AI전략1 두 슬리브 규칙 + 50시간 이동평균 방향으로만 진입 (슈퍼트렌드(10, 3) + EMA100 · 24봉 박스(고저폭 < ATR × 5)면 쉼 · 손절 1 ATR / MACD(12, 26, 9) 교차 · 손절 2 ATR, 칸 금액의 1.5% 위험, +1.5N에서 1/3 분할 익절 뒤 손절 진입가 -0.3N, 48봉 시간청산). 칸별 (각 칸 금액 기준) ${sleeveText}. 같은 구간 단순 보유 ${formatPct(hold)} → ${sName('ai2v3')} ${formatPct(v.total)} / 승률 ${formatPct(v.winRate)} / MDD ${formatPct(v.mdd)} / ${v.trades}건 (월 ${(v.trades/months).toFixed(1)}건 · 분할 익절 ${partials}건) · 롱 ${longs.length}건 ${signedUsd(sum(longs))} (승률 ${formatPct(win(longs))}) · 숏 ${shorts.length}건 ${signedUsd(sum(shorts))} (승률 ${formatPct(win(shorts))}) · 그중 숏 청산 → 롱 반전 ${revs.length}건 ${signedUsd(sum(revs))} (승률 ${formatPct(win(revs))}). 실거래는 네 칸이 순포지션 하나를 나눠 쓰므로 거래소 손절 주문 없이 AI1 칸 손절 · 분할 익절을 프로그램이 감시합니다.`;
		}
		else if(strategy==='ai1'){
			result=runAIStrategy1(rows,commission,compound,directions);
			const ai=runStats(result),t3=runStats(runTurtle3(rows,commission,compound,directions));
			const partials=result.trades.filter(trade=>trade.reason.includes('익절 후')).length;
			const sleeveText=result.sleeves.map(item=>`${item.name} ${formatPct(item.stats.total)} / 승률 ${formatPct(item.stats.winRate)} / ${item.stats.trades}건`).join(' · ');
			validationText=`${symbol!==AI1_SYMBOL?`⚠ ${AI1_SYMBOL} 1시간봉 기준으로 만든 전략을 ${symbol}에 적용한 결과입니다. 성과가 크게 다를 수 있습니다. `:''}AI전략1 · 자본 50:50 두 슬리브 포트폴리오 (터틀 미사용): ① 슈퍼트렌드(10, 3) 방향 전환 + EMA100 추세 필터, 손절 1×ATR ② MACD(12, 26, 9) 교차, 손절 2×ATR. 공통: 슬리브당 위험 1.5%, +1.5N에서 1/3 분할 익절 후 손절을 진입가 -0.3N으로 상향, 최대 48봉 보유. 슬리브별 (각 슬리브 자본 기준) ${sleeveText}. 같은 구간 터틀전략3 ${formatPct(t3.total)} / 승률 ${formatPct(t3.winRate)} / MDD ${formatPct(t3.mdd)} / ${t3.trades}건 → AI전략1 ${formatPct(ai.total)} / 승률 ${formatPct(ai.winRate)} / MDD ${formatPct(ai.mdd)} / ${ai.trades}건 (분할 익절 ${partials}건). 두 슬리브가 동시에 포지션을 가질 수 있습니다. 2026-07-07~12-11 데이터로 만든 고정 규칙이며 이후 성과는 달라질 수 있습니다.`;
		}
		else if(strategy==='turtle3'){
			result=runTurtle3(rows,commission,compound,directions);
			const base=runStats(runTurtle(rows,commission,compound,directions)),tuned=runStats(result);
			const partials=result.trades.filter(trade=>trade.reason.includes('익절 후')).length;
			validationText=`${symbol!==TURTLE3_SYMBOL?`⚠ ${TURTLE3_SYMBOL} 기준으로 최적화된 파라미터를 ${symbol}에 적용한 결과입니다. 종목이 다르면 성과가 크게 다를 수 있습니다. `:''}${TURTLE3_SYMBOL} 1시간봉 최적화 · 터틀전략1 최적화판 · 15봉 돌파 진입 / 10봉 청산 · 손절 2N · EMA100 추세 필터 · 거래량 20봉 평균 이상일 때만 진입 · +1.5N에서 1/3 분할 익절 후 손절을 진입가 -0.3N으로 상향. 터틀전략1 ${formatPct(base.total)} / 승률 ${formatPct(base.winRate)} / MDD ${formatPct(base.mdd)} / ${base.trades}건 → 터틀전략3 ${formatPct(tuned.total)} / 승률 ${formatPct(tuned.winRate)} / MDD ${formatPct(tuned.mdd)} / ${tuned.trades}건 (분할 익절 ${partials}건). 파라미터는 2026-07-07~12-11 데이터로 고정 최적화했으며, 이후 기간 성과는 달라질 수 있습니다.`;
		}
		else if(strategy==='turtle2'){
			result=runTurtle2(rows,commission,compound,directions);
			const base=runStats(runTurtle(rows,commission,compound,directions)),improved=runStats(result);
			const partials=result.trades.filter(trade=>trade.reason.includes('익절 후')).length;
			const warn=improved.trades&&improved.winRate<50?' ⚠ 이 구간에서는 승률이 50% 미만입니다.':'';
			validationText=`터틀전략1 개선판 · EMA200 추세 필터 · 55봉 돌파 진입 / 20봉 청산 · 손절 2N · +1.5N에서 1/3 분할 익절 후 손절을 진입가 -0.3N으로 상향 (최적화 없는 고정 규칙). 터틀전략1 ${formatPct(base.total)} / 승률 ${formatPct(base.winRate)} / MDD ${formatPct(base.mdd)} / ${base.trades}건 → 터틀전략2 ${formatPct(improved.total)} / 승률 ${formatPct(improved.winRate)} / MDD ${formatPct(improved.mdd)} / ${improved.trades}건 (분할 익절 ${partials}건).${warn}`;
		}
		else if(strategy==='turtleSupplement1'){
			result=runTurtleSupplement1(rows,commission,compound,directions);
			const base=result.comparison.baseline,supplement=result.comparison.supplement;
			const protectedTrades=result.trades.filter(trade=>trade.reason==='손실보완 EMA 반전').length;
			validationText=`손실 중 EMA20 반전이 확인된 거래만 추가 청산하는 방어형 보완입니다. 물타기·추가 진입은 없습니다. 기본 터틀 ${formatPct(base.total)} / 승률 ${formatPct(base.winRate)} / MDD ${formatPct(base.mdd)} · 보완1 ${formatPct(supplement.total)} / 승률 ${formatPct(supplement.winRate)} / MDD ${formatPct(supplement.mdd)} · 보완 조기청산 ${protectedTrades}건.`;
		}
		else if(strategy==='turtleSupplement2'){
			result=optimizeTurtleImprovement2(rows,commission,compound,directions);
			const {params,training,baseline,validation,validationTrades,configurations}=result.optimization;
			const adxLabel=params.adx?`ADX ${params.adx} 이상`:'ADX 필터 없음';
			const emaLabel=params.ema?`EMA ${params.ema} 필터`:'EMA 필터 없음';
			validationText=`터틀 설정 ${configurations}개 탐색 · 진입/청산 ${params.entry}/${params.exit}봉 · ATR 손절 ${params.stop}배 · ${emaLabel} · ${adxLabel} · 단위 위험 ${params.risk}%. 기본 터틀 ${formatPct(baseline.total)} / 승률 ${formatPct(baseline.winRate)} / MDD ${formatPct(baseline.mdd)}. 보완2 학습 ${formatPct(training.total)} / 승률 ${formatPct(training.winRate)} / MDD ${formatPct(training.mdd)}. 전체 ${formatPct(runStats(result).total)} · 미사용 검증 ${formatPct(validation.total)} / 승률 ${formatPct(validation.winRate)} / MDD ${formatPct(validation.mdd)} (${validationTrades}건). 학습 구간에서 수익·승률과 낙폭 균형으로 설정을 골랐으며, 검증 성과가 더 낮을 수 있습니다.`;
		}
		else if(strategy==='ma')result=runMaCross(rows,commission,compound,directions);
		else{
			const optimized=optimize(rows,commission,compound,directions,strategy==='aiTrend'?'aiTrend':'aiHighWin');
			result=optimized;
			const stats=runStats(result),training=optimized.optimization.training,validation=optimized.optimization.validation;
			validationText=`학습 선택 ${JSON.stringify(optimized.optimization.params)} · 학습 ${formatPct(training.total)} / 승률 ${formatPct(training.winRate)} · 미사용 검증 ${formatPct(validation.total)} / 승률 ${formatPct(validation.winRate)} · 전체 ${formatPct(stats.total)}`;
		}
		statsForResult(result);renderTrades(result.trades);
		loadTradeChart(rows,result.trades);
		const label=`${symbol} · ${interval} · 레버리지 ${leverage}x · ${$('compounding').value==='on'?'복리 ON':'복리 OFF'} · LONG ${directions.long?'ON':'OFF'} / SHORT ${directions.short?'ON':'OFF'}`;
		const liquidations=result.trades.filter(trade=>trade.reason.startsWith('강제 청산')||trade.reason.endsWith('] 강제 청산')).length; // 슬리브 전략은 '[슬리브] 강제 청산'
		const fundingTotal=result.fundingTotal||0;
		const fundingText=fundingMode==='off'?fundingLabel:`${fundingLabel} · 펀딩비 순지불 ${fundingTotal>=0?'-':'+'}$${Math.abs(fundingTotal).toFixed(2)} (${fundingTotal>=0?'지불':'수령'})`;
		const leverageText=leverage>1?`레버리지 ${leverage}배 (포지션 크기 ${leverage}배, 교차 마진, 유지증거금 0.5%)${liquidations?` · ⚠ 강제청산 ${liquidations}건`:' · 강제청산 없음'}. `:'';
		validationText=`${validationText?validationText+' ':''}${leverageText}${fundingText}. 비교용 전략 결과도 같은 레버리지·펀딩비로 계산됩니다.`;
		$('periodLabel').textContent=label;
		$('strategyNote').hidden=!validationText;
		$('strategyNote').textContent=validationText;
		renderMinCapNote(result,symbol,{capital,leverage,compound,alt:false}); // 실거래 최소 투자 금액 (바이낸스 선물 최소 주문)
		setStatus(`${rows.length}봉 데이터 로드 완료`,true);
	}catch(error){setStatus('오류 발생');alert(error.message);}
	finally{button.disabled=false;}
}

/* ---------- 캔들 차트: 날짜축 · 범위 네비게이터 · 거래 선택 ---------- */
const CHART_PAD = { left: 65, right: 12, top: 16, bottom: 28 };
const NAV_LABEL_HEIGHT = 16, MIN_BARS = 20, HOUR = 3600000, DAY = 86400000;
const TICK_STEPS = [['h',1],['h',2],['h',3],['h',6],['h',12],['d',1],['d',2],['d',7],['d',14],['M',1],['M',3],['M',6],['Y',1],['Y',2],['Y',5]];
let chartView = null, chartHover = null, selectedTradeIndex = null, chartDrag = null, navDrag = null, chartState = null, navState = null;

const pad2 = n => String(n).padStart(2, '0');
function formatDateTime(time, withTime = true) {
	const d = new Date(time);
	return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}${withTime ? ` ${pad2(d.getHours())}:${pad2(d.getMinutes())}` : ''}`;
}
const formatPrice = p => p.toFixed(Math.abs(p) < 1 ? 5 : 2);

// 다종목 전략은 rowsBySymbol 로 종목별 캔들을 넘기고, 차트에는 현재 종목(symbol)의 거래만 그린다
function loadTradeChart(rows, trades, { symbol = null, rowsBySymbol = null } = {}) {
	latestChart = { rows, trades, symbol, rowsBySymbol };
	setChartRows(rows, symbol);
	selectedTradeIndex = null; chartHover = null;
	const range = $('tradeChartRange').value, total = rows.length;
	const count = range === 'all' ? total : Number(range === 'custom' ? $('tradeZoomSlider').value : range);
	setChartView(total - count, total);
}

function setChartRows(rows, symbol) {
	let barMs = DAY;
	for (let i = 1; i < Math.min(rows.length, 20); i++) barMs = Math.min(barMs, rows[i].time - rows[i-1].time);
	Object.assign(latestChart, { rows, symbol, barMs, timeIndex: new Map(rows.map((row, i) => [row.time, i])) });
	setText('tradeChartSymbol', symbol ? `· ${symbol}` : '');
}
const chartShows = t => !latestChart.symbol || !t.symbol || t.symbol === latestChart.symbol;
function chartCount() { return chartView ? chartView.end - chartView.start : 0; }

function setChartView(start, end, render = true) {
	if (!latestChart) return;
	const total = latestChart.rows.length;
	const count = Math.max(Math.min(MIN_BARS, total), Math.min(total, Math.round(end - start)));
	start = Math.max(0, Math.min(total - count, Math.round(start)));
	chartView = { start, end: start + count };
	syncRangeControls();
	if (render) renderTradeChart();
}

function syncRangeControls() {
	const total = latestChart.rows.length, count = chartCount(), slider = $('tradeZoomSlider');
	slider.min = String(Math.min(MIN_BARS, total)); slider.max = String(total); slider.value = String(count);
	$('tradeChartRange').value = count === total ? 'all' : ['300','600','1200'].includes(String(count)) ? String(count) : 'custom';
	const { rows, barMs } = latestChart, withTime = barMs < DAY;
	setText('tradeZoomValue', `${count.toLocaleString('ko-KR')}봉`);
	setText('tradeRangeLabel', `${formatDateTime(rows[chartView.start].time, withTime)} ~ ${formatDateTime(rows[chartView.end-1].time, withTime)}`);
}

function zoomAround(factor, anchor) {
	if (!chartView) return;
	const { start, end } = chartView, count = end - start, next = count * factor;
	anchor ??= (start + end) / 2;
	const newStart = anchor - (anchor - start) / count * next;
	setChartView(newStart, newStart + next);
}

function stepMs([unit, n]) { return unit === 'h' ? n*HOUR : unit === 'd' ? n*DAY : unit === 'M' ? n*30*DAY : n*365*DAY; }
function tickKey(time, [unit, n]) {
	const d = new Date(time);
	if (unit === 'h') return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${Math.floor(d.getHours()/n)}`;
	if (unit === 'd') { const day = Math.floor((time - d.getTimezoneOffset()*60000) / DAY); return n >= 7 ? Math.floor((day+3)/n) : Math.floor(day/n); }
	if (unit === 'M') return Math.floor((d.getFullYear()*12 + d.getMonth()) / n);
	return Math.floor(d.getFullYear() / n);
}
function tickLabel(time, prevTime) {
	const d = new Date(time), p = prevTime == null ? null : new Date(prevTime);
	if (!p || p.getFullYear() !== d.getFullYear()) return { text: String(d.getFullYear()), major: true };
	if (p.getMonth() !== d.getMonth()) return { text: `${d.getMonth()+1}월`, major: true };
	if (p.getDate() !== d.getDate()) return { text: `${d.getDate()}일`, major: false };
	return { text: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`, major: false };
}
// 화면 폭에 맞춰 시간 간격을 고르고, 경계가 바뀌는 봉마다 눈금을 만든다
function timeTicks(rows, start, end, pxPerBar, minPx) {
	const barMs = latestChart.barMs;
	const step = TICK_STEPS.find(s => stepMs(s) >= barMs && stepMs(s) / barMs * pxPerBar >= minPx) || TICK_STEPS[TICK_STEPS.length-1];
	const ticks = [];
	let prevKey = start > 0 ? tickKey(rows[start-1].time, step) : null, prevTickTime = start > 0 ? rows[start-1].time : null;
	for (let i = start; i < end; i++) {
		const key = tickKey(rows[i].time, step);
		if (key !== prevKey) { ticks.push({ i, ...tickLabel(rows[i].time, prevTickTime) }); prevTickTime = rows[i].time; }
		prevKey = key;
	}
	return ticks;
}

function setupCanvas(canvas) {
	const rect = canvas.getBoundingClientRect(), ratio = window.devicePixelRatio || 1;
	canvas.width = Math.round(rect.width * ratio); canvas.height = Math.round(rect.height * ratio);
	const ctx = canvas.getContext('2d'); ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, rect.width, rect.height);
	return { ctx, W: rect.width, H: rect.height };
}

function axisBox(ctx, text, cx, cy, color, align = 'center') {
	ctx.font = '10px Segoe UI';
	const w = ctx.measureText(text).width + 10, h = 16;
	const x = align === 'right' ? cx - w : align === 'left' ? cx : cx - w/2;
	ctx.fillStyle = color; ctx.fillRect(x, cy - h/2, w, h);
	ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(text, x + w/2, cy + 3.5);
}

/* ---------- 이동평균선 (최대 5개 · 봉 수 직접 입력 · 브라우저에 저장) ---------- */
const MA_COLORS = ['#f0c94b', '#c77dff', '#4fd1c5', '#ff8fab', '#a8b3bd'];
const MA_KEY = 'backtest.maPeriods';
const MA_DEFAULT = [20, null, null, null, null]; // 기본: 20봉 이동평균선만 켬
function loadMaPeriods() {
	try {
		const list = JSON.parse(localStorage.getItem(MA_KEY) || 'null');
		if (Array.isArray(list) && list.length === 5) return list.map(n => Number.isInteger(n) && n >= 2 && n <= 1000 ? n : null);
	} catch { /* 저장값 손상 → 기본값 */ }
	return [...MA_DEFAULT];
}
let maPeriods = loadMaPeriods();
const maCache = { rows: null, series: new Map() };
// 단순 이동평균: i 봉 종가 포함 직전 n봉 평균 (n봉이 모이기 전은 표시 안 함)
function maSeries(rows, n) {
	if (maCache.rows !== rows) { maCache.rows = rows; maCache.series.clear(); }
	if (maCache.series.has(n)) return maCache.series.get(n);
	const out = new Float64Array(rows.length).fill(NaN);
	let sum = 0;
	for (let i = 0; i < rows.length; i++) {
		sum += rows[i].close;
		if (i >= n) sum -= rows[i - n].close;
		if (i >= n - 1) out[i] = sum / n;
	}
	maCache.series.set(n, out);
	return out;
}
function renderMaInputs() {
	$('maInputs').innerHTML = maPeriods.map((n, k) => `<label title="이동평균선 ${k + 1}: 봉 수 2~1000 (비우면 끔)"><i style="background:${MA_COLORS[k]}"></i><input type="number" min="2" max="1000" step="1" inputmode="numeric" placeholder="끔" value="${n ?? ''}" data-ma="${k}" aria-label="이동평균선 ${k + 1} 기간(봉 수)" /></label>`).join('');
}
$('maInputs').addEventListener('change', event => {
	const input = event.target.closest('input[data-ma]');
	if (!input) return;
	const n = Math.round(Number(input.value));
	maPeriods[Number(input.dataset.ma)] = input.value.trim() && Number.isFinite(n) && n >= 2 && n <= 1000 ? n : null;
	input.value = maPeriods[Number(input.dataset.ma)] ?? '';
	try { localStorage.setItem(MA_KEY, JSON.stringify(maPeriods)); } catch { /* 저장 불가 환경 */ }
	renderTradeChart();
});
renderMaInputs();

function renderTradeChart() {
	if (!latestChart || !chartView) return;
	const { ctx, W, H } = setupCanvas($('tradeChart')); if (!W) return;
	const { rows, trades, timeIndex, barMs } = latestChart, { start, end } = chartView, count = end - start, withTime = barMs < DAY;
	const { left, right, top, bottom } = CHART_PAD, width = W - left - right, height = H - top - bottom, barW = width / count, plotBottom = top + height;
	let low = Infinity, high = -Infinity;
	for (let i = start; i < end; i++) { low = Math.min(low, rows[i].low); high = Math.max(high, rows[i].high); }
	const pad = (high - low) * .06 || 1; low -= pad; high += pad;
	const x = i => left + (i - start + .5) * barW, y = p => top + (high - p) / (high - low) * height;
	ctx.font = '10px Segoe UI'; ctx.lineWidth = 1;

	// 가격 그리드
	for (let i = 0; i <= 4; i++) {
		const yy = Math.round(top + height*i/4) + .5, p = high - (high-low)*i/4;
		ctx.strokeStyle = '#20262c'; ctx.beginPath(); ctx.moveTo(left, yy); ctx.lineTo(W - right, yy); ctx.stroke();
		ctx.fillStyle = '#87909a'; ctx.textAlign = 'right'; ctx.fillText(formatPrice(p), left - 6, yy + 3);
	}
	// 시간 그리드
	const ticks = timeTicks(rows, start, end, barW, 90);
	ctx.strokeStyle = '#1b2025';
	for (const t of ticks) { const xx = Math.round(x(t.i)) + .5; ctx.beginPath(); ctx.moveTo(xx, top); ctx.lineTo(xx, plotBottom); ctx.stroke(); }

	// 선택된 거래 구간 강조 (캔들 뒤)
	const sel = selectedTradeIndex != null && chartShows(trades[selectedTradeIndex]) ? trades[selectedTradeIndex] : null;
	const selI0 = sel ? timeIndex.get(sel.entryTime) : null, selI1 = sel ? timeIndex.get(sel.exitTime) : null;
	const selColor = sel ? (sel.pnl >= 0 ? '#27b36a' : '#e15d64') : null;
	if (sel && selI0 != null && selI1 != null) {
		const x0 = Math.max(left, x(selI0) - barW/2), x1 = Math.min(left + width, x(selI1) + barW/2);
		if (x1 > x0) { ctx.fillStyle = sel.pnl >= 0 ? 'rgba(39,179,106,.10)' : 'rgba(225,93,100,.10)'; ctx.fillRect(x0, top, x1 - x0, height); }
	}

	ctx.save(); ctx.beginPath(); ctx.rect(left, top, width, height); ctx.clip();
	// 캔들
	const bodyW = Math.max(1, Math.min(12, barW * .65));
	for (let i = start; i < end; i++) {
		const row = rows[i], xx = x(i), color = row.close >= row.open ? '#27b36a' : '#e15d64';
		ctx.strokeStyle = color; ctx.fillStyle = color;
		ctx.beginPath(); ctx.moveTo(xx, y(row.high)); ctx.lineTo(xx, y(row.low)); ctx.stroke();
		ctx.fillRect(xx - bodyW/2, Math.min(y(row.open), y(row.close)), bodyW, Math.max(1, Math.abs(y(row.open) - y(row.close))));
	}
	// 이동평균선 (캔들 위, 거래 표시 아래)
	maPeriods.forEach((n, k) => {
		if (!n || n > rows.length) return;
		const ma = maSeries(rows, n);
		ctx.strokeStyle = MA_COLORS[k]; ctx.lineWidth = 1.4; ctx.beginPath();
		let drawing = false;
		for (let i = start; i < end; i++) {
			const v = ma[i];
			if (Number.isNaN(v)) { drawing = false; continue; }
			if (drawing) ctx.lineTo(x(i), y(v)); else { ctx.moveTo(x(i), y(v)); drawing = true; }
		}
		ctx.stroke(); ctx.lineWidth = 1;
	});
	// 선택된 거래: 진입·청산 수직선, 가격선, 연결선
	if (sel && selI0 != null && selI1 != null) {
		ctx.setLineDash([4, 4]); ctx.lineWidth = 1; ctx.strokeStyle = selColor;
		for (const i of [selI0, selI1]) { ctx.beginPath(); ctx.moveTo(x(i), top); ctx.lineTo(x(i), plotBottom); ctx.stroke(); }
		for (const p of [sel.entry, sel.exit]) { ctx.beginPath(); ctx.moveTo(x(selI0), y(p)); ctx.lineTo(x(selI1), y(p)); ctx.stroke(); }
		ctx.setLineDash([]); ctx.lineWidth = 2;
		ctx.beginPath(); ctx.moveTo(x(selI0), y(sel.entry)); ctx.lineTo(x(selI1), y(sel.exit)); ctx.stroke(); ctx.lineWidth = 1;
	}
	// 진입·청산 마커
	const labels = [];
	trades.forEach((t, index) => {
		if (!chartShows(t)) return;
		const long = t.side === '롱', selected = index === selectedTradeIndex, size = selected ? 7 : 5;
		const i0 = timeIndex.get(t.entryTime), i1 = timeIndex.get(t.exitTime);
		if (i0 != null && i0 >= start && i0 < end) {
			const color = long ? '#27b36a' : '#e15d64', xx = x(i0), tip = long ? y(rows[i0].low) + 4 : y(rows[i0].high) - 4, dir = long ? 1 : -1;
			ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(xx, tip); ctx.lineTo(xx - size, tip + dir*size*1.6); ctx.lineTo(xx + size, tip + dir*size*1.6); ctx.closePath(); ctx.fill();
			if (selected) { ctx.strokeStyle = '#fff'; ctx.stroke(); }
			labels.push({ x: xx, y: tip + dir*(size*1.6 + 9), text: `${long ? 'LONG BUY' : 'SHORT BUY'} ${formatPrice(t.entry)}`, color, selected });
		}
		if (i1 != null && i1 >= start && i1 < end) {
			const color = long ? '#48a9ff' : '#f0a44b', xx = x(i1), yy = y(t.exit);
			ctx.fillStyle = color; ctx.beginPath(); ctx.arc(xx, yy, selected ? 5 : 3.5, 0, Math.PI*2); ctx.fill();
			if (selected) { ctx.strokeStyle = '#fff'; ctx.stroke(); }
			labels.push({ x: xx, y: yy - 9, text: `${long ? 'LONG SELL' : 'SHORT SELL'} ${formatPrice(t.exit)}`, color, selected });
		}
	});
	ctx.font = 'bold 9px Segoe UI'; ctx.textAlign = 'left';
	let lastLabel = -Infinity;
	labels.sort((a, b) => a.x - b.x);
	for (const l of labels) {
		const w = ctx.measureText(l.text).width;
		if (!l.selected && l.x + 5 <= lastLabel) continue;
		ctx.fillStyle = l.color; ctx.fillText(l.text, l.x + 5, Math.max(top + 10, Math.min(plotBottom - 4, l.y + 3)));
		lastLabel = l.x + 5 + w + 6;
	}
	ctx.restore();

	// 하단 날짜축
	ctx.strokeStyle = '#2c343b'; ctx.beginPath(); ctx.moveTo(left, plotBottom + .5); ctx.lineTo(W - right, plotBottom + .5); ctx.stroke();
	let lastRight = -Infinity;
	for (const t of ticks) {
		ctx.font = t.major ? 'bold 10px Segoe UI' : '10px Segoe UI';
		const xx = x(t.i), w = ctx.measureText(t.text).width;
		if (xx - w/2 < lastRight + 8 || xx - w/2 < left - 20 || xx + w/2 > W) continue;
		ctx.fillStyle = t.major ? '#c9d1d9' : '#87909a'; ctx.textAlign = 'center'; ctx.fillText(t.text, xx, plotBottom + 17);
		lastRight = xx + w/2;
	}
	if (sel) {
		[[selI0, 'right'], [selI1, 'left']].forEach(([i, align]) => { if (i != null && i >= start && i < end) axisBox(ctx, formatDateTime(rows[i].time, withTime), x(i), plotBottom + 13, selColor, align); });
		for (const p of [sel.entry, sel.exit]) if (p >= low && p <= high) axisBox(ctx, formatPrice(p), left - 2, y(p), selColor, 'right');
	}

	// 십자선
	const tooltip = $('tradeChartTooltip');
	if (chartHover && chartHover.i >= start && chartHover.i < end) {
		const xx = x(chartHover.i), yy = chartHover.y;
		ctx.setLineDash([3, 3]); ctx.strokeStyle = '#6b7680';
		ctx.beginPath(); ctx.moveTo(xx, top); ctx.lineTo(xx, plotBottom); ctx.moveTo(left, yy); ctx.lineTo(W - right, yy); ctx.stroke(); ctx.setLineDash([]);
		axisBox(ctx, formatDateTime(rows[chartHover.i].time, withTime), xx, plotBottom + 13, '#3a4550');
		axisBox(ctx, formatPrice(high - (yy - top) / height * (high - low)), left - 2, yy, '#3a4550', 'right');
		const row = rows[chartHover.i], change = (row.close / row.open - 1) * 100;
		const events = trades.filter(chartShows).flatMap(t => [
			t.entryTime === row.time ? `${t.side === '롱' ? 'LONG BUY' : 'SHORT BUY'} 진입 ${formatPrice(t.entry)}` : null,
			t.exitTime === row.time ? `${t.side === '롱' ? 'LONG SELL' : 'SHORT SELL'} 청산 ${formatPrice(t.exit)} · ${t.reason}` : null,
		]).filter(Boolean);
		const maLine = maPeriods.some(n => n && n <= rows.length) ? [maPeriods.map((n, k) => n && n <= rows.length && !Number.isNaN(maSeries(rows, n)[chartHover.i]) ? `MA${n} ${formatPrice(maSeries(rows, n)[chartHover.i])}` : null).filter(Boolean).join('  ')].filter(Boolean) : [];
		tooltip.textContent = [`${formatDateTime(row.time, withTime)}   O ${formatPrice(row.open)}  H ${formatPrice(row.high)}  L ${formatPrice(row.low)}  C ${formatPrice(row.close)}  (${formatPct(change)})`, ...maLine, ...events].join('\n');
		tooltip.hidden = false;
	} else tooltip.hidden = true;

	chartState = { start, end, left, top, width, height, barW, plotBottom };
	renderNavigator();
}

function renderNavigator() {
	const { ctx, W, H } = setupCanvas($('tradeNavigator')); if (!W || !latestChart) return;
	const { rows, trades, timeIndex } = latestChart, total = rows.length, { left, right } = CHART_PAD, width = W - left - right, plotH = H - NAV_LABEL_HEIGHT;
	const xOf = i => left + i / total * width;
	let lo = Infinity, hi = -Infinity;
	for (const r of rows) { lo = Math.min(lo, r.close); hi = Math.max(hi, r.close); }
	if (hi === lo) hi = lo + 1;
	const yOf = p => 4 + (hi - p) / (hi - lo) * (plotH - 8), step = Math.max(1, Math.floor(total / width));
	ctx.fillStyle = '#0f1317'; ctx.fillRect(left, 0, width, plotH);
	ctx.beginPath(); ctx.moveTo(xOf(0), plotH);
	for (let i = 0; i < total; i += step) ctx.lineTo(xOf(i + .5), yOf(rows[i].close));
	ctx.lineTo(xOf(total), yOf(rows[total-1].close)); ctx.lineTo(xOf(total), plotH); ctx.closePath();
	ctx.fillStyle = 'rgba(72,169,255,.14)'; ctx.fill();
	ctx.beginPath();
	for (let i = 0; i < total; i += step) i ? ctx.lineTo(xOf(i + .5), yOf(rows[i].close)) : ctx.moveTo(xOf(.5), yOf(rows[0].close));
	ctx.strokeStyle = 'rgba(72,169,255,.7)'; ctx.lineWidth = 1; ctx.stroke();
	// 선택 거래 위치
	if (selectedTradeIndex != null && chartShows(trades[selectedTradeIndex])) {
		const t = trades[selectedTradeIndex], i = timeIndex.get(t.entryTime);
		if (i != null) { ctx.fillStyle = t.pnl >= 0 ? '#27b36a' : '#e15d64'; ctx.fillRect(Math.round(xOf(i)) - 1, 0, 2, plotH); }
	}
	// 선택 창
	let wx0 = xOf(chartView.start), wx1 = xOf(chartView.end);
	if (wx1 - wx0 < 8) { const c = (wx0 + wx1) / 2; wx0 = c - 4; wx1 = c + 4; }
	ctx.fillStyle = 'rgba(8,10,12,.62)';
	ctx.fillRect(left, 0, Math.max(0, wx0 - left), plotH); ctx.fillRect(wx1, 0, Math.max(0, left + width - wx1), plotH);
	ctx.fillStyle = 'rgba(72,169,255,.10)'; ctx.fillRect(wx0, 0, wx1 - wx0, plotH);
	ctx.strokeStyle = '#48a9ff'; ctx.strokeRect(wx0 + .5, .5, wx1 - wx0 - 1, plotH - 1);
	for (const hx of [wx0, wx1]) {
		ctx.fillStyle = '#d6dde3'; ctx.fillRect(hx - 3, plotH/2 - 10, 6, 20);
		ctx.fillStyle = '#5d6872'; ctx.fillRect(hx - 1, plotH/2 - 5, 1, 10); ctx.fillRect(hx + 1, plotH/2 - 5, 1, 10);
	}
	// 날짜 라벨
	ctx.font = '10px Segoe UI'; ctx.textAlign = 'center';
	let lastRight = -Infinity;
	for (const t of timeTicks(rows, 0, total, width / total, 70)) {
		const xx = xOf(t.i + .5), w = ctx.measureText(t.text).width;
		if (xx - w/2 < lastRight + 8 || xx + w/2 > W) continue;
		ctx.fillStyle = t.major ? '#aab4bd' : '#6f7882'; ctx.fillText(t.text, xx, H - 3);
		lastRight = xx + w/2;
	}
	navState = { left, width, total, wx0, wx1 };
}

function selectTrade(index, { move = true, scrollRow = false } = {}) {
	if (!latestChart) return;
	selectedTradeIndex = index;
	document.querySelectorAll('#tradesBody tr.is-selected').forEach(row => row.classList.remove('is-selected'));
	if (index == null) { renderTradeChart(); return; }
	const row = document.querySelector(`#tradesBody tr[data-index="${index}"]`);
	if (row) { row.classList.add('is-selected'); if (scrollRow) row.scrollIntoView({ block: 'nearest' }); }
	const t = latestChart.trades[index];
	const switched = t.symbol && latestChart.rowsBySymbol && t.symbol !== latestChart.symbol && latestChart.rowsBySymbol.has(t.symbol);
	if (switched) { setChartRows(latestChart.rowsBySymbol.get(t.symbol), t.symbol); chartHover = null; }
	const i0 = latestChart.timeIndex.get(t.entryTime), i1 = latestChart.timeIndex.get(t.exitTime);
	if (switched && !(i0 != null && i1 != null)) setChartView(latestChart.rows.length - chartCount(), latestChart.rows.length, false);
	if ((move || switched) && i0 != null && i1 != null) {
		const span = i1 - i0 + 1;
		let count = chartCount();
		if (span * 1.3 > count) count = Math.max(MIN_BARS * 3, Math.ceil(span * 1.8));
		const mid = (i0 + i1 + 1) / 2;
		setChartView(mid - count / 2, mid + count / 2, false);
	}
	renderTradeChart();
}

function tradeAtBar(i) {
	const { rows, trades, timeIndex } = latestChart, time = rows[i].time;
	let found = trades.findIndex(t => chartShows(t) && (t.entryTime === time || t.exitTime === time));
	if (found < 0) found = trades.findIndex(t => chartShows(t) && timeIndex.get(t.entryTime) <= i && timeIndex.get(t.exitTime) >= i);
	return found < 0 ? null : found;
}

// 표시 범위 컨트롤
$('tradeChartRange').addEventListener('change', () => {
	if (!latestChart) return;
	const value = $('tradeChartRange').value, total = latestChart.rows.length;
	if (value === 'custom') return;
	const count = value === 'all' ? total : Number(value), end = chartView.end;
	setChartView(end - count, end);
});
$('tradeZoomSlider').addEventListener('input', () => {
	if (!latestChart) return;
	const count = Number($('tradeZoomSlider').value), end = chartView.end;
	setChartView(end - count, end);
});
$('tradeZoomIn').addEventListener('click', () => zoomAround(1 / 1.4));
$('tradeZoomOut').addEventListener('click', () => zoomAround(1.4));

// 메인 차트: 드래그 이동, 날짜축 드래그 확대·축소, 휠 확대·축소, 클릭 거래 선택
(() => {
	const canvas = $('tradeChart');
	const barAt = offsetX => chartState.start + Math.floor((offsetX - chartState.left) / chartState.barW);
	canvas.addEventListener('pointerdown', event => {
		if (event.button !== 0 || !chartState) return;
		const onAxis = event.offsetY > chartState.plotBottom;
		chartDrag = { mode: onAxis ? 'scale' : 'pan', x: event.offsetX, start: chartView.start, end: chartView.end, barW: chartState.barW, moved: false };
		canvas.setPointerCapture(event.pointerId); canvas.classList.add('is-dragging');
	});
	canvas.addEventListener('pointermove', event => {
		if (!chartState) return;
		if (chartDrag) {
			const dx = event.offsetX - chartDrag.x;
			if (Math.abs(dx) > 3) chartDrag.moved = true;
			if (!chartDrag.moved) return;
			chartHover = null;
			if (chartDrag.mode === 'pan') { const shift = -dx / chartDrag.barW; setChartView(chartDrag.start + shift, chartDrag.end + shift); }
			else { const count = (chartDrag.end - chartDrag.start) * Math.exp(-dx / 180); setChartView(chartDrag.end - count, chartDrag.end); }
			return;
		}
		const inPlot = event.offsetX >= chartState.left && event.offsetX <= chartState.left + chartState.width && event.offsetY >= chartState.top && event.offsetY <= chartState.plotBottom;
		canvas.style.cursor = event.offsetY > chartState.plotBottom ? 'ew-resize' : '';
		chartHover = inPlot ? { i: barAt(event.offsetX), y: event.offsetY } : null;
		renderTradeChart();
	});
	canvas.addEventListener('pointerleave', () => { if (!chartDrag) { chartHover = null; renderTradeChart(); } });
	const endDrag = event => {
		if (chartDrag && !chartDrag.moved && chartDrag.mode === 'pan' && event.type === 'pointerup') {
			const i = barAt(event.offsetX);
			if (i >= chartState.start && i < chartState.end) selectTrade(tradeAtBar(i), { move: false, scrollRow: true });
		}
		chartDrag = null; canvas.classList.remove('is-dragging');
	};
	canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
	canvas.addEventListener('dblclick', event => {
		if (!chartState || event.offsetY <= chartState.plotBottom) return;
		const end = chartView.end; setChartView(end - 600, end);
	});
	canvas.addEventListener('wheel', event => {
		if (!chartState) return;
		event.preventDefault();
		if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey) {
			const shift = (event.deltaX || event.deltaY) / chartState.barW / 4;
			setChartView(chartView.start + shift, chartView.end + shift); return;
		}
		const anchor = chartState.start + (event.offsetX - chartState.left) / chartState.barW;
		zoomAround(event.deltaY < 0 ? 1 / 1.15 : 1.15, Math.max(chartView.start, Math.min(chartView.end, anchor)));
	}, { passive: false });
})();

// 하단 범위 네비게이터: 창 이동, 양끝 핸들로 범위 조정, 빈 곳 클릭 시 이동
(() => {
	const canvas = $('tradeNavigator'), HANDLE = 8;
	const hit = x => !navState ? null : Math.abs(x - navState.wx0) <= HANDLE ? 'left' : Math.abs(x - navState.wx1) <= HANDLE ? 'right' : x > navState.wx0 && x < navState.wx1 ? 'move' : 'jump';
	canvas.addEventListener('pointerdown', event => {
		if (event.button !== 0 || !navState) return;
		let mode = hit(event.offsetX);
		if (mode === 'jump') {
			const count = chartCount(), center = (event.offsetX - navState.left) / navState.width * navState.total;
			setChartView(center - count / 2, center + count / 2); mode = 'move';
		}
		navDrag = { mode, x: event.offsetX, start: chartView.start, end: chartView.end };
		canvas.setPointerCapture(event.pointerId); canvas.classList.add('is-dragging');
	});
	canvas.addEventListener('pointermove', event => {
		if (!navState) return;
		if (!navDrag) { const mode = hit(event.offsetX); canvas.style.cursor = mode === 'left' || mode === 'right' ? 'ew-resize' : mode === 'move' ? 'grab' : 'pointer'; return; }
		const d = (event.offsetX - navDrag.x) / navState.width * navState.total, { start, end } = navDrag, total = navState.total;
		if (navDrag.mode === 'move') setChartView(start + d, end + d);
		else if (navDrag.mode === 'left') setChartView(Math.max(0, Math.min(start + d, end - MIN_BARS)), end);
		else setChartView(start, Math.min(total, Math.max(end + d, start + MIN_BARS)));
	});
	const endDrag = () => { navDrag = null; canvas.classList.remove('is-dragging'); };
	canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
	canvas.addEventListener('wheel', event => { if (!chartView) return; event.preventDefault(); zoomAround(event.deltaY < 0 ? 1 / 1.15 : 1.15); }, { passive: false });
})();

// 거래 내역 클릭 / Enter → 차트 이동 및 강조
const pickTradeRow = event => {
	const row = event.target.closest('tr[data-index]');
	if (!row || !latestChart) return;
	selectTrade(Number(row.dataset.index));
	$('tradeChart').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};
$('tradesBody').addEventListener('click', pickTradeRow);
$('tradesBody').addEventListener('keydown', event => { if (event.key === 'Enter') pickTradeRow(event); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && selectedTradeIndex != null) selectTrade(null); });

/* ---------- 전략 소개 (전략 선택창 옆 [전략 소개] 버튼 → 팝업) ----------
 * stats: 연구 때 실제로 검증한 수치만 적는다. 연구 수치가 없는 전략은 규칙·특성만 설명한다.
 */
const STRATEGY_GUIDES = {
	aixag: {
		title: sName('aixag'),
		tagline: 'XAGUSDT(은) 1시간봉 전용 · 은의 시간대별 성격(아시아 모멘텀 · 런던 돌파 · 뉴욕 마감 뒤 되돌림)을 쓰는 세션 슬리브 5개 + 느린 추세 슬리브 3개 · 롱·숏 · 서로 다른 날 수익을 내는 8개를 섞어 낙폭을 줄임',
		tags: ['단일 종목', 'XAGUSDT', '1시간봉 전용', '롱·숏', '슬리브 8개 분산', '시간대(UTC) 전략', '되돌림 + 모멘텀 + 추세', '레버리지 5배 · 복리 OFF 권장', '7년 검증'],
		stats: [
			['7년 수익률 (5배·복리 OFF)', '+236%', 'positive'],
			['MDD (5배·OFF)', '−5.8% (투자 금액 대비 −12.1%)', 'negative'],
			['월간 샤프 (5배·OFF)', '2.23'],
			['승률', '60.3%'],
			['거래 수', '월 24건 (7년 2,028건)'],
			['연도별 (5배·OFF)', '7년 모두 +10% 이상'],
		],
		lead: '은(XAGUSDT) 1시간봉 7년(2019-12-18 ~ 2026-12-18, 수수료 0.05%, 펀딩비: 2026-01-07 바이낸스 상장 뒤는 실제 · 그 전은 4시간마다 +0.00813% 가정) 기준 5배·복리 OFF <b>+236%, MDD −5.8%(투자 금액 대비 −12.1%), 월간 샤프 2.23, 승률 60.3%, 월 24건</b>입니다([XAG]_1.1 2027-01-01 개정 · 1.0은 +286%, MDD −8.0%(투자 금액 대비 −18.3%), 같은 계산 샤프 2.15). 연도별(투자 금액 대비) <b>+47 / +37 / +16 / +10 / +12 / +20 / +93%</b>로 모든 해가 플러스였고, 해마다 가장 큰 낙폭은 −2.2 ~ −5.8%였습니다. 비슷한 낙폭(−11~12%)에서 [BTC] 50일선 추세돌파보다 수익이 약 2배(10배·OFF +492% · MDD −11.0% vs +243% · −11.7%)이고, 바이낸스에서 실제로 거래된 2026년에는 +93%로 ETH(+44%)·BTC(+39%) 전략보다 높았습니다. 다만 2022~2024년처럼 은이 조용한 해에는 수익이 작고(+10~16%), 신고점을 9개월 동안 넘지 못한 구간이 있어 수익 곡선의 고르기는 ETH 전략보다 못합니다.',
		sections: [
			{ title: '[XAG]_1.1 개정 (2027-01-01): 추세 칸 겹침 줄이기 + 분할 익절', items: [
				'<b>왜 바꿨나</b>: 7년 동안 큰 낙폭 구간은 대부분 <b>추세 칸 3개(켈트너168 · 72봉 · 48봉)가 같은 방향으로 함께 들어가 함께 손절된 때</b>였습니다(가장 큰 낙폭 5구간 모두). 또 추세 칸은 이익이 +2N 넘게 났다가 손실로 끝난 거래가 많았습니다(7년 174건). 매도 규칙(본전 보호 · 이익 추적 · 이익 반납 · 진행 없음 청산 · 5일선/10일선)을 202가지 시험했지만 크게 갈 거래도 일찍 잘려 모두 7년 샤프가 낮아졌고, 같은 방향 겹침을 줄이는 것과 일부만 먼저 익절하는 것이 안정성을 가장 높였습니다.',
				'<b>겹침 줄이기</b>: 추세 칸이 진입할 때 다른 추세 칸이 <b>같은 방향 포지션을 이미 들고 있으면 위험(1N 크기)을 절반</b>으로 들어갑니다(첫 번째 × 1 · 두 번째부터 × 0.5). 봉 마감 때 모든 칸의 청산을 먼저 처리하고 칸 순서(켈트너168 → 72봉 → 48봉 …)대로 진입하며, 같은 봉에 앞 칸이 먼저 진입했으면 그것도 셉니다. 진입 · 청산 시점은 그대로이고 크기만 다릅니다.',
				'<b>분할 익절</b>: 추세 칸은 진입가(신호 봉 종가) ± <b>3N</b>에 닿으면 그때 수량의 <b>1/3</b>을 먼저 팔고, 나머지 2/3는 손절 · 목표 · 잠금 · 추적을 그대로 따릅니다(손절은 옮기지 않음). 한 봉에서 손절과 분할 가격이 둘 다 닿으면 손절로 계산합니다. 1/3 금액이 바이낸스 최소 주문 금액(5 USDT) 미만이면 분할 없이 그대로 갑니다(시뮬레이터도 같게 계산). 1.1 전에 연 포지션은 분할 없이 이전 규칙대로 끝까지 관리합니다.',
				'<b>결과 (7년 5배·복리 OFF, 1.0 → 1.1)</b>: 수익 +286% → <b>+236%</b> · MDD −8.0% → <b>−5.8%</b>(투자 금액 대비 −18.3% → <b>−12.1%</b>) · 월간 샤프 2.15 → <b>2.23</b> · 승률 59.3% → <b>60.3%</b> · 가장 나쁜 달 −10.1% → <b>−7.4%</b>. 같은 MDD로 맞추면 수익은 약 +356%로 1.0보다 높습니다. 가장 큰 낙폭 5구간이 모두 23~43% 줄었고(예: 2023-12 ~ 2024-03 −183 → −117, 투자 금액 1000 기준), 해마다 수익은 조금씩 줄었지만 모든 해가 플러스입니다. 복리 ON은 더 크게 좋아졌습니다(3배 ON MDD −18.4% → −7.6%).',
				'<b>과최적화 점검</b>: 두 번째 · 세 번째 배수를 0.3 ~ 0.8로 바꾼 14가지가 모두 샤프 2.20 ~ 2.29였고, 앞 절반(2020~22)과 뒤 절반(2023~26) 모두 샤프와 MDD가 좋아졌습니다(뒤 절반 MDD −18.3% → −12.1%). 금(XAU)에 같은 규칙을 넣으면 겹침 줄이기는 조금 나아지고 분할 익절은 조금 나빠져, 분할 익절은 은에서만 확인된 효과입니다. 아래 슬리브별 · 최근 구간 · 다른 전략 비교 수치 가운데 따로 1.1로 표시하지 않은 것은 1.0(2026-12-29 비중) 기준입니다.',
			] },
			{ title: '왜 이렇게 설계했나 (은의 성격)', items: [
				'<b>추세만으로는 한계</b>: 은 1시간봉에서 돌파·켈트너 같은 추세 방식은 아무리 다듬어도 월간 샤프 1.0~1.2에서 멈췄습니다(ETH는 1.8). 은은 추세가 이어지기보다 <b>되돌아가는 성질</b>이 강하고, 금 신호 · 요일 · 달 효과 · 거래 시간 필터 · 롱숏 비대칭 필터는 효과가 없었습니다.',
				'<b>은은 시간대마다 성격이 다르다</b>: 은은 24시간 거래되지만 실제 거래는 런던·뉴욕 시간에 몰리고 아시아 시간은 얇습니다. 7년 데이터에서 다음 세 가지가 반복됐습니다. ① <b>뉴욕장 후반~마감(UTC 17~23시)에 크게 움직인 만큼 자정(UTC 00시) 무렵 되돌아감</b>(상관 −0.37, 7년 중 6년 · 2026년 바이낸스 −0.42). 시각 · 구간 · 크기 10,640가지를 모두 훑어도 살아남은 것은 이 23시 되돌림뿐이라 우연히 고른 시각이 아닙니다. ② <b>런던 개장 뒤(06~12시) 전 평일 고가·저가를 처음 넘으면 그 방향으로 이어짐</b>. ③ <b>아시아 시간(00~06시)에 크게 움직이면 유럽 시간에 이어짐</b>.',
				'<b>변동성이 클 때만</b>: 시간대 효과는 은이 크게 움직이는 해(2020 · 2026)에 강하고 조용한 해에는 약했습니다. 그래서 되돌림 2개와 아시아 모멘텀은 N(평일 20봉 평균 변동폭)이 가격의 0.35~0.45% 이상일 때만 들어갑니다.',
				'<b>섞으면 낙폭이 준다</b>: 세션 슬리브는 하루 몇 시간만 들고 있고 추세 슬리브는 며칠씩 들고 있어 서로 다른 날 수익을 냅니다. 8개를 변동성이 비슷해지도록 나누면(추세 각 6% · 런던 4% · 아시아 12% · 되돌림 35 / 16 / 15%) 하나씩은 월간 샤프 1.0~1.3(낙폭 −13 ~ −38%)이지만 합치면 2.0(낙폭 −8%)이 됩니다.',
				'<b>비중 개정 (2026-12-29)</b>: 처음 비중(추세 각 5% · 런던 7% · 아시아 15% · 되돌림 22 / 13 / 28%)을 다시 점검했습니다. 뉴욕장 되돌림은 그 칸만 보면 진입 조건 700가지(시각 · 구간 · 크기 · 추세선) 중 상위 0.1%인 뾰족한 봉우리였고(바로 옆 값 평균 샤프 0.61 vs 1.09, 같은 규칙이 금에서는 45가지 모두 손실), 앞 기간에서 고른 값이 뒤 기간에서 크게 나빠져 과거에 맞춰진 신호일 위험이 컸습니다. 그래서 비중을 <b>변동성 균형(1/변동성) + 뉴욕장 되돌림 상한 15%</b>로 다시 정했습니다. 해마다 그 전 데이터만으로 비중을 정해 그해에 쓴 검증(2021~2026, 처음 보는 6년)에서 이전 비중 +230% · MDD −23.1%(투자 금액 대비) → +221% · −17.3%, 같은 MDD로 맞추면 수익 +230% → +295%였습니다. 7년 5배·OFF는 +295% → +286%, MDD 투자 금액 대비 −24.3% → −18.3%(고점 대비 −9.0% → −8.0%), 신고점 회복 최장 597일 → 263일, 바이낸스 구간 +92% → +99%. 진입 · 청산 규칙은 그대로이고 비중만 바꿨습니다.',
				'<b>복리 OFF를 권장하는 이유</b>: 복리 ON이면 오래 들고 가는 추세 슬리브 자산이 커지며 비중이 흐트러져 낙폭이 커집니다(1.1: 3배 ON +197% · MDD −7.6%, 5배 ON +465% · −19.0% vs 5배 OFF +236% · −5.8%). 세션 슬리브는 슬리브 자산 × 레버리지 한도로 진입하므로 복리 OFF여도 수익이 조금씩 반영됩니다.',
			] },
			{ title: '전략 규칙 (시각은 모두 UTC = 한국시간 − 9시간)', items: [
				'<b>슬리브</b>: 투자 금액을 비중대로 나눈 독립 슬리브 8개. 슬리브마다 동시에 한 포지션만 가지며, 모두 같은 XAGUSDT를 나눠 씁니다(실거래는 합친 순수량으로 주문). <b>토·일(UTC) 봉에서는 새로 진입하지 않습니다</b>.',
				'<b>N</b> = 신호 봉까지 평일(UTC 월~금) 1시간봉 20개의 True Range 평균(주말 봉은 건너뜀, 진입 때 고정). 진입은 신호 봉 종가, 손절·목표는 그 종가 기준입니다.',
				'<b>추세 켈트너168 (6%)</b>: 종가가 168봉 EMA ± 3N 밴드를 새로 돌파(EMA는 1000봉 전 종가에서 시작). 손절 ∓ 5N · 목표 ± 20N · 극값이 ± 5N에 닿으면 손절을 ± 1N으로 잠그고 극값 ∓ 8N으로 따라감.',
				'<b>추세 72봉 돌파 (6%)</b>: 종가 > 직전 72봉 최고가(숏: < 최저가) + 20일(480봉) 이동평균 방향. <b>추세 48봉 돌파 (6%)</b>: 직전 48봉 돌파(방향 필터 없음). 둘 다 손절 ∓ 5N · 목표 ± 30N · ± 4N에서 ± 2N 잠금 뒤 8N 추적. 추세 3개는 1N = 슬리브 금액의 <b>0.35%</b>. <b>1.1</b>: 다른 추세 칸이 같은 방향으로 이미 들고 있으면 1N = 0.175%(절반)로 진입하고, 진입가 ± 3N에서 1/3을 먼저 익절합니다(나머지는 위 규칙 그대로).',
				'<b>런던 전일고저 돌파 (4%)</b>: 06~11시 봉 마감에 종가가 전 평일 고가를 처음 넘으면 롱(저가를 처음 깨면 숏), 10일(240봉) 이동평균 방향만. 손절 ∓ 4N · 목표 없음 · 24시간 뒤 종가 청산.',
				'<b>아시아 모멘텀 (12%)</b>: 07시 봉 마감에 00시 시가 → 06시 봉 종가 움직임이 + 2N 넘으면 롱(− 2N 아래면 숏), 20일선 방향만, N ≥ 가격의 0.35%. 손절 ∓ 2N · 목표 ± 2N · 12시간 뒤 종가 청산.',
				'<b>개장 되돌림 1시간 (35%)</b>: 23시 봉 마감에 최근 7시간 움직임이 − 1.5N보다 크게 내렸으면 롱(+ 1.5N보다 올랐으면 숏), N ≥ 0.45%, 금요일 밤 제외. 손절 ∓ 2N · 다음 봉(00시) 종가에 청산. <b>개장 되돌림 12시간 (16%)</b>: 23시 봉, 최근 4시간 ± 1N, N ≥ 0.4%. 손절 ∓ 2N · 목표 ± 2N · 12시간 뒤 청산.',
				'<b>뉴욕장 되돌림 (15%)</b>: 22시 봉 마감에 최근 9시간이 ± 2N 넘게 움직였으면 반대로 진입, 20일선 방향만(내렸지만 20일선 위면 롱), 금요일 밤 제외. 손절 ∓ 5N · 목표 ± 1N · 12시간 뒤 청산.',
				'<b>크기</b>: 세션 슬리브는 1N = 슬리브 금액(복리 ON: 슬리브 자산)의 <b>1%</b> × 레버리지, 단 슬리브 자산 × 레버리지 ÷ 종가를 넘지 않음(대부분 이 한도로 진입). 한 봉에서 손절·목표 둘 다 닿으면 손절로 계산(보수적), 청산한 봉에는 그 슬리브 재진입 없음.',
			] },
			{ title: '진입 금액 기준 (포지션 크기는 이렇게 정합니다)', items: [
				'<b>한 줄 요약</b>: 투자 금액을 8개 슬리브에 비중대로 나누고(추세 3개 각 6% · 런던 4% · 아시아 12% · 되돌림 35 / 16 / 15%), 슬리브마다 <b>"1N 움직이면 슬리브 금액의 일정 비율"</b>이 되도록 크기를 정합니다. 단 슬리브 자산 × 레버리지를 넘지 않습니다.',
				'<b>계산</b>: 수량 = min(슬리브 금액 × 위험 비율 ÷ N × 레버리지, 슬리브 자산 × 레버리지 ÷ 가격). 위험 비율은 추세 슬리브 0.35% · 세션 슬리브 1%. 슬리브 금액 = 투자 금액 × 비중(복리 ON: 슬리브 자산), 슬리브 자산 = 슬리브 금액 + 그 슬리브의 실현 손익. 거래소 수량 단위로 내립니다.',
				'<b>대부분 한도로 진입</b>: 세션 슬리브는 N이 가격의 1%보다 작으면, 추세 슬리브는 0.35%보다 작으면 위 계산이 한도를 넘어 <b>슬리브 자산 × 레버리지</b>로 들어갑니다. 그래서 보유 중인 슬리브의 증거금은 대개 그 슬리브 금액과 비슷합니다(예: 투자 금액 214 USDT · 20배면 추세 슬리브 하나 = 214 × 6% ≈ 12.8 USDT 증거금 · 포지션 약 257 USDT).',
				'<b>비어 있는 금액</b>: 세션 슬리브(82%)는 정해진 시각에만 진입해 1 ~ 24시간 뒤 청산하므로, 세션 거래가 없는 때에는 추세 슬리브(각 6%)만 들고 있어 증거금이 투자 금액의 18% 이하입니다.',
				'<b>레버리지</b>: 레버리지는 수량과 한도 모두에 곱해져 포지션 · 손익 · 낙폭이 그 배수만큼 커집니다. 연구 권장은 5배이고 10배(1.1: +492% · MDD −11.0%, 투자 금액 대비 −25%)까지 권합니다. 20배는 1.1 7년 +988%지만 MDD가 투자 금액 대비 −50%(고점 대비 −20.3%)이고, 1.0 기준 어느 날 시작했든 1년 안 최저가 최악 −70%였어서 권하지 않습니다. 20배를 넘기면 가격이 약 100 ÷ 레버리지 %만 반대로 움직여도 슬리브 손절(2~5N)보다 먼저 강제 청산에 닿아, 50배 · 복리 OFF는 7년 동안 강제 청산 474건 · 투자 금액 대비 MDD −93%(1년 안 최저 최악 −92%)였습니다.',
			] },
			{ title: '7년 결과 (수수료 0.05%)', paras: [
				'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">레버리지</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 OFF</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 ON</th></tr>'
				+ [['1배', '+41% (MDD −1.6%)', '+46% (MDD −1.7%)'], ['2배', '+88% (MDD −2.9%)', '+109% (MDD −4.0%)'], ['3배', '+136% (MDD −3.9%)', '+197% (MDD −7.6%)'], ['4배', '+186% (MDD −4.8%)', ''], ['<b>5배 (권장)</b>', '<b>+236% (MDD −5.8%)</b>', '+465% (MDD −19.0%)'], ['7배', '+340% (MDD −7.9%)', ''], ['10배', '+492% (MDD −11.0%)', ''], ['20배', '+988% (MDD −20.3% · 투자 금액 대비 −50%)', '']]
					.map(([a, b, c]) => `<tr><td style="border:1px solid #d0d7de;padding:3px 8px">${a}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${b}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${c}</td></tr>`).join('') + '</table>',
				'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">연도 (5배·복리 OFF)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">수익 (투자 금액 대비)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">그해 MDD</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">거래</th></tr>'
				+ [['2020', '+47%', '−5.8%', '290'], ['2021', '+37%', '−2.5%', '248'], ['2022', '+16%', '−4.3%', '305'], ['2023', '+10%', '−4.5%', '278'], ['2024', '+12%', '−3.8%', '292'], ['2025', '+20%', '−3.2%', '282'], ['2026 (12-18까지)', '+93%', '−2.2%', '328']]
					.map(([y, r, m, n]) => `<tr><td style="border:1px solid #d0d7de;padding:3px 8px">${y}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${r}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${m}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${n}</td></tr>`).join('') + '</table>',
				'슬리브별(각 슬리브 금액 대비, 5배·OFF): 켈트너168 +523%(317건) · 72봉 돌파 +551%(376건) · 48봉 돌파 +443%(440건) · 런던 돌파 +848%(265건) · 아시아 모멘텀 +315%(186건) · 되돌림 1시간 +159%(191건) · 되돌림 12시간 +287%(113건) · 뉴욕장 되돌림 +143%(140건). 플러스인 달 74%, 가장 나쁜 달 −4.6%, 수익 곡선 R² 0.89.',
				'최근 구간만 새로 시작했다면(5배·OFF): 1년 +101%(MDD −6.6%), 2년 +117%(−9.9%), 3년 +128%(−10.8%), 5년 +157%(−13.1%). 바이낸스 XAGUSDT 상장(2026-01-07) 뒤만 +99%(MDD −4.7%). 가장 길게 신고점을 못 넘은 기간은 2022-07 ~ 2023-04(약 9개월, 그 사이 최저 −7.3%)입니다. 투자 금액 대비로는 어느 날 시작했든 1년 안 최저가 최악 −17.5%였습니다(이전 비중 −21.8%, 2023-10 시작).',
			] },
			{ title: `${sName('ai2b')} · ${sName('ai2e')}와 비교`, items: [
				'<b>BTC 전략보다 좋음</b>: 비슷한 낙폭에서 은 8배·OFF <b>+469% / MDD −12.1%</b> vs BTC 1배·OFF +243% / −11.7%로 같은 위험에 수익이 약 1.9배입니다. 권장 설정끼리도 은 5배·OFF +286% / −8.0% vs BTC 1배·OFF +243% / −11.7%입니다.',
				'<b>ETH 전략과는 비슷하거나 못함</b>: 샤프는 비슷하지만(2.04 vs 2.10) 같은 낙폭(약 −8%)에서 은 5배·OFF +286%(−8.0%) vs ETH 2배·OFF +343%(−8.3%)로 ETH가 높고, 수익 곡선도 ETH가 더 고릅니다(R² 0.89 vs 0.99, 신고점 회복 최장 약 260일 vs 139일).',
				'<b>최근에는 은이 앞섬</b>: 2026년 은 5배·OFF +104% vs ETH 2배·OFF +44% vs BTC 1배·OFF +39%. 최근 1년 +101% vs +42% vs +32%, 2년 +117% vs +99% vs +66%. 3년(+128% vs +148%) · 5년(+157% vs +245%)은 ETH가 높습니다.',
				'<b>함께 쓰면</b>: 은 전략은 하루 몇 시간만 들고 있는 세션 거래가 대부분이라 ETH·BTC 추세 전략과 수익 나는 날이 다릅니다. 종목이 달라 동시에 실행할 수 있습니다.',
			] },
			{ title: '최적 조건을 찾은 과정 (과최적화 점검)', items: [
				'<b>데이터</b>: 바이낸스 XAGUSDT 선물은 2026-01-07에 상장해 그 전 6년은 은 현물(XAG/USD, histdata.com 1분봉 → UTC 1시간봉, 주말 · 휴장 시간은 직전 종가로 채움)을 이어 붙였습니다. 시뮬레이터는 이 이력을 내장 파일(xag_hist.js)로 불러와 바이낸스 캔들 앞에 붙입니다.',
				'<b>시험한 것</b>: 추세(돌파 · 켈트너 · 이동평균, 1·4시간 · 일봉) · 평균 회귀(볼린저 · RSI · 조용한 구간) · 금 신호 · 요일 · 달 · 시간대 필터 · 세션 시각 10,640가지 · 청산(손절 · 목표 · 잠금 · 추적 · 시간 청산) · 변동성 필터 · 슬리브 비중(같은 비중 · 역변동 · 최적화)을 모두 봤습니다. 평균 회귀와 조용한 구간 일봉 되돌림은 실패(파산)했습니다.',
				'<b>이웃 값</b>: 슬리브 설정을 하나씩 이웃 값으로 바꿔도 전체 7년 월간 샤프는 1.81~2.11(이전 비중 1.70~2.06)로 유지됩니다. 다만 칸 하나만 보면 뉴욕장 되돌림은 이웃 값에서 크게 나빠지는 뾰족한 봉우리여서 2026-12-29에 비중을 28% → 15%로 줄였습니다(위 비중 개정 항목).',
				'<b>나쁜 조건 시험</b>: 수수료 0.08%(1.6배)면 +209%(MDD −11.5%, 샤프 1.60). <b>진입을 한 봉 늦추면 +82%(MDD −17.2%, 샤프 0.79)</b>로 크게 나빠집니다(이전 비중 +111%) — 세션 슬리브, 특히 비중이 35%로 커진 개장 되돌림 1시간은 정각 직후 바로 거래해야 합니다. 주문마다 0.05% 불리하게 체결되면 +162%(이전 비중 +167%). 롱만 +91%(−11.2%), 숏만 +123%(−13.4%). 2026년 전 펀딩 가정을 0 · 3배 · 반대로 바꿔도 샤프 1.93~2.10.',
			] },
			{ title: '주의할 점', items: [
				'<b>시간이 중요</b>: 세션 슬리브(비중 82%)는 정각 직후(약 4초 뒤) 바로 진입 · 청산해야 연구 성과가 나옵니다. PC 절전 · 네트워크 장애로 늦게 판단한 봉은 새로 진입하지 않습니다.',
				'<b>포지션이 큼</b>: 세션 슬리브는 대부분 슬리브 자산 × 레버리지 전액으로 진입해, 여러 슬리브가 같은 방향으로 겹치면 순포지션이 투자 금액 × 레버리지에 가까워질 수 있습니다(손절은 2~5N이라 손실은 제한). 바이낸스 선물 지갑에 투자 금액보다 여유를 두세요.',
				'<b>최소 금액</b>: 추세 슬리브는 비중 6% · 1N = 0.35%라 진입 금액이 작습니다. 투자 금액 × 레버리지가 2,000 USDT보다 작으면 은이 크게 움직이는 날(예: 2026-02-05) 진입 금액이 바이낸스 최소 주문 금액(5 USDT)에 못 미쳐 실거래가 그 진입을 건너뛰고 시뮬레이터와 달라집니다.',
				'<b>조용한 해</b>: 은 변동성이 작은 해에는 신호가 줄고 수익이 작습니다(2023 +16% · 2024 +17%). 2026년 같은 큰 변동은 매년 오지 않으므로 앞으로의 기대 수익은 7년 평균보다 낮게 보세요.',
				'<b>데이터 차이</b>: 2026-01-07 전은 현물 가격이라 바이낸스 선물의 실제 체결 · 스프레드 · 펀딩과 다를 수 있습니다. 바이낸스 구간(2026-01-07 ~)만 따로 봐도 +99%(MDD −4.7%)였습니다.',
			] },
			{ title: '시뮬레이션 = 실거래 (일치 검증)', items: [
				'<b>시뮬레이터(이 앱) = 파이썬 기준 구현</b>: 같은 7년 데이터로 레버리지 1·3·5·10·20배, 복리 ON/OFF, 롱만, 숏만 8가지를 돌려 모든 거래(14,462건, 2026-12-29 비중 개정 뒤 다시 확인)의 진입·청산 시각, 가격, 수량, 손익, 청산 이유와 자산 곡선 · MDD가 소수점까지 같았습니다. 내장 은 이력(70,259봉)과 펀딩 가정도 연구 데이터와 정확히 같습니다.',
				'<b>실거래 엔진 = 시뮬레이터</b>: 실거래 프로그램을 가상 거래소에 붙여 과거 봉을 한 시간씩 재생했습니다(봉 안 가격 경로에서 손절·목표 감시 청산, 봉 마감 시간 청산 · 수익 잠금 · 추적 손절, 롱·숏 슬리브 동시 보유와 순포지션 주문, 갭 때 거래소 비상 손절 체결). 7년 전체 5배·복리 OFF 2,028건과 최근 1년 3배 복리 ON · 롱만 · 숏만 · 1배(투자 금액 2,000 USDT)에서 거래 내역과 열린 포지션이 시뮬레이션과 모두 같았습니다(새 비중 기준). 실행 중에 이전 비중에서 새 비중으로 바뀌는 경우(2년 재생의 가운데 봉에서 전환, 투자 금액 · 레버리지 · 복리 변경 2번을 더한 경우까지)도 거래 611건과 열린 포지션이 비교 화면 계산과 같았습니다. 이전 비중 1배 · 1,000 USDT에서는 2026-01-30 급락일에 추세 슬리브 진입 금액이 최소 주문 금액(5 USDT)보다 작아 실거래가 그 진입을 건너뛰어 그 뒤가 달라졌습니다(새 비중은 추세 슬리브가 6%라 7년 중 2026-02-05 1건만 5 USDT 미만) — 투자 금액 × 레버리지 2,000 USDT 이상을 권장하는 이유입니다.',
			] },
		],
	},
	ai2e: {
		title: sName('ai2e'),
		tagline: 'ETHUSDT 1시간봉 전용 · 투자 금액을 1/4씩 쓰는 추세 슬리브 4개(1봉 돌파 · 켈트너48 띠 · 켈트너12a 띠 · 켈트너12b 띠) · 롱·숏 · 급변동 뒤 7일 숏 쉬기(R2) · 200일선 근처의 추세 초입만 크게 → 낙폭이 작고 고르게 올라가는 수익 곡선',
		tags: ['단일 종목', 'ETHUSDT', '1시간봉 전용', '롱·숏', '슬리브 4개 분산', '켈트너 띠 재진입', '급변동 뒤 숏 쉬기 (R2)', '신호 강도별 크기', '수익 잠금 · 수익 보호 · 추적 손절', '레버리지 2배 · 복리 OFF 권장', '7년 검증'],
		stats: [
			['7년 수익률 (2배·복리 OFF)', '+380%', 'positive'],
			['2배·복리 ON', '+3,036%', 'positive'],
			['MDD (2배·OFF / ON)', '−6.5% / −16.7%', 'negative'],
			['승률', '60.6%'],
			['거래 수', '월 28.5건 (7년 2,405건)'],
			['연도별 (2배·OFF)', '7년 모두 +31% 이상'],
		],
		lead: 'ETHUSDT 1시간봉 7년(2019-12-18 ~ 2026-12-30, 실제 펀딩비 · 수수료 0.05%, 1.1 규칙) 기준 2배·복리 OFF <b>+380%, MDD −6.5%(고점 대비 · 투자 금액 대비 −15.9%), 승률 60.6%, 월 28.5건</b>, 2배·복리 ON <b>+3,036%(MDD −16.7%)</b>입니다. 연도별(투자 금액 대비) <b>+59 / +31 / +43 / +63 / +49 / +76 / +59%</b>로 모든 해가 플러스였고, 해마다 가장 큰 낙폭(투자 금액 대비)은 −9.0 ~ −15.9%였습니다. 월간 샤프 2.11(1.0은 1.95), 플러스인 달 70%, 가장 나쁜 달 −4.5%, 신고점 회복 최장 123일입니다. 롱(+240%)과 숏(+140%) 모두 수익입니다. 이 숫자는 2026-12까지 자료를 모두 보고 고른 값이라 앞으로는 이보다 낮게 보세요(아래 1.1 변경 항목).',
		sections: [
			{ title: '왜 이렇게 설계했나 (ETH의 성격)', items: [
				'<b>한 가지 방식은 한계가 있다</b>: ETH 1시간봉에서 돌파 방식 하나만 쓰면 아무리 다듬어도 월간 샤프 1.8 근처에서 멈췄습니다. 대신 <b>서로 다른 날 수익을 내는 추세 방식 네 개</b>를 1/4씩 나눠 돌리면 같은 수익에서 낙폭이 줄어듭니다.',
				'<b>① 1봉 돌파</b>: 종가가 직전 1시간봉 최고가(숏은 최저가)를 넘는 가장 빠른 추세 신호. 40일선 방향만, 가짜 돌파가 많은 주말에는 새로 진입하지 않습니다. 1.0과 같은 규칙입니다.',
				'<b>② ③ ④ 켈트너 띠 (1.1)</b>: 종가가 지수이동평균(EMA)에서 일정 폭(N의 몇 배) 넘게 벗어나 <b>띠 밖에 있는 동안</b>은 언제든 들어갑니다. 1.0의 켈트너24 · 48은 띠를 <b>뚫는 그 봉에만</b> 들어가 추세 한 번에 한 번만 탔지만, 띠 방식은 익절 · 손절로 나온 뒤에도 추세가 이어지면 다음 봉에 다시 탑니다. 2026처럼 하락 속 급반등이 잦은 해에 특히 도움이 됐습니다. ② 켈트너48 띠는 느린 추세, ③ 켈트너12a 띠는 좁은 띠 · 짧은 손절, ④ 켈트너12b 띠는 넓은 띠로 서로 다른 날 수익을 냅니다.',
				'<b>R2 — 급변동 뒤 7일 숏 쉬기 (1.1)</b>: ETH가 72시간 안에 18% 넘게 급락하거나 급등한 직후에는 추세 전략이 약합니다. 특히 급락 뒤 늦게 들어간 숏이 반등에 자주 걸립니다(연구: 15% 급락 뒤 14일 샤프 0.25, 평소 2.12). 그래서 그런 급변동이 생기면 <b>7일 동안 새 숏을 열지 않습니다</b>. 롱과 이미 들고 있는 숏은 그대로입니다.',
				'<b>추세 초입은 크게, 과열은 작게</b>: 가격이 <b>200일선과 같은 쪽</b>이고 그 선에서 <b>아직 멀지 않을 때(10N 이내)</b> 들어간 거래가 수익 대부분을 냈습니다. 이때만 1N 움직임 = 슬리브 금액의 1%로 크게, 그 밖은 0.25%로 작게 들어갑니다.',
				'<b>손실은 빠르게, 수익은 길게</b>: 유리해지면 손절을 이익 쪽으로 옮겨 <b>이익을 잠그고</b>, 그 뒤에는 최고가(숏은 최저가)를 따라 손절을 올립니다(추적 손절). 평균 수익 거래 +0.58%, 평균 손실 거래 −0.49%(투자 금액 대비)로 질 때 작게 지고, 가끔 나오는 큰 추세(최고 +6.0%)로 쌓입니다. 크기가 작은 약한 신호의 1봉 돌파 거래는 2N 유리해지면 이익 일부를 먼저 지킵니다(수익 보호).',
			] },
			{ title: '전략 규칙', items: [
				'<b>슬리브</b>: 투자 금액을 1/4씩 쓰는 독립 슬리브 4개. 슬리브마다 동시에 한 포지션만 가지며, 네 슬리브는 같은 ETHUSDT를 나눠 씁니다(실거래는 합친 수량으로 주문, 롱 · 숏 슬리브가 겹치면 상쇄).',
				'<b>① 1봉 돌파</b>: 종가 > 직전 1봉 최고가(숏: 종가 < 직전 1봉 최저가) + 종가가 <b>직전 960봉(40일) 종가 평균</b> 위(숏은 아래) + 봉 시작 시각이 UTC 토·일(한국시간 토 09:00 ~ 월 09:00)이 아닐 것.',
				'<b>② 켈트너48 띠</b>: 종가 > EMA48 + <b>3.5N</b>(숏: 종가 < EMA48 − 3.5N) + 종가가 960봉(40일) 평균 위(숏은 아래). <b>③ 켈트너12a 띠</b>: EMA12 ± <b>2N</b> 밖 + <b>480봉(20일)</b> 평균 방향. <b>④ 켈트너12b 띠</b>: EMA12 ± <b>3.5N</b> 밖 + <b>1200봉(50일)</b> 평균 방향. 띠 밖이면 봉마다 진입할 수 있습니다(새로 뚫을 필요 없음). 주말에도 진입합니다.',
				'<b>R2</b>: 봉 마감 종가가 직전 72봉(그 봉 제외) 최고가보다 <b>18% 이상 낮거나</b> 최저가보다 <b>18% 이상 높으면</b> 급변동 → 그 봉부터 <b>7일</b>(봉 시각 차 168시간 미만) 동안 네 슬리브 모두 새 숏 진입이 없습니다. 7일 안에 또 급변동이 나면 그때부터 다시 7일입니다.',
				'<b>N</b> = 신호 봉까지 20개 1시간봉 True Range 단순 평균(진입 때 고정). EMA는 1000봉 전 종가에서 시작해 계산합니다(시뮬레이터·실거래가 같은 값).',
				'<b>크기</b>: 종가가 <b>4800봉(200일) 평균</b>과 같은 쪽이고 그 차이가 10N 미만이면 강한 신호 → 수량 = 슬리브 금액(복리 ON: 슬리브 자산) × <b>1%</b> ÷ N × 레버리지, 그 밖은 <b>0.25%</b>. 단, 슬리브 자산 × 레버리지 ÷ 종가를 넘지 않습니다.',
				'<b>손절 · 목표</b> (진입 종가 기준): ① 손절 ∓ <b>4N</b> · 목표 ± <b>12N</b> · ② ∓ <b>6N</b> · ± <b>8N</b> · ③ ∓ <b>2N</b> · ± <b>12N</b> · ④ ∓ <b>3N</b> · ± <b>8N</b>. 한 봉에서 둘 다 닿으면 손절로 계산합니다(보수적).',
				'<b>수익 잠금 · 추적</b>: 봉 마감마다 진입 뒤 최고가(숏은 최저가)가 잠금 가격에 닿으면 손절을 잠금 손절가로 옮기고, 그 뒤에는 최고가 − 추적 폭(숏은 최저가 + )으로 따라 올립니다(불리한 쪽으로는 안 옮김) — ① <b>3N → 2N · 추적 6N</b> · ② <b>4N → 2N · 6N</b> · ③ <b>5N → 3N · 8N</b> · ④ <b>3N → 1N · 8N</b>. 그 봉 종가가 이미 새 손절가를 넘었으면 종가에 청산합니다. 청산한 봉에는 그 슬리브가 다시 진입하지 않습니다.',
				'<b>수익 보호 (① 1봉 돌파의 약한 신호 거래만)</b>: 크기 0.25%로 들어간 약한 신호 거래는 수익 잠금(3N) 전에 진입 뒤 최고가(숏은 최저가)가 진입가 ± <b>2N</b>에 닿으면 손절을 진입가 ± <b>0.5N</b>(이익 쪽)으로 옮깁니다. 그 봉 종가가 이미 넘었으면 종가에 청산합니다(수익 보호 청산). 그 뒤 3N에 닿으면 원래대로 ± 2N 잠금 · 6N 추적으로 이어집니다.',
			] },
			{ title: '진입 금액 기준 (포지션 크기는 이렇게 정합니다)', items: [
				'<b>한 줄 요약</b>: 투자 금액을 네 슬리브에 1/4씩 나누고, 슬리브마다 <b>"1N(직전 20봉 평균 변동폭) 움직이면 슬리브 금액의 1%(강한 신호) 또는 0.25%(약한 신호)"</b>가 되도록 크기를 정합니다(× 레버리지).',
				'<b>계산</b>: 수량 = min(슬리브 금액 × (1% 또는 0.25%) ÷ N × 레버리지, 슬리브 자산 × 레버리지 ÷ 가격), 거래소 수량 단위(0.001 ETH)로 내림. 강한 신호 = 종가가 200일(4800봉) 평균과 같은 쪽이고 그 차이가 10N 미만. 슬리브 금액 = 투자 금액 ÷ 4(복리 ON: 슬리브 자산).',
				'<b>예시</b> (투자 금액 800 USDT · 2배 → 슬리브 200 USDT, ETH 1,600 USDT · N 15): 약한 신호 200 × 0.25% ÷ 15 × 2 ≈ 0.066 ETH ≈ <b>106 USDT</b> 포지션(증거금 약 53 USDT), 손절 4N에 걸리면 약 4 USDT(슬리브의 2%) 손실. 강한 신호는 0.267 ETH로 계산되지만 한도(200 × 2 ÷ 1,600 = 0.25 ETH ≈ <b>400 USDT</b>)로 잘립니다.',
				'<b>그래서 크기가 신호마다 다릅니다</b>: 약한 신호는 강한 신호의 1/4 크기이고, 강한 신호는 ETH가 조용할수록 한도(슬리브 금액 × 레버리지)에 가깝게 들어갑니다. 신호가 없어 쉬는 슬리브의 몫(1/4씩)은 비어 있습니다.',
				'<b>레버리지</b>: 레버리지는 수량 계산에 곱해지므로([알트코인] 급등 반전과 다름) 레버리지를 올리면 진입 금액과 손절 손실이 그 배수만큼 커집니다. 연구 권장은 2배입니다.',
			] },
			{ title: '2026-12-31 1.1 변경: 켈트너 띠 슬리브 3개 + R2', items: [
				'<b>바뀐 것</b>: 켈트너24 · 켈트너48(띠를 뚫는 봉에만 진입, 각 1/3) → <b>켈트너48 띠 · 켈트너12a 띠 · 켈트너12b 띠</b>(띠 밖이면 진입, 각 1/4). 1봉 돌파는 규칙 그대로 비중만 1/3 → 1/4. 네 슬리브 모두 <b>R2</b>(급변동 뒤 7일 새 숏 없음) 추가.',
				'<b>7년 비교</b>(2019-12-18 ~ 2026-12-30, 2배·복리 OFF): 1.0 +333% · MDD −11.2%(투자 금액 대비 −20.0%) · 월간 샤프 1.95 · 승률 64.9% · 2,268건 → <b>1.1 +380% · −6.5%(−15.9%) · 2.11 · 60.6% · 2,405건</b>. 연도별 1.0 +58 / +25 / +26 / +84 / +43 / +65 / +33% → 1.1 +59 / +31 / +43 / +63 / +49 / +76 / +59%(2023만 1.0이 높음). 2배·복리 ON은 +1,835%(MDD −15.5%) → +3,036%(−16.7%). 승률은 조금 낮지만 평균 손실이 작아 같은 수익에 낙폭이 작습니다.',
				'<b>정직하게 볼 점</b>: 위 숫자는 2026-12까지 자료를 모두 보고 고른 값(표본 안)입니다. 봉 시작 시각을 15 · 30 · 45분 밀어 새로 만든 봉, 앞선 해 자료로만 고르고 뒤 해로 시험하기, 2018~2019 자료, 다른 코인으로 따로 시험해도 <b>띠 방식은 교차 방식보다 80~90%의 경우 나았고, R2는 네 봉 시각 모두와 다른 코인 22개 중 19개에서 도움</b>이 됐습니다. 다만 앞으로의 수익은 표보다 낮게(2배 연 +30~40% 안팎) 보세요. 1년 단위로는 1.0보다 못한 해도 있습니다.',
				'<b>2026-12월</b>: 1.1도 거의 0%(2배 약 +0.3%, 1.0은 −1.7%)였습니다. 12월은 ETH가 크게 흔들리며 추세가 짧게 끊긴 달이라 어느 추세 방식도 잘 못했고, 한 달 결과에 맞춰 규칙을 고르지는 않았습니다.',
				'<b>실행 중인 봇의 전환</b>: 1.1 코드로 서버를 다시 켠 뒤 처음 판단한 봉부터 새 규칙을 씁니다. 그때 열려 있던 1.0 켈트너24 · 켈트너48 포지션은 새로 진입하지 않고 원래 규칙(손절 · 목표 · 잠금 · 추적)으로 청산까지 관리합니다. 실거래 비교 화면도 그 봉 전은 1.0, 그 뒤는 1.1로 계산합니다.',
			] },
			{ title: '2026-12-25 개선: 약한 신호 수익 보호 (1.0 때 추가 · 1.1 ① 1봉 돌파에 그대로)', items: [
				'<b>왜</b>: 12-23 숏(① 1봉 돌파 · 약한 신호)이 2.1N까지 이익이 났다가 수익 잠금(3N) 전에 되돌아 4N 손절까지 갔습니다. 이렇게 "벌었다가 다 돌려주고 손절"하는 거래를 줄이려고, 크기가 작은 약한 신호 거래만 2N에서 이익 일부를 지키게 했습니다.',
				'<b>7년 비교</b>(1.0 규칙, 2019-12-18 ~ 2026-12-25, 2배·복리 OFF): 원래 규칙 +340.5% · 승률 61.2% · 1,974건 → 개선 +335.8% · 65.1% · 2,264건. 수익은 거의 같고 승률은 오르며, 투자 금액 대비 최대 낙폭은 같았습니다.',
			] },
			{ title: '7년 결과 (2019-12-18 ~ 2026-12-30 · 실제 펀딩비 · 수수료 0.05% · 1.1 규칙)', paras: [
				'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">레버리지</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 OFF</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 ON</th></tr>'
				+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">1배</td><td style="border:1px solid #d0d7de;padding:3px 8px">+189% (MDD −4.2%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">+489% (MDD −8.3%)</td></tr>'
				+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px"><b>2배 (권장)</b></td><td style="border:1px solid #d0d7de;padding:3px 8px"><b>+380% (MDD −6.5%)</b></td><td style="border:1px solid #d0d7de;padding:3px 8px">+3,036% (MDD −16.7%)</td></tr>'
				+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">3배</td><td style="border:1px solid #d0d7de;padding:3px 8px">+570% (MDD −8.5%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">+14,270% (MDD −24.7%)</td></tr></table>',
				'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">연도 (2배·복리 OFF)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">1.1 수익 (투자 금액 대비)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">그해 MDD (투자 금액 대비)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">1.0 수익</th></tr>'
				+ [['2020', '+59%', '−9.0%', '+58%'], ['2021', '+31%', '−10.9%', '+25%'], ['2022', '+43%', '−11.1%', '+26%'], ['2023', '+63%', '−15.9%', '+84%'], ['2024', '+49%', '−10.7%', '+43%'], ['2025', '+76%', '−14.1%', '+65%'], ['2026 (12-30까지)', '+59%', '−11.3%', '+33%']]
					.map(([y, r, m, o]) => `<tr><td style="border:1px solid #d0d7de;padding:3px 8px">${y}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${r}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${m}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${o}</td></tr>`).join('') + '</table>',
				'1배·복리 OFF 연도별: +29 / +16 / +21 / +31 / +24 / +38 / +29%. 슬리브별(각 슬리브 금액 대비, 2배·OFF): ① 1봉 돌파 +469%(1,176건) · ② 켈트너48 띠 +410%(426건) · ③ 켈트너12a 띠 +419%(663건) · ④ 켈트너12b 띠 +222%(140건). 청산 이유: ATR 손절 940건 · 수익 잠금 청산 826건 · 목표 익절 321건 · 수익 보호 청산 270건 · 추적 손절 48건. 최고 거래 +6.0%, 최악 −3.1%(투자 금액 대비). 강제 청산 0건.',
				'최근 구간만 새로 시작했다면(2배·OFF, 12-30까지): 1년 +58%(MDD −10.2%), 2년 +134%(−9.4%), 3년 +182%(−9.2%), 5년 +288%(−8.5%). 롱만 +242%(MDD −5.7%), 숏만 +140%(−11.5%). 수수료 0.08%(1.6배)면 +356%(−7.1%).',
			] },
			{ title: `${sName('ai2b')}와 비교 (12-18 연구 · 1.0 원래 규칙 기준)`, items: [
				'<b>권장 설정끼리</b>: ETH 2배·OFF <b>+343% / MDD −8.3%</b> vs BTC 1배·OFF +243% / −11.7%. 복리 ON: ETH 2배 <b>+2,112% / −16.1%</b> vs BTC 1배 +504% / −18.6%. 수익은 더 높고 낙폭은 더 작습니다. 1.1은 같은 기간에 이보다 수익이 높고 낙폭이 작습니다.',
				'<b>같은 레버리지끼리는</b> ETH가 진입 크기가 작아(슬리브로 나눔) 수익이 낮습니다: 2배·OFF ETH +343% vs BTC +490%(대신 MDD −8.3% vs −19.8%). 그래서 ETH는 <b>2배</b>를 권장합니다.',
			] },
			{ title: '1.1을 찾은 과정 (2026-12-30 ~ 12-31 연구)', items: [
				'<b>1차 (12-30 22:21 ~ 12-31 06:21)</b>: 시험 스크립트 약 260개 · 설정 약 330만 개(ETH 현물 · 무기한, BTC, 알트 4종, 2018~2026). 켈트너 진입을 "띠를 뚫는 봉에만"에서 "띠 밖이면 언제든"으로 바꾸는 것이 가장 크고 꾸준한 개선이었습니다(같은 값끼리 짝 비교 86~94%에서 나음). 이익 청산 뒤 재진입을 막으면 크게 나빠졌습니다.',
				'<b>2차 (12-31 08:48 ~ 16:58)</b>: 시험 스크립트 약 380개 · 아이디어 약 80가지. 급락 · 급등 뒤 추세 전략이 약한 것을 찾아 R2를 넣었습니다. R2 기준(72시간 · 18% · 7일)을 이웃 값으로 바꿔도 모두 좋아졌고, 무작위로 만든 다른 띠 슬리브 200개 중 95%에서도 좋아졌습니다.',
				'<b>시험했지만 쓰지 않은 것</b>: 평균 회귀 · 횡보 구간 역매매(모두 손실), 피라미딩, 변동성 목표 크기, 기울기 · 거래량 · 펀딩 · BTC 필터, 시간대 · 요일 · 연말 휴장 필터, 보유 시간 · 신호 반전 청산, 두 봉 확인, 슬리브 비중 최적화, 급변동 창 안의 반등 롱, 해마다 다시 고르기(오히려 나빠짐) 등.',
				'<b>나쁜 조건 시험</b>: 실제 실거래 체결 비용(진입 +2bp · 손절 +8.6bp, 12-19~31 실거래 15건에서 잼)을 넣어도 1.1은 1.0보다 월간 샤프 약 +0.5 높았습니다. 주문 10%가 실패해도, 수익 상위 5% 거래를 빼도 1.0보다 나았습니다. 체결이 1~10분 늦어도 거의 같았습니다.',
				'<b>1.0 (12-18 연구)</b>: 돌파 1~5봉, 켈트너 · EMA · 이동평균 교차 · 시계열 모멘텀, 방향 이동평균 20~200일, 청산 7,488가지 조합, 주말 · 과열 · 변동성 필터, 신호 강도별 크기를 시험해 1봉 돌파 · 200일선 크기 규칙을 정했습니다. 1.1도 이 부분은 그대로 씁니다.',
			] },
			{ title: '시뮬레이션 = 실거래 (일치 검증)', items: [
				'<b>시뮬레이터(이 앱) = 파이썬 기준 구현</b>: ETHUSDT 1시간봉(2019-08 ~ 2026-12-30)으로 레버리지 1·2·3·10배, 복리 ON/OFF, 롱만, 숏만 8가지를 돌려 1.1 규칙의 모든 거래(17,805건)의 진입·청산 시각, 가격, 수량, 손익, 청산 이유와 자산 곡선(마지막 자산 · MDD)이 소수점까지 같았습니다. R2 급변동 판단(사건 3,766번 · 창 안 봉 20,333개)도 봉마다 같았습니다.',
				'<b>실거래 엔진 = 시뮬레이터</b>: 실거래 프로그램을 가상 거래소에 붙여 과거 봉을 한 시간씩 재생했습니다(봉 안 가격 경로에서 손절·목표 감시 청산, 봉 마감 수익 잠금 · 수익 보호 · 추적 손절, 네 슬리브 순수량 주문, 롱·숏 슬리브 동시 보유, R2 숏 쉬기). 7년 전체 2배·복리 OFF 2,412건, 최근 1년 5가지 설정(2배 복리 OFF, 1배 복리 ON, 3배 복리 OFF, 롱만 2배 복리 ON, 숏만 2배 복리 OFF), R2 기간 중 포지션이 있을 때 프로그램을 181번 다시 켠 시험에서 거래 내역 · 수량과 열린 포지션(손절가 · 목표가)이 시뮬레이션과 모두 같았습니다. 실행 중에 1.0에서 1.1로 바꾸는 경우(2년 재생 중간에 1.0 켈트너48 포지션이 열린 채 전환, 투자 금액 · 레버리지 · 복리 변경 2번을 더한 경우까지)도 거래 712건과 열린 포지션이 실거래 비교 화면 계산과 같았고, 남은 1.0 포지션은 원래 규칙(수익 잠금)으로 청산됐습니다. 1.1로 실행한 적 없는 기록은 비교 화면이 지금까지처럼 1.0으로 계산합니다(지금 코드와 거래 · 자산이 같음 확인).',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: [
				'<b>진입 금액이 작다</b>: 슬리브가 1/4이라 진입 금액이 보통 투자 금액 × 레버리지의 4~9%입니다. 바이낸스 ETHUSDT 최소 주문 금액(20 USDT)과 수량 단위(0.001 ETH)에 걸리지 않도록 <b>투자 금액 × 레버리지 1,600 USDT 이상</b>(예: 800 USDT × 2배)을 권장하고, 최소 1,200 USDT(600 USDT × 2배)입니다. 600 USDT · 2배면 최근 1년은 모두 주문됐지만 2021년처럼 변동이 아주 큰 해에는 약 5%의 진입이 최소 주문 금액에 못 미쳐 건너뛰고 시뮬레이터와 달라집니다(800 USDT면 약 2%). 1배로 쓰려면 투자 금액 1,200 USDT 이상이 필요합니다.',
				'<b>ETH 단순 보유와 비교</b>: 같은 7년 단순 보유는 +1,197%였지만 중간에 −81%까지 떨어졌습니다. 이 전략은 보유 수익을 따라가지 않고 낙폭을 줄이는 쪽입니다.',
				'<b>앞으로의 수익</b>: 기준을 7년 전체로 골랐으므로 앞으로는 7년 평균(연 +50% 안팎, 2배·OFF)보다 낮을 수 있습니다(연구의 표본 밖 시험 기준 연 +30~40% 안팎). 몇 달씩 1.0보다 뒤처질 수 있고, ETH가 한 달 ±5% 안에서 오르내리는 횡보 달에는 약합니다.',
				'<b>R2 기간</b>: 급변동 뒤 7일은 하락 추세여도 새 숏이 없습니다. 그 사이 숏 기회를 놓칠 수 있지만, 연구에서는 쉬는 쪽이 꾸준히 나았습니다.',
				'<b>레버리지</b>: 3배·OFF는 MDD −8.5%, 3배·ON은 −24.7%입니다. <b>2배·복리 OFF</b>를 기본으로 권장합니다. 롱 · 숏 모두 켜 두는 것을 권장합니다(롱만 +242%, 숏만 +140%).',
				'<b>ETHUSDT 전용</b>: 다른 종목에 적용하면 경고를 표시합니다. 200일선 계산에 최근 4,800봉이 필요해 시뮬레이터는 시작일보다 200일 앞 데이터를 함께 받습니다.',
				'<b>프로그램 감시</b>: 네 슬리브가 한 종목을 나눠 쓰므로 손절 · 목표 익절 · 수익 잠금 · 추적은 실거래 프로그램이 2초마다 감시해 처리합니다. 프로그램이 꺼질 때를 대비해 거래소에는 가장 먼 손절가보다 1% 바깥에 비상 손절 주문만 걸어 둡니다. PC를 켜 두세요.',
			] },
		],
	},
	ai2b: {
		title: sName('ai2b'),
		tagline: 'BTCUSDT 1시간봉 전용 · 50일선 위는 롱만 / 아래는 숏만 · 3봉 돌파 진입 · 주말 진입 없음 · 150일선 근처의 추세 초입(강한 신호)만 크게, 나머지는 작게 → 고르게 올라가는 수익 곡선',
		tags: ['단일 종목', 'BTCUSDT', '1시간봉 전용', '롱·숏', '신호 강도별 크기', '수익 잠금 손절', '레버리지 1배 · 복리 ON 권장', '7년 검증'],
		stats: [
			['7년 수익률 (1배·복리 OFF)', '+243%', 'positive'],
			['1배·복리 ON', '+504%', 'positive'],
			['MDD (1배·OFF / ON)', '−11.7% / −18.6%', 'negative'],
			['승률', '60.9%'],
			['거래 수', '월 15.5건 (7년 1,302건)'],
			['연도별 (1배·OFF)', '7년 모두 +22% 이상'],
		],
		lead: 'BTCUSDT 1시간봉 7년(2019-12-17 ~ 2026-12-17, 실제 펀딩비 · 수수료 0.05%) 기준 1배·복리 OFF <b>+243%, MDD −11.7%, 승률 60.9%, 월 15.5건</b>, 1배·복리 ON <b>+504%(MDD −18.6%)</b>입니다. 연도별 <b>+27 / +30 / +22 / +57 / +24 / +44 / +39%</b>로 모든 해가 고르게 플러스였고, 수익 곡선이 직선에 가까운 정도(R²)는 0.99, 신고점을 다시 넘기까지 가장 오래 걸린 기간은 138일입니다. 롱(+105%)과 숏(+138%) 모두 수익입니다.',
		sections: [
			{ title: '왜 이렇게 설계했나 (BTC의 성격)', items: [
				'<b>큰 추세가 길다</b>: BTC는 상승장·하락장이 몇 달씩 이어집니다. 그래서 방향은 <b>50일 이동평균</b> 하나로 정합니다(위 = 롱만, 아래 = 숏만). 20~200일과 EMA·기울기 조건도 시험했고 40~50일이 가장 좋았습니다.',
				'<b>짧은 돌파 뒤 추세가 이어진다</b>: 큰 방향 안에서 1시간봉 종가가 <b>직전 3봉 최고가(숏은 최저가)</b>를 넘을 때 들어갑니다.',
				'<b>주말은 가짜 돌파가 많다</b>: 거래량이 적은 주말(한국시간 토 09:00 ~ 월 09:00)에는 새로 진입하지 않습니다.',
				'<b>추세 초입은 강하고, 과열된 추세는 약하다</b>: 진입 시점을 나눠 보니, 가격이 <b>150일선과 같은 쪽</b>에 있고 그 선에서 <b>아직 멀지 않을 때(15N 이내)</b> 들어간 거래가 7년 내내 꾸준히 벌었습니다. 150일선 반대쪽(큰 흐름과 엇갈림)이거나 이미 많이 벌어진(과열) 때의 거래는 이익과 손실이 번갈아 와 곡선을 크게 출렁이게 했습니다. 그래서 진입 규칙은 그대로 두고 <b>강한 신호만 크게, 나머지는 1/4 크기</b>로 들어갑니다.',
				'<b>변동성에 맞춘 크기</b>: 크기를 "1N(평균 1시간 움직임) 움직이면 투자 금액의 1%"로 정해, BTC가 거칠게 움직이는 시기에는 자동으로 작게 들어갑니다(2020-21년 같은 시기가 곡선을 좌우하지 않도록).',
				'<b>손실은 빠르게, 수익은 길게</b>: 2N 유리해지면 손절을 진입가 +1N으로 올려 <b>이익을 잠그고</b>, 48시간 안에 그 단계에 못 가면 <b>시간 청산</b>합니다. 익절은 12N으로 멀리 둡니다.',
			] },
			{ title: '전략 규칙', items: [
				'<b>방향</b>: 신호 봉 종가가 <b>직전 1200봉(50일) 종가 평균보다 크면 롱만</b>, 작으면 <b>숏만</b>.',
				'<b>진입</b>: 1시간봉 종가가 <b>직전 3봉 최고가를 넘으면 롱</b>, <b>최저가를 깨면 숏</b>. 그 봉 종가(실거래는 봉 마감 직후 시장가)로 진입합니다. 봉 시작 시각이 UTC 토·일(한국시간 토 09:00 ~ 월 09:00)이면 진입하지 않습니다.',
				'<b>N</b> = 신호 봉까지 20개 1시간봉 True Range 단순 평균(진입 때 고정).',
				'<b>신호 강도</b>: 롱은 종가가 <b>직전 3600봉(150일) 종가 평균보다 크고 그 차이가 15N 미만</b>이면 강한 신호(숏은 반대). 그 밖은 약한 신호.',
				'<b>크기</b>: 수량 = 기준 금액(복리 OFF: 투자 금액, ON: 그때 자산) × <b>강한 신호 1% · 약한 신호 0.25%</b> ÷ N × 레버리지. 단, 자산 × 레버리지 ÷ 종가를 넘지 않습니다(1배면 자산 이상으로 사지 않음).',
				'<b>손절·익절</b>: 손절 = 진입 종가 ∓ <b>3N</b>, 익절 = ± <b>12N</b>. 실거래는 진입 직후 거래소 조건부 주문으로 걸어 둡니다. 한 봉에서 둘 다 닿으면 손절로 계산합니다(보수적).',
				'<b>수익 잠금</b>: 봉 마감마다 진입 뒤 최고가(숏은 최저가)를 보고, 진입가에서 <b>2N</b> 유리해졌으면 손절을 <b>진입가 + 1N(숏은 − 1N)</b>으로 한 번 옮깁니다. 그 봉 종가가 이미 새 손절가를 넘었으면 그 종가에 청산합니다.',
				'<b>시간 청산</b>: 수익 잠금 전에 <b>48시간</b>이 지나면 봉 종가에 청산합니다. 청산한 봉에는 다시 진입하지 않고, 동시에 한 포지션만 가집니다.',
			] },
			{ title: '7년 결과 (실제 펀딩비 · 수수료 0.05%)', paras: [
				'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">레버리지</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 OFF</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 ON</th></tr>'
				+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px"><b>1배 (권장)</b></td><td style="border:1px solid #d0d7de;padding:3px 8px">+243% (MDD −11.7%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><b>+504% (MDD −18.6%)</b></td></tr>'
				+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">2배</td><td style="border:1px solid #d0d7de;padding:3px 8px">+490% (MDD −19.8%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">+2,568% (MDD −34.1%)</td></tr>'
				+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">3배</td><td style="border:1px solid #d0d7de;padding:3px 8px">+741% (MDD −26.3%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">+8,774% (MDD −47.0%)</td></tr></table>',
				'이전 방식(진입마다 전액)과 비교(1배·OFF): 수익 +229% → <b>+243%</b>, MDD −38.5% → <b>−11.7%</b>, 신고점 회복 최장 554일 → <b>138일</b>, 곡선 직선도(R²) 0.81 → <b>0.99</b>, 분기 플러스 20/29 → <b>25/29</b>.',
				'청산 이유(1배·OFF 1,302건): 수익 잠금 청산 667건 · ATR 손절 396건 · 시간 청산 145건 · 목표 익절 93건. 평균 수익 거래 +0.95%, 평균 손실 거래 −1.0%, 최고 +12.1%, 최악 −3.3%(투자 금액 대비). 가장 나빴던 분기 −13.7%, 달 −13.1%.',
				'최근 구간만 새로 시작했다면(1배·OFF): 1년 +32%(MDD −14%), 2년 +66%(MDD −15%), 3년 +91%(MDD −17%), 5년 +173%(MDD −13%). 수수료 0.04% +258% · 0.08% +198%.',
			] },
			{ title: '최적 조건을 찾은 과정 (과최적화 점검)', items: [
				'<b>목표</b>: 승률 60% 이상 · 월 15건 이상 · 롱·숏 모두에 더해 <b>수익 곡선이 고르게(직선에 가깝게) 오를 것</b>. 월간 샤프 지수, R², 최대 낙폭, 신고점 회복 기간으로 평가했습니다.',
				'<b>시험한 것</b>: 1주 흐름 필터, 과열 필터, 시간대 필터, RSI 눌림목 진입, 1·2·3·5봉 돌파, 손절·잠금·익절·시간 청산 조합 등 약 1만 개. 필터로 거래를 걸러 내면 곡선은 매끄러워지지만 월 5건으로 줄었고, 거래를 늘리려 청산을 빠르게 하면 곡선이 다시 나빠졌습니다. <b>진입은 그대로 두고 크기만 신호 강도별로 나누는 방식</b>이 두 조건을 함께 만족한 유일한 방법이었습니다.',
				'<b>이웃 값도 안정적</b>: 장기선 120~150일 × 과열 기준 12~20N 범위가 모두 R² 0.97 이상이었고, 약한 신호 크기 0.1~0.4배도 비슷했습니다(1배로 올리면 이전 방식과 같아져 출렁임이 돌아옴).',
				'<b>걸어가기 검증</b>: 앞 3~6년만 보고 기준을 골라 다음 1년에 적용하면 +19% / +13% / +32% / +33%(낙폭 10~17%p)였습니다. 이전 방식(+33 / +33 / +2 / +46%, 낙폭 20~42%p)보다 <b>수익이 항상 크지는 않지만 낙폭은 매번 작았습니다</b>. 4년 이후 학습에서는 매번 지금과 같은 기준(150일 · 15N)이 뽑혔습니다.',
			] },
			{ title: '시뮬레이션 = 실거래 (일치 검증)', items: [
				'<b>시뮬레이터(이 앱) = 파이썬 기준 구현</b>: 같은 7년 데이터로 1·2·3·5·10·20배, 복리 ON/OFF, 롱만, 숏만 9가지를 돌려 모든 거래(1,301건)의 진입·청산 시각, 가격, 수량, 손익, 청산 이유가 같았습니다.',
				'<b>실거래 엔진 = 시뮬레이터</b>: 실거래 프로그램을 가상 거래소에 붙여 과거 봉을 한 시간씩 재생(신호 강도별 수량, 거래소 손절·익절 발동, 수익 잠금 때 손절 주문 교체, 시간 청산)한 결과가 시뮬레이터와 거래 단위(손익 0.02 USDT 이내)로 같았습니다.',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: [
				'<b>거래 대부분은 작은 크기</b>: 강한 신호는 7년 285건(전체의 22%, 월 약 3.4건, 승률 66.7%)이지만 수익 대부분(+222%)이 여기서 나옵니다. 약한 신호 1,016건(승률 59.3%)은 1/4 크기라 합계 +18%에 그칩니다. "월 15건"은 지키지만 큰 돈이 걸리는 거래는 월 3~4건입니다.',
				'<b>최소 주문 금액</b>: 약한 신호 진입 금액은 보통 투자 금액 × 레버리지의 15~70%(가장 작을 때 약 6%)입니다. 바이낸스 BTCUSDT 최소 주문 금액(100 USDT)에 걸리지 않도록 <b>투자 금액 × 레버리지 2,000 USDT 이상</b>을 권장합니다. 미만이면 일부 약한 신호를 실거래에서 건너뛰어 시뮬레이터와 달라질 수 있습니다.',
				'<b>BTC 단순 보유와 비교</b>: 7년 단순 보유 +538%(중간 최대 낙폭 약 −77%). 1배·복리 ON +504%로 비슷하면서 MDD는 −18.6%입니다.',
				'<b>앞으로의 수익</b>: 기준을 7년 전체로 골랐으므로 앞으로는 걸어가기 검증처럼 연 +13 ~ +33% 정도로 보수적으로 보는 것이 맞습니다.',
				'<b>레버리지</b>: 크기가 작아져 2배도 MDD −20%(복리 ON −34%)지만, 3배 복리 ON은 −47%입니다. <b>1배 복리 ON</b>을 기본으로 권장합니다.',
				'<b>BTCUSDT 전용</b>: 다른 종목에 적용하면 경고를 표시합니다. 150일선 계산에 최근 3,600봉이 필요해 시뮬레이터는 시작일보다 150일 앞 데이터를 함께 받습니다.',
			] },
		],
	},
	aiscalp: {
		title: 'AI 초단타 전략 (XRP·SOL 급락 반등)',
		tagline: '바이낸스 USDT 무기한 선물 XRPUSDT · SOLUSDT · 1분봉 전용 · 1분 만에 2% 넘게 떨어지는 투매 봉(15분 고점 대비 3% 이상 급락)이 나오면 바로 롱 · 급락 폭의 40%만 되돌리면 익절 · 보유 시간 중앙값 7분 · 승률 82.7% · 6년 +181%(1배·복리 OFF)',
		tags: ['XRP · SOL 2종목', '1분봉 전용', '롱만', '투매 직후 반등', '승률 80%대', '거래소 익절 · 손절 주문', '손절 뒤 24시간 쉬기', '레버리지 1배 · 복리 OFF 권장', '학습 2021~2023 / 검증 2024~2026'],
		stats: [
			['6년 수익률 (1배·복리 OFF)', '+180.8%', 'positive'],
			['MDD 투자금 대비 / 고점 대비', '−20.9% / −12.4%', 'negative'],
			['승률', '82.7% (404건)'],
			['학습 / 검증 기간', '+146.7% / +34.1%'],
			['보유 시간', '중앙값 7분 · 평균 19분'],
			['거래 수', '연 평균 67건 (최근 2년 연 16 ~ 49건)'],
		],
		lead: '바이낸스 USDT 무기한 선물 XRPUSDT · SOLUSDT 1분봉 6년(2021-01-01 ~ 2026-12-21, 수수료 0.05%) 기준 1배·복리 OFF <b>+180.8%</b>, 승률 <b>82.7%</b>(404건), MDD는 투자금 대비 <b>−20.9%</b>(평가 자산 고점 대비 −12.4%)입니다. 1분 만에 2% 넘게 떨어지는 투매(강제청산 · 손절이 몰린 급락)가 나온 직후 사서, 급락 폭의 40%만 되돌리면 바로 팝니다. 거래의 절반이 7분 안에 끝나는 초단타지만, 이런 급락은 자주 오지 않아 거래는 연 수십 건입니다(급락이 많던 2021년 192건, 2025년 27건).',
		sections: [
			{ title: '왜 이 전략인가 (연구에서 살아남은 것)', items: [
				'<b>초단타의 적은 수수료</b>: 시장가로 사고 거래소 익절 · 손절 주문으로 팔면 왕복 수수료 0.10%에 미끄러짐까지 약 0.12%가 듭니다. 2021 ~ 2023년(학습)에서 고르고 2024 ~ 2026년(검증)에 확인하는 방식으로 1분 · 5분 단위의 여러 방법(작은 하락 되돌림, 밴드 되돌림, 돌파 추종, BTC가 먼저 움직일 때 따라가기, 정각 · 펀딩 시각 효과)을 시험했지만, 자주 사고파는 방법은 거래당 기대 수익이 0.01 ~ 0.1%라 수수료를 내면 손실이었습니다. <b>수수료를 이기는 것은 가끔 오는 큰 투매 직후의 반등</b>뿐이었습니다.',
				'<b>투매 봉이 가장 깨끗한 신호</b>: 15분 고점에서 3% 넘게 떨어지면서 마지막 1분봉 자체가 2% 넘는 장대 음봉이면, 팔 사람이 한꺼번에 판 뒤라 곧바로 일부 되돌리는 경우가 많았습니다. 두 기간 · 두 종목 · 모든 해에서 승률 76 ~ 88%였고, 왕복 비용을 0.30%로 올려도 플러스였습니다.',
				'<b>숏(급등 뒤 되돌림)은 뺐습니다</b>: 급등 직후 숏은 검증 기간에 두 종목 모두 손실이었습니다. 큰 급등 뒤에는 더 오르는 경우가 많았습니다.',
				'<b>실거래 지연 확인</b>: 검증 기간 신호 113개를 실제 체결 기록(aggTrades)으로 다시 계산하면, 봉 마감 2초 뒤에 사도 거래당 평균 +1.02%(1분봉 계산 +1.07%), 5초 뒤에도 +0.95%였고 청산 사유는 97%가 같았습니다. 실거래는 봉 마감 약 1.5초 뒤 시장가로 삽니다.',
			] },
			{ title: '전략 규칙', items: [
				'<b>종목 · 봉</b>: XRPUSDT · SOLUSDT 두 종목을 1분봉 마감마다(매분 약 1.5초 뒤) 판단합니다.',
				'<b>신호 (롱만)</b>: 마감한 1분봉이 ① 몸통 하락 2% 이상(종가 ÷ 시가 − 1 ≤ −2%), ② 그 봉을 포함한 최근 15분 최고가 대비 하락률 <b>D</b> = 1 − 종가 ÷ 최고가 ≥ 3%, ③ 아래꼬리(min(시가, 종가) − 저가)가 몸통(시가 − 종가)보다 길지 않음(이미 반등이 시작된 봉 제외). 15개 봉이 빠짐없이 이어져 있어야 합니다.',
				'<b>진입</b>: 다음 봉 시가(실거래: 마감 약 1.5초 뒤 시장가). 종목당 1포지션이고 두 종목은 따로 들어갈 수 있습니다.',
				'<b>익절 · 손절 · 시간</b>: 익절 = 진입가 × (1 + 0.4 × D), 급락 폭의 40%만 되돌리면 팝니다(거래소 익절 주문, <b>반등 목표 익절</b>). 손절 = 진입가 × (1 − 2 × D)(거래소 손절 주문, <b>급락 손절</b>). 한 1분봉 안에서 둘 다 닿으면 손절로 계산합니다(보수적). 진입 봉을 포함해 60번째 봉 마감까지 못 닿으면 시장가로 <b>60분 시간 청산</b>.',
				'<b>손절 뒤 24시간 쉬기</b>: 어느 종목이든 손절이 나면 그 봉 마감부터 24시간 동안 두 종목 모두 새로 진입하지 않습니다. 손절은 대부분 하락이 하루 넘게 이어지는 폭락장에서 나오므로, 연달아 손절하는 것을 막습니다(이 규칙으로 MDD가 거의 절반이 됨).',
				'<b>크기</b>: 종목당 주문 금액 = 투자 금액(복리 ON: 평가 자산) × 50% × 레버리지 배수. 두 종목이 함께 들어가면 투자 금액 × 배수입니다. 거래소 레버리지는 강제청산 가격이 손절 거리의 2배보다 멀도록 floor(1 ÷ (4 × D)), 1 ~ 10배로 정하고 격리 마진을 씁니다(D가 5%면 5배).',
				'<b>다른 전략과 겹치면 건너뜀 (실거래)</b>: [알트코인] 급등 반전 · AI 내멋대로 V1 등 다른 실행 중인 전략이 XRP · SOL을 들고 있거나 주문하는 중이면 그 종목 신호는 건너뜁니다(바이낸스는 한 종목에 포지션이 하나). 실거래 VS 시뮬레이션 비교에는 그대로 반영됩니다.',
			] },
			{ title: '6년 결과 (수수료 0.05% · 펀딩비 미반영)', paras: [
				'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">레버리지(주문 금액 배수)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 OFF (MDD 투자금 대비 / 고점 대비)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">학습 / 검증</th></tr>'
				+ [['<b>1배</b>', '<b>+180.8%</b> (−20.9% / −12.4%)', '+146.7% / +34.1%'], ['2배', '+361.5% (−41.7% / −21.2%)', '+293.4% / +68.1%'], ['3배', '+544.8% (−62.6% / −26.3%)', '+442.6% / +102.2%'], ['1배 · 복리 ON', '+459.6% (고점 대비 −20.3%)', '-']]
					.map(([a, b, c]) => `<tr><td style="border:1px solid #d0d7de;padding:3px 8px">${a}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${b}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${c}</td></tr>`).join('') + '</table>',
				'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">연도 (1배·복리 OFF)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">수익</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">MDD (투자금 대비)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">거래 수</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">승률</th></tr>'
				+ [['2021', '+88.3%', '−20.9%', '192', '85%'], ['2022', '+35.2%', '−14.7%', '58', '83%'], ['2023', '+23.2%', '−11.1%', '62', '79%'], ['2024', '+8.2%', '−18.1%', '49', '76%'], ['2025', '+14.7%', '−7.6%', '27', '85%'], ['2026 (~12-21)', '+11.1%', '−6.4%', '16', '88%']]
					.map(([y, r, m, n, w]) => `<tr><td style="border:1px solid #d0d7de;padding:3px 8px">${y}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${r}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${m}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${n}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${w}</td></tr>`).join('') + '</table>',
				'MDD는 두 가지로 적었습니다: <b>투자금 대비</b> = 평가 자산이 고점에서 떨어진 금액 ÷ 처음 투자 금액, <b>고점 대비</b> = 그 금액 ÷ 그때 고점 평가 자산. 복리 OFF는 수익이 쌓일수록 고점 대비 숫자가 작아 보이므로 투자금 대비를 기준으로 보세요. 들고 있는 동안은 1분봉 종가로 평가했습니다.',
				'청산 사유(1배·OFF, 투자 금액 대비 손익): 반등 목표 익절 317건 +360.3% · 60분 시간 청산 67건 −68.3%(그중 17건은 이익) · 급락 손절 20건 −111.3%. 이긴 거래는 평균 +1.10%, 진 거래는 평균 −2.67%(손절만 보면 평균 −5.6%, 가장 큰 손실 −10.0%), 총이익 ÷ 총손실 1.97입니다.',
				'종목별: XRP 225건(승률 81.8%) +74.8% · SOL 179건(승률 83.8%) +105.9%. 거래가 있었던 56개월 중 42개월이 플러스였고, 가장 나쁜 달은 2024-04 −9.0%, 2023-08 −5.9%입니다. 평가 자산이 전 고점을 되찾지 못한 가장 긴 기간은 약 274일입니다. 거래소 레버리지는 대부분 3 ~ 5배(D 중앙값 5.3%)였습니다.',
			] },
			{ title: '최적 조건을 찾은 과정 (과최적화 점검)', items: [
				'<b>학습 / 검증</b>: 규칙과 숫자는 2021 ~ 2023 학습 기간에서만 골랐고 2024 ~ 2026에 그대로 적용했습니다: 학습 +146.7% · 검증 +34.1%(같은 투자 금액 기준). 검증 기간도 매년 플러스지만, 큰 급락이 줄어 거래와 수익이 작아졌습니다.',
				'<b>이웃 값도 안정적</b>: 몸통 2%, 15분 하락 0 ~ 3%, 익절 0.4 × D, 손절 2 ~ 3 × D, 최대 보유 60 ~ 120분 범위에서 두 기간 모두 승률 81 ~ 89%였습니다. 가장 좋은 값 하나가 아니라 넓게 좋은 구간 안에서 골랐습니다.',
				'<b>나쁜 조건 시험</b>: 수수료를 한쪽 0.10%(두 배)로 올리면 +160.5%(MDD 투자금 대비 −21.2%)이고, 왕복 비용 0.30%에서도 매년 플러스였습니다.',
				'<b>시도했지만 뺀 것</b>: 손절을 좁게(3 ~ 8% 고정) 하면 흔들리다 손절되는 거래가 늘어 수익이 사라졌고, 손절 위험 기준으로 크기를 정하면 가장 좋은 큰 급락 거래가 작아져 나빠졌습니다. 첫 양봉을 기다렸다 사면 수익만 줄었습니다. 24시간 쉬기는 검증 기간 수익을 조금 줄이지만 낙폭을 크게 줄여 넣었습니다.',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: [
				'<b>거래가 드뭅니다</b>: 초단타지만 큰 투매가 있어야 들어가서 최근 2년은 연 16 ~ 49건(한 달 0 ~ 몇 건)입니다. 몇 주 동안 거래가 없어도 정상입니다. 수익도 급락이 많던 2021년(+88%)에 몰려 있고, 최근은 연 +8 ~ +15%(1배) 정도입니다.',
				'<b>한 번의 손절이 큼</b>: 이기는 거래는 투자 금액의 평균 +1.1%로 작고, 손절은 평균 −5.6%(최대 −10%)로 큽니다. 승률이 높아도 손절 몇 번이면 몇 달 수익이 사라질 수 있습니다(2024-03 ~ 04 합계 −14%).',
				'<b>레버리지</b>: 배수를 올리면 수익과 낙폭이 그대로 커집니다(2배 투자금 대비 MDD −42%, 3배 −63%). <b>1배 · 복리 OFF</b>를 권장합니다.',
				'<b>실거래 차이</b>: 실거래는 봉 마감 약 1.5초 뒤 시장가로 사므로 시가보다 평균 몇 bp 불리할 수 있고(연구 확인 거래당 약 −0.05%p), 급락 때 체결이 미끄러질 수 있습니다. PC · 인터넷이 꺼져 있거나 봉 마감을 15초 넘게 늦게 확인하면 그 신호는 건너뜁니다. 익절 · 손절은 거래소 주문이라 프로그램이 꺼져도 동작하고, 60분 시간 청산만 프로그램이 합니다.',
				'<b>최소 투자 금액</b>: 종목당 주문 금액(투자 금액 × 50% × 배수)이 바이낸스 최소 주문(5 USDT · XRP 0.1개 · SOL 0.01개 단위)을 넘어야 해서, 1배 기준 약 <b>15 USDT</b>(6년 거래 전부 주문 13.3 USDT · 95% 11.5 USDT) 이상이 필요합니다(2배면 절반).',
				'<b>이 시뮬레이터의 데이터</b>: 1분봉은 바이낸스 공개 데이터(data.binance.vision) 월별 · 일별 파일로 받고, 최근 2 ~ 3일만 선물 API로 받습니다. 1년 약 40MB, 6년 약 250MB라 처음 실행은 수십 초 ~ 몇 분 걸립니다(같은 화면에서 다시 실행하면 새로 마감된 봉만 받음). 연구 기간인 2021-01-01부터 가능합니다.',
			] },
			{ title: '시뮬레이션 = 실거래 (일치 검증)', items: [
				'<b>연구 계산 = 구현</b>: 6년 1배·OFF 연구 계산과 파이썬 기준 구현(aiscalp.py)의 거래 404건이 모두 같은 종목 · 진입 봉 · 청산 사유였고 최종 자산이 같았습니다.',
				'<b>시뮬레이터(이 앱) = 파이썬 기준 구현</b>: 2021-04 ~ 06(폭락) · 2022-11(FTX) · 2024-03 ~ 04 · 2025-10 네 구간의 고정 1분봉 데이터로 배수 1 · 2 · 3, 복리 ON/OFF, 거래소 수량 단위, 투자 금액 11 ~ 1,000 USDT, 펀딩비 · 미끄러짐 · 진입 마감일 9가지(36경우)를 돌려 모든 거래의 신호 · 진입 · 청산 시각, 가격, 수량, 손익, 손절 뒤 쉬는 시각, 최소 주문 미만 건너뜀, 평가 자산 곡선이 완전히 같았습니다.',
				'<b>실거래 엔진 = 시뮬레이터</b>: 실거래 엔진(engine.py)을 가상 거래소에 연결해 2021-05(폭락) · 2022-11(FTX) · 2024-04 · 2025-10 한 달씩 1분봉을 한 봉씩 재생했습니다. 배수 1 · 2 · 3, 복리 ON/OFF, 거래소 수량 단위, 투자 금액 11 · 1,000 USDT 5가지 설정에서 모든 거래의 종목 · 진입 · 청산 시각 · 가격 · 사유와 손절 뒤 24시간 쉬는 시각, 최소 주문 미만으로 건너뛴 신호까지 시뮬레이션과 같았습니다.',
			] },
		],
	},
	aiv1: {
		title: 'AI 내멋대로 전략 V1 (대형 코인 추세 돌파)',
		tagline: '바이낸스 USDT 무기한 선물 · 1시간봉 전용 · 매일 거래대금 상위 16종목(상장 1년 이상)을 감시 · BTC가 EMA1000 위일 때만 10일 신고가 돌파 종목을 롱 · 최대 6종목 · 거래당 위험 0.5% · 넓은 추적 손절로 큰 추세를 끝까지 · 6.5년 연 +37%(1배·복리 OFF)',
		tags: ['다종목 포트폴리오', '거래대금 상위 16종목 자동', '1시간봉 전용', '롱만', '신고가 돌파 · 추적 손절', 'BTC 국면 필터', '거래당 위험 0.5%', '레버리지 1배 · 복리 OFF 권장', '상장폐지 종목 포함 6.5년 검증'],
		stats: [
			['6.5년 수익률 (1배·복리 OFF)', '+243% (연 +37%)', 'positive'],
			['MDD 투자금 대비 / 고점 대비', '−28.1% / −15.8%', 'negative'],
			['학습 / 검증 기간 (연)', '+36% / +38%'],
			['샤프 (일간)', '1.39'],
			['승률 · 손익비', '32.4% · 2.29'],
			['거래 수', '월 약 9건 (717건)'],
		],
		lead: '바이낸스 USDT 무기한 선물 1시간봉 6.5년(2020-06-01 ~ 2026-12-15, 상장폐지 종목 포함, 수수료 0.05%, 실제 펀딩비) 기준 1배·복리 OFF <b>+243% (연 +37%)</b>, MDD는 투자금 대비 <b>−28.1%</b>(평가 자산 고점 대비 −15.8%)입니다. 2020년 하반기는 데이터 시작 시점 때문에 거래가 없어 실제 거래 기간은 2021 ~ 2026년 6년입니다. 한 종목을 사고파는 다른 전략과 달리, 매일 바뀌는 대형 코인 16종목 중 큰 추세가 시작된 종목을 골라 오래 들고 가는 포트폴리오입니다. 단독으로는 다른 전략보다 낙폭이 크지만 [ETH] 3중 추세돌파와 수익 나는 날이 달라(일간 상관 0.26) 함께 쓰면 전체 성과가 좋아집니다.',
		sections: [
			{ title: '왜 이 전략인가 (연구에서 살아남은 것)', items: [
				'<b>코인에서 가장 꾸준한 것은 추세</b>: 6.5년 데이터를 학습(2020-06 ~ 2023) · 검증(2024 ~ 2026) 기간으로 나눠 단면 모멘텀(많이 오른 알트 사기) · 되돌림 · 저변동 · 신규 상장 숏 · 펀딩비 정산 전후 · 시간대 · 변동성 돌파 · 급락 반등 등 20가지가 넘는 아이디어를 시험했습니다. 대부분 검증 기간에 무너지거나(변동성 돌파 샤프 1.8 → 0.9), 숏 쪽은 펀딩비 · 급등 때문에 실제로는 손실이었고, 펀딩비 정산 직후 숏은 1분 안에 움직임의 절반이 끝나 프로그램이 잡을 수 없었습니다. <b>두 기간 모두 살아남은 것은 대형 코인의 신고가 돌파 + 넓은 추적 손절</b>(시계열 추세)뿐이었고, 학술 연구에서도 코인은 시계열 모멘텀의 근거가 가장 강합니다.',
				'<b>대형 코인만</b>: 거래대금 상위 8 ~ 16종목에서는 샤프 0.9 ~ 1.4로 안정적이었지만, 20종목 이상으로 넓히면 작은 알트의 가짜 돌파가 늘어 나빠졌습니다(30종목 ≈ 0). 상장 1년 미만 코인은 급등락이 심해 뺐습니다.',
				'<b>BTC가 기준</b>: 알트의 큰 상승은 대부분 BTC 강세장에서 나옵니다. BTC 1시간봉이 EMA1000(약 42일) 아래면 새로 사지 않고 들고 있던 종목도 정리해, 2022년 하락장에서도 +2.7%로 버텼습니다.',
				'<b>넓은 추적 손절</b>: 승률은 32%로 낮지만, 이긴 거래가 진 거래보다 훨씬 커서(손익비 2.3) 수익이 납니다. 손절을 좁히거나 수익 잠금 · 일부 익절을 넣으면 큰 추세를 일찍 놓쳐 오히려 나빠졌습니다.',
				'<b>매시간 판단</b>: 4시간봉 · 일봉 마감으로 판단하면 결과가 크게 나빠졌습니다. 돌파 직후 바로 타는 것이 중요합니다.',
			] },
			{ title: '전략 규칙', items: [
				'<b>감시 종목</b>: 매일 UTC 0시(한국 9시)에 바이낸스 USDT-M 코인 무기한 선물 중 상장 365일 이상(스테이블코인 · 금은 토큰 제외)을 직전 30일 평균 하루 거래대금 순으로 줄 세워 <b>상위 16종목</b>. 그날 시작하는 1시간봉은 모두 이 목록을 씁니다.',
				'<b>국면</b>: BTCUSDT 1시간봉 종가 > EMA1000 일 때만 새로 진입합니다. 종가가 EMA1000 이하로 마감하면 보유 종목을 모두 다음 봉 시가(실거래: 마감 직후 시장가)에 청산합니다(<b>BTC 약세 전환 청산</b>). EMA는 6000봉 전 종가에서 시작해 계산합니다(시뮬레이터 · 실거래 같은 값).',
				'<b>진입 (롱만)</b>: 1시간봉 종가가 직전 240봉(10일) 최고가를 넘고 EMA2000(약 83일) 위이면 신호. 신호가 여러 개면 <b>30일 모멘텀 ÷ 변동성</b>(720봉 로그 수익 ÷ (1시간 로그 수익률 표준편차 × √720))이 큰 순으로 빈 자리만큼 다음 봉 시가에 진입합니다. 동시에 최대 6종목, 종목당 1포지션, 재진입 대기 없음.',
				'<b>크기</b>: 손절 거리 = 4 × ATR(최근 24봉 True Range 단순 평균). 손절에 걸리면 투자 금액(복리 ON: 평가 자산)의 <b>0.5% × 레버리지 배수</b>를 잃도록 수량을 정하고, 한 종목은 최대 투자 금액의 50% × 배수. 보통 종목당 투자 금액의 4 ~ 23%(중앙값 8.6%, BTC처럼 변동성이 작으면 더 큼)이고, 6종목을 다 채워도 대부분 투자 금액보다 작습니다(연구 최대 1.86배 · 들고 있을 때 평균 0.49배).',
				'<b>손절 · 추적</b>: 처음 손절 = 진입가 − 4×ATR(거래소 손절 주문, 봉 안에서 닿으면 <b>ATR 손절</b>). 봉 마감마다 (진입 후 최고가 − 12×ATR(지금)) 이 더 높으면 손절을 올립니다(내리지 않음). 올린 손절에 닿거나 마감 종가가 이미 새 손절가 이하면 <b>추적 손절</b>(마감 종가 기준이면 다음 봉 시가). 목표가 · 보유 시간 제한은 없습니다.',
				'<b>레버리지 = 위험 배수</b>: 이 전략의 레버리지(1 ~ 3배)는 거래당 위험을 몇 배로 할지입니다. 거래소 레버리지는 종목마다 강제청산 가격이 손절 거리의 2배보다 멀도록 floor(가격 ÷ (2 × 손절 거리)), 1 ~ 10배로 정하고 격리 마진을 씁니다.',
			] },
			{ title: '6.5년 결과 (수수료 0.05% · 실제 펀딩비)', paras: [
				'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">레버리지(위험 배수)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 OFF (MDD 투자금 대비 / 고점 대비)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 ON (MDD 고점 대비)</th></tr>'
				+ [['<b>1배</b>', '<b>+243%</b> (−28.1% / −15.8%)', '+666% · 연 +36% (−21.0%)'], ['2배', '+485% (−56.2% / −24.9%)', '+3,231% · 연 +71% (−35.3%)'], ['3배', '+728% (−84.3% / −31.0%)', '+9,765% · 연 +102% (−46.7%)']]
					.map(([a, b, c]) => `<tr><td style="border:1px solid #d0d7de;padding:3px 8px">${a}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${b}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${c}</td></tr>`).join('') + '</table>',
				'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">연도 (1배·복리 OFF)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">수익</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">MDD (투자금 대비)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">거래 수</th></tr>'
				+ [['2021', '+71.9%', '−22.1%', '140'], ['2022', '+2.7%', '−11.7%', '55'], ['2023', '+55.2%', '−20.9%', '168'], ['2024', '+63.4%', '−22.6%', '151'], ['2025', '+20.4%', '−20.1%', '110'], ['2026 (~12-15)', '+29.0%', '−10.8%', '93']]
					.map(([y, r, m, n]) => `<tr><td style="border:1px solid #d0d7de;padding:3px 8px">${y}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${r}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${m}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${n}</td></tr>`).join('') + '</table>',
				'MDD는 두 가지로 적었습니다: <b>투자금 대비</b> = 평가 자산이 고점에서 떨어진 금액 ÷ 처음 투자 금액, <b>고점 대비</b> = 그 금액 ÷ 그때 고점 평가 자산. 복리 OFF는 수익이 쌓일수록 고점 대비 숫자가 작아 보이므로 투자금 대비를 기준으로 보세요.',
				'12개월씩 굴려 보면(1배·OFF) 중앙값 +37%, 하위 10% +4%, 가장 나쁜 12개월 −13%, 손실인 12개월 구간은 5.5%였습니다. 평가 자산이 전 고점을 되찾지 못한 가장 긴 기간은 약 1년(371일)입니다. 보유 시간 중앙값 65시간(평균 114시간)이고, 전체 시간의 37%만 포지션을 들고 있었습니다.',
				'종목별(투자 금액 대비 손익, 1배·OFF, 80개 종목 거래): XRP +41.8%(32건) · BNB +36.1%(53건) · ETH +32.8%(68건) · RUNE +26.0%(3건) · SOL +21.8%(43건) · BTC +19.3%(74건) · DOGE +18.9%(26건). 가장 나쁜 종목도 LTC −3.8%(26건) · FIL −2.8% · FTM −2.6%로 손실이 작습니다.',
			] },
			{ title: '최적 조건을 찾은 과정 (과최적화 점검)', items: [
				'<b>학습 / 검증</b>: 규칙은 2020-06 ~ 2023 학습 기간에서 고르고 2024 ~ 2026에 그대로 적용했습니다: 학습 연 +36% · 검증 연 +38%.',
				'<b>이웃 값도 안정적</b>: 돌파 기간 168 ~ 360봉, 손절 3 ~ 4×ATR, 추적 10 ~ 16×ATR, 최대 4 ~ 8종목, 감시 8 ~ 16종목으로 바꿔도 샤프 0.9 ~ 1.4(대부분 1.0 ~ 1.36)인 넓은 평지였습니다. 가장 좋은 값 하나가 아니라 평지 가운데를 골랐습니다.',
				'<b>나쁜 조건 시험</b>: 수수료 0.08%면 연 +36.4%, 펀딩비를 빼면 연 +39.8%(펀딩비 비용 연 약 2.7%). 한쪽 0.15% 수수료나 손절 0.2% 미끄러짐에서도 샤프 1.2 이상이었습니다.',
				'<b>상장폐지 종목 포함</b>: 그날 기준 거래대금 순위로 종목을 골라, 지금은 없어진 종목도 그때 순위에 들었다면 연구에 포함했습니다(살아남은 종목만 보는 착시 없음).',
				'<b>시도했지만 뺀 것</b>: 수익 잠금 · 일부 익절 · 하락장 숏 · 여러 돌파 기간 섞기 · 급락 반등 매수 · BTC/ETH 저점 매수 · 총 노출 상한은 개선이 없거나 나빠졌습니다. EMA를 짧은 창(2000봉)으로 계산하면 2024년이 +63% → +26%로 달라져, 충분히 긴 6000봉 창을 씁니다.',
			] },
			{ title: `${sName('ai2e')}와 함께 쓰기`, items: [
				'<b>수익 나는 날이 다름</b>: 일간 상관 0.26(주간 0.35, 월간 0.27). 79개월 중 V1 손실 달 32 · ETH 전략 손실 달 26 · 둘 다 손실인 달 15.',
				'<b>섞으면</b>: 같은 금액을 ETH 75% + V1 25%로 나누면 연 +26.2% · 샤프 1.98 · MDD −8.7%로, ETH 전략만(연 +22.8% · 샤프 1.74 · −8.4%)보다 수익과 샤프가 좋아지고 낙폭은 거의 같습니다(2024년 이후 75/25: 연 +28.1% · 샤프 2.09). 단독 MDD(투자금 대비 −28%)가 크므로 포트폴리오의 일부로 쓰는 것을 권장합니다.',
				'<b>ETH 종목</b>: 실거래에서 ' + sName('ai2e') + '가 실행 중이면 ETHUSDT는 그 전략이 쓰므로, V1은 ETH 신호를 건너뛰고 다음 순위 종목으로 들어갑니다(바이낸스는 한 종목에 포지션이 하나뿐). 실거래 VS 시뮬레이션 비교에는 반영됩니다.',
			] },
			{ title: '주의할 점', items: [
				'<b>낙폭</b>: 수익을 쌓은 뒤 크게 되돌려 주는 구간이 있습니다(대부분 들고 있던 포지션의 수익을 돌려주는 것). 해마다 투자금 대비 −11 ~ −23% 낙폭이 있었습니다.',
				'<b>낮은 승률</b>: 승률 32% — 작은 손절이 몇 주씩 이어지는 것이 정상입니다. 큰 추세 몇 번이 1년 수익을 만들므로, 중간에 멈추면 연구 성과를 얻기 어렵습니다.',
				'<b>최소 투자 금액</b>: 주문 금액이 종목 변동성에 따라 달라지고 바이낸스 최소 주문(BTCUSDT 50 · ETH 등 20 · 나머지 대부분 5 USDT, AVAX처럼 최소 수량이 1개인 종목도 있음) 때문에, 1배 기준 6.5년 거래의 95%가 주문되려면 약 <b>610 USDT</b>, 99%는 약 1,250 USDT, 전부는 약 2,600 USDT가 필요합니다(2배면 절반). 금액이 작으면 건너뛰는 거래가 생겨 결과가 달라집니다.',
				'<b>이 시뮬레이터로 먼 과거를 돌리면</b>: 바이낸스에서 지금 거래 중인 종목만 받을 수 있어, 그 뒤 상장 폐지된 종목이 빠집니다(연구는 포함). 최근 1 ~ 2년은 거의 같지만 오래된 기간은 연구 수치와 다를 수 있습니다. 1년 데이터를 6001봉 지표와 함께 받으므로 처음 실행은 수십 초 걸립니다.',
				'<b>롱 전용 · 하락장 휴식</b>: BTC가 EMA1000 아래면 쉽니다. 2022년처럼 긴 하락장에는 수익이 거의 없습니다.',
				'<b>앞으로의 수익</b>: 2021 · 2023 · 2024년 큰 상승장이 수익 대부분을 만들었습니다. 큰 추세가 없는 해는 +3 ~ +20% 정도로 보는 것이 맞습니다.',
			] },
			{ title: '시뮬레이션 = 실거래 (일치 검증)', items: [
				'<b>연구 계산 = 구현</b>: 2023 ~ 2024년 연구용 계산과 파이썬 기준 구현(aiv1.py)의 거래 319건이 모두 같은 종목 · 같은 진입 봉이었습니다.',
				'<b>시뮬레이터(이 앱) = 파이썬 기준 구현</b>: 2024-01 ~ 2024-06 고정 데이터(284종목 일봉 · 40종목 1시간봉 · 실제 펀딩비)로 배수 1 · 2 · 3, 복리 ON/OFF, 거래소 수량 단위, 투자 금액 30 ~ 1,000 USDT, 미끄러짐 8가지를 돌려 감시 종목(182일)과 모든 거래의 진입 · 청산 시각, 가격, 수량, 손익이 완전히 같았습니다.',
				'<b>실거래 엔진 = 시뮬레이터</b>: 실거래 엔진(engine.py)을 가상 거래소에 연결해 2024-01 ~ 03 90일을 한 봉씩 재생했습니다. 배수 1 · 2 · 3, 복리 ON/OFF, 거래소 수량 단위, 투자 금액 100 · 1,000 USDT 4가지 설정에서 매일 고른 감시 16종목(90일)과 모든 거래의 종목 · 진입 · 청산 시각 · 가격 · 사유(ATR 손절 · 추적 손절 · BTC 약세 전환 청산)가 시뮬레이션과 같았고, 끝에 보유 중인 종목과 거래소 손절 주문 가격도 같았습니다. 실거래 VS 시뮬레이션 비교 화면도 보통 실행 · 늦게 확인한 봉 · 다른 전략 종목 제외 · 실행 중 설정 변경 3가지에서 모든 거래가 짝이 맞고 최종 자산이 같았습니다.',
			] },
		],
	},
	aiv1p: {
		title: 'AI 내멋대로 전략 V1.1 (대형 코인 추세 돌파 · 개선판)',
		tagline: 'V1과 같은 종목 · 같은 진입 신호 · 같은 손절에 두 가지만 더함: 과열 · 거래량 급증 돌파는 작게 진입하고, 진입 5일(120봉) 뒤 첫 이익 마감에 절반을 익절한 뒤 남은 절반의 손절을 진입가로 · 6.5년 연 +31%(1배·복리 OFF) · MDD 투자금 대비 −16.0%(V1 −28.1%) · 샤프 1.76(V1 1.39)',
		tags: ['V1 개선판', '거래대금 상위 16종목 자동', '1시간봉 전용', '롱만', '과열 · 거래량 급증 감산', '5일 뒤 절반 익절 + 본전 손절', '거래당 위험 0.5%', '레버리지 1배 · 복리 OFF 권장', '두 시대 검증 (2018~2020 · 2020~2026)'],
		stats: [
			['6.5년 수익률 (1배·복리 OFF)', '+200% (연 +31%)', 'positive'],
			['MDD 투자금 대비 / 고점 대비', '−16.0% / −8.2%', 'negative'],
			['학습 / 검증 기간 (연)', '+29% / +33%'],
			['샤프 (일간)', '1.76 (V1 1.39)'],
			['승률 · 손익비', '38.9% · 2.47'],
			['거래 수', '월 약 9건 (732건 · 절반 익절 236건)'],
		],
		lead: 'AI 내멋대로 전략 V1에 유튜브 채널 「월가의 매매노트」 영상 30개를 하나씩 시험해 살아남은 원리 두 가지를 더했습니다. 같은 6.5년(2020-06-01 ~ 2026-12-15, 상장폐지 종목 포함, 수수료 0.05%, 실제 펀딩비) 1배·복리 OFF에서 수익은 <b>+243% → +200%</b>로 조금 줄지만, MDD는 투자금 대비 <b>−28.1% → −16.0%</b>(고점 대비 −15.8% → −8.2%)로 거의 절반이 되고 샤프는 <b>1.39 → 1.76</b>입니다. 같은 낙폭이면 더 벌 수 있어서, 2배(MDD −32%)로 쓰면 V1 1배와 비슷한 낙폭에서 수익은 약 1.6배(+400%)입니다.',
		sections: [
			{ title: 'V1과 다른 점 (두 가지만)', items: [
				'<b>① 과열 감산</b>: 진입 크기(위험 0.5% × 배수)에 배수를 곱합니다. 직전에 끝난 UTC 하루(1시간봉 24개가 모두 있는 날)의 종가가 20일 평균보다 20% 넘게 높으면 ×0.5, 최근 5일 평균 하루 거래대금이 50일 평균보다 크면 ×0.5 → 둘 다면 ×0.25. 진입의 57%는 그대로(×1)입니다.',
				'<b>② 5일 뒤 절반 익절</b>: 진입 후 120봉(5일)이 지난 뒤 처음으로 1시간봉 종가가 진입가보다 높게 마감하면, 다음 봉 시가(실거래: 마감 직후 시장가)에 절반을 팝니다. 바로 거래소 손절을 진입가로 올리고(<b>본전 손절</b>), 남은 절반은 V1처럼 12×ATR 추적 손절로 끝까지 따라갑니다. 한 포지션에 한 번만 합니다. 절반 또는 남는 수량이 거래소 최소 주문보다 작으면 생략합니다(전량 유지, 본전 손절 없음).',
				'<b>그대로인 것</b>: 감시 16종목, BTC EMA1000 국면, 240봉 신고가 + EMA2000 진입, 우선순위, 4×ATR 손절, 12×ATR 추적 손절, 최대 6종목, 거래소 레버리지 계산.',
				'<b>청산 이름</b>: 절반 익절 뒤 청산에는 ‘(절반 익절 후)’가 붙고, 진입가에 걸리면 ‘본전 손절’입니다. 거래 표의 수량은 처음 진입 수량이고, 손익에는 절반 익절 부분이 포함됩니다.',
			] },
			{ title: '왜 이렇게 바꿨나 (연구에서 살아남은 것)', items: [
				'<b>오래 든 포지션은 효율이 떨어짐</b>: 같은 거래를 보유 기간별로 나눠 보면 진입 5일이 지난 부분의 위험 대비 수익이 처음 며칠의 절반 이하였습니다. 설계 이전 시대(2018-07 ~ 2020-06 현물 107종목, 상장폐지 포함)와 메인 시대 모두 같았습니다. 그래서 5일 뒤 절반을 확정하고, 큰 추세의 꼬리는 남은 절반이 따라갑니다(쿨라마기의 ‘며칠 뒤 일부 익절 + 본전 손절’).',
				'<b>과열 · 거래량 급증 돌파는 나빴음</b>: 올리버 켈의 ‘과열 회피’, 미너비니의 ‘거래량 고갈’ 원리입니다. 무작위로 고른 날에 같은 비율로 줄인 대조 시험보다 두 시대 모두 나았습니다.',
				'<b>가격 기준 익절과 다름</b>: V1 연구에서 나빴던 것은 +2R 같은 가격 기준 일부 익절입니다. 시간 기준(5일 뒤)은 두 시대 모두 좋아졌고, 가격 기준은 다시 시험해도 메인 시대에서 엇갈렸습니다.',
				'<b>정직한 한계</b>: 절반 익절은 두 시대 모두 효과가 있었지만(샤프 과거 +0.14 · 메인 +0.17), 과열 감산은 절반 익절과 함께 쓰면 과거 시대에서는 추가 이득이 거의 없고 메인 시대에서만 컸습니다(+0.22).',
			] },
			{ title: '6.5년 결과 (수수료 0.05% · 실제 펀딩비)', paras: [
				'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">레버리지(위험 배수)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 OFF (MDD 투자금 대비 / 고점 대비)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 ON (MDD 고점 대비)</th></tr>'
				+ [['<b>1배</b>', '<b>+200%</b> (−16.0% / −8.2%)', '+508% · 연 +32% (−14.6%)'], ['2배', '+400% (−32.1% / −14.0%)', '+2,600% · 연 +65% (−26.8%)'], ['3배', '+600% (−48.1% / −18.3%)', '+9,345% · 연 +100% (−37.1%)']]
					.map(([a, b, c]) => `<tr><td style="border:1px solid #d0d7de;padding:3px 8px">${a}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${b}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${c}</td></tr>`).join('') + '</table>',
				'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">연도 (1배·복리 OFF)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">수익 (V1)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">MDD 투자금 대비 (V1)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">거래 수</th></tr>'
				+ [['2021', '+55.7% (+71.9%)', '−9.9% (−22.1%)', '144'], ['2022', '+4.8% (+2.7%)', '−8.9% (−11.7%)', '61'], ['2023', '+43.2% (+55.2%)', '−14.1% (−20.9%)', '169'], ['2024', '+37.8% (+63.4%)', '−13.5% (−22.6%)', '155'], ['2025', '+25.5% (+20.4%)', '−16.0% (−20.1%)', '110'], ['2026 (~12-15)', '+33.1% (+29.0%)', '−9.2% (−10.8%)', '93']]
					.map(([y, r, m, n]) => `<tr><td style="border:1px solid #d0d7de;padding:3px 8px">${y}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${r}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${m}</td><td style="border:1px solid #d0d7de;padding:3px 8px">${n}</td></tr>`).join('') + '</table>',
				'강한 상승장(2021 · 2023 · 2024)에서는 V1보다 덜 벌고, 약한 해(2022 · 2025 · 2026)에는 더 벌었습니다. 해마다 낙폭은 모든 해에 V1.1이 작습니다.',
				'12개월씩 굴려 보면(1배·OFF) 중앙값 +31%, 하위 10% +12%(V1 +4%), 가장 나쁜 12개월 −7.6%(V1 −13.3%), 손실인 12개월 구간은 2.8%(V1 5.5%)였습니다. 전 고점을 되찾지 못한 가장 긴 기간은 354일(V1 371일)입니다. 가장 나쁜 하루는 −5.9%(V1 −12.7%)입니다.',
				'종목별(1배·OFF): ETH +27.7%(69건) · BNB +25.0%(54건) · XRP +23.4%(31건) · BTC +21.9%(74건) · SOL +18.5%(45건) · DOGE +18.3%(26건). 가장 나쁜 종목도 LTC −2.8% · FTM −2.0%로 작습니다.',
			] },
			{ title: '과최적화 점검', items: [
				'<b>두 시대</b>: 규칙은 메인 시대에서 정했지만, 설계 이전 시대(2018-07 ~ 2020-06 바이낸스 현물 107종목, 상장폐지 포함)에서도 샤프 0.95 → 1.10, MDD −14.1% → −7.6%로 좋아졌습니다(개선 폭은 메인보다 작음).',
				'<b>학습 / 검증</b>: 학습(2020-06 ~ 2023) 연 +29% · 검증(2024 ~ 2026) 연 +33%.',
				'<b>이웃 값</b>: 감시 종목 8 · 12 · 16 · 20 · 24개 × 두 시대 10칸, 추세 EMA 1000 · 2000 · 3000 × 국면 EMA 500 ~ 2000 15조합 × 두 시대 30칸 모두에서 V1보다 샤프가 높고 MDD가 작았습니다. 과열 기준(이격 15 ~ 30%, 거래대금 비율 0.8 ~ 1.2, 감산 0.5 ~ 0.67) 18조합에서 메인 샤프 1.59 ~ 1.75, 절반 익절 시점 96 ~ 240봉에서도 대부분 개선이었습니다.',
				'<b>통계 검정</b>: 일간 손익 짝 블록 부트스트랩에서 V1보다 샤프가 높을 확률 메인 100% · 과거 86%. 1년 이동 창 135개 중 99%에서 V1보다 샤프가 높았습니다.',
				'<b>나쁜 조건</b>: 수수료 0.08%면 +196%(샤프 1.72), 펀딩비를 빼면 +211%. 수수료가 세 배여도 V1보다 샤프가 높았습니다.',
				'<b>시도했지만 뺀 것</b>: 2단계 익절, 이익 크기에 따른 익절, 오래된 포지션의 추적 손절 좁히기(과거만 좋고 메인은 나쁨), 본전 손절만(매도 없음), 후보 우선순위 변경, 상관 높은 종목 감산(메인에서만 유의), 숏 추가, 진입 시간대 · 요일 규칙.',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: [
				'<b>같은 배수에서는 총수익이 작음</b>: 1배에서 V1보다 약 1/6 적게 법니다. 큰 상승장이 길게 이어지면 V1이 더 법니다. 낙폭을 줄인 만큼 2배로 쓰는 것도 방법입니다(V1 1배와 비슷한 낙폭).',
				'<b>최소 투자 금액</b>: 과열 감산으로 주문이 1/2 ~ 1/4로 작아지는 경우가 있어 V1보다 큽니다. 지금 거래소 규칙(최소 주문 금액 · AVAX처럼 최소 수량 1개 등)으로 1배에서 6.5년 진입의 95%가 주문되려면 약 <b>1,500 USDT</b>, 99%는 약 3,500 USDT입니다(2배면 절반). 주문이 안 되는 신호를 건너뛰어도 성과는 비슷해서 1배 700 USDT 샤프 1.72(MDD −16%), 2배 300 ~ 500 USDT 샤프 1.72 ~ 1.76(연 약 60%, MDD −32 ~ −34%)였습니다. <b>1배는 700 USDT 이상, 300 ~ 500 USDT면 2배</b>를 권장합니다.',
				'<b>V1과 동시 실행 불가</b>: 같은 종목을 쓰므로 실거래에서는 V1과 V1.1 중 하나만 실행할 수 있습니다.',
				'<b>V1과 같은 성격</b>: 승률 39%로 작은 손절이 이어지는 것이 정상이고, BTC가 EMA1000 아래면 쉽니다. 이 시뮬레이터로 먼 과거를 돌리면 상장 폐지 종목이 빠져 연구 수치와 다를 수 있습니다.',
			] },
			{ title: '시뮬레이션 = 실거래 (일치 검증)', items: [
				'<b>연구 계산 = 구현</b>: 2024-01 ~ 2025-07 파이썬 기준 구현(aiv1.py)과 연구 계산의 자산 곡선 차이 0.06%p 이하, 절반 익절 71건 = 71건. 과열 · 절반 익절을 끄면 V1과 거래가 완전히 같습니다.',
				'<b>시뮬레이터(이 앱) = 파이썬 기준 구현</b>: 2024-01 ~ 07 고정 데이터(40종목 1시간봉 · 실제 펀딩비)로 과열만 · 절반 익절만 · 둘 다 × 배수 1 · 2 · 3, 복리 ON/OFF, 거래소 수량 단위, 소액(절반 익절 생략), 미끄러짐 16가지에서 모든 거래가 완전히 같았습니다.',
				'<b>실거래 엔진 = 시뮬레이터</b>: 실거래 엔진(engine.py)을 가상 거래소에 연결해 182일을 한 봉씩 재생했습니다. 7가지 설정에서 거래 · 절반 익절 · 생략 건수 · 과열 배수가 모두 같았습니다(거래당 손익 차 0.00007 USDT 이하).',
				'<b>실과열 계산</b>: 실거래가 받는 1시간봉으로 만든 일봉 종가 · 거래대금이 바이낸스 일봉과 같았고, BTC · SOL · DOGE 12일의 과열 배수가 일봉으로 계산한 값과 같았습니다.',
			] },
		],
	},
	ai3alt: {
		title: sName('ai3alt'),
		tagline: '바이낸스 USDT 무기한 선물 알트 · 1시간봉 전용 · 매시간 거래대금 1~50위 감시 · 숏 2종 + 롱 2종 · 거래당 손절 위험 1.7%(숏② P4 0.567%) · 손실은 짧게(WS4 조기 손절 · 1/3 익절) · 이익은 크게(M3 본전 잠금) · 쏠리면 쉼(M3 쏠림 필터) · 잃는 중 · BTC 급변 때는 작게 · 주문 흐름 · 롱숏 비율로 크기 조절(v36) · 최대 5종목 · 5년 매년 +114% 이상 · 매년 MDD 투자 금액 대비 −12% 이내(1배·복리 OFF · 펀딩비 포함)',
		tags: [
			'다종목 포트폴리오',
			'1시간봉 전용',
			'숏 2종 + 롱 2종',
			'거래당 위험 1.7% (P4 0.567%)',
			'조기 손절 · 본전 잠금 (v33)',
			'M3 쏠림 필터 · 최대 3종목 (v34)',
			'낙폭 · BTC 변동성 진입 크기 조절 (v35)',
			'주문 흐름 · 롱숏 비율 크기 · WS4 1/3 익절 (v36)',
			'레버리지 1배 · 복리 OFF 권장',
			'상장폐지 종목 포함 5년 검증',
		],
		stats: [
			['5년 수익률 (1배·복리 OFF · 펀딩비 포함)', '+849%', 'positive'],
			['MDD (5년 연속 · 투자 금액 대비)', '−11.9%', 'negative'],
			['MDD (5년 연속 · 고점 대비)', '−8.1%', 'negative'],
			['평균 수익 / 손실 거래 (투자 금액 대비)', '+0.74% / −0.53%'],
			['승률', '54.2%'],
			['거래 수', '월 약 90건'],
			['연도별 (2022~2026, 매년 새로 시작 · 펀딩비 포함)', '+162 / +172 / +115 / +217 / +178%'],
			['플러스인 달', '55 / 60 (92%)'],
			['7년 MDD (2020~2026 · 투자 금액 대비 · 2021년 알트 대폭등장 포함)', '−16.9%', 'negative'],
		],
		lead: '[알트코인] 급등 반전(예전 이름 AI3) 개정판은 <b>알트코인 급등락 추세추종 V1.2보다 매년 수익이 고르고 낙폭이 작게</b> 다시 찾은 전략입니다. 처음 AI3는 연 +170% 이상이었지만 2025년 MDD가 −85%까지 커졌습니다. 개정판은 <b>거래마다 손절에 걸려도 투자 금액의 1.5%만 잃도록 포지션 크기를 정하고</b>, 급등 윗꼬리 반전 숏에 V1.2의 강한 계열(롱 M2 · 숏 P)을 BTC 국면에 맞춰 더했습니다. 상장폐지 종목까지 포함한 <b>알트 659종목의 1시간봉</b>으로 각 해를 따로 새로 시작해 시험했고, 넓은 탐색 3,000가지를 포함한 수천 가지 조합 중 고른 결과입니다. <b>2026-12-23 개정(v32)</b>: 숏② P4(급등 후 붕괴)는 작은 수익이 여러 번 · 큰 손실이 가끔인 계열이라(승률 81% · 5년 수익 기여 +11%) <b>P4만 거래당 위험을 0.5%로</b> 줄였습니다. 5년 수익은 +738 → +716%(펀딩비 포함)로 조금 줄고, 2020~2026 7년 MDD는 고점 대비 −61 → −50%로 줄었습니다. <b>2026-12-26 개정(v33) — 손실은 짧게 · 이익은 크게</b>: 실거래에서 승률은 높지만 이익은 작고(롱① M3가 2×ATR 오른 뒤 진입가 + 0.5×ATR 수익 잠금에 자주 걸림) 손실은 큰(숏① WS4가 처음부터 불리한 거래도 손절 2×ATR까지 버팀) 모습을 보고, <b>WS4 조기 손절</b>(수익 잠금 전 봉 마감가가 진입가보다 1×ATR 넘게 불리하면 그 봉에 청산)과 <b>M3 본전 잠금</b>(2×ATR 유리해지면 손절을 진입가로 옮겨 6×ATR 목표까지 더 가게 함)을 넣었습니다. 5년(펀딩비 포함) 평균 수익 거래 +0.84 → <b>+1.03%</b>, 평균 손실 거래 −1.13 → <b>−0.82%</b>(투자 금액 대비), 수익 +716 → <b>+811%</b>, 7년 MDD 고점 대비 −50 → <b>−42%</b>. 승률은 64 → 52%로 내려가는데, 본전 손절이 수수료만큼 작은 손실로 세어지기 때문입니다. <b>2026-12-26 개정(v34) — 쏠릴 때는 쉬기</b>: v33의 큰 낙폭은 대부분 롱① M3가 짧은 기간에 여러 종목에서 한꺼번에 진입해 줄줄이 손절된 때였습니다(2021-02 ~ 08 M3 손익 −35%, 2026-09-28 ~ 10-05 M3 24건 중 14건 손절). 그래서 <b>직전 24시간 감시 종목에서 M3 신호가 10건 이상 나왔으면 M3 진입을 쉬고(쏠림 필터)</b>, <b>M3는 동시에 최대 3종목</b>까지만 듭니다. 5년(펀딩비 포함) MDD 투자 금액 대비 −29.8 → <b>−23.9%</b>(고점 대비 −14.4 → −13.4%), 가장 나쁜 달 −14.1 → <b>−11.4%</b>, 7년 MDD 고점 대비 −42 → <b>−29%</b>이고, 수익은 +811 → +799%로 거의 같습니다. <b>2026-12-27 개정(v35) — 잃는 중이거나 BTC가 거칠 때는 작게</b>: v34의 5년 MDD(투자 금액 대비 −23.9%)는 신호를 10%씩 다르게 뺀 9가지 경로 중 가장 좋은 값이었고(9가지 평균 −27.4%, 가장 나쁜 경로 −37.8%), 계열 한도 · 손실 뒤 쉬기 같은 진입 규칙을 더 바꾸는 것은 효과가 없거나 나빴습니다. 그래서 신호와 청산은 그대로 두고 <b>진입 크기만</b> 두 가지로 줄입니다: ① <b>낙폭</b> — 봉 마감 평가 자산이 그동안의 최고값보다 투자 금액의 4% 넘게 줄었으면 줄어든 만큼 작게(12% 이상이면 0.6배), ② <b>BTC 변동성</b> — BTC 1시간봉의 72시간 변동성이 30일 평균의 1.6배를 넘으면 절반. 5년(펀딩비 포함) MDD 투자 금액 대비 −23.9 → <b>−17.5%</b>(고점 대비 −13.4 → −10.0%), 가장 나쁜 달 −11.4 → <b>−7.2%</b>, 9가지 경로 평균 MDD −27.4 → <b>−20.5%</b>, 7년 MDD 고점 대비 −29 → <b>−22%</b>이고, 대신 수익은 +799 → <b>+689%</b>로 줄었습니다. <b>2026-12-27 개정(v36) — 수익은 지키고 MDD만 줄이기</b>: v35는 MDD를 줄였지만 수익도 줄었습니다. 그래서 신호와 청산 규칙은 그대로 두고, <b>신호마다 그 순간의 주문 흐름과 롱숏 쏠림을 보고 크기를 나눴습니다</b>: ① <b>주문 흐름</b> — 판단 봉에서 시장가 매수가 약한 M3 · M4 돌파와 현물 거래가 거의 없는(선물만 과열된) 알트의 WS4 숏은 작게, 24시간 거래대금 상위 7%인 M3는 크게, ② <b>롱숏 쏠림의 반대편</b> — 바이낸스 전체 계정 롱숏 비율이 1 이상(롱 계정이 더 많음)이면 M3 · M4 롱을, 1 미만이면 WS4 숏을 절반으로, 상위 트레이더 포지션이 전체 계정보다 덜 롱이면 M3를 절반으로, 미결제약정이 1시간에 11.3% 넘게 늘어난 WS4 숏은 1.3배로. 또 ③ <b>WS4는 1×ATR 유리해지면 수량의 1/3을 먼저 익절</b>하고, ④ 거래당 위험 1.5 → <b>1.7%</b>(종목 상한 × 1.5), 낙폭 배수 4 → 12% · 0.6배를 <b>6 → 16% · 0.3배</b>로 바꿨습니다. 5년(펀딩비 포함) 수익 +689 → <b>+849%</b>(v34 +799%보다 높음), MDD 투자 금액 대비 −17.5 → <b>−11.9%</b>(고점 대비 −10.0 → −8.1%), 가장 나쁜 달 −7.2 → <b>−6.0%</b>, 플러스인 달 50 → <b>55</b>/60, 7년 MDD 투자 금액 대비 −22.6 → <b>−16.9%</b>입니다. 5종목 · 1배 · 복리 OFF · 수수료 0.05% · 실제 펀딩비 기준 <b>매년 +115 ~ +217%, 매년 MDD 투자 금액 대비 −10 ~ −12%</b>입니다.',
		sections: [
			{
				title: '핵심 아이디어',
				items: [
					'<b>급등 뒤 윗꼬리 = 매도 세력</b>: 알트가 짧은 시간에 크게 오른 뒤 거래량이 터진 긴 윗꼬리를 남기면 그 고점이 쉽게 다시 오지 않습니다(숏① WS4, 수익의 가장 큰 몫).',
					'<b>거래량이 받쳐 주는 급등은 더 간다</b>: 이틀 새 +30% 이상 오르며 신고가를 낸 알트 가운데 거래대금이 평소의 3배 이상인 것만 따라 삽니다(롱① M3).',
					'<b>국면에 맞춘 V1.2 계열</b>: BTC가 20일 평균 위면 +50% 급등 추세 연장 롱(롱② M4 = V1.2 M2), 아래면 급등 후 붕괴 숏(숏② P4 = V1.2 P)을 함께 씁니다. 서로 다른 시기에 수익이 나서 곡선이 고르게 됩니다.',
					'<b>거래당 위험 고정</b>: 포지션 금액 = min(투자 금액 ÷ 종목 수 × 1.5 × 레버리지, 투자 금액 × 위험 % ÷ 손절 거리 비율), 위험 % = <b>1.7%</b>(숏② P4만 <b>0.567%</b> = 1/3). 변동성이 큰 종목은 작게 들어가 한 거래의 손실이 투자 금액의 약 1.7%(P4 0.567%) × 크기 배수를 넘지 않습니다(5년 최대 손실 거래 펀딩비 포함 −2.6% — 크기 배수 1.5배인 M3).',
					'<b>쏠림의 반대편 · 주문 흐름</b>(v36): 개미 계정이 한쪽으로 쏠린 방향의 신호, 시장가 매수가 약한 돌파, 현물 없이 선물만 과열된 급등은 작게 들어가고, 거래대금이 아주 큰 돌파와 미결제약정이 급증한 급등의 숏은 크게 들어갑니다. 신호와 청산은 그대로라 거래 수는 같고, 나쁜 거래의 손실이 이익보다 더 많이 줄었습니다(5년 M3 ATR 손절 −826 → −574%, 목표가 익절 +1,152 → +1,022%).',
				],
			},
			{
				title: '전략 규칙',
				items: [
					'<b>감시 대상</b>: 매 정시 직전 24시간 거래대금 합 <b>1~50위</b> 알트(BTC·ETH 등 대형·스테이블 제외, <b>상장 168시간(7일) 미만 제외</b>).',
					'<b>숏① WS4 급등 윗꼬리 반전</b>: 최근 12시간 최고가가 12시간 전 종가보다 <b>+10% 이상</b> + 신호 봉 윗꼬리(고가 − 종가)가 봉 길이의 <b>60% 이상</b> + 신호 봉 거래대금이 직전 24봉 평균의 <b>6배 이상</b> → 숏. 손절 <b>2×ATR</b>, 익절 <b>6×ATR</b>, 2×ATR 유리해지면 손절을 <b>진입가 − 0.5×ATR</b>로(수익 잠금), 최대 <b>120시간</b>. <b>조기 손절</b>(v33): 수익 잠금 전에 봉 마감가가 진입가보다 <b>1×ATR 넘게 불리</b>하면(진입가 + 1×ATR 위에서 마감) 그 봉 종가에 청산합니다(실거래: 마감 직후 시장가). <b>1/3 익절</b>(v36): 가격이 <b>진입가 − 1×ATR</b>에 닿으면 수량의 <b>33%</b>(거래소 수량 단위로 내림, 최소 수량 미만이면 없음)를 그 가격에 먼저 익절합니다(실거래: 진입 직후 거래소 익절 주문). 손절 · 수익 잠금 · 조기 손절은 그대로이고 목표가 익절은 남은 수량에 겁니다. 한 봉에 손절가와 1/3 익절가가 모두 닿으면 손절로 봅니다.',
					'<b>롱① M3 거래량 급등 추세</b>: 종가가 48시간 전 종가보다 <b>+30% 이상</b> + 종가로 <b>직전 48봉 최고가 돌파</b> + 거래대금 직전 24봉 평균의 <b>3배 이상</b> → 롱. 손절 <b>3×ATR</b>, 익절 <b>6×ATR</b>, 2×ATR 유리해지면 손절을 <b>진입가(본전)</b>로(v33 본전 잠금 · 걸리면 "본전 손절" · 전에는 진입가 + 0.5×ATR), 최대 <b>120시간</b>. <b>쏠림 필터</b>(v34): 신호 봉 바로 전 24시간(신호 봉 제외) 동안 감시 종목(그 시각의 거래대금 1~50위 · 상장 7일 이상)에서 나온 M3 신호 수(시간마다 M3 신호를 낸 종목 수의 합)가 <b>10건 이상</b>이면 그 봉의 M3 신호로는 진입하지 않습니다. 또 M3는 <b>동시에 최대 3종목</b>까지만 보유합니다. 이렇게 건너뛴 신호는 자리를 쓰지 않아 다음 순위 신호가 들어갑니다.',
					'<b>롱② M4 급등 추세 연장</b>(BTCUSDT 1시간봉 종가가 <b>최근 480봉(20일) 평균보다 클 때만</b>): 종가가 48시간 전 종가보다 <b>+50% 이상</b> + 종가로 <b>직전 48봉 최고가 돌파</b> → 롱. 손절 <b>10×ATR</b>, 익절 = 진입가 + (진입가 − 48시간 전 종가), 최대 <b>72시간</b>.',
					'<b>숏② P4 급등 후 붕괴</b>(BTC 종가가 <b>20일 평균 이하일 때만</b>): 최근 12시간 최고가가 12시간 전 종가보다 <b>+20% 이상</b> + 종가가 <b>직전 3봉 최저가 이탈</b> → 숏. 손절 <b>3×ATR</b>, 익절 = 12시간 전 종가 쪽으로 <b>30% 되돌림</b>, 최대 <b>48시간</b>, 거래당 위험 <b>0.5%</b>(다른 계열의 1/3).',
					'<b>순서</b>: 같은 시간에 신호가 여러 개면 <b>신호 강도(급등 %) 큰 순</b>(V1.x와 같음), 빈 자리만큼 진입하되 <b>한 봉에 새로 최대 2종목</b>. 신호 봉 마감 직후(다음 봉 시가) 시장가 진입. 같은 종목도 청산 후 바로 재진입 가능(대기 없음).',
					'<b>ATR</b> = 신호 봉까지 14개 1시간봉 True Range 단순 평균(진입 시 고정, 계산할 수 없으면 그 신호는 건너뜀). 수익 잠금 · 본전 잠금은 봉 마감 때 판단해 다음 봉부터 적용하며, 이미 그 가격을 지났으면 다음 봉 시가에 청산합니다. 봉 마감 때 하는 일의 순서: 최대 보유 시간 청산 → 조기 손절 → 수익 잠금.',
					'<b>자금</b>: 최대 <b>5종목</b>(1~5 선택). 종목당 포지션 = min(투자 금액 ÷ 종목 수 × 1.5 × 레버리지, 투자 금액 × 1.7%(P4 0.567%) ÷ (손절 배수 × ATR ÷ 가격)) — 복리 ON이면 투자 금액 대신 직전 평가 자산. 격리 마진, 남은 현금 한도 안에서만(v35까지는 상한 × 1, 위험 1.5% · P4 0.5%).',
					'<b>진입 크기 조절</b>(v35): 위 포지션 금액에 <b>낙폭 배수 × BTC 변동성 배수</b>를 곱합니다(남은 현금 한도로 자른 뒤). <b>낙폭 배수</b>: 신호 봉 마감 때 평가 자산(투자 금액 + 실현 손익 + 그 봉 종가 기준 미실현 손익)이 그동안 봉 마감 평가 자산의 최고값보다 줄어든 비율 (투자 금액 대비 · 복리 ON이면 최고값 대비)이 <b>6% 이하면 ×1, 16% 이상이면 ×0.3</b>, 사이는 직선(11%면 ×0.65 · v35는 4% → 12% · ×0.6). <b>BTC 변동성 배수</b>: BTCUSDT 1시간봉 로그 수익률 72개의 표준편차가 그 값의 최근 720봉(30일) 평균의 <b>1.6배를 넘으면 ×0.5</b>(BTC 봉이 빠졌거나 기록이 모자라면 ×1). 새 진입 크기에만 쓰고 신호 · 청산 · 이미 연 포지션은 그대로입니다. 최고값은 첫 판단 봉부터 셉니다(실거래는 v35로 처음 판단한 봉부터, 재시작해도 이어감). 실거래 중 투자 금액이나 복리 설정을 바꾸면 그때의 낙폭 비율은 그대로 두고 최고값을 새 설정에 맞춥니다.',
					'<b>신호 크기 배수</b>(v36): 위 크기에 판단 봉 마감 기준으로 아래 배수를 차례로 곱합니다(자료가 없으면 그 규칙만 건너뜀). <b>숏① WS4</b> — 현물 비중(신호 봉까지 3봉 현물 거래대금 ÷ 선물 거래대금, 현물 짝이 없으면 0) <b>6.8% 미만 ×0.25</b> · 전체 계정 롱숏 비율 <b>1 미만 ×0.5</b> · 미결제약정 1시간 <b>+11.3% 이상 ×1.3</b>. <b>롱① M3</b> — 판단 봉 시장가 매수 비율(시장가 매수 거래대금 ÷ 거래대금) <b>50.9% 미만 ×0.25</b> · 현물 비중이 그 시각 감시 종목 중 <b>위쪽 절반 ×0.5</b> · 24시간 거래대금이 감시 종목 중 <b>상위 7% ×1.5</b> · 전체 계정 롱숏 비율 <b>1 이상 ×0.5</b> · 상위 트레이더 포지션 롱숏 ÷ 전체 계정 롱숏 <b>1 미만 ×0.5</b>. <b>롱② M4</b> — 시장가 매수 비율 <b>51.55% 미만 ×0.5</b> · 전체 계정 롱숏 비율 <b>1 이상 ×0.5</b>. 숏② P4는 배수 없음. 롱숏 비율 · 미결제약정은 바이낸스 선물 공개 5분 통계의 <b>판단 봉 마감 5분 전(hh:55)</b> 값이고, 미결제약정 변화는 그 값 ÷ 1시간 전 값 − 1입니다. 현물 짝은 선물 이름에서 1000 · 1000000 · 1M 접두사를 뗀 이름부터 찾습니다. 시뮬레이터는 현물 1시간봉(바이낸스 현물 공개 API)과 5분 통계(data.binance.vision 일별 파일 — 진입을 판단한 날짜만, 파일이 아직 없는 최근 3일은 선물 공개 API)를 받아 계산하고, 실거래는 매 정시 직후 진입할 종목만 받습니다. 공개 5분 통계는 2021-12 무렵부터 있어 그 전에는 롱숏 · 미결제약정 규칙 없이 계산합니다.',
					'<b>다른 전략과 함께</b>: 실거래에서 다른 전략(V1.x 등)이 가진 종목은 후보에서 빼고 다음 순위 종목으로 진입합니다(시뮬레이터는 이 전략 하나만 계산하므로 이때는 달라질 수 있음).',
				],
			},
			{ title: '진입 금액 기준 (포지션 크기는 이렇게 정합니다)', items: [
				'<b>한 줄 요약</b>: 투자 금액을 종목 수로 똑같이 나눠 넣지 않습니다. <b>손절에 걸리면 투자 금액의 1.7%(숏② P4 0.567%)만 잃는 크기</b>로 들어가므로, 손절 거리가 먼(변동성이 큰) 종목일수록 작게 들어갑니다.',
				'<b>계산</b>: 포지션 금액 = min(① 투자 금액 × 1.7% ÷ 손절 거리 비율, ② 투자 금액 ÷ 종목 수 × 1.5 × 레버리지, ③ 남은 현금 × 레버리지) × 크기 배수(낙폭 · BTC 변동성 · 신호 크기 — 위 전략 규칙 참고). 손절 거리 비율 = 손절 배수 × ATR ÷ 가격 (숏① WS4 2 · 롱① M3 3 · 롱② M4 10 · 숏② P4 3 × ATR). 복리 ON이면 투자 금액 대신 평가 자산. 거래소 수량 단위로 내립니다.',
				'<b>예시</b> (투자 금액 400 USDT · 1배 · 5종목): 롱② M4는 손절 거리가 58%면 400 × 1.7% ÷ 0.58 ≈ <b>11.7 USDT</b>, 롱① M3는 손절 거리가 15%면 400 × 1.7% ÷ 0.15 ≈ 45 USDT × 신호 크기 1.5배 ≈ <b>68 USDT</b>. ②의 한도는 400 ÷ 5 × 1.5 = 120 USDT입니다. 크기는 달라도 손절에 걸리면 어느 쪽이든 약 6.8 USDT(× 크기 배수)를 잃습니다.',
				'<b>그래서 투자 금액 대부분이 비어 있는 것이 정상입니다</b>: 5년 연구(400 USDT · 1배)에서 포지션에 들어간 금액은 평균 투자 금액의 <b>약 20%</b>(중앙값 17% · 시간의 90%는 43% 이하 · 포지션이 하나도 없는 시간 10%)였습니다. 남는 금액은 손절이 여러 번 이어져도(5년 MDD −16%) 다음 신호를 같은 크기로 받기 위한 여유이고, 수익률 · MDD는 이 투자 금액 전체를 기준으로 계산한 값입니다.',
				'<b>레버리지를 올리면</b>: ① 포지션 금액은 레버리지와 상관없어 그대로이고 증거금만 1/레버리지로 줄어, 비어 보이는 금액은 오히려 커집니다(5년 연구 평균 증거금: 1배 20% → 2배 11% → 3배 7% → 5배 4%). 또 롱② M4처럼 손절이 먼 거래는 손절 전에 강제청산될 수 있어(5년 2배 16건 · 3배 106건 · 5배 452건) 1배를 권장합니다.',
				'<b>종목별 레버리지 방식 (같은 거래를 더 적은 투자 금액으로)</b>: 레버리지 방식을 <b>종목별</b>로 고르면 포지션마다 레버리지 = floor(1 ÷ (손절 거리 비율 + 5%))를 1배 ~ 입력한 최대 레버리지(1 ~ 10배) 안에서 따로 정합니다. 강제청산가가 늘 손절가보다 가격의 약 4.5% 더 멀어 강제청산이 나지 않습니다. 포지션 금액은 <b>크기 기준 금액</b>(비우면 투자 금액 · 투자 금액의 1 ~ 3배)으로 위 ① ②를 계산하고 ②에 레버리지를 곱하지 않아, 1배 방식과 같은 크기입니다(③은 남은 현금 × 그 종목 레버리지).',
				'<b>예시</b> (크기 기준 400 · 투자 금액 200 · 최대 5배 · 5종목): 5년 연구에서 거래 5,186건이 1배 · 투자 금액 400과 <b>완전히 같았고</b> 강제청산 0건, 증거금은 크기 기준 금액의 평균 5% · 최대 25%(= 투자 금액 200의 최대 약 50%)였습니다. USDT 손익은 같지만 수익률 · MDD %는 줄인 투자 금액 기준이라 둘 다 약 2배로 보입니다(5년 +749% · MDD −16% → +1,497% · −32%). 크기 기준을 투자 금액의 3배로 해도 거래는 같았지만 MDD가 투자 금액의 −49%까지 가므로 2배 이하를 권장합니다.',
				'<b>최소 주문 금액</b>: 계산한 포지션 금액이 바이낸스 최소 주문 금액(대부분 5 USDT)보다 작으면 그 신호는 건너뜁니다. 투자 금액 400 USDT면 5년 신호의 약 22%(롱② M4 49% · 숏② P4 28% · 롱① M3 23% · 숏① WS4 6%)가 여기에 걸립니다(1,000 USDT면 약 4%).',
			] },
			{
				title: '연도별 결과 — V1.2와 비교 (5종목 · 1배 · 복리 OFF · 각 해 새로 시작 · 수수료 0.05%)',
				paras: [
					'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">연도</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">AI3 수익<br>펀딩비 포함</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">AI3 수익<br>펀딩비 제외</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">AI3 MDD<br>고점 대비</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">AI3 MDD<br>투자금 대비</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">AI3<br>플러스인 달</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">v35<br>수익</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">v35 MDD<br>투자금 대비</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">V1.2<br>수익</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">V1.2<br>MDD</th></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">2022</td><td style="border:1px solid #d0d7de;padding:3px 8px">+162%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+162%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−8%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−12%</td><td style="border:1px solid #d0d7de;padding:3px 8px">10/12</td><td style="border:1px solid #d0d7de;padding:3px 8px">+118%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−14%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+36%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−21%</td></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">2023</td><td style="border:1px solid #d0d7de;padding:3px 8px">+172%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+162%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−8%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−11%</td><td style="border:1px solid #d0d7de;padding:3px 8px">11/12</td><td style="border:1px solid #d0d7de;padding:3px 8px">+133%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−11%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+49%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−32%</td></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">2024</td><td style="border:1px solid #d0d7de;padding:3px 8px">+115%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+111%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−7%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−10%</td><td style="border:1px solid #d0d7de;padding:3px 8px">11/12</td><td style="border:1px solid #d0d7de;padding:3px 8px">+115%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−12%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+102%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−18%</td></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">2025</td><td style="border:1px solid #d0d7de;padding:3px 8px">+217%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+188%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−7%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−11%</td><td style="border:1px solid #d0d7de;padding:3px 8px">11/12</td><td style="border:1px solid #d0d7de;padding:3px 8px">+179%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−17%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+95%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−55%</td></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">2026</td><td style="border:1px solid #d0d7de;padding:3px 8px">+178%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+184%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−9%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−11%</td><td style="border:1px solid #d0d7de;padding:3px 8px">12/12</td><td style="border:1px solid #d0d7de;padding:3px 8px">+132%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−18%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+290%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−39%</td></tr></table>',
					'AI3는 개정(v36: 주문 흐름 · 롱숏 비율 신호 크기 · WS4 1/3 익절 · 위험 1.7% · 낙폭 6 → 16% · BTC 변동성 · M3 쏠림 필터 · M3 최대 3종목 · WS4 조기 손절 · M3 본전 잠금 · P4 위험 1/3) 기준이고 MDD와 플러스인 달은 펀딩비 포함 값입니다(2026년은 12-15까지). "v35" 열은 같은 계산의 개정 전 규칙(2026-12-27까지 실거래)입니다. v36은 <b>수익이 4년은 +38 ~ +46%p 높고 2024년은 같으며(−0.2%p), MDD는 5년 모두 작습니다</b>(투자 금액 대비 −10 ~ −12%, v35 −11 ~ −18%). 가장 나쁜 달은 2022년만 −5.3 → −6.0%로 조금 커지고 2023 ~ 2026년은 모두 작아졌습니다(2025년 −7.9 → −0.4%). 아래는 v35 때 설명입니다 — v35는 <b>MDD가 5년 모두 작아졌고</b>(투자 금액 대비 2025년 −20.5 → −17.0%, 2026년 −21.9 → −17.5%, 고점 대비도 5년 모두 작음), 가장 나쁜 달은 2025년 −10.9 → −7.9%처럼 대부분 줄었지만 2023 · 2026년은 이익 거래도 작아져 조금 커졌습니다(2026년 −4.3 → −5.6%). 대신 <b>수익은 매년 4 ~ 42%p 낮습니다</b>(낙폭 중 · BTC 급변 때 작게 들어간 거래가 크게 번 때도 있음). V1.2 수치는 같은 연구 계산기로 V1.2를 5종목으로 돌린 값입니다(펀딩비 제외). 2026년만 V1.2가 더 높고, 나머지 4년은 AI3가 높으며 <b>MDD는 5년 모두 AI3가 작습니다</b>.',
					'5년 연속(2022-01 ~ 2026-12-15) · 1배 · 복리 OFF · 실제 펀딩비 포함: <b>+849%, MDD 투자 금액 대비 −11.9%</b>(2022-08-04 ~ 08-10, 고점 대비 <b>−8.1%</b>, 2022-01-17 ~ 02-12), 강제청산 0, 승률 54.2%, 평균 수익 거래 +0.74% · 평균 손실 거래 −0.53%(투자 금액 대비), 플러스인 달 55/60, 가장 좋은 달 +44.6%(2025-04), 가장 나쁜 달 −6.0%(2022-12), 위험 대비 수익(샤프) 4.82. 펀딩비 제외는 +810%, −11.9%(고점 대비 −8.2%). 개정 전 v35는 같은 계산으로 +689%, −17.5%(−10.0%), 가장 나쁜 달 −7.2%, 샤프 3.76, v34는 +799%, −23.9%(−13.4%), 샤프 4.05, v33은 +811%, −29.8%(−14.4%)였습니다. 1배 · 복리 ON은 수익이 매우 커지지만 MDD 고점 대비 −11.4%(v35 −16.4%). 2배 · 복리 OFF는 +853%로 거의 같지만 롱② M4의 넓은 손절(10×ATR) 때문에 <b>강제청산 48건</b>, 3배는 +792% · 197건이라 권장하지 않습니다.',
					'계열별(5년 · 1배 · OFF · 펀딩비 포함): 숏① WS4 1,622건 +346%(v35 +322%) · 롱① M3 1,823건 +471%(v35 +348%) · 롱② M4 392건 +29%(v35 +16%) · 숏② P4 1,548건 +4%(승률 80.7%). 롱 2,215건 +500% · 숏 3,170건 +350%. 신호 · 청산은 v35와 같아 거래(종목 · 시각 · 진입가)는 같고 크기와 WS4 1/3 익절(1,108건)만 다릅니다. v34에서 M3는 쏠림 필터와 3종목 한도로 v33보다 344건 줄었지만 손절이 781 → 650건으로 줄어 수익은 오히려 늘었습니다.',
					'<b>청산 이유</b>(5년 · 1배 · OFF · 펀딩비 포함, 투자 금액 대비 합계 · WS4 1/3 익절은 그 거래에 포함): 롱① M3 — 목표가 익절 443건 +1,022%(v35 +1,152%) · ATR 손절 650건 −574%(v35 −826%) · 본전 손절 701건 +18%. 숏① WS4 — 목표가 익절 178건 +460%(v35 +551%) · 120시간 보유 청산 212건 +257%(v35 +368%) · 수익 잠금 457건 +136%(v35 +94%) · ATR 손절 336건 −280%(v35 −373%) · 조기 손절 436건 −233%(v35 −324%). 이긴 거래는 조금 작아졌지만 진 거래가 훨씬 작아져(평균 수익 거래 +0.84 → +0.74%, 평균 손실 거래 −0.71 → −0.53%) 손실이 이어져 쌓이는 깊이가 얕아졌습니다. WS4는 1/3 익절 덕분에 수익 잠금 청산이 +94 → +136%로 커졌습니다.',
					'<b>2020~2021년을 넣은 7년(참고)</b>: 2021-12 전에는 실제 펀딩비 자료가 없어 0.01%/8시간으로 가정했고, 공개 5분 통계도 없어 롱숏 비율 · 미결제약정 규칙 없이 계산했습니다(주문 흐름 · 현물 비중 · 1/3 익절은 적용). 7년 연속 +976%, MDD 투자 금액 대비 −16.9% · 고점 대비 −15.5%(2020-11-15 ~ 12-29), 가장 나쁜 달 2021-04 −8.0%. 연도별(새로 시작 아님, 이어서 계산): 2020 −7% · 2021 +135% · 2022 +161% · 2023 +171% · 2024 +116% · 2025 +214% · 2026 +187%. 개정 전 v35는 같은 기간 +768%, −22.6% · −22.4%(2020-03-20 ~ 2021-01-11), 가장 나쁜 달 −13.7%(2020 −20% · 2021 +101%), v34는 +902%, −29.8% · −28.9%(2020-11-07 ~ 12-29), 가장 나쁜 달 −17.8%, v33은 +887%, −47.8% · −41.7%(2021-02-10 ~ 08-29, 알트 대폭등장에서 롱① M3 손절이 몰림), 가장 나쁜 달 −24.1%였고, v32는 −55.2% · −50.2%, v31(P4 1.5%)은 −66.8% · −61.1%였습니다.',
				],
			},
			{
				title: '최적 조건을 찾은 과정 (과최적화 점검)',
				items: [
					'<b>데이터</b>: 바이낸스 공개 아카이브의 <b>상장폐지 종목 포함</b> 알트 659종목 1시간봉. 매시간 그 시점의 거래대금 순위를 다시 만들어 생존 편향을 없앴습니다.',
					'<b>평가 방법</b>: 5년을 한 번에 보지 않고 <b>각 해를 1,000 USDT로 새로 시작</b>해 따로 계산했습니다. 고른 기준은 "가장 나쁜 해의 수익(V1.2 대비)", "매년 MDD", "월별 고른 정도"입니다.',
					'<b>탐색</b>: 신호 조건 · 손절/수익 잠금 · 국면 필터 · 종목 순서 · 방향별 상한 · 한 봉 진입 수 · 재진입 대기 · 거래당 위험(1.2 ~ 2.5%)을 섞은 넓은 탐색 3,000가지와 그 전 단계 탐색 수백 가지. MDD를 매년 −20% 이내로 지키는 조합 중 이 안보다 고르게 좋은 것은 없었습니다.',
					'<b>흔들기 시험</b>: 이웃 값(급등 기준 · 윗꼬리 비율 · 거래량 배수 · 위험 %)을 바꿔도 대부분 가장 나쁜 해 +80% 이상, MDD −25% 이내. 수수료를 0.1%로 올려도 가장 나쁜 해 +88%. 낙폭이 커지면 쉬는 규칙 같은 추가 장치는 효과가 없어 넣지 않았습니다.',
					'<b>2026-12-23 개정(v32) 점검</b>: 실거래에서 P4가 작은 수익 여러 번 · 큰 손실 한 번인 것을 보고 ① P4 빼기 ② P4 손절·익절 바꾸기 ③ WS4·M3 추적 손절 · 익절 9/12×ATR ④ M3에 BTC 국면 필터 ⑤ P4 위험 1.0 / 0.75 / 0.5%를 5년(실제 펀딩비)과 2020~2021년에서 시험했습니다. P4를 빼면 5년 +663%로 줄고 위험 대비 수익(샤프 3.36 → 2.76)도 나빠졌고, 손절·익절 · 추적 손절 · 필터는 모두 더 나빴습니다. <b>P4 위험만 0.5%</b>로 줄인 안이 5년 성과를 거의 그대로 두고(샤프 3.34) 7년 MDD를 가장 많이 줄였습니다.',
					'<b>2026-12-26 개정(v33) 연구</b>: 실거래 거래 내역(이익은 작고 손실은 큼)을 보고 계열마다 보유 시간 · 청산 이유별 손익을 나눠 봤습니다. WS4 손실은 대부분 진입 뒤 6시간 안에 나고 72 ~ 120시간 보유한 거래는 승률 92%라, 문제는 "오래 들고 있어서"가 아니라 <b>처음부터 크게 불리해진 거래를 손절 2×ATR까지 버티는 것</b>이었습니다. M3는 수익 잠금 청산 905건이 평균 +0.16R로 작았습니다. 시간 청산 · 조기 손절(확인 시작 1 ~ 72봉 × 0 ~ −1.5×ATR) · 수익 잠금 시점/가격 · 계단식 잠금 · 일부 익절 · 진입 확인 · 펀딩비 청산/진입 거름 · BTC 국면별 조기 손절 · 계열 순서 · 재진입 대기를 거래 단위(자리 제한 없이 R) 500여 가지와 포트폴리오 300여 가지로 시험했고, 신호를 10%씩 다르게 뺀 9가지 경로에서 같은 비교를 해 <b>9번 모두 좋아진 안</b>을 골랐습니다. 2020 ~ 2021년(고르는 데 쓰지 않은 기간) · 미끄러짐 0.05/0.1% · 복리 ON · 2배에서도 모두 좋아졌고, 이웃 값(WS4 −0.5 ~ −1×ATR, M3 잠금 0 ~ 0.25×ATR)도 모두 좋아져 한 점에만 맞춘 값이 아닙니다. 쓰지 않은 것: WS4 잠금 늦추기(2022 · 2025년 나빠짐), M3 조기 손절(추세 롱은 눌림이 잦아 나빠짐), P4 빼기 · P4 시간 청산(MDD 커짐), 펀딩비로 진입 거르기(수익 줄어듦), M4 목표 바꾸기(수익 줄어듦).',
					'<b>2026-12-26 개정(v34) 연구 — MDD 줄이기</b>: v33의 큰 낙폭 구간을 계열별로 나눠 보니 대부분 롱① M3가 짧은 기간에 여러 종목에서 한꺼번에 진입해 줄줄이 손절된 때였습니다. 모든 M3 신호를 거래 단위로 보면 직전 24시간 감시 종목의 M3 신호가 0건이면 평균 +0.19R, 1 ~ 2건 +0.24R, 3 ~ 5건 +0.05R, 6 ~ 9건 · 10 ~ 19건은 −0.01R(2020 ~ 2021년 10건 이상 −0.21R)이었습니다. 낙폭이 커지면 쉬기 · 낙폭 중 크기 줄이기 · 연속 손실 뒤 쉬기 · 전체/계열별 위험 낮추기 · 롱/숏/계열별 동시 보유 한도 · 봉당 새 진입 1종목 · M3 쏠림 필터(12 ~ 48시간 × 3 ~ 16건, 쉬기 또는 절반 크기, 신호 수 또는 종목 수로 세기)를 포트폴리오로 시험하고, 신호를 10%씩 다르게 뺀 9가지 경로에서 v33과 짝 비교했습니다. 고른 안(<b>24시간 10건 이상이면 M3 쉬기 + M3 최대 3종목</b>)은 5년 MDD(투자 금액 대비)가 9번 중 8번 작아졌고(평균 −35.4 → −27.4%, 가장 나쁜 경로 −47.9 → −37.8%), 위험 대비 수익(샤프)은 9번 모두 좋아졌으며, 수익은 평균 +1.6%p로 같은 수준이었습니다. 2020 ~ 2021년에서는 9번 모두 수익(평균 +25%p)과 MDD가 좋아졌고, 미끄러짐 0.05%(5년 MDD −36.5 → −27.1%) · 수수료 0.07%(−31.0 → −24.2%) · 복리 ON(고점 대비 −26.9 → −21.6%)에서도 줄었습니다. 이웃 값(9 · 11 · 12건, M3 최대 4종목)도 모두 MDD가 줄어 한 점에만 맞춘 값이 아닙니다. 쓰지 않은 것: 낙폭 중 크기 줄이기 · 전체 위험 낮추기(MDD는 줄지만 수익이 9번 모두 줄어듦), 낙폭 쉬기 · 연속 손실 뒤 쉬기(수익이 줄고 MDD는 조금만 줄거나 오히려 커짐), M3 최대 3종목만(수익 −15%p), 6건 이상 쉬기(수익 −26%p).',
					'<b>2026-12-27 개정(v35) 연구 — MDD 20% 아래로</b>: v34의 실제 5년 MDD(투자 금액 대비 −23.9%)는 신호를 10%씩 다르게 뺀 9가지 경로 가운데 가장 좋은 값이었습니다(9가지 평균 −27.4%, 가장 나쁜 경로 −37.8%). 계열별 · 롱/숏 동시 보유 한도, 하루 손실 뒤 쉬기, 전체 쉬기, WS4 쏠림 필터는 효과가 없거나 나빴고, 낙폭이 일정 % 넘으면 한꺼번에 줄이는 규칙은 실제 5년에는 좋았지만 2020 ~ 2021년과 위험 대비 수익(샤프)이 나빠졌습니다. 거래당 위험만 낮추면 MDD와 수익이 같은 비율로 줄었습니다(1.1%: 5년 +614%, −18.6%). 그래서 <b>낙폭에 따라 크기를 직선으로 줄이는 규칙</b>과 <b>BTC 변동성 규칙</b>을 9가지 경로에서 v34와 짝 비교해 골랐습니다(낙폭 4 → 12% · 0.6배 + BTC 변동성 1.6배 → 0.5배). 9가지 경로 평균 MDD −27.4 → <b>−20.5%</b>, 가장 나쁜 경로 −37.8 → <b>−24.6%</b>이고, 같은 MDD가 되게 위험을 낮춘 안보다 수익이 약 12 ~ 20% 높았습니다. 낙폭 규칙의 이웃 값도 모두 9가지 경로 전부에서 v34보다 수익/MDD가 좋았고(2020 ~ 2021년은 5 ~ 9번), 미끄러짐 0.05% · 수수료 0.07%로 계산해도 수익/MDD가 5년 9번 모두 · 2020 ~ 2021년 9번 중 7번 v34보다 좋았습니다(위험 1.1%는 2번 · 0번). 복리 ON에서도 MDD가 줄었습니다(고점 대비 −21.6 → −16.4%). 대가: 5년 수익 −14%(+799 → +689%), 2020 ~ 2021년 수익 +104 → +81%, 샤프 4.05 → 3.76. <b>실제 5년 MDD −17.5%도 9가지 경로 평균(−20.5%)보다 좋게 나온 값</b>이라 앞으로 −20%를 넘는 낙폭도 생길 수 있습니다.',
					'<b>2026-12-27 개정(v36) 연구 — 수익은 지키고 MDD만</b>: v34 · v35의 일별 손익은 BTC와도, 계열끼리도 거의 상관이 없어 큰 낙폭은 "우연히 몰린 손실 묶음"이었고, 가격 · 거래량만으로 만든 크기 규칙은 고르는 데 쓰지 않은 기간(2020 ~ 2021년)에서 효과가 없었습니다. 그래서 가격에 없는 자료 — 선물 시장가 매수 비율(1시간봉에 들어 있음), 현물 대 선물 거래대금, 바이낸스 공개 5분 통계(미결제약정 · 전체 계정 롱숏 · 상위 트레이더 롱숏) — 를 신호마다 붙여 거래 단위와 포트폴리오로 시험했습니다. 고른 롱숏 규칙은 모두 "개미 쏠림의 반대편" 한 가설로 묶이고 경계도 자연값(롱숏 비율 1)이며, 2022 ~ 2023년만 보고 정한 경계로도 2024 ~ 2026년 수익 ÷ MDD가 39.7 → 45.0으로 좋아졌습니다. 신호를 10%씩 다르게 뺀 9가지 경로의 5년 MDD 평균은 v35 −20.5% → <b>−14.2%</b>, 미끄러짐 0.05%(+794% · −11.7%) · 수수료 0.07%(+830% · −12.0%) · 복리 ON(고점 대비 −11.4%)에서도 좋았습니다. 일별 손익을 10일 묶음으로 섞어 다시 뽑은 1년 MDD 중앙값은 v34 −17.6% → v36 −10.7%, 1년 안에 −20%를 넘을 확률은 28% → 1%입니다. 쓰지 않은 것: 진입 조건 완화(새 거래가 나쁨) · 2배 · 노출 상한 · 계열별 상한 · 자리 늘리기 · 시간대/요일 · 5분봉 특징(시장가 매수 비율과 겹침) · 보유 중 쏠림 청산(MDD 커짐) · BTC/ETH 시장 전체 롱숏 · 롱숏 24시간 변화(해마다 들쭉날쭉). 대가: 규칙이 9개 늘어 과최적화 위험이 v35보다 크고, 실거래는 매 정시 롱숏 통계를 받아야 합니다.',
					'<b>앞으로의 수익</b>: 계열과 조합은 5년 전체를 보고 골랐으므로 앞으로의 수익은 연구 수치보다 낮다고 보는 것이 맞습니다.',
				],
			},
			{
				title: '시뮬레이션 = 실거래 (일치 검증)',
				items: [
					'<b>연구 계산기 = 실거래 계산 코드</b>: 같은 데이터로 2022-09~12(149건), 2025-01~05(434건), 2026-06~10(569건) 모든 거래의 종목·시각·가격·손익·계열이 같았습니다. v34는 2026-09-10 ~ 11-20에서 봉마다 센 M3 쏠림 신호 수(1,752개 봉)와 거래 409건이 모두 같았습니다. v35는 같은 기간 봉마다 계산한 BTC 변동성 판정(1,729개 봉, 그중 높음 107개)과 거래 409건(복리 OFF · ON, 그 기간 낙폭 최대 17.5%)의 크기 · 손익이 모두 같았습니다. v36은 같은 기간 409건(1/3 익절 55건)과 2024-01-20 ~ 04-10 218건(1/3 익절 34건)의 신호 크기 배수 · 크기 · 손익이 복리 OFF · ON 모두 같았습니다.',
					'<b>시뮬레이터(이 앱) = 실거래 계산 코드</b>: 2026-09-10 ~ 11-20(M3 쏠림이 컸던 9월 말 ~ 10월 초 포함), 1·2·3·10배 · 복리 ON/OFF · 롱만 · 숏만 · 1/3/5/8종목 · 투자 금액 100/200/374 · 거래소 수량 단위 14가지에서 모든 거래(83~649건)의 진입·청산 시각, 가격, 수량, 손익, 청산 이유가 같았습니다(2026-12-27 개정 v35 · 낙폭 · BTC 변동성 크기 조절과 쏠림 필터 · M3 3종목 한도 포함). v36도 같은 14가지 설정에서 2026-09-10 ~ 11-20(83~649건)과 2024-01-20 ~ 04-10(57~279건) 두 기간 모두 같았습니다(신호 크기 배수 9가지 규칙 · WS4 1/3 익절 포함, 현물이 없거나 롱숏 비율 자료를 받지 못해 규칙을 건너뛴 종목 포함).',
					'<b>실거래 엔진 = 시뮬레이터</b>: 실거래 프로그램을 가상 거래소에 붙여 과거 봉을 한 시간씩 재생(거래소 손절·익절 발동, 수익 잠금 때 손절 주문 교체, WS4 1/3 익절 체결 뒤 남은 수량으로 목표가 주문 교체, 시간 청산, 같은 봉 재진입)한 결과가 거래 단위로 같았습니다(2026-12-27 개정 v36 뒤 다시: 2026-09-10 ~ 11-20 투자 금액 1,000 복리 OFF 407건 · ON 401건 · 200 OFF 335건 · 롱만 210건 · 숏만 372건 · 3종목 374 ON 265건 · 아주 작은 수량 단위(0.00000001) 406건, 재시작 전 v35로 판단한 봉을 섞은 전환 시험 410건 · 실행 중 투자 금액 1,000 → 1,500 · 복리 OFF → ON으로 바꾼 시험 409건 모두 같음(1/3 익절 거래 9가지 합계 459건) · 실거래가 봉마다 기록한 낙폭 · BTC 변동성 배수도 시뮬레이터 계산과 모든 봉에서 같고, 실거래가 기록한 신호 크기 배수로 계산해도 같음). 실거래 VS 시뮬레이션 비교는 실거래가 v33으로 처음 판단한 봉의 다음 봉 진입부터 조기 손절 · 본전 잠금을 쓰고, 그 전에 연 포지션은 실거래처럼 이전 규칙(조기 손절 없음 · M3 잠금 진입가 + 0.5×ATR)으로 계산합니다(P4 0.5% 전환도 같은 방식). M3 쏠림 필터 · M3 최대 3종목(v34)은 실거래가 v34로 처음 판단한 봉부터 쓰고, 쏠림 신호 수는 실거래가 봉마다 기록한 값을 그대로 씁니다. 진입 크기 조절(v35)은 실거래가 v35로 처음 판단한 봉부터 쓰고, 낙폭 · BTC 변동성 배수는 실거래가 봉마다 기록한 값을 그대로 씁니다. v36(위험 1.7% · 종목 상한 ×1.5 · 낙폭 6 → 16% · 신호 크기 배수 · WS4 1/3 익절)은 실거래가 v36으로 처음 판단한 봉부터 쓰고, 신호 크기 배수는 실거래가 기록한 값을 그대로 씁니다(그 전에 연 WS4는 1/3 익절 없이 마무리).',
				],
			},
			{ title: '결과를 볼 때 감안할 점', warn: true, items: [
				'<b>매달 플러스는 아닙니다</b>: 5년 중 5개월은 마이너스였고(펀딩비 포함, v35 10개월), 가장 나쁜 달은 투자 금액의 −6.0%(2022-12)였습니다.',
				'<b>잃는 중에는 작게 들어갑니다</b>: v36은 평가 자산이 최고값보다 투자 금액의 6% 넘게 줄면 새 진입을 줄어든 만큼 작게(16% 이상이면 0.3배), BTC가 평소보다 크게 움직이면(72시간 변동성이 30일 평균의 1.6배 초과) 절반으로 들어갑니다(둘 다면 0.15배). 그래서 깊은 낙폭에서는 회복이 느립니다. 5년 실제 MDD −11.9%는 신호를 다르게 뺀 9가지 경로 평균(−14.2%)보다 좋은 값이라 <b>−15%를 넘는 낙폭도 생길 수 있습니다</b>.',
				'<b>신호마다 크기가 크게 다릅니다</b>: v36부터 신호 크기 배수가 0.03배(M3 나쁜 조건 여럿)에서 1.5배(M3 거래대금 상위 7%)까지 달라, 같은 계열도 포지션 금액이 수십 배 차이 납니다. 작게 들어간 신호가 크게 오르면 거의 벌지 못하고, 1.5배 신호가 손절되면 투자 금액의 약 2.6%를 잃습니다. 롱숏 비율 · 미결제약정은 바이낸스가 5분마다 내는 공개 통계라 실거래는 매 정시 직후 그 값을 받아 쓰며, 받지 못하면 그 규칙만 건너뛰어 시뮬레이터와 크기가 달라질 수 있습니다(실행 로그 · LOG_SAVE에 남고, 실거래 VS 시뮬레이션 비교는 실거래가 쓴 배수를 그대로 씀).',
				'<b>쏠릴 때는 M3를 쉽니다</b>: v34부터 직전 24시간 감시 종목에서 M3 신호가 10건 이상 나왔으면 새 M3 신호가 와도 진입하지 않고, M3는 동시에 3종목까지만 듭니다. 알트가 한꺼번에 크게 오르는 때에는 M3가 한 건도 들어가지 않을 수 있고, 그중 더 크게 오른 종목을 놓치기도 합니다(5년 M3 거래 2,167 → 1,823건, 2024 ~ 2026년 수익은 v33보다 5 ~ 13%p 낮음). 그 대신 한꺼번에 들어가 줄줄이 손절되는 일이 줄어 MDD가 작아졌습니다.',
				'<b>승률이 낮아 보입니다</b>: v33부터 롱① M3는 2×ATR 오른 뒤 진입가로 돌아오면 본전 손절(수수료만큼 작은 손실)로 끝나고, 숏① WS4는 처음에 1×ATR 넘게 불리하면 바로 조기 손절합니다. 그래서 승률은 64 → 52%로 내려가지만 이긴 거래가 더 크고 진 거래가 더 작아 전체 수익은 늘었습니다. 조기 손절 뒤 가격이 다시 돌아오는 경우(급등이 한 번 더 튄 뒤 무너짐)도 있어 2022년 같은 약세장에서는 v32보다 조금 낮았습니다.',
				'<b>알트 대폭등장에서 약합니다</b>: 2021년(2~8월) 같은 알트 대폭등장에서는 롱① M3 손절이 몰립니다. v34 쏠림 필터 · v35 크기 조절 · v36 신호 크기로 7년 연구 MDD는 고점 대비 −42 → −16%(투자 금액 대비 −48 → −17%), 가장 나쁜 달은 −24.1 → −8.0%(2021-04)로 줄었고 2020년은 −7%였습니다(2021-12 전에는 롱숏 비율 자료가 없어 그 규칙 없이 계산한 값). 이 전략은 2022~2026년을 보고 골랐습니다. 잃어도 버틸 수 있는 금액만 넣으세요.',
				'<b>펀딩비</b>: 5년 연구는 실제 펀딩비를 넣은 값(+849%)과 뺀 값(+810%)이 비슷하지만 해마다 최대 29%p 달라졌습니다. 급등 알트 숏은 펀딩비를 내는 때가 많습니다. 시뮬레이터에서 "실제 펀딩비"를 골라 확인하세요.',
				'<b>종목 수</b>: 1~2종목은 자리가 모자라 신호를 많이 놓치고 결과가 흔들립니다. <b>5종목</b>을 권장합니다.',
				'<b>레버리지 · 복리</b>: 거래당 위험을 1.7%(P4 0.567%)로 고정하므로 레버리지를 올려도 수익이 거의 늘지 않고(2배 +853% vs 1배 +849%), 2배부터 롱② M4에서 강제청산이 생깁니다. 복리 ON은 MDD 고점 대비 −11.4%입니다. <b>1배 · 복리 OFF</b>를 권장합니다.',
				'<b>투자 금액</b>: 변동성이 큰 종목은 포지션이 작아지고, 잃는 중 · BTC 급변 · 신호 조건이 나쁠 때 더 작아집니다(0.03배까지). 거래소 최소 주문 금액(보통 5 USDT)에 못 미치면 그 신호는 건너뜁니다(그 봉에 다른 신호로 채우지 않음 · 시뮬레이터도 같음). 5년 연구(v36)에서 건너뛴 신호는 투자 금액 374 USDT 전체의 24%(롱① M3 24% · 롱② M4 51% · 숏② P4 32%) · 500 USDT 16% · 750 USDT 7% · 1,000 USDT 4%였고, 5년 수익 · MDD(투자 금액 대비)는 374 USDT +797% · −15.8% · 400 USDT +748% · −16.2% · 500 USDT +781% · −15.4% · 750 USDT +779% · −13.7% · 1,000 USDT +800% · −12.5%였습니다(최소 주문 금액만 반영한 계산 · v35는 400 USDT +602% · −22.9%, 1,000 USDT −17.5%). 건너뛰는 신호는 대부분 크기 배수가 작은(조건이 나쁜) 신호라 수익은 크게 줄지 않지만 MDD는 커집니다. <b>1,000 USDT 이상</b>(적어도 750 USDT)을 권장합니다.',
				'<b>급등 직후 숏</b>: 알트가 계속 폭등하면 손절가를 건너뛰어 손실이 1.7%(P4 0.567%) × 크기 배수보다 커질 수 있습니다(거래소 손절 주문은 시장가로 체결).',
			] },
		],
	},
	altTrend12: {
		title: '알트코인 급등락 추세추종 전략 V1.2',
		tagline: '바이낸스 USDT 무기한 선물 알트 · 1시간봉 전용 · 매시간 거래대금 1~50위 감시 · BTC 20일선 위면 롱 2종 / 아래면 숏 1종 · 거래량 급증 확인 · 최대 20종목(롱 12 · 숏 8) · 7년 매년 플러스',
		tags: [
			'다종목 포트폴리오',
			'1시간봉 전용',
			'롱 2종 + 숏 1종',
			'거래량 확인',
			'레버리지 1배 · 복리 OFF 권장',
			'상장폐지 종목 포함 7년 검증',
		],
		stats: [
			['7년 수익률 (1배·복리 OFF)', '+183%', 'positive'],
			['MDD', '−15.8%', 'negative'],
			['승률', '70.0%'],
			['거래 수', '월 약 47건'],
			['연도별 (2020~2026)', '+2 / +34 / +12 / +9 / +29 / +16 / +81%'],
			['플러스인 달', '58%'],
		],
		lead: 'V1.0과 V1.1은 2022~2026년에는 좋아 보였지만, <b>2020년부터 7년</b>으로 늘려 보니 V1.0은 MDD −85%, V1.1은 2020~2021년 알트 급등장에서 숏이 계속 털려 <b>원금을 모두 잃었습니다</b>(10종목 · 2배 · 복리 OFF). V1.2는 상장폐지 종목까지 포함한 <b>2020-01 ~ 2026-12 알트 659종목</b>의 1시간봉으로 롱·숏 계열을 따로 찾은 뒤 함께 돌려 고른 결과입니다. 20종목 · 1배 · 복리 OFF · 수수료 0.05% 기준 <b>+183%, 승률 70.0%, 월 47건, 7년 모두 플러스</b>입니다.',
		sections: [
			{
				title: 'V1.0 · V1.1 → V1.2: 무엇을 왜 바꿨나',
				items: [
					'<b>숏을 "급등 후 붕괴"로 교체</b>: V1.1의 "급락 추세 연장 숏"은 7년 전체로 보면 대부분 손실이었습니다(같은 계열 48개 변형 중 40개 손실). 대신 <b>12시간 안에 +20% 이상 급등했다가 직전 3봉 최저가를 깨는 알트를 숏</b>하고, 급등 전 가격 쪽으로 30% 되돌리면 바로 익절합니다. 승률 80.8%로 높고, BTC 하락기에만 해서 2021년 같은 급등장 손실을 피합니다.',
					'<b>롱은 V1.0 방식을 살리되 더 강한 신호만</b>: V1.0의 급등 추세 연장(M)을 +30% → <b>+50% 이상</b>으로 올리고 BTC 상승기에만 진입합니다. 여기에 <b>거래대금이 평소의 4배 이상 터진 급락 후 반등</b>(B2)을 더했습니다. 거래량 확인이 없는 급락 반등은 7년 평균 손실이었고, 4배 확인을 넣으면 승률 66%로 바뀌었습니다.',
					'<b>쏠림 방지</b>: 롱은 슬롯의 60%(20종목이면 12), 숏은 40%(8)까지만 보유하고, 한 시간에 새로 들어가는 종목은 최대 2개입니다. 비슷한 알트가 한꺼번에 무너질 때 손실이 몰리지 않게 하는 장치로, 최악의 달이 −40% → −15% 수준으로 줄었습니다.',
					'<b>수익은 길게 · 손실은 짧게</b>: 롱① 급등 추세는 상승폭만큼 더 오를 때까지 들고 가고(넓은 손절), 롱② 반등은 1.5×ATR 유리해지면 손절을 진입가 위로 옮겨 잠그며, 숏은 짧게(최대 48시간) 끊습니다.',
				],
			},
			{
				title: '전략 규칙',
				items: [
					'<b>감시 대상</b>: 매 정시 직전 24시간 거래대금 합 <b>1~50위</b> 알트(BTC·ETH 등 대형·스테이블 제외, 상장 168시간 미만 제외).',
					'<b>방향 판단</b>: 신호 봉 마감 시 BTCUSDT 선물 1시간봉 종가가 <b>최근 480봉(20일) 평균보다 크면 롱 신호만</b>, 아니면 <b>숏 신호만</b> 봅니다(V1.1과 같음). 이미 연 포지션은 방향이 바뀌어도 규칙대로 마무리합니다.',
					'<b>롱① M2 급등 추세 연장</b>: 종가가 48시간 전 종가보다 <b>+50% 이상</b>이고 종가로 <b>직전 48봉 최고가를 돌파</b>(신고가)하면 진입. 손절 <b>10×ATR</b>, 익절 = 진입가 + (진입가 − 48시간 전 종가)(상승폭만큼 더), 최대 <b>72시간</b>.',
					'<b>롱② B2 거래량 급락 반등</b>: 최근 24시간 최저가가 24시간 전 종가보다 <b>−15% 이상</b> 빠졌다가 종가로 <b>직전 6봉 최고가를 돌파</b>하고, 신호 봉 거래대금이 <b>직전 48봉 평균의 4배 이상</b>이면 진입. 손절 <b>3×ATR</b>, 익절 <b>3×ATR</b>, 1.5×ATR 유리해지면 손절을 <b>진입가 + 0.3×ATR</b>로 옮김(수익 잠금), 최대 <b>72시간</b>.',
					'<b>숏 P 급등 후 붕괴</b>: 최근 12시간 최고가가 12시간 전 종가보다 <b>+20% 이상</b>이고 종가가 <b>직전 3봉 최저가를 이탈</b>하면 진입. 손절 <b>3×ATR</b>, 익절 = 진입가에서 12시간 전 종가 쪽으로 <b>30% 되돌림</b>, 최대 <b>48시간</b>.',
					'<b>ATR</b> = 신호 봉까지 14개 1시간봉 True Range 단순 평균(진입 시 고정). <b>진입</b>: 신호 봉 마감 직후(다음 봉 시가) 시장가, 신호 강도(급등·급락 %) 큰 순. 같은 종목은 청산 후 24시간 재진입 대기.',
					'<b>자금</b>: 최대 <b>20종목</b>(화면에서 1~20 선택), 롱 최대 = 종목 수 × 0.6, 숏 최대 = 종목 수 × 0.4(각각 내림, 최소 1), 한 봉 새 진입 최대 2종목. 종목당 증거금 = 투자 금액(복리 ON이면 직전 평가 자산) ÷ 종목 수, 포지션 = 증거금 × 레버리지(격리 마진).',
				],
			},
			{
				title: '7년 결과 (2020-01 ~ 2026-12 · 20종목 · 수수료 0.05% · 펀딩비 제외)',
				paras: [
					'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">레버리지</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 OFF</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 ON</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">비고</th></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px"><b>1배 (권장)</b></td><td style="border:1px solid #d0d7de;padding:3px 8px">+183% (MDD −15.8%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">+411% (MDD −26.6%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">강제청산 0</td></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">2배</td><td style="border:1px solid #d0d7de;padding:3px 8px">+345% (MDD −25.9%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">+1,382% (MDD −44.5%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">강제청산 52건</td></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">3배</td><td style="border:1px solid #d0d7de;padding:3px 8px">+500% (MDD −41%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">+2,606% (MDD −62.7%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">강제청산 249건 · 사용 비권장</td></tr></table>',
					'계열별(1배·OFF): 롱① M2 1,114건 +101% (승률 44.7%) · 롱② B2 141건 +18% (승률 66.0%) · 숏 P 2,681건 +64% (승률 80.8%). M2는 승률이 낮지만 크게 버는 역할, P는 자주 조금씩 버는 역할이라 서로 다른 시기에 수익이 납니다.',
					'월별: 평균 +2.2% · 가장 좋은 달 +22.6% · 가장 나쁜 달 −15.2% · 플러스인 달 58%. 최장 신고점 회복 314일. 한 거래 최대 손실은 투자 금액의 −5.6%.',
					'<b>1배 · 복리 OFF 권장</b>: 2배부터는 롱① M2의 넓은 손절(10×ATR)이 강제청산가보다 멀어 손절 전에 강제청산되는 거래가 생깁니다. 20종목이면 종목당 금액이 작아지므로 <b>투자 금액 200 USDT 이상</b>(종목당 10 USDT 이상)을 권장합니다. 그보다 작으면 거래소 최소 주문 금액(보통 5 USDT) 때문에 건너뛰는 신호가 생깁니다.',
				],
			},
			{
				title: '최적 조건을 찾은 과정 (과최적화 점검)',
				items: [
					'<b>데이터</b>: 바이낸스 공개 아카이브에서 <b>상장폐지 종목까지 포함</b>한 알트 670종목의 2019-09 ~ 2026-12 1시간봉을 받아, 매시간 그 시점의 거래대금 순위를 다시 만들었습니다(생존 편향 없음).',
					'<b>1단계 (계열별)</b>: 롱 432개(급락 반등 B · 급등 추세 M × 기간 · 기준 · 돌파 봉 · 거래량 0/2/4배 · BTC 필터 · 청산 방식), 숏 432개(급락 추세 D · 급등 후 붕괴 P × 같은 범위)를 하나씩 7년 돌렸습니다.',
					'<b>2단계 (조합)</b>: 좋은 롱 5개 × 숏 4개를 실제로 함께 돌리며 슬롯 10/15/20/30 · 방향별 최대 보유 · 봉당 새 진입 제한을 바꿔 254가지를 비교했습니다. 기준은 승률 60% 이상 · 월 15건 이상 · 수익 곡선 직선도(R²) · 플러스 달 비율 · 최악의 달.',
					'<b>흔들기 시험</b>: 슬롯 15 / 20 / 30 → +245% / +183% / +121%(MDD −18% / −16% / −12%), 봉당 새 진입 1 / 2 / 3 → +192% / +183% / +181%로 모양이 거의 같습니다. 수수료 0.07% / 0.1% → +175% / +163%.',
				],
			},
			{
				title: '시뮬레이션 = 실거래 (일치 검증)',
				items: [
					'<b>연구 엔진 = 파이썬 기준 구현(alt2.py)</b>: 2025-01 ~ 06 전 종목(342개)에서 거래 364건 중 363건이 진입 봉·종목·손익까지 같고, 1건은 같은 신호 강도 순서 차이였습니다.',
					'<b>이 앱 = 파이썬 기준 구현</b>: 최근 90일 전 종목(405개)에서 20종목 1·2·3배 · 복리 ON/OFF · 수량 단위 · 롱만 / 숏만 · 5종목 / 1종목 · 10배(강제청산 195건) · 최대 투입 100 USDT 등 11가지 설정 모두 거래 단위까지 같았습니다.',
					'<b>실거래 프로그램 = 시뮬레이터</b>: 가상 거래소에서 실거래 엔진을 한 시간봉씩 재생해(마감 4초 뒤 판단 · 다음 봉 시가 진입 · 봉 안 경로로 손절/익절 발동) 같은 기간 시뮬레이터 거래와 비교했습니다. 20일 7가지 설정(20종목 복리 ON/OFF · 수량 단위 · 5종목 · 1종목 · 롱만 · 숏만)과 90일 2가지 설정(거래 456건, 수익 잠금 청산 포함)에서 종목 · 진입/청산 시각 · 가격 · 손익 · 보유 종목이 모두 같았습니다.',
				],
			},
			{
				title: '결과를 볼 때 감안할 점',
				warn: true,
				items: [
					'<b>모든 달이 플러스는 아님</b>: 7년 중 플러스인 달은 58%입니다. 수익은 한 해 안에서도 몇 달에 몰리고, 2020년(+2%)과 2023년(+9%)처럼 거의 제자리인 해도 있습니다. 최장 314일 동안 전고점을 넘지 못한 기간이 있었습니다.',
					'<b>최근이 가장 좋았음</b>: 2026년 +81%가 7년 수익의 큰 몫입니다. 앞으로도 같다는 보장은 없습니다.',
					'<b>펀딩비</b>: 위 7년 결과는 펀딩비를 넣지 않았습니다. 급등 알트를 숏하면 펀딩비를 내는 경우가 있어, 시뮬레이터에서 "실제 펀딩비"로 확인하세요.',
					'<b>이 앱의 데이터</b>: 시뮬레이터는 지금 상장된 선물만 받을 수 있어 상장폐지 종목이 빠집니다(위 7년 연구는 포함). BTC 1시간봉도 함께 받습니다.',
					'<b>동시 실행</b>: V1.0 · V1.1 · V1.2는 같은 알트를 고를 수 있어 실거래에서 동시에 하나만 실행할 수 있습니다.',
				],
			},
		],
	},
	altTrend11: {
		title: '알트코인 급등락 추세추종 전략 V1.1',
		tagline: '바이낸스 USDT 무기한 선물 알트 · 1시간봉 전용 · 매시간 거래대금 1~50위 감시 · BTC 20일선 위면 롱 / 아래면 숏 · 최대 10종목 동시 보유 · 손실은 빨리 끊고(수익 잠금) 수익은 길게',
		tags: [
			'다종목 포트폴리오',
			'1시간봉 전용',
			'BTC 20일선으로 롱·숏 전환',
			'수익 잠금 손절',
			'레버리지 1배 · 복리 OFF 권장',
			'상장폐지 종목 포함 3년 검증',
		],
		stats: [
			['3년 수익률 (1배·복리 OFF)', '+1,038%', 'positive'],
			['MDD', '−23%', 'negative'],
			['승률', '68.6%'],
			['거래 수', '월 약 150건'],
			['연도별 (펀딩비 제외)', '+137% / +224% / +434%'],
			['최근 90일만 (1배)', '+0.2%'],
		],
		lead: 'V1.0은 최근 1년은 좋았지만 2년 이상으로 보면 원금 대부분을 잃었습니다(3년·5종목 MDD −95.6%, 2년째 1년만 −85%). 원인은 <b>손절이 너무 넓고(5~10×ATR) 하락장에서도 롱만 했기 때문</b>입니다. V1.1은 상장폐지된 종목까지 포함한 <b>최근 3년(2023-12 ~ 2026-12), 알트 640종목</b>의 1시간봉으로 원점에서 다시 찾았습니다. 투자 금액 대비 10종목 · 1배 · 복리 OFF · 수수료 0.05% 기준 <b>+791%(펀딩비 제외) / +1,038%(실제 펀딩비)</b>, 승률 68.6%, 월 약 150건입니다.',
		sections: [
			{
				title: 'V1.0 → V1.1: 무엇을 왜 바꿨나',
				items: [
					'<b>숏 추가 (BTC 하락기)</b>: 알트는 하락장에서 대부분 같이 떨어지고 상승장에서는 골라서 오릅니다. 그래서 BTC가 20일 평균 아래일 때는 <b>급락 후 추가 이탈을 숏</b>으로 따라가게 했습니다. 숏만 따로 돌려도 3년 +216%(승률 72.4%, 연도별 +42% / +96% / +84%)로 매년 수익이었고, 롱과 합치면 롱만 할 때(+382~494%)보다 크게 좋아져 넣었습니다.',
					'<b>롱은 BTC 상승기에만</b>: BTC가 20일 평균 위일 때만 롱을 잡습니다. 이 필터 하나로 V1.0의 하락장 대손실이 대부분 사라졌습니다.',
					'<b>손절을 빠르게</b>: 롱 손절 10×ATR → <b>3×ATR</b>. 그리고 1.5×ATR 이상 유리해지면 손절을 <b>진입가 ± 0.3×ATR(작은 이익 확보)</b>로 옮깁니다(수익 잠금). 승률이 47% → 68.6%로 올랐습니다.',
					'<b>수익은 길게</b>: 롱은 익절 주문 없이 최대 168시간(7일) 보유합니다. 추적 손절도 시험했지만 큰 추세를 일찍 끊어 3년 +141%로 오히려 나빴습니다.',
				],
			},
			{
				title: '전략 규칙',
				items: [
					'<b>감시 대상</b>: V1.0과 같음 — 매 정시 직전 24시간 거래대금 합 <b>1~50위</b> 알트(BTC·ETH 등 대형·스테이블 제외, 상장 168시간 미만 제외).',
					'<b>방향 판단</b>: 신호 봉 마감 시 BTCUSDT 선물 1시간봉 종가가 <b>최근 480봉(20일) 종가 평균보다 크면 롱만</b>, 아니면 <b>숏만</b> 진입합니다. 480봉 중 빠진 봉이 있으면 그 시간은 진입하지 않습니다. 이미 연 포지션은 방향이 바뀌어도 규칙대로 마무리합니다.',
					'<b>U 급등 추세 (롱)</b>: 종가가 48시간 전 종가보다 <b>+30% 이상</b>이고 종가로 <b>직전 6봉 최고가를 돌파</b>하면 진입. 손절 <b>3×ATR</b>, 익절 없음, 최대 <b>168시간</b> 보유.',
					'<b>D 급락 추세 (숏)</b>: 종가가 48시간 전 종가보다 <b>−10% 이하</b>이고 종가로 <b>직전 6봉 최저가를 이탈</b>하면 진입. 손절 <b>4×ATR</b>, 익절 <b>3×ATR</b>, 최대 <b>72시간</b> 보유.',
					'<b>수익 잠금</b>: 봉 마감마다 진입 후 최고가(숏은 최저가)를 갱신해, 진입가에서 <b>1.5×ATR</b> 이상 유리해졌으면 손절을 <b>진입가 + 0.3×ATR(숏은 − 0.3×ATR)</b>로 한 번 옮깁니다(더 나을 때만, 다음 봉부터 적용). 이후 손절 체결은 "수익 잠금 청산"으로 표시됩니다. 봉 마감가가 이미 새 손절가를 지났으면 거래소가 손절 주문을 받지 않으므로 <b>봉 마감 직후 시장가로 청산</b>(시뮬레이터: 다음 봉 시가)하고, 비운 자리는 그 봉의 새 진입에 바로 씁니다.',
					'<b>ATR</b> = 신호 봉까지 14개 1시간봉 True Range 단순 평균(진입 시 고정).',
					'<b>진입</b>: 신호 봉 마감 직후(다음 봉 시가) 시장가. 신호가 빈 자리보다 많으면 <b>움직임 크기(48시간 등락률 절댓값)가 큰 순</b>. 같은 종목은 청산 후 24시간 재진입 대기.',
					'<b>자금</b>: 최대 <b>10종목</b>(화면에서 1~20 선택 가능), 종목당 증거금 = 투자 금액(복리 ON이면 직전 평가 자산) ÷ 종목 수, 포지션 = 증거금 × 레버리지(격리 마진).',
					'<b>LONG / SHORT 설정</b>: 둘 다 켜면 위 규칙 그대로. 한쪽을 끄면 그 방향 시기에는 쉽니다.',
				],
			},
			{
				title: '3년 결과 (10종목 · 수수료 0.05%)',
				paras: [
					'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">레버리지</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 OFF</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">복리 ON</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">비고</th></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px"><b>1배 (권장)</b></td><td style="border:1px solid #d0d7de;padding:3px 8px">+791% (MDD −25.7%) · 실제 펀딩비 +1,038%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+3,090% (MDD −75%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">강제청산 0</td></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">2배</td><td style="border:1px solid #d0d7de;padding:3px 8px">+1,555% (MDD −30%) · 펀딩비 포함 +2,029%</td><td style="border:1px solid #d0d7de;padding:3px 8px">+2,976% (MDD −93%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">강제청산 24건</td></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">3배</td><td style="border:1px solid #d0d7de;padding:3px 8px">+2,174% (MDD −36%)</td><td style="border:1px solid #d0d7de;padding:3px 8px">−77%</td><td style="border:1px solid #d0d7de;padding:3px 8px">강제청산 105건</td></tr>'
					+ '<tr><td style="border:1px solid #d0d7de;padding:3px 8px">5배</td><td style="border:1px solid #d0d7de;padding:3px 8px">+3,864%</td><td style="border:1px solid #d0d7de;padding:3px 8px">−100%</td><td style="border:1px solid #d0d7de;padding:3px 8px">사용 금지</td></tr></table>',
					'1배 행과 2배 펀딩비 포함 값은 최종 규칙으로 다시 잰 값이고, 나머지 칸(2배 펀딩비 제외 · 3배 · 5배 · 복리 ON)은 "수익 잠금 즉시 청산" 순서를 맞추기 전에 잰 값입니다(다시 잰 칸의 차이는 약 2%). 펀딩비는 롱이 받고 숏이 내는 경우가 많아(급등 알트는 펀딩비가 크게 플러스) 실제 펀딩비를 넣으면 결과가 오히려 좋아졌습니다. 동시 보유 5종목 +1,508% · 15종목 +527% · 20종목 +407%(1배·OFF·펀딩비 제외)였지만, 5종목은 한 종목 손실이 커서 요청하신 10종목을 기본으로 했습니다.',
					'<b>1배 · 복리 OFF 권장</b>: 3년 전체로는 레버리지·복리가 높을수록 커 보이지만, <b>시작 시점이 나쁘면</b> 크게 잃습니다(아래 "감안할 점"). 복리 ON은 수익이 몰린 분기 뒤 큰 금액으로 손실 구간을 맞아 MDD가 크게 늘었습니다.',
				],
			},
			{
				title: '최적 조건을 찾은 과정 (과최적화 점검)',
				items: [
					'<b>데이터</b>: 바이낸스 공개 아카이브(data.binance.vision)에서 <b>상장폐지 종목까지 포함</b>한 알트 670종목의 1시간봉과 실제 펀딩비를 받아, 매시간 그 시점의 거래대금 순위를 다시 만들었습니다(생존 편향 없음).',
					'<b>탐색</b>: 롱·숏 신호 모양(급등·급락 후 돌파 · 반등·되돌림), 기간(24~96봉), 기준(±10~40%), 손절(1.5~10×ATR), 익절(없음·1~6×ATR), 보유(24~216시간), 수익 잠금(없음·1~3×ATR / 0~1×ATR), BTC 필터(없음·10~40일선)를 단계적으로 수천 가지 조합으로 돌렸습니다.',
					'<b>조건</b>: 승률 60% 이상 · 월 30건 이상 · 동시 10종목. 최종 근처 192개 조합이 <b>모두</b> 조건을 만족했고 최저 +417%, 중앙값 +586%, 최저 승률 62.7%였습니다(한 점만 좋은 값이 아님).',
					'<b>흔들기 시험</b>: 시작일 0~55일 늦게 → +799 ~ +809% · 슬리피지 0.05% / 0.1% → +779% / +714% · 수수료 0.04~0.07% → +787 ~ +819% · 롱 보유 120~216시간 → +602 ~ +733%(168시간이 봉우리).',
				],
			},
			{
				title: '시뮬레이션 = 실거래 (일치 검증)',
				items: [
					'<b>시뮬레이터(이 앱) = 파이썬 기준 구현</b>: 같은 90일 데이터(405종목)로 10종목 1·2배 복리 OFF, 3배 복리 ON, 5종목, 롱만, 숏만, 10배(강제청산 204건) 등 9가지를 돌려 <b>모든 거래의 진입·청산 시각, 가격, 수량, 손익, 청산 사유가 완전히 같음</b>.',
					'<b>연구 엔진 = 파이썬 기준 구현</b>: 4개월 전 종목에서 거래 517건과 최종 자산이 같음.',
					'<b>실거래 엔진 = 시뮬레이터</b>: 실거래 프로그램을 가상 거래소에 붙여 30일을 한 시간씩 재생(봉 마감 4초 뒤 판단, 다음 봉 시가 체결, 거래소 손절·익절 발동, 수익 잠금 시 손절 주문 교체)해 시뮬레이터와 거래 단위로 비교 → 롱·숏 10종목 복리 ON/OFF · 5종목 · 롱만 · 숏만 5가지 설정에서 <b>거래 544건과 보유 종목이 진입·청산 시각, 가격, 수량, 손익, 사유까지 모두 같음</b>.',
					'<b>비교 기능</b>: 실거래가 매시간 남긴 후보와 BTC 방향으로 실거래 VS 시뮬레이션 화면이 같은 규칙을 다시 돌려 종목·진입 봉 기준으로 맞춥니다.',
				],
			},
			{
				title: '결과를 볼 때 감안할 점',
				warn: true,
				items: [
					'<b>수익이 특정 시기에 몰림</b>: 2025-09 분기 +221%, 2026-03 분기 +315%가 대부분이고, 2025-06 분기는 −57.5%였습니다. 몇 달씩 제자리이거나 손실인 기간이 있습니다.',
					'<b>최근 90일만 새로 시작하면</b>: 1배 +0.2%(MDD −41%, 실제 펀딩비), <b>2배는 강제청산 7건 · MDD −70%</b>(끝에는 +0.1%로 회복)였습니다. 규칙을 조금만 바꿔도 2배의 이 90일 결과가 −93%까지 달라질 만큼 시작 시점과 경로에 민감합니다. 3년 합계가 좋아도 몇 달 동안 제자리이거나 크게 흔들릴 수 있습니다.',
					'<b>최악의 한 거래</b>: 급락·급등으로 손절가를 건너뛰어 종목 몫의 −94%를 잃은 거래가 있었습니다(1배 · 10종목이면 투자 금액의 약 −9.4%).',
					'<b>BTC 방향 전환기</b>: 20일선 근처에서 BTC가 오르내리면 롱·숏이 번갈아 손절될 수 있습니다.',
					'<b>이 앱의 데이터</b>: 시뮬레이터는 지금 상장된 선물만 받을 수 있어 상장폐지 종목이 빠집니다(위 3년 연구는 포함). 첫 실행은 BTC 1시간봉을 함께 받아 V1.0보다 조금 더 걸립니다.',
					'<b>동시 실행</b>: V1.0과 V1.1은 같은 알트를 고를 수 있어 실거래에서 동시에 하나만 실행할 수 있습니다.',
				],
			},
		],
	},
	altTrend: {
		title: '알트코인 급등락 추세추종 전략 V1.0',
		tagline: '바이낸스 USDT 무기한 선물 알트 · 1시간봉 전용 · 매시간 거래대금 1~50위 감시 · 롱 전용 · 최대 동시 보유 종목 수 선택(기본 5) · 종목당 증거금 = 투자 금액(복리 ON이면 평가 자산) ÷ 종목 수',
		tags: [
			'다종목 포트폴리오',
			'1시간봉 전용',
			'롱 전용 (B 반등 돌파 · M 추세 연장)',
			'레버리지 2배 권장',
			'실제 펀딩비 반영',
			'실거래와 거래 단위 일치 검증',
		],
		stats: [
			[
				'1년 수익률 (2배·복리 OFF)',
				'+454.4%',
				'positive',
			],
			[
				'MDD',
				'−20.9%',
				'negative',
			],
			[
				'승률',
				'50.1%',
			],
			[
				'거래 수',
				'1,909건',
			],
			[
				'앞 70% / 뒤 30%',
				'+266.6% / +185.1%',
			],
			[
				'2배·복리 ON',
				'+3,343%',
				'positive',
			],
		],
		lead: '최근 1년(2025-12-14 ~ 2026-12-14), 바이낸스 선물 알트 492종목의 1시간봉과 실제 펀딩비로 매시간 그 시점의 거래대금 순위를 재구성해 검증했습니다. 투자 금액 $1,000, 레버리지 2배, 수수료 0.05% 기준 <b>복리 OFF +454.4% (MDD −20.9%)</b>, <b>복리 ON +3,343% (MDD −60.8%)</b>입니다. 1세대(숏 위주)는 같은 조건에서 +152%였습니다.',
		sections: [
			{
				title: '1세대 → 2세대: 무엇을 왜 바꿨나',
				paras: [
					'1세대는 "급등한 알트가 꺾이면 숏"이 핵심인 숏 위주 전략이었습니다. 이번에는 숏 위주라는 전제를 버리고 <b>원점에서</b> 다시 검토했습니다. 같은 데이터로 롱·숏 4가지 신호를 각각 따로 검증하고(아래 표), 신호 조합 · 동시 보유 수 · 레버리지 · 봉 간격을 모두 다시 골랐습니다.',
					'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">후보 신호 (1년 · 독립 거래)</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">거래당 평균</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">분기 수익</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">판단</th></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">B 급락 후 반등 돌파 (롱)</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+3.0%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">5/5</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right"><b>채택</b></td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">M 급등 추세 연장 (롱)</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+2.0% (중앙값 −2.6%, 큰 수익이 평균을 끌어올림)</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">4/5</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right"><b>채택</b></td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">P 급등 후 하락 전환 (숏 · 1세대 핵심)</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+0.9%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">5/5</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">레버리지를 올리면 숏 스퀴즈로 오히려 감소 → 제외</td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">D 급락 지속 (숏)</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+0.45%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">4/5</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">포트폴리오에서 −96% → 제외</td></tr></table>',
					'결론: 1년 동안 알트는 분기마다 평균적으로 내려갔지만, <b>큰 움직임 뒤에 나오는 돌파를 그 방향으로 따라가는 롱</b>이 거래당 기대값이 가장 컸습니다. 롱은 급등·급락 코인에서 펀딩비를 오히려 <b>받는</b> 쪽이라(1년 순수령, 결과에 반영) 숏의 펀딩비 부담도 사라졌습니다. 숏 신호(P)는 1배에서는 수익이지만 레버리지를 올리면 숏 스퀴즈 강제청산으로 수익이 줄고, 롱 신호와 섞으면 자리만 차지해 전체 수익을 낮췄습니다.',
					'또 1세대는 <b>실거래 VS 시뮬레이션 비교가 0건 일치</b>였습니다. 원인은 비교 기능이 알트 전략을 아예 시뮬레이션하지 않았기 때문입니다(전 거래가 "실거래만"으로 표시). 2세대는 시뮬레이터 · 실거래 엔진 · 비교 기능이 같은 계산식을 쓰도록 다시 만들고, 실거래가 매시간 순위를 매긴 후보 종목을 기록해 비교 때 그대로 씁니다.',
				],
			},
			{
				title: '전략 규칙',
				items: [
					'<b>감시 대상</b>: 매 정시 직전 24시간(마감된 1시간봉 24개) 거래대금 합 <b>1~50위</b> 알트. BTC·ETH·BNB·SOL·XRP·TRX·스테이블코인·금은 등 제외, <b>상장 후 168시간(7일) 미만 제외</b>(바이낸스 상장일 기준).',
					'<b>B 급락 후 반등 돌파 (롱)</b>: 24시간 전 종가 대비 최근 24시간 최저가가 <b>−20% 이하</b>로 급락한 종목이, 종가로 <b>직전 6봉 최고가를 돌파</b>하면 진입. 손절 <b>5×ATR</b> · 익절 = 진입가에서 24시간 전 종가까지 거리의 <b>75%를 회복</b>한 가격 · 최대 <b>72시간</b> 보유.',
					'<b>M 급등 추세 연장 (롱)</b>: 종가가 48시간 전 종가보다 <b>+30% 이상</b> 오른 종목이, 종가로 <b>직전 48봉 최고가를 돌파(신고가)</b>하면 진입. 손절 <b>10×ATR</b>(넓게 — 급등주는 흔들림이 커서 좁은 손절은 자주 털림) · 익절 = 진입가 + (진입가 − 48시간 전 종가) × 1, 즉 <b>지금까지 오른 만큼 한 번 더</b> · 최대 <b>72시간</b> 보유.',
					'<b>ATR</b> = 최근 14개 1시간봉 True Range의 단순 평균. 불러온 캔들 길이와 상관없이 같은 값이 나와 시뮬레이션과 실거래가 같습니다.',
					'<b>진입</b>: 신호 봉 마감 직후(다음 봉 시가) 시장가. 신호가 빈 자리보다 많으면 <b>신호 강도(급락폭 % 또는 상승폭 %)가 큰 순</b> — 같으면 종목명 역순, B 먼저. 이미 보유 중인 종목은 건너뜁니다.',
					'<b>청산</b>: 거래소 손절(STOP_MARKET)·익절(TAKE_PROFIT_MARKET) 주문이 봉 안에서 체결, 최대 보유 시간이 되면 봉 마감 종가 시장가. 같은 봉에서 손절과 익절이 모두 닿으면 손절로 봅니다(보수적).',
					'<b>자금</b>: 동시 보유 최대 <b>N종목</b>(화면에서 선택 · 기본 5 · 연구 기준 20), 종목당 증거금 = (복리 OFF: 투자 금액 / 복리 ON: 직전 봉 마감 평가 자산) ÷ N, 포지션 = 증거금 × 레버리지 (격리 마진). 수량은 거래소 시장가 수량 단위로 내리고, 최소 주문 금액 미만이면 진입하지 않습니다. 사용 가능 잔고 안에서만 진입합니다.',
					'<b>재진입 대기</b>: 같은 종목은 청산한 봉부터 24시간 동안 다시 들어가지 않습니다.',
				],
			},
			{
				title: '종목 선택 · 주문 예시',
				items: [
					'<b>B 예시</b>: 15:00 봉 마감 시 거래대금 12위 XYZ — 24시간 전 종가 1.000, 그 뒤 최저가 0.750(−25%), 지금 종가 0.860이 직전 6봉 최고가 0.850을 돌파 → 신호 강도 25.0. 16:00 시가 0.861에 롱, ATR 0.020이면 손절 0.861 − 5×0.020 = <b>0.761</b>, 익절 0.861 + 0.75×(1.000 − 0.861) = <b>0.965</b>, 늦어도 3일 뒤(72시간) 종가에 청산.',
					'<b>M 예시</b>: 같은 시각 거래대금 5위 ABC — 48시간 전 종가 2.00, 지금 종가 2.80(+40%)으로 48봉 신고가 → 신호 강도 40.0. 시가 2.81에 롱, ATR 0.06이면 손절 2.81 − 10×0.06 = <b>2.21</b>, 익절 2.81 + (2.81 − 2.00) = <b>3.62</b>.',
					'<b>순서</b>: 빈 자리가 1개뿐이면 신호 강도 40.0인 ABC가 먼저 들어가고 XYZ는 건너뜁니다(다음 봉에 다시 신호가 나야 진입).',
					'<b>수량 예시</b>: 투자 금액 $100 · 2배 · 복리 OFF · <b>5종목(기본)</b> → 종목당 증거금 $20, 포지션 $40 (5종목 모두 차면 총 포지션 $200). 20종목이면 종목당 증거금 $5, 포지션 $10. 복리 ON이면 그때 평가 자산을 종목 수로 나눕니다. 수량은 거래소 수량 단위로 내립니다(예: 포지션 $10.19 · 가격 3.4263 · 단위 1개 → 2개).',
					'<b>최소 금액</b>: 바이낸스 최소 주문 금액(대부분 5 USDT) 때문에 종목당 포지션이 5 USDT 미만이면 진입하지 못합니다. 투자 금액 $100·2배면 종목당 $10로 가능하지만, 1배라면 $200 이상을 권장합니다.',
				],
			},
			{
				title: '레버리지 · 복리별 1년 결과 (수수료 0.05% · 실제 펀딩비)',
				paras: [
					'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">레버리지 · 복리</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">1년 수익률</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">MDD</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">앞 70% / 뒤 30%</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">강제청산</th></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">1배 · OFF</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+225.3%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">−16.9%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+130.6% / +93.5%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">0건</td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right"><b>2배 · OFF (권장)</b></td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right"><b>+454.4%</b></td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right"><b>−20.9%</b></td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+266.6% / +185.1%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">37건</td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">3배 · OFF</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+600.4%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">−20.5%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+388.9% / +212.8%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">224건</td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">1배 · ON</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+626.8%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">−36.6%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+210.6% / +131.5%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">0건</td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right"><b>2배 · ON</b></td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right"><b>+3,343%</b></td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right"><b>−60.8%</b></td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+646.7% / +351.9%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">37건</td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">3배 · ON</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+4,503%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">−73.4%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+1,044% / +313.4%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">224건</td></tr></table>',
					'복리 OFF 2배 분기별 손익(투자 금액 대비): <b>+204% / +55% / +24% / +171%</b> — 4개 분기 모두 수익. 신호별로는 M 1,278건(승률 47%) +302%, B 631건(승률 57%) +153%.',
					'수수료를 0.06%로 올리면 +3,216%(2배·복리 ON), 슬리피지까지 감안해 0.1%로 올려도 +2,751%로 크게 줄지 않습니다.',
					'<b>레버리지 2배 권장</b>: 3배는 이 1년 결과로는 더 높지만, 시작일·파라미터를 흔든 강건성 시험(아래)에서 중앙값이 2배보다 낮았습니다(+242% vs +684%). 손절(5~10×ATR)이 넓어 3배부터는 강제청산이 손절보다 먼저 오는 경우가 많습니다(224건).',
				],
			},
			{
				title: '최대 동시 보유 종목 수별 1년 결과 (수익률 · 괄호는 MDD)',
				warn: true,
				paras: [
					'종목 수는 화면에서 1~20개 중 고를 수 있습니다(기본 5개). 같은 1년 데이터 · 같은 규칙 · 투자 금액 $1,000 · 수수료 0.05% · 실제 펀딩비로 종목 수만 바꿔 돌린 결과입니다.',
					'<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">최대 동시 보유</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">1배 · 복리 OFF</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">2배 · 복리 OFF</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">2배 · 복리 ON</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">3배 · 복리 OFF</th></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px">3종목</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+220.0%</span> (−46.4%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#c62828">−100%</span> (−100%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#c62828">−96.2%</span> (−99.9%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+798.2%</span> (−86.1%)</td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px"><b>5종목 (기본)</b></td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+285.6%</span> (−52.9%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+351.0%</span> (−46.2%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#c62828">−85.8%</span> (−99.2%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+443.9%</span> (−77.7%)</td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px">10종목</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+256.2%</span> (−25.4%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+582.6%</span> (−29.0%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+2,334%</span> (−87.7%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+1,173.2%</span> (−27.4%)</td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px">20종목 (연구 기준)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+225.3%</span> (−16.9%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+454.4%</span> (−20.9%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+3,343%</span> (−60.8%)</td><td style="border:1px solid #d0d7de;padding:3px 8px"><span style="color:#1a7f37">+600.4%</span> (−20.5%)</td></tr></table>',
					'<b>종목 수를 줄이면 한 종목에 들어가는 돈이 커져</b>(5종목이면 투자 금액의 1/5, 20종목이면 1/20) 손절 몇 번에 자산이 크게 흔들립니다. 5종목은 2배 · 복리 OFF가 +351%였지만 MDD −46%로 20종목(−21%)의 두 배를 넘고, 뒤 30% 구간은 +31%에 그쳤습니다. <b>5종목 · 복리 ON은 2배에서 −86%(MDD −99%)</b>, 3종목 · 2배는 원금을 모두 잃었습니다.',
					'<b>권장</b>: 5종목이면 <b>레버리지 2배 이하 · 복리 OFF</b>. 연구에서 가장 안정적이었던 설정은 20종목 · 2배 · 복리 OFF(MDD −21%)이고, 10종목 · 2배 · 복리 OFF(+583%, MDD −29%)도 무난했습니다. 종목 수가 많을수록 종목당 금액이 작아지므로 바이낸스 최소 주문 금액(대부분 5 USDT)을 넘는지도 확인하세요(예: 투자 금액 $100 · 2배 · 20종목 → 종목당 $10).',
				],
			},
			{
				title: '이 설정을 고른 과정 (과최적화 점검)',
				items: [
					'<b>독립 거래 평가</b>: 처음에는 포트폴리오 수익률로 파라미터를 찾았지만, 이웃한 값끼리 +362% ↔ −67%로 튀는 운(경로 의존성)이 커서 버렸습니다. 대신 신호마다 모든 거래를 독립적으로 모아 거래당 평균 · 분기별 일관성 · 앞 70%/뒤 30%를 봤습니다.',
					'<b>강건성 시험</b>: 최종 설정(20종목 · 2배)을 시작일 4가지(0·9·18·27일 늦게) × 파라미터 이웃 7가지(B 급락 기준 15~25%, 손절 4~6 ATR, 익절 50~100%, 돌파 4~9봉 / M 상승 기준 25~40%, 신고가 24~48봉, 익절 0.75~1.5배)로 28번 돌렸더니 <b>28번 모두 수익</b>, 중앙값 <b>+684%</b>, 최저 <b>+131%</b>, 검증 구간(뒤 30%)도 <b>모두 수익</b>(중앙값 +215%)이었습니다.',
					'<b>동시 보유 수</b>: 12종목 +291% · 16종목 +798% · <b>20종목 +635%</b> · 24종목 +471% · 30종목 +357% (중앙값). 16종목이 가장 높지만 12종목에서 급락하는 경계에 있어, 양쪽 이웃이 모두 좋은 20종목을 골랐습니다.',
					'<b>봉 간격</b>: 1시간봉에 고정하지 않고 30분·1시간·4시간봉을 같은 방식으로 시험했습니다.<table style="border-collapse:collapse;margin:6px 0 10px;font-size:13px"><tr><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">봉 간격</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">수익률 중앙값</th><th style="border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7">검증 구간 중앙값</th></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">30분봉</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+179%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">+48%</td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right"><b>1시간봉</b></td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right"><b>+562% ~ +790%</b></td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right"><b>+132% ~ +219%</b></td></tr><tr><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">4시간봉</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">−19% ~ +22%</td><td style="border:1px solid #d0d7de;padding:3px 8px;text-align:right">−19% ~ −4%</td></tr></table>1시간봉이 확실히 가장 좋았습니다.',
					'<b>기타</b>: 감시 순위 30위/80위/120위로 바꿔도 비슷(+800% 안팎), 재진입 대기 12시간/48시간, 보유 48시간/120시간도 모두 수익이었습니다.',
				],
			},
			{
				title: '시뮬레이션 = 실거래 (일치 검증)',
				items: [
					'<b>시뮬레이터(이 앱) = 파이썬 기준 구현</b>: 같은 45일 데이터(285종목)로 레버리지 1·2·3·5배, 복리 ON/OFF를 돌려 <b>거래 995건이 진입·청산 시각, 가격, 수량, 손익, 강제청산까지 완전히 같음</b>.',
					'<b>실거래 엔진 = 시뮬레이터</b>: 실거래 프로그램을 가상 거래소에 붙여 45일을 한 시간씩 재생(봉 마감 4초 뒤 판단, 다음 봉 시가 체결, 거래소 손절·익절 주문 발동) → <b>거래 234건 + 보유 9종목이 시뮬레이터와 완전히 같음</b>.',
					'<b>비교 기능</b>: 실거래가 매시간 순위를 매긴 후보 120종목을 LOG_SAVE에 남기고, 실거래 VS 시뮬레이션 화면이 그 후보로 시뮬레이션해 종목 · 진입 봉 기준으로 맞춥니다(재생 시험 119건 전부 "일치", 자산 차이 0).',
					'실거래와 시뮬레이션이 달라지는 경우는 체결가 차이(시장가 슬리피지), 최소 주문 금액 미만으로 건너뜀, 프로그램이 꺼져 있던 시간, 다른 실행 중인 전략이 쓰는 종목 정도이며, 비교 화면에 그대로 드러납니다.',
				],
			},
			{
				title: '결과를 볼 때 감안할 점',
				warn: true,
				items: [
					'<b>수익이 특정 시기에 몰림</b>: 알트가 크게 움직인 시기(4분기)에 수익이 집중됩니다. 복리 ON에서는 이 효과가 더 커 보이고, 3분기처럼 거의 제자리인 기간도 있습니다. 복리 ON의 MDD −61%는 실제로 겪을 수 있는 수준입니다.',
					'<b>롱 전용</b>: 알트 전체가 함께 무너지는 장(거래소 사고, 급격한 위험회피)에서는 들고 있는 종목이 동시에 손절될 수 있습니다. 종목들이 서로 비슷하게 움직이므로 20종목 분산 효과는 생각보다 작습니다.',
					'<b>강제청산</b>: 레버리지 L배면 진입가 대비 약 100/L% 하락 시 손절보다 먼저 강제청산되어 그 종목 증거금을 잃습니다. 2배(약 −50%)에서 1년 37건, 3배 224건이었습니다.',
					'<b>체결 비용</b>: 거래대금 상위라도 급등락 직후 알트는 호가가 얇아 시장가 슬리피지가 생깁니다. 수수료 0.1% 가정에서도 크게 줄지 않았지만, 투자 금액이 매우 크면 더 커질 수 있습니다.',
					'<b>생존 편향</b>: 현재 상장된 선물만 받을 수 있어 기간 중 상장폐지된 종목은 빠져 있습니다.',
					'<b>첫 실행 시간</b>: 1년 기준 약 10분(전 종목 일봉 → 상위권이었던 구간만 1시간봉 → 보유 구간 실제 펀딩비). 같은 세션에서 다시 실행하면 캐시로 바로 끝납니다.',
					'<b>설정</b>: LONG/SHORT 선택과 종목 입력창은 쓰지 않습니다(롱 전용 · 종목 자동 선택). 1세대로 이미 열린 포지션은 실거래에서 그때 규칙(숏 72시간 · 롱 24시간 보유)대로 마무리됩니다.',
				],
			},
		],
	},
	ai1: {
		title: 'AI전략1 (SOXLB 1시간봉 · 슈퍼트렌드 + MACD)',
		tagline: 'SOXLBUSDT 1시간봉 전용 · 터틀을 쓰지 않는 두 슬리브 포트폴리오 · 자본 50:50',
		tags: ['단일 종목', 'SOXLBUSDT', '1시간봉 전용', '롱·숏', '분할 익절'],
		stats: [['수익률', '+139.4%', 'positive'], ['MDD', '-7.3%', 'negative'], ['승률', '64%'], ['거래 수', '160건'], ['검증 구간', '+18.2%', 'positive']],
		lead: 'SOXLB 1시간봉(2026-07-07 ~ 2026-12-11, 3,768봉) 기준 <b>+139.4%, MDD −7.3%, 승률 64%, 160건</b>입니다. 같은 구간 터틀전략3(+32.6%)보다 수익은 4배 이상이고 낙폭은 비슷합니다.',
		sections: [
			{ title: '왜 이렇게 설계했나', paras: ['터틀 이외의 여러 전략 계열을 SOXLB에서 직접 비교했습니다. RSI·볼린저 같은 평균회귀 계열은 손실이었고, EMA 교차와 거래 시간대 필터는 도움이 되지 않았습니다. <b>슈퍼트렌드와 MACD</b>만 일관되게 예측력이 있었습니다.', '두 신호는 성격이 달라(슈퍼트렌드는 추세 전환, MACD는 모멘텀 교차) 자본을 반씩 나눠 독립 운용하면 수익 곡선이 더 매끄러워집니다.'] },
			{ title: '전략 규칙', items: [
				'<b>슬리브 ① 슈퍼트렌드</b>: 슈퍼트렌드(10, 3) 방향이 바뀌는 봉에서 진입하되 EMA100 방향과 같을 때만 들어갑니다. 손절 1×ATR(14).',
				'<b>슬리브 ② MACD</b>: MACD(12, 26, 9)가 시그널선을 교차하면 진입합니다. 손절 2×ATR(14).',
				'<b>공통 청산</b>: +1.5N에서 1/3 분할 익절 후 남은 물량의 손절을 진입가 −0.3N으로 올립니다. 최대 48봉 보유 후 청산합니다.',
				'<b>자금</b>: 각 슬리브 자본의 1.5%를 거래당 위험으로 씁니다. 두 슬리브가 동시에 포지션을 가질 수 있습니다.',
			] },
			{ title: '검증 결과', items: [
				'앞 70%로 고르고 뒤 30%로 검증했습니다. 검증 구간 <b>+18.2%</b>, 4개 분기 +19 / +38 / +25 / +17%로 모두 수익이었습니다.',
				'롱만 +25.2%, 숏만 +59.0%였습니다. 복리를 끄면 +104%, 수수료 0.1%면 +129%였습니다.',
				'레버리지 3배와 실제 펀딩비를 적용하면 +964%, MDD −20.5%였고 강제청산은 없었습니다.',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: [
				'<b>SOXLB 전용</b>입니다. 같은 규칙을 BTC에 쓰면 −1.7%였습니다. 다른 종목에 쓰면 성과가 크게 다를 수 있습니다(실행 시 경고 표시).',
				'약 5개월 데이터로 만든 고정 규칙이라, 이후 시장 성격이 바뀌면 성과도 달라질 수 있습니다.',
			] },
		],
	},
	ai2: {
		title: 'AI전략2 (SOXLB_뉴욕세션스위칭)',
		tagline: 'SOXLBUSDT 1시간봉 전용 · 일 단위 추세 국면 × 미국 정규장 시간대 · 투자 금액 전액 진입 · 복리 OFF 권장',
		tags: ['단일 종목', 'SOXLBUSDT', '1시간봉 전용', '롱·숏', '전액 노출', '뉴욕 시간'],
		stats: [['수익률 (1배·OFF)', '+264%', 'positive'], ['MDD', '-24.3%', 'negative'], ['승률', '58%'], ['거래 수', '207건'], ['복리 ON', '+708% / -47.7%']],
		lead: 'SOXLB 1시간봉(2026-07-07 ~ 2026-12-18, 같은 기간 단순 보유 큰 폭 하락) 기준 1배·복리 OFF <b>+264%, MDD −24.3%, 승률 58%, 207건</b>입니다. 복리 ON은 +708%지만 MDD −47.7%로 낙폭이 커서, <b>기본 설정을 복리 OFF</b>로 바꿨습니다(수익 곡선 직선도 R² 0.63 → 0.80). <b>다만 이 MDD는 유리했던 바이낸스 기간의 값이고, 미국 ETF 장기 데이터에서는 낙폭이 훨씬 컸습니다</b>(아래 재점검 · 감안할 점).',
		sections: [
			{ title: '왜 이렇게 설계했나', paras: [
				'SOXL은 반도체 지수의 3배 레버리지 ETF입니다. 1시간 단위 움직임은 거의 무작위라(자기상관 ≈ 0) 짧은 신호로는 예측이 어렵습니다. 대신 <b>언제 움직이는지</b>에 뚜렷한 구조가 있었습니다.',
				'바이낸스 SOXL의 7개월 하락(−79%)은 거의 전부 <b>미국 정규장 시간</b>에 일어났습니다(로그 수익 기준 정규장 −159% / 장외 시간 −0.3%). 미국 SOXL ETF 3년치에서도 하락 국면에는 장중이 크게 빠지고 장외(밤사이)는 오르는 경향이 반복됐습니다. 반대로 큰 상승장에서는 그냥 계속 들고 있는 것이 가장 좋았습니다.',
				'그래서 먼저 <b>일 단위로 국면(상승/하락)을 판단</b>하고, 국면에 맞는 <b>세션별 포지션</b>을 고릅니다. 기존 전략들은 손절까지 자산의 1~1.5%만 걸도록 작게 진입해서 큰 추세에서도 수익이 제한됐습니다. 이 전략은 진입할 때 투자 금액 전액(× 레버리지)을 씁니다.',
			] },
			{ title: '전략 규칙', items: [
				'<b>시간 기준</b>: 뉴욕 현지 시간(서머타임 자동 반영). 정규장 구간 = 평일 09:00~16:00 ET 봉(09:00 봉에 09:30 개장 포함). 일봉 = 뉴욕 날짜 기준.',
				'<b>단기 국면</b>: 현재가를 3·4·5·7일 전 일봉 종가와 비교해 다수결(동률이면 무포지션).',
				'<b>장기 국면</b>: 현재가가 일봉 종가 EMA30 위면 상승.',
				'<b>포지션</b>: 단기·장기 모두 상승 → <b>계속 롱</b> / 단기만 상승 → <b>정규장 동안만 롱</b> / 단기 하락 → <b>정규장 숏 + 장외 시간 롱</b>.',
				'<b>체결</b>: 매 봉 마감 때 다음 봉의 포지션을 정하고, 바뀌면 시장가로 바꿉니다(정규장 시작 09:00 ET·마감 16:00 ET에 주로 전환). 가격 손절은 없습니다.',
				'<b>자금</b>: 진입할 때 투자 금액(복리 ON이면 현재 자산) × 레버리지 전액.',
			] },
			{ title: '검증 결과', items: [
				'미국 SOXL ETF 1시간봉 3년치(2024-01 ~ 2026-12): <b>+3,674%</b>(단순 보유 +23%). 횡보기 +264%, 16배 대상승기 +135%, −87% 대폭락기 +299%로 세 국면 모두 수익이었습니다.',
				'바이낸스 SOXL 선물(2026-05-15~, 실제 펀딩비) +962%, SOXLB 현물 +567%. 연구 엔진과 이 앱의 계산은 거래 단위까지 일치합니다.',
				'국면 기간(단기 3~7일, 장기 EMA 20~50일)을 바꾼 54개 조합이 세 데이터·모든 국면에서 모두 수익이었습니다. 한 설정에만 맞춘 결과가 아닙니다.',
				'수수료 0.1%(2배)에서도 +448%, 롱만 +101% / 숏만 +231%, 복리 OFF +244%(MDD −24%).',
			] },
			{ title: '기본 설정 변경 (2026-12)', items: [
				'<b>무엇을 바꿨나</b>: 전략 규칙과 진입 크기(전액)는 그대로이고, <b>기본 설정만 복리 OFF</b>로 바꿨습니다.',
				'<b>복리 ON / OFF (1배)</b>: SOXLB 현물 ON +708% / MDD −47.7% · <b>OFF +264% / −24.3%</b>. SOXL 선물(2026-05-15~) ON +1,140% / −45.6% · <b>OFF +320% / −19.8%</b>.',
				'포지션 손절, 시간대별 변동성 맞춤 비중, 낙폭 브레이크, 강한 시간대만 들고 있는 시간 창 규칙도 시험했습니다. 바이낸스 기간에는 좋아 보인 것도 미국 ETF 3년치에서 무너져(과최적화) 넣지 않았습니다.',
			] },
			{ title: '재점검 (2026-12-19)', items: [
				'<b>설정은 잘 골라져 있습니다</b>: 단기 비교 일수 13가지 × 장기 EMA 7가지 = 91개 조합을 SOXLB 현물 · SOXL 선물 · 미국 ETF 1시간봉 2.9년 · ETF 일봉 16.8년(2010~, 장중 / 밤사이로 나눈 근사)에서 비교했습니다. 현재 설정(3·4·5·7일, EMA30)은 네 데이터 모두 상위권(샤프 순위 15 · 29 · 4 · 24위 / 91)이고, 한 데이터에서 1위인 설정은 다른 데이터에서 크게 나빴습니다. 정규장 시각은 09:00~16:00 ET가 12가지 중 가장 좋았고, 10:00 시작이면 MDD −66%로 무너집니다.',
				'<b>보완안 21가지는 넣지 않았습니다</b>: 정규장 숏 빼기 · 하락 국면에서만 숏 · 최근 N일 시간대 흐름 필터 · 변동성 목표 비중을 시험했지만 네 데이터 모두에서 나아지는 것은 없었습니다. 예: 정규장 숏을 빼면 16년 성적은 좋아지지만(연환산 수익 ÷ MDD 0.6 → 0.9) 바이낸스 기간 수익이 절반(+266% → +127%)이 되고 MDD도 −24% → −30%로 커집니다.',
				'<b>낙폭이 큰 이유</b>: 다른 전략(BTC · ETH · XAG)은 손절까지 자산의 1~1.5%만 걸고 7년 데이터로 검증했지만, 이 전략은 투자 금액 전액을 3배 레버리지 ETF(연 변동성 약 80~100%)에 싣고 가격 손절이 없습니다. 연환산 수익 ÷ MDD는 바이낸스 기간 24로 높지만, ETF 2.9년은 5.3(ETH 5.9 · XAG 4.7과 비슷), ETF 16년 근사는 0.6입니다.',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: [
				'<b>낙폭이 백테스트보다 클 수 있습니다</b>: 위 MDD −24%는 바이낸스 상장 뒤(2026-05~12) 유리했던 구간의 값입니다. 미국 SOXL ETF 1시간봉에서는 2.9년 MDD −41.5%였고, 2026-01-01에 100으로 시작했다면 3월 26일 31까지 떨어졌다가(최대 낙폭 −80%) 연말 +334%로 회복했습니다. 2010년부터의 일봉 근사로는 16년 중 4년이 손실(2013 −12% · 2020 −20% · 2022 −91% · 2023 −30%)이고 해마다의 MDD 중앙값은 −45%입니다. <b>1배 · 복리 OFF</b>로, 투자 금액의 절반 이상을 잃어도 버틸 수 있는 금액만 넣으세요.',
				'<b>레버리지 주의</b>: 바이낸스 기간은 2배에서 +1,511%였지만, ETF 3년치는 2배부터 밤사이 ±30% 급변으로 강제청산이 나왔습니다. <b>1배를 권장</b>합니다.',
				'<b>시각이 중요</b>합니다: 전환을 1시간 늦게 하면 SOXLB −14%로 바뀝니다. 정규장 시작·마감 시각의 봉 마감 직후에 바로 주문해야 합니다.',
				'미국 휴장일·조기 폐장일도 평일과 같이 처리합니다. 바이낸스 데이터는 약 7개월뿐이라 이후 시장 성격이 바뀌면 성과가 달라질 수 있습니다.',
				'<b>SOXL 전용</b>입니다. 미국 정규장 시간에 움직이는 미국 주식·ETF 기초 종목이 아니면 의미가 없습니다(다른 종목이면 경고 표시).',
			] },
		],
	},
	ai2k: {
		title: sName('ai2k'),
		tagline: 'KORUUSDT 1시간봉 전용 · 한국장 숏 · 장외 시간 롱 · 미국장 추세 + F8(주말 2배 · R15 · R08 · 펀딩 보호) · 두 칸 · 복리 OFF 권장',
		tags: ['단일 종목', 'KORUUSDT', '1시간봉 전용', '롱·숏', '두 칸 (최대 2배 노출)', '서울·뉴욕 시간'],
		stats: [['수익률 (1배·OFF)', '+702%', 'positive'], ['MDD (자산 고점 대비)', '-17.1%', 'negative'], ['투자 금액 대비 최대 낙폭', '-41.1%', 'negative'], ['승률', '62%'], ['거래 수', '585건'], ['복리 ON', '+50,162% / -35.3%']],
		lead: 'KORUUSDT 선물 1시간봉(2026-06-25 ~ 12-29, 수수료 0.05% · 실제 펀딩비) 기준 1배·복리 OFF <b>+702%</b>(F8 개선 전 규칙 +474%), 자산 고점 대비 MDD −17.1%, 승률 62%, 585건이고 <b>7개월 모두 월간 수익</b>이었습니다(매달 개선 전보다 높음). <b>투자 금액 대비로는 최대 −41%</b>(하루 마감 기준 −33%, 개선 전 −39%)까지 줄었던 적이 있습니다. 두 칸을 써서 주말 등에는 노출이 투자 금액 × 레버리지의 2배가 되므로 <b>1배 · 복리 OFF</b>를 권장합니다.',
		sections: [
			{ title: '왜 이렇게 설계했나', paras: [
				'KORU는 한국 증시(MSCI Korea)의 3배 레버리지 ETF입니다. 바이낸스 KORU 선물은 24시간 거래되므로, 미국 ETF가 닫혀 있는 <b>한국 정규장 시간에 실시간으로 한국 증시를 따라</b> 움직입니다.',
				'시간대별로 나눠 보니 구조가 뚜렷했습니다. 바이낸스 KORU의 하락(−88%)은 거의 전부 <b>평일 한국장 시간(08:00~15:00 KST)</b>에 일어났고, 한국장이 끝난 뒤의 <b>장외 시간은 오히려 올랐습니다</b>. 한국 증시에서 오래 알려진 “장중 약세 · 밤사이 강세” 현상(KOSPI 3년: 밤사이 수익이 매년 플러스, 장중은 2024·2026년 크게 마이너스)과 같은 모양입니다.',
				'KORU 선물은 2026-06 상장이라 기간이 짧습니다. 그래서 2026-03부터 거래된 <b>EWY 선물(KORU의 기초 ETF, 1배)을 3배로 늘린 합성 KORU</b>(실제 KORU와 시간별 상관 0.986)로 상승장이 포함된 10개월을 따로 검증했습니다. 합성 데이터에서도 한국장은 10개월 중 8개월 하락, 장외 시간은 8개월 상승이었습니다.',
				'<b>F8 개선 (2026-12-30)</b>: 같은 시간대 구조 위에 반복되는 움직임 7개를 더했습니다. 장외 롱이 가장 꾸준한 <b>주말은 2배</b>로 늘리고, 그날 한국장 낙폭이 유난히 크면 <b>마감 뒤 1시간 반등을 2배</b>로 받으며(R15), 밤사이 유난히 오른 날 아침에는 <b>한국장 숏을 2배</b>로 겁니다(R08). 반대로 R15 · R08 날 저녁, 월요일 11~14시 숏, 펀딩비 부담이 큰 시간은 쉬거나 롱으로 바꿉니다.',
			] },
			{ title: '전략 규칙', items: [
				'<b>기본 방향</b>: 평일 한국장(08:00~15:00 KST 봉) <b>숏</b> · 미국 정규장(평일 09:00~16:00 ET 봉, 서머타임 자동) <b>추세 방향</b>(현재가를 4·5·6·7일 전 뉴욕 일봉 종가와 비교한 다수결, 동률이면 무포지션) · 그 외 시간 <b>롱</b>.',
				'<b>두 칸</b>: 칸1(기본)은 아래 규칙으로 정한 방향으로 투자 금액 × 레버리지를 들고, 칸2(추가)는 2배 구간에만 <b>같은 방향</b>으로 투자 금액 × 레버리지를 더합니다. 두 칸은 반대로 움직이지 않습니다.',
				'<b>주말 2배</b>: 토 08:00 ~ 월 08:00 KST 롱 2배.',
				'<b>월요일 11:00~14:00 KST</b>: 한국장이어도 롱.',
				'<b>R15</b>: 평일 15:00 마감에 그날 08:00 → 15:00 종가 변화가 지난 평일 20번 중 하위 20%(선형 분위) 이하이면 15~16시 롱 2배. 그날 16시 ~ 미국장 시작 전은 쉼(R16).',
				'<b>R08</b>: 화~금 08:00 마감에 전 평일 15:00 → 07:00 종가 변화가 지난 화~금 20번 중 상위 20% 이상이면 08~09시 숏 2배. 그날 15시 ~ 미국장 시작 전은 쉼(같은 날 R15 가 발동하면 15~16시는 R15 롱 2배가 먼저).',
				'<b>펀딩 보호</b>: 마지막으로 정산된 펀딩비 ÷ 그 정산 간격(시간)이 내는 쪽으로 시간당 0.1% 이상이면 그 방향은 쉼(숏: −0.1% 이하 · 롱: +0.1% 이상). 펀딩비 설정(실제 · 고정 · 끔)과 따로 늘 바이낸스 실제 정산 기록으로 계산합니다.',
				'<b>체결</b>: 매 봉 마감 때 다음 봉의 칸별 포지션을 정하고, 바뀌면 시장가로 바꿉니다. 가격 손절은 없습니다. 실거래는 평일 08:00 · 15:00 전환을 봉 마감 약 10초 전에 미리 주문합니다(15:00 R15 추가분은 15:00 종가로 판단해 마감 뒤).',
				'<b>데이터</b>: KORUUSDT는 현물이 없어 선물 캔들을 씁니다. 2026-07-15 20:1 액면분할처럼 가격 단위가 바뀐 구간은 자동으로 보정합니다(R15 · R08 기록도 보정한 종가).',
			] },
			{ title: '진입 금액 기준 (포지션 크기는 이렇게 정합니다)', items: [
				'<b>한 줄 요약</b>: 칸마다 <b>투자 금액 × 레버리지 전액</b>으로 진입합니다. 두 칸이 함께 들고 있으면(주말 · R15 · R08) 투자 금액 × 레버리지 × 2 입니다. 손절 주문이 없어 손절 거리로 크기를 줄이지 않습니다.',
				'<b>계산</b>: 칸 포지션 금액 = min(기준 금액, 자산) × 레버리지, 기준 금액 = 투자 금액(복리 ON: 자산), 자산 = 투자 금액 + 실현 손익(두 칸 공용). 거래소 수량 단위로 내립니다.',
				'<b>예시</b> (투자 금액 100 USDT · 1배 · 실현 손익 +20 USDT · 복리 OFF): 평일은 칸1만 100 USDT, 주말 · R15 · R08 구간은 칸2 100 USDT를 더해 200 USDT. 실현 손익이 −10 USDT면 칸마다 90 USDT.',
				'<b>실거래</b>: 거래소 레버리지는 봇 레버리지 × 2로 걸어(교차 마진) 두 칸의 증거금을 감당합니다. 수량 · 손익 계산은 봇 레버리지 그대로입니다. 바이낸스 최소 주문(5 USDT)은 칸마다 적용됩니다.',
				'<b>위험</b>: 늘 시장에 있고 2배 구간도 있으므로 손익과 낙폭은 레버리지 배수만큼 커집니다. 1배를 권장합니다.',
			] },
			{ title: '검증 결과', items: [
				'<b>F8 (2026-12-30)</b>: 6개월(06-25 ~ 12-29) +702%(개선 전 +474%) · 하루 마감 기준 투자 금액 대비 MDD −32.6%(−39.2%) · 샤프 8.0(5.7). 합성 KORU 3~6월 +414%(+352%). 7개 달 모두, 60일 이상 어느 날 시작해도 개선 전보다 앞섰고, R15 · R08 기준(분위 · 일수)을 무작위로 120번 바꿔도 모두 개선 전보다 나았습니다. 수수료 0.08%에서도 +668%(개선 전 +446%).',
				'<b>틀렸을 때의 손해</b>: R15 · R08 신호가 모두 우연이었다고 해도 주말 · 월요일 · 펀딩 보호 조각만의 성적(약 +585%) 수준입니다.',
				'한국장 시간 창(07~09시 시작 × 14~16시 종료, 9가지)과 추세 기간(2~10일 모멘텀·EMA·SMA, 12가지)을 바꾼 108개 조합의 중앙값이 실제 KORU·합성 KORU 앞/뒤 구간 모두 +130% 이상이었습니다(F8 개선 전 기본 규칙).',
				'연구 코드 · 따로 짠 재구현 · 이 앱 · 실거래 프로그램 · 비교 화면의 봉별 목표가 4,510봉 모두 같고, 이 앱과 실거래 비교 화면의 시뮬레이션은 거래 단위까지 같습니다.',
			] },
			{ title: '기본 설정 변경 (2026-12)', items: [
				'<b>복리 OFF 기본</b>: 진입 크기(전액)는 그대로이고 기본 설정을 복리 OFF로 바꿨습니다. F8 1배 기준 복리 ON +50,162% / 자산 고점 대비 MDD −35.3% · <b>OFF +702% / −17.1%</b>.',
				'<b>추세 비교 일수 3·4·5·6일 → 4·5·6·7일 (2026-12 재최적화)</b>: 378개 조합 재점검 결과 실제 KORU 수익은 그대로, 합성 KORU 2026년 3~4월 급락 구간 MDD −44.9% → −33.2%(복리 OFF)로 줄었습니다.',
				'포지션 손절, 시간대별 변동성 맞춤 비중, 낙폭 브레이크, 숏 청산 → 롱 반전(SOXL V3 개선)도 시험했지만 나아지지 않아 넣지 않았습니다.',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: [
				'<b>낙폭</b>: 1배 · 복리 OFF 투자 금액 대비 최대 −41%(시간 기준), 2배는 −82%. <b>주말 2배는 주말 악재도 2배</b>입니다(장기 최악의 주말 갭 기준 약 −35%). 며칠 만에 투자 금액의 수십 %가 줄 수 있으니 잃어도 되는 금액으로 운용하세요. <b>1배 · 복리 OFF를 권장</b>합니다.',
				'<b>새 조각은 짧은 기간의 흐름</b>입니다: 주말 2배를 빼면 R15 · R08 · 펀딩 보호는 2026-08쯤부터 보인 흐름이라 시장 성격이 바뀌면 효과가 줄 수 있습니다.',
				'<b>정시 체결이 핵심</b>: 모든 전환이 늘 1시간 늦으면 6개월 +702% → +426%로 크게 줄어듭니다. PC를 켜 두세요.',
				'<b>한국장 약세가 계속된다는 가정</b>에 기대는 전략입니다. 한국 증시 장중 수익이 0에 가까운 해에는 한국장 숏의 몫이 줄고 장외 롱이 주 수익원이 됩니다.',
				'한국·미국 휴장일도 평일과 같이 처리합니다. 한국거래소가 장전 시장(07~08시)을 2027년 말에 열 계획이라, 시행되면 08:00 · R08 기준을 다시 연구해야 합니다.',
				'<b>KORU 전용</b>입니다. 한국 증시 시간에 움직이는 한국 주식·ETF 기초 종목이 아니면 의미가 없습니다(다른 종목이면 경고 표시).',
			] },
		],
	},
	ai2v2: {
		title: 'AI전략2 V2 (SOXL_변곡점 2칸)',
		tagline: 'SOXLUSDT 1시간봉 전용 · 이동평균 변곡점으로 상승 초반 롱 · 하락 초반 숏 · 횡보장과 미국장 휴장(주말)은 쉼 · 큰 수익 뒤 변곡점에서 빠른 청산 · 투자 금액을 반씩 쓰는 두 칸 · 복리 OFF 권장',
		tags: ['단일 종목', 'SOXLUSDT', '1시간봉 전용', '롱·숏', '횡보장 쉼', '주말 진입 없음', '두 칸(슬리브)', '가격 손절 없음'],
		stats: [['수익률 (1배·OFF)', '+196%', 'positive'], ['MDD (자산 고점 대비)', '-13.5%', 'negative'], ['투자 금액 대비 최대 낙폭', '-21.0%', 'negative'], ['승률', '58%'], ['거래 수', '198건'], ['하루 손익 흔들림', '4.2% (AI2 8.4%)']],
		lead: 'SOXLUSDT 선물 1시간봉(2026-05-29 ~ 2026-12-24, 수수료 0.05% · 실제 펀딩비) 기준 1배·복리 OFF <b>+196%, MDD −13.5%(투자 금액 대비 −21.0%), 승률 58%, 198건</b>입니다. 같은 기간 AI전략2는 +276%였지만 투자 금액 대비 최대 −57%까지 밀렸고 12월은 −18%였습니다. V2는 수익을 조금 덜 내는 대신 <b>하루 손익 흔들림이 절반(4.2% vs 8.4%)</b>이고, 6 ~ 12월 모든 달이 0 이상(8 · 9월 +2%) · 최근 한 달(11-24 ~) +30%(AI2 −47%)였습니다.',
		sections: [
			{ title: '왜 이렇게 설계했나', paras: [
				'목표는 이동평균선으로 <b>상승 초반에 롱을 사고 하락이 시작될 때 팔고(숏은 반대로)</b>, <b>횡보장에서는 거래하지 않으며</b>, 수익률보다 <b>날짜별로 고르게</b> 버는 것입니다.',
				'이동평균 8종 × 길이 × 기울기 변곡 규칙(5만여 조합), 범위 돌파, MACD를 시험해 보니 1시간봉 이동평균 변곡점 하나로는 <b>횡보장의 가짜 신호</b>가 가장 큰 손실 원인이었습니다. 그래서 여러 MACD · 이동평균 신호가 <b>같은 방향으로 모일 때만</b> 들어가고(합의), 의견이 갈리면 횡보로 보고 쉬게 했습니다. 최근 18~24시간 고저폭이 ATR의 5~6배보다 좁은 박스 구간, 최근 36~48시간 동안 방향이 자주 뒤집힌 구간은 표를 주지 않습니다.',
				'합의를 기다리면 횡보는 잘 거르지만 진입이 늦습니다(20% 넘는 큰 흐름의 47% 지점). 그래서 투자 금액의 절반은 <b>24시간 고점(저점)을 넘는 순간 바로 들어가는 초반 칸</b>으로 돌리고, 3시간 안에 이동평균선이 따라오지 않으면 바로 빠지게 했습니다.',
				'<b>2026-12-25 개선</b> ① <b>주말 횡보</b>: 실제 차트에서 주말 횡보에 초반 칸이 거래한 것을 분석해 보니, SOXL ETF가 쉬는 주말에는 선물이 평소의 1/3만 움직이고(시간당 0.4% vs 1.2 ~ 2.0%) 이때 들어간 거래가 합계 손실이었습니다. 이동평균 · ATR이 함께 작아져 \'평소 대비 좁은 박스\'로는 잡히지 않았기 때문입니다. 그래서 <b>미국장 휴장 시간(뉴욕 금 17시 ~ 월 04시)에는 새 진입을 하지 않습니다</b>. 변동성 하한 · 긴 ATR 박스로 거르는 방법은 ETF 성적이 떨어졌고, 금요일에 미리 정리하는 방법은 ETF 2년에서 크게 나빠져(샤프 0.95 → 0.42) 넣지 않았습니다.',
				'② <b>변곡점에서 늦게 파는 문제</b>: 1 ~ 2 ATR 추적 손절이나 2 ~ 4봉 저점 이탈처럼 무조건 빨리 파는 규칙은 작은 흔들림에 털려 모두 나빠졌습니다(수익 +179% → +116 ~ +149%, 손실 주 32% → 42%). 대신 <b>수익이 충분히 난 뒤(진입 때 ATR의 3.5배)에만 종가가 EMA8을 거꾸로 깨면 바로 파는</b> 규칙이 꼭대기 · 바닥 뒤 되돌려주는 폭을 줄이면서(20% 넘는 흐름 기준 17% → 12%) 수익 · MDD · 최악의 30일을 함께 개선했습니다.',
			] },
			{ title: '전략 규칙', items: [
				'<b>두 칸</b>: 투자 금액을 반씩 쓰는 ① 합의 칸 ② 초반 칸이 SOXLUSDT 하나를 따로 거래합니다(둘 다 같은 방향이면 합쳐서 투자 금액 × 레버리지).',
				'<b>방향</b>: 종가가 50시간 이동평균 위면 롱만, 아래면 숏만 봅니다.',
				'<b>① 합의 칸</b>: MACD(10·24·9 / 12·26·9 / 12·26·12 / 16·34·9) 히스토그램 부호(변곡점) 4종 × 박스 4종(18·24봉 고저폭 ≥ ATR14의 5·6배) × 방향 전환 4종(36·48봉 동안 부호 뒤집힘 2~4번 이하) = 64개 구성원 투표. <b>합의 70% 이상이면 진입, 25% 아래로 약해지면 청산</b>.',
				'<b>② 초반 칸</b>: 종가가 직전 24봉 최고가(숏은 최저가)를 넘으면 <b>바로 진입</b>. 라인 합의 = 종가가 EMA10·20·30 위(숏은 아래)에 있는 선 × 박스 4종(12개). <b>3봉 안에 라인 합의 50% 이상이면 확인</b>, 못 하면 청산 · 확인 전 진입 종가에서 <b>1 ATR 넘게 밀리면 가짜 돌파로 보고 청산</b> · 확인 뒤에는 <b>라인 합의 25% 미만이면 청산</b> · 라인 합의 70% 이상이면 돌파 없이도 진입.',
				'<b>② 초반 칸 빠른 청산</b>: 진입 뒤 가장 좋았던 종가가 진입 종가에서 <b>진입 봉 ATR의 3.5배</b> 넘게 간 포지션은, 종가가 <b>EMA8을 거꾸로 깨는</b>(롱은 아래로, 숏은 위로) 봉에 바로 청산합니다. 그 뒤에는 라인 합의가 한 번 25% 밑으로 풀릴 때까지 같은 방향 \'라인 합의 70%\' 재진입을 하지 않습니다(같은 방향 새 24봉 돌파 진입은 허용).',
				'<b>미국장 휴장</b>: 봉 마감 시각이 <b>뉴욕 금 17:00 ~ 월 04:00</b>(한국 토 07:00 ~ 월 18:00, 서머타임 땐 1시간 빠름)이면 두 칸 모두 새 진입을 하지 않습니다. 이미 들고 있는 포지션은 규칙대로 유지 · 청산합니다.',
				'<b>체결</b>: 1시간봉 마감 때 판단해 시장가로 주문합니다. 청산한 봉에 바로 반대 진입할 수 있습니다. 가격 손절 주문은 없습니다(청산은 봉 마감 판단만).',
				'<b>자금</b>: 칸마다 투자 금액의 1/2(복리 ON이면 칸 자산) × 레버리지 전액.',
				'<b>이력</b>: AI전략2처럼 시작일 전 1년 봉까지 받아 지표를 계산합니다(실거래와 같은 값). 거래 · 자산은 시작일부터.',
			] },
			{ title: '검증 결과', items: [
				'연구한 SOXL 선물 구간(2026-05-29 ~ 12-24)과 성격이 다른 <b>SOXL ETF 정규장 1시간봉 2024-04 ~ 2026-05</b>(상승장 · 하락장 모두 포함)에 같은 규칙을 그대로 적용해 확인했습니다. ETF 구간에서도 +118%(비용 한쪽 0.08% 기준, 샤프 0.95 · 개선 전 +129% · 0.96)로 플러스였습니다. 휴장 규칙은 ETF(정규장 봉만)에는 영향이 없습니다.',
				'설정 이웃(돌파 기간 20~36봉, 확인 2~4봉, 보호 0.5~1 ATR, 청산 기준 0.1~0.25, 이동평균 묶음 여러 조합)이 모두 선물 앞 · 뒤 구간과 ETF에서 플러스였습니다. 빠른 청산은 EMA 5 ~ 8 · 수익 3.5 ~ 4 ATR 범위가 고르게 좋았고, 휴장 시작을 금 17 · 18 · 20시로 바꿔도 결과가 거의 같았습니다. 선물 앞 구간(5 ~ 9월)에서 고른 값이 뒤 구간(9 ~ 12월)에서도 개선 전보다 나았습니다.',
				'복리 ON +495%(MDD −20.8%), 2배 · 복리 OFF +391%(투자 금액 대비 −42%), 수수료 0.1% +186%. 강제 청산 0건.',
				'가짜 돌파 뒤 하루 쉬기, 돌파 세기 · 효율비(ER) 하한, 변동성 하한 같은 횡보 거르기도 시험했지만 진입이 늦어지거나 ETF 성적이 떨어져 넣지 않았습니다.',
				'연구 엔진 · 이 앱 · 실거래 프로그램의 계산이 거래 단위까지 일치합니다.',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: [
				'<b>숏에서 번 돈이 대부분</b>입니다: 연구 기간 SOXL 선물이 165 → 40으로 크게 내린 시기라 롱만 +41%, 숏만 +155%였습니다. 상승장이 길게 이어지면 수익이 줄 수 있습니다.',
				'<b>ETF 2년 검증의 긴 낙폭</b>: SOXL ETF가 크게 출렁이며 내린 2024-05 ~ 2025-04에는 1배에서도 투자 금액 대비 약 −50%까지 밀렸다가 회복했습니다(분기 9번 중 5번 플러스). 선물 7개월의 낙폭(−21%)보다 실제 낙폭이 훨씬 클 수 있습니다.',
				'<b>빠른 청산의 대가</b>: 꼭대기 · 바닥 뒤 반등이 짧게 끝나고 원래 방향으로 다시 가면, 일찍 판 만큼 덜 법니다. 예: 12-22 14시 숏(40.79)은 바닥 직후 반등 때 12-23 03시 37.88에 청산해 +7.0%였고, 개선 전 규칙(12-23 14시 36.38, +10.7%)보다 적었습니다. 대신 반등이 길어질 때 번 수익을 지킵니다(12-16 롱은 꼭대기 근처 12-18 06시 42.55에 팔아 +25.9%, 개선 전 +23.4%).',
				'<b>하루짜리 급등락은 늦게 잡습니다</b>: 1시간봉 이동평균은 12~24시간 안에 끝나는 10~25% 급등락을 시작 부분에서 잡지 못합니다(대개 60% 넘게 진행된 뒤). 여러 날 이어지는 큰 흐름에서 효과가 납니다.',
				'<b>평일 횡보 · 공휴일</b>: 주말에는 진입하지 않지만, 평일 횡보에서는 초반 칸이 박스 돌파에 들어갔다가 3시간 안에 빠지는 작은 손실 거래가 생길 수 있습니다. 휴장 판단은 요일 · 시각만 보므로 평일 미국 공휴일(예: 크리스마스)에는 진입이 막히지 않습니다.',
				'<b>가격 손절 없음</b>: 봉 마감 판단만 하므로 한 시간 안의 급변은 그대로 받습니다(최악의 하루 −15%). 레버리지 1배를 권장합니다.',
				'연구 기간이 선물 7개월 + ETF 2년으로 짧습니다. 이후 시장 성격이 바뀌면 성과가 달라질 수 있습니다.',
			] },
		],
	},
	ai2v3: {
		title: sName('ai2v3'),
		tagline: 'SOXLUSDT 1시간봉 전용 · V2 두 칸(합의 · 초반)에 AI전략1 두 칸(슈퍼트렌드 · MACD)을 더해 달마다 고르게 · 초반 칸은 이동평균 방향이 자주 바뀌는 다툼 구간에서만 진입 · AI1 칸은 50시간 이동평균 방향으로만 진입 · 숏을 닫는 봉에 바로 롱 반전 · 복리 OFF 권장',
		tags: ['단일 종목', 'SOXLUSDT', '1시간봉 전용', '롱·숏', '네 칸(슬리브)', '다툼 구간 초반', '숏 청산 → 롱 반전', 'AI1 추세 방향만', 'AI1 손절 프로그램 감시', '주말 진입 없음(V2 칸)'],
		stats: [['수익률 (1배·OFF)', '+171%', 'positive'], ['MDD (자산 고점 대비)', '-12.3%', 'negative'], ['투자 금액 대비 최대 낙폭', '-16.9%', 'negative'], ['승률', '59%'], ['거래 수', '366건'], ['하루 손익 흔들림', '2.97% (V2 4.16%)']],
		lead: 'SOXLUSDT 선물 1시간봉(2026-05-29 ~ 2026-12-29, 수수료 0.05% · 실제 펀딩비) 기준 1배·복리 OFF <b>+171%, MDD −12.3%(투자 금액 대비 −16.9%), 승률 59%, 366건</b>입니다(12-29 숏 청산 → 롱 반전 개선 포함 · 개선 전 같은 기간 +149%, 투자 금액 대비 −15.0%, 311건). V2(12-24까지 +196%, 투자 금액 대비 −21.0%)보다 수익은 적지만 <b>하루 손익 흔들림이 2.97%(V2 4.16%)</b>로 작고, <b>6 ~ 12월 7달 중 6달이 +15% 이상</b>(6월 +30 · 7월 +31 · 8월 +1 · 9월 +21 · 10월 +19 · 11월 +50 · 12월 +19)이었습니다. 성격이 다른 SOXL ETF 2년(2024-04 ~ 2026-05, 비용 0.08%)에서도 샤프 1.27(V2 0.89), 투자 금액 대비 최대 낙폭 −29%(V2 −55%)로 더 안정적이었고(반전 개선 전 수치), 반전 개선으로 ETF 수익이 더 늘었습니다(수수료 0.05% 기준 +112% → +148%). 2026-12-25 저녁에 AI1 두 칸이 <b>50시간 이동평균 방향으로만</b> 들어가도록, 12-29에 합의 · 초반 칸이 <b>숏을 닫는 봉에 바로 롱으로 반전</b>하도록 고쳤습니다(아래 설명).',
		sections: [
			{ title: '왜 이렇게 설계했나', paras: [
				'목표는 V2처럼 상승 초반 롱 · 하락 초반 숏을 잡으면서 <b>달마다 고르게</b> 버는 것입니다. 1배에서 모든 달 +15% 이상은 연구한 어떤 조합으로도 나오지 않았지만(가장 나은 단일 전략도 최악의 달 +3.5%), 서로 다른 때 버는 전략을 섞으니 나쁜 달이 줄었습니다.',
				'<b>9월 개선 · 다툼 구간</b>: V2 초반 칸의 9월 손실은 대부분 한 방향으로 길게 가는 구간(50시간 이동평균 위 · 아래가 120시간 동안 4번 미만 바뀐 때)의 24시간 돌파였습니다. 이미 많이 간 뒤라 돌파 직후 되돌림에 털렸습니다. 그래서 초반 칸은 <b>방향이 자주 바뀌는 다툼 구간에서만</b> 새로 들어갑니다(전체 시간의 약 77%). 9월 V2 +2% → +9%, ETF 2년 샤프 0.95 → 1.24로 좋아졌고, 보는 기간 72 ~ 240시간 · 기준 \'28 ~ 32시간에 1번\' 범위가 고르게 좋았습니다.',
				'<b>AI전략1 두 칸</b>: AI1(슈퍼트렌드 · MACD)은 V2와 다른 때 법니다(하루 손익 상관 0.46, ETF 0.32). 9월에 AI1은 +37%였습니다. 투자 금액의 1/3을 AI1에 주니 하루 손익 흔들림이 V2의 0.7배로 줄었습니다. 다만 AI1 혼자서는 ETF 2년에서 약했으므로(샤프 0.40) V3의 장점은 주로 <b>고르게 만드는 효과</b>입니다.',
				'<b>AI1 칸 추세 방향 (12-25 개선)</b>: AI1 두 칸은 원래 방향 조건이 없어 50시간 이동평균 아래에서 롱(위에서 숏)을 사는 일이 7개월에 75번 있었습니다(예: 12-22 10시 롱 → 3시간 뒤 손절, 그 뒤 크게 하락). 이런 \'애매한 구간\' 거래를 막으려고 두 칸 모두 <b>이동평균 방향으로만</b> 들어가고, 슈퍼트렌드 칸은 <b>24봉 박스</b>(고저폭이 ATR의 5배보다 작음)에서 쉬게 했습니다. 추세 반대 진입 75 → 0번, 손절 88 → 49번, 4봉 안 손실 청산 86 → 52건으로 줄었고, ETF 2년 수익 +98% → +107%(샤프 1.16 → 1.27)로 좋아졌습니다. 선물 7개월 수익은 +166% → +154%로 조금 줄었습니다. 하락 시작에 숏을 더 빨리 넣으려고 돌파 기준을 짧게(8 ~ 20봉) · 종가 기준 · 봉 안 돌파로 바꾸는 것도 시험했지만, 가짜 돌파가 늘어 낙폭이 커지고 ETF 성과가 나빠져 넣지 않았습니다(초반 칸 24봉 돌파 그대로).',
				'<b>숏 청산 → 롱 반전 (12-29 개선)</b>: 숏을 닫는 조건(하락 합의가 25% 아래로 풀림 · 라인 합의 약화 · 가짜 돌파)은 대개 하락이 멈추고 반등이 시작될 때 나옵니다. 그런데 롱 진입 조건(합의 70% · 24봉 고점 돌파)을 다시 기다리면 반등 초반을 놓쳤습니다. 그래서 <b>숏을 닫는 봉에 같은 봉 종가로 바로 롱</b>에 들어갑니다. 반전 직후엔 합의가 0 근처라 일반 규칙(25% 미만 청산)이면 바로 닫히므로, 합의 칸 반전 롱은 합의가 25%에 닿을 때까지 <b>−50% 이하로 뒤집힐 때만</b> 닫고, 초반 칸 반전 롱은 확인을 <b>6봉</b> · 역행 보호를 <b>2 ATR</b>로 넉넉히 줍니다. 선물 7개월 +149% → +171%, ETF 2년(수수료 0.05%) +112% → +148%(투자 금액 대비 낙폭 −28.1% → −26.4%)로 좋아졌고, 선물 앞뒤 절반 · ETF 연도별(2024 · 2025 · 2026) · 슬리피지 5bp · 2배에서 모두 나아졌습니다. 롱 청산 때 숏으로 뒤집는 것(양방향)은 ETF에서 크게 나빠져(+112% → +73%) 넣지 않았습니다.',
				'<b>8월은 그대로 +0%</b>입니다: 8월은 하루 단위로 오르내림이 뒤집힌 시장(24시간 수익 자기상관 −0.25, 24시간 돌파 뒤 평균 −1.1 ATR)이라 추세를 따르는 모든 칸이 벌기 어려웠습니다. 9월(돌파 뒤 평균 +2.75 ATR)과 달리 규칙으로 고칠 수 있는 문제가 아니었습니다.',
			] },
			{ title: '전략 규칙', items: [
				'<b>네 칸</b>: 투자 금액을 ① 합의 칸 1/3 ② 초반 칸 1/3 ③ 슈퍼트렌드 칸 1/6 ④ MACD 칸 1/6 으로 나눠 SOXLUSDT 하나를 따로 거래합니다(실거래는 네 칸을 합친 순수량으로 주문).',
				'<b>① 합의 칸</b>: V2 합의 칸과 같습니다 — 50시간 이동평균 위면 롱만 · 아래면 숏만, MACD 4종 × 박스 4종 × 방향 전환 4종 = 64개 구성원 <b>합의 70% 이상이면 진입, 25% 아래로 약해지면 청산</b>.',
				'<b>② 초반 칸</b>: V2 초반 칸 규칙(24봉 고점 · 저점 돌파 진입 · 3봉 안 라인 합의 50% 확인 · 확인 전 1 ATR 역행 청산 · 확인 뒤 라인 합의 25% 미만 청산 · 라인 합의 70% 진입 · 수익 3.5 ATR 뒤 EMA8 역돌파 빠른 청산)에 <b>다툼 구간 조건</b>을 더했습니다: 최근 120봉(이 봉 포함) 동안 종가가 50시간 이동평균 위 ↔ 아래로 바뀐 횟수가 <b>4번 이상일 때만 새로 진입</b>합니다(돌파 진입 · 라인 합의 70% 진입 모두). 청산 규칙은 그대로입니다.',
				'<b>①② 공통</b>: 칸 금액(복리 ON이면 칸 자산) × 레버리지 전액 · 가격 손절 없음(봉 마감 판단만) · 봉 마감 시각이 뉴욕 금 17:00 ~ 월 04:00(미국장 휴장)이면 새 진입 없음.',
				'<b>숏 청산 → 롱 반전 (①②, 12-29 개선)</b>: ① 합의 칸은 숏이 \'추세 약화 (합의 25% 미만)\'로 청산되고 같은 봉에 일반 진입이 없으면 그 봉 종가에 롱으로 반전합니다. 반전 롱은 다음 봉부터 합의가 25% 이상이 되기 전까지는 <b>합의 −50% 이하일 때만 청산</b>하고(−70% 이하면 \'반대 추세 전환\'으로 숏 진입 가능), 25%에 닿은 뒤로는 일반 규칙입니다. ② 초반 칸은 숏이 추세 약화(라인 합의 25% 미만) · 가짜 돌파 보호 청산 · 돌파 확인 실패로 청산되고 같은 봉에 일반 진입이 없으며 다툼 구간이면 롱으로 반전합니다. 반전 롱은 <b>6봉 안 라인 합의 50% 확인 · 확인 전 2 ATR 역행 청산</b>(일반 진입은 3봉 · 1 ATR), 그 밖은 일반 규칙입니다. 뉴욕 금 17시 ~ 월 04시 마감 봉에는 반전하지 않고, LONG OFF면 반전도 없습니다. 롱 청산은 숏으로 뒤집지 않습니다.',
				'<b>③ 슈퍼트렌드 칸 · ④ MACD 칸</b>: AI전략1 두 슬리브 규칙에 진입 조건을 더했습니다(신호는 SOXLUSDT 선물 캔들). <b>진입 조건</b>: 종가가 50시간 이동평균(이 봉 포함) 위면 롱 신호만, 아래면 숏 신호만 받고, ③ 슈퍼트렌드 칸은 최근 24봉 고저폭이 ATR14의 5배보다 작으면(박스) 들어가지 않습니다. ③ 슈퍼트렌드(10, 3) 방향 전환 + EMA100 필터 · 손절 1 ATR ④ MACD(12, 26, 9) 교차 · 손절 2 ATR. 수량 = 손절에 걸리면 칸 금액의 1.5%를 잃는 크기(칸 자산 × 레버리지 이하), +1.5N에서 1/3 분할 익절 뒤 손절을 진입가 −0.3N(숏은 +0.3N)으로 올리고, 48봉이 지나면 종가에 청산합니다. 휴장 · 다툼 구간 규칙은 없습니다(청산 규칙은 AI전략1과 같음).',
				'<b>이력</b>: 시작일 전 1년 봉까지 받아 지표를 계산합니다(실거래와 같은 값). 거래 · 자산은 시작일부터.',
			] },
			{ title: '진입 금액 기준 (포지션 크기는 이렇게 정합니다)', items: [
				'<b>한 줄 요약</b>: 투자 금액을 네 칸으로 나눕니다(① 합의 1/3 · ② 초반 1/3 · ③ 슈퍼트렌드 1/6 · ④ MACD 1/6). ①② 칸은 <b>칸 금액 × 레버리지 전액</b>, ③④ 칸은 <b>손절에 걸리면 칸 금액의 1.5% × 레버리지를 잃는 크기</b>로 들어갑니다.',
				'<b>계산</b>: ①② 수량 = 칸 금액(복리 ON: 칸 자산) × 레버리지 ÷ 가격(칸 자산 × 레버리지 이하). ③④ 수량 = min(칸 금액 × 1.5% ÷ 손절 거리 × 레버리지, 칸 자산 × 레버리지 ÷ 가격), 손절 거리 = ③ 1 ATR · ④ 2 ATR. +1.5N에서 1/3 익절하면 남은 수량은 2/3입니다. 모두 거래소 수량 단위(0.01개)로 내립니다.',
				'<b>예시</b> (투자 금액 200 USDT · 2배 · SOXL 36 USDT · ATR 0.36): ① 합의 칸 66.7 USDT × 2 ÷ 36 ≈ 3.70개 ≈ <b>133 USDT</b> 포지션(증거금 약 67 USDT). ④ MACD 칸 33.3 USDT × 1.5% ÷ 0.72(2 ATR) × 2 ≈ 1.38개 ≈ <b>50 USDT</b>(증거금 약 25 USDT) — 손절에 걸리면 약 1 USDT 손실.',
				'<b>비어 있는 금액</b>: ①② 칸이 쉬는 동안(신호 없음 · 뉴욕 금 17시 ~ 월 04시 새 진입 없음)과 ③④ 칸이 작게 들어갈 때는 투자 금액의 일부만 쓰입니다.',
				'<b>레버리지</b>: ①②는 레버리지만큼 포지션과 손익이 커지고, ③④도 수량에 레버리지를 곱하므로 손절 손실이 그 배수만큼 커집니다. 연구 권장은 1배입니다.',
			] },
			{ title: '검증 결과', items: [
				'<b>숏 청산 → 롱 반전 (12-29)</b>: SOXL 선물 2026-05-29 ~ 12-29 1배 · 복리 OFF +149.2% → <b>+170.7%</b>(투자 금액 대비 낙폭 −15.0% → −16.9%, 311 → 366건, 최악의 하루 −11.3% → −8.7%). SOXL ETF 2024-04 ~ 2026-05(수수료 0.05%) +111.9% → <b>+148.4%</b>(−28.1% → −26.4%). 선물 2배 · 복리 OFF +299% → +342%(−30.0% → −33.7%), 복리 ON +375% → +566%(−40.9% → −54.0%). 롱만 · 숏만은 반전이 없어 그대로(롱만 +41% · 숏만 +108%). 강제 청산 0건.',
				'<b>SOXL ETF 정규장 1시간봉 2024-04 ~ 2026-05</b>(비용 한쪽 0.08%, 반전 개선 전): +107% · 샤프 1.27 · 투자 금액 대비 최대 낙폭 −29% · 26달 중 19달 플러스 · 최악의 달 −17%. 같은 계산으로 V2는 샤프 0.89 · −55%, 개선 전 V3는 +98% · 샤프 1.16 · −31%였습니다.',
				'반전 개선 전(선물 12-24까지): 복리 ON +403%(투자 금액 대비 −39%), 2배 · 복리 OFF +308%(투자 금액 대비 −30%), 3배 +463%(−45%), 수수료 0.1% +147%. 롱만 +43% · 숏만 +111%. 강제 청산 0건.',
				'최근: 11-24 이후 +34%(V2 +30%), 그 사이 투자 금액 대비 낙폭 −7.5%(V2 −20%).',
				'연구 엔진 · 이 앱 · 실거래 프로그램의 계산이 거래 단위까지 일치합니다(아래 \'봉 안 순서\' 경우 제외).',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: [
				'<b>숏에서 번 돈이 많습니다</b>: 연구 기간 SOXL 선물이 크게 내린 시기라 롱만 +43%, 숏만 +111%였습니다. 상승장이 길게 이어지면 수익이 줄 수 있습니다.',
				'<b>거래소 손절 주문이 없습니다</b>: 네 칸이 순포지션 하나를 나눠 쓰므로, 슈퍼트렌드 · MACD 칸의 손절 · 1/3 분할 익절은 프로그램이 2초마다 감시합니다(거래소 손절 주문 하나로 닫으면 손절이 없는 합의 · 초반 칸까지 닫히기 때문). 프로그램이 꺼져 있으면 아무 손절도 동작하지 않으니 PC를 켜 두세요.',
				'<b>봉 안 순서</b>: 시뮬레이터는 1시간봉의 시가 · 고가 · 저가 · 종가만 알기 때문에, 슈퍼트렌드 · MACD 칸의 손절가와 목표가가 한 봉 안에 모두 닿으면 손절로 보고, 1/3 익절한 봉에서는 올린 손절을 다음 봉부터 봅니다. 실거래는 실제 가격 순서대로 처리하므로 이런 봉(연구 7개월에 몇 번)에서는 결과가 조금 다를 수 있습니다.',
				'<b>최소 투자 금액</b>: 슈퍼트렌드 · MACD 칸은 칸 금액(1/6)의 1.5% 위험으로 수량을 정해 주문이 작습니다. 1/3 분할 익절까지 바이낸스 최소 주문(5 USDT)을 넘기려면 투자 금액 × 레버리지 약 <b>800 USDT 이상</b>을 권장합니다(못 미치면 실거래는 분할 익절을 건너뛰고 손절만 올려 시뮬레이터와 달라짐 · 약 350 USDT 미만이면 진입도 건너뜀).',
				'<b>가격 손절 없음(①②)</b>: 합의 · 초반 칸은 봉 마감 판단만 하므로 한 시간 안의 급변을 그대로 받습니다(최악의 하루 −8.7%, 반전 개선 전 −11.3%). 레버리지 1배를 권장합니다.',
				'<b>반전 롱</b>: 숏을 닫는 봉에 바로 롱에 들어가므로 거래가 늘고(7개월 311 → 366건, 수수료 약 +1.8%p) 하락이 이어지면 반전 롱이 손실로 닫힙니다(합의 칸은 합의 −50%까지 버팀). 낙폭도 조금 커졌습니다(투자 금액 대비 −15.0% → −16.9%, 복리 ON −40.9% → −54.0%).',
				'<b>8월 같은 시장</b>: 하루 단위로 오르내림이 뒤집히는 시장에서는 네 칸 모두 거의 벌지 못합니다(8월 +0%).',
				'연구 기간이 선물 7개월 + ETF 2년으로 짧고, 다툼 구간 조건 · AI1 칸 진입 조건 · 반전 규칙(합의 −50% · 6봉 · 2 ATR)은 이 기간을 보고 고른 값입니다. 이후 시장 성격이 바뀌면 성과가 달라질 수 있습니다.',
			] },
		],
	},

	turtle3: {
		title: '터틀전략3 (SOXLB 1시간봉 전용 최적화)',
		tagline: '터틀전략1을 SOXLBUSDT 1시간봉에 맞춰 최적화한 고정 파라미터',
		tags: ['단일 종목', 'SOXLBUSDT', '1시간봉 전용', '롱·숏', '분할 익절'],
		stats: [['수익률', '+32.6%', 'positive'], ['MDD', '-7.8%', 'negative'], ['승률', '62%'], ['거래 수', '95건'], ['검증 구간', '+5.7%', 'positive']],
		lead: 'SOXLB 1시간봉(2026-07-07 ~ 2026-12-11) 기준 <b>+32.6%, MDD −7.8%, 승률 62%, 95건</b>입니다.',
		sections: [
			{ title: '왜 이렇게 설계했나', paras: ['랜덤 3만 개와 전수 3.4만 개 조합을 앞 70% 학습 / 뒤 30% 검증으로 탐색했습니다. 한 조합의 최고점이 아니라 학습·검증·전체에서 모두 꾸준히 좋은 값을 골랐고, 이웃 설정도 전부 검증 구간 수익을 확인했습니다.', 'SOXLB는 짧은 돌파에 반응이 빠르고, 거래량이 받쳐 주는 돌파가 더 신뢰할 만했습니다.'] },
			{ title: '전략 규칙', items: [
				'<b>진입</b>: 종가가 직전 15봉 최고가를 넘으면 롱, 최저가를 깨면 숏입니다. EMA100 방향과 같고 거래량이 20봉 평균 이상일 때만 들어갑니다.',
				'<b>청산</b>: 반대쪽 10봉 채널 이탈 시 종가 청산, 손절 2N(N = ATR20). +1.5N에서 1/3 분할 익절 후 손절을 진입가 −0.3N으로 올립니다.',
				'<b>자금</b>: 손절까지의 손실이 자산의 1%가 되도록 수량을 정합니다.',
			] },
			{ title: '검증 결과', items: [
				'검증 구간(뒤 30%) <b>+5.7%</b>였습니다.',
				'롱만 +2%, 숏만 +28.8%로, 이 기간 수익 대부분은 숏에서 나왔습니다.',
				'RSI 필터, ADX 필터, 미국장 시간 제한, 주말 제외, 추적 손절, 시간 손절은 효과가 없거나 오히려 나빠져 넣지 않았습니다.',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: ['SOXLB 1시간봉 전용 파라미터입니다. 다른 종목에 적용하면 경고가 표시되며 성과가 크게 다를 수 있습니다.', '약 5개월 데이터로 최적화한 값이라 이후 기간 성과는 달라질 수 있습니다.'] },
		],
	},
	turtle2: {
		title: '터틀전략2 (터틀전략1 개선판)',
		tagline: '원조 터틀 시스템 2 + EMA200 추세 필터 + 분할 익절 · 고정 규칙(최적화 없음) · 승률 50% 이상 목표',
		tags: ['모든 종목', '모든 봉 간격', '롱·숏', '분할 익절', '고정 규칙'],
		stats: [['평균 수익률', '+6.7%', 'positive'], ['평균 MDD', '-9.8%', 'negative'], ['평균 승률', '63%'], ['승률 50%↑ 구간', '94%'], ['터틀전략1 대비', '+3.2% → +6.7%']],
		lead: '7개 코인 × 3개 봉 간격 × 3개 1년 구간(총 63개 구간) 평균 <b>+6.7%, 승률 63%, MDD −9.8%</b>입니다. 같은 구간 터틀전략1은 +3.2%, 승률 36%, MDD −12.7%였습니다.',
		sections: [
			{ title: '왜 이렇게 설계했나', paras: ['터틀전략1의 가장 큰 약점은 낮은 승률(약 36%)과 횡보장에서의 잦은 손절입니다. 그래서 큰 추세 방향(EMA200)과 같은 쪽 돌파만 받고, 수익이 조금 나면 일부를 먼저 확정해 남은 물량을 사실상 본전 이상으로 만드는 방식으로 고쳤습니다.', '거래 내역은 포지션 1건을 1거래로 기록하므로 분할 익절 때문에 승률이 부풀려지지 않습니다.'] },
			{ title: '전략 규칙', items: [
				'<b>진입</b>: 종가가 직전 55봉 최고가를 넘고 EMA200 위면 롱, 55봉 최저가를 깨고 EMA200 아래면 숏입니다.',
				'<b>청산</b>: 반대쪽 20봉 채널 이탈 시 종가 청산, 초기 손절 2N(N = ATR20).',
				'<b>분할 익절</b>: +1.5N에 닿으면 1/3을 익절하고, 남은 물량의 손절을 진입가 −0.3N으로 올립니다(포지션 전체는 수익 확정).',
				'<b>자금</b>: 손절까지의 손실이 자산의 1%가 되도록 수량을 정합니다.',
			] },
			{ title: '검증 결과', items: ['BTC·ETH·SOL·BNB·XRP·DOGE·ADA, 1시간/4시간/일봉, 최근 3년을 1년씩 나눈 63개 구간에서 시험했습니다.', '63개 구간 중 94%에서 승률 50% 이상이었고, 평균 수익과 낙폭 모두 터틀전략1보다 좋았습니다.'] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: ['55봉 돌파라 거래가 드물고, 짧은 기간에서는 거래가 거의 없을 수 있습니다.', '개별 구간에서는 승률이 50% 미만일 수 있으며, 이 경우 실행 결과에 경고가 표시됩니다.'] },
		],
	},
	turtle: {
		"title": "터틀전략 1_VER1.2 (BTC)",
		"tagline": "BTC 5년(2021-12 ~ 2026-12) 30분봉 최적화 · 직전 5봉 돌파 + 50일 이동평균 방향 + 변동성 확대 · 익절 2.75N / 손절 4.5N 고정 · 투자 금액 전액 진입",
		"tags": [
			"BTCUSDT 기준",
			"30분봉 전용",
			"롱·숏",
			"승률 65% · 월 20회",
			"보조 지표 2개 (50일 이동평균 · ATR)",
			"레버리지 3배 · 복리 OFF 권장",
			"실제 펀딩비 반영",
			"실거래와 거래 단위 일치 검증"
		],
		"stats": [
			[
				"5년 수익률 (1배·복리 OFF)",
				"+121.6%",
				"positive"
			],
			[
				"MDD",
				"−25.8%",
				"negative"
			],
			[
				"승률",
				"65.3%"
			],
			[
				"거래 수",
				"1,236건 (월 20.6건)"
			],
			[
				"3배·복리 OFF (권장)",
				"+363.2%",
				"positive"
			],
			[
				"5배·복리 OFF",
				"+601.9%",
				"positive"
			]
		],
		"lead": "바이낸스 BTCUSDT 현물 30분봉 5년(2021-12-16 ~ 2026-12-15), 실제 선물 펀딩비, 수수료 0.05%, 투자 금액 $1,000 기준입니다. 목표 <b>승률 60% 이상 · 월 15회 이상 · 롱/숏 모두 거래 · 수익 최대</b>를 모두 만족합니다: <b>승률 65.3%</b>, <b>월 20.6회</b>, 롱 635건 +57.0% · 숏 601건 +62.6%, <b>1배·복리 OFF +121.6%</b>, <b>3배·복리 OFF +363.2%</b>. 같은 기간 BTC 단순 보유는 −6.3%였고, 5년 중 <b>모든 해가 수익</b>이었습니다.",
		"sections": [
			{
				"title": "전략 규칙",
				"items": [
					"<b>봉</b>: 30분봉. 매시 00분·30분에 봉이 마감되면 바로 판단합니다.",
					"<b>롱 진입</b>: 종가가 직전 5봉 최고가를 넘고(터틀 돌파), 종가가 50일 이동평균(30분봉 2,400개 종가의 단순 평균) 위이고, 변동성이 커지는 중(N > ATR100)일 때 그 봉 종가에 진입합니다.",
					"<b>숏 진입</b>: 종가가 직전 5봉 최저가를 깨고, 종가가 50일 이동평균 아래이고, 변동성이 커지는 중일 때.",
					"<b>N</b>: 터틀의 N = 최근 20봉 True Range 평균(ATR20). <b>변동성 확대</b> = 최근 20봉 평균 변동폭이 최근 100봉 평균 변동폭보다 큼.",
					"<b>익절</b>: 진입 종가 ± 2.75N, <b>손절</b>: 진입 종가 ∓ 4.5N. 둘 다 진입할 때 정하고 옮기지 않습니다(실거래는 거래소 조건부 주문). 한 봉에서 둘 다 닿으면 손절로 계산합니다(보수적).",
					"<b>수량</b>: 투자 금액(복리 ON이면 자산) × 레버리지 전액. 포지션은 한 번에 하나, 청산한 봉에는 다시 진입하지 않습니다.",
					"익절 거리(2.75N)가 손절 거리(4.5N)보다 가까워서 자주 이기고(65%), 질 때는 크게 집니다. 돌파 방향으로 조금 더 가는 경우가 많다는 점을 이용합니다."
				]
			},
			{
				"title": "목표와 결과 (5년 · 1배 · 복리 OFF)",
				"paras": [
					"<table style=\"border-collapse:collapse;margin:6px 0 10px;font-size:13px\"><tr><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">조건</th><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">목표</th><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">결과</th></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">승률</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">60% 이상</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\"><b>65.3%</b> (롱 64.9% · 숏 65.7%)</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">거래 횟수</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">월 15회 이상</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\"><b>월 20.6회</b> (5년 1,236건)</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">롱 / 숏</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">모두 거래</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">롱 635건 +57.0% · 숏 601건 +62.6%</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">수익</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">최대 (MDD 미고려)</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+121.6% (MDD −25.8%) · 3배 +363.2% · 5배 +601.9%</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">단순 보유</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">-</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−6.3% (보유 중 낙폭 훨씬 큼)</td></tr></table>"
				]
			},
			{
				"title": "연도별 결과 (1배 · 복리 OFF)",
				"paras": [
					"<table style=\"border-collapse:collapse;margin:6px 0 10px;font-size:13px\"><tr><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">기간</th><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">VER1.2</th><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">승률</th><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">월 거래</th><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">BTC 등락</th></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">2021-12 ~ 2022-12</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+56.3%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">65.0%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">19.5회</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−63.3%</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">2022-12 ~ 2023-12</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+6.2%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">63.4%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">19.6회</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+142.9%</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">2023-12 ~ 2024-12</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+15.3%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">67.4%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">19.7회</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+143.4%</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">2024-12 ~ 2025-12</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+2.2%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">64.4%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">21.8회</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−16.7%</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">2025-12 ~ 2026-12</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+39.6%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">66.3%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">22.5회</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−48.2%</td></tr></table>",
					"급락장(2022 · 2026)에서 크게 벌고, 강한 상승장(2023 · 2024)에서는 작게 법니다. 상승장에서는 50일 이동평균 아래 숏이 줄고 롱 돌파 후 되돌림이 잦기 때문입니다."
				]
			},
			{
				"title": "레버리지 · 복리 (5년)",
				"paras": [
					"<table style=\"border-collapse:collapse;margin:6px 0 10px;font-size:13px\"><tr><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">레버리지</th><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">복리 OFF</th><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">MDD</th><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">복리 ON</th><th style=\"border:1px solid #d0d7de;padding:3px 8px;background:#f3f5f7\">MDD</th></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">1배</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+121.6%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−25.8%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+134.9%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−47.7%</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">2배</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+242.7%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−35.4%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+160.3%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−80.6%</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\"><b>3배 (권장)</b></td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\"><b>+363.2%</b></td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−40.4%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+30.1%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−96.1%</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">4배</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+482.9%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−45.2%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−72.5%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−99.6%</td></tr><tr><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">5배</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">+601.9%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−50.1%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−97.8%</td><td style=\"border:1px solid #d0d7de;padding:3px 8px;text-align:right\">−100%</td></tr></table>",
					"<b>복리는 OFF를 권장합니다.</b> 거래가 많고(월 20회) 한 번 질 때 크게 지는 구조라, 복리로 자산이 커진 뒤의 손실이 수익을 갉아먹어 2배부터는 복리 OFF보다 결과가 나쁩니다. 복리 OFF에서는 수익이 레버리지에 거의 비례하고, 5년 동안 5배까지 강제 청산은 한 번도 없었습니다. 다만 한 번에 크게 갭이 난 거래(1배 기준 최악 −12.3%)가 5배에서는 투자 금액의 약 60%이므로, 기본 권장은 3배로 두었습니다."
				]
			},
			{
				"title": "어떻게 만들었나 (과최적화 방지)",
				"items": [
					"<b>1단계 · 후보 구조</b>: 터틀 돌파 + 목표 익절 / 터틀 추세 안의 눌림목 / 터틀 수프(돌파 실패 역매매) 3가지를 30분 · 1 · 2 · 4시간봉에서 시험했습니다. 4시간봉 · 2시간봉은 월 15회 이상 · 승률 60% 이상이면서 수익인 설정이 없었고(수수료 0.1%/왕복이 수익을 넘음), <b>돌파 + 목표 익절</b>만 1시간봉 · 30분봉에서 조건을 만족했습니다.",
					"<b>2단계 · 앞 3년으로 고르고 뒤 2년으로 검증</b>: 앞 3년(2021-12 ~ 2024-12)에서 고른 설정을 뒤 2년에 그대로 적용해도 수익이 나는지 봤습니다. 최종 설정은 앞 3년 +78% · 뒤 2년 +44%입니다(연구용 계산 기준).",
					"<b>3단계 · 주변 설정 확인</b>: 돌파 봉 수 · 이동평균 길이 · 익절 · 손절 · 변동성 기준을 한 칸씩 바꾼 9가지가 모두 승률 60% · 월 15회 조건을 만족하고 수익이었습니다(+4% ~ +116%).",
					"<b>4단계 · 봉 시작 시각</b>: 30분봉을 15분 밀어서 만들어도 같은 규칙이 +97% ~ +109%였습니다. 특정 시각에만 맞춘 결과가 아닙니다.",
					"<b>5단계 · 단순화</b>: 지수이동평균 대신 단순이동평균(실거래와 시뮬레이터가 정확히 같은 값), 변동성 기준은 배수 없이 'N > ATR100'으로 했습니다. 이렇게 단순하게 한 설정이 5년 모든 해에서 수익이라 최종으로 골랐습니다."
				]
			},
			{
				"title": "실거래와 시뮬레이션 일치",
				"items": [
					"시뮬레이터(JS)와 실거래 프로그램(Python)이 같은 계산식(직전 고정 봉 수의 단순 합)을 같은 순서로 씁니다. 5년치 30분봉 · 실제 펀딩비로 8가지 설정(1 · 2 · 3 · 5 · 10배, 복리 ON/OFF, 롱만 · 숏만)을 돌려 거래 1,236건의 진입 · 청산 시각, 가격, 수량, 손익이 소수점까지 같았습니다.",
					"실거래 엔진을 가상 거래소에 붙여 한 봉씩 재생해도(익절 · 손절 조건부 주문 발동 포함) 거래와 보유 포지션이 시뮬레이션과 같았습니다.",
					"실거래는 50일 이동평균 계산을 위해 최근 2,400봉 이상을 바이낸스에서 받아 씁니다(시뮬레이터도 시작일 전 2,400봉을 함께 받음).",
					"이전 버전(VER1.1 · 12시간봉)으로 실행 중이던 봇은 보유 포지션을 그 규칙대로 마무리한 뒤 VER1.2로 바뀌고, 비교 화면은 바뀐 뒤의 거래부터 맞춰 봅니다."
				]
			},
			{
				"title": "결과를 볼 때 감안할 점",
				"warn": true,
				"items": [
					"<b>익절 거리에 민감합니다.</b> 2.75N → 2.5N으로 줄이면 5년 +4%로 크게 떨어집니다(수수료 비중 증가). 거래가 많아 수수료(왕복 0.1%)가 성과에 큰 영향을 줍니다. 실제 수수료가 더 높으면(BNB 할인 없이 VIP0 시장가 0.05% 기준) 결과가 나빠집니다.",
					"수익이 급락장(2022 · 2026)에 몰려 있습니다. 2023 · 2025년은 +6% · +2%로 거의 본전이었습니다.",
					"질 때는 크게 집니다(손절 4.5N vs 익절 2.75N). 1배 기준 한 거래 최악 −12.3%(손절가를 갭으로 넘어선 경우)가 있었습니다. 레버리지를 높일수록 이 위험이 그대로 커집니다.",
					"실거래는 봉 마감 직후 시장가로 진입하고 익절 · 손절도 시장가 조건부 주문이라, 체결가가 시뮬레이션(종가 · 주문가)과 조금 다를 수 있습니다(슬리피지). 거래가 많아 작은 차이도 쌓입니다.",
					"BTC 5년 데이터로 정한 규칙입니다. 다른 종목이나 앞으로의 시장에서는 결과가 달라질 수 있습니다."
				]
			}
		]
	},
	turtleSupplement1: {
		title: '터틀전략 - 보완1',
		tagline: '터틀전략1 + 손실 중 추세 반전 조기 청산 (방어형)',
		tags: ['모든 종목', '모든 봉 간격', '롱·숏', '손실 제한'],
		lead: '터틀전략1과 진입은 같고, <b>손실 중인 포지션에서 추세 반전이 확인되면 손절가에 닿기 전에 먼저 빠져나오는</b> 규칙 하나를 더한 방어형 보완입니다. 물타기나 추가 진입은 하지 않습니다.',
		sections: [
			{ title: '전략 규칙', items: [
				'<b>진입·기본 청산</b>: 터틀전략1과 같습니다(20봉 돌파 진입, 10봉 채널 청산, 2N 추적 손절, 위험 1%).',
				'<b>조기 청산</b>: 롱이 손실 중이고 종가가 EMA20 아래이며 EMA20이 내려가고 있으면 바로 청산합니다(숏은 반대). 거래 내역에 \'손실보완 EMA 반전\'으로 표시됩니다.',
			] },
			{ title: '결과 확인', items: ['실행하면 같은 구간의 기본 터틀 결과와 보완1 결과를 나란히 보여주고, 조기 청산 건수도 표시합니다.'] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: ['손실을 줄이는 대신, 잠깐 밀렸다가 다시 크게 가는 추세를 놓칠 수 있습니다.'] },
		],
	},
	turtleSupplement2: {
		title: '터틀전략 - 보완2',
		tagline: '실행할 때마다 앞 70% 구간에서 터틀 설정을 탐색하고 뒤 30%로 검증',
		tags: ['모든 종목', '모든 봉 간격', '롱·숏', '자동 최적화'],
		lead: '고정 규칙이 아니라, <b>선택한 종목·기간에 맞춰 터틀 설정을 자동으로 고르는</b> 전략입니다. 앞 70% 구간에서 가장 좋은 설정을 찾고, 쓰지 않은 뒤 30% 구간 성과를 함께 보여줍니다.',
		sections: [
			{ title: '탐색 범위', items: [
				'돌파 진입 20/30/40/55봉 · 채널 청산 5/10/15봉(진입보다 짧게) · ATR 추적 손절 1.5/2/2.5/3배.',
				'EMA 추세 필터 없음/50/100/150 · ADX 필터 없음/15/20 이상 · 거래당 위험 0.5%/1%.',
				'점수 = 수익률 + 승률 × 0.15 − |MDD| × 0.35. 학습 구간 거래가 8건 미만인 설정은 제외합니다.',
			] },
			{ title: '결과 확인', items: ['실행하면 고른 설정, 기본 터틀 결과, 학습 구간 성과, 미사용 검증 구간 성과를 함께 보여줍니다.'] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: ['학습 구간에서 가장 좋은 설정을 고르므로 학습 구간 성과는 낙관적입니다. 검증 구간 성과를 더 믿을 만한 지표로 보세요.', '같은 종목이라도 기간을 바꾸면 선택되는 설정이 달라질 수 있습니다.'] },
		],
	},
	ma: {
		title: '이동평균 골든크로스',
		tagline: '10봉·20봉 단순이동평균 교차 · 항상 시장에 머무는 반전형',
		tags: ['모든 종목', '모든 봉 간격', '롱·숏', '손절 없음'],
		lead: '짧은 이동평균이 긴 이동평균을 위로 뚫으면(골든크로스) 롱, 아래로 뚫으면(데드크로스) 숏으로 <b>포지션을 뒤집는</b> 가장 기본적인 추세 전략입니다.',
		sections: [
			{ title: '전략 규칙', items: [
				'<b>신호</b>: 직전 10봉 평균이 직전 20봉 평균을 위로 넘으면 골든크로스, 아래로 내려가면 데드크로스입니다.',
				'<b>진입·청산</b>: 반대 교차가 나오면 현재 포지션을 청산하고 반대 방향으로 진입합니다(해당 방향이 OFF면 청산만).',
				'<b>자금</b>: 거래마다 자산의 약 50%를 투입합니다(위험 1% ÷ 가정 손절폭 2%).',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: ['손절 주문이 없어 교차가 늦게 나오면 손실이 커질 수 있습니다. 레버리지를 높이면 강제청산 위험이 큽니다(레버리지 10배 이상에서 강제청산 사례 확인).', '횡보장에서는 교차가 자주 나와 수수료와 연속 손실이 쌓입니다.'] },
		],
	},
	aiTrend: {
		title: 'AI 추세추정전략',
		tagline: 'EMA 추세 + 방향성 지표(DMI/ADX) · 실행할 때마다 앞 70% 구간에서 설정 탐색',
		tags: ['모든 종목', '모든 봉 간격', '롱·숏', '자동 최적화'],
		lead: '빠른 EMA와 느린 EMA, 방향성 지표(+DI/−DI)와 추세 강도(ADX)가 <b>모두 같은 방향을 가리킬 때만</b> 추세에 올라타고, 조건이 깨지면 빠져나오는 전략입니다.',
		sections: [
			{ title: '전략 규칙', items: [
				'<b>롱 진입</b>: 빠른 EMA > 느린 EMA, 종가 > 빠른 EMA, +DI > −DI, ADX가 기준 이상일 때. 숏은 반대입니다.',
				'<b>청산</b>: 위 조건이 하나라도 깨지면(\'추세 약화\') 또는 ATR 추적 손절에 닿으면 청산하고, 반대 조건이 성립하면 바로 반대로 진입합니다.',
				'<b>자금</b>: 손절까지의 손실이 자산의 1%가 되도록 수량을 정합니다.',
			] },
			{ title: '탐색 범위', items: ['빠른 EMA 8/12/16 × 느린 EMA 30/45/60/90 × ADX 15/20/25 × 손절 1.5/2/2.5 ATR = 108개 설정.', '앞 70%에서 점수(수익률 + 승률 × 0.15 − |MDD| × 0.35)가 가장 높은 설정을 고르고, 뒤 30% 검증 성과를 함께 보여줍니다.'] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: ['학습 구간 성과는 낙관적입니다. 미사용 검증 구간 성과를 기준으로 판단하세요.'] },
		],
	},
	aiHighWin: {
		title: 'AI 높은승률전략',
		tagline: '추세 방향의 눌림목 매수/반등 매도 · 짧은 목표가 · 학습 구간 승률 80% 이상 설정 우선',
		tags: ['모든 종목', '모든 봉 간격', '롱·숏', '자동 최적화', '고승률형'],
		lead: '큰 추세 방향은 EMA로 정하고, 그 추세 안에서 <b>RSI로 일시적으로 과하게 밀린 지점</b>에 들어가 작은 목표가에서 빨리 익절하는 고승률형 전략입니다.',
		sections: [
			{ title: '전략 규칙', items: [
				'<b>롱 진입</b>: 빠른 EMA > 느린 EMA(상승 추세)이고 RSI가 기준 이하로 내려왔을 때. 숏은 하락 추세에서 RSI가 (100 − 기준) 이상일 때입니다.',
				'<b>청산</b>: 진입가 ± 목표(0.4~0.8 ATR)에 닿으면 익절, 손절(1.5~2 ATR)에 닿으면 손절합니다.',
				'<b>자금</b>: 손절까지의 손실이 자산의 1%가 되도록 수량을 정합니다.',
			] },
			{ title: '탐색 범위', items: ['빠른 EMA 20/50/100(느린 EMA는 최소 100) × RSI 7/14 × 기준 25/30/35/40 × 목표 0.4/0.6/0.8 ATR × 손절 1.5/2 ATR.', '앞 70%에서 승률 80% 이상인 설정 중 수익률이 가장 높은 것을 고르고, 없으면 승률이 가장 높은 설정을 씁니다.'] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: ['목표(최대 0.8 ATR)보다 손절(1.5~2 ATR)이 넓어, 승률이 높아도 몇 번의 손절로 수익이 사라질 수 있습니다. 승률보다 누적 수익률과 MDD를 함께 보세요.'] },
		],
	},
};
function renderStrategyGuide() {
	const value = $('strategy').value, label = $('strategy').selectedOptions[0]?.textContent ?? value;
	const guide = STRATEGY_GUIDES[value] ?? { title: label, tagline: '', sections: [{ title: '소개', paras: ['이 전략의 자세한 소개가 아직 없습니다.'] }] };
	$('strategyDialogTitle').textContent = guide.title;
	$('strategyDialogTagline').textContent = guide.tagline || '';
	const tags = guide.tags?.length ? `<div class="guide-tags">${guide.tags.map(tag => `<span>${tag}</span>`).join('')}</div>` : '';
	const stats = guide.stats?.length ? `<div class="guide-stats">${guide.stats.map(([name, value, cls]) => `<div><span>${name}</span><strong class="${cls || ''}">${value}</strong></div>`).join('')}</div>` : '';
	const lead = guide.lead ? `<p class="guide-lead">${guide.lead}</p>` : '';
	const sections = guide.sections.map(section => `<h3${section.warn ? ' class="warn"' : ''}>${section.title}</h3>${(section.paras || []).map(text => text.startsWith('<table') ? text : `<p>${text}</p>`).join('')}${section.items ? `<ul>${section.items.map(item => `<li>${item}</li>`).join('')}</ul>` : ''}`).join('');
	$('strategyDialogBody').innerHTML = tags + stats + lead + sections;
}
$('strategyInfo').addEventListener('click', () => {
	renderStrategyGuide();
	const dialog = $('strategyDialog');
	if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
	$('strategyDialogBody').scrollTop = 0; dialog.scrollTop = 0;
});
$('strategyDialogClose').addEventListener('click', () => $('strategyDialog').close());
$('strategyDialog').addEventListener('click', event => { if (event.target === $('strategyDialog')) $('strategyDialog').close(); }); // 바깥(배경) 클릭 시 닫기

/* ---------- 일별·월별 → 기간 상세 (투자 성과 · 청산 거래) ---------- */
let LAST_RESULT = null;
const usd = value => `${value >= 0 ? '+' : '-'}$${Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
function openPeriodDetail(row) {
	if (!LAST_RESULT) return;
	const period = row.dataset.period, amount = Number(row.dataset.amount), rate = Number(row.dataset.rate), isMonth = period.length === 7;
	const initial = LAST_RESULT.initial ?? INITIAL_EQUITY;
	const inPeriod = LAST_RESULT.trades.filter(t => new Date(t.exitTime).toISOString().startsWith(period)).sort((a, b) => a.exitTime - b.exitTime);
	const points = LAST_RESULT.equityCurve.filter(p => new Date(p.time).toISOString().startsWith(period));
	const realized = inPeriod.reduce((sum, t) => sum + t.pnl, 0), wins = inPeriod.filter(t => t.pnl > 0).length;
	const money = v => `<span class="${v >= 0 ? 'positive' : 'negative'}">${usd(v)}</span>`, pct = v => `<span class="${v >= 0 ? 'positive' : 'negative'}">${formatPct(v)}</span>`;
	const card = (label, value, sub) => `<div><span>${label}</span><b>${value}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;
	const from = points[0]?.time, to = points[points.length - 1]?.time;
	const days = from != null ? Math.max(1, Math.round((to - from) / DAY) + (isMonth ? 1 : 0)) : 0;
	const perf = `<div class="period-perf">${[
		card('투자 성과 (실현 + 미실현)', money(amount), `${pct(rate)} 기간 시작 자산 기준 · ${pct(amount / initial * 100)} 투자 금액 $${fmtUsd(initial)} 기준`),
		card('실현 손익 (청산 거래)', money(realized), `${inPeriod.length}건${inPeriod.length ? ` · 승률 ${(wins / inPeriod.length * 100).toFixed(1)}%` : ''}`),
		card('미실현 손익 변화', money(amount - realized), '기간 말 보유 포지션 평가 변화 등'),
		card('투자 기간', from != null ? (isMonth ? `${days}일` : '1일') : '-', from != null ? `${formatDateTime(from)} ~ ${formatDateTime(to)}` : ''),
	].join('')}</div>`;
	const list = inPeriod.length ? `<h3>청산 거래 (${inPeriod.length}건)</h3><div class="table-wrap detail-table"><table>
		<thead><tr><th>진입시각</th><th>청산시각</th>${inPeriod.some(t => t.symbol) ? '<th>종목</th>' : ''}<th>포지션</th><th>진입가</th><th>청산가</th><th>청산 사유</th><th>PnL</th></tr></thead>
		<tbody>${[...inPeriod].reverse().map(t => `<tr><td>${new Date(t.entryTime).toLocaleString('ko-KR')}</td><td>${new Date(t.exitTime).toLocaleString('ko-KR')}</td>${inPeriod.some(x => x.symbol) ? `<td>${t.symbol ?? '-'}</td>` : ''}<td class="${t.side === '롱' ? 'positive' : 'negative'}">${t.side}</td><td>${formatTradePrice(t.entry)}</td><td>${formatTradePrice(t.exit)}</td><td>${t.reason}</td><td class="${t.pnl >= 0 ? 'positive' : 'negative'}">${usd(t.pnl)}</td></tr>`).join('')}</tbody></table></div>`
		: '<p class="empty">이 기간에 청산된 거래가 없습니다. (수익금 변화는 보유 포지션의 평가 변화·펀딩비입니다)</p>';
	$('periodDialogTitle').textContent = `${period} ${isMonth ? '월' : '일'} 투자 성과`;
	$('periodDialogTagline').textContent = `평가자산(미실현 포함) 기준 ${isMonth ? '월' : '일'} 수익 ${usd(amount)} (${formatPct(rate)}) · 이 기간 청산 거래 ${inPeriod.length}건`;
	$('periodDialogBody').innerHTML = perf + list;
	$('periodDialog').showModal();
}
for (const id of ['dailyReturnsBody', 'monthlyReturnsBody']) {
	$(id).addEventListener('click', event => { const row = event.target.closest('tr.period-row'); if (row) openPeriodDetail(row); });
	$(id).addEventListener('keydown', event => { const row = event.target.closest('tr.period-row'); if (row && event.key === 'Enter') openPeriodDetail(row); });
}
$('periodDialogClose').addEventListener('click', () => $('periodDialog').close());
$('periodDialog').addEventListener('click', event => { if (event.target === $('periodDialog')) $('periodDialog').close(); });

$('runButton').addEventListener('click', runBacktest);
renderStrategyOptions(); // 모든 상수 정의 이후에 실행 (삭제된 전략 반영)
syncHiddenStrategies(); // 실거래 서버(/sim)로 열었으면 다른 기기·실거래기에서 삭제한 전략도 반영
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncHiddenStrategies(); });
$('strategy').dispatchEvent(new Event('change')); // 첫 화면 기본 전략: 권장 레버리지·복리, 터틀 VER1.2면 30분봉·BTCUSDT·최근 5년으로 맞춤
window.addEventListener('resize', () => renderTradeChart());
