import { synthesizer } from './synthesizer.js';

// --- 전역 상태 관리 ---
let alarms = [];
let activeTab = 'clock';

// 타이머 변수
let timerInterval = null;
let timerDuration = 0; // 전체 타이머 초
let timerSecondsLeft = 0; // 남은 타이머 초
let isTimerRunning = false;
const timerCircumference = 2 * Math.PI * 120; // 2 * pi * r = 753.98

// 스톱워치 변수
let swInterval = null;
let swStartTime = 0;
let swElapsedTime = 0;
let isSwRunning = false;
let laps = [];
let lastLapTime = 0;

// 현재 작동 중인 알람 객체 참조
let ringingAlarm = null;
let ringCheckInterval = null;
let lastTriggeredMinute = ''; // 'HH:MM' 형태, 한 분에 중복 실행 차단

// --- DOM 요소 참조 ---
const navButtons = document.querySelectorAll('.nav-btn');
const tabContents = document.querySelectorAll('.tab-content');
const notiBtn = document.getElementById('notification-toggle');

// 시계 요소
const digitalTimeEl = document.getElementById('digital-time');
const digitalDateEl = document.getElementById('digital-date');
const hourHand = document.querySelector('.hour-hand');
const minuteHand = document.querySelector('.minute-hand');
const secondHand = document.querySelector('.second-hand');

// 알람 요소
const alarmsList = document.getElementById('alarms-list');
const emptyStateEl = document.getElementById('alarm-empty-state');
const alarmModal = document.getElementById('alarm-modal');
const btnAddAlarmModal = document.getElementById('btn-add-alarm-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnCancelModal = document.getElementById('btn-cancel-modal');
const btnSaveAlarm = document.getElementById('btn-save-alarm');
const btnSoundPreview = document.getElementById('btn-sound-preview');

// 알람 생성 모달의 폼 필드
const inputAlarmTime = document.getElementById('alarm-time');
const inputAlarmLabel = document.getElementById('alarm-label');
const selectAlarmSound = document.getElementById('alarm-sound');
const selectAlarmSnooze = document.getElementById('alarm-snooze');
const dayButtons = document.querySelectorAll('.day-btn');
let selectedDays = []; // [0, 1, 2...] 0=일요일

// 알람 트리거(울림) 화면 요소
const alarmTriggerScreen = document.getElementById('alarm-trigger-screen');
const triggerLabelEl = document.getElementById('trigger-label');
const triggerTimeEl = document.getElementById('trigger-time');
const btnTriggerSnooze = document.getElementById('btn-trigger-snooze');
const btnTriggerDismiss = document.getElementById('btn-trigger-dismiss');

// 타이머 요소
const timerDisplay = document.getElementById('timer-display');
const timerProgress = document.getElementById('timer-progress');
const timerInputs = document.getElementById('timer-inputs');
const inputTimerHours = document.getElementById('timer-hours');
const inputTimerMinutes = document.getElementById('timer-minutes');
const inputTimerSeconds = document.getElementById('timer-seconds');
const btnTimerStart = document.getElementById('btn-timer-start');
const btnTimerReset = document.getElementById('btn-timer-reset');
const timerStartIcon = document.getElementById('timer-start-icon');

// 스톱워치 요소
const swDisplay = document.getElementById('sw-display');
const swMsDisplay = document.getElementById('sw-ms');
const btnSwStart = document.getElementById('btn-sw-start');
const btnSwLap = document.getElementById('btn-sw-lap');
const btnSwReset = document.getElementById('btn-sw-reset');
const lapsContainer = document.getElementById('sw-laps-container');
const lapsBody = document.getElementById('sw-laps-body');

// --- 초기화 이벤트 및 리스너 등록 ---
document.addEventListener('DOMContentLoaded', () => {
    // Lucide Icons 초기화
    lucide.createIcons();
    
    // 로컬 스토리지에서 알람 로드
    loadAlarms();

    // 탭 전환 바인딩
    navButtons.forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // 알림 권한 체크 및 토글 이벤트
    checkNotificationPermission();
    notiBtn.addEventListener('click', requestNotificationPermission);

    // 시계 기동
    startClock();

    // 알람 감시 루프 시작 (1초 주기)
    ringCheckInterval = setInterval(checkAlarms, 1000);

    // 알람 모달 바인딩
    btnAddAlarmModal.addEventListener('click', openAlarmModal);
    btnCloseModal.addEventListener('click', closeAlarmModal);
    btnCancelModal.addEventListener('click', closeAlarmModal);
    btnSaveAlarm.addEventListener('click', saveAlarm);
    
    // 요일 버튼 클릭 토글
    dayButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const day = parseInt(btn.dataset.day);
            if (selectedDays.includes(day)) {
                selectedDays = selectedDays.filter(d => d !== day);
                btn.classList.remove('active');
            } else {
                selectedDays.push(day);
                btn.classList.add('active');
            }
        });
    });

    // 사운드 미리듣기
    let previewing = false;
    btnSoundPreview.addEventListener('click', () => {
        if (previewing) {
            synthesizer.stop();
            btnSoundPreview.innerHTML = '<i data-lucide="play-circle"></i>';
            lucide.createIcons();
            previewing = false;
        } else {
            synthesizer.start(selectAlarmSound.value);
            btnSoundPreview.innerHTML = '<i data-lucide="pause-circle"></i>';
            lucide.createIcons();
            previewing = true;
            
            // 3초 후 자동 정지
            setTimeout(() => {
                if (previewing) {
                    synthesizer.stop();
                    btnSoundPreview.innerHTML = '<i data-lucide="play-circle"></i>';
                    lucide.createIcons();
                    previewing = false;
                }
            }, 3000);
        }
    });

    // 알람 제어 (스누즈, 끄기)
    btnTriggerDismiss.addEventListener('click', dismissRingingAlarm);
    btnTriggerSnooze.addEventListener('click', snoozeRingingAlarm);

    // 타이머 바인딩
    timerProgress.style.strokeDasharray = timerCircumference;
    timerProgress.style.strokeDashoffset = timerCircumference;
    btnTimerStart.addEventListener('click', toggleTimer);
    btnTimerReset.addEventListener('click', resetTimer);

    // 스톱워치 바인딩
    btnSwStart.addEventListener('click', toggleStopwatch);
    btnSwLap.addEventListener('click', recordSwLap);
    btnSwReset.addEventListener('click', resetStopwatch);
});

// --- 1. 탭 전환 기능 ---
function switchTab(tabId) {
    activeTab = tabId;
    
    navButtons.forEach(btn => {
        if (btn.dataset.tab === tabId) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    tabContents.forEach(content => {
        if (content.id === `${tabId}-tab`) {
            content.classList.add('active');
        } else {
            content.classList.remove('active');
        }
    });

    // Lucide 아이콘 리렌더링 (동적 돔 추가 대응)
    lucide.createIcons();
}

// --- 2. 시계 로직 ---
function startClock() {
    function updateClock() {
        const now = new Date();
        
        // 디지털 시간 갱신
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const seconds = String(now.getSeconds()).padStart(2, '0');
        digitalTimeEl.textContent = `${hours}:${minutes}:${seconds}`;

        // 날짜 포맷팅
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const date = String(now.getDate()).padStart(2, '0');
        const daysKr = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
        const dayName = daysKr[now.getDay()];
        digitalDateEl.textContent = `${year}년 ${month}월 ${date}일 ${dayName}`;

        // 아날로그 시계 바늘 회전 계산
        const hr = now.getHours();
        const min = now.getMinutes();
        const sec = now.getSeconds();
        const ms = now.getMilliseconds();

        // 꿀흐름 효과(부드럽게 회전)를 위해 ms 추가 계산
        const secondDeg = ((sec + ms / 1000) * 6); // 360 / 60 = 6도
        const minuteDeg = (min * 6) + (secondDeg / 60);
        const hourDeg = ((hr % 12) * 30) + (minuteDeg / 12); // 360 / 12 = 30도

        hourHand.style.transform = `translateX(-50%) rotate(${hourDeg}deg)`;
        minuteHand.style.transform = `translateX(-50%) rotate(${minuteDeg}deg)`;
        secondHand.style.transform = `translateX(-50%) rotate(${secondDeg}deg)`;

        requestAnimationFrame(updateClock);
    }
    requestAnimationFrame(updateClock);
}

// --- 3. 알람 핵심 비즈니스 로직 ---

// 알람 로드 및 로컬 스토리지 연동
function loadAlarms() {
    const saved = localStorage.getItem('alarms');
    if (saved) {
        try {
            alarms = JSON.parse(saved);
        } catch (e) {
            alarms = [];
        }
    }
    renderAlarms();
}

function saveAlarmsToStorage() {
    localStorage.setItem('alarms', JSON.stringify(alarms));
}

// 알람 렌더링
function renderAlarms() {
    alarmsList.innerHTML = '';
    
    // 알람 정렬 (시간순)
    alarms.sort((a, b) => a.time.localeCompare(b.time));

    if (alarms.length === 0) {
        emptyStateEl.style.display = 'flex';
        alarmsList.appendChild(emptyStateEl);
        return;
    }

    emptyStateEl.style.display = 'none';

    alarms.forEach(alarm => {
        const card = document.createElement('div');
        card.className = `alarm-card ${alarm.active ? '' : 'inactive'}`;

        // 시간의 오전/오후 계산
        const [hourStr, minStr] = alarm.time.split(':');
        const hour = parseInt(hourStr);
        const ampm = hour >= 12 ? '오후' : '오전';
        const displayHour = hour % 12 === 0 ? 12 : hour % 12;
        const displayTime = `${String(displayHour).padStart(2, '0')}:${minStr}`;

        // 요일 정보 파싱
        let repeatText = '한 번만 울림';
        if (alarm.days && alarm.days.length > 0) {
            if (alarm.days.length === 7) {
                repeatText = '매일 반복';
            } else if (alarm.days.length === 5 && !alarm.days.includes(0) && !alarm.days.includes(6)) {
                repeatText = '평일 반복';
            } else if (alarm.days.length === 2 && alarm.days.includes(0) && alarm.days.includes(6)) {
                repeatText = '주말 반복';
            } else {
                const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
                repeatText = alarm.days.map(d => dayNames[d]).join(', ') + ' 반복';
            }
        }

        // 벨소리 매칭 텍스트
        const soundNames = {
            classic: '클래식 벨',
            chime: '힐링 하프',
            pulse: '디지털 펄스',
            scifi: 'SF 경보'
        };
        const soundText = soundNames[alarm.sound] || '클래식 벨';

        // 스누즈 텍스트
        const snoozeText = alarm.snooze > 0 ? `${alarm.snooze}분 다시 울림` : '스누즈 없음';

        card.innerHTML = `
            <div class="alarm-card-left">
                <div class="alarm-card-time-row">
                    <span class="alarm-card-ampm">${ampm}</span>
                    <span class="alarm-card-time">${displayTime}</span>
                    <span class="alarm-card-label">${escapeHtml(alarm.label)}</span>
                </div>
                <div class="alarm-card-info">
                    <div class="alarm-info-item">
                        <i data-lucide="repeat"></i>
                        <span>${repeatText}</span>
                    </div>
                    <div class="alarm-info-item">
                        <i data-lucide="music"></i>
                        <span>${soundText}</span>
                    </div>
                    <div class="alarm-info-item">
                        <i data-lucide="bell-ring"></i>
                        <span>${snoozeText}</span>
                    </div>
                </div>
            </div>
            <div class="alarm-card-right">
                <label class="switch">
                    <input type="checkbox" class="alarm-toggle" data-id="${alarm.id}" ${alarm.active ? 'checked' : ''}>
                    <span class="slider"></span>
                </label>
                <button class="btn-icon btn-delete-alarm" data-id="${alarm.id}">
                    <i data-lucide="trash-2"></i>
                </button>
            </div>
        `;

        alarmsList.appendChild(card);
    });

    // Lucide Icons 적용
    lucide.createIcons();

    // 동적 생성된 토글 스위치 및 삭제 버튼 이벤트 바인딩
    document.querySelectorAll('.alarm-toggle').forEach(el => {
        el.addEventListener('change', (e) => {
            toggleAlarmActive(e.target.dataset.id, e.target.checked);
        });
    });

    document.querySelectorAll('.btn-delete-alarm').forEach(el => {
        el.addEventListener('click', (e) => {
            const btn = e.currentTarget;
            deleteAlarm(btn.dataset.id);
        });
    });
}

// 알람 활성화/비활성화 스위칭
function toggleAlarmActive(id, isActive) {
    alarms = alarms.map(alarm => {
        if (alarm.id === id) {
            return { ...alarm, active: isActive };
        }
        return alarm;
    });
    saveAlarmsToStorage();
    renderAlarms();
}

// 알람 삭제
function deleteAlarm(id) {
    alarms = alarms.filter(alarm => alarm.id !== id);
    saveAlarmsToStorage();
    renderAlarms();
}

// 알람 모달 오픈
function openAlarmModal() {
    selectedDays = [];
    dayButtons.forEach(btn => btn.classList.remove('active'));
    inputAlarmLabel.value = '알람';
    inputAlarmTime.value = '07:00';
    selectAlarmSound.value = 'classic';
    selectAlarmSnooze.value = '5';
    
    alarmModal.classList.add('active');
}

// 알람 모달 클로즈
function closeAlarmModal() {
    alarmModal.classList.remove('active');
    synthesizer.stop();
}

// 알람 신규 저장
function saveAlarm() {
    const timeValue = inputAlarmTime.value;
    const labelValue = inputAlarmLabel.value.trim() || '알람';
    const soundValue = selectAlarmSound.value;
    const snoozeValue = parseInt(selectAlarmSnooze.value);

    if (!timeValue) {
        alert('올바른 시간을 선택해 주세요.');
        return;
    }

    const newAlarm = {
        id: 'alarm_' + Date.now(),
        time: timeValue,
        label: labelValue,
        days: [...selectedDays].sort(),
        sound: soundValue,
        snooze: snoozeValue,
        active: true
    };

    alarms.push(newAlarm);
    saveAlarmsToStorage();
    closeAlarmModal();
    renderAlarms();
}

// 1초 주기로 알람 발화 체크
function checkAlarms() {
    const now = new Date();
    const currentHourMin = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const currentDay = now.getDay(); // 0-6

    // 이미 이번 분에 트리거된 이력이 있다면 건너뜀
    if (lastTriggeredMinute === currentHourMin) return;

    alarms.forEach(alarm => {
        if (!alarm.active) return;

        // 시간 확인
        if (alarm.time === currentHourMin) {
            // 요일 체크 (설정된 요일이 있는 경우에만 요일 매칭 수행, 빈 배열은 매일)
            if (alarm.days.length > 0 && !alarm.days.includes(currentDay)) {
                return;
            }

            // 조건 충족 시 알람 트리거!
            triggerAlarm(alarm);
        }
    });
}

// 알람 실행 및 울림 화면 기동
function triggerAlarm(alarm) {
    ringingAlarm = alarm;
    lastTriggeredMinute = alarm.time; // 중복 울림 방지 설정

    // UI 모달 세팅
    triggerLabelEl.textContent = alarm.label;
    triggerTimeEl.textContent = alarm.time;
    btnTriggerSnooze.textContent = alarm.snooze > 0 ? `스누즈 (${alarm.snooze}분)` : '스누즈 없음';
    btnTriggerSnooze.disabled = alarm.snooze === 0;

    alarmTriggerScreen.classList.add('active');

    // 실시간 오디오 신시사이저 기동
    synthesizer.start(alarm.sound);

    // 윈도우 시스템 알림 발송
    sendSystemNotification(alarm.label, `${alarm.time} 알람이 울립니다!`);
}

// 알람 끄기(Dismiss)
function dismissRingingAlarm() {
    if (!ringingAlarm) return;

    synthesizer.stop();
    alarmTriggerScreen.classList.remove('active');

    // 한 번만 울리는 알람일 경우 비활성화 처리
    if (ringingAlarm.days.length === 0) {
        toggleAlarmActive(ringingAlarm.id, false);
    }

    ringingAlarm = null;
}

// 스누즈(Snooze) 실행
function snoozeRingingAlarm() {
    if (!ringingAlarm || ringingAlarm.snooze === 0) return;

    synthesizer.stop();
    alarmTriggerScreen.classList.remove('active');

    // 스누즈 알람을 현재 시간 + 스누즈 분 만큼 뒤로 임시 생성
    const now = new Date();
    now.setMinutes(now.getMinutes() + ringingAlarm.snooze);
    
    const snoozeHour = String(now.getHours()).padStart(2, '0');
    const snoozeMin = String(now.getMinutes()).padStart(2, '0');
    const snoozeTime = `${snoozeHour}:${snoozeMin}`;

    const tempSnoozeAlarm = {
        id: 'snooze_' + Date.now(),
        time: snoozeTime,
        label: `${ringingAlarm.label} (스누즈)`,
        days: [], // 바로 울려야 하므로 빈 요일
        sound: ringingAlarm.sound,
        snooze: ringingAlarm.snooze,
        active: true
    };

    alarms.push(tempSnoozeAlarm);
    // 임시 스누즈 알람은 저장하진 않고 메모리 배열에만 유지했다가 울린 뒤 소멸시킴 (또는 목록에서 식별하게 렌더링)
    renderAlarms();

    ringingAlarm = null;
}

// --- 4. 타이머(Timer) 모듈 로직 ---
function toggleTimer() {
    if (isTimerRunning) {
        // 일시 정지
        clearInterval(timerInterval);
        isTimerRunning = false;
        timerStartIcon.setAttribute('data-lucide', 'play');
        btnTimerReset.disabled = false;
    } else {
        // 시작 또는 재개
        if (timerSecondsLeft <= 0) {
            // 시간 파싱하여 새로 설정
            const h = parseInt(inputTimerHours.value) || 0;
            const m = parseInt(inputTimerMinutes.value) || 0;
            const s = parseInt(inputTimerSeconds.value) || 0;

            timerDuration = (h * 3600) + (m * 60) + s;
            
            if (timerDuration <= 0) {
                alert('올바른 시간을 입력하세요.');
                return;
            }

            timerSecondsLeft = timerDuration;
        }

        // 인풋 가림 및 동작 상태 설정
        timerInputs.style.display = 'none';
        isTimerRunning = true;
        timerStartIcon.setAttribute('data-lucide', 'pause');
        btnTimerReset.disabled = true;

        timerInterval = setInterval(updateTimerTick, 1000);
        updateTimerProgressUI();
    }
    lucide.createIcons();
}

function updateTimerTick() {
    if (timerSecondsLeft > 0) {
        timerSecondsLeft--;
        updateTimerProgressUI();
    } else {
        // 타이머 완결
        clearInterval(timerInterval);
        isTimerRunning = false;
        timerStartIcon.setAttribute('data-lucide', 'play');
        btnTimerReset.disabled = false;
        timerInputs.style.display = 'flex';
        
        lucide.createIcons();

        // 소리 발생 및 브라우저 알림
        synthesizer.start('classic');
        sendSystemNotification('타이머 완료', '설정한 타이머 시간이 모두 소요되었습니다!');
        
        // 5초 간 삐 소리 울림 알림 팝업
        setTimeout(() => {
            synthesizer.stop();
        }, 5000);

        alert('타이머가 종료되었습니다!');
    }
}

function updateTimerProgressUI() {
    // 남은 시간 계산 및 텍스트 오버레이 갱신
    const h = Math.floor(timerSecondsLeft / 3600);
    const m = Math.floor((timerSecondsLeft % 3600) / 60);
    const s = timerSecondsLeft % 60;
    
    timerDisplay.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

    // SVG 게이지 대시 오프셋 조절
    const progressFraction = timerSecondsLeft / timerDuration;
    const offset = timerCircumference - (progressFraction * timerCircumference);
    timerProgress.style.strokeDashoffset = offset;
}

function resetTimer() {
    clearInterval(timerInterval);
    isTimerRunning = false;
    timerSecondsLeft = 0;
    timerDuration = 0;
    timerDisplay.textContent = '00:00:00';
    timerProgress.style.strokeDashoffset = timerCircumference;
    timerInputs.style.display = 'flex';
    timerStartIcon.setAttribute('data-lucide', 'play');
    btnTimerReset.disabled = true;
    lucide.createIcons();
}

// --- 5. 스톱워치(Stopwatch) 모듈 로직 ---
function toggleStopwatch() {
    if (isSwRunning) {
        // 일시 중지
        clearInterval(swInterval);
        isSwRunning = false;
        btnSwStart.textContent = '재개';
        btnSwStart.className = 'btn btn-primary';
        btnSwLap.disabled = true;
        btnSwReset.disabled = false;
    } else {
        // 시작 또는 재개
        swStartTime = Date.now() - swElapsedTime;
        isSwRunning = true;
        btnSwStart.textContent = '중지';
        btnSwStart.className = 'btn btn-danger';
        btnSwLap.disabled = false;
        btnSwReset.disabled = true;

        swInterval = setInterval(updateStopwatchTick, 10);
    }
}

function updateStopwatchTick() {
    swElapsedTime = Date.now() - swStartTime;

    const totalSeconds = Math.floor(swElapsedTime / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    const ms = Math.floor((swElapsedTime % 1000) / 10);

    swDisplay.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    swMsDisplay.textContent = `.${String(ms).padStart(2, '0')}`;
}

function recordSwLap() {
    const currentElapsed = swElapsedTime;
    const lapDiff = currentElapsed - lastLapTime;
    lastLapTime = currentElapsed;

    const lapNumber = laps.length + 1;
    
    const formatTime = (timeMs) => {
        const totalSec = Math.floor(timeMs / 1000);
        const h = Math.floor(totalSec / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        const ms = Math.floor((timeMs % 1000) / 10);
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
    };

    const lapData = {
        number: lapNumber,
        lapTime: formatTime(lapDiff),
        overallTime: formatTime(currentElapsed)
    };

    laps.unshift(lapData); // 최신 랩이 위에 오도록 배치

    // 테이블 돔 렌더링
    lapsContainer.style.display = 'block';
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
        <td>랩 ${lapData.number}</td>
        <td style="color: var(--secondary); font-weight: 500;">${lapData.lapTime}</td>
        <td>${lapData.overallTime}</td>
    `;
    
    lapsBody.insertBefore(tr, lapsBody.firstChild);
}

function resetStopwatch() {
    clearInterval(swInterval);
    isSwRunning = false;
    swElapsedTime = 0;
    lastLapTime = 0;
    laps = [];

    swDisplay.textContent = '00:00:00';
    swMsDisplay.textContent = '.00';
    
    btnSwStart.textContent = '시작';
    btnSwStart.className = 'btn btn-primary';
    btnSwLap.disabled = true;
    btnSwReset.disabled = true;

    lapsContainer.style.display = 'none';
    lapsBody.innerHTML = '';
}

// --- 6. 윈도우 시스템 알림 연동 ---
function checkNotificationPermission() {
    if (!('Notification' in window)) {
        notiBtn.style.display = 'none';
        return;
    }

    if (Notification.permission === 'granted') {
        notiBtn.innerHTML = '<i data-lucide="check"></i><span>알림 허용 완료</span>';
        notiBtn.style.background = 'rgba(16, 185, 129, 0.15)';
        notiBtn.style.borderColor = 'rgba(16, 185, 129, 0.3)';
        notiBtn.style.color = '#34d399';
        notiBtn.disabled = true;
    } else if (Notification.permission === 'denied') {
        notiBtn.innerHTML = '<i data-lucide="bell-off"></i><span>알림 권한 차단됨</span>';
        notiBtn.disabled = true;
    }
}

function requestNotificationPermission() {
    if (!('Notification' in window)) return;

    Notification.requestPermission().then(permission => {
        checkNotificationPermission();
        lucide.createIcons();
    });
}

function sendSystemNotification(title, message) {
    if (Notification.permission === 'granted') {
        new Notification(title, {
            body: message,
            icon: 'https://cdn-icons-png.flaticon.com/512/3100/3100234.png' // 시계 기본 아이콘 데모
        });
    }
}

// 안전한 HTML 이스케이프 유틸리티
function escapeHtml(text) {
    const div = document.createElement('div');
    div.innerText = text;
    return div.innerHTML;
}
