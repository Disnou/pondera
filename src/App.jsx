import { useState, useEffect } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import './App.css';

const DAYS_SHORT_PT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
const DAYS_SHORT_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

// ---------- DICIONÁRIO ----------
const TRANSLATIONS = {
  pt: {
    sidebar: { sim: "📊 Simulador & Rotina", grade: "📅 Grade Fixa", foco: "⏱️ Modo Foco", avisos: "🔔 Avisos", desemp: "📈 Desempenho" },
    sim: { title: "Simulador & Rotina", desc: "Adicione, remova ou edite suas matérias.", calcBtn: "Calcular Média Geral" },
    grade: { title: "Grade de Horários", desc: "Sua rotina fixa.", pdfBtn: "📄 Exportar para PDF", confBtn: "⚠️ Checar Conflitos", turn: "Turno" },
    foco: { title: "Modo Foco", desc: "Ganhe +1 XP a cada minuto focado.", start: "Iniciar", pause: "Pausar", reset: "Reiniciar", alert: "Tempo concluído! Você ganhou" },
    avisos: { title: "Avisos e Lembretes", desc: "Sua lista de pendências." },
    desemp: { title: "Desempenho", desc: "Evolução dos seus simulados rumo aos 800 pontos." }
  },
  en: {
    sidebar: { sim: "📊 Simulator", grade: "📅 Fixed Schedule", foco: "⏱️ Focus Mode", avisos: "🔔 Alerts", desemp: "📈 Performance" },
    sim: { title: "Simulator & Routine", desc: "Manage your subjects.", calcBtn: "Calculate Average" },
    grade: { title: "Timetable", desc: "Your fixed routine.", pdfBtn: "📄 Export PDF", confBtn: "⚠️ Check Conflicts", turn: "Shift" },
    foco: { title: "Focus Mode", desc: "Earn +1 XP for every focused minute.", start: "Start", pause: "Pause", reset: "Reset", alert: "Time is up! You earned" },
    avisos: { title: "Alerts & Reminders", desc: "Your pending tasks." },
    desemp: { title: "Performance", desc: "Your simulated exams evolution towards 800 points." }
  }
};

// Função auxiliar para carregar do LocalStorage
const loadSaved = (key, defaultData) => {
  const saved = localStorage.getItem(key);
  return saved ? JSON.parse(saved) : defaultData;
};

function App() {
  const [activeTab, setActiveTab] = useState('simulador');
  const [lang, setLang] = useState(loadSaved('pondera_lang', 'pt'));
  const t = TRANSLATIONS[lang];
  const DAYS_SHORT = lang === 'pt' ? DAYS_SHORT_PT : DAYS_SHORT_EN;

  // ---------- ESTADOS COM LOCALSTORAGE ----------
  const [xp, setXp] = useState(loadSaved('pondera_xp', 0));
  
  const [subjects, setSubjects] = useState(loadSaved('pondera_subjects', [
    { name: 'Matemática', nota: 620, peso: 4 },
    { name: 'Português', nota: 740, peso: 3 }
  ]));
  
  const [grade, setGrade] = useState(loadSaved('pondera_grade', {
    morning: { 0: 'Análise de Sistemas', 1: '', 2: 'Análise de Sistemas', 3: '', 4: '' },
    afternoon: { 0: 'Hotelaria', 1: 'Hotelaria', 2: 'Hotelaria', 3: 'Estudos ENEM', 4: 'Estudos ENEM' },
    night: { 0: 'Trabalho', 1: 'Trabalho', 2: 'Trabalho', 3: 'Trabalho', 4: 'Trabalho' }
  }));

  const [simulados, setSimulados] = useState(loadSaved('pondera_simulados', [
    { mes: 'Mar', nota: 550 }, { mes: 'Abr', nota: 610 }, { mes: 'Mai', nota: 640 }, { mes: 'Jun', nota: 680 }
  ]));

  const [avisos, setAvisos] = useState(loadSaved('pondera_avisos', [
    { id: 1, text: 'Revisar laços de repetição e switch case', done: false }
  ]));

  // Salva automaticamente qualquer mudança no LocalStorage
  useEffect(() => { localStorage.setItem('pondera_lang', JSON.stringify(lang)); }, [lang]);
  useEffect(() => { localStorage.setItem('pondera_xp', JSON.stringify(xp)); }, [xp]);
  useEffect(() => { localStorage.setItem('pondera_subjects', JSON.stringify(subjects)); }, [subjects]);
  useEffect(() => { localStorage.setItem('pondera_grade', JSON.stringify(grade)); }, [grade]);
  useEffect(() => { localStorage.setItem('pondera_simulados', JSON.stringify(simulados)); }, [simulados]);
  useEffect(() => { localStorage.setItem('pondera_avisos', JSON.stringify(avisos)); }, [avisos]);

  // ---------- LÓGICAS DA GRADE (CONFLITOS E PDF) ----------
  const handleGradeChange = (turno, diaIdx, valor) => {
    setGrade(prev => ({ ...prev, [turno]: { ...prev[turno], [diaIdx]: valor } }));
  };

  const checarConflitos = () => {
    let conflitos = [];
    [0, 1, 2, 3, 4].forEach(idx => {
      const aulasDoDia = [grade.morning[idx], grade.afternoon[idx], grade.night[idx]].filter(v => v.trim() !== '');
      const duplicados = aulasDoDia.filter((item, index) => aulasDoDia.indexOf(item) !== index);
      if (duplicados.length > 0) conflitos.push(`${DAYS_SHORT[idx]} (${duplicados[0]})`);
    });
    if (conflitos.length > 0) alert(`⚠️ Conflitos detectados (mesma matéria em turnos diferentes no mesmo dia):\n${conflitos.join('\n')}`);
    else alert("✅ Nenhum choque de horário detectado na sua grade!");
  };

  const exportarPDF = () => {
    const input = document.getElementById('tabela-horarios');
    html2canvas(input, { scale: 2 }).then((canvas) => {
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('l', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      pdf.addImage(imgData, 'PNG', 0, 10, pdfWidth, pdfHeight);
      pdf.save('grade-pondera.pdf');
    });
  };

  // ---------- LÓGICAS DO FOCO (GAMIFICAÇÃO) ----------
  const [customMinutes, setCustomMinutes] = useState(25);
  const [time, setTime] = useState(1500);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    let interval = null;
    if (isActive && time > 0) {
      interval = setInterval(() => setTime(t => t - 1), 1000);
    } else if (time === 0 && isActive) {
      clearInterval(interval);
      setIsActive(false);
      setXp(prev => prev + customMinutes); // Adiciona o XP!
      alert(`${t.foco.alert} ${customMinutes} XP!`);
      setTime(customMinutes * 60);
    }
    return () => clearInterval(interval);
  }, [isActive, time, customMinutes, t.foco.alert]);

  const toggleTimer = () => setIsActive(!isActive);
  const resetTimer = () => { setIsActive(false); setTime(customMinutes * 60); };
  const formatTime = (seconds) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;

  // ---------- LÓGICAS DO SIMULADOR E AVISOS ----------
  const [mediaResult, setMediaResult] = useState(null);
  const calcularMedia = () => {
    const totalPeso = subjects.reduce((sum, s) => sum + s.peso, 0);
    if (totalPeso === 0) return;
    const media = subjects.reduce((sum, s) => sum + s.nota * s.peso, 0) / totalPeso;
    setMediaResult(Math.round(media));
  };

  const [novoAviso, setNovoAviso] = useState('');
  const addAviso = () => { if (novoAviso) { setAvisos([...avisos, { id: Date.now(), text: novoAviso, done: false }]); setNovoAviso(''); } };

  // ---------- RENDERIZAÇÃO ----------
  const renderContent = () => {
    switch (activeTab) {
      case 'simulador':
        return (
          <div className="view">
            <div className="view-header"><h1>{t.sim.title}</h1><p>{t.sim.desc}</p></div>
            <div className="card">
              {subjects.map((s, i) => (
                <div key={i} className="subject-row">
                  <input type="text" value={s.name} onChange={(e) => { const n = [...subjects]; n[i].name = e.target.value; setSubjects(n); }} />
                  <input type="number" value={s.nota} onChange={(e) => { const n = [...subjects]; n[i].nota = Number(e.target.value); setSubjects(n); }} />
                  <input type="number" value={s.peso} onChange={(e) => { const n = [...subjects]; n[i].peso = Number(e.target.value); setSubjects(n); }} />
                  <button className="remove-btn" onClick={() => setSubjects(subjects.filter((_, idx) => idx !== i))}>×</button>
                </div>
              ))}
              <button className="btn-primary" onClick={() => setSubjects([...subjects, { name: '', nota: 0, peso: 1 }])} style={{width: '100%', marginBottom: '10px', background: 'transparent', border: '1px dashed var(--teal)', color: 'var(--teal)'}}>+ Adicionar</button>
              <button className="btn-primary" onClick={calcularMedia} style={{width: '100%'}}>{t.sim.calcBtn}</button>
              {mediaResult && <h2 style={{textAlign: 'center', marginTop: '20px', color: 'var(--teal)'}}>Média: {mediaResult}</h2>}
            </div>
          </div>
        );
      
      case 'grade':
        return (
          <div className="view">
            <div className="view-header">
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <div><h1>{t.grade.title}</h1><p>{t.grade.desc}</p></div>
                <div style={{display: 'flex', gap: '10px'}}>
                  <button className="btn-primary" onClick={checarConflitos} style={{background: 'var(--amber)'}}>{t.grade.confBtn}</button>
                  <button className="btn-primary" onClick={exportarPDF}>{t.grade.pdfBtn}</button>
                </div>
              </div>
            </div>
            <div className="card" id="tabela-horarios" style={{background: '#fff'}}>
              <table className="timetable">
                <thead>
                  <tr><th>{t.grade.turn}</th>{DAYS_SHORT.map(dia => <th key={dia}>{dia}</th>)}</tr>
                </thead>
                <tbody>
                  {['morning', 'afternoon', 'night'].map((turno, tIdx) => (
                    <tr key={turno}>
                      <td style={{fontWeight: 'bold', color: 'var(--navy-soft)'}}>{[lang==='pt'?'Manhã':'Morning', lang==='pt'?'Tarde':'Afternoon', lang==='pt'?'Noite':'Night'][tIdx]}</td>
                      {DAYS_SHORT.map((_, idx) => (
                        <td key={idx}><input type="text" value={grade[turno][idx]} onChange={(e) => handleGradeChange(turno, idx, e.target.value)}/></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );

      case 'foco':
        return (
          <div className="view">
            <div className="view-header"><h1>{t.foco.title}</h1><p>{t.foco.desc}</p></div>
            <div className="card" style={{maxWidth: '500px', margin: '0 auto'}}>
              <div className="time-config">
                <input type="number" value={customMinutes} onChange={(e) => { setCustomMinutes(Number(e.target.value)); if(!isActive) setTime(Number(e.target.value)*60); }} disabled={isActive} style={{width: '80px', textAlign: 'center'}} min="1"/> min
              </div>
              <div className="timer-display mono">{formatTime(time)}</div>
              <div className="timer-controls">
                <button className="btn-primary" onClick={toggleTimer}>{isActive ? t.foco.pause : t.foco.start}</button>
                <button className="btn-primary" onClick={resetTimer} style={{background: 'var(--navy-soft)'}}>{t.foco.reset}</button>
              </div>
            </div>
          </div>
        );

      case 'avisos':
        return (
          <div className="view">
            <div className="view-header"><h1>{t.avisos.title}</h1><p>{t.avisos.desc}</p></div>
            <div className="card" style={{maxWidth: '600px'}}>
              <div style={{display: 'flex', gap: '10px'}}>
                <input type="text" value={novoAviso} onChange={(e) => setNovoAviso(e.target.value)}/>
                <button className="btn-primary" onClick={addAviso}>+</button>
              </div>
              <div className="todo-list">
                {avisos.map(aviso => (
                  <div key={aviso.id} className={`todo-item ${aviso.done ? 'done' : ''}`}>
                    <input type="checkbox" checked={aviso.done} onChange={() => setAvisos(avisos.map(a => a.id === aviso.id ? { ...a, done: !a.done } : a))} />
                    <span>{aviso.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'desempenho':
        return (
          <div className="view">
            <div className="view-header"><h1>{t.desemp.title}</h1><p>{t.desemp.desc}</p></div>
            <div className="card" style={{height: '400px', padding: '40px 20px'}}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={simulados}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="mes" />
                  <YAxis domain={[0, 1000]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="nota" stroke="var(--teal)" strokeWidth={3} activeDot={{ r: 8 }} />
                  {/* Linha da meta */}
                  <Line type="monotone" dataKey={() => 800} stroke="var(--amber)" strokeWidth={2} strokeDasharray="5 5" dot={false} name="Meta ENEM" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      default: return null;
    }
  };

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="sidebar-logo">Pondera</div>
        <div style={{textAlign: 'center', margin: '-20px 0 20px 0', fontSize: '14px', fontWeight: 'bold', color: 'var(--amber)'}}>
          ⭐ {xp} XP
        </div>
        <nav className="nav-menu" style={{flex: 1}}>
          <button className={`nav-item ${activeTab === 'simulador' ? 'active' : ''}`} onClick={() => setActiveTab('simulador')}>{t.sidebar.sim}</button>
          <button className={`nav-item ${activeTab === 'grade' ? 'active' : ''}`} onClick={() => setActiveTab('grade')}>{t.sidebar.grade}</button>
          <button className={`nav-item ${activeTab === 'foco' ? 'active' : ''}`} onClick={() => setActiveTab('foco')}>{t.sidebar.foco}</button>
          <button className={`nav-item ${activeTab === 'avisos' ? 'active' : ''}`} onClick={() => setActiveTab('avisos')}>{t.sidebar.avisos}</button>
          <button className={`nav-item ${activeTab === 'desempenho' ? 'active' : ''}`} onClick={() => setActiveTab('desempenho')}>{t.sidebar.desemp}</button>
        </nav>
        <div style={{padding: '16px', borderTop: '1px solid rgba(255,255,255,0.1)'}}>
          <button className="btn-primary" onClick={() => setLang(lang === 'pt' ? 'en' : 'pt')} style={{width: '100%', background: 'transparent', border: '1px solid var(--teal)', color: 'var(--teal)'}}>
            {lang === 'pt' ? 'English 🇺🇸' : 'Português 🇧🇷'}
          </button>
        </div>
      </aside>
      <main className="main-content">{renderContent()}</main>
    </div>
  );
}

export default App;