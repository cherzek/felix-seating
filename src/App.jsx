import React, { useState, useEffect, useRef } from 'react';
import { 
  Printer, RotateCcw, LayoutGrid, Monitor, List, 
  Shuffle, ArrowDownAZ, X, Settings, BrainCircuit,
  Clipboard, CheckCircle2, BookOpen, HelpCircle,
  Users, Map as MapIcon, ChevronRight, ChevronLeft, Sparkles,
  ArrowRightCircle, AlertCircle, PanelLeftOpen, PanelRightOpen,
  Loader2, Wand2, Info, Copyright, ExternalLink, ChevronDown,
  FileText, Image as ImageIcon, Download, ArrowLeft, ShieldCheck,
  Grid3X3, Square, Boxes, Columns, Trash2, Save, Upload, FileSpreadsheet
} from 'lucide-react';

/**
 * FELIX v9.2 (ICT Co-Teacher, Auto-Save, CSV/JSON & Drag-and-Drop Update)
 * - Added: Drag-and-drop .json / .csv / .txt file loading directly onto the seating grid.
 * - Added: Upgraded ICT Co-Teacher systemInstruction prompt & optional teacherConstraints field.
 * - Added: Silent localStorage auto-save with versioned key + Clear Chart reset button.
 * - Added: Dual-format JSON & CSV import/export (supports 4-col Felix CSV and 2-col Roster CSV).
 * - Preserved: Active gemini-3.5-flash-lite endpoint, VITE_GEMINI_API_KEY injection,
 *   context-aware desk removal, dynamic font scaling, and rear-base U-shape orientations.
 */

const STORAGE_KEY = 'felix_active_chart_v9';
const DEFAULT_GRID_SIZE = { rows: 7, cols: 9 };
const DEFAULT_DESKS = ['1-2', '1-3', '1-5', '1-6', '3-2', '3-3', '3-5', '3-6'];
const DEFAULT_DETAILS = {
  className: 'Class Layout',
  period: 'Section 001',
  date: new Date().toLocaleDateString(),
};

const loadSavedState = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.gridSize && Array.isArray(parsed.desks)) {
      return parsed;
    }
  } catch (e) {
    console.warn('Felix: Could not restore saved chart from localStorage.', e);
  }
  return null;
};

const escapeCSV = (value) => {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const parseCSVLine = (line) => {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
};

const normalizeAccommodation = (val) => {
  const upper = String(val || '').toUpperCase().trim();
  if (upper.includes('IEP')) return 'IEP';
  if (upper.includes('504')) return '504';
  if (upper.includes('ELL') || upper.includes('ENL')) return 'ELL';
  return '';
};

export default function App() {
  const apiKey = import.meta.env?.VITE_GEMINI_API_KEY || ""; 
  const gridRef = useRef(null);
  const fileInputRef = useRef(null);
  const initialSave = useRef(loadSavedState()).current;

  // --- UI Visibility State ---
  const [activeMenu, setActiveMenu] = useState(null); 
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [saveStatus, setSaveStatus] = useState('Saved locally');

  // --- Room Configuration State (Hydrated from localStorage) ---
  const [gridSize, setGridSize] = useState(initialSave?.gridSize || DEFAULT_GRID_SIZE);
  const [desks, setDesks] = useState(
    () => new Set(initialSave?.desks || DEFAULT_DESKS)
  );
  const [seats, setSeats] = useState(initialSave?.seats || {});
  const [studentMetadata, setStudentMetadata] = useState(initialSave?.studentMetadata || {});
  
  // --- Workspace Logic State ---
  const [rosterInput, setRosterInput] = useState('');
  const [teacherConstraints, setTeacherConstraints] = useState(initialSave?.teacherConstraints || '');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [details, setDetails] = useState(initialSave?.details || DEFAULT_DETAILS);

  // --- Silent localStorage Auto-Save ---
  useEffect(() => {
    try {
      const payload = {
        version: '9.2',
        gridSize,
        desks: Array.from(desks),
        seats,
        studentMetadata,
        details,
        teacherConstraints,
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      setSaveStatus('Auto-saved');
    } catch (e) {
      setSaveStatus('Save unavailable');
    }
  }, [gridSize, desks, seats, studentMetadata, details, teacherConstraints]);

  // --- Ad & Script Effects ---
  useEffect(() => {
    const script = document.createElement('script');
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
    script.async = true;
    document.body.appendChild(script);

    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) {
      console.log("AdSense initialization pending.");
    }

    const style = document.head.querySelector('#felix-print-styles') || document.createElement('style');
    style.id = 'felix-print-styles';
    style.innerHTML = `
      @media print {
        @page { size: auto; margin: 15mm; }
        html, body { height: auto !important; overflow: visible !important; background: white !important; }
        #root, .h-screen { height: auto !important; overflow: visible !important; display: block !important; position: relative !important; }
        .no-print { display: none !important; }
        main { overflow: visible !important; height: auto !important; padding: 0 !important; margin: 0 !important; display: block !important; }
        .print-layout-card { border: none !important; box-shadow: none !important; width: 100% !important; max-width: none !important; padding: 0 !important; margin-top: 0 !important; }
      }
    `;
    if (!document.head.querySelector('#felix-print-styles')) document.head.appendChild(style);

    const handleAfterPrint = () => setIsPrinting(false);
    window.addEventListener('afterprint', handleAfterPrint);

    return () => { 
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  // --- Helper: Dynamic Font Sizing ---
  const getFontSize = (name) => {
    if (!name) return 'text-[12px]';
    if (name.length > 18) return 'text-[8px] leading-tight';
    if (name.length > 12) return 'text-[10px]';
    return 'text-[12px]';
  };

  // --- Preset Layout Engine ---
  const applyPreset = (type) => {
    const newDesks = new Set();
    const { rows, cols } = gridSize;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let shouldAdd = false;
        switch (type) {
          case 'rows': if (c % 2 === 0) shouldAdd = true; break;
          case 'big-u': if (r === rows - 1 || c === 0 || c === cols - 1) shouldAdd = true; break;
          case 'small-u': if ((r === rows - 2 && c > 1 && c < cols - 2) || (c === 2 && r < rows - 1) || (c === cols - 3 && r < rows - 1)) shouldAdd = true; break;
          case 'pairs': if (c % 3 !== 2) shouldAdd = true; break;
          case 'trios': if (c % 4 !== 3) shouldAdd = true; break;
          case 'quads': if (c % 3 !== 2 && r % 3 !== 2) shouldAdd = true; break;
          default: break;
        }
        if (shouldAdd) newDesks.add(`${r}-${c}`);
      }
    }
    setDesks(newDesks);
    setSeats({}); 
    setStudentMetadata({});
  };

  const handleClearChart = () => {
    if (!window.confirm('Clear all student names, accommodations, and saved browser data for this chart?')) return;
    setGridSize(DEFAULT_GRID_SIZE);
    setDesks(new Set(DEFAULT_DESKS));
    setSeats({});
    setStudentMetadata({});
    setTeacherConstraints('');
    setRosterInput('');
    setDetails(DEFAULT_DETAILS);
    localStorage.removeItem(STORAGE_KEY);
    setError(null);
    setActiveMenu(null);
  };

  // --- Handlers ---
  const enterPrintPreview = () => { setIsExportOpen(false); setActiveMenu(null); setIsPrinting(true); };
  const executePrint = () => { window.focus(); setTimeout(() => { try { window.print(); } catch (e) { setError("Print blocked."); } }, 200); };

  const handleExportImage = async () => {
    setIsExportOpen(false);
    if (!window.html2canvas) { setError("Loading engine..."); return; }
    try {
      const canvas = await window.html2canvas(gridRef.current, { 
        backgroundColor: '#ffffff', 
        scale: 2, 
        useCORS: true,
        onclone: (clonedDoc) => {
          const inputs = clonedDoc.querySelectorAll('input[type="text"]');
          inputs.forEach(input => {
            const parent = input.parentElement;
            const textNode = clonedDoc.createElement('div');
            textNode.innerText = input.value;
            textNode.style.cssText = input.style.cssText;
            textNode.className = input.className;
            input.style.display = 'none';
            parent.appendChild(textNode);
          });
        }
      });
      const link = document.createElement('a');
      link.download = `Felix-${details.className.replace(/\s+/g, '-')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) { setError("PNG Export failed."); }
  };

  // --- Data Portability: Export JSON ---
  const handleExportConfig = () => {
    const config = {
      version: '9.2',
      gridSize,
      desks: Array.from(desks),
      seats,
      studentMetadata,
      details,
      teacherConstraints,
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Felix_${details.className.replace(/\s+/g, '_')}_Config.json`;
    link.click();
    URL.revokeObjectURL(url);
    setIsExportOpen(false);
  };

  // --- Data Portability: Export CSV ---
  const handleExportCSV = () => {
    const sortedCoords = Array.from(desks).sort((a, b) => {
      const [ra, ca] = a.split('-').map(Number);
      const [rb, cb] = b.split('-').map(Number);
      return ra !== rb ? ra - rb : ca - cb;
    });

    const rows = [['Row', 'Col', 'StudentName', 'Accommodation']];
    sortedCoords.forEach((coord) => {
      const [r, c] = coord.split('-');
      const name = seats[coord] || '';
      const acc = studentMetadata[coord]?.type || '';
      rows.push([r, c, escapeCSV(name), escapeCSV(acc)]);
    });

    const csvContent = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Felix_${details.className.replace(/\s+/g, '_')}_Roster.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setIsExportOpen(false);
  };

  // --- Data Portability: Unified JSON / CSV Processing ---
  const processImportFile = (file) => {
    if (!file) return;

    const isCSV = file.name.toLowerCase().endsWith('.csv');
    const reader = new FileReader();

    reader.onload = (event) => {
      const content = String(event.target.result || '');
      try {
        if (isCSV) {
          const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
          if (lines.length === 0) throw new Error('CSV is empty.');

          const firstCols = parseCSVLine(lines[0]).map(h => h.toLowerCase());
          const hasHeader =
            firstCols.includes('row') ||
            firstCols.includes('studentname') ||
            firstCols.includes('student') ||
            firstCols.includes('name');
          const dataLines = hasHeader ? lines.slice(1) : lines;

          const newDesks = new Set(desks);
          const newSeats = {};
          const newMeta = {};
          let maxR = gridSize.rows - 1;
          let maxC = gridSize.cols - 1;

          // Determine if 4-col (Row,Col,StudentName,Accommodation) or 2-col (StudentName,Accommodation)
          const firstDataCols = dataLines.length > 0 ? parseCSVLine(dataLines[0]) : [];
          const isFourCol =
            (firstCols.includes('row') && firstCols.includes('col')) ||
            (firstDataCols.length >= 3 && !Number.isNaN(Number(firstDataCols[0])) && !Number.isNaN(Number(firstDataCols[1])));

          if (isFourCol) {
            newDesks.clear();
            dataLines.forEach((line) => {
              const cols = parseCSVLine(line);
              const r = parseInt(cols[0], 10);
              const c = parseInt(cols[1], 10);
              if (Number.isNaN(r) || Number.isNaN(c) || r < 0 || c < 0) return;
              const coord = `${r}-${c}`;
              newDesks.add(coord);
              if (r > maxR) maxR = r;
              if (c > maxC) maxC = c;
              const studentName = (cols[2] || '').trim();
              const acc = normalizeAccommodation(cols[3]);
              if (studentName) newSeats[coord] = studentName;
              if (acc) newMeta[coord] = { isPriority: true, type: acc };
            });
          } else {
            const activeQueue = Array.from(desks).sort((a, b) => {
              const [ra, ca] = a.split('-').map(Number);
              const [rb, cb] = b.split('-').map(Number);
              return ra !== rb ? ra - rb : ca - cb;
            });
            dataLines.forEach((line, idx) => {
              const cols = parseCSVLine(line);
              const studentName = (cols[0] || '').trim();
              if (!studentName) return;
              const coord = activeQueue[idx];
              if (!coord) return;
              newSeats[coord] = studentName;
              const acc = normalizeAccommodation(cols[1]);
              if (acc) newMeta[coord] = { isPriority: true, type: acc };
            });
          }

          setGridSize({ rows: Math.max(gridSize.rows, maxR + 1), cols: Math.max(gridSize.cols, maxC + 1) });
          setDesks(newDesks);
          setSeats(newSeats);
          setStudentMetadata(newMeta);
          setError(null);
          setIsExportOpen(false);
        } else {
          const data = JSON.parse(content);
          if (data.gridSize && data.desks) {
            setGridSize(data.gridSize);
            setDesks(new Set(data.desks));
            setSeats(data.seats || {});
            setStudentMetadata(data.studentMetadata || {});
            setDetails(data.details || details);
            if (typeof data.teacherConstraints === 'string') {
              setTeacherConstraints(data.teacherConstraints);
            }
            setError(null);
            setIsExportOpen(false);
          } else {
            throw new Error("Invalid Felix JSON format.");
          }
        }
      } catch (err) {
        setError(`Import failed: ${err.message || 'Invalid file.'}`);
      }
    };
    reader.readAsText(file);
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    processImportFile(file);
    e.target.value = null;
  };

  // --- Drag-and-Drop Handlers ---
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDraggingFile(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);

    const file = e.dataTransfer?.files?.[0];
    if (!file) return;

    const name = file.name.toLowerCase();
    if (!name.endsWith('.json') && !name.endsWith('.csv') && !name.endsWith('.txt')) {
      setError('Unsupported file type. Drop a Felix .json or .csv file.');
      setActiveMenu('gem');
      return;
    }

    processImportFile(file);
  };

  // --- ICT Co-Teacher Gemini Engine ---
  const generateSeatingWithGemini = async () => {
    if (!rosterInput.trim()) { setError("Roster is empty."); return; }
    if (!apiKey) {
      setError("Missing API key. Check VITE_GEMINI_API_KEY in .env.local or GitHub Secrets.");
      return;
    }

    setIsGenerating(true);
    setError(null);

    const currentState = {
      gridSize,
      activeDesks: Array.from(desks),
      currentSeating: seats,
      metadata: studentMetadata
    };

    const systemPrompt = `
You are 'Felix', an expert Integrated Co-Teaching (ICT) and Special Education classroom seating strategist.
Your goal is to maximize Least Restrictive Environment (LRE) access, proximity to instruction, peer modeling, and smooth classroom flow.

INPUTS YOU WILL RECEIVE:
- 'gridSize': { rows, cols } where Row 0 is closest to the Front of Classroom monitor and higher row numbers move toward the back.
- 'activeDesks': Array of "row-col" strings representing currently placed desks.
- 'currentSeating': Map of "row-col" -> "Student Name" for already-seated students.
- 'metadata': Existing priority flags for seated students.
- 'teacherConstraints': Optional natural-language notes (e.g., separate specific students, near door, left-hand aisle).
- 'rosterInput': New students to place, optionally tagged with IEP, 504, ELL, ENL, or brief behavioral/learning notes.

RULES (IN STRICT PRIORITY ORDER):
1. MERGE & PRESERVE: Keep every student already in 'currentSeating' at their current coordinate unless 'teacherConstraints' or 'rosterInput' explicitly asks to move them.
2. LEGAL & ACCESSIBILITY COMPLIANCE (IEP / 504 / ELL / ENL):
   - Place students tagged with IEP, 504, ELL, or ENL in Row 0 or Row 1 (front of room) whenever open active desks exist in those rows.
   - Avoid isolated back-corner seats for priority students unless explicitly requested.
   - Favor aisle-adjacent or perimeter-accessible desks when notes mention check-ins, sensory breaks, para support, or mobility needs.
3. HETEROGENEOUS GROUPING & PEER MODELING:
   - When active desks are arranged in clusters (pairs, trios, quads), distribute students with academic or language supports alongside general-education peer models rather than clustering all high-need learners together.
   - If notes indicate a student is a strong bilingual or peer model, pair them thoughtfully with ELL/ENL or IEP learners when appropriate.
4. EXPLICIT CONSTRAINTS:
   - Honor every separation request ("keep apart from..."), adjacency request ("sit near..."), and physical preference ("near door", "front left", "away from window") before filling remaining seats randomly.
5. DESK CAPACITY:
   - Assign students ONLY to coordinates listed in 'activeDesks' first.
   - Only create new valid grid coordinates (within 0..rows-1 and 0..cols-1) if all active desks are occupied and more students remain.
6. OUTPUT FORMAT:
   - Return ONLY valid JSON matching this exact schema (no markdown fences, no commentary):
   {
     "assignments": { "row-col": "Student Name" },
     "metadata": {
       "row-col": {
         "isPriority": true,
         "type": "IEP|504|ELL"
       }
     }
   }
   - Only include entries in 'metadata' for students with an IEP, 504, or ELL/ENL tag (normalize ENL to "ELL").
`;

    const fetchWithRetry = async (retries = 0) => {
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text: `Current State: ${JSON.stringify(currentState)}\nTeacher Constraints: ${teacherConstraints || 'None'}\nNew Roster: ${rosterInput}`
              }]
            }],
            systemInstruction: { parts: [{ text: systemPrompt }] },
            generationConfig: { responseMimeType: "application/json" }
          })
        });

        if (!response.ok) throw new Error(`API ${response.status}`);
        const result = await response.json();
        const text = result.candidates?.[0]?.content?.parts?.[0]?.text;

        if (text) {
          handleApplyGemJSON(text);
          setActiveMenu(null);
        } else {
          throw new Error("Empty response from Gemini");
        }
      } catch (err) {
        if (retries < 3) {
          const delay = Math.pow(2, retries) * 1000;
          setTimeout(() => fetchWithRetry(retries + 1), delay);
        } else {
          setError(`Brain sync failed (${err.message}). Please check your API key or try again.`);
          setIsGenerating(false);
        }
      }
    };

    fetchWithRetry();
  };

  const handleApplyGemJSON = (sourceText) => {
    try {
      const cleanJson = sourceText.replace(/```json|```/g, '').trim();
      const data = JSON.parse(cleanJson);
      const newDesks = new Set(desks);
      Object.keys(data.assignments || {}).forEach(coord => newDesks.add(coord));
      const mergedSeats = { ...seats, ...(data.assignments || {}) };
      setDesks(newDesks);
      setSeats(mergedSeats);
      setStudentMetadata(prev => ({ ...prev, ...(data.metadata || {}) }));
      setIsGenerating(false);
    } catch (e) {
      setError("AI format error.");
      setIsGenerating(false);
    }
  };

  const handleManualEdit = (key, value) => setSeats(prev => ({...prev, [key]: value}));
  
  const toggleDesk = (r, c) => {
    const key = `${r}-${c}`;
    const newDesks = new Set(desks);
    if (newDesks.has(key)) { 
      newDesks.delete(key); 
      const ns = {...seats}; delete ns[key]; setSeats(ns); 
      const nm = {...studentMetadata}; delete nm[key]; setStudentMetadata(nm);
    } else { 
      newDesks.add(key); 
    }
    setDesks(newDesks);
  };

  const sortAlpha = () => {
    const names = Object.values(seats).filter(n => n).sort((a, b) => a.localeCompare(b));
    const activeCoords = Array.from(desks);
    const newSeats = {};
    names.forEach((n, i) => { if (activeCoords[i]) newSeats[activeCoords[i]] = n; });
    setSeats(newSeats);
  };

  const shuffleSeats = () => {
    const names = Object.values(seats).filter(n => n).sort(() => Math.random() - 0.5);
    const activeCoords = Array.from(desks).sort(() => Math.random() - 0.5);
    const newSeats = {};
    names.forEach((n, i) => { if (activeCoords[i]) newSeats[activeCoords[i]] = n; });
    setSeats(newSeats);
  };

  return (
    <div className={`h-screen bg-slate-100 text-slate-900 font-sans overflow-hidden flex flex-col relative ${isPrinting ? 'bg-white' : ''}`}>
      
      {/* HIDDEN FILE INPUT FOR JSON/CSV IMPORT */}
      <input type="file" ref={fileInputRef} className="hidden" accept=".json,.csv,.txt" onChange={handleImportFile} />

      {/* PRINT TOOLBAR */}
      {isPrinting && (
        <div className="no-print bg-slate-900 text-white px-6 py-3 flex justify-between items-center z-[200] shadow-2xl shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsPrinting(false)} className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-bold transition-all"><ArrowLeft size={16} /> Exit Preview</button>
            <span className="h-6 w-px bg-white/20"></span>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Chart Export Mode</p>
          </div>
          <button onClick={executePrint} className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-black shadow-lg">Confirm & Print</button>
        </div>
      )}

      {/* HEADER */}
      <header className={`bg-[#1a73e8] px-6 py-4 flex justify-between items-center shadow-md shrink-0 z-[100] no-print ${isPrinting ? 'hidden' : ''}`}>
        <div className="flex items-center gap-5 text-white">
          <div className="bg-white p-1.5 rounded-xl">
            <LayoutGrid className="w-7 h-7 text-[#1a73e8]" />
          </div>
          <div className="flex flex-col justify-center">
            <h1 className="text-3xl font-black leading-[0.8] tracking-tighter uppercase italic">Felix</h1>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-blue-100 opacity-90 mt-1">
              Rally Seating Assistant • <span className="text-blue-200">{saveStatus}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setActiveMenu(activeMenu === 'config' ? null : 'config')} className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-all ${activeMenu === 'config' ? 'bg-blue-800 text-white' : 'bg-white/10 text-white hover:bg-white/20'}`}><Settings size={16} /> Room Layout</button>
          <button onClick={() => setActiveMenu(activeMenu === 'gem' ? null : 'gem')} className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-all ${activeMenu === 'gem' ? 'bg-indigo-700 text-white' : 'bg-white/10 text-white hover:bg-white/20'}`}><BrainCircuit size={16} /> Gem Engine</button>
          <div className="w-px h-6 bg-white/20 mx-2"></div>
          <button onClick={handleExportConfig} title="Quick Save (.json)" className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-white/10 rounded-xl hover:bg-white/20 transition-all"><Save size={15} /> Save</button>
          <div className="relative">
            <button onClick={() => setIsExportOpen(!isExportOpen)} className="flex items-center gap-2 px-5 py-2 text-sm font-bold text-blue-600 bg-white rounded-xl hover:bg-blue-50 transition-all shadow-lg"><Download size={16} /> Export <ChevronDown size={14} /></button>
            {isExportOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-[110]">
                <button onClick={enterPrintPreview} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"><Printer size={16} className="text-blue-500" /> Print / PDF</button>
                <button onClick={handleExportImage} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 border-t"><ImageIcon size={16} className="text-green-500" /> Download PNG</button>
                <div className="bg-slate-50 px-4 py-2 text-[10px] font-black text-slate-400 uppercase tracking-widest border-y">Data Portability</div>
                <button onClick={handleExportConfig} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"><Save size={16} className="text-indigo-500" /> Save Full Chart (.json)</button>
                <button onClick={handleExportCSV} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 border-t"><FileSpreadsheet size={16} className="text-emerald-600" /> Export Roster (.csv)</button>
                <button onClick={() => fileInputRef.current?.click()} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 border-t"><Upload size={16} className="text-amber-500" /> Load Chart (.json / .csv)</button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* OVERLAY CARDS */}
      <div className="relative z-50 no-print">
        {activeMenu && <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-[2px]" onClick={() => setActiveMenu(null)}></div>}
        
        {/* ROOM CONFIG MODAL */}
        <div className={`absolute left-1/2 -translate-x-1/2 top-0 w-full max-w-4xl bg-white shadow-2xl rounded-b-3xl border transition-all duration-300 transform ${activeMenu === 'config' ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0 invisible'}`}>
          <div className="p-8 grid grid-cols-3 gap-8">
            <div className="space-y-6">
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Grid Dimensions</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Rows</label>
                  <input type="number" value={gridSize.rows} onChange={e => setGridSize({...gridSize, rows: parseInt(e.target.value) || 1})} className="w-full bg-slate-50 border rounded-lg p-2 text-sm font-bold" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Cols</label>
                  <input type="number" value={gridSize.cols} onChange={e => setGridSize({...gridSize, cols: parseInt(e.target.value) || 1})} className="w-full bg-slate-50 border rounded-lg p-2 text-sm font-bold" />
                </div>
              </div>
              <div className="space-y-1 pt-4 border-t">
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Class Info</h3>
                <input placeholder="Course Name" value={details.className} onChange={e => setDetails({...details, className: e.target.value})} className="w-full text-sm font-bold border-b pb-1 focus:border-blue-500 outline-none" />
                <input placeholder="Period / Section" value={details.period} onChange={e => setDetails({...details, period: e.target.value})} className="w-full text-xs font-bold text-slate-600 border-b pb-1 pt-3 focus:border-blue-500 outline-none" />
              </div>
              <button onClick={handleClearChart} className="w-full flex items-center justify-center gap-2 py-2.5 bg-red-50 text-red-600 border border-red-200 rounded-xl text-xs font-bold hover:bg-red-100 transition-all">
                <Trash2 size={14} /> Clear Chart & Reset
              </button>
            </div>
            <div className="col-span-2 space-y-4 border-l pl-8">
              <h3 className="text-[10px] font-black text-indigo-500 uppercase tracking-widest flex items-center gap-2"><LayoutGrid size={14}/> Quick Layout Presets</h3>
              <div className="grid grid-cols-3 gap-3">
                <button onClick={() => applyPreset('rows')} className="flex flex-col items-center justify-center p-3 border-2 border-slate-100 rounded-2xl hover:border-indigo-500 hover:bg-indigo-50/50 transition-all group"><Columns className="mb-2 text-slate-400 group-hover:text-indigo-600" size={24} /><span className="text-[10px] font-black uppercase tracking-tighter">Rows</span></button>
                <button onClick={() => applyPreset('big-u')} className="flex flex-col items-center justify-center p-3 border-2 border-slate-100 rounded-2xl hover:border-indigo-500 hover:bg-indigo-50/50 transition-all group"><Square className="mb-2 text-slate-400 group-hover:text-indigo-600" size={24} /><span className="text-[10px] font-black uppercase tracking-tighter">Big U</span></button>
                <button onClick={() => applyPreset('small-u')} className="flex flex-col items-center justify-center p-3 border-2 border-slate-100 rounded-2xl hover:border-indigo-500 hover:bg-indigo-50/50 transition-all group"><Monitor className="mb-2 text-slate-400 group-hover:text-indigo-600" size={24} /><span className="text-[10px] font-black uppercase tracking-tighter">Small U</span></button>
                <button onClick={() => applyPreset('pairs')} className="flex flex-col items-center justify-center p-3 border-2 border-slate-100 rounded-2xl hover:border-indigo-500 hover:bg-indigo-50/50 transition-all group"><Users className="mb-2 text-slate-400 group-hover:text-indigo-600" size={24} /><span className="text-[10px] font-black uppercase tracking-tighter">Pairs</span></button>
                <button onClick={() => applyPreset('trios')} className="flex flex-col items-center justify-center p-3 border-2 border-slate-100 rounded-2xl hover:border-indigo-500 hover:bg-indigo-50/50 transition-all group"><Boxes className="mb-2 text-slate-400 group-hover:text-indigo-600" size={24} /><span className="text-[10px] font-black uppercase tracking-tighter">Trios</span></button>
                <button onClick={() => applyPreset('quads')} className="flex flex-col items-center justify-center p-3 border-2 border-slate-100 rounded-2xl hover:border-indigo-500 hover:bg-indigo-50/50 transition-all group"><Grid3X3 className="mb-2 text-slate-400 group-hover:text-indigo-600" size={24} /><span className="text-[10px] font-black uppercase tracking-tighter">Quads</span></button>
              </div>
              <button onClick={() => setActiveMenu(null)} className="w-full mt-4 py-3 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800">Finalize</button>
            </div>
          </div>
        </div>

        {/* GEM ENGINE MODAL */}
        <div className={`absolute left-1/2 -translate-x-1/2 top-0 w-full max-w-4xl bg-white shadow-2xl rounded-b-3xl border transition-all duration-300 transform ${activeMenu === 'gem' ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0 invisible'}`}>
          <div className="p-8 flex gap-8">
            <div className="flex-1 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-[10px] font-black text-indigo-500 uppercase tracking-widest italic">ICT Intelligence Sync</h3>
                <HelpCircle size={18} className="text-slate-300 cursor-pointer hover:text-indigo-500" onClick={() => setIsHelpModalOpen(true)} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Co-Teaching & Behavioral Notes (Optional)</label>
                <textarea
                  value={teacherConstraints}
                  onChange={(e) => setTeacherConstraints(e.target.value)}
                  placeholder="e.g. Separate Marcus and Devon; keep Maya near front aisle for para check-ins; pair ELL students with bilingual peer models..."
                  className="w-full h-20 p-3 bg-indigo-50/40 border border-indigo-200 rounded-xl text-xs outline-none focus:border-indigo-400"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Student Roster</label>
                <textarea
                  value={rosterInput}
                  onChange={(e) => setRosterInput(e.target.value)}
                  placeholder={`Paste first names + initials (e.g. Maya R. - IEP, Devon K. - 504, Luis M. - ENL)...`}
                  className="w-full h-36 p-4 bg-slate-50 border-2 rounded-2xl font-mono text-sm outline-none focus:border-indigo-400"
                />
              </div>
              <button disabled={isGenerating || !rosterInput.trim()} onClick={generateSeatingWithGemini} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold transition-all flex items-center justify-center gap-2 hover:bg-indigo-700 shadow-lg">{isGenerating ? <Loader2 className="animate-spin" /> : <Sparkles />} {isGenerating ? 'Synthesizing...' : 'Sync Seating Chart'}</button>
            </div>
            <div className="w-64 space-y-4 border-l pl-8 shrink-0">
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Refinement</h4>
              <button onClick={sortAlpha} className="w-full flex items-center gap-3 p-3 bg-white border rounded-xl text-xs font-bold hover:bg-slate-50 transition-all"><ArrowDownAZ size={16} /> Sort Alphabetical</button>
              <button onClick={shuffleSeats} className="w-full flex items-center gap-3 p-3 bg-white border rounded-xl text-xs font-bold hover:bg-slate-50 transition-all"><Shuffle size={16} /> Random Shuffle</button>
              <div className="p-3 bg-slate-50 border rounded-xl text-[10px] text-slate-500 leading-relaxed">
                <strong className="text-slate-700">Privacy Tip:</strong> Use first name + last initial (e.g., <em>Maya R. - IEP</em>) when pasting rosters.
              </div>
              {error && <div className="p-3 bg-red-50 text-red-600 text-[10px] font-bold rounded-lg border border-red-100 flex items-center gap-2"><AlertCircle size={12}/> {error}</div>}
            </div>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <main className={`flex-1 relative overflow-y-auto bg-slate-100 flex flex-col items-center pt-8 ${isPrinting ? 'bg-white pt-0' : ''}`}>
        <div className={`max-w-[1400px] w-full px-6 flex-1 flex flex-col items-center ${isPrinting ? 'px-0' : ''}`}>
          <div
            ref={gridRef}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`w-full bg-white rounded-[32px] border-2 shadow-sm p-12 relative min-h-[700px] flex flex-col transition-all print-layout-card ${
              isDraggingFile
                ? 'border-dashed border-indigo-500 bg-indigo-50/40 ring-4 ring-indigo-200'
                : 'border-slate-300'
            } ${isPrinting ? 'rounded-none border-none shadow-none p-0' : ''}`}
          >
            {/* DRAG-AND-DROP OVERLAY */}
            {isDraggingFile && !isPrinting && (
              <div className="pointer-events-none absolute inset-0 z-40 rounded-[32px] bg-indigo-600/10 backdrop-blur-[1px] flex items-center justify-center">
                <div className="bg-white border-2 border-indigo-500 shadow-2xl rounded-2xl px-8 py-5 flex items-center gap-3">
                  <Upload className="text-indigo-600" size={24} />
                  <span className="text-sm font-black uppercase tracking-widest text-indigo-900">
                    Drop .JSON or .CSV to Load Chart
                  </span>
                </div>
              </div>
            )}

            <div className="w-full max-w-2xl h-14 bg-slate-900 border-2 border-slate-800 mx-auto mb-20 rounded-2xl flex items-center justify-center gap-4 shadow-lg shrink-0">
              <Monitor className="text-white opacity-80" size={24} />
              <span className="text-white font-black text-[11px] uppercase tracking-[0.6em]">Front of Classroom</span>
            </div>

            <div className="flex-1 flex items-start justify-center overflow-x-auto pb-10 print:overflow-visible">
              <div className="grid gap-5 transition-all duration-500" style={{ gridTemplateColumns: `repeat(${gridSize.cols}, minmax(0, 1fr))`, maxWidth: `${gridSize.cols * 115}px`, width: '100%' }}>
                {Array.from({ length: gridSize.rows }).map((_, r) => (
                  Array.from({ length: gridSize.cols }).map((_, c) => {
                    const key = `${r}-${c}`, isDesk = desks.has(key), studentName = seats[key], meta = studentMetadata[key];
                    return (
                      <div 
                        key={key} 
                        onClick={() => {
                          if (!isDesk) {
                            toggleDesk(r, c);
                          } else if (!studentName) {
                            toggleDesk(r, c);
                          }
                        }} 
                        className={`aspect-[1.3] rounded-2xl transition-all flex items-center justify-center relative group
                          ${isDesk ? 'bg-white border-[4px] border-indigo-600 shadow-xl ring-2 ring-indigo-50 cursor-text' : isPrinting ? 'opacity-0' : 'bg-slate-300/80 border-2 border-slate-400 opacity-90 hover:bg-indigo-100 hover:border-indigo-400 cursor-pointer'}
                          ${isDesk && meta?.isPriority ? 'border-amber-500 bg-amber-50/20 ring-amber-100' : ''}
                        `}
                      >
                        {isDesk && (
                          <div className="w-full h-full flex flex-col items-center justify-center relative px-2 overflow-hidden">
                            {studentName && !isPrinting && (
                              <button onClick={(e) => { e.stopPropagation(); toggleDesk(r, c); }} className="absolute -top-2 -left-2 bg-red-500 text-white rounded-full p-1 shadow-lg z-30 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600">
                                <X size={10} strokeWidth={4} />
                              </button>
                            )}
                            <input autoFocus={!studentName} type="text" value={studentName || ''} placeholder="..." onChange={(e) => handleManualEdit(key, e.target.value)} className={`w-full h-full text-center bg-transparent border-none font-black uppercase tracking-tight focus:ring-0 placeholder:text-slate-300 z-10 ${getFontSize(studentName)} ${studentName ? 'text-slate-900' : 'text-indigo-400'}`} />
                            {meta?.isPriority && <div className="absolute -top-2 -right-2 p-1.5 bg-amber-500 rounded-full shadow-lg no-print z-20 border-2 border-white"><CheckCircle2 className="w-3 h-3 text-white" /></div>}
                            {meta?.type && !isPrinting && <span className="absolute bottom-1 right-2 text-[7px] font-black text-amber-600 uppercase z-20">{meta.type}</span>}
                          </div>
                        )}
                        {!isPrinting && <span className="absolute text-[8px] font-mono font-black text-slate-800 -bottom-4 opacity-50 no-print">{r}:{c}</span>}
                      </div>
                    );
                  })
                ))}
              </div>
            </div>

            <div className={`hidden print:flex justify-between items-end mt-24 pt-8 border-t-4 border-slate-900 text-[10px] text-slate-900 font-black uppercase tracking-widest ${isPrinting ? 'flex' : 'hidden'}`}>
              <div>
                <p className="text-xl font-black tracking-tighter uppercase">{details.className} • {details.period}</p>
                <p className="mt-1 opacity-60 tracking-tighter text-[8px]">Engineered by Felix Intelligence • © Charles Herzek</p>
              </div>
              <div className="text-right">
                <p>Chart Effective: {details.date}</p>
                <p className="text-[7px] opacity-40 mt-1 italic uppercase">Rally Professional Suite</p>
              </div>
            </div>
          </div>
        </div>

        {/* AD SLOT */}
        <div className="w-full bg-slate-50 py-6 flex flex-col items-center no-print shrink-0 border-t mt-12">
          <div className="w-full max-w-4xl min-h-[90px] bg-white border rounded-xl flex items-center justify-center overflow-hidden shadow-sm">
            <ins className="adsbygoogle" style={{ display: 'block', width: '100%', height: '90px' }} data-ad-client="ca-pub-6389348477896619" data-ad-slot="6400805398" data-ad-format="auto" data-full-width-responsive="true"></ins>
          </div>
          <p className="text-[9px] font-bold text-slate-400 mt-2 uppercase tracking-widest">Sponsored for Education</p>
        </div>

        {/* FOOTER */}
        <footer className="w-full py-16 text-center no-print flex flex-col items-center gap-5 shrink-0 bg-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg ring-4 ring-indigo-100 transition-transform hover:rotate-12 hover:scale-110 cursor-pointer"><LayoutGrid size={24} /></div>
            <span className="text-sm font-black text-slate-900 uppercase tracking-[0.4em] pt-0.5">Felix By Rally</span>
          </div>
          <div className="flex flex-wrap justify-center items-center gap-6 px-6">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">© {new Date().getFullYear()} Charles Herzek. All Rights Reserved.</p>
            <div className="flex items-center justify-center gap-4">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                <p className="text-[11px] font-black text-indigo-600 uppercase tracking-[0.2em] opacity-90">Rally Ecosystem Authorized</p>
              </div>
              <button onClick={() => setIsPrivacyModalOpen(true)} className="text-[11px] font-black text-indigo-600 uppercase tracking-widest hover:underline flex items-center gap-1.5 transition-all"><ShieldCheck size={14} /> Privacy Policy</button>
            </div>
          </div>
        </footer>
      </main>

      {/* PRIVACY MODAL */}
      {isPrivacyModalOpen && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-lg z-[300] flex items-center justify-center p-6">
          <div className="bg-white w-full max-w-2xl rounded-[32px] shadow-2xl flex flex-col max-h-[85vh] border-4 border-indigo-600">
            <div className="p-8 border-b flex justify-between items-center bg-indigo-50/30">
                <h2 className="text-2xl font-black text-indigo-900 uppercase tracking-tighter">Privacy Policy</h2>
                <X size={28} className="text-slate-400 cursor-pointer hover:text-indigo-600 transition-all" onClick={() => setIsPrivacyModalOpen(false)} />
            </div>
            <div className="p-8 overflow-y-auto text-slate-600 space-y-4 text-sm font-medium leading-relaxed">
                <p><strong>Felix</strong> prioritizes your privacy as an educator.</p>
                <p><strong>1. Advertising:</strong> We use Google AdSense to serve ads. Google uses cookies based on prior visits. You can opt-out at Google Ad Settings.</p>
                <p><strong>2. Data Storage:</strong> This is a local-first app. Student data is stored in your browser's localStorage and exported files only—it is not retained on our servers.</p>
                <p><strong>3. Consent:</strong> By using Felix, you agree to this policy.</p>
            </div>
            <div className="p-8 bg-slate-50 border-t flex justify-end">
                <button onClick={() => setIsPrivacyModalOpen(false)} className="px-10 py-3 bg-indigo-600 text-white rounded-xl font-black text-sm uppercase tracking-widest hover:bg-indigo-700 transition-all">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* HELP MODAL */}
      {isHelpModalOpen && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-lg z-[300] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-[40px] shadow-2xl overflow-hidden flex flex-col border-4 border-indigo-600">
            <div className="p-8 border-b flex justify-between items-center bg-indigo-50/30">
              <h2 className="text-3xl font-black text-indigo-900 uppercase tracking-tighter italic">Intelligence Guide</h2>
              <X size={32} className="text-slate-400 cursor-pointer hover:text-indigo-600 transition-all" onClick={() => setIsHelpModalOpen(false)} />
            </div>
            <div className="p-10 space-y-8 overflow-y-auto max-h-[70vh]">
              <div className="space-y-4 text-sm font-bold text-slate-600">
                <h4 className="font-black text-indigo-900 text-xl tracking-tight uppercase">ICT Co-Teacher Sync:</h4>
                <p className="leading-relaxed">Tag students with <strong>IEP</strong>, <strong>504</strong>, <strong>ELL</strong>, or <strong>ENL</strong> and add optional pairing or separation notes. Felix prioritizes front-row and aisle-accessible placement while distributing peer models across clusters.</p>
              </div>
              <div className="space-y-4 text-sm font-bold text-slate-600">
                <h4 className="font-black text-indigo-900 text-xl tracking-tight uppercase">Auto-Save & Portability:</h4>
                <p className="leading-relaxed">Your chart auto-saves to this browser. Use <strong>Save</strong> or <strong>Export</strong> to download a full <code>.json</code> snapshot or a spreadsheet-friendly <code>.csv</code> roster, and load either format via the menu or by dragging and dropping the file directly onto the seating grid.</p>
              </div>
              <div className="space-y-4 text-sm font-bold text-slate-600">
                <h4 className="font-black text-indigo-900 text-xl tracking-tight uppercase">Manual Overrides:</h4>
                <p className="leading-relaxed">Click an empty slot to create a desk, click an empty desk to remove it, or click the red X on a populated desk to delete it. Typing directly into a desk saves the name to that coordinate.</p>
              </div>
            </div>
            <div className="p-8 bg-slate-50 border-t flex justify-end">
              <button onClick={() => setIsHelpModalOpen(false)} className="px-12 py-4 bg-indigo-600 text-white rounded-2xl font-black text-sm shadow-xl hover:bg-indigo-700 transition-all uppercase tracking-widest">Understood</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
