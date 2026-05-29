/**
 * Fluent Alarm & Time Studio - Web Audio API Synthesizer Module
 * 실시간 고품질 오디오 파형 합성을 통해 외부 사운드 리소스가 불필요한 알람 재생기
 */

class AlarmSynthesizer {
    constructor() {
        this.ctx = null;
        this.activeNodes = [];
        this.loopTimer = null;
        this.isPlaying = false;
        this.currentTheme = 'classic';
    }

    // AudioContext 초기화 (사용자 상호작용 후 활성화 가능)
    initContext() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    /**
     * 알람 재생 시작
     * @param {string} theme - 'classic' | 'chime' | 'pulse' | 'scifi'
     */
    start(theme = 'classic') {
        this.initContext();
        if (this.isPlaying) this.stop();

        this.isPlaying = true;
        this.currentTheme = theme;
        
        // 테마별 사운드 루프 스케줄러 기동
        if (theme === 'classic') {
            this.playClassicLoop();
        } else if (theme === 'chime') {
            this.playChimeLoop();
        } else if (theme === 'pulse') {
            this.playPulseLoop();
        } else if (theme === 'scifi') {
            this.playSciFiLoop();
        }
    }

    // 알람 중지
    stop() {
        this.isPlaying = false;
        if (this.loopTimer) {
            clearInterval(this.loopTimer);
            this.loopTimer = null;
        }

        // 현재 활성화된 오디오 노드 즉시 정지 및 연결 해제
        this.activeNodes.forEach(node => {
            try {
                node.stop();
            } catch (e) {
                // 이미 정지되었을 수 있음
            }
        });
        this.activeNodes = [];
    }

    // 1. 클래식 벨: 주기적인 기계식 삐-삐-삐-삐 경고음
    playClassicLoop() {
        const scheduler = () => {
            if (!this.isPlaying) return;
            
            const now = this.ctx.currentTime;
            
            // 0.5초 동안 비프음 2번 울림 (각 0.15초 재생, 0.1초 쉬기)
            this.createBeep(880, now, 0.15);
            this.createBeep(880, now + 0.25, 0.15);
        };

        scheduler();
        this.loopTimer = setInterval(scheduler, 1000);
    }

    // 2. 힐링 하프: 펜타토닉 음계 기반의 평화롭고 잔잔한 종소리 아르페지오
    playChimeLoop() {
        // C 메이저 펜타토닉 음계 주파수 목록
        const scale = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
        let step = 0;

        const scheduler = () => {
            if (!this.isPlaying) return;
            const now = this.ctx.currentTime;
            
            // 한 번에 2개의 노트를 시간 차로 아르페지오 재생
            const note1 = scale[step % scale.length];
            const note2 = scale[(step + 2) % scale.length];

            this.createPluck(note1, now, 1.8);
            this.createPluck(note2, now + 0.25, 1.5);
            
            step += 1;
        };

        scheduler();
        this.loopTimer = setInterval(scheduler, 1600);
    }

    // 3. 디지털 펄스: LFO와 저역 필터를 활용한 고주파 테크노 비트
    playPulseLoop() {
        const scheduler = () => {
            if (!this.isPlaying) return;
            const now = this.ctx.currentTime;

            // 0.8초 동안 강렬한 스퀘어 펄스가 4회 통통 튐
            for (let i = 0; i < 4; i++) {
                const triggerTime = now + (i * 0.15);
                this.createPulseWave(150 + (i * 100), triggerTime, 0.08);
            }
        };

        scheduler();
        this.loopTimer = setInterval(scheduler, 800);
    }

    // 4. SF 경보: 에일리언 UFO나 함선 경고음 같은 주파수 스윕 효과
    playSciFiLoop() {
        const scheduler = () => {
            if (!this.isPlaying) return;
            const now = this.ctx.currentTime;

            // 주파수가 빠르게 위아래로 올라갔다 내려가는 사이렌 구현
            this.createSciFiSweep(now, 0.9);
        };

        scheduler();
        this.loopTimer = setInterval(scheduler, 1000);
    }

    // --- 노드 합성 헬퍼 메서드들 ---

    // 비프음 생성기 (클래식용)
    createBeep(freq, startTime, duration) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.12, startTime);
        // 클릭음 제거를 위한 미세 릴리즈
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + duration);

        this.activeNodes.push(osc);
    }

    // 튕김음 생성기 (하프용)
    createPluck(freq, startTime, duration) {
        const oscNode = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        const filterNode = this.ctx.createBiquadFilter();

        oscNode.type = 'triangle';
        oscNode.frequency.setValueAtTime(freq, startTime);

        // 약간의 코러스/주파수 비브라토 효과
        oscNode.frequency.linearRampToValueAtTime(freq + 3, startTime + duration);

        filterNode.type = 'lowpass';
        filterNode.frequency.setValueAtTime(1000, startTime);
        filterNode.frequency.exponentialRampToValueAtTime(200, startTime + duration);

        // 봉투(Envelope) 제어: 어택은 매우 빠르고, 디케이는 완만하게
        gainNode.gain.setValueAtTime(0.001, startTime);
        gainNode.gain.linearRampToValueAtTime(0.2, startTime + 0.05); // 어택
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration); // 릴리즈

        oscNode.connect(filterNode);
        filterNode.connect(gainNode);
        gainNode.connect(this.ctx.destination);

        oscNode.start(startTime);
        oscNode.stop(startTime + duration);

        this.activeNodes.push(oscNode);
    }

    // 디지털 펄스 생성기
    createPulseWave(freq, startTime, duration) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.15, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + duration);

        this.activeNodes.push(osc);
    }

    // SF 사이렌 생성기
    createSciFiSweep(startTime, duration) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        // 150Hz에서 1200Hz로 지수형 주파수 급상승
        osc.frequency.setValueAtTime(180, startTime);
        osc.frequency.exponentialRampToValueAtTime(1400, startTime + duration * 0.5);
        osc.frequency.exponentialRampToValueAtTime(180, startTime + duration);

        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.linearRampToValueAtTime(0.15, startTime + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + duration);

        this.activeNodes.push(osc);
    }
}

export const synthesizer = new AlarmSynthesizer();
