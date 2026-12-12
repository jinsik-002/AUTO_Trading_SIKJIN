const $ = (id) => document.getElementById(id);
let INITIAL_EQUITY = 1000; // 투자 금액 입력값 (백테스트 실행 시 갱신)
const today = new Date();
const threeMonthsAgo = new Date(today);
threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
$('endDate').value = today.toISOString().slice(0, 10);
$('startDate').value = threeMonthsAgo.toISOString().slice(0, 10);

let latestChart = null;

$('strategy').addEventListener('change', () => {
	const strategy = $('strategy').value;
	const hourlyOnly = strategy === 'turtle3' || strategy === 'ai1' || strategy === 'altTrend';
	$('interval').disabled = hourlyOnly;
	if (hourlyOnly) $('interval').value = '1h';
	$('symbol').disabled = strategy === 'altTrend'; // 다종목 전략: 거래량 상위 알트를 자동 선택
	$('symbol').title = strategy === 'altTrend' ? '알트코인 급등락 추세추종 전략은 거래량 상위 1~50위 알트를 매시간 자동으로 고릅니다' : '';
	if (strategy === 'ai1') $('symbol').value = AI1_SYMBOL; // 선택 시 SOXLB 로 맞춤 (이후 직접 변경 가능)
	if (!['aiHighWin', 'turtle2', 'turtle3', 'turtleSupplement1', 'turtleSupplement2', 'ai1', 'altTrend'].includes(strategy)) return;
	const end = new Date();
	const start = new Date(end);
	start.setFullYear(start.getFullYear() - 1);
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
function renderStrategyOptions(preferred) {
	const select = $('strategy'), hidden = new Set(loadHiddenStrategies());
	const visible = ALL_STRATEGY_OPTIONS.filter(option => !hidden.has(option.value));
	if (!visible.length) { saveHiddenStrategies([]); renderStrategyOptions(preferred); return; } // 저장값 손상으로 전부 숨겨진 경우에만 초기화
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
const MAX_LEVERAGE = 20, MAINTENANCE_MARGIN = .005;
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
			if (data.code === -1121) throw new Error(`${symbol}은 바이낸스 현물 거래쌍이 아닙니다.`);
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
		return { signals, warmup: Math.max(sleeve.ema, 60) };
	}
	const closes = rows.map(row => row.close), fast = emaOfValues(closes, sleeve.fast), slow = emaOfValues(closes, sleeve.slow);
	const line = fast.map((value, i) => value - slow[i]), signalLine = emaOfValues(line, sleeve.signal);
	for (let i = 1; i < rows.length; i++) {
		const up = line[i - 1] <= signalLine[i - 1] && line[i] > signalLine[i], down = line[i - 1] >= signalLine[i - 1] && line[i] < signalLine[i];
		if (up && (!ema || rows[i].close > ema[i])) signals[i] = 1;
		else if (down && (!ema || rows[i].close < ema[i])) signals[i] = -1;
	}
	return { signals, warmup: Math.max(sleeve.ema, sleeve.slow * 3, 60) };
}
// 슬리브 1개 실행 (레버리지·강제청산·펀딩비 반영). 진입은 신호 봉 종가.
function runAI1Sleeve(rows, commissionRate, compound, directions, sleeve, capital) {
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
	for (let i = 0; i < rows.length; i++) {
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
const ALT_CAPITAL = 1000, ALT_SLOTS = 5, ALT_TOP = 50, ALT_WARMUP_DAYS = 30, ALT_DAILY_RANK = 80, ALT_PRE_DAYS = 8, ALT_POST_DAYS = 4;
const ALT_PARAMS = { L: 24, X: 25, n: 3, Y: 25, L2: 48, m: 12, stop: 3, risk: 20, hold: 72, holdL: 24, tgt: .75, cool: 24, minAge: 168 };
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
		for (const k of data) rows.push({ time: Number(k[0]), open: Number(k[1]), high: Number(k[2]), low: Number(k[3]), close: Number(k[4]), volume: Number(k[5]), quoteVolume: Number(k[7]) });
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
async function loadAltUniverse(startMs, endMs, progress) {
	const warmStart = startMs - ALT_WARMUP_DAYS * DAY;
	progress('선물 종목 목록 수집 중');
	const info = await fapiJson('/fapi/v1/exchangeInfo', {}, 1);
	const eligible = info.symbols.filter(isEligibleAlt).map(item => item.symbol);
	let done = 0;
	const daily = await mapLimit(eligible, 6, async symbol => { const rows = await fetchFuturesKlines(symbol, '1d', warmStart, endMs); progress(`알트 ${eligible.length}종목 일봉 거래대금 수집 ${++done}/${eligible.length}`); return rows; });
	const dayCount = Math.ceil((endMs - warmStart) / DAY), volumes = Array.from({ length: dayCount }, () => []);
	daily.forEach((rows, index) => rows.forEach(row => { const j = Math.round((row.time - warmStart) / DAY); if (j >= 0 && j < dayCount) volumes[j].push([row.quoteVolume, index]); }));
	const windows = eligible.map(() => new Uint8Array(dayCount));
	volumes.forEach((list, j) => {
		list.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
		for (const [, index] of list.slice(0, ALT_DAILY_RANK)) windows[index].fill(1, Math.max(0, j - ALT_PRE_DAYS), Math.min(dayCount, j + ALT_POST_DAYS + 1));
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
	return { symbols, hourly, warmStart, eligibleCount: eligible.length };
}
function altPrepare(symbols, hourly, gridStart, gridEnd) {
	const T = Math.floor((gridEnd - gridStart) / HOUR) + 1, S = symbols.length, times = new Float64Array(T);
	for (let t = 0; t < T; t++) times[t] = gridStart + t * HOUR;
	const make = () => { const a = new Float64Array(T); a.fill(NaN); return a; };
	const data = hourly.map(rows => {
		const o = make(), h = make(), l = make(), c = make(), v = make();
		for (const row of rows) { const t = Math.round((row.time - gridStart) / HOUR); if (t < 0 || t >= T) continue; o[t] = row.open; h[t] = row.high; l[t] = row.low; c[t] = row.close; v[t] = row.quoteVolume; }
		return { o, h, l, c, v };
	});
	return { symbols, data, T, S, times, gridStart };
}
function altIndicators(P, p) {
	const { data, T, S } = P, top = ALT_TOP;
	const per = data.map(({ h, l, c, v }) => {
		const atr = new Float64Array(T), ll = new Float64Array(T), hh = new Float64Array(T), rmax = new Float64Array(T), rmin = new Float64Array(T), vol24 = new Float64Array(T), age = new Int32Array(T);
		let prev = NaN, valid = 0, cum = 0; const cs = new Float64Array(T);
		for (let t = 0; t < T; t++) {
			const pc = t ? c[t - 1] : NaN;
			let tr = Math.max(h[t] - l[t], Math.abs(h[t] - pc), Math.abs(l[t] - pc));
			if (Number.isNaN(pc)) tr = h[t] - l[t];
			prev = Number.isNaN(prev) ? tr : Number.isNaN(tr) ? prev : prev + (tr - prev) / 14;
			atr[t] = prev;
			if (!Number.isNaN(c[t])) valid++;
			age[t] = valid;
			cum += Number.isNaN(v[t]) ? 0 : v[t]; cs[t] = cum; vol24[t] = t >= 24 ? cum - cs[t - 24] : cum;
		}
		const windowExtreme = (src, n, isMax, out, includeCurrent) => {
			for (let t = 0; t < T; t++) {
				const end = includeCurrent ? t : t - 1, begin = end - n + 1;
				if (begin < 0) { out[t] = NaN; continue; }
				let value = isMax ? -Infinity : Infinity;
				for (let k = begin; k <= end; k++) { const x = src[k]; if (Number.isNaN(x)) { value = NaN; break; } value = isMax ? Math.max(value, x) : Math.min(value, x); }
				out[t] = value;
			}
		};
		windowExtreme(l, p.n, false, ll, false); windowExtreme(h, p.m, true, hh, false);
		windowExtreme(h, p.L, true, rmax, true); windowExtreme(l, p.L2, false, rmin, true);
		return { atr, ll, hh, rmax, rmin, vol24, age };
	});
	// 매시간 24시간 거래대금 순위 (1 = 최대)
	const rank = Array.from({ length: S }, () => new Int32Array(T));
	const order = Array.from({ length: S }, (_, s) => s), vols = new Float64Array(S);
	for (let t = 0; t < T; t++) {
		for (let s = 0; s < S; s++) vols[s] = Number.isNaN(data[s].c[t]) ? -1 : per[s].vol24[t];
		order.sort((a, b) => vols[b] - vols[a] || a - b);
		order.forEach((s, index) => { rank[s][t] = index + 1; });
	}
	const longSig = [], shortSig = [];
	for (let s = 0; s < S; s++) {
		const { c } = data[s], { ll, hh, rmax, rmin, age } = per[s], ls = new Float64Array(T), ss = new Float64Array(T);
		for (let t = p.L; t < T; t++) {
			if (rank[s][t] > top || age[t] < p.minAge) continue;
			const runup = (rmax[t] / c[t - p.L] - 1) * 100;
			if (runup >= p.X && c[t] < ll[t]) ss[t] = runup;
			if (p.Y > 0 && t >= p.L2) {
				const drop = (1 - rmin[t] / c[t - p.L2]) * 100;
				if (drop >= p.Y && c[t] > hh[t]) ls[t] = drop;
			}
		}
		longSig.push(ls); shortSig.push(ss);
	}
	return { per, rank, longSig, shortSig };
}
// 레버리지 L배: 종목당 증거금 최대 = 투자 금액 / ALT_SLOTS(격리 마진), 포지션 금액 = 증거금 × L, 거래당 위험도 L배.
// 새 진입은 사용 가능 잔고(지갑 잔고 - 사용 중 증거금) 안에서만. 청산가(유지증거금 0.5%)가 손절보다 가까우면 먼저 강제청산(손실 ≈ 증거금).
// 평가 자산이 0 이하가 되면 전 포지션 정리 후 거래 중단. 1배면 강제청산·잔고 부족이 생기지 않아 기존과 같다.
const ALT_MAINTENANCE = .005;
function altSimulate(P, ind, p, t0, t1, fee, directions, leverage = 1, capital = ALT_CAPITAL) {
	const { data, symbols, times } = P, { per, longSig, shortSig } = ind, lev = leverage;
	const maxMargin = capital / ALT_SLOTS, risk = p.risk * capital / ALT_CAPITAL; // 종목당 최대 = 투자 금액의 1/5, 거래당 위험 = 투자 금액의 2%
	let cash = capital, pending = [], pos = [], fundingTotal = 0, halted = false, liquidations = 0;
	const lastExit = new Map(), trades = [], equityCurve = [];
	const closeTrade = (Q, t, price, reason) => {
		const g = Q.d * (price - Q.e) * Q.q - Q.q * price * fee;
		cash += g; Q.pnl += g; lastExit.set(Q.s, t);
		trades.push({ symbol: symbols[Q.s], s: Q.s, entryTime: times[Q.t], exitTime: times[t], entryBar: Q.t, exitBar: t, side: Q.d > 0 ? '롱' : '숏', d: Q.d,
			entry: Q.e, exit: price, qty: Q.q, notional: Q.ntl, reason: `[${symbols[Q.s].replace(/USDT$/, '')}] ${reason}`, pnl: Q.pnl, funding: Q.fund });
	};
	for (let t = t0; t < t1; t++) {
		for (const [s, d, nAtr, base] of pending) {
			const px = data[s].o[t];
			if (Number.isNaN(px)) continue;
			const dist = p.stop * nAtr;
			let ntl = maxMargin * lev;
			if (risk > 0 && dist > 0) ntl = Math.min(maxMargin * lev, risk * lev / (dist / px));
			const avail = cash - pos.reduce((sum, Q) => sum + Q.ntl / lev, 0);
			ntl = Math.min(ntl, Math.max(0, avail) * lev);
			if (ntl <= 0) continue;
			const q = ntl / px;
			cash -= ntl * fee;
			const tgt = p.tgt > 0 && !Number.isNaN(base) && d * (base - px) > 0 ? px + p.tgt * (base - px) : null; // 급등(급락) 직전 가격 쪽으로 tgt 비율 되돌림
			const liq = lev > 1 ? (d > 0 ? px * (1 - 1 / lev) / (1 - ALT_MAINTENANCE) : px * (1 + 1 / lev) / (1 + ALT_MAINTENANCE)) : null;
			pos.push({ s, d, e: px, q, ntl, stop: px - d * dist, tgt, liq, t, pnl: -ntl * fee, fund: 0 });
		}
		pending = [];
		const keep = [];
		for (const Q of pos) {
			const { o, h, l, c, f } = data[Q.s];
			if (Number.isNaN(c[t])) { keep.push(Q); continue; }
			if (f && f[t] !== 0 && Q.t < t) { const pay = Q.q * o[t] * f[t] * Q.d; cash -= pay; Q.pnl -= pay; Q.fund += pay; fundingTotal += pay; }
			const lq = Q.liq;
			if (lq != null && ((Q.d > 0 && l[t] <= lq && lq >= Q.stop) || (Q.d < 0 && h[t] >= lq && lq <= Q.stop)
				|| (Q.d > 0 && l[t] <= Q.stop && Math.min(o[t], Q.stop) <= lq) || (Q.d < 0 && h[t] >= Q.stop && Math.max(o[t], Q.stop) >= lq))) {
				liquidations++; closeTrade(Q, t, lq, `강제 청산 (격리 ${lev}배)`); continue;
			}
			if (Q.d > 0 && l[t] <= Q.stop) { closeTrade(Q, t, Math.min(o[t], Q.stop), 'ATR 손절'); continue; }
			if (Q.d < 0 && h[t] >= Q.stop) { closeTrade(Q, t, Math.max(o[t], Q.stop), 'ATR 손절'); continue; }
			if (Q.tgt != null && Q.d < 0 && l[t] <= Q.tgt) { closeTrade(Q, t, Math.min(o[t], Q.tgt), '급등분 되돌림 목표 청산'); continue; }
			if (Q.tgt != null && Q.d > 0 && h[t] >= Q.tgt) { closeTrade(Q, t, Math.max(o[t], Q.tgt), '급락분 되돌림 목표 청산'); continue; }
			const maxHold = Q.d < 0 ? p.hold : p.holdL;
			if (maxHold > 0 && t - Q.t + 1 >= maxHold) { closeTrade(Q, t, c[t], `${maxHold}시간 보유 청산`); continue; }
			keep.push(Q);
		}
		pos = keep;
		let unreal = 0;
		for (const Q of pos) { const px = data[Q.s].c[t]; if (!Number.isNaN(px)) Q.last = px; unreal += Q.d * ((Q.last ?? Q.e) - Q.e) * Q.q; }
		if (lev > 1 && cash + unreal <= 0 && !halted) { // 계좌 자산 소진: 전부 정리하고 거래 중단
			for (const Q of pos) closeTrade(Q, t, Q.last ?? Q.e, '계좌 자산 소진 청산');
			pos = []; unreal = 0; cash = 0; halted = true;
		}
		equityCurve.push({ time: times[t], equity: cash + unreal, bar: t });
		let free = ALT_SLOTS - pos.length;
		if (free > 0 && t + 1 < t1 && !halted) {
			const held = new Set(pos.map(Q => Q.s)), cands = [];
			for (let s = 0; s < data.length; s++) {
				if (directions.long && longSig[s][t] > 0) cands.push([longSig[s][t], s, 1]);
				if (directions.short && shortSig[s][t] > 0) cands.push([shortSig[s][t], s, -1]);
			}
			cands.sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2]);
			for (const [, s, d] of cands) {
				if (!free) break;
				if (held.has(s) || (p.cool && t - (lastExit.get(s) ?? -1e9) <= p.cool)) continue;
				const base = p.tgt > 0 ? data[s].c[t - (d < 0 ? p.L : p.L2)] : NaN;
				pending.push([s, d, per[s].atr[t], base]); held.add(s); free--;
			}
		}
	}
	const openAtEnd = pos.length;
	for (const Q of pos) { const c = data[Q.s].c; let t = t1 - 1; while (t > Q.t && Number.isNaN(c[t])) t--; closeTrade(Q, t1 - 1, Q.last ?? c[t] ?? Q.e, '기간 종료'); }
	return { initial: capital, finalEquity: cash, equityCurve, trades, fundingTotal, openAtEnd, liquidations, halted };
}
// 펀딩비 이벤트를 봉 시작 시점에 정산되도록 종목별 배열에 넣는다 (이벤트 시각 이후 첫 봉 시가에 정산)
function altSetFunding(P, eventsBySymbol) {
	P.data.forEach((d, s) => {
		const f = new Float64Array(P.T), events = eventsBySymbol.get(P.symbols[s]);
		if (events) for (const event of events) { const bar = Math.ceil((event.time - P.gridStart) / HOUR); if (bar >= 0 && bar < P.T) f[bar] += event.rate; }
		d.f = f;
	});
}

async function runAltBacktest({ start, end, commission, directions, leverage, fundingMode, capital = ALT_CAPITAL }) {
	const p = ALT_PARAMS, maxMargin = capital / ALT_SLOTS, risk = p.risk * capital / ALT_CAPITAL, progress = text => setStatus(text, true);
	const startMs = Math.floor(start.getTime() / HOUR) * HOUR;
	const gridEnd = Math.min(Math.floor(end.getTime() / HOUR) * HOUR, Math.floor(Date.now() / HOUR) * HOUR - HOUR); // 마감된 봉까지만
	if (gridEnd - startMs < 7 * DAY) throw new Error('알트코인 전략은 최소 7일 이상 기간이 필요합니다.');
	const { symbols, hourly, warmStart, eligibleCount } = await loadAltUniverse(startMs, gridEnd + HOUR, progress);
	if (!symbols.length) throw new Error('후보 알트코인을 찾지 못했습니다.');
	progress(`${symbols.length}종목 신호 계산 중`); await sleep(30);
	const P = altPrepare(symbols, hourly, warmStart, gridEnd), t0 = Math.round((startMs - warmStart) / HOUR);
	const ind = altIndicators(P, p);
	const lev = Math.max(1, Number(leverage) || 1);
	let result, fundingLabel = '펀딩비 미반영';
	if (fundingMode === 'off') result = altSimulate(P, ind, p, t0, P.T, commission, directions, lev, capital);
	else if (fundingMode !== 'actual') {
		const fixed = fixedFundingEvents(warmStart, gridEnd + HOUR);
		altSetFunding(P, new Map(symbols.map(symbol => [symbol, fixed])));
		result = altSimulate(P, ind, p, t0, P.T, commission, directions, lev, capital);
		fundingLabel = '고정 펀딩비 0.01% / 8시간';
	} else {
		// 펀딩비가 잔고(증거금 여유·계좌 소진)에 영향을 주므로 시뮬레이션 안에서 정산한다.
		// 실제로 보유한 구간의 펀딩비만 받아오고, 받아온 펀딩비로 다시 돌려 새로 생긴 보유 구간이 없을 때까지 반복한다.
		const covered = new Map(), eventMap = new Map(), failed = new Set(), GAP = 30 * DAY;
		const isCovered = (symbol, a, b) => (covered.get(symbol) || []).some(([x, y]) => x <= a && b <= y);
		let fetched = 0;
		for (let round = 0; round < 8; round++) {
			result = altSimulate(P, ind, p, t0, P.T, commission, directions, lev, capital);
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
	const stats = runStats(result), sideStats = d => { const list = result.trades.filter(trade => trade.d === d); return { n: list.length, pnl: list.reduce((sum, trade) => sum + trade.pnl, 0), win: list.length ? list.filter(trade => trade.pnl > 0).length / list.length * 100 : 0 }; };
	const shortStats = sideStats(-1), longStats = sideStats(1), uniqueSymbols = new Set(result.trades.map(trade => trade.symbol)).size;
	const avgHold = result.trades.length ? result.trades.reduce((sum, trade) => sum + (trade.exitBar - trade.entryBar + 1), 0) / result.trades.length : 0;
	const money = value => `${value >= 0 ? '+' : '-'}$${Math.abs(value).toFixed(2)}`;
	const rules = `숏: 최근 ${p.L}시간 안에 +${p.X}% 이상 급등한 알트가 직전 ${p.n}봉 최저가를 종가로 깨면 진입(급등 후 하락 전환 추종)` +
		(p.Y > 0 ? ` · 롱: 최근 ${p.L2}시간 안에 -${p.Y}% 이상 급락한 알트가 직전 ${p.m}봉 최고가를 종가로 넘으면 진입(급락 후 반등 추종)` : '') +
		` · 익절: 급등(급락) 직전 가격까지의 ${Math.round(p.tgt * 100)}% 되돌림 도달 시 · 손절 ${p.stop}×ATR(14) · 거래당 손실 한도 $${fmtUsd(risk)}(투자 금액의 ${p.risk / ALT_CAPITAL * 100}%)에 맞춘 수량(종목당 최대 $${fmtUsd(maxMargin)} = 투자 금액의 1/${ALT_SLOTS}) · 숏 최대 ${p.hold}시간${p.Y > 0 ? `, 롱 최대 ${p.holdL}시간` : ''} 보유 · 같은 종목 재진입 ${p.cool}시간 대기 · 상장 ${p.minAge}시간 미만 제외`;
	const validationText = `알트코인 급등락 추세추종 · 운용자금 $${fmtUsd(capital)} (최대 ${ALT_SLOTS}종목 × $${fmtUsd(maxMargin)}) · 매시간 24시간 거래대금 1~${ALT_TOP}위 알트 감시 (BTC·ETH·BNB·SOL·XRP·TRX 제외, 선물 ${eligibleCount}종목 중 후보 ${symbols.length}종목). ${rules}. ` +
		`결과: 숏 ${shortStats.n}건 ${money(shortStats.pnl)} (승률 ${shortStats.win.toFixed(1)}%)${p.Y > 0 ? ` · 롱 ${longStats.n}건 ${money(longStats.pnl)} (승률 ${longStats.win.toFixed(1)}%)` : ''} · 거래 종목 ${uniqueSymbols}개 · 평균 보유 ${avgHold.toFixed(1)}시간${result.openAtEnd ? ` · 기간 종료 시 보유 ${result.openAtEnd}건은 종가 청산` : ''}. ` +
		`${fundingLabel} · 펀딩비 순${result.fundingTotal >= 0 ? '지불' : '수령'} ${money(-result.fundingTotal)}. 수익률·MDD는 $${fmtUsd(capital)} 기준이며 고정 금액 운용이라 복리 설정은 적용되지 않습니다. ` +
		`연구 기준(바이낸스 선물 알트 506종목, 2025-12-12~2026-12-12 1년, 수수료 0.06%·실제 펀딩비): +121.1% / MDD -20.0% / 승률 64.2% / 1,421건, 앞 70% +80.2% · 뒤 30% +40.9%, 4개 분기 모두 수익(레버리지 1배). 펀딩비는 급등 코인 숏이 몰려 크게 음수가 되는 경우가 많아 숏 쪽 비용이 큽니다($1,000 기준 1년 약 $610 지불, 결과에 반영됨). 급등 기준(X)·되돌림 비율을 바꾸면 성과가 크게 달라지는 민감한 파라미터입니다. ` +
		(lev > 1 ? `레버리지 ${lev}배(격리): 종목당 증거금 최대 $${fmtUsd(maxMargin)} → 포지션 최대 $${fmtUsd(maxMargin * lev)}, 거래당 손실 한도도 $${fmtUsd(risk * lev)}로 ${lev}배. 진입가 대비 약 ${(100 / lev).toFixed(1)}% 역행 시 강제청산(유지증거금 0.5%)되며 이번 기간 강제청산 ${result.liquidations}건${result.halted ? ' · 계좌 자산이 0이 되어 거래 중단' : ''}. 연구 기준 1배 +121% / MDD -20%, 2배 +264% / -27%(강제청산 10건), 3배 +353% / -40%(59건), 5배 이상은 1분기 안에 계좌 소진 — 3배 이하만 권장합니다. ` : `레버리지 1배: 종목당 $${fmtUsd(maxMargin)} 이내 포지션(증거금 = 포지션 금액). 레버리지를 올리면 포지션 크기·거래당 위험이 같은 배수로 커지고 격리 강제청산이 적용됩니다. `) +
		`현재 상장 중인 선물만 받을 수 있어 기간 중 상장폐지된 종목은 빠져 있습니다(생존 편향).`;
	const rowsBySymbol = new Map();
	for (const symbol of new Set(result.trades.map(trade => trade.symbol))) {
		const s = symbols.indexOf(symbol), { o, h, l, c } = P.data[s], rows = [];
		for (let t = t0; t < P.T; t++) if (!Number.isNaN(c[t])) rows.push({ time: P.times[t], open: o[t], high: h[t], low: l[t], close: c[t] });
		rowsBySymbol.set(symbol, rows);
	}
	return { result, validationText, rowsBySymbol, stats, candidates: symbols.length };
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
	const render = (id, items) => { $(id).innerHTML = [...items].reverse().map(item => `<tr><td>${item.period}</td><td class="${item.amount>=0?'positive':'negative'}">${item.amount>=0?'+':'-'}$${Math.abs(item.amount).toFixed(2)}</td><td class="${item.rate>=0?'positive':'negative'}">${formatPct(item.rate)}</td></tr>`).join(''); };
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
	renderPeriodReturns(result.equityCurve,initial);
	drawLine($('equityChart'),result.equityCurve.map(point=>(point.equity/initial-1)*100));
	drawLine($('drawdownChart'),result.equityCurve.map((point,index,all)=>{const peak=Math.max(...all.slice(0,index+1).map(item=>item.equity));return (point.equity/peak-1)*100;}),true);
}

const formatTradePrice = p => Math.abs(p) >= 1 ? p.toFixed(4) : p.toPrecision(4); // 알트처럼 아주 싼 코인도 유효숫자 4자리
function renderTrades(trades) {
	$('tradesBody').innerHTML=trades.map((trade,index)=>({trade,index})).slice(-300).reverse().map(({trade,index})=>`<tr class="trade-row" data-index="${index}" tabindex="0" title="클릭하면 차트에서 해당 거래로 이동합니다"><td>${new Date(trade.entryTime).toLocaleString('ko-KR')}</td><td>${new Date(trade.exitTime).toLocaleString('ko-KR')}</td><td>${trade.side==='롱'?'롱 · LONG BUY → LONG SELL':'숏 · SHORT BUY → SHORT SELL'}</td><td>${formatTradePrice(trade.entry)}</td><td>${formatTradePrice(trade.exit)}</td><td>${trade.qty.toFixed(4)}</td><td>${trade.reason}</td><td class="${trade.pnl>=0?'positive':'negative'}">${trade.pnl>=0?'+':''}${trade.pnl.toFixed(2)}</td></tr>`).join('')||'<tr><td colspan="8" class="empty">거래가 없습니다.</td></tr>';
}

async function runBacktest() {
	const button=$('runButton');button.disabled=true;setStatus('바이낸스 데이터 수집 중');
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
		if($('strategy').value==='altTrend'){
			if(interval!=='1h')throw new Error('알트코인 급등락 추세추종 전략은 1시간봉 전용입니다.');
			if(end<=start)throw new Error('기간을 확인하세요.');
			const fundingMode=$('funding').value;
			const alt=await runAltBacktest({start,end,commission,directions,leverage,fundingMode,capital});
			statsForResult(alt.result);renderTrades(alt.result.trades);
			const chartSymbol=alt.result.trades.length?alt.result.trades[alt.result.trades.length-1].symbol:null;
			if(chartSymbol)loadTradeChart(alt.rowsBySymbol.get(chartSymbol),alt.result.trades,{symbol:chartSymbol,rowsBySymbol:alt.rowsBySymbol});
			$('periodLabel').textContent=`알트 ${alt.candidates}종목 · 1h · 운용자금 $${fmtUsd(capital)} · 레버리지 ${leverage}x · LONG ${directions.long?'ON':'OFF'} / SHORT ${directions.short?'ON':'OFF'}`;
			$('strategyNote').hidden=false;$('strategyNote').textContent=alt.validationText;
			setStatus(`알트 ${alt.candidates}종목 백테스트 완료 · 거래 ${alt.result.trades.length}건`,true);
			return;
		}
		if($('strategy').value==='turtle3'&&interval!=='1h')throw new Error('터틀전략3은 1시간봉 전용입니다.');
		if($('strategy').value==='ai1'&&interval!=='1h')throw new Error('AI전략1은 1시간봉 전용입니다.');
		$('symbol').value=symbol;
		const rows=await fetchKlines(symbol,interval,start,end);if(rows.length<25)throw new Error(`${symbol} 데이터가 부족합니다 (${rows.length}봉).`);
		const fundingMode=$('funding').value,firstTime=rows[0].time,lastTime=rows[rows.length-1].time;
		let fundingLabel='펀딩비 미반영';
		if(fundingMode==='off')setFundingSchedule([]);
		else{
			let events=null;
			if(fundingMode==='actual'){setStatus('바이낸스 선물 펀딩비 수집 중');try{events=await fetchFundingRates(symbol,new Date(firstTime),new Date(lastTime));}catch{events=null;}}
			if(events){setFundingSchedule(events);const avg=events.reduce((sum,event)=>sum+event.rate,0)/events.length*100;fundingLabel=`실제 펀딩비 ${events.length}회 (평균 ${avg.toFixed(4)}% / 8시간)`;}
			else{setFundingSchedule(fixedFundingEvents(firstTime,lastTime));fundingLabel=fundingMode==='actual'?`선물 펀딩비 기록이 없어 고정 0.01% / 8시간 적용`:'고정 펀딩비 0.01% / 8시간';}
		}
		const strategy=$('strategy').value;
		let result,validationText='';
		if(strategy==='turtle')result=runTurtle(rows,commission,compound,directions);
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
		const liquidations=result.trades.filter(trade=>trade.reason.startsWith('강제 청산')).length;
		const fundingTotal=result.fundingTotal||0;
		const fundingText=fundingMode==='off'?fundingLabel:`${fundingLabel} · 펀딩비 순지불 ${fundingTotal>=0?'-':'+'}$${Math.abs(fundingTotal).toFixed(2)} (${fundingTotal>=0?'지불':'수령'})`;
		const leverageText=leverage>1?`레버리지 ${leverage}배 (포지션 크기 ${leverage}배, 교차 마진, 유지증거금 0.5%)${liquidations?` · ⚠ 강제청산 ${liquidations}건`:' · 강제청산 없음'}. `:'';
		validationText=`${validationText?validationText+' ':''}${leverageText}${fundingText}. 비교용 전략 결과도 같은 레버리지·펀딩비로 계산됩니다.`;
		$('periodLabel').textContent=label;
		$('strategyNote').hidden=!validationText;
		$('strategyNote').textContent=validationText;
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
		tooltip.textContent = [`${formatDateTime(row.time, withTime)}   O ${formatPrice(row.open)}  H ${formatPrice(row.high)}  L ${formatPrice(row.low)}  C ${formatPrice(row.close)}  (${formatPct(change)})`, ...events].join('\n');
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
	altTrend: {
		title: '알트코인 급등락 추세추종 전략',
		tagline: '바이낸스 USDT 무기한 선물 알트 · 1시간봉 전용 · 거래량 1~50위 매시간 감시 · 최대 5종목 · 종목당 최대 투자 금액의 1/5',
		tags: ['다종목 포트폴리오', '1시간봉 전용', '롱·숏', '투자 금액 입력 (기준 $1,000)', '실제 펀딩비 반영'],
		stats: [['1년 수익률', '+121.1%', 'positive'], ['MDD', '-20.0%', 'negative'], ['승률', '64.2%'], ['거래 수', '1,421건'], ['앞 70% / 뒤 30%', '+80.2% / +40.9%']],
		lead: '최근 1년(2025-12-12 ~ 2026-12-12) 기준 <b>+121.1%, MDD −20.0%, 승률 64.2%, 1,421건</b>입니다. 운용자금 $1,000, 레버리지 1배, 수수료 0.06%, 실제 펀딩비를 포함한 결과입니다.',
		sections: [
			{ title: '왜 이렇게 설계했나', paras: ['급등에 그대로 올라타는 방식은 이 1년 동안 손실이었습니다. 4ATR 이상 급등 직후 롱은 24시간 평균 <b>−3.1%, 승률 30%</b>였습니다. 반대로 같은 급등 후 숏은 +3.1%, 승률 70%였고, 학습·검증 구간 모두 양수였습니다.', '그래서 급등·급락 뒤 <b>새로 시작되는 반대 방향 추세</b>를 따라가도록 설계했습니다. 급등 후 꺾이기 시작하면 하락 추세를, 급락 후 돌아서면 반등 추세를 추종합니다. 데이터상 이쪽이 일관되게 수익이었습니다.'] },
			{ title: '전략 규칙 (단순하게 유지)', items: [
				'<b>대상</b>: 매시간 직전 24시간 거래대금 1~50위 알트만 봅니다. BTC·ETH·BNB·SOL·XRP·TRX·스테이블코인·지수 선물은 제외하고, 상장 168시간 미만 종목도 제외합니다.',
				'<b>숏</b>: 24시간 안에 25% 이상 급등한 종목이 직전 3봉 최저가를 종가로 깨면 진입합니다(급등 후 하락 전환).',
				'<b>롱</b>: 48시간 안에 25% 이상 급락한 종목이 직전 12봉 최고가를 종가로 넘으면 진입합니다(급락 후 반등).',
				'<b>진입 시점</b>: 신호가 난 봉이 마감된 뒤 다음 봉 시가에 들어갑니다. 신호가 빈 자리보다 많으면 급등(급락) 폭이 큰 종목부터 채웁니다.',
				'<b>청산</b>: 급등(급락) 직전 가격 쪽으로 75% 되돌리면 익절, 3×ATR(14)에서 손절, 숏은 최대 72시간·롱은 최대 24시간 보유 후 청산합니다.',
				'<b>자금</b>: 손절까지의 손실이 거래당 투자 금액의 2%($1,000이면 $20)가 되도록 수량을 정하고, 종목당 최대 금액은 투자 금액의 1/5($1,000이면 $200)입니다. 동시 보유는 최대 5종목입니다. 같은 종목은 청산 후 24시간 동안 다시 진입하지 않습니다.',
			] },
			{ title: '레버리지 (격리 마진)', items: [
				'종목당 최대 금액(투자 금액의 1/5)은 <b>증거금</b>입니다. 레버리지 L배면 포지션은 최대 (투자 금액 ÷ 5)×L, 거래당 손실 한도도 L배로 커집니다. 새 진입은 사용 가능 잔고(지갑 잔고 − 사용 중 증거금) 안에서만 합니다.',
				'진입가 대비 약 100/L% 역행하면(유지증거금 0.5%) 손절보다 먼저 <b>강제청산</b>되어 그 종목 증거금을 잃습니다. 평가 자산이 0이 되면 모든 포지션을 정리하고 거래를 멈춥니다.',
				'1년 연구 결과: <b>1배 +121% / MDD −20%</b> · <b>2배 +264% / −27%</b> (강제청산 10건) · <b>3배 +353% / −40%</b> (59건) · <b>5배 이상은 첫 분기 안에 계좌 소진</b>. 손절이 3×ATR로 넓어 5배부터는 손절보다 강제청산이 먼저 옵니다. <b>3배 이하</b>만 권장합니다.',
			] },
			{ title: '검증 결과', items: [
				'바이낸스 선물 알트 506종목의 1년치 1시간봉과 실제 펀딩비로 매시간 그 시점의 거래량 순위를 재구성해 검증했습니다(오늘 순위로 과거를 고르지 않음).',
				'앞 70% 구간 <b>+80.2%</b>, 뒤 30% 구간 <b>+40.9%</b>이고, 4개 분기 모두 수익이었습니다(+41.1% / +4.0% / +52.7% / +23.4%).',
				'숏 1,217건(승률 66.1%, +$1,061)이 수익의 대부분이고, 롱 204건(승률 52.5%, +$163)은 펀딩비를 받는 쪽이라 숏의 펀딩비 부담을 일부 상쇄합니다.',
				'수수료를 0.1%로 올려도 +108.8%(MDD −21.4%)로 크게 줄지 않습니다. 거래당 위험을 $10로 낮추면 +60.6% / MDD −12.7%입니다.',
				'주변 설정도 대부분 양수입니다: 보유 48~120시간, 롱 기준 20~30%, 상장 경과 72~336시간, 재진입 대기 12~48시간.',
				'앱의 계산 엔진은 연구 엔진과 거래 단위까지 완전히 일치합니다. 실제 바이낸스 데이터로 21일 구간을 앱에서 끝까지 돌려도 연구 결과와 같았습니다.',
			] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: [
				'<b>민감한 파라미터</b>: 급등 기준을 25%→30%로 바꾸면 +45.9%, 되돌림 비율을 0.75→0.9로 바꾸면 −24.5%(0.6이면 +52.5%)입니다. 계산 정밀도(float32↔float64)만 바꿔도 25% 경계에 걸친 신호 몇 개가 달라져 +150%↔+121%로 바뀔 만큼 경로에 민감합니다. 이 두 값은 과최적화 위험이 남아 있습니다.',
				'<b>펀딩비 부담</b>: 급등 코인에는 숏이 몰려 펀딩비가 크게 음수가 되고, 1년간 약 $610을 냈습니다(위 결과에 반영됨, 레버리지 L배면 펀딩비도 L배). 이런 종목을 피하는 필터도 시험했지만, 하필 그 종목들이 가장 크게 하락해서 수익이 사라졌습니다. 그래서 필터는 넣지 않았습니다.',
				'<b>생존 편향</b>: 현재 상장된 선물만 받을 수 있어, 기간 중 상장폐지된 종목은 빠져 있습니다.',
				'<b>첫 실행 시간</b>: 1년 기준 약 10분 걸립니다. 전 종목 일봉 → 상위권이었던 날 앞뒤 구간만 1시간봉 수집(약 5분), 실제 펀딩비는 실제로 보유한 구간만 조회(바이낸스 한도 5분 500회, 약 5분). 같은 세션에서 다시 실행하면 캐시를 써서 바로 끝납니다.',
				'<b>투자 금액</b>: 입력한 금액에 비례해 종목당 한도·거래당 위험이 정해지므로 수익률·MDD는 금액과 상관없이 같고, 수익금만 비례합니다(위 연구 수치는 $1,000 기준).',
				'<b>일부 설정 미적용</b>: 종목당 금액을 고정해 운용하므로 복리 설정은 적용되지 않습니다. 종목 입력창은 쓰지 않습니다(종목 자동 선택).',
			] },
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
		title: '터틀전략1',
		tagline: '리처드 데니스의 터틀 트레이딩 시스템 1 · 20봉 돌파 / 10봉 청산 · 기준 전략',
		tags: ['모든 종목', '모든 봉 간격', '롱·숏', '추세추종'],
		lead: '가격이 최근 20봉의 고점이나 저점을 돌파하면 새 추세가 시작된 것으로 보고 따라가는 고전적인 추세추종 전략입니다. 다른 터틀 계열 전략의 비교 기준으로 씁니다.',
		sections: [
			{ title: '전략 규칙', items: [
				'<b>진입</b>: 종가가 직전 20봉 최고가를 넘으면 롱, 최저가를 깨면 숏입니다(포지션이 없을 때만).',
				'<b>청산</b>: 반대쪽 10봉 채널 이탈 시 종가 청산합니다. 손절은 2N(N = ATR20)이고, 가격이 유리하게 움직이면 종가 − 2N으로 따라 올라갑니다(추적 손절).',
				'<b>자금</b>: 손절까지의 손실이 자산의 1%가 되도록 수량을 정합니다(최대 자산 × 레버리지).',
			] },
			{ title: '특징', items: ['큰 추세가 나오면 수익을 길게 가져가지만, 승률은 낮은 편(약 30~40%)입니다.', '여러 코인·봉 간격 시험에서 평균 +3.2%, 승률 36%, MDD −12.7%였습니다(터틀전략2 연구 때 비교값).'] },
			{ title: '결과를 볼 때 감안할 점', warn: true, items: ['횡보장에서는 돌파가 자주 실패해 연속 손절이 날 수 있습니다.'] },
		],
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
	const sections = guide.sections.map(section => `<h3${section.warn ? ' class="warn"' : ''}>${section.title}</h3>${(section.paras || []).map(text => `<p>${text}</p>`).join('')}${section.items ? `<ul>${section.items.map(item => `<li>${item}</li>`).join('')}</ul>` : ''}`).join('');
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

$('runButton').addEventListener('click', runBacktest);
renderStrategyOptions(); // 모든 상수 정의 이후에 실행 (삭제된 전략 반영)
window.addEventListener('resize', () => renderTradeChart());
