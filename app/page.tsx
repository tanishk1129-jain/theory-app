"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Music,
  Volume2,
  Bot,
  Sparkles,
  Play,
  Download,
  RotateCcw,
  Sliders,
  Send,
  Eye,
  Info,
  Info as HelpIcon,
  ChevronsRight,
  Check,
  ChevronRight,
  X,
  Radio,
  Plus,
  Compass,
  FileImage,
  Flame,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import {
  CHROMATIC_SHARPS,
  CHROMATIC_FLATS,
  SCALES,
  CHORDS,
  CIRCLE_OF_FIFTHS,
  getMidiNumber,
  midiToNote,
  midiToFrequency,
  PolySynth,
} from "../lib/music";

// Setup standard static components for standard presets
const ROOT_NOTES = CHROMATIC_SHARPS;

interface ChatMessage {
  id: string;
  role: "user" | "model";
  content: string;
  parsedSuggestion?: {
    type: "scale" | "chord";
    name: string;
    notes: string[];
    explanation?: string;
  };
}

export default function MusicTheoryVisualizer() {
  // --- Music Engine State ---
  const [rootNote, setRootNote] = useState("C");
  const [flatMode, setFlatMode] = useState(false);
  const [visualizerMode, setVisualizerMode] = useState<"scale" | "chord">("scale");
  const [selectedScaleIndex, setSelectedScaleIndex] = useState(0);
  const [selectedChordIndex, setSelectedChordIndex] = useState(0);

  // Synth controls
  const [oscType, setOscType] = useState<OscillatorType>("sine");
  const [volume, setVolume] = useState(0.4);
  const [bpm, setBpm] = useState(110);
  const [adsr, setAdsr] = useState({ attack: 0.05, decay: 0.15, sustain: 0.6, release: 0.8 });
  const [activeSynthNotes, setActiveSynthNotes] = useState<number[]>([]);
  const [playingArpeggio, setPlayingArpeggio] = useState(false);

  // Live instances kept in ref to persist polyphonic sound engine
  const synthRef = useRef<PolySynth | null>(null);

  // --- GPT/Gemini Chatbot State ---
  const [activeTab, setActiveTab] = useState<"sandbox" | "chat" | "art">("sandbox");
  const [chatModel, setChatModel] = useState("gemini-3.5-flash");
  const [selectedRole, setSelectedRole] = useState("theorist");
  const [chatInput, setChatInput] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // --- Image Generator State ---
  const [artPrompt, setArtPrompt] = useState("");
  const [isGeneratingArt, setIsGeneratingArt] = useState(false);
  const [artSize, setArtSize] = useState<"1K" | "2K" | "4K">("1K");
  const [artAspect, setArtAspect] = useState("1:1");
  const [generatedGallery, setGeneratedGallery] = useState<{
    id: string;
    url: string;
    prompt: string;
    size: string;
    aspect: string;
    timestamp: string;
  }[]>([]);

  // Initialize synth engine inside useEffect safely
  useEffect(() => {
    synthRef.current = new PolySynth();
    // Default welcome messages for chatbot
    setMessages([
      {
        id: "welcome",
        role: "model",
        content: `Welcome to **Music Theory Visualizer & Sandbox**! 🎹\n\nI am your interactive AI Music Theory Tutor. Ask me any conceptual question—such as:
- *"What is a modal interchange?"*
- *"Suggest a dark emotional jazz progression in F minor."*
- *"Explain the Lydian mode and suggest an exotic melody."*

Whenever I suggest some chords or scales, they will be loaded as interactive visuals automatically! Give it a try!`,
      },
    ]);
  }, []);

  // Update synth params when state changes
  useEffect(() => {
    if (synthRef.current) {
      synthRef.current.waveType = oscType;
      synthRef.current.volume = volume;
      synthRef.current.adsr = adsr;
    }
  }, [oscType, volume, adsr]);

  // Auto-scroll chat window
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Note pitch calculations of current active structures
  const activeScale = SCALES[selectedScaleIndex];
  const activeChord = CHORDS[selectedChordIndex];
  const notesList = flatMode ? CHROMATIC_FLATS : CHROMATIC_SHARPS;

  // Find index of standard base root
  const rootIndex = ROOT_NOTES.indexOf(rootNote);

  // Get active notes midi set for a single central octave (Octave 4 represents center keyboard)
  const getActiveIntervals = () => {
    if (visualizerMode === "scale") {
      return activeScale.intervals;
    } else {
      return activeChord.intervals;
    }
  };

  const getIntervalFormula = (intervals: number[]) => {
    const map: Record<number, string> = {
      0: "1",
      1: "b2",
      2: "2",
      3: "b3",
      4: "3",
      5: "4",
      6: "b5",
      7: "5",
      8: "b6",
      9: "6",
      10: "b7",
      11: "7",
      12: "8",
      13: "b9",
      14: "9",
    };
    return intervals.map((v) => map[v] || `+${v}`).join(" - ");
  };

  const activeIntervals = getActiveIntervals();

  // Helper: check if a midi note belongs to our scale/chord structure
  const isMidiInActiveStructure = (midi: number) => {
    const rootMidi = getMidiNumber(rootNote, 4);
    const interval = (midi - rootMidi + 408) % 12; // Mod 12 matching wrapping across octaves
    return activeIntervals.includes(interval);
  };

  // Get string representation of interval name inside key highlight
  const getNoteIntervalText = (midi: number) => {
    const rootMidi = getMidiNumber(rootNote, 4);
    const interval = (midi - rootMidi + 408) % 12;
    if (!activeIntervals.includes(interval)) return "";

    // Conventional interval degree names
    const names: Record<number, string> = {
      0: "R",
      1: "♭2",
      2: "2",
      3: "♭3",
      4: "3",
      5: "4",
      6: "♭5",
      7: "5",
      8: "♭6",
      9: "6",
      10: "♭7",
      11: "7",
    };
    return names[interval] || "";
  };

  // Play a single keyboard click
  const handleKeyPlay = (midi: number) => {
    if (synthRef.current) {
      setActiveSynthNotes((prev) => [...prev.filter((n) => n !== midi), midi]);
      synthRef.current.playNote(midi);
    }
  };

  const handleKeyRelease = (midi: number) => {
    if (synthRef.current) {
      setActiveSynthNotes((prev) => prev.filter((n) => n !== midi));
      synthRef.current.stopNoteWithEnvelope(midi);
    }
  };

  // Play the entire arpeggiator structure sequenced
  const handlePlayStructure = async (format: "up" | "down" | "chord") => {
    if (!synthRef.current || playingArpeggio) return;
    setPlayingArpeggio(true);

    const notesToPlay: number[] = [];
    // Generate midi numbers representing scale/chord across octaves ranging Octave 4 to 5
    const baseOctaveMidi = getMidiNumber(rootNote, 4);

    if (visualizerMode === "scale") {
      // Scale is played up across 1 complete octave + top octave resolver note
      activeScale.intervals.forEach((interval) => {
        notesToPlay.push(baseOctaveMidi + interval);
      });
      // Add Octave resolver root check
      notesToPlay.push(baseOctaveMidi + 12);
    } else {
      // Chord played across octave
      activeChord.intervals.forEach((interval) => {
        notesToPlay.push(baseOctaveMidi + interval);
      });
    }

    await synthRef.current.playSequence(notesToPlay, bpm, format, (midi, durationMs) => {
      setActiveSynthNotes((prev) => [...prev.filter((n) => n !== midi), midi]);
      setTimeout(() => {
        setActiveSynthNotes((prev) => prev.filter((n) => n !== midi));
      }, durationMs);
    });

    setTimeout(() => {
      setPlayingArpeggio(false);
    }, (notesToPlay.length * (60 / bpm) + 0.5) * 1000);
  };

  // Set the structural settings from parsed AI message JSON suggestions
  const applySuggetion = (suggestion: any) => {
    if (!suggestion) return;

    // Resolve matching root selection if it matches one of base CHROMATIC chords
    const resolvedRoot = suggestion.notes[0]?.toUpperCase().replace("B#", "C").replace("E#", "F");
    const matchedRoot = CHROMATIC_SHARPS.find(
      (n) => n.toUpperCase() === resolvedRoot || CHROMATIC_FLATS.find((f) => f.toUpperCase() === resolvedRoot)
    );

    if (matchedRoot) {
      setRootNote(matchedRoot);
    }

    if (suggestion.type === "scale") {
      setVisualizerMode("scale");
      const matchedIdx = SCALES.findIndex(
        (sc) =>
          sc.name.toLowerCase().includes(suggestion.name.toLowerCase()) ||
          suggestion.name.toLowerCase().includes(sc.name.toLowerCase())
      );
      if (matchedIdx !== -1) {
        setSelectedScaleIndex(matchedIdx);
      }
    } else {
      setVisualizerMode("chord");
      const matchedIdx = CHORDS.findIndex(
        (ch) =>
          ch.name.toLowerCase().includes(suggestion.name.toLowerCase()) ||
          suggestion.name.toLowerCase().includes(ch.name.toLowerCase())
      );
      if (matchedIdx !== -1) {
        setSelectedChordIndex(matchedIdx);
      }
    }

    // Go to visualizer view
    setActiveTab("sandbox");
  };

  // --- GPT-chatbot tutor send handler ---
  const handleSendChatMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const userMsgText = chatInput;
    setChatInput("");

    const newMsgs = [
      ...messages,
      { id: Date.now().toString() + "-user", role: "user" as const, content: userMsgText },
    ];
    setMessages(newMsgs);
    setIsChatLoading(true);

    // Setup tutor personality system instruction roles
    const systemRoles: Record<string, string> = {
      theorist: `You are a professional Music Theory Professor and analytical analyst. Provide technically clean, deep, and structured harmony insights. Detail exact chords, scales, Roman numerals, voice leading, and historic contexts. Use markdown. Important: Whenever you suggest a chord, scale, or musical structure, always include an EXACT, valid JSON block inside your markdown response in the following format so the frontend can build it:
\`\`\`json
{
  "type": "scale" | "chord",
  "name": "Natural Minor",
  "notes": ["A", "B", "C", "D", "E", "F", "G"],
  "explanation": "Brief summary"
}
\`\`\``,
      songwriter: `You are a supportive, creative Songwriting Mentor. Show how to make beautiful emotional progressions, create strong modal hooks, write memorable bridges, and use clever chord alterations for visual and heart impact. Use markdown. Important: Whenever you suggest a chord, scale, or musical structure, always include an EXACT, valid JSON block inside your markdown response in the following format so the frontend can build it:
\`\`\`json
{
  "type": "scale" | "chord",
  "name": "Major (Ionian)",
  "notes": ["C", "D", "E", "F", "G", "A", "B"],
  "explanation": "Brief songwriter use"
}
\`\`\``,
      experimentalist: `You are a radical Microtonal and Avant-Garde Sound Art Pioneer. Spark interest in modal interchange, weird xenharmonics, symmetrical whole-tone structures, chaotic ambient sounds, and complex progressive jazz chords. Use markdown. Important: Whenever you suggest a chord, scale, or musical structure, always include an EXACT, valid JSON block inside your markdown response in the following format so the frontend can build it:
\`\`\`json
{
  "type": "scale" | "chord",
  "name": "Whole Tone",
  "notes": ["C", "D", "E", "F#", "G#", "A#"],
  "explanation": "Weird ambient cluster"
}
\`\`\``,
    };

    try {
      const response = await fetch("/api/gemini", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "chat",
          model: chatModel,
          messages: newMsgs.map((m) => ({ role: m.role, content: m.content })),
          systemInstruction: systemRoles[selectedRole],
        }),
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      // Analyze response to parse potential JSON structures inside code blocks
      const responseText = data.text;
      let parsedBlock: any = null;

      try {
        const jsonMatch = responseText.match(/```json\s*([\s\S]*?)\s*```/);
        if (jsonMatch && jsonMatch[1]) {
          parsedBlock = JSON.parse(jsonMatch[1].trim());
        }
      } catch (err) {
        console.warn("Could not parse proposed JSON from tutor text block:", err);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString() + "-ai",
          role: "model",
          content: responseText,
          parsedSuggestion: parsedBlock || undefined,
        },
      ]);
    } catch (err: any) {
      console.error("AI Lesson Error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString() + "-error",
          role: "model",
          content: `⚠️ Failed to get a response from Gemini: \n\n*${
            err?.message || "There was a network or configuration trouble."
          }*\n\nPlease confirm your internet, API keys settings, or try another prompt.`,
        },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // --- Gemini Artwork Generator tool handler ---
  const handleGenerateArt = async () => {
    if (!artPrompt.trim() || isGeneratingArt) return;
    setIsGeneratingArt(true);

    try {
      const response = await fetch("/api/gemini", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate-art",
          prompt: artPrompt,
          aspectRatio: artAspect,
          imageSize: artSize,
        }),
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      // Put the generated canvas / base64 image into our list gallery
      setGeneratedGallery((prev) => [
        {
          id: Date.now().toString() + "-image",
          url: data.imageUrl,
          prompt: artPrompt,
          size: artSize,
          aspect: artAspect,
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
      setArtPrompt("");
    } catch (err: any) {
      console.error("Art Generation Error:", err);
      alert(`Failed to generate artwork: ${err?.message || "Verify your API configuration."}`);
    } finally {
      setIsGeneratingArt(false);
    }
  };

  // Preset prompts helper for artwork visualizer to instantly assist user
  const setBannerPromptPreset = (styleName: string) => {
    const isScaleMode = visualizerMode === "scale";
    const currentName = isScaleMode ? activeScale.name : activeChord.name;
    const moodDesc = isScaleMode ? activeScale.mood : activeChord.description;

    const presets: Record<string, string> = {
      synthwave: `A neon retro-futuristic synthwave horizon grid reflecting a glowing 3D musical representation of ${rootNote} ${currentName}, deep purple and vibrant orange twilight cyberpunk style.`,
      watercolor: `A moody elegant watercolor wash landscape in cold blue and emerald pigments symbolizing ${rootNote} ${currentName} (${moodDesc}), flowing notes dissolving like rain.`,
      abstract: `Symmetrical high-end 3D geometric glass sculptures reflecting light beams arranged like the harmonic intervals of a ${rootNote} ${currentName} chord, editorial luxury magazine style, minimal neutral background.`,
      classic: `An atmospheric antique sheet music of a classical nocturne in ${rootNote} ${currentName}, golden autumn lighting dusty piano studio closeup, rich depth of field.`,
    };

    setArtPrompt(presets[styleName] || "");
  };

  // --- Helper arrays for keyboard ranges ---
  // Create range from C4 to C6 (25 notes total)
  const pianoNotesInMidi: number[] = [];
  const startMidi = 60; // C4
  const keysCount = 25; // 2 complete octaves up to C6
  for (let i = 0; i < keysCount; i++) {
    pianoNotesInMidi.push(startMidi + i);
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-amber-500 selection:text-zinc-950 flex flex-col">
      {/* HEADER SECTION */}
      <header className="border-b border-zinc-800 bg-zinc-950 sticky top-0 z-50 py-5 px-6 md:px-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col">
          <span className="text-[10px] tracking-[0.3em] font-black text-zinc-500 uppercase mb-1">Research Laboratory</span>
          <h1 className="text-2xl font-black tracking-tighter text-zinc-100">HARMONIC ENGINE</h1>
        </div>

        {/* Global Control Bar for Flats vs Sharps */}
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center bg-zinc-900 border border-zinc-800 p-0.5">
            <button
              onClick={() => setFlatMode(false)}
              className={`text-[10px] tracking-widest uppercase px-3 py-1.5 font-bold transition-colors ${
                !flatMode ? "bg-amber-500 text-zinc-950" : "text-zinc-450 text-zinc-450 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              ♯ Sharps
            </button>
            <button
              onClick={() => setFlatMode(true)}
              className={`text-[10px] tracking-widest uppercase px-3 py-1.5 font-bold transition-colors ${
                flatMode ? "bg-amber-500 text-zinc-950" : "text-zinc-450 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              ♭ Flats
            </button>
          </div>

          {/* Master View Tabs Selector */}
          <nav className="flex items-center bg-zinc-900 border border-zinc-800 p-0.5">
            <button
              id="tab-sandbox-btn"
              onClick={() => setActiveTab("sandbox")}
              className={`text-[10px] tracking-widest uppercase px-4 py-1.5 font-black flex items-center gap-1.5 transition-colors ${
                activeTab === "sandbox" ? "bg-zinc-800 text-amber-500" : "text-zinc-450 text-zinc-450 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              Visualization
            </button>
            <button
              id="tab-chat-btn"
              onClick={() => setActiveTab("chat")}
              className={`text-[10px] tracking-widest uppercase px-4 py-1.5 font-black flex items-center gap-1.5 transition-colors relative ${
                activeTab === "chat" ? "bg-zinc-800 text-amber-500" : "text-zinc-450 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              Theory Chat
              <span className="absolute -top-0.5 -right-0.5 block h-1.5 w-1.5 rounded-full bg-amber-500" />
            </button>
            <button
              id="tab-art-btn"
              onClick={() => setActiveTab("art")}
              className={`text-[10px] tracking-widest uppercase px-4 py-1.5 font-black flex items-center gap-1.5 transition-colors ${
                activeTab === "art" ? "bg-zinc-800 text-amber-500" : "text-zinc-450 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Synesthesia Poster
            </button>
          </nav>
        </div>
      </header>

      {/* CORE FRAME LAYOUT */}
      <main className="flex-1 overflow-x-hidden p-6 md:p-10 max-w-[1700px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
        
        {/* LEFT COLUMN: ACTIVE FORM FACTOR AND PRESET SELECTION PANEL */}
        <section className="lg:col-span-4 space-y-6 flex flex-col">
          {/* PRESENTER SELECTOR */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-none p-6 space-y-6 flex-1">
            <div className="flex flex-col gap-1 border-b border-zinc-805 border-zinc-800 pb-4">
              <span className="text-[9px] tracking-[0.25em] font-black text-amber-500 uppercase">Configuration</span>
              <h2 className="text-sm font-black tracking-wide text-zinc-100 uppercase flex items-center gap-2">
                <Sliders className="h-4 w-4 text-amber-500" /> Interactive Selectors
              </h2>
            </div>

            {/* Step 1: Root key note */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-[10px] tracking-wider text-zinc-400 font-bold uppercase">1. Root Key Tone</label>
                <span className="text-[9px] font-mono text-zinc-500">[{rootNote}]</span>
              </div>
              <div className="grid grid-cols-6 gap-1 bg-zinc-950 p-1 border border-zinc-800">
                {ROOT_NOTES.map((note) => {
                  const label = flatMode ? CHROMATIC_FLATS[CHROMATIC_SHARPS.indexOf(note)] : note;
                  const isCur = note === rootNote;
                  return (
                    <button
                      key={note}
                      onClick={() => setRootNote(note)}
                      className={`text-xs font-mono py-2 px-1 transition-all text-center border-0 rounded-none cursor-pointer ${
                        isCur
                          ? "bg-amber-500 text-zinc-950 font-black scale-105"
                          : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Toggle between Scale mode vs Chord mode */}
            <div className="space-y-3">
              <label className="text-[10px] tracking-wider text-zinc-400 font-bold uppercase block">2. Analysis Engine Scope</label>
              <div className="grid grid-cols-2 gap-1 bg-zinc-950 border border-zinc-800 p-1">
                <button
                  onClick={() => setVisualizerMode("scale")}
                  className={`text-[10px] tracking-widest uppercase py-2.5 font-black transition-colors rounded-none cursor-pointer ${
                    visualizerMode === "scale" ? "bg-amber-500 text-zinc-950" : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/40"
                  }`}
                >
                  🎼 Scale Formulas
                </button>
                <button
                  onClick={() => setVisualizerMode("chord")}
                  className={`text-[10px] tracking-widest uppercase py-2.5 font-black transition-colors rounded-none cursor-pointer ${
                    visualizerMode === "chord" ? "bg-amber-500 text-zinc-950" : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/40"
                  }`}
                >
                  🎹 Chord Voicings
                </button>
              </div>
            </div>

            {/* Step 3: Specific list presets select */}
            {visualizerMode === "scale" ? (
              <div className="space-y-3 flex-1 flex flex-col">
                <label className="text-[10px] tracking-wider text-zinc-400 font-bold uppercase block">3. Scale Formulation</label>
                <div className="bg-zinc-950 border border-zinc-800 rounded-none overflow-y-auto max-h-[280px] divide-y divide-zinc-800 flex-1 scrollbar-thin">
                  {SCALES.map((scale, scIdx) => (
                    <button
                      key={scale.name}
                      onClick={() => setSelectedScaleIndex(scIdx)}
                      className={`w-full text-left p-3 text-xs transition-colors flex flex-col gap-1 rounded-none cursor-pointer ${
                        selectedScaleIndex === scIdx ? "bg-amber-500/10 text-amber-400 font-bold" : "text-zinc-330 text-zinc-350 hover:bg-zinc-900"
                      }`}
                    >
                      <div className="font-bold uppercase tracking-tight flex items-center justify-between">
                        <span>{scale.name}</span>
                        {selectedScaleIndex === scIdx && <Check className="h-4 w-4 text-amber-500" />}
                      </div>
                      <span className="text-[10px] tracking-wide text-zinc-500 normal-case font-normal leading-relaxed">{scale.description}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3 flex-1 flex flex-col">
                <label className="text-[10px] tracking-wider text-zinc-400 font-bold uppercase block">3. Custom Voicings & Chords</label>
                <div className="bg-zinc-950 border border-zinc-800 rounded-none overflow-y-auto max-h-[280px] divide-y divide-zinc-800 flex-1 scrollbar-thin">
                  {CHORDS.map((chord, chIdx) => (
                    <button
                      key={chord.name}
                      onClick={() => setSelectedChordIndex(chIdx)}
                      className={`w-full text-left p-3 text-xs transition-colors flex flex-col gap-1 rounded-none cursor-pointer ${
                        selectedChordIndex === chIdx ? "bg-amber-500/10 text-amber-400 font-bold" : "text-zinc-330 text-zinc-350 hover:bg-zinc-900"
                      }`}
                    >
                      <div className="font-bold uppercase tracking-tight flex items-center justify-between">
                        <span>
                          {chord.name} <span className="text-amber-500 font-mono text-xxs font-black">({chord.symbol || "maj"})</span>
                        </span>
                        {selectedChordIndex === chIdx && <Check className="h-4 w-4 text-amber-500" />}
                      </div>
                      <span className="text-[10px] tracking-wide text-zinc-500 normal-case font-normal leading-relaxed">{chord.description}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* CENTER COLUMN: MAIN INTERACTIVE VISUALIZER CANVASES / BENTO GRID */}
        <section className="lg:col-span-8 space-y-10">
          <AnimatePresence mode="wait">
            {/* TAB ONE: THE SOUND AND THEORY SANDBOX */}
            {activeTab === "sandbox" && (
              <motion.div
                key="sandbox"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-10"
              >
                {/* ACTIVE SUMMARY HEADER INFOGRAPHIC CARD (BOLD TYPOGRAPHY CORE) */}
                <div id="active-summary-card" className="bg-zinc-900 border border-zinc-800 rounded-none p-8 md:p-10 flex flex-col justify-between gap-8 relative overflow-hidden shadow-2xl">
                  {/* Decorative faint background code grid */}
                  <div className="absolute right-4 top-4 font-mono text-[9px] text-zinc-800 select-none tracking-tighter text-right hidden md:block">
                    SPECTRAL MATRIX ACTIVE<br />
                    PROFILER: ID-{rootIndex}<br />
                    SYS_FREQ: 44.1KHZ
                  </div>

                  <div className="flex flex-col gap-6">
                    <div>
                      <span className="px-2 py-1 bg-amber-500 text-zinc-950 text-[10px] font-black uppercase tracking-widest inline-block mb-3">
                        Active Profile
                      </span>
                      <h2 className="text-4xl md:text-5xl lg:text-[72px] font-black leading-[0.85] tracking-tighter uppercase italic text-zinc-100 mt-2">
                        {rootNote} {visualizerMode === "scale" ? activeScale.name : activeChord.name}
                      </h2>
                      <p className="mt-4 text-zinc-400 text-xs md:text-sm leading-relaxed max-w-2xl font-normal">
                        {visualizerMode === "scale" ? activeScale.description : activeChord.description}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-zinc-800">
                      <div className="space-y-4">
                        <div className="flex justify-between items-end border-b border-zinc-800 pb-2">
                          <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-black">Formula Intervals</span>
                          <span className="text-sm font-mono font-black text-amber-500 font-bold">
                            {visualizerMode === "scale" ? getIntervalFormula(activeScale.intervals) : getIntervalFormula(activeChord.intervals)}
                          </span>
                        </div>
                        <div className="flex justify-between items-end border-b border-zinc-800 pb-2">
                          <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-black">Pitch Semitones</span>
                          <span className="text-sm font-mono font-bold text-zinc-200">
                            {activeIntervals.map(v => `${v >= 0 ? "+" : ""}${v}`).join(", ")}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col justify-end gap-2">
                        <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-black block">Active Sound Tones</span>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {activeIntervals.map((interval) => {
                            const noteIdx = (rootIndex + interval) % 12;
                            const label = notesList[noteIdx];
                            return (
                              <div
                                key={interval}
                                className="w-10 h-10 border-2 border-zinc-850 border-zinc-805 bg-zinc-950 text-zinc-100 flex items-center justify-center font-mono font-black text-xs hover:border-amber-500 hover:text-amber-400 transition-colors"
                              >
                                {label}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* BENTO ROW 1: THE ACTIVE KEYBOARD PIANO ROLL */}
                <div className="bg-zinc-900 border border-zinc-805 border-zinc-800 rounded-none p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pr-2">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-none bg-emerald-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                      <h3 className="text-xs font-black tracking-widest uppercase text-zinc-400">Piano Keyboard Visualizer</h3>
                    </div>
                    <div className="text-[10px] text-zinc-400 flex items-center gap-1.5 bg-zinc-950 px-3 py-1.5 border border-zinc-800">
                      <Info className="h-3.5 w-3.5 text-amber-500 shrink-0" /> PLAYING STATE: WEB AUDIO MIDI OUTPUT ACTIVE
                    </div>
                  </div>
 
                  {/* Piano Roll element */}
                  <div className="relative pt-2 pb-6 flex bg-zinc-950 border border-zinc-800 rounded-none overflow-x-auto select-none min-h-[170px] scrollbar-thin">
                    {pianoNotesInMidi.map((midi) => {
                      const { name, octave } = midiToNote(midi);
                      const isBlackKey = name.includes("#");
                      const inActiveScale = isMidiInActiveStructure(midi);
                      const keyLabel = flatMode ? CHROMATIC_FLATS[CHROMATIC_SHARPS.indexOf(name)] : name;
                      const isPlayingNow = activeSynthNotes.includes(midi);
 
                      // Position classes and parameters
                      if (isBlackKey) {
                        return null; // Black keys are generated inside absolute overlays of corresponding whites
                      }
 
                      // Find if a black key sits immediately to the right of this white note:
                      const whiteIndex = CHROMATIC_SHARPS.indexOf(name);
                      const hasBlackNext = whiteIndex !== 4 && whiteIndex !== 11;
                      const nextBlackMidi = midi + 1;
                      const nextBlackInActive = isMidiInActiveStructure(nextBlackMidi);
                      const blackKeyLabel = flatMode
                        ? CHROMATIC_FLATS[CHROMATIC_SHARPS.indexOf(midiToNote(nextBlackMidi).name)]
                        : midiToNote(nextBlackMidi).name;
                      const isBlackPlayingNow = activeSynthNotes.includes(nextBlackMidi);
 
                      return (
                        <div key={midi} className="relative flex-1 min-w-[36px] max-w-[55px] h-32 flex flex-col justify-between border-r border-zinc-300 bg-zinc-100 hover:bg-zinc-200 transition-colors cursor-pointer rounded-none"
                             onMouseDown={() => handleKeyPlay(midi)}
                             onMouseUp={() => handleKeyRelease(midi)}
                             onMouseLeave={() => handleKeyRelease(midi)}
                        >
                           {/* Scale Interval Glow on White Keys */}
                          <div className="flex-1 flex flex-col items-center justify-end pb-3 pointer-events-none">
                            {inActiveScale && (
                              <motion.div
                                layoutId={`piano-glow-${midi}`}
                                className={`w-7 h-7 rounded-none flex items-center justify-center font-black text-[10px] transition-all ${
                                  isPlayingNow ? "bg-amber-500 text-zinc-950 ring-4 ring-amber-550/40" : "bg-zinc-900 text-zinc-200 border border-zinc-700"
                                }`}
                              >
                                {getNoteIntervalText(midi)}
                              </motion.div>
                            )}
                          </div>
                          
                          {/* White note name display */}
                          <span className="text-[9px] font-mono text-zinc-600 bg-zinc-200 py-1 text-center w-full font-black uppercase pointer-events-none border-t border-zinc-300 rounded-none">
                            {keyLabel}{octave}
                          </span>
 
                          {/* Float absolute Black Key element overlapping nicely */}
                          {hasBlackNext && (
                            <div
                              className={`absolute top-0 right-0 translate-x-1/2 w-7 h-20 bg-zinc-950 border-x border-b border-black hover:bg-zinc-900 active:bg-zinc-950 z-20 rounded-none flex flex-col justify-end items-center pb-2 cursor-pointer transition-all ${
                                isMidiInActiveStructure(nextBlackMidi) ? "border-b-4 border-b-amber-500" : ""
                              } ${isBlackPlayingNow ? "bg-zinc-800" : ""}`}
                              style={{ height: "62%" }}
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                handleKeyPlay(nextBlackMidi);
                              }}
                              onMouseUp={(e) => {
                                e.stopPropagation();
                                handleKeyRelease(nextBlackMidi);
                              }}
                              onMouseLeave={(e) => {
                                e.stopPropagation();
                                handleKeyRelease(nextBlackMidi);
                              }}
                            >
                              {nextBlackInActive && (
                                <div className="w-5 h-5 rounded-none bg-amber-500 text-zinc-950 font-black text-[9px] flex items-center justify-center shadow-lg mb-1.5">
                                  {getNoteIntervalText(nextBlackMidi)}
                                </div>
                              )}
                              <span className="text-[8px] font-mono text-zinc-400 font-bold scale-90">
                                {blackKeyLabel}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* BENTO COLUMNS GRID 2: GUITAR AND CIRCLE OF FIFTHS */}
                <div className="grid grid-cols-1 xl:grid-cols-5 gap-10">
                  {/* LEFT GUITAR STRING CHART */}
                  <div className="xl:col-span-3 bg-zinc-900 border border-zinc-800 rounded-none p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pr-2 border-b border-zinc-800 pb-2">
                      <div className="flex items-center gap-2">
                        <Radio className="h-4.5 w-4.5 text-amber-500" />
                        <h3 className="text-xs font-black tracking-widest uppercase text-zinc-400">Interactive Guitar Fretboard</h3>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-500 uppercase">Standard E Tuning (15 Frets)</span>
                    </div>

                    {/* Simple representation neck of guitar fret strings layout */}
                    <div className="bg-zinc-950 p-5 rounded-none border border-zinc-800 overflow-x-auto scrollbar-thin">
                      <div className="relative min-w-[700px] select-none py-2">
                        {/* Guitar Strings loop (E4 down to E2 standard) */}
                        {[
                          { stringMidi: 64, stringLabel: "E" }, // 1st string (High E)
                          { stringMidi: 59, stringLabel: "B" }, // 2nd string
                          { stringMidi: 55, stringLabel: "G" }, // 3rd string
                          { stringMidi: 50, stringLabel: "D" }, // 4th string
                          { stringMidi: 45, stringLabel: "A" }, // 5th string
                          { stringMidi: 40, stringLabel: "E" }, // 6th string
                        ].map((string, strIdx) => {
                          return (
                            <div key={strIdx} className="relative h-9 flex items-center border-b border-zinc-900">
                              
                              {/* Guitar string wire line visual drawn across neck */}
                              <div className="absolute left-10 right-0 border-t border-zinc-700 pointer-events-none z-0"
                                   style={{ borderTopWidth: `${1 + (5 - strIdx) * 0.3}px`, opacity: 0.85 }}
                              />

                              {/* Base String tuning character circle key */}
                              <div className="w-8 h-7 bg-zinc-900 text-zinc-300 rounded-none font-mono font-black text-xs flex items-center justify-center border border-zinc-800 mr-2 relative z-10 shadow-md">
                                {flatMode ? CHROMATIC_FLATS[CHROMATIC_SHARPS.indexOf(string.stringLabel)] || string.stringLabel : string.stringLabel}
                              </div>

                              {/* Guitar Frets loops (0 representing open string, 1 to 15) */}
                              {Array.from({ length: 16 }).map((_, fretIdx) => {
                                const currentNoteMidi = string.stringMidi + fretIdx;
                                const isMidiActive = isMidiInActiveStructure(currentNoteMidi);
                                const { name: noteName } = midiToNote(currentNoteMidi);
                                const markerLabel = flatMode ? CHROMATIC_FLATS[CHROMATIC_SHARPS.indexOf(noteName)] : noteName;

                                // Guitar Neck Markers rules at standard fret numbers: 3, 5, 7, 9, 12, 15
                                const hasSingleMarker = [3, 5, 7, 9, 15].includes(fretIdx) && strIdx === 2;
                                const hasDoubleMarkerTop = fretIdx === 12 && strIdx === 1;
                                const hasDoubleMarkerBot = fretIdx === 12 && strIdx === 3;

                                return (
                                  <div
                                    key={fretIdx}
                                    onClick={() => handleKeyPlay(currentNoteMidi)}
                                    className="relative flex-1 h-full min-w-[42px] flex items-center justify-center border-r border-zinc-850 cursor-pointer hover:bg-amber-500/5 transition-all z-10"
                                  >
                                    {/* Fretboard standard double markers visuals */}
                                    {hasSingleMarker && (
                                      <div className="absolute -bottom-1 h-2 w-2 rounded-full bg-zinc-750 bg-zinc-700 opacity-60 pointer-events-none" />
                                    )}
                                    {hasDoubleMarkerTop && (
                                      <div className="absolute -bottom-1 h-2 w-2 rounded-full bg-zinc-750 bg-zinc-700 opacity-60 pointer-events-none" />
                                    )}
                                    {hasDoubleMarkerBot && (
                                      <div className="absolute top-0 h-2 w-2 rounded-full bg-zinc-750 bg-zinc-700 opacity-60 pointer-events-none" />
                                    )}

                                    {/* Scale Dot Indicator on specific fret coordinates */}
                                    {isMidiActive ? (
                                      <div className="w-7 h-7 rounded-none bg-amber-500 border border-amber-600 text-zinc-950 flex items-center justify-center font-black font-mono text-[9px] shadow-lg">
                                        {markerLabel}
                                      </div>
                                    ) : (
                                      <span className="text-[9px] font-mono text-zinc-650 text-zinc-500 px-1 opacity-20 hover:opacity-80">
                                        {markerLabel}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })}

                        {/* Fret Numbers Header layout map */}
                        <div className="flex h-6 items-center pl-10 text-zinc-500 border-t border-zinc-900 pt-2 font-mono text-[10px] font-black">
                          {Array.from({ length: 16 }).map((_, f) => (
                            <div key={f} className="flex-1 text-center min-w-[42px]">
                              {f === 0 ? "OPEN" : f}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* RIGHT CIRCLE OF FIFTHS SVG DIAL */}
                  <div className="xl:col-span-2 bg-zinc-900 border border-zinc-800 rounded-none p-6 space-y-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 border-b border-zinc-800 pb-2">
                        <Compass className="h-4.5 w-4.5 text-amber-500" />
                        <h3 className="text-xs font-black tracking-widest uppercase text-zinc-400">Circle Of Fifths</h3>
                      </div>
                      <p className="text-[10px] text-zinc-500 mt-2 leading-relaxed font-normal">
                        SELECT A SYSTEM TONALITY. OUTER RING RENDER MAJOR CHORDS, INNER RING REVEAL RELATIVE MINORS.
                      </p>
                    </div>

                    {/* Beautiful SVG interactive Circle element */}
                    <div className="flex justify-center items-center py-4">
                      <svg width="250" height="250" viewBox="-125 -125 250 250" className="drop-shadow-2xl">
                        <defs>
                          <linearGradient id="sector-active-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#f59e0b" />
                            <stop offset="100%" stopColor="#b45309" />
                          </linearGradient>
                        </defs>
                        {/* Background center disk */}
                        <circle r="120" fill="#09090b" stroke="#27272a" strokeWidth="2" />
                        <circle r="60" fill="#18181b" stroke="#27272a" strokeWidth="1" />

                        {/* Outer Sector arcs and major indicators */}
                        {CIRCLE_OF_FIFTHS.map((item, index) => {
                          const isInner = item.type === "minor";
                          const rOuter = isInner ? 90 : 120;
                          const rInner = isInner ? 60 : 90;
                          
                          // Calculate exact polar coordinates for SVG slices
                          const sectorAngle = 30; // 360 / 12 slices
                          const startAngle = item.angle - sectorAngle / 2 - 90;
                          const endAngle = item.angle + sectorAngle / 2 - 90;

                          const startRad = (startAngle * Math.PI) / 180;
                          const endRad = (endAngle * Math.PI) / 180;

                          const x1 = (rOuter * Math.cos(startRad)).toFixed(4);
                          const y1 = (rOuter * Math.sin(startRad)).toFixed(4);
                          const x2 = (rOuter * Math.cos(endRad)).toFixed(4);
                          const y2 = (rOuter * Math.sin(endRad)).toFixed(4);

                          const x3 = (rInner * Math.cos(endRad)).toFixed(4);
                          const y3 = (rInner * Math.sin(endRad)).toFixed(4);
                          const x4 = (rInner * Math.cos(startRad)).toFixed(4);
                          const y4 = (rInner * Math.sin(startRad)).toFixed(4);

                          const drawPath = `
                            M ${x1} ${y1}
                            A ${rOuter} ${rOuter} 0 0 1 ${x2} ${y2}
                            L ${x3} ${y3}
                            A ${rInner} ${rInner} 0 0 0 ${x4} ${y4}
                            Z
                          `;

                          // Text position
                          const textRad = (((item.angle - 90) * Math.PI) / 180);
                          const rText = isInner ? 75 : 105;
                          const textX = (rText * Math.cos(textRad)).toFixed(4);
                          const textY = (rText * Math.sin(textRad) + 4).toFixed(4);

                          const isSelected = rootNote === item.root && ((visualizerMode === "scale" && item.type === "major") || (visualizerMode === "chord" && item.type === "minor"));

                          return (
                            <g
                              key={index}
                              onClick={() => {
                                setRootNote(item.root);
                                if (item.type === "minor") {
                                  // Switch chord display to minor triad automatically as helper
                                  setVisualizerMode("chord");
                                  setSelectedChordIndex(1); // Minor Triad definition
                                } else {
                                  setVisualizerMode("scale");
                                  setSelectedScaleIndex(0); // Major Scale mapping
                                }
                              }}
                              className="cursor-pointer group select-none animate-fade-in"
                            >
                              {/* Slice Sector polygon piece */}
                              <path
                                d={drawPath}
                                fill={isSelected ? "url(#sector-active-grad)" : "#18181b"}
                                stroke="#27272a"
                                strokeWidth="1"
                                className="transition-all duration-300 group-hover:fill-zinc-800"
                              />

                              {/* Sector text label */}
                              <text
                                x={textX}
                                y={textY}
                                textAnchor="middle"
                                fontStyle={isInner ? "italic" : "normal"}
                                fontWeight="black"
                                fill={isSelected ? "#09090b" : isInner ? "#71717a" : "#e4e4e7"}
                                fontSize={isInner ? "9" : "11"}
                                className="font-mono transition-transform group-hover:scale-110"
                              >
                                {item.root}
                                {isInner && "m"}
                              </text>
                            </g>
                          );
                        })}

                        {/* Center decorative ring */}
                        <circle r="15" fill="#09090b" stroke="#27272a" strokeWidth="2" />
                        <path d="M-5,-4 L5,4 M5,-4 L-5,4" stroke="#f59e0b" strokeWidth="1.5" />
                      </svg>
                    </div>

                    <div className="text-center bg-zinc-950 border border-zinc-800 py-3 px-4 rounded-none">
                      <span className="text-[10px] font-mono text-amber-500 leading-relaxed block uppercase">
                        💡 Click outer segments to activate **Major Modes**, inner segments to explore relative **Minor Alterations**.
                      </span>
                    </div>
                  </div>
                </div>

                {/* ROW 3: POLISHED CONTROLLERS AND SYNTH PANEL */}
                <div className="bg-zinc-900 border border-zinc-805 border-zinc-800 rounded-none p-6 grid grid-cols-1 md:grid-cols-3 gap-8">
                  {/* WAVE SYSTEM SELECTOR */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 border-b border-zinc-800 pb-2">
                      <Radio className="h-4 w-4 text-amber-500" />
                      <h4 className="text-xs font-black uppercase tracking-widest text-zinc-400">Synthesizer Waveform</h4>
                    </div>

                    <div className="grid grid-cols-4 gap-1 p-1 bg-zinc-950 border border-zinc-800 rounded-none">
                      {[
                        { type: "sine" as OscillatorType, label: "Sine" },
                        { type: "triangle" as OscillatorType, label: "Tri" },
                        { type: "sawtooth" as OscillatorType, label: "Saw" },
                        { type: "square" as OscillatorType, label: "Squ" },
                      ].map((wave) => (
                        <button
                          key={wave.type}
                          onClick={() => setOscType(wave.type)}
                          className={`text-[9px] py-2 rounded-none font-black uppercase tracking-wider transition-colors cursor-pointer ${
                            oscType === wave.type
                              ? "bg-amber-500 text-zinc-950"
                              : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/40"
                          }`}
                        >
                          {wave.label}
                        </button>
                      ))}
                    </div>

                    {/* Master Volume controls */}
                    <div className="space-y-1 pt-2">
                      <div className="flex justify-between text-[10px] font-mono text-zinc-400 uppercase font-bold">
                        <span>Master Gain</span>
                        <span>{Math.round(volume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="0.8"
                        step="0.05"
                        value={volume}
                        onChange={(e) => setVolume(parseFloat(e.target.value))}
                        className="w-full h-1 bg-zinc-800 appearance-none cursor-pointer accent-amber-500"
                      />
                    </div>
                  </div>

                  {/* ENVELOPE CONTROLS (ADSR) */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 border-b border-zinc-800 pb-2">
                      <Sliders className="h-4 w-4 text-amber-500" />
                      <h4 className="text-xs font-black uppercase tracking-widest text-zinc-400">Envelope Generator (ADSR)</h4>
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                      {/* Attack */}
                      <div>
                        <div className="flex justify-between text-[10px] font-mono text-zinc-500 uppercase font-bold">
                          <span>Attack</span>
                          <span>{adsr.attack}s</span>
                        </div>
                        <input
                          type="range"
                          min="0.01"
                          max="1.5"
                          step="0.05"
                          value={adsr.attack}
                          onChange={(e) => setAdsr((p) => ({ ...p, attack: parseFloat(e.target.value) }))}
                          className="w-full h-1 bg-zinc-800 appearance-none cursor-pointer accent-amber-500"
                        />
                      </div>
                      {/* Release */}
                      <div>
                        <div className="flex justify-between text-[10px] font-mono text-zinc-500 uppercase font-bold">
                          <span>Release</span>
                          <span>{adsr.release}s</span>
                        </div>
                        <input
                          type="range"
                          min="0.1"
                          max="3"
                          step="0.1"
                          value={adsr.release}
                          onChange={(e) => setAdsr((p) => ({ ...p, release: parseFloat(e.target.value) }))}
                          className="w-full h-1 bg-zinc-800 appearance-none cursor-pointer accent-amber-500"
                        />
                      </div>
                      {/* Decay */}
                      <div>
                        <div className="flex justify-between text-[10px] font-mono text-zinc-500 uppercase font-bold">
                          <span>Decay</span>
                          <span>{adsr.decay}s</span>
                        </div>
                        <input
                          type="range"
                          min="0.05"
                          max="2"
                          step="0.05"
                          value={adsr.decay}
                          onChange={(e) => setAdsr((p) => ({ ...p, decay: parseFloat(e.target.value) }))}
                          className="w-full h-1 bg-zinc-800 appearance-none cursor-pointer accent-amber-500"
                        />
                      </div>
                      {/* Sustain */}
                      <div>
                        <div className="flex justify-between text-[10px] font-mono text-zinc-500 uppercase font-bold">
                          <span>Sustain</span>
                          <span>{Math.round(adsr.sustain * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.1"
                          value={adsr.sustain}
                          onChange={(e) => setAdsr((p) => ({ ...p, sustain: parseFloat(e.target.value) }))}
                          className="w-full h-1 bg-zinc-800 appearance-none cursor-pointer accent-amber-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* AUTOMATED PHRASES ARPEGGIATOR */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                      <div className="flex items-center gap-2">
                        <Flame className="h-4 w-4 text-amber-500" />
                        <h4 className="text-xs font-black uppercase tracking-widest text-zinc-400">Arpeggiator Engine</h4>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-500 uppercase font-bold">{bpm} BPM</span>
                    </div>

                    <input
                      type="range"
                      min="60"
                      max="180"
                      step="2"
                      value={bpm}
                      onChange={(e) => setBpm(parseInt(e.target.value))}
                      className="w-full h-1 bg-zinc-800 appearance-none cursor-pointer accent-amber-500"
                    />

                    <div className="grid grid-cols-3 gap-1">
                      <button
                        onClick={() => handlePlayStructure("up")}
                        disabled={playingArpeggio}
                        className="py-3 px-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[10px] font-black text-zinc-950 uppercase rounded-none transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer border-0"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Ascending
                      </button>
                      <button
                        onClick={() => handlePlayStructure("down")}
                        disabled={playingArpeggio}
                        className="py-3 px-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[10px] font-black text-zinc-950 uppercase rounded-none transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer border-0"
                      >
                        <Play className="h-3.5 w-3.5 rotate-180" />
                        Descending
                      </button>
                      <button
                        onClick={() => handlePlayStructure("chord")}
                        disabled={playingArpeggio}
                        className="py-3 px-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-45 text-[10px] font-black text-amber-500 uppercase rounded-none transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer border-2 border-zinc-700"
                      >
                        <Music className="h-3.5 w-3.5" />
                        Block Chord
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* TAB TWO: CONVERSATIONAL TUTOR SIDEBAR / SCREEN */}
            {activeTab === "chat" && (
              <motion.div
                key="chat"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-10 min-h-[550px] lg:col-span-12 w-full"
              >
                {/* TUTOR CONTEXT CONTROLLERS */}
                <div className="lg:col-span-4 bg-zinc-900 border border-zinc-800 rounded-none p-6 space-y-6 flex flex-col justify-between">
                  <div className="space-y-6">
                    <div className="space-y-1.5 border-b border-zinc-800 pb-4">
                      <h3 className="text-xs font-black tracking-widest uppercase text-zinc-100">Tutor Settings</h3>
                      <p className="text-[10px] text-zinc-500 uppercase leading-relaxed font-normal">SELECT THE THEORY EXPERTISE PROFILE OR ARTIFICIAL ARCHITECTURE ENGINE.</p>
                    </div>

                    {/* Choose Tutor Specialisation Role */}
                    <div className="space-y-3">
                      <label className="text-[10px] tracking-wider text-zinc-400 font-bold uppercase block">1. SPECIALIZATION MATRIX</label>
                      <div className="space-y-1.5">
                        {[
                          { id: "theorist", title: "Classical Harmony Professor", desc: "For technical counterpoint analysis" },
                          { id: "songwriter", title: "Songwriter Companion", desc: "For melodies, motifs and progressions" },
                          { id: "experimentalist", title: "Experimental Sound Artist", desc: "For modal hacks & synth clusters" },
                        ].map((role) => (
                          <button
                            key={role.id}
                            onClick={() => setSelectedRole(role.id)}
                            className={`w-full text-left p-4 rounded-none border transition-all text-xs flex flex-col gap-1.5 cursor-pointer ${
                              selectedRole === role.id
                                ? "bg-amber-500/10 border-amber-500 text-amber-400"
                                : "border-zinc-805 border-zinc-800 bg-zinc-950 text-zinc-400 hover:bg-zinc-900/40 hover:text-zinc-200"
                            }`}
                          >
                            <span className="font-black uppercase tracking-tight">{role.title}</span>
                            <span className="text-[10px] text-zinc-500 font-normal leading-relaxed">{role.desc}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Choose model engine */}
                    <div className="space-y-3">
                      <label className="text-[10px] tracking-wider text-zinc-400 font-bold uppercase block">2. LLM ENGINE SELECT</label>
                      <div className="grid grid-cols-1 gap-1 p-1 bg-zinc-950 border border-zinc-800 rounded-none">
                        {[
                          { id: "gemini-3.1-flash-lite", label: "Fast Express (Lite)", desc: "Quick rapid replies" },
                          { id: "gemini-3.5-flash", label: "Standard General Content", desc: "Perfect all rounders" },
                          { id: "gemini-3.1-pro-preview", label: "Paid Sophisticated Pro", desc: "Advanced musical counterpoint" },
                        ].map((engine) => (
                          <button
                            key={engine.id}
                            onClick={() => setChatModel(engine.id)}
                            className={`text-left text-xxs p-3 rounded-none font-black uppercase transition-all cursor-pointer ${
                              chatModel === engine.id
                                ? "bg-amber-500 text-zinc-950 shadow-inner"
                                : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900"
                            }`}
                          >
                            <div>{engine.label}</div>
                            <div className={`text-[9px] font-mono font-normal mt-0.5 ${
                              chatModel === engine.id ? "text-zinc-900" : "text-zinc-500"
                            }`}>{engine.desc}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Foot help widget */}
                  <div className="bg-zinc-950 border border-zinc-800 p-4 rounded-none flex items-start gap-2.5 text-[10px] text-zinc-400 leading-relaxed font-normal">
                    <HelpIcon className="h-4 w-4 text-amber-500 shrink-0" />
                    <span className="uppercase">Ask standard music questions. Any scales suggested in replies are immediately applicable with clicking the button!</span>
                  </div>
                </div>

                {/* SCROLLABLE CHAT CONVERSATION AREA */}
                <div className="lg:col-span-8 bg-zinc-900 border border-zinc-800 rounded-none p-6 shadow-none flex flex-col h-[550px]">
                  {/* Messages container list */}
                  <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin">
                    {messages.map((m) => {
                      const isModel = m.role === "model";
                      return (
                        <div key={m.id} className={`flex ${isModel ? "justify-start" : "justify-end"}`}>
                          <div className={`max-w-[85%] rounded-none p-5 mb-2 ${
                            isModel ? "bg-zinc-950 border border-zinc-805 border-zinc-800 text-zinc-200" : "bg-amber-500 text-zinc-950 font-medium"
                          }`}>
                            <div className="flex items-center gap-2 mb-3">
                              {isModel ? (
                                <div className="h-5 w-5 rounded-none bg-amber-500 flex items-center justify-center">
                                  <Bot className="h-3 w-3 text-zinc-950" />
                                </div>
                              ) : (
                                <div className="h-5 w-5 rounded-none bg-zinc-900 flex items-center justify-center border border-zinc-750">
                                  <span className="text-[9px] font-black text-zinc-400">ME</span>
                                </div>
                              )}
                              <span className={`text-[10px] font-black tracking-wider uppercase ${isModel ? "text-zinc-400" : "text-zinc-950"}`}>{isModel ? "Theory Tutor" : "Explorer Client"}</span>
                            </div>

                            <div className="text-xs leading-relaxed select-text markdown-body prose prose-sm prose-invert max-w-none">
                              <ReactMarkdown>
                                {m.content.replace(/```json[\s\S]*?```/g, "").trim()}
                              </ReactMarkdown>
                            </div>

                            {/* Render interactive parsed Apply suggestion button block if matched */}
                            {m.parsedSuggestion && (
                              <div className="mt-4 bg-zinc-900 border border-zinc-800 p-4 rounded-none space-y-3 text-xs">
                                <div className="flex items-center gap-1.5 text-amber-500 font-black tracking-widest uppercase text-[10px]">
                                  <Sparkles className="h-4 w-4" /> RECOMENDED FORMULATOR
                                </div>
                                <div className="text-[11px] text-zinc-400 leading-relaxed font-normal normal-case">
                                  Apply <span className="text-zinc-100 font-bold">{m.parsedSuggestion.name}</span> instantly to your active layout.
                                </div>
                                <button
                                  onClick={() => applySuggetion(m.parsedSuggestion)}
                                  className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xxs uppercase tracking-widest rounded-none flex items-center justify-center gap-1.5 cursor-pointer border-0"
                                >
                                  🎨 Apply and Play Proposal
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {isChatLoading && (
                      <div className="flex justify-start">
                        <div className="bg-zinc-950 border border-zinc-805 border-zinc-800 rounded-none p-4 max-w-[80%] flex items-center gap-3">
                          <div className="flex space-x-1">
                            <div className="w-1.5 h-1.5 bg-amber-500 rounded-none animate-bounce" style={{ animationDelay: "0ms" }} />
                            <div className="w-1.5 h-1.5 bg-amber-500 rounded-none animate-bounce" style={{ animationDelay: "150ms" }} />
                            <div className="w-1.5 h-1.5 bg-amber-500 rounded-none animate-bounce" style={{ animationDelay: "300ms" }} />
                          </div>
                          <span className="text-[10px] font-mono text-zinc-500 uppercase">Gemini is exploring sound theory...</span>
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Type bar form */}
                  <form onSubmit={handleSendChatMessage} className="mt-4 flex gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask the tutor about scales, modal interchanges, chord colors..."
                      className="flex-1 bg-zinc-950 border border-zinc-800 hover:border-zinc-700 focus:border-amber-500 text-zinc-200 text-xs px-4 py-3 rounded-none focus:outline-none transition-colors placeholder:text-zinc-650"
                    />
                    <button
                      type="submit"
                      disabled={isChatLoading || !chatInput.trim()}
                      className="bg-amber-500 hover:bg-amber-400 disabled:opacity-30 disabled:cursor-not-allowed text-zinc-950 px-6 rounded-none cursor-pointer transition-colors flex items-center justify-center border-0"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              </motion.div>
            )}

            {/* TAB THREE: MOOD SYNSTHESIA IMAGE GENERAL GALLERY */}
            {activeTab === "art" && (
              <motion.div
                key="art"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:col-span-12 w-full"
              >
                {/* ART PROMPT BUILDER PANEL */}
                <div className="lg:col-span-4 bg-zinc-900 border border-zinc-800 rounded-none p-6 space-y-6">
                  <div>
                    <h3 className="text-xs font-black tracking-widest uppercase text-zinc-100 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-amber-500" /> Poster Generator
                    </h3>
                    <p className="text-[10px] text-zinc-500 uppercase mt-1 leading-relaxed font-normal">
                      Use Imagen to translate current scales, chord structures, or general musical moods into visual synesthetic wallpaper.
                    </p>
                  </div>

                  {/* Preset quick builder */}
                  <div className="space-y-3">
                    <label className="text-[10px] tracking-wider text-zinc-400 font-bold uppercase block">AUTO-PROMPT PRESETS</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => setBannerPromptPreset("synthwave")}
                        className="p-3 text-[10px] bg-zinc-950 border border-zinc-800 hover:bg-zinc-850 rounded-none text-left text-zinc-300 font-mono uppercase font-bold transition-all cursor-pointer"
                      >
                        🌌 Synthwave Grid
                      </button>
                      <button
                        onClick={() => setBannerPromptPreset("watercolor")}
                        className="p-3 text-[10px] bg-zinc-950 border border-zinc-800 hover:bg-zinc-850 rounded-none text-left text-zinc-300 font-mono uppercase font-bold transition-all cursor-pointer"
                      >
                        🎨 Watercolor
                      </button>
                      <button
                        onClick={() => setBannerPromptPreset("abstract")}
                        className="p-3 text-[10px] bg-zinc-950 border border-zinc-800 hover:bg-zinc-855 rounded-none text-left text-zinc-300 font-mono uppercase font-bold transition-all cursor-pointer"
                      >
                        💎 Crystal Glass
                      </button>
                      <button
                        onClick={() => setBannerPromptPreset("classic")}
                        className="p-3 text-[10px] bg-zinc-950 border border-zinc-800 hover:bg-zinc-855 rounded-none text-left text-zinc-300 font-mono uppercase font-bold transition-all cursor-pointer"
                      >
                        🎻 Autumn Studio
                      </button>
                    </div>
                  </div>

                  {/* Actual prompt block input */}
                  <div className="space-y-3">
                    <label className="text-[10px] tracking-wider text-zinc-400 font-bold uppercase block">Visual Prompt Description</label>
                    <textarea
                      value={artPrompt}
                      onChange={(e) => setArtPrompt(e.target.value)}
                      placeholder="Combine light styles, oil canvas, neon lasers, textures to represents sounds..."
                      rows={4}
                      className="w-full bg-zinc-950 border border-zinc-800 hover:border-zinc-700 focus:border-amber-500 text-zinc-200 text-xs p-4 rounded-none focus:outline-none transition-colors placeholder:text-zinc-650 resize-none font-mono"
                    />
                  </div>

                  {/* Dimensional size configuration settings */}
                  <div className="grid grid-cols-2 gap-4">
                    {/* Size Selector */}
                    <div className="space-y-2">
                      <span className="text-[9px] font-black uppercase text-zinc-500 block">Poster Resolution</span>
                      <div className="grid grid-cols-3 gap-0.5 bg-zinc-950 p-1 rounded-none border border-zinc-800">
                        {["1K", "2K", "4K"].map((res) => (
                          <button
                            key={res}
                            onClick={() => setArtSize(res as any)}
                            className={`text-[9px] font-black uppercase py-1.5 px-1 rounded-none transition-colors cursor-pointer ${
                              artSize === res ? "bg-amber-500 text-zinc-950" : "text-zinc-500 hover:text-zinc-300"
                            }`}
                          >
                            {res}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Aspect Ratio Selector */}
                    <div className="space-y-2">
                      <span className="text-[9px] font-black uppercase text-zinc-550 text-zinc-500 block">Aspect Format</span>
                      <select
                        value={artAspect}
                        onChange={(e) => setArtAspect(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 text-zinc-300 py-1.5 px-3 rounded-none text-[10px] font-mono focus:outline-none hover:border-zinc-700 uppercase"
                      >
                        <option value="1:1">Standard (1:1)</option>
                        <option value="16:9">Landscape (16:9)</option>
                        <option value="4:3">Card Thumb (4:3)</option>
                        <option value="3:4">Portrait (3:4)</option>
                        <option value="9:16">Cinema Portrait (9:16)</option>
                      </select>
                    </div>
                  </div>

                  {/* Action submit button */}
                  <button
                    onClick={handleGenerateArt}
                    disabled={isGeneratingArt || !artPrompt.trim()}
                    className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-30 text-zinc-950 font-black text-xs uppercase tracking-widest py-4 rounded-none transition-all flex items-center justify-center gap-2 cursor-pointer border-0"
                  >
                    {isGeneratingArt ? (
                      <>
                        <RotateCcw className="h-4 w-4 animate-spin" />
                        Blending Palette (Takes slightly...)...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Generate Poster Artwork
                      </>
                    )}
                  </button>
                </div>

                {/* ART DISPLAY GALLERY BOARD FOR PRESET CANVAS */}
                <div className="lg:col-span-8 bg-zinc-900 border border-zinc-800 rounded-none p-6 shadow-none min-h-[500px] flex flex-col justify-between">
                  <div className="space-y-5">
                    <div className="flex justify-between items-center border-b border-zinc-850 border-zinc-800 pb-3">
                      <h3 className="text-xs font-black tracking-widest uppercase text-zinc-400">Synesthetic Artwork Gallery</h3>
                      <span className="text-[10px] font-mono text-zinc-500 uppercase">Processed via gemini-3-pro-image-preview</span>
                    </div>

                    {generatedGallery.length === 0 ? (
                      <div className="h-[380px] border-2 border-dashed border-zinc-800 rounded-none flex flex-col items-center justify-center text-center p-6 space-y-4">
                        <FileImage className="h-10 w-10 text-zinc-700 animate-pulse" />
                        <div>
                          <p className="text-xs text-zinc-400 font-black uppercase">No Generated Artworks Yet</p>
                          <p className="text-[10px] text-zinc-500 uppercase max-w-sm mt-1">
                            Type your description in the left panel to trigger generative sound landscapes.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[460px] overflow-y-auto pr-1">
                        {generatedGallery.map((img) => (
                          <div key={img.id} className="group relative bg-zinc-950 rounded-none border border-zinc-805 border-zinc-800 p-4 shadow-none overflow-hidden flex flex-col justify-between gap-3">
                            <div className="relative aspect-video rounded-none bg-zinc-900 overflow-hidden border border-zinc-800 shadow-inner">
                              <img
                                src={img.url}
                                alt={img.prompt}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />

                              {/* Hover Overlay triggers with direct information details */}
                              <div className="absolute inset-0 bg-zinc-950/85 opacity-0 group-hover:opacity-100 transition-opacity p-4 flex flex-col justify-between z-10">
                                <span className="text-[9px] font-mono text-zinc-400 uppercase">{img.timestamp}</span>
                                <p className="text-[10px] text-zinc-100 font-normal leading-relaxed italic">{img.prompt}</p>
                                <div className="text-[9px] font-black text-amber-500 uppercase">Spec: {img.size} ({img.aspect})</div>
                              </div>
                            </div>

                            {/* Caption of visual and quick direct download bar */}
                            <div className="flex items-center justify-between text-[9px] font-mono mt-1 px-1">
                              <span className="text-zinc-500 truncate max-w-[150px] uppercase font-bold">{img.prompt}</span>
                              <a
                                href={img.url}
                                download={`harmonycanvas-${img.id}.png`}
                                className="text-amber-500 hover:text-amber-400 font-black flex items-center gap-0.5 uppercase tracking-wider"
                              >
                                <Download className="h-3.5 w-3.5" /> DL PNG
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="text-center bg-zinc-950 border border-zinc-805 border-zinc-800 py-3.5 px-4 rounded-none mt-4">
                    <span className="text-[10px] font-mono text-zinc-500 leading-relaxed block uppercase">
                      🎨 Synesthesia is a neurological crossing where sounds invoke colors. Use this space freely to catalog your scale tones visually!
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      {/* FOOTER METADATA BAR */}
      <footer className="border-t border-zinc-805 border-zinc-800 bg-zinc-950 py-6 px-6 mt-12 text-center text-zinc-500 font-mono text-[9px] uppercase tracking-wider">
        Designed in compliance with full-stack requirements. Real-time pitch oscillator frequency synthesis operates via Web Audio API. 
        <div className="mt-1 text-zinc-600">© 2026 Google AI Studio. Antigravity Build Sandbox engine active.</div>
      </footer>
    </div>
  );
}
