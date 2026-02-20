class SoundManager {
    private ctx: AudioContext | null = null;
    private masterGain: GainNode | null = null;
    private compressor: DynamicsCompressorNode | null = null;
    private isMuted: boolean = false;

    // C Major Pentatonic Scale for pleasant harmonies
    private scale = [
        261.63, // C4
        293.66, // D4
        329.63, // E4
        392.00, // G4
        440.00, // A4
        523.25, // C5
        587.33, // D5
        659.25, // E5
        783.99, // G5
        880.00, // A5
        1046.50 // C6
    ];

    constructor() {}

    private init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
            this.ctx = new AudioContext();
            
            // Compressor prevents clipping when many sounds play at once
            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -10;
            this.compressor.knee.value = 40;
            this.compressor.ratio.value = 12;
            this.compressor.attack.value = 0;
            this.compressor.release.value = 0.25;

            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.4; // Comfort volume

            this.compressor.connect(this.masterGain);
            this.masterGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    public setMuted(muted: boolean) {
        this.isMuted = muted;
        if (this.masterGain) {
            this.masterGain.gain.value = muted ? 0 : 0.4;
        }
    }

    // --- Sound Generators ---

    // 1. Soft Bubble Pop (Pickup)
    public playPickup() {
        this.init();
        if (this.isMuted || !this.ctx || !this.compressor) return;
        const t = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        // Pitch bend up for "picking up" feel
        osc.frequency.setValueAtTime(300, t);
        osc.frequency.exponentialRampToValueAtTime(600, t + 0.1);

        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.5, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);

        osc.connect(gain);
        gain.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.2);
    }

    // 2. Solid Wood/Mechanical Thock (Drop/Place)
    public playDrop() {
        this.init();
        if (this.isMuted || !this.ctx || !this.compressor) return;
        const t = this.ctx.currentTime;

        // Oscillator for body
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'triangle'; // Softer than square, fuller than sine
        osc.frequency.setValueAtTime(120, t);
        osc.frequency.exponentialRampToValueAtTime(40, t + 0.08); // Quick drop

        gain.gain.setValueAtTime(0.8, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);

        // Noise burst for "impact" click
        const bufferSize = this.ctx.sampleRate * 0.05; // 50ms
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.3, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, t + 0.03);

        // Filter for noise to make it "thuddy" not "hissy"
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 800;

        osc.connect(gain);
        gain.connect(this.compressor);
        
        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.compressor);

        osc.start(t);
        osc.stop(t + 0.15);
        noise.start(t);
    }

    public playError() {
        this.init();
        if (this.isMuted || !this.ctx || !this.compressor) return;
        const t = this.ctx.currentTime;
        
        // Soft low rejection
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.linearRampToValueAtTime(100, t + 0.15);
        
        gain.gain.setValueAtTime(0.3, t);
        gain.gain.linearRampToValueAtTime(0, t + 0.15);

        osc.connect(gain);
        gain.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.2);
    }

    // 3. Glass/Marimba Chime (Clear) - The "Dopamine" sound
    public playClear(count: number, combo: number) {
        this.init();
        if (this.isMuted || !this.ctx || !this.compressor) return;
        const t = this.ctx.currentTime;

        // Calculate pitch based on combo (traverse the pentatonic scale)
        // Loop back if combo is huge, but jump an octave
        const baseIndex = Math.min(combo, this.scale.length - 1);
        const baseFreq = this.scale[baseIndex];

        // Play a chord for multiple lines (Strum effect)
        for (let i = 0; i < count; i++) {
            const strumDelay = i * 0.05;
            // Notes in the chord: Root, Third, Fifth (approx via scale index)
            const noteIndex = Math.min(baseIndex + (i * 2), this.scale.length - 1);
            const freq = this.scale[noteIndex];

            this.createChimeNote(freq, t + strumDelay);
            
            // Add a sparkly overtone for high combos
            if (combo > 2) {
                this.createChimeNote(freq * 2, t + strumDelay + 0.02, 0.1); 
            }
        }
    }

    private createChimeNote(freq: number, time: number, volMultiplier: number = 1) {
        if (!this.ctx || !this.compressor) return;
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        // Sine is pure, but adding a tiny bit of FM creates "glass" texture
        osc.type = 'sine';
        osc.frequency.value = freq;

        // Envelope: Instant attack, long smooth release (bell-like)
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.6 * volMultiplier, time + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.8); // Long tail

        osc.connect(gain);
        gain.connect(this.compressor);
        
        osc.start(time);
        osc.stop(time + 1.0);
    }

    public playComboImpact(combo: number) {
        this.init();
        if (this.isMuted || !this.ctx || !this.compressor) return;
        // The main clear sound handles the tonality. 
        // This adds a subtle "shimmer" or "whoosh" for high excitement.
        if (combo < 2) return;

        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        // High frequency shimmer
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(2000 + (combo * 500), t);
        
        // Tremolo effect (volume wobble)
        const lfo = this.ctx.createOscillator();
        lfo.frequency.value = 10;
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 0.5;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);

        gain.gain.setValueAtTime(0.1, t);
        gain.gain.linearRampToValueAtTime(0, t + 0.5);

        osc.connect(gain);
        gain.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.5);
        lfo.start(t);
        lfo.stop(t + 0.5);
    }

    public playGameOver() {
        this.init();
        if (this.isMuted || !this.ctx || !this.compressor) return;
        const t = this.ctx.currentTime;
        
        // Descending chord
        [523.25, 493.88, 440.00, 392.00].forEach((freq, i) => {
            const osc = this.ctx!.createOscillator();
            const gain = this.ctx!.createGain();
            osc.frequency.value = freq;
            osc.type = 'triangle';
            gain.gain.setValueAtTime(0.2, t + i * 0.15);
            gain.gain.exponentialRampToValueAtTime(0.01, t + i * 0.15 + 0.5);
            osc.connect(gain);
            gain.connect(this.compressor!);
            osc.start(t + i * 0.15);
            osc.stop(t + i * 0.15 + 0.6);
        });
    }

    public playLevelUp() {
        // Just a nice major chord upward
        this.playClear(3, 5); 
    }
}

export const soundManager = new SoundManager();