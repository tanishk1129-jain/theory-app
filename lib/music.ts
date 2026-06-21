// Complete Music Theory Engine and Synthesizer Utilities

export const CHROMATIC_SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const CHROMATIC_FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

export interface ScalePattern {
  name: string;
  intervals: number[]; // Semitone offsets from root
  description: string;
  mood: string;
}

export interface ChordPattern {
  name: string;
  intervals: number[]; // Semitone offsets from root
  description: string;
  symbol: string;
}

export const SCALES: ScalePattern[] = [
  { name: "Major (Ionian)", intervals: [0, 2, 4, 5, 7, 9, 11], description: "Bright, joyful, triumphant, and stable.", mood: "Bright, peaceful" },
  { name: "Natural Minor (Aeolian)", intervals: [0, 2, 3, 5, 7, 8, 10], description: "Sad, serious, reflective, and classical.", mood: "Melancholic, epic" },
  { name: "Dorian Mode", intervals: [0, 2, 3, 5, 7, 9, 10], description: "Mysterious, soulful, retro-futuristic jazz theme.", mood: "Mystical, jazz" },
  { name: "Phrygian Mode", intervals: [0, 1, 3, 5, 7, 8, 10], description: "Dark, exotic, heavy, with a Spanish or metal vibe.", mood: "Tense, mysterious" },
  { name: "Lydian Mode", intervals: [0, 2, 4, 6, 7, 9, 11], description: "Dreamy, spacey, mystical, common in sci-fi scores.", mood: "Ethereal, fantasy" },
  { name: "Mixolydian Mode", intervals: [0, 2, 4, 5, 7, 9, 10], description: "Bluesy, celebratory, optimistic with a slight edge.", mood: "Festive, rock" },
  { name: "Locrian Mode", intervals: [0, 1, 3, 5, 6, 8, 10], description: "Highly unstable, dark, eerie and unresolved.", mood: "Sinister, chaotic" },
  { name: "Harmonic Minor", intervals: [0, 2, 3, 5, 7, 8, 11], description: "Neo-classical, dramatic, exotically dark.", mood: "Gothic, dramatic" },
  { name: "Melodic Minor", intervals: [0, 2, 3, 5, 7, 9, 11], description: "Sophisticated jazz vibe, blending minor drama with major resolution.", mood: "Refined, noir" },
  { name: "Pentatonic Major", intervals: [0, 2, 4, 7, 9], description: "Perfectly harmonious scale, impossible to play an ugly note.", mood: "Tranquil, natural" },
  { name: "Pentatonic Minor", intervals: [0, 3, 5, 7, 10], description: "The foundation of blues, rock, and ancient folk songs.", mood: "Grit, soul" },
  { name: "Blues Scale", intervals: [0, 3, 5, 6, 7, 10], description: "Minor pentatonic plus the expressive 'blue note' (tritone).", mood: "Expressive, smoky" },
  { name: "Whole Tone", intervals: [0, 2, 4, 6, 8, 10], description: "Suspended, dream-state, surreal, cinematic transition.", mood: "Surreal, ungrounded" },
  { name: "Double Harmonic (Gypsy)", intervals: [0, 1, 4, 5, 7, 8, 11], description: "Intense, exotic, Middle-Eastern/flamenco mood.", mood: "Exotic, romantic" },
];

export const CHORDS: ChordPattern[] = [
  { name: "Major Triad", intervals: [0, 4, 7], symbol: "", description: "Consonant, stable, happy sound." },
  { name: "Minor Triad", intervals: [0, 3, 7], symbol: "m", description: "Soft, melancholic, serious sound." },
  { name: "Diminished Triad", intervals: [0, 3, 6], symbol: "dim", description: "Tense, highly unstable, mysterious." },
  { name: "Augmented Triad", intervals: [0, 4, 8], symbol: "aug", description: "Suspended, dream-like, unresolved." },
  { name: "Suspended 2nd", intervals: [0, 2, 7], symbol: "sus2", description: "Open, modern, floating with no major/minor bias." },
  { name: "Suspended 4th", intervals: [0, 5, 7], symbol: "sus4", description: "Tense but bright, craving resolution to major/minor." },
  { name: "Major 7th", intervals: [0, 4, 7, 11], symbol: "maj7", description: "Lush, jazzy, sophisticated, nostalgic." },
  { name: "Dominant 7th", intervals: [0, 4, 7, 10], symbol: "7", description: "Bluesy, driving, leading strongly to a resolver chord." },
  { name: "Minor 7th", intervals: [0, 3, 7, 10], symbol: "m7", description: "Mellow, cool, jazzy, elegant late-night vibe." },
  { name: "Half-Diminished 7th", intervals: [0, 3, 6, 10], symbol: "m7b5", description: "Intense, mysterious, critical in minor-key jazz progressions." },
  { name: "Diminished 7th", intervals: [0, 3, 6, 9], symbol: "dim7", description: "Dramatic, horror-movie tension, symmetrical helper of modulation." },
  { name: "Major 9th", intervals: [0, 4, 7, 11, 14], symbol: "maj9", description: "Expansive, luxurious, beautiful impressionist color." },
  { name: "Dominant 9th", intervals: [0, 4, 7, 10, 14], symbol: "9", description: "Funky, expressive, grand jazz-blues chord." },
  { name: "Minor 9th", intervals: [0, 3, 7, 10, 14], symbol: "m9", description: "Atmospheric, deep, soulful, perfect for chill sessions." },
];

// Helper to get MIDI number
export function getMidiNumber(noteName: string, octave: number): number {
  const sharpsIndex = CHROMATIC_SHARPS.indexOf(noteName);
  const flatsIndex = CHROMATIC_FLATS.indexOf(noteName);
  const idx = sharpsIndex !== -1 ? sharpsIndex : flatsIndex !== -1 ? flatsIndex : 0;
  return 12 * (octave + 1) + idx;
}

// Convert MIDI number to Note Name and Octave
export function midiToNote(midi: number, useFlats = false): { name: string; octave: number } {
  const octave = Math.floor(midi / 12) - 1;
  const idx = midi % 12;
  const name = useFlats ? CHROMATIC_FLATS[idx] : CHROMATIC_SHARPS[idx];
  return { name, octave };
}

// Get frequency from MIDI number
export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Map of intervals around the Circle of Fifths (Major & Relative Minor keys)
export interface CircleKey {
  root: string;
  type: "major" | "minor";
  angle: number; // degrees for layout
  sharpsFlatsCount: number;
}

export const CIRCLE_OF_FIFTHS: CircleKey[] = [
  { root: "C", type: "major", angle: 0, sharpsFlatsCount: 0 },
  { root: "G", type: "major", angle: 30, sharpsFlatsCount: 1 },
  { root: "D", type: "major", angle: 60, sharpsFlatsCount: 2 },
  { root: "A", type: "major", angle: 90, sharpsFlatsCount: 3 },
  { root: "E", type: "major", angle: 120, sharpsFlatsCount: 4 },
  { root: "B", type: "major", angle: 150, sharpsFlatsCount: 5 },
  { root: "F#", type: "major", angle: 180, sharpsFlatsCount: 6 },
  { root: "C#", type: "major", angle: 210, sharpsFlatsCount: 7 }, // or Db major (-5)
  { root: "Ab", type: "major", angle: 240, sharpsFlatsCount: -4 },
  { root: "Eb", type: "major", angle: 270, sharpsFlatsCount: -3 },
  { root: "Bb", type: "major", angle: 300, sharpsFlatsCount: -2 },
  { root: "F", type: "major", angle: 330, sharpsFlatsCount: -1 },
  
  // Inner Relative Minors
  { root: "A", type: "minor", angle: 0, sharpsFlatsCount: 0 },
  { root: "E", type: "minor", angle: 30, sharpsFlatsCount: 1 },
  { root: "B", type: "minor", angle: 60, sharpsFlatsCount: 2 },
  { root: "F#", type: "minor", angle: 90, sharpsFlatsCount: 3 },
  { root: "C#", type: "minor", angle: 120, sharpsFlatsCount: 4 },
  { root: "G#", type: "minor", angle: 150, sharpsFlatsCount: 5 },
  { root: "D#", type: "minor", angle: 180, sharpsFlatsCount: 6 },
  { root: "A#", type: "minor", angle: 210, sharpsFlatsCount: 7 },
  { root: "F", type: "minor", angle: 240, sharpsFlatsCount: -4 },
  { root: "C", type: "minor", angle: 270, sharpsFlatsCount: -3 },
  { root: "G", type: "minor", angle: 300, sharpsFlatsCount: -2 },
  { root: "D", type: "minor", angle: 330, sharpsFlatsCount: -1 },
];

// Web Audio Polyphonic Synth Engine
export class PolySynth {
  private ctx: AudioContext | null = null;
  private activeNodes: Map<number, { oscs: OscillatorNode[]; gain: GainNode }> = new Map();
  public waveType: OscillatorType = "sine";
  public volume = 0.3;
  public adsr = { attack: 0.05, decay: 0.15, sustain: 0.6, release: 0.8 };

  constructor() {
    // Lazy initialisation inside a user action
  }

  private initContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  // Play a single MIDI note
  public playNote(midi: number, durationSec = 0) {
    this.initContext();
    if (!this.ctx) return;

    this.stopNote(midi); // Prevent double triggers

    const frequency = midiToFrequency(midi);
    const gainNode = this.ctx.createGain();
    gainNode.connect(this.ctx.destination);

    // Sub-bass additive synth structure: One primary wave, one standard octave lower to enrich sound
    const osc1 = this.ctx.createOscillator();
    osc1.type = this.waveType;
    osc1.frequency.value = frequency;
    osc1.connect(gainNode);

    const osc2 = this.ctx.createOscillator();
    osc2.type = "sine"; // Lower sub layer is always a warm sine
    osc2.frequency.value = frequency / 2;
    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.25; // 25% volume of sub
    osc2.connect(subGain);
    subGain.connect(gainNode);

    const now = this.ctx.currentTime;
    // ADSR Envelope
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(this.volume, now + this.adsr.attack);
    gainNode.gain.exponentialRampToValueAtTime(this.volume * this.adsr.sustain, now + this.adsr.attack + this.adsr.decay);

    osc1.start(now);
    osc2.start(now);

    const nodes = { oscs: [osc1, osc2], gain: gainNode };
    this.activeNodes.set(midi, nodes);

    // If duration sequence is requested
    if (durationSec > 0) {
      this.stopNoteWithEnvelope(midi, now + durationSec);
    }
  }

  // Stop note immediately
  public stopNote(midi: number) {
    const nodes = this.activeNodes.get(midi);
    if (nodes) {
      try {
        nodes.oscs.forEach((osc) => osc.stop());
      } catch (e) {}
      this.activeNodes.delete(midi);
    }
  }

  // Stop note with natural release envelope
  public stopNoteWithEnvelope(midi: number, stopTime?: number) {
    if (!this.ctx) return;
    const nodes = this.activeNodes.get(midi);
    if (nodes) {
      const now = stopTime || this.ctx.currentTime;
      nodes.gain.gain.cancelScheduledValues(now);
      nodes.gain.gain.setValueAtTime(nodes.gain.gain.value, now);
      nodes.gain.gain.exponentialRampToValueAtTime(0.0001, now + this.adsr.release);
      
      nodes.oscs.forEach((osc) => {
        try {
          osc.stop(now + this.adsr.release);
        } catch (e) {}
      });
      this.activeNodes.delete(midi);
    }
  }

  // Play an arpeggio sequence
  public async playSequence(
    midis: number[],
    tempoBpm = 110,
    format: "up" | "down" | "chord" = "up",
    onPlayNote?: (midi: number, durationMs: number) => void
  ) {
    this.initContext();
    if (!this.ctx) return;

    if (format === "chord") {
      midis.forEach((midi) => {
        this.playNote(midi, 1.5);
        if (onPlayNote) {
          onPlayNote(midi, 1500);
        }
      });
    } else {
      const noteDelay = 60 / tempoBpm; // beats in seconds
      const notesToPlay = format === "down" ? [...midis].reverse() : midis;
      
      notesToPlay.forEach((midi, index) => {
        setTimeout(() => {
          this.playNote(midi, noteDelay * 0.85);
          if (onPlayNote) {
            onPlayNote(midi, noteDelay * 0.85 * 1000);
          }
        }, index * noteDelay * 1000);
      });
    }
  }
}
