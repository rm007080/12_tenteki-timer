(function () {
  'use strict';

  var DEFAULT_DROP_FACTOR = 20;
  var CLOCK_CENTER = 80;
  var CLOCK_TICK_OUTER_RADIUS = 54;
  var CLOCK_TICK_INNER_RADIUS = 50;
  var CLOCK_FIVE_SECOND_TICK_INNER_RADIUS = 45;
  var CLOCK_NUMBER_RADIUS = 63;
  var CLOCK_HAND_RADIUS = 43;
  var selectedDropFactor = DEFAULT_DROP_FACTOR;
  var hasRenderedResult = false;
  var clockTimeoutId = null;
  var isResettingAfterSuccess = false;

  var form = document.getElementById('calculation-form');
  var volumeInput = document.getElementById('volume-input');
  var endTimeInput = document.getElementById('end-time-input');
  var volumeError = document.getElementById('volume-error');
  var endTimeError = document.getElementById('end-time-error');
  var dropFactorError = document.getElementById('drop-factor-error');
  var factorButtons = Array.prototype.slice.call(document.querySelectorAll('.factor-button'));
  var resultPanel = document.getElementById('result-panel');
  var mainResult = document.getElementById('main-result');
  var dropsResult = document.getElementById('drops-result');
  var mlResult = document.getElementById('ml-result');
  var conditionText = document.getElementById('condition-text');
  var staleResult = document.getElementById('stale-result');
  var clockTicks = document.getElementById('clock-ticks');
  var clockNumbers = document.getElementById('clock-numbers');
  var clockHand = document.getElementById('clock-hand');

  // ---- 改良（2026-12）で追加した部品。古いindex.htmlと混ざっても計算フォームが動くよう、要素がない機能は使わない。 ----
  var PRESET_STORAGE_KEY = 'tenteki-timer.endTimePresets.v1';
  var CALC_DISPLAY_OPERATORS = ['+', '−', '×', '÷'];
  var MAX_CALC_EXPRESSION_LENGTH = 40;
  var DIAL_OUTER_RADIUS = 41;
  var DIAL_INNER_RADIUS = 27;

  var calculatorToggle = document.getElementById('calculator-toggle');
  var calculatorPanel = document.getElementById('calculator-panel');
  var calculatorTitle = document.getElementById('calculator-title');
  var calcExpressionOutput = document.getElementById('calc-expression');
  var calcPreview = document.getElementById('calc-preview');
  var calcError = document.getElementById('calc-error');
  var calcKeys = document.getElementById('calc-keys');
  var calcCancelButton = document.getElementById('calc-cancel');
  var calcApplyButton = document.getElementById('calc-apply');

  var presetButtons = Array.prototype.slice.call(document.querySelectorAll('.preset-button'));
  var presetSettingsToggle = document.getElementById('preset-settings-toggle');
  var presetSettingsPanel = document.getElementById('preset-settings-panel');
  var presetSettingsTitle = document.getElementById('preset-settings-title');
  var presetInputs = Array.prototype.slice.call(document.querySelectorAll('.preset-input'));
  var presetClearButtons = Array.prototype.slice.call(document.querySelectorAll('.preset-clear'));
  var presetResetButton = document.getElementById('preset-reset');
  var presetCancelButton = document.getElementById('preset-cancel');
  var presetSaveButton = document.getElementById('preset-save');
  var presetStatus = document.getElementById('preset-status');

  var adjustButtons = Array.prototype.slice.call(document.querySelectorAll('.adjust-button'));
  var endTimeHint = document.getElementById('end-time-hint');

  var dialToggle = document.getElementById('dial-toggle');
  var dialPanel = document.getElementById('dial-panel');
  var dialTitle = document.getElementById('dial-title');
  var dialHourTab = document.getElementById('dial-hour-tab');
  var dialMinuteTab = document.getElementById('dial-minute-tab');
  var dialInstruction = document.getElementById('dial-instruction');
  var dialHand = document.getElementById('dial-hand');
  var dialHourButtonsBox = document.getElementById('dial-hour-buttons');
  var dialMinuteButtonsBox = document.getElementById('dial-minute-buttons');
  var dialLive = document.getElementById('dial-live');
  var dialCancelButton = document.getElementById('dial-cancel');
  var dialApplyButton = document.getElementById('dial-apply');

  var calcExpression = '';
  var calcJustEvaluated = false;
  var endTimePresets = ['', '', ''];
  var dialHour = 0;
  var dialMinute = 0;
  var dialMode = 'hour';
  var dialHourButtons = [];
  var dialMinuteButtons = [];
  var hintIntervalId = null;

  function setSelectedDropFactor(dropFactor) {
    selectedDropFactor = Number(dropFactor);

    factorButtons.forEach(function (button) {
      var isSelected = Number(button.dataset.dropFactor) === selectedDropFactor;
      button.classList.toggle('is-selected', isSelected);
      button.setAttribute('aria-pressed', String(isSelected));
    });

    dropFactorError.textContent = '';
  }

  function markDisplayedResultStale() {
    if (!hasRenderedResult || isResettingAfterSuccess) {
      return;
    }

    staleResult.hidden = false;
  }

  function clearErrors() {
    volumeError.textContent = '';
    endTimeError.textContent = '';
    dropFactorError.textContent = '';
    volumeInput.setAttribute('aria-invalid', 'false');
    endTimeInput.setAttribute('aria-invalid', 'false');
  }

  function showErrors(errors) {
    clearErrors();

    if (errors.volume) {
      volumeError.textContent = errors.volume;
      volumeInput.setAttribute('aria-invalid', 'true');
    }

    if (errors.endTime) {
      endTimeError.textContent = errors.endTime;
      endTimeInput.setAttribute('aria-invalid', 'true');
    }

    if (errors.dropFactor) {
      dropFactorError.textContent = errors.dropFactor;
    }
  }

  function focusFirstInvalid(errors) {
    if (errors.volume) {
      volumeInput.focus();
      return;
    }

    if (errors.endTime) {
      endTimeInput.focus();
      return;
    }

    if (errors.dropFactor && factorButtons.length > 0) {
      factorButtons[0].focus();
    }
  }

  function renderResult(result) {
    mainResult.textContent = result.mainText;
    dropsResult.textContent = result.dropsPerMinuteText;
    mlResult.textContent = result.mlPerHourText;
    conditionText.textContent = result.conditionText;
    staleResult.hidden = true;
    hasRenderedResult = true;
  }

  function resetInputs() {
    isResettingAfterSuccess = true;
    volumeInput.value = '';
    endTimeInput.value = '';
    setSelectedDropFactor(DEFAULT_DROP_FACTOR);
    closeCalculator(false);
    closeDial(false);
    refreshEndTimeHelpers();
    isResettingAfterSuccess = false;
  }

  function polarPoint(angleDeg, radius) {
    var radians = (angleDeg - 90) * Math.PI / 180;
    return {
      x: CLOCK_CENTER + Math.cos(radians) * radius,
      y: CLOCK_CENTER + Math.sin(radians) * radius
    };
  }

  function setLineByAngle(element, angleDeg, innerRadius, outerRadius) {
    var start = polarPoint(angleDeg, innerRadius);
    var end = polarPoint(angleDeg, outerRadius);

    element.setAttribute('x1', start.x.toFixed(2));
    element.setAttribute('y1', start.y.toFixed(2));
    element.setAttribute('x2', end.x.toFixed(2));
    element.setAttribute('y2', end.y.toFixed(2));
  }

  function createSvgElement(tagName) {
    return document.createElementNS('http://www.w3.org/2000/svg', tagName);
  }

  function buildClockFace() {
    if (!clockTicks || !clockNumbers) {
      return;
    }

    for (var second = 0; second < 60; second += 1) {
      var angleDeg = second * 6;
      var isFiveSecondTick = second % 5 === 0;
      var tick = createSvgElement('line');
      tick.setAttribute('class', isFiveSecondTick ? 'clock-tick clock-tick-major' : 'clock-tick');
      setLineByAngle(
        tick,
        angleDeg,
        isFiveSecondTick ? CLOCK_FIVE_SECOND_TICK_INNER_RADIUS : CLOCK_TICK_INNER_RADIUS,
        CLOCK_TICK_OUTER_RADIUS
      );
      clockTicks.appendChild(tick);

      if (isFiveSecondTick) {
        var labelPoint = polarPoint(angleDeg, CLOCK_NUMBER_RADIUS);
        var number = createSvgElement('text');
        number.setAttribute('class', 'clock-number');
        number.setAttribute('x', labelPoint.x.toFixed(2));
        number.setAttribute('y', labelPoint.y.toFixed(2));
        number.textContent = String(second);
        clockNumbers.appendChild(number);
      }
    }
  }

  function updateClock() {
    if (!clockHand) {
      return;
    }

    var state = window.TentekiCalc.getSecondClockState(Date.now());
    setLineByAngle(clockHand, state.angleDeg, 0, CLOCK_HAND_RADIUS);
    scheduleNextClockUpdate();
  }

  function stopClockTimer() {
    if (clockTimeoutId !== null) {
      window.clearTimeout(clockTimeoutId);
      clockTimeoutId = null;
    }
  }

  function scheduleNextClockUpdate() {
    var nowMs = Date.now();
    var delayMs = 1000 - (nowMs % 1000);

    if (delayMs < 50) {
      delayMs += 1000;
    }

    stopClockTimer();
    clockTimeoutId = window.setTimeout(updateClock, delayMs);
  }

  function scrollToResult() {
    window.requestAnimationFrame(function () {
      var reducedMotion = window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      resultPanel.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start'
      });
    });
  }

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function isOpen(panel) {
    return Boolean(panel) && !panel.hidden;
  }

  function onVolumeChanged() {
    volumeError.textContent = '';
    volumeInput.setAttribute('aria-invalid', 'false');
    markDisplayedResultStale();
  }

  function onEndTimeChanged() {
    endTimeError.textContent = '';
    endTimeInput.setAttribute('aria-invalid', 'false');
    markDisplayedResultStale();
    refreshEndTimeHelpers();
  }

  function setEndTimeValue(value) {
    endTimeInput.value = value;
    onEndTimeChanged();
  }

  // ---- 終了時刻の補助表示（今日／翌日）と ± ボタン ----

  function refreshEndTimeHelpers() {
    syncPresetSelection();

    if (typeof window.TentekiCalc.describeEndTime !== 'function') {
      return;
    }

    var hasValue = endTimeInput.value !== '';

    adjustButtons.forEach(function (button) {
      var delta = Number(button.dataset.adjustMinutes);
      // 空欄から「早くする」を押すと気づかないうちに翌日になるため、押せないようにする。
      button.disabled = !hasValue && delta < 0;
    });

    if (!endTimeHint) {
      return;
    }

    var description = window.TentekiCalc.describeEndTime(endTimeInput.value, new Date());
    if (!description.ok) {
      endTimeHint.textContent = '';
      return;
    }

    endTimeHint.textContent = '終了予定: ' + description.dayLabel + ' ' + description.roundedEndTimeText +
      '（あと' + description.remainingText + '）';
  }

  function startHintTimer() {
    stopHintTimer();
    if (endTimeHint) {
      hintIntervalId = window.setInterval(refreshEndTimeHelpers, 15000);
    }
  }

  function stopHintTimer() {
    if (hintIntervalId !== null) {
      window.clearInterval(hintIntervalId);
      hintIntervalId = null;
    }
  }

  // ---- 電卓 ----

  function toDisplayExpression(text) {
    return String(text).replace(/-/g, '−').replace(/\*/g, '×').replace(/\//g, '÷');
  }

  function isCalcOperator(character) {
    return CALC_DISPLAY_OPERATORS.indexOf(character) !== -1;
  }

  function renderCalculator() {
    calcExpressionOutput.textContent = calcExpression === '' ? '0' : calcExpression;

    var evaluation = window.TentekiCalc.evaluateExpression(calcExpression);
    if (!evaluation.ok) {
      calcPreview.textContent = '';
      return;
    }

    var resultText = toDisplayExpression(window.TentekiCalc.formatCalculatorNumber(evaluation.value));
    var volumeCheck = window.TentekiCalc.validateVolume(evaluation.value);
    if (volumeCheck.error) {
      calcPreview.textContent = '= ' + resultText + '（' + volumeCheck.error + '）';
      return;
    }

    calcPreview.textContent = '= ' + resultText + '　計算に使う値 ' + volumeCheck.roundedVolumeMl + 'mL';
  }

  function openCalculator() {
    closeDial(false);
    closePresetSettings(false);

    // 入力欄が普通の数字のときだけ、その値から計算を始める。
    calcExpression = /^\d+(\.\d+)?$/.test(volumeInput.value) ? volumeInput.value : '';
    calcJustEvaluated = false;
    calcError.textContent = '';
    calculatorPanel.hidden = false;
    calculatorToggle.setAttribute('aria-expanded', 'true');
    renderCalculator();
    calculatorTitle.focus();
  }

  function closeCalculator(returnFocus) {
    if (!isOpen(calculatorPanel)) {
      return;
    }

    calculatorPanel.hidden = true;
    calculatorToggle.setAttribute('aria-expanded', 'false');
    calcError.textContent = '';

    if (returnFocus) {
      calculatorToggle.focus();
    }
  }

  function pressCalcKey(key) {
    calcError.textContent = '';

    if (key === 'clear') {
      calcExpression = '';
      calcJustEvaluated = false;
    } else if (key === 'back') {
      calcExpression = calcExpression.slice(0, -1);
      calcJustEvaluated = false;
    } else if (key === 'equals') {
      var evaluation = window.TentekiCalc.evaluateExpression(calcExpression);
      if (!evaluation.ok) {
        calcError.textContent = evaluation.error;
      } else {
        calcExpression = toDisplayExpression(window.TentekiCalc.formatCalculatorNumber(evaluation.value));
        calcJustEvaluated = true;
      }
    } else if (isCalcOperator(key)) {
      if (calcExpression === '') {
        calcError.textContent = '式の最初は数字にしてください';
      } else if (isCalcOperator(calcExpression.slice(-1))) {
        // 演算子を続けて押したときは、最後の演算子を置き換える。
        calcExpression = calcExpression.slice(0, -1) + key;
      } else if (calcExpression.length >= MAX_CALC_EXPRESSION_LENGTH) {
        calcError.textContent = '式が長すぎます';
      } else {
        calcExpression += key;
      }
      calcJustEvaluated = false;
    } else {
      if (calcJustEvaluated) {
        // 「=」のあとに数字を押したら、新しい式として始める。
        calcExpression = '';
        calcJustEvaluated = false;
      }

      if (calcExpression.length >= MAX_CALC_EXPRESSION_LENGTH) {
        calcError.textContent = '式が長すぎます';
      } else {
        calcExpression += key;
      }
    }

    renderCalculator();
  }

  function applyCalculator() {
    var evaluation = window.TentekiCalc.evaluateExpression(calcExpression);
    if (!evaluation.ok) {
      calcError.textContent = evaluation.error;
      return;
    }

    var volumeCheck = window.TentekiCalc.validateVolume(evaluation.value);
    if (volumeCheck.error) {
      calcError.textContent = volumeCheck.error;
      return;
    }

    volumeInput.value = window.TentekiCalc.formatCalculatorNumber(evaluation.value);
    onVolumeChanged();
    closeCalculator(true);
  }

  function setUpCalculator() {
    if (!calculatorToggle || !calculatorPanel || !calculatorTitle || !calcExpressionOutput ||
        !calcPreview || !calcError || !calcKeys || !calcCancelButton || !calcApplyButton ||
        typeof window.TentekiCalc.evaluateExpression !== 'function') {
      if (calculatorToggle) {
        calculatorToggle.hidden = true;
      }
      return;
    }

    calculatorToggle.addEventListener('click', function () {
      if (isOpen(calculatorPanel)) {
        closeCalculator(true);
      } else {
        openCalculator();
      }
    });

    calcKeys.addEventListener('click', function (event) {
      var button = event.target.closest('[data-calc-key]');
      if (button) {
        pressCalcKey(button.dataset.calcKey);
      }
    });

    calcCancelButton.addEventListener('click', function () {
      closeCalculator(true);
    });

    calcApplyButton.addEventListener('click', applyCalculator);

    calculatorPanel.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeCalculator(true);
      }
    });
  }

  // ---- 終了時刻プリセット ----

  function getPresetStorage() {
    try {
      var storage = window.localStorage;
      return storage || null;
    } catch (error) {
      return null;
    }
  }

  function loadPresets() {
    var storage = getPresetStorage();
    if (!storage) {
      return window.TentekiCalc.getDefaultPresets();
    }

    try {
      var raw = storage.getItem(PRESET_STORAGE_KEY);
      if (raw === null) {
        return window.TentekiCalc.getDefaultPresets();
      }
      return window.TentekiCalc.normalizePresets(JSON.parse(raw));
    } catch (error) {
      return window.TentekiCalc.getDefaultPresets();
    }
  }

  function savePresets(presets) {
    var storage = getPresetStorage();
    if (!storage) {
      return false;
    }

    try {
      storage.setItem(PRESET_STORAGE_KEY, JSON.stringify(presets));
      return true;
    } catch (error) {
      return false;
    }
  }

  function renderPresetButtons() {
    presetButtons.forEach(function (button, index) {
      var value = endTimePresets[index] || '';
      if (value === '') {
        button.textContent = '未設定';
        button.disabled = true;
        button.setAttribute('aria-label', 'プリセット' + (index + 1) + 'は未設定');
      } else {
        button.textContent = value;
        button.disabled = false;
        button.setAttribute('aria-label', '終了予定時刻を' + value + 'にする');
      }
    });

    syncPresetSelection();
  }

  // 入力欄の時刻とプリセットの時刻が同じ間だけ、そのボタンを選択中として強調する。
  // ±ボタン・時計盤・手入力で別の時刻にすると消え、同じ時刻に戻すとまた付く（2026-12-23 ユーザー決定）。
  function syncPresetSelection() {
    presetButtons.forEach(function (button, index) {
      var value = endTimePresets[index] || '';
      var isSelected = value !== '' && endTimeInput.value === value;
      button.classList.toggle('is-selected', isSelected);
      button.setAttribute('aria-pressed', String(isSelected));
    });
  }

  function fillPresetInputs(values) {
    presetInputs.forEach(function (input, index) {
      input.value = values[index] || '';
    });
  }

  function openPresetSettings() {
    closeCalculator(false);
    closeDial(false);
    fillPresetInputs(endTimePresets);
    presetStatus.textContent = '';
    presetSettingsPanel.hidden = false;
    presetSettingsToggle.setAttribute('aria-expanded', 'true');
    presetSettingsTitle.focus();
  }

  function closePresetSettings(returnFocus) {
    if (!isOpen(presetSettingsPanel)) {
      return;
    }

    presetSettingsPanel.hidden = true;
    presetSettingsToggle.setAttribute('aria-expanded', 'false');

    if (returnFocus) {
      presetSettingsToggle.focus();
    }
  }

  function savePresetSettings() {
    var values = presetInputs.map(function (input) {
      return window.TentekiCalc.normalizeTimeToStep(input.value);
    });

    endTimePresets = window.TentekiCalc.normalizePresets(values);
    renderPresetButtons();
    var saved = savePresets(endTimePresets);
    closePresetSettings(true);
    presetStatus.textContent = saved ?
      'プリセットを保存しました' :
      'この端末では保存できませんでした（今回の起動中だけ有効です）';
  }

  function setUpPresets() {
    if (presetButtons.length === 0 || typeof window.TentekiCalc.normalizePresets !== 'function') {
      return;
    }

    endTimePresets = loadPresets();
    renderPresetButtons();

    presetButtons.forEach(function (button, index) {
      button.addEventListener('click', function () {
        var value = endTimePresets[index];
        if (value) {
          closeDial(false);
          setEndTimeValue(value);
        }
      });
    });

    if (!presetSettingsToggle || !presetSettingsPanel || !presetSettingsTitle || presetInputs.length === 0 ||
        !presetResetButton || !presetCancelButton || !presetSaveButton || !presetStatus) {
      if (presetSettingsToggle) {
        presetSettingsToggle.hidden = true;
      }
      return;
    }

    presetSettingsToggle.addEventListener('click', function () {
      if (isOpen(presetSettingsPanel)) {
        closePresetSettings(true);
      } else {
        openPresetSettings();
      }
    });

    presetClearButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        var input = presetInputs[Number(button.dataset.presetClear)];
        if (input) {
          input.value = '';
          input.focus();
        }
      });
    });

    presetInputs.forEach(function (input) {
      // 設定欄でEnterを押しても点滴の計算を送信しない。
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
        }
      });
    });

    presetResetButton.addEventListener('click', function () {
      fillPresetInputs(window.TentekiCalc.getDefaultPresets());
      presetStatus.textContent = '初期値を入れました。保存すると確定します';
    });

    presetCancelButton.addEventListener('click', function () {
      presetStatus.textContent = '';
      closePresetSettings(true);
    });

    presetSaveButton.addEventListener('click', savePresetSettings);

    presetSettingsPanel.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        presetStatus.textContent = '';
        closePresetSettings(true);
      }
    });
  }

  function setUpAdjustButtons() {
    if (typeof window.TentekiCalc.adjustEndTime !== 'function') {
      adjustButtons.forEach(function (button) {
        button.hidden = true;
      });
      return;
    }

    adjustButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        var delta = Number(button.dataset.adjustMinutes);
        if (endTimeInput.value === '' && delta < 0) {
          return;
        }

        closeDial(false);
        setEndTimeValue(window.TentekiCalc.adjustEndTime(endTimeInput.value, delta, new Date()));
      });
    });
  }

  // ---- 時計盤 ----

  function dialPoint(angleDeg, radius) {
    var radians = angleDeg * Math.PI / 180;
    return {
      x: 50 + Math.sin(radians) * radius,
      y: 50 - Math.cos(radians) * radius
    };
  }

  function createDialButton(container, item, radius, labelSuffix) {
    var button = document.createElement('button');
    var point = dialPoint(item.angleDeg, radius);
    button.type = 'button';
    button.className = 'dial-button';
    button.textContent = item.label;
    button.setAttribute('aria-label', item.label + labelSuffix);
    button.setAttribute('aria-pressed', 'false');
    // CSPで style 属性は使えないため、CSSOMで配置する。
    button.style.left = point.x.toFixed(2) + '%';
    button.style.top = point.y.toFixed(2) + '%';
    container.appendChild(button);
    return button;
  }

  function buildDial() {
    window.TentekiCalc.getDialHourLayout().forEach(function (item) {
      var radius = item.ring === 'outer' ? DIAL_OUTER_RADIUS : DIAL_INNER_RADIUS;
      var button = createDialButton(dialHourButtonsBox, item, radius, '時');
      button.classList.add(item.ring === 'outer' ? 'dial-outer' : 'dial-inner');
      if (item.value === 0) {
        button.classList.add('dial-midnight');
        button.setAttribute('aria-label', '0時');
      }
      if (item.value === 12) {
        button.classList.add('dial-noon');
      }
      button.addEventListener('click', function () {
        dialHour = item.value;
        dialMode = 'minute';
        renderDial();
        announceDial();
        focusSelectedDialButton();
      });
      dialHourButtons.push({ value: item.value, ring: item.ring, angleDeg: item.angleDeg, element: button });
    });

    window.TentekiCalc.getDialMinuteLayout().forEach(function (item) {
      var button = createDialButton(dialMinuteButtonsBox, item, DIAL_OUTER_RADIUS, '分');
      button.classList.add('dial-outer');
      button.addEventListener('click', function () {
        dialMinute = item.value;
        renderDial();
        announceDial();
      });
      dialMinuteButtons.push({ value: item.value, angleDeg: item.angleDeg, element: button });
    });
  }

  function renderDial() {
    var isHourMode = dialMode === 'hour';
    var handAngle = 0;
    var handRadius = DIAL_OUTER_RADIUS;

    dialHourButtonsBox.hidden = !isHourMode;
    dialMinuteButtonsBox.hidden = isHourMode;
    dialHourTab.textContent = pad2(dialHour);
    dialMinuteTab.textContent = pad2(dialMinute);
    dialHourTab.setAttribute('aria-pressed', String(isHourMode));
    dialMinuteTab.setAttribute('aria-pressed', String(!isHourMode));
    dialHourTab.setAttribute('aria-label', '時を選ぶ（いまは' + dialHour + '時）');
    dialMinuteTab.setAttribute('aria-label', '分を選ぶ（いまは' + pad2(dialMinute) + '分）');
    dialInstruction.textContent = isHourMode ?
      '時を選んでください（内側は13〜23時と0時）' :
      '分を選んでください（10分単位）';

    dialHourButtons.forEach(function (entry) {
      var isSelected = entry.value === dialHour;
      entry.element.setAttribute('aria-pressed', String(isSelected));
      entry.element.classList.toggle('is-selected', isSelected);
      if (isSelected && isHourMode) {
        handAngle = entry.angleDeg;
        handRadius = entry.ring === 'outer' ? DIAL_OUTER_RADIUS : DIAL_INNER_RADIUS;
      }
    });

    dialMinuteButtons.forEach(function (entry) {
      var isSelected = entry.value === dialMinute;
      entry.element.setAttribute('aria-pressed', String(isSelected));
      entry.element.classList.toggle('is-selected', isSelected);
      if (isSelected && !isHourMode) {
        handAngle = entry.angleDeg;
      }
    });

    if (dialHand) {
      // 針はボタンの手前で止める。
      var end = dialPoint(handAngle, handRadius - 7);
      dialHand.setAttribute('x2', end.x.toFixed(2));
      dialHand.setAttribute('y2', end.y.toFixed(2));
    }
  }

  function announceDial() {
    if (dialLive) {
      dialLive.textContent = '選択中 ' + pad2(dialHour) + '時' + pad2(dialMinute) + '分';
    }
  }

  function focusSelectedDialButton() {
    var list = dialMode === 'hour' ? dialHourButtons : dialMinuteButtons;
    var selectedValue = dialMode === 'hour' ? dialHour : dialMinute;
    list.forEach(function (entry) {
      if (entry.value === selectedValue) {
        entry.element.focus();
      }
    });
  }

  function openDial() {
    closeCalculator(false);
    closePresetSettings(false);

    // 時刻欄が空なら、次の10分単位の時刻から始める。
    var startValue = window.TentekiCalc.normalizeTimeToStep(endTimeInput.value) ||
      window.TentekiCalc.getNextStepTime(new Date());
    var startMinutes = window.TentekiCalc.timeTextToMinutes(startValue);
    dialHour = Math.floor(startMinutes / 60);
    dialMinute = startMinutes % 60;
    dialMode = 'hour';
    dialPanel.hidden = false;
    dialToggle.setAttribute('aria-expanded', 'true');
    renderDial();
    announceDial();
    dialTitle.focus();
  }

  function closeDial(returnFocus) {
    if (!isOpen(dialPanel)) {
      return;
    }

    dialPanel.hidden = true;
    dialToggle.setAttribute('aria-expanded', 'false');

    if (returnFocus) {
      dialToggle.focus();
    }
  }

  function applyDial() {
    setEndTimeValue(pad2(dialHour) + ':' + pad2(dialMinute));
    closeDial(true);
  }

  function setUpDial() {
    if (!dialToggle || !dialPanel || !dialTitle || !dialHourTab || !dialMinuteTab || !dialInstruction ||
        !dialHourButtonsBox || !dialMinuteButtonsBox || !dialCancelButton || !dialApplyButton ||
        typeof window.TentekiCalc.getDialHourLayout !== 'function') {
      if (dialToggle) {
        dialToggle.hidden = true;
      }
      return;
    }

    buildDial();

    dialToggle.addEventListener('click', function () {
      if (isOpen(dialPanel)) {
        closeDial(true);
      } else {
        openDial();
      }
    });

    dialHourTab.addEventListener('click', function () {
      dialMode = 'hour';
      renderDial();
      focusSelectedDialButton();
    });

    dialMinuteTab.addEventListener('click', function () {
      dialMode = 'minute';
      renderDial();
      focusSelectedDialButton();
    });

    dialCancelButton.addEventListener('click', function () {
      closeDial(true);
    });

    dialApplyButton.addEventListener('click', applyDial);

    dialPanel.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDial(true);
      }
    });
  }

  factorButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      var previousDropFactor = selectedDropFactor;
      setSelectedDropFactor(button.dataset.dropFactor);

      if (Number(button.dataset.dropFactor) !== previousDropFactor) {
        markDisplayedResultStale();
      }
    });
  });

  volumeInput.addEventListener('input', onVolumeChanged);
  endTimeInput.addEventListener('input', onEndTimeChanged);

  volumeInput.addEventListener('change', markDisplayedResultStale);
  endTimeInput.addEventListener('change', function () {
    markDisplayedResultStale();
    refreshEndTimeHelpers();
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();

    // 電卓や時計盤を開いたまま計算すると、反映前の値で計算してしまうため止める。
    if (isOpen(calculatorPanel)) {
      clearErrors();
      volumeError.textContent = '電卓の結果を反映するか、キャンセルしてください';
      calculatorTitle.focus();
      return;
    }

    if (isOpen(dialPanel)) {
      clearErrors();
      endTimeError.textContent = '時計盤の時刻を決定するか、キャンセルしてください';
      dialTitle.focus();
      return;
    }

    var clickedAt = new Date();
    var calculation = window.TentekiCalc.calculate({
      volumeInput: volumeInput.value,
      endTimeValue: endTimeInput.value,
      dropFactor: selectedDropFactor,
      now: clickedAt
    });

    if (!calculation.ok) {
      showErrors(calculation.errors);
      markDisplayedResultStale();
      focusFirstInvalid(calculation.errors);
      return;
    }

    clearErrors();
    renderResult(calculation.result);
    resetInputs();
    scrollToResult();
  });

  window.addEventListener('pagehide', function () {
    stopClockTimer();
    stopHintTimer();
  });
  window.addEventListener('pageshow', function () {
    updateClock();
    refreshEndTimeHelpers();
    startHintTimer();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stopClockTimer();
      stopHintTimer();
    } else {
      updateClock();
      refreshEndTimeHelpers();
      startHintTimer();
    }
  });

  setSelectedDropFactor(DEFAULT_DROP_FACTOR);
  buildClockFace();
  updateClock();
  setUpCalculator();
  setUpPresets();
  setUpAdjustButtons();
  setUpDial();
  refreshEndTimeHelpers();
  startHintTimer();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./service-worker.js');
    });
  }
})();
