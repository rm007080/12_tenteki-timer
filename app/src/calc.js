(function (global) {
  'use strict';

  var VALID_DROP_FACTORS = [15, 20, 60];
  var MIN_VOLUME_ML = 10;
  var MAX_VOLUME_ML = 5000;
  var MINUTES_PER_DAY = 24 * 60;
  var END_TIME_STEP_MINUTES = 10;
  var MAX_EXPRESSION_LENGTH = 40;
  var DEFAULT_END_TIME_PRESETS = ['09:00', '21:00', ''];

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function roundVolume(input) {
    return Math.round(input / 10) * 10;
  }

  function parseVolume(volumeInput) {
    if (volumeInput === null || volumeInput === undefined || String(volumeInput).trim() === '') {
      return { error: '残量を入力してください' };
    }

    var numericVolume = Number(volumeInput);
    if (!Number.isFinite(numericVolume)) {
      return { error: '残量を入力してください' };
    }

    var roundedVolumeMl = roundVolume(numericVolume);
    if (roundedVolumeMl < MIN_VOLUME_ML) {
      return { error: '残量は10mL以上で入力してください', roundedVolumeMl: roundedVolumeMl };
    }

    if (roundedVolumeMl > MAX_VOLUME_ML) {
      return { error: '残量は5000mL以下で入力してください', roundedVolumeMl: roundedVolumeMl };
    }

    return { roundedVolumeMl: roundedVolumeMl };
  }

  function parseDropFactor(dropFactor) {
    var numericDropFactor = Number(dropFactor);
    if (!VALID_DROP_FACTORS.includes(numericDropFactor)) {
      return { error: '滴下係数を選択してください' };
    }

    return { dropFactor: numericDropFactor };
  }

  function parseEndTime(endTimeValue) {
    if (endTimeValue === null || endTimeValue === undefined || String(endTimeValue).trim() === '') {
      return { error: '終了予定時刻を入力してください' };
    }

    var match = /^(\d{2}):(\d{2})$/.exec(String(endTimeValue));
    if (!match) {
      return { error: '終了予定時刻を入力してください' };
    }

    var hour = Number(match[1]);
    var minute = Number(match[2]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      return { error: '終了予定時刻を入力してください' };
    }

    var roundedMinute = Math.round(minute / 10) * 10;
    if (roundedMinute === 60) {
      hour += 1;
      roundedMinute = 0;
    }
    if (hour === 24) {
      hour = 0;
    }

    return {
      hour: hour,
      minute: roundedMinute,
      roundedEndTimeText: pad2(hour) + ':' + pad2(roundedMinute)
    };
  }

  function normalizeNow(now) {
    var normalized = now instanceof Date ? new Date(now.getTime()) : new Date(now);
    if (Number.isNaN(normalized.getTime())) {
      normalized = new Date();
    }
    normalized.setSeconds(0, 0);
    return normalized;
  }

  function resolveEndDate(nowDate, roundedHour, roundedMinute) {
    var endDate = new Date(nowDate.getTime());
    endDate.setHours(roundedHour, roundedMinute, 0, 0);

    if (endDate.getTime() <= nowDate.getTime()) {
      endDate.setDate(endDate.getDate() + 1);
    }

    return endDate;
  }

  function formatRemainingMinutes(remainingMinutes) {
    var hours = Math.floor(remainingMinutes / 60);
    var minutes = remainingMinutes % 60;
    return hours + '時間' + pad2(minutes) + '分';
  }

  function formatRoundedPositive(rawValue, unit, lessThanOneText) {
    var roundedValue = Math.round(rawValue);
    if (roundedValue === 0 && rawValue > 0) {
      return { text: lessThanOneText, roundedValue: 0, isLessThanOne: true };
    }

    return { text: String(roundedValue) + unit, roundedValue: roundedValue, isLessThanOne: false };
  }

  // 秒/滴 = 60 ÷ 表示用の滴/分。小数第2位まで四捨五入して表示する。
  // 6000 ÷ 滴/分 を整数に丸めて「100分の1秒」単位で扱い、浮動小数の丸め誤差を避ける。
  function formatSecondsPerDrop(roundedDropsPerMinute) {
    var hundredths = Math.round(6000 / roundedDropsPerMinute);

    if (hundredths === 0) {
      return { text: '0.01秒未満に1滴', value: 0 };
    }

    var wholeSeconds = Math.floor(hundredths / 100);
    var fraction = hundredths % 100;

    return {
      text: '約' + wholeSeconds + '.' + pad2(fraction) + '秒に1滴',
      value: hundredths / 100
    };
  }

  function getSecondClockState(nowMs) {
    var numericNowMs = Number(nowMs);
    var date = Number.isFinite(numericNowMs) ? new Date(numericNowMs) : new Date();
    var second = date.getSeconds();

    return {
      second: second,
      angleDeg: second * 6
    };
  }

  function calculate(options) {
    var input = options || {};
    var errors = {};

    var volume = parseVolume(input.volumeInput);
    if (volume.error) {
      errors.volume = volume.error;
    }

    var endTime = parseEndTime(input.endTimeValue);
    if (endTime.error) {
      errors.endTime = endTime.error;
    }

    var dropFactor = parseDropFactor(input.dropFactor);
    if (dropFactor.error) {
      errors.dropFactor = dropFactor.error;
    }

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors: errors, result: null };
    }

    var nowDate = normalizeNow(input.now);
    var endDate = resolveEndDate(nowDate, endTime.hour, endTime.minute);
    var remainingMinutes = Math.round((endDate.getTime() - nowDate.getTime()) / 60000);

    if (remainingMinutes <= 0 || remainingMinutes > MINUTES_PER_DAY) {
      return {
        ok: false,
        errors: { endTime: '終了予定時刻を入力してください' },
        result: null
      };
    }

    var mlPerHourRaw = volume.roundedVolumeMl / remainingMinutes * 60;
    var dropsPerMinuteRaw = volume.roundedVolumeMl / remainingMinutes * dropFactor.dropFactor;
    var mlPerHour = formatRoundedPositive(mlPerHourRaw, 'mL/h', '1mL/h未満');
    var dropsPerMinute = formatRoundedPositive(dropsPerMinuteRaw, '滴/分', '1滴/分未満');
    var secondsPerDropValue = null;
    var secondsPerDropText = '';
    var mainText = dropsPerMinute.text;

    if (!dropsPerMinute.isLessThanOne) {
      var secondsPerDrop = formatSecondsPerDrop(dropsPerMinute.roundedValue);
      secondsPerDropValue = secondsPerDrop.value;
      secondsPerDropText = secondsPerDrop.text;
      mainText = secondsPerDropText;
    }

    var conditionText = [
      '条件：残量' + volume.roundedVolumeMl + 'mL',
      '終了' + endTime.roundedEndTimeText,
      '残り' + formatRemainingMinutes(remainingMinutes),
      dropFactor.dropFactor + '滴/mL'
    ].join(' / ');

    return {
      ok: true,
      errors: {},
      result: {
        mainText: mainText,
        dropsPerMinuteText: dropsPerMinute.text,
        mlPerHourText: mlPerHour.text,
        secondsPerDropText: secondsPerDropText,
        secondsPerDropValue: secondsPerDropValue,
        conditionText: conditionText,
        roundedVolumeMl: volume.roundedVolumeMl,
        roundedEndTimeText: endTime.roundedEndTimeText,
        remainingMinutes: remainingMinutes
      }
    };
  }

  // ---- 電卓 ----

  function tokenizeExpression(text) {
    var tokens = [];
    var rest = text;
    var numberPattern = /^(\d+(?:\.\d*)?|\.\d+)/;

    while (rest.length > 0) {
      var numberMatch = numberPattern.exec(rest);
      if (numberMatch) {
        tokens.push({ type: 'number', value: Number(numberMatch[1]) });
        rest = rest.slice(numberMatch[1].length);
        continue;
      }

      var operator = rest.charAt(0);
      if ('+-*/'.indexOf(operator) !== -1) {
        tokens.push({ type: 'operator', value: operator });
        rest = rest.slice(1);
        continue;
      }

      return { error: '使えない文字が含まれています' };
    }

    return { tokens: tokens };
  }

  function normalizeExpressionText(text) {
    return String(text === null || text === undefined ? '' : text)
      .replace(/[×xX＊]/g, '*')
      .replace(/[÷／]/g, '/')
      .replace(/[−－]/g, '-')
      .replace(/＋/g, '+')
      .replace(/\s+/g, '');
  }

  function evaluateExpression(text) {
    var normalized = normalizeExpressionText(text);

    if (normalized === '') {
      return { ok: false, error: '式を入力してください' };
    }

    if (normalized.length > MAX_EXPRESSION_LENGTH) {
      return { ok: false, error: '式が長すぎます' };
    }

    var tokenized = tokenizeExpression(normalized);
    if (tokenized.error) {
      return { ok: false, error: tokenized.error };
    }

    var tokens = tokenized.tokens;
    if (tokens[0].type !== 'number') {
      return { ok: false, error: '式の最初は数字にしてください' };
    }

    for (var i = 1; i < tokens.length; i += 1) {
      if (tokens[i].type === tokens[i - 1].type) {
        return {
          ok: false,
          error: tokens[i].type === 'operator' ? '演算子が続いています' : '式が正しくありません'
        };
      }
    }

    if (tokens[tokens.length - 1].type !== 'number') {
      return { ok: false, error: '式が完成していません' };
    }

    // 掛け算・割り算を先に計算する。
    var terms = [tokens[0].value];
    var additiveOperators = [];
    for (var j = 1; j < tokens.length; j += 2) {
      var operatorToken = tokens[j].value;
      var operand = tokens[j + 1].value;

      if (operatorToken === '*') {
        terms[terms.length - 1] *= operand;
      } else if (operatorToken === '/') {
        if (operand === 0) {
          return { ok: false, error: '0で割ることはできません' };
        }
        terms[terms.length - 1] /= operand;
      } else {
        additiveOperators.push(operatorToken);
        terms.push(operand);
      }
    }

    var value = terms[0];
    for (var k = 0; k < additiveOperators.length; k += 1) {
      value = additiveOperators[k] === '+' ? value + terms[k + 1] : value - terms[k + 1];
    }

    if (!Number.isFinite(value)) {
      return { ok: false, error: '計算結果が大きすぎます' };
    }

    // 0.1 + 0.2 のような浮動小数の誤差を整える。
    var cleaned = Math.round(value * 1e10) / 1e10;
    if (Number.isFinite(cleaned)) {
      value = cleaned;
    }
    if (value === 0) {
      value = 0;
    }

    return { ok: true, value: value };
  }

  function formatCalculatorNumber(value) {
    if (!Number.isFinite(value)) {
      return '';
    }

    if (Math.abs(value) >= 1e15) {
      return String(value);
    }

    return String(Number(value.toFixed(10)));
  }

  // ---- 終了予定時刻 ----

  function timeTextToMinutes(value) {
    var parsed = parseEndTime(value);
    if (parsed.error) {
      return null;
    }
    return parsed.hour * 60 + parsed.minute;
  }

  function minutesToTimeText(totalMinutes) {
    var normalized = ((totalMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    return pad2(Math.floor(normalized / 60)) + ':' + pad2(normalized % 60);
  }

  function normalizeTimeToStep(value) {
    var parsed = parseEndTime(value);
    return parsed.error ? '' : parsed.roundedEndTimeText;
  }

  // 現在時刻より後で最も近い10分単位の時刻（例: 08:00 -> 08:10、08:03 -> 08:10）。
  function getNextStepTime(now) {
    var nowDate = normalizeNow(now);
    var nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
    var next = Math.floor(nowMinutes / END_TIME_STEP_MINUTES) * END_TIME_STEP_MINUTES + END_TIME_STEP_MINUTES;
    return minutesToTimeText(next);
  }

  // ±ボタン用。値が空なら getNextStepTime を起点にし、10分単位でなければ計算と同じ丸めで揃えてから加減する。
  function adjustEndTime(value, deltaMinutes, now) {
    var baseMinutes = timeTextToMinutes(value);
    if (baseMinutes === null) {
      baseMinutes = timeTextToMinutes(getNextStepTime(now));
    }

    return minutesToTimeText(baseMinutes + Number(deltaMinutes || 0));
  }

  // 計算と同じ規則で、終了予定時刻が今日か翌日かを返す。
  function describeEndTime(value, now) {
    var parsed = parseEndTime(value);
    if (parsed.error) {
      return { ok: false };
    }

    var nowDate = normalizeNow(now);
    var endDate = resolveEndDate(nowDate, parsed.hour, parsed.minute);
    var isNextDay = endDate.getDate() !== nowDate.getDate() ||
      endDate.getMonth() !== nowDate.getMonth() ||
      endDate.getFullYear() !== nowDate.getFullYear();
    var remainingMinutes = Math.round((endDate.getTime() - nowDate.getTime()) / 60000);

    return {
      ok: true,
      roundedEndTimeText: parsed.roundedEndTimeText,
      isNextDay: isNextDay,
      dayLabel: isNextDay ? '翌日' : '今日',
      remainingMinutes: remainingMinutes,
      remainingText: formatRemainingMinutes(remainingMinutes)
    };
  }

  function getDefaultPresets() {
    return DEFAULT_END_TIME_PRESETS.slice();
  }

  // 保存値を検証する。壊れた要素だけ初期値に戻す。
  function normalizePresets(raw) {
    var defaults = getDefaultPresets();
    if (!Array.isArray(raw)) {
      return defaults;
    }

    return defaults.map(function (defaultValue, index) {
      var candidate = raw[index];
      if (candidate === '') {
        return '';
      }
      if (typeof candidate !== 'string') {
        return defaultValue;
      }
      var normalized = normalizeTimeToStep(candidate);
      return normalized || defaultValue;
    });
  }

  // 時計盤：外周 1〜12、内周 13〜23 と 00。角度は12時方向を0度とする。
  function getDialHourLayout() {
    var layout = [];
    for (var hour = 0; hour < 24; hour += 1) {
      var isOuter = hour >= 1 && hour <= 12;
      layout.push({
        value: hour,
        label: hour === 0 ? '00' : String(hour),
        ring: isOuter ? 'outer' : 'inner',
        angleDeg: (hour % 12) * 30
      });
    }
    return layout;
  }

  function getDialMinuteLayout() {
    var layout = [];
    for (var minute = 0; minute < 60; minute += END_TIME_STEP_MINUTES) {
      layout.push({
        value: minute,
        label: pad2(minute),
        angleDeg: minute * 6
      });
    }
    return layout;
  }

  global.TentekiCalc = {
    calculate: calculate,
    getSecondClockState: getSecondClockState,
    validateVolume: parseVolume,
    evaluateExpression: evaluateExpression,
    formatCalculatorNumber: formatCalculatorNumber,
    normalizeTimeToStep: normalizeTimeToStep,
    minutesToTimeText: minutesToTimeText,
    timeTextToMinutes: timeTextToMinutes,
    getNextStepTime: getNextStepTime,
    adjustEndTime: adjustEndTime,
    describeEndTime: describeEndTime,
    getDefaultPresets: getDefaultPresets,
    normalizePresets: normalizePresets,
    getDialHourLayout: getDialHourLayout,
    getDialMinuteLayout: getDialMinuteLayout,
    MAX_VOLUME_ML: MAX_VOLUME_ML,
    END_TIME_STEP_MINUTES: END_TIME_STEP_MINUTES
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = global.TentekiCalc;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
