// lib/technicalAnalysis.js
// Technical Analysis Engine — Moving Averages, RSI, MACD, Bollinger, Support/Resistance, ATR
// Based on Martin's 📈 + Christian's 🤖 methodology

// ============== INDICATORS ==============

// Simple Moving Average
export function calculateSMA(data, period) {
  const result = [];
  for (let i = period - 1; i < data.length; i++) {
    const slice = data.slice(i - period + 1, i + 1);
    const avg = slice.reduce((sum, val) => sum + val, 0) / period;
    result.push(avg);
  }
  return result;
}

// Exponential Moving Average
export function calculateEMA(data, period) {
  const result = [];
  const multiplier = 2 / (period + 1);
  
  // Start with SMA
  let ema = data.slice(0, period).reduce((sum, val) => sum + val, 0) / period;
  result.push(ema);
  
  for (let i = period; i < data.length; i++) {
    ema = (data[i] - ema) * multiplier + ema;
    result.push(ema);
  }
  return result;
}

// Relative Strength Index (RSI)
export function calculateRSI(data, period = 14) {
  const result = [];
  let gains = 0, losses = 0;

  // Initial average gain/loss
  for (let i = 1; i <= period; i++) {
    const change = data[i] - data[i - 1];
    if (change > 0) gains += change;
    else losses += Math.abs(change);
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;
  let rs = avgGain / (avgLoss || 0.001);
  result.push(100 - (100 / (1 + rs)));

  for (let i = period + 1; i < data.length; i++) {
    const change = data[i] - data[i - 1];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? Math.abs(change) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    rs = avgGain / (avgLoss || 0.001);
    result.push(100 - (100 / (1 + rs)));
  }
  return result;
}

// MACD (12, 26, 9)
export function calculateMACD(data) {
  const ema12 = calculateEMA(data, 12);
  const ema26 = calculateEMA(data, 26);
  
  // Align lengths
  const offset = 26 - 12;
  const macdLine = [];
  for (let i = 0; i < ema26.length; i++) {
    macdLine.push(ema12[i + offset] - ema26[i]);
  }
  
  const signalLine = calculateEMA(macdLine, 9);
  const histogram = macdLine.slice(macdLine.length - signalLine.length).map((val, i) => val - signalLine[i]);

  return {
    macd: macdLine,
    signal: signalLine,
    histogram,
  };
}

// Bollinger Bands
export function calculateBollingerBands(data, period = 20, stdDev = 2) {
  const sma = calculateSMA(data, period);
  const result = [];

  for (let i = 0; i < sma.length; i++) {
    const slice = data.slice(i, i + period);
    const mean = sma[i];
    const variance = slice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / period;
    const sd = Math.sqrt(variance);

    result.push({
      upper: mean + stdDev * sd,
      middle: mean,
      lower: mean - stdDev * sd,
      bandwidth: ((mean + stdDev * sd) - (mean - stdDev * sd)) / mean * 100,
      percentB: (data[i + period - 1] - (mean - stdDev * sd)) / ((mean + stdDev * sd) - (mean - stdDev * sd)),
    });
  }
  return result;
}

// Average True Range (ATR) — for position sizing
export function calculateATR(highs, lows, closes, period = 14) {
  const trueRanges = [];
  
  for (let i = 1; i < closes.length; i++) {
    const tr = Math.max(
      highs[i] - lows[i],
      Math.abs(highs[i] - closes[i - 1]),
      Math.abs(lows[i] - closes[i - 1])
    );
    trueRanges.push(tr);
  }
  
  return calculateSMA(trueRanges, period);
}

// ============== SUPPORT & RESISTANCE ==============

export function findSupportResistance(candles, lookback = 20) {
  const closes = candles.map(c => c.close);
  const highs = candles.map(c => c.high);
  const lows = candles.map(c => c.low);
  
  // Find pivot points
  const supports = [];
  const resistances = [];
  
  for (let i = lookback; i < candles.length - lookback; i++) {
    // Support: low is lowest in window
    const lowWindow = lows.slice(i - lookback, i + lookback + 1);
    if (lows[i] === Math.min(...lowWindow)) {
      supports.push({ price: lows[i], index: i, date: candles[i].date });
    }
    
    // Resistance: high is highest in window
    const highWindow = highs.slice(i - lookback, i + lookback + 1);
    if (highs[i] === Math.max(...highWindow)) {
      resistances.push({ price: highs[i], index: i, date: candles[i].date });
    }
  }
  
  // Cluster nearby levels
  const clusterLevels = (levels, threshold = 0.02) => {
    if (levels.length === 0) return [];
    const sorted = [...levels].sort((a, b) => a.price - b.price);
    const clusters = [sorted[0]];
    
    for (let i = 1; i < sorted.length; i++) {
      const lastCluster = clusters[clusters.length - 1];
      if (Math.abs(sorted[i].price - lastCluster.price) / lastCluster.price < threshold) {
        // Merge: keep the stronger (more touches)
        lastCluster.price = (lastCluster.price + sorted[i].price) / 2;
      } else {
        clusters.push(sorted[i]);
      }
    }
    return clusters;
  };
  
  return {
    supports: clusterLevels(supports).slice(-5),
    resistances: clusterLevels(resistances).slice(-5),
  };
}

// ============== PATTERN DETECTION ==============

export function detectPatterns(candles) {
  const patterns = [];
  const closes = candles.map(c => c.close);
  const opens = candles.map(c => c.open);
  const highs = candles.map(c => c.high);
  const lows = candles.map(c => c.low);
  
  if (candles.length < 50) return patterns;
  
  // Golden Cross / Death Cross
  const ma50 = calculateSMA(closes, 50);
  const ma200 = calculateSMA(closes, 200);
  
  if (ma200.length >= 2) {
    const recent50 = ma50[ma50.length - 1];
    const prev50 = ma50[ma50.length - 2];
    const recent200 = ma200[ma200.length - 1];
    const prev200 = ma200[ma200.length - 2];
    
    if (prev50 <= prev200 && recent50 > recent200) {
      patterns.push({ name: '🟢 Golden Cross', type: 'BULLISH', confidence: 'HIGH' });
    }
    if (prev50 >= prev200 && recent50 < recent200) {
      patterns.push({ name: '🔴 Death Cross', type: 'BEARISH', confidence: 'HIGH' });
    }
  }
  
  // Engulfing
  const lastIdx = candles.length - 1;
  if (closes[lastIdx - 1] < opens[lastIdx - 1] && closes[lastIdx] > opens[lastIdx] &&
      opens[lastIdx] <= closes[lastIdx - 1] && closes[lastIdx] >= opens[lastIdx - 1]) {
    patterns.push({ name: '🟢 Bullish Engulfing', type: 'BULLISH', confidence: 'MEDIUM' });
  }
  if (closes[lastIdx - 1] > opens[lastIdx - 1] && closes[lastIdx] < opens[lastIdx] &&
      opens[lastIdx] >= closes[lastIdx - 1] && closes[lastIdx] <= opens[lastIdx - 1]) {
    patterns.push({ name: '🔴 Bearish Engulfing', type: 'BEARISH', confidence: 'MEDIUM' });
  }
  
  // Doji
  const lastBody = Math.abs(closes[lastIdx] - opens[lastIdx]);
  const lastRange = highs[lastIdx] - lows[lastIdx];
  if (lastRange > 0 && lastBody / lastRange < 0.1) {
    patterns.push({ name: '⚪ Doji (Indecision)', type: 'NEUTRAL', confidence: 'LOW' });
  }
  
  // Hammer (at support)
  const lowerShadow = Math.min(opens[lastIdx], closes[lastIdx]) - lows[lastIdx];
  if (lastRange > 0 && lowerShadow / lastRange > 0.6 && lastBody / lastRange < 0.3) {
    patterns.push({ name: '🟢 Hammer', type: 'BULLISH', confidence: 'MEDIUM' });
  }
  
  return patterns;
}

// ============== FULL ANALYSIS ==============

export function analyzeStock(candles) {
  const closes = candles.map(c => c.close);
  const highs = candles.map(c => c.high);
  const lows = candles.map(c => c.low);
  const volumes = candles.map(c => c.volume);
  
  if (closes.length < 30) {
    return { error: 'Insufficient data for analysis' };
  }
  
  const currentPrice = closes[closes.length - 1];
  
  // Moving Averages
  const sma20 = calculateSMA(closes, 20);
  const sma50 = calculateSMA(closes, 50);
  const ema12 = calculateEMA(closes, 12);
  const ema26 = calculateEMA(closes, 26);
  
  // RSI
  const rsi = calculateRSI(closes, 14);
  const currentRSI = rsi[rsi.length - 1];
  
  // MACD
  const macd = calculateMACD(closes);
  const currentMACD = macd.macd[macd.macd.length - 1];
  const currentSignal = macd.signal[macd.signal.length - 1];
  const currentHistogram = macd.histogram[macd.histogram.length - 1];
  
  // Bollinger Bands
  const bollinger = calculateBollingerBands(closes, 20, 2);
  const currentBB = bollinger[bollinger.length - 1];
  
  // ATR
  const atr = calculateATR(highs, lows, closes, 14);
  const currentATR = atr[atr.length - 1];
  
  // Support & Resistance
  const { supports, resistances } = findSupportResistance(candles);
  
  // Patterns
  const patterns = detectPatterns(candles);
  
  // Volume analysis
  const avgVolume = calculateSMA(volumes, 20);
  const currentVol = volumes[volumes.length - 1];
  const avgVol = avgVolume[avgVolume.length - 1];
  const volumeRatio = currentVol / (avgVol || 1);
  
  // Trend determination
  let trend = 'NEUTRAL';
  if (sma20.length >= 2 && sma50.length >= 2) {
    const recentSMA20 = sma20[sma20.length - 1];
    const recentSMA50 = sma50[sma50.length - 1];
    
    if (currentPrice > recentSMA20 && recentSMA20 > recentSMA50) trend = 'UPTREND';
    else if (currentPrice < recentSMA20 && recentSMA20 < recentSMA50) trend = 'DOWNTREND';
    else trend = 'SIDEWAYS';
  }
  
  // Buy/Sell recommendation
  let recommendation = 'HOLD';
  let confidence = 50;
  let reasoning = [];
  
  // Bullish signals
  if (currentRSI < 30) { recommendation = 'BUY'; confidence += 15; reasoning.push('RSI oversold'); }
  if (currentRSI < 40) { confidence += 5; reasoning.push('RSI approaching oversold'); }
  if (currentMACD > currentSignal && macd.histogram.length >= 2 && macd.histogram[macd.histogram.length - 2] < 0) {
    if (recommendation !== 'SELL') recommendation = 'BUY';
    confidence += 10; reasoning.push('MACD bullish crossover');
  }
  if (currentPrice <= currentBB.lower) { confidence += 10; reasoning.push('Price at lower Bollinger Band'); }
  if (patterns.some(p => p.type === 'BULLISH')) { confidence += 10; reasoning.push('Bullish pattern detected'); }
  if (trend === 'UPTREND') { confidence += 5; reasoning.push('In uptrend'); }
  
  // Bearish signals
  if (currentRSI > 70) { recommendation = 'SELL'; confidence += 15; reasoning.push('RSI overbought'); }
  if (currentRSI > 60) { confidence += 5; reasoning.push('RSI approaching overbought'); }
  if (currentMACD < currentSignal && macd.histogram.length >= 2 && macd.histogram[macd.histogram.length - 2] > 0) {
    if (recommendation !== 'BUY') recommendation = 'SELL';
    confidence += 10; reasoning.push('MACD bearish crossover');
  }
  if (currentPrice >= currentBB.upper) { confidence -= 5; reasoning.push('Price at upper Bollinger Band'); }
  if (patterns.some(p => p.type === 'BEARISH')) { confidence -= 10; reasoning.push('Bearish pattern detected'); }
  if (trend === 'DOWNTREND') { confidence -= 5; reasoning.push('In downtrend'); }
  
  confidence = Math.min(95, Math.max(5, confidence));
  
  // Position sizing (ATR-based)
  const riskPerTrade = 0.02; // 2% risk
  const stopLossATR = 2; // 2x ATR
  const stopLoss = recommendation === 'BUY' 
    ? currentPrice - (currentATR * stopLossATR)
    : currentPrice + (currentATR * stopLossATR);
  const takeProfit = recommendation === 'BUY'
    ? currentPrice + (currentATR * stopLossATR * 2)
    : currentPrice - (currentATR * stopLossATR * 2);
  
  // Find nearest support/resistance
  const nearestSupport = supports.length > 0 
    ? supports.filter(s => s.price < currentPrice).sort((a, b) => b.price - a.price)[0] 
    : null;
  const nearestResistance = resistances.length > 0
    ? resistances.filter(r => r.price > currentPrice).sort((a, b) => a.price - b.price)[0]
    : null;
  
  return {
    currentPrice,
    trend,
    recommendation,
    confidence,
    reasoning,
    
    indicators: {
      sma20: sma20[sma20.length - 1],
      sma50: sma50.length > 0 ? sma50[sma50.length - 1] : null,
      ema12: ema12[ema12.length - 1],
      ema26: ema26[ema26.length - 1],
      rsi: currentRSI,
      macd: currentMACD,
      macdSignal: currentSignal,
      macdHistogram: currentHistogram,
      bollingerUpper: currentBB.upper,
      bollingerMiddle: currentBB.middle,
      bollingerLower: currentBB.lower,
      atr: currentATR,
      volumeRatio,
    },
    
    levels: {
      nearestSupport: nearestSupport?.price || null,
      nearestResistance: nearestResistance?.price || null,
      stopLoss: Math.round(stopLoss * 100) / 100,
      takeProfit: Math.round(takeProfit * 100) / 100,
    },
    
    patterns,
    supports: supports.map(s => s.price),
    resistances: resistances.map(r => r.price),
    
    // ATR-based position sizing for 100M IDR portfolio
    positionSizing: {
      atrValue: currentATR,
      riskPerTrade: '2%',
      stopDistance: Math.round(currentATR * stopLossATR * 100) / 100,
      riskRewardRatio: '1:2',
    },
  };
}
