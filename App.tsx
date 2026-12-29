// VERSÃO DE 13/11/2026 (sexta-feira)
// Última alteração: cada processo mostra sua última movimentação (data, descrição, fonte e dias parado); verificação automática Gmail/CNJ; aviso de 30 dias.
// REVISAO 02 — CRM com ficha ampliada de atendimento e triagem
import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';
import { mergeDefaultTemplates, rememberRemovedDefault } from './defaultTemplates';
import { downloadDocx, textToParagraphs } from './docx';
import { teamOf, memberByEmail, RESPONSIBLE_OPTIONS, processResponsible } from './equipe';
import Notificacoes, { Aviso, Alvo } from './notificacoes';
import MeuPainel, { EquipeResumo } from './painel';
import PrazosView from './prazosView';
import Tutorial from './tutorial';
import FeriadosTool from './feriadosUI';
import { UFS, diasUteisAte, somarDias, contextoDoProcesso, digitos as digitosOf, ufDoTribunal, comarcaDoTexto } from './feriados';
import MessageComposer, { MsgOption } from './mensagens';
import ClientFinanceModal from './financeiroCliente';
import NamesTool from './padronizar';
import { fixCase } from './texto';
import FinanceModule, { financeSummary, brl as brlFmt } from './financeiro';
import {
  Briefcase,
  Users,
  Calendar as CalendarIcon,
  Search,
  Plus,
  Trash2,
  DollarSign,
  FileText,
  Copy,
  ChevronLeft,
  ChevronRight,
  Pencil,
  MessageCircle,
  Sparkles,
  Filter,
  X,
  Menu as MenuIcon,
  Calculator,
  Lock,
  LogOut,
  KeyRound,
  Sun,
  Moon,
  UserPlus,
  Wallet,
  FolderOpen,
  BarChart3,
  HelpCircle,
  Settings,
  CalendarDays,
  ClipboardList,
  Download,
  Upload,
  FileUp,
  CheckCircle2,
  Clock3,
  Target,
  Paperclip,
  CheckSquare,
  MessageSquare,
  Clock,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff
} from 'lucide-react';

const MENU_PALETTE = {
  fundo: '#5A1A2C',       // --menu-fundo
  destaque: '#F5EEE9',   // --menu-destaque: ícones, nome e monograma
  monograma: '#7E1B33',  // --menu-monograma
  ativo: '#7E0A25',      // --menu-ativo
  texto: '#FFFFFF',      // --menu-texto
  subtitulo: '#B598A0',  // --menu-subtitulo
  linha: '#6B3141'       // --menu-linha
};

// ===== FUNIL DO ESCRITÓRIO (9 etapas) =====
const FUNNEL_STAGES = ['Novo contato','Em conversa','Consulta agendada','Proposta enviada','Contratado','Perdido'];
const CONVERTED_STAGES = ['Contratado'];
const STAGE_MAX_DAYS: Record<string, number> = { 'Novo contato': 1, 'Em conversa': 7, 'Consulta agendada': 7, 'Proposta enviada': 5 };
// Etapas antigas passam para as novas sem perder o contato.
const OLD_STAGE_MAP: Record<string, string> = { 'Negociação': 'Proposta enviada', 'Triagem': 'Em conversa', 'Aguardando documentos': 'Em conversa', 'Em andamento': 'Contratado', 'Concluído': 'Contratado' };
const CASE_TYPES = ['Divórcio','União estável','Guarda','Convivência','Alimentos','Inventário','Outro'];
const URGENCY_LEVELS = ['Verde','Amarela','Vermelha'];
const LOST_REASONS = ['Preço','Escolheu outro escritório','Desistiu','Sem documentos','Sem retorno','Fora do nicho'];
const DOCS_GUARDA = ['Documentos pessoais e comprovante de residência','Certidão de nascimento da criança','Descrição da rotina atual (escola, saúde, moradia)','Comprovantes de despesas da criança','Provas organizadas (mensagens, registros)','Decisão ou acordo anterior, com número do processo'];
const DOCS_DIVORCIO = ['Documentos pessoais das partes e comprovante de residência','Certidão de casamento atualizada (ou prova da união estável)','Certidão de nascimento dos filhos','Pacto antenupcial, se houver','Relação de bens com comprovantes e dívidas','Comprovantes de renda','Acordo já conversado, se existir'];
const DOCS_BY_CASE: Record<string, string[]> = {
  'Divórcio': DOCS_DIVORCIO,
  'União estável': DOCS_DIVORCIO,
  'Guarda': DOCS_GUARDA,
  'Convivência': DOCS_GUARDA,
  'Alimentos': ['Certidão de nascimento','Despesas de quem recebe (escola, saúde, moradia, alimentação)','Comprovantes de renda de quem paga, se houver','Dados do devedor (endereço e local de trabalho)','Histórico de pagamentos e atrasos','Decisão ou acordo anterior, com número do processo'],
  'Inventário': ['Certidão de óbito','Certidões de casamento e nascimento do falecido','Documentos pessoais de todos os herdeiros','Bens (matrículas, veículos, contas) e dívidas','Testamento, se houver, e certidão de existência de testamento','Última declaração de IR do falecido'],
  'Outro': []
};
const OPENING_CHECKLIST = ['Contrato de honorários assinado','Procuração assinada','Declaração de hipossuficiência (se houver pedido de gratuidade)','Termo de consentimento LGPD assinado','Pasta digital criada (AAAA-NNN Sobrenome, Tipo)','Documentos conferidos e arquivados','Cadastrar o processo e o número no sistema','Elaborar e protocolar a petição inicial','Cadastrar primeiro prazo e alertas','Enviar boas-vindas à cliente','Orientar sobre segredo de justiça','Agendar atualização quinzenal'];

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addMonthsISO(iso: string, months: number) {
  const [y, m, d] = iso.split('-').map(Number);
  const last = new Date(y, m - 1 + months + 1, 0).getDate();
  const r = new Date(y, m - 1 + months, Math.min(d, last));
  return `${r.getFullYear()}-${String(r.getMonth() + 1).padStart(2, '0')}-${String(r.getDate()).padStart(2, '0')}`;
}
function addDaysISO(iso: string, days: number) {
  const [y, m, d] = iso.split('-').map(Number);
  const r = new Date(y, m - 1, d + days);
  return `${r.getFullYear()}-${String(r.getMonth() + 1).padStart(2, '0')}-${String(r.getDate()).padStart(2, '0')}`;
}
function daysSinceISO(value: string) {
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.floor((Date.now() - t) / 86400000));
}
function normalizeLead(l: any) {
  const mapped = OLD_STAGE_MAP[l.stage] || l.stage;
  const stage = FUNNEL_STAGES.includes(mapped) ? mapped : 'Novo contato';
  return { urgency: 'Verde', caseType: 'Outro', otherParty: '', nextActionDate: '', lostReason: '', docs: {}, originalMessage: '', city: '', existingProcess: '', childrenOrAssets: '', riskDetails: '', conflictStatus: 'Pendente de conferência', situation: 'Aguardando atendimento', responseAt: '', ...l, stage, stageSince: l.stageSince || l.createdAt || new Date().toISOString() };
}
const firstName = (n: string) => String(n || '').trim().split(/\s+/)[0] || '';
const LEAD_MESSAGES: Record<string, { label: string; fn: (l: any) => string }> = {
  oi: { label: 'Primeira resposta', fn: l => `Olá, ${firstName(l.name)}! Obrigada por nos procurar. Sei que não é um assunto fácil. Para entender a sua situação e encaminhar do jeito certo, posso te fazer algumas perguntas rápidas?` },
  triagem: { label: 'Cinco perguntas da triagem', fn: l => `${firstName(l.name)}, para eu levar o seu caso à Dra. Valeska já organizado, me conta rapidinho:\n1) Em uma frase, o que você precisa resolver?\n2) Já existe processo em andamento? Se sim, você tem o número?\n3) Há filhos menores ou bens envolvidos?\n4) Existe algum prazo, audiência ou situação de risco acontecendo agora?\n5) Em qual cidade você está e qual o melhor horário para conversarmos?` },
  docs: { label: 'Lista de documentos', fn: l => `${firstName(l.name)}, para a análise da Dra. Valeska precisamos destes documentos: ${(DOCS_BY_CASE[l.caseType] || []).join('; ') || '[lista]'}. Pode mandar foto por aqui mesmo, desde que fique bem legível. Se tiver dificuldade em achar algum, é só me avisar que eu te ajudo.` },
  docsLembrete: { label: 'Lembrete de documentos', fn: l => { const falta = (DOCS_BY_CASE[l.caseType] || []).filter(x => !l.docs?.[x]); return `Oi, ${firstName(l.name)}! Já recebemos parte dos documentos. Falta só: ${falta.join('; ') || '[o que falta]'}. Precisa de ajuda para encontrar?`; } },
  consulta: { label: 'Confirmação de consulta', fn: l => `Olá, ${firstName(l.name)}! Passando para confirmar a sua consulta com a Dra. Valeska em [dia] às [hora], [local ou link]. Se precisar remarcar, é só avisar por aqui. Até lá!` },
  proposta: { label: 'Envio da proposta', fn: l => `${firstName(l.name)}, conforme conversamos, segue a proposta da Dra. Valeska para o seu caso, com o que está incluído, os valores e as formas de pagamento. Leia com calma e me diga se ficou alguma dúvida. Quando você decidir, é só avisar por aqui que enviamos o contrato para assinatura digital.` },
  followup: { label: 'Follow-up da proposta', fn: l => `Olá, ${firstName(l.name)}! Passando para saber se ficou alguma dúvida sobre a proposta. Sem pressa: quando você decidir, é só avisar. Seguimos à disposição.` },
  boasvindas: { label: 'Boas-vindas (contratou)', fn: l => `Seja bem-vinda, ${firstName(l.name)}! A partir de agora o seu caso está com a Dra. Valeska. Os próximos passos são: [passos]. Você será avisada a cada novidade e, mesmo sem novidade, a cada 15 dias enviaremos uma atualização. Pedimos apenas que não comente o caso nas redes sociais, pois o processo corre em segredo de justiça.` },
  quinzenal: { label: 'Atualização quinzenal', fn: l => `Oi, ${firstName(l.name)}! Passando para avisar que o seu caso está na fase de [fase]. [Novidade ou "sem novidade nesta quinzena, seguimos aguardando X"]. Assim que houver qualquer movimento, avisamos por aqui.` },
  parcela: { label: 'Lembrete de parcela', fn: l => `Olá, ${firstName(l.name)}! Passando para lembrar que a parcela de honorários vence em [data]. A chave Pix é [chave]. Se houver qualquer dificuldade, conte conosco para conversar.` },
  encerramento: { label: 'Encerramento do caso', fn: l => `${firstName(l.name)}, o seu caso foi concluído. Em resumo, [resultado em linguagem simples]. Os cuidados finais são: [cuidados]. Foi uma honra acompanhar você neste momento. O escritório continua à disposição sempre que precisar.` }
};

const LIGHT_PALETTE = {
  // Paleta clara neutra; o bordô fica concentrado na identidade do escritório.
  bordoPrincipal: '#7E0A25',
  bordoEscuro: '#111827',
  dourado: '#7E1B33',
  douradoClaro: '#7E0A25',
  fundoPagina: '#F3F4F6',
  fundoCartoes: '#FFFFFF',
  linhasBordas: '#E5E7EB',
  caixaTotal: '#F9F1F3',
  textoPrincipal: '#111827',
  textoApoio: '#6B7280',
  valoresReceber: '#059669',
  descontos: '#D97706'
};

const DARK_PALETTE = {
  // O menu mantém as cores oficiais; o restante da interface adapta para grafite.
  bordoPrincipal: '#7E0A25',
  bordoEscuro: '#F9FAFB',
  dourado: '#F5EEE9',
  douradoClaro: '#F5EEE9',
  fundoPagina: '#121820',
  fundoCartoes: '#1E293B',
  linhasBordas: '#334155',
  caixaTotal: '#2B2229',
  textoPrincipal: '#F9FAFB',
  textoApoio: '#9CA3AF',
  valoresReceber: '#34D399',
  descontos: '#F59E0B'
};

function readLocalValue(key: string, fallback: any) {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

const OFFICE_DB_NAME = 'valeska-monteiro-office-db';
const OFFICE_DB_STORE = 'app-state';
const OFFICE_DB_KEY = 'office-data-v1';

function openOfficeDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB não está disponível neste navegador.'));
      return;
    }
    const request = window.indexedDB.open(OFFICE_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(OFFICE_DB_STORE)) db.createObjectStore(OFFICE_DB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Não foi possível abrir o armazenamento local.'));
  });
}

async function loadSavedOfficeData(): Promise<any | null> {
  try {
    const db = await openOfficeDb();
    const result = await new Promise<any>((resolve, reject) => {
      const transaction = db.transaction(OFFICE_DB_STORE, 'readonly');
      const request = transaction.objectStore(OFFICE_DB_STORE).get(OFFICE_DB_KEY);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error || new Error('Não foi possível ler os dados locais.'));
      transaction.oncomplete = () => db.close();
      transaction.onerror = () => reject(transaction.error || new Error('Falha ao ler os dados locais.'));
    });
    if (result) return result;
  } catch (error) {
    console.warn('IndexedDB indisponível; tentando recuperar o backup local:', error);
  }
  return readLocalValue('vm-office-data-v1', null);
}

async function saveOfficeDataLocally(payload: any): Promise<'indexedDB' | 'localStorage'> {
  let indexedDbSaved = false;
  try {
    const db = await openOfficeDb();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(OFFICE_DB_STORE, 'readwrite');
      transaction.objectStore(OFFICE_DB_STORE).put(payload, OFFICE_DB_KEY);
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = () => reject(transaction.error || new Error('Não foi possível gravar os dados locais.'));
      transaction.onabort = () => reject(transaction.error || new Error('Gravação local cancelada.'));
    });
    indexedDbSaved = true;
  } catch (error) {
    console.warn('IndexedDB não conseguiu salvar; tentando localStorage:', error);
  }

  // Mantém uma cópia compatível com as versões anteriores. O IndexedDB é a cópia principal.
  try {
    window.localStorage.setItem('vm-office-data-v1', JSON.stringify(payload));
    return indexedDbSaved ? 'indexedDB' : 'localStorage';
  } catch (error) {
    if (indexedDbSaved) return 'indexedDB';
    throw error;
  }
}

// Guarda uma cópia local anterior à migração/antes de resolver conflitos,
// sem sobrescrever uma cópia de recuperação já existente.
async function saveRecoverySnapshotIfMissing(payload: any, key: string): Promise<void> {
  try {
    const db = await openOfficeDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OFFICE_DB_STORE, 'readwrite');
      const store = tx.objectStore(OFFICE_DB_STORE);
      const getRequest = store.get(key);
      getRequest.onsuccess = () => {
        if (getRequest.result === undefined) store.put(payload, key);
      };
      getRequest.onerror = () => reject(getRequest.error || new Error('Não foi possível verificar a cópia de recuperação.'));
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error || new Error('Não foi possível guardar a cópia de recuperação.'));
      tx.onabort = () => reject(tx.error || new Error('Cópia de recuperação cancelada.'));
    });
  } catch (error) {
    // Fallback simples: preserva um snapshot no localStorage com chave exclusiva.
    const existing = window.localStorage.getItem(key);
    if (!existing) window.localStorage.setItem(key, JSON.stringify(payload));
  }
}

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem('vm-sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const PALETTE = isDarkMode ? DARK_PALETTE : LIGHT_PALETTE;
  const fieldStyle = { backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas };

  useEffect(() => {
    try {
      window.localStorage.setItem('vm-sidebar-collapsed', isSidebarCollapsed ? 'true' : 'false');
    } catch {
      // A navegação continua funcional nesta sessão, mesmo sem persistência da preferência.
    }
  }, [isSidebarCollapsed]);

  const [isMobile, setIsMobile] = useState<boolean>(() => typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 767px)').matches : false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const on = () => { setIsMobile(mq.matches); if (!mq.matches) setMobileMenuOpen(false); };
    mq.addEventListener ? mq.addEventListener('change', on) : mq.addListener(on);
    return () => { mq.removeEventListener ? mq.removeEventListener('change', on) : mq.removeListener(on); };
  }, []);
  const compact = isSidebarCollapsed && !isMobile;
  const toggleSidebar = () => { if (isMobile) setMobileMenuOpen((o) => !o); else setIsSidebarCollapsed((current) => !current); };

  useEffect(() => {
    try {
      setIsDarkMode(window.localStorage.getItem('vm-theme') === 'dark');
    } catch (error) {
      // O sistema continua funcionando mesmo quando o navegador bloqueia localStorage.
    }
  }, []);

  const toggleTheme = () => {
    setIsDarkMode((current) => {
      const next = !current;
      try {
        window.localStorage.setItem('vm-theme', next ? 'dark' : 'light');
      } catch (error) {
        // A preferência vale durante esta sessão mesmo sem armazenamento local.
      }
      return next;
    });
  };

  // --- AUTENTICAÇÃO SUPABASE ---
  const [session, setSession] = useState<any>(null);
  const usuarioLembrado = (() => { try { return localStorage.getItem('vm-lembrar-usuario') || ''; } catch { return ''; } })();
  const [email, setEmail] = useState(usuarioLembrado);
  const [password, setPassword] = useState('');
  const [lembrarUsuario, setLembrarUsuario] = useState(!!usuarioLembrado);
  const [verSenha, setVerSenha] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [isResetMode, setIsResetMode] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAuth(true);
    setAuthError('');
    setAuthSuccess('');

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError('E-mail ou senha incorretos.');
    } else {
      // Só o e-mail é lembrado. A senha nunca é guardada pelo sistema.
      try { if (lembrarUsuario) localStorage.setItem('vm-lembrar-usuario', email.trim()); else localStorage.removeItem('vm-lembrar-usuario'); } catch { /* sem armazenamento */ }
    }
    setLoadingAuth(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setAuthError('Informe seu e-mail.');
      return;
    }

    setLoadingAuth(true);
    setAuthError('');
    setAuthSuccess('');

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });

    if (error) {
      setAuthError(error.message);
    } else {
      setAuthSuccess('Instruções enviadas para o seu e-mail!');
    }
    setLoadingAuth(false);
  };

  const handleLogout = async () => {
    try { ['vm-nav-tab', 'vm-nav-agenda', 'vm-nav-workspace', 'vm-fin-tab'].forEach(k => sessionStorage.removeItem(k)); } catch { /* sem armazenamento */ }
    await supabase.auth.signOut();
  };

  // --- CÓDIGO ORIGINAL INTACTO ---
  // Ao atualizar a página (F5), continua na mesma tela. O Dashboard só abre no primeiro acesso da sessão.
  const NAV_TABS = ['dashboard', 'processes', 'agenda', 'tasks', 'crm', 'leads', 'finances', 'documents', 'workspace', 'tutorial', 'settings'];
  const readNav = (key: string, fallback: string, allowed: string[]) => { try { const v = sessionStorage.getItem(key); return v && allowed.includes(v) ? v : fallback; } catch { return fallback; } };
  const [activeTab, setActiveTab] = useState(() => readNav('vm-nav-tab', 'dashboard', NAV_TABS));
  useEffect(() => { try { sessionStorage.setItem('vm-nav-tab', activeTab); } catch { /* sem armazenamento */ } }, [activeTab]);
  const [dashboardSearch, setDashboardSearch] = useState('');
  const [agendaSubTab, setAgendaSubTab] = useState(() => readNav('vm-nav-agenda', 'prazos', ['prazos', 'agenda', 'varredura']));
  useEffect(() => { try { sessionStorage.setItem('vm-nav-agenda', agendaSubTab); } catch { /* sem armazenamento */ } }, [agendaSubTab]);
  const [scanFilter, setScanFilter] = useState('pendentes');
  const [scanSearch, setScanSearch] = useState('');
  const [workspaceSubTab, setWorkspaceSubTab] = useState(() => readNav('vm-nav-workspace', 'calculadoras', ['calculadoras']));
  const [docSubTab, setDocSubTab] = useState(() => readNav('vm-nav-docs', 'modelos', ['modelos', 'arquivos']));
  useEffect(() => { try { sessionStorage.setItem('vm-nav-docs', docSubTab); } catch { /* sem armazenamento */ } }, [docSubTab]);
  useEffect(() => { try { sessionStorage.setItem('vm-nav-workspace', workspaceSubTab); } catch { /* sem armazenamento */ } }, [workspaceSubTab]);

  // Módulos novos: captação, financeiro, documentos, relatórios e configurações.
  const [isLeadFormOpen, setIsLeadFormOpen] = useState(false);
  const [leads, setLeads] = useState<any[]>(() => (readLocalValue('vm-leads', []) as any[]).map(normalizeLead));
  const [leadDraft, setLeadDraft] = useState({ name: '', phone: '', email: '', area: 'Família', source: 'Indicação', stage: 'Novo contato', estimatedValue: '', nextAction: '', notes: '', urgency: 'Verde', caseType: 'Divórcio', otherParty: '', nextActionDate: '', lostReason: '', originalMessage: '', city: '', existingProcess: '', childrenOrAssets: '', riskDetails: '', conflictStatus: 'Pendente de conferência', situation: 'Aguardando atendimento', responseAt: '' });
  const [financialEntries, setFinancialEntries] = useState<any[]>(() => readLocalValue('vm-financial-entries', []));
  const [financialDraft, setFinancialDraft] = useState({ title: '', kind: 'Receita', category: 'Honorários', client: '', amount: '', dueDate: '', status: 'Pendente' });
  const [documents, setDocuments] = useState<any[]>(() => readLocalValue('vm-documents', []));
  const [documentDraft, setDocumentDraft] = useState({ title: '', client: '', process: '', category: 'Contrato de honorários', fileName: '', dataUrl: '', size: 0 });
  const [officeSettings, setOfficeSettings] = useState<any>(() => readLocalValue('vm-office-settings', { officeName: 'Valeska Monteiro Advocacia', oab: 'OAB/ES 41.715', email: 'contato@valeskamonteiro.adv.br', phone: '(27) 99752-5314', address: 'Serra / ES', lgpdConsent: false, lgpdAcceptedAt: '' }));
  const team = teamOf(officeSettings);
  const feriadosCustom: any[] = Array.isArray(officeSettings?.feriados) ? officeSettings.feriados : [];
  const ufPadrao: string = officeSettings?.ufPadrao || 'ES';
  // Processo ligado a um prazo: pelo número; se não houver, pelo cliente quando ele tem um único processo.
  const processoDoPrazo = (d: any) => {
    const n = digitosOf(d?.process);
    if (n) { const p = processes.find((x: any) => digitosOf(x.number) === n); if (p) return p; }
    const mesmos = processes.filter((x: any) => String(x.client || '').trim().toLowerCase() === String(d?.client || '').trim().toLowerCase());
    return mesmos.length === 1 ? mesmos[0] : null;
  };
  const ctxDoPrazo = (d: any) => contextoDoProcesso(processoDoPrazo(d), ufPadrao);
  const [meChoice, setMeChoice] = useState<string>(() => { try { return localStorage.getItem('vm-me') || ''; } catch { return ''; } });
  const [dashView, setDashView] = useState<'meu' | 'escritorio'>('meu');
  const me = memberByEmail(team, session?.user?.email) || team.find(m => m.id === meChoice) || null;
  const chooseMe = (id: string) => { setMeChoice(id); try { localStorage.setItem('vm-me', id); } catch { /* sem armazenamento */ } };
  const [moduleNotice, setModuleNoticeRaw] = useState('');
  const [avisos, setAvisos] = useState<Aviso[]>(() => { try { const v = JSON.parse(localStorage.getItem('vm-avisos') || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } });
  const [avisoToast, setAvisoToast] = useState('');
  const addAviso = (texto: string, unico = false) => {
    setAvisos(prev => {
      const agora = Date.now();
      if (prev[0] && prev[0].texto === texto && agora - new Date(prev[0].em).getTime() < 60000) return prev;
      if (unico && prev.some(a => a.texto === texto && agora - new Date(a.em).getTime() < 6 * 3600000)) return prev;
      return [{ id: `av-${agora}`, texto, em: new Date(agora).toISOString(), lido: false }, ...prev].slice(0, 30);
    });
    setAvisoToast(texto);
  };
  const setModuleNotice = (texto: string) => { setModuleNoticeRaw(texto); if (texto) addAviso(texto); };
  useEffect(() => { try { localStorage.setItem('vm-avisos', JSON.stringify(avisos)); } catch {} }, [avisos]);
  useEffect(() => { if (!avisoToast) return; const t = window.setTimeout(() => setAvisoToast(''), 6000); return () => window.clearTimeout(t); }, [avisoToast]);

  // Parcelas e despesas pendentes vencidas passam sozinhas para "Atrasado".
  useEffect(() => {
    const t = todayISO();
    if (financialEntries.some((e: any) => e.status === 'Pendente' && e.dueDate && e.dueDate < t)) {
      setFinancialEntries(prev => prev.map((e: any) => (e.status === 'Pendente' && e.dueDate && e.dueDate < t) ? { ...e, status: 'Atrasado' } : e));
    }
  }, [financialEntries]);

  // Contatos: urgentes primeiro; encerrados por último.
  const sortedLeads = [...leads].sort((a: any, b: any) => {
    const closed = (x: any) => (x.stage === 'Perdido' || x.stage === 'Contratado') ? 1 : 0;
    const urg = (x: any) => ({ Vermelha: 0, Amarela: 1, Verde: 2 } as any)[x.urgency] ?? 2;
    return closed(a) - closed(b) || urg(a) - urg(b) || new Date(a.stageSince || a.createdAt).getTime() - new Date(b.stageSince || b.createdAt).getTime();
  });

  // Os registros são persistidos em conjunto na camada de persistência abaixo.
  
  // Dynamic Month State (Default: October 2026)
  const [currentDate, setCurrentDate] = useState(new Date());
  const [calendarView, setCalendarView] = useState('grid'); // 'grid' | 'list'

  // Modals & Creation States
  const [isNewProcessOpen, setIsNewProcessOpen] = useState(false);
  const [openProcessId, setOpenProcessId] = useState<string | null>(null);
  const [processSort, setProcessSort] = useState<'area' | 'movimentacao' | 'numero' | 'cliente'>(() => {
    try { const v = localStorage.getItem('vm-process-sort'); return (v === 'movimentacao' || v === 'numero' || v === 'cliente') ? v : 'area'; } catch { return 'area'; }
  });
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importList, setImportList] = useState<any[]>([]);
  const [importError, setImportError] = useState('');
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [isNewDeadlineOpen, setIsNewDeadlineOpen] = useState(false);
  const [isNewTemplateOpen, setIsNewTemplateOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Scanning simulation state
  const [isScanning, setIsScanning] = useState(false);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [catMenuOpen, setCatMenuOpen] = useState(false);

  // Selected Process for Financials

  // Mouse hover state for portal popover positioning
  const [hoveredDeadline, setHoveredDeadline] = useState(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });

  // Selected Deadline state for click-to-edit modal
  const [selectedDeadlineModal, setSelectedDeadlineModal] = useState(null);
  const [processedScanKeys, setProcessedScanKeys] = useState([]);
  // Histórico processual e rascunhos de comunicação: nunca enviam mensagens automaticamente.
  const [processMovements, setProcessMovements] = useState<any[]>([]);
  const [clientMessageDrafts, setClientMessageDrafts] = useState<any[]>([]);
  // --- MÓDULO DE TAREFAS DO ESCRITÓRIO ---
  const [taskDraft, setTaskDraft] = useState('');
  const [taskFilter, setTaskFilter] = useState('Todas');
  const [taskSearch, setTaskSearch] = useState('');
  const [selectedTaskModal, setSelectedTaskModal] = useState<any>(null);
  const [newCheckitemText, setNewCheckitemText] = useState('');
  const [newCommentText, setNewCommentText] = useState('');

  const [tasks, setTasks] = useState<any[]>([
    {
      id: 't1',
      title: 'Revisar publicação e definir providências',
      description: 'Conferir prazo e estratégia processual para réplica.',
      status: 'A fazer',
      priority: 'Alta',
      dueDate: '2026-10-30',
      createdBy: 'Dra. Valeska',
      assignee: 'Dra. Valeska',
      process: '5046388-53.2025.8.08.0048',
      estimatedTime: '2h',
      checklist: [
        { id: 'c1', text: 'Ler publicação no Diário', completed: true },
        { id: 'c2', text: 'Contatar cliente para validar fatos', completed: false }
      ],
      attachments: [],
      comments: [
        { id: 'cm1', author: 'Dra. Valeska', date: '2026-10-28 14:30', text: 'Aguardando documento complementar do cliente.' }
      ]
    },
    {
      id: 't2',
      title: 'Preparar documentos para audiência',
      description: 'Validar comprovantes e relatórios com o cliente.',
      status: 'Em andamento',
      priority: 'Média',
      dueDate: '2026-11-03',
      createdBy: 'Dra. Valeska',
      assignee: 'Dra. Valeska',
      process: '0001083-23.2026.5.17.0008',
      estimatedTime: '4h',
      checklist: [],
      attachments: [],
      comments: []
    },
    {
      id: 't3',
      title: 'Conferir cálculo de verbas',
      description: 'Revisar valores e descontos na planilha trabalhista.',
      status: 'Em revisão',
      priority: 'Alta',
      dueDate: '2026-11-05',
      createdBy: 'Dra. Valeska',
      assignee: 'Secretaria / Apoio',
      process: '0001478-18.2026.5.17.0007',
      estimatedTime: '1h 30m',
      checklist: [],
      attachments: [],
      comments: []
    }
  ]);

  // Form States
  const [newProcess, setNewProcess] = useState({
    number: '',
    client: '',
    action: '',
    court: '',
    value: '',
    honorarios: '',
    descontos: '',
    status: 'Em andamento',
    responsible: 'valeska',
    area: '',
    uf: '',
    comarca: ''
  });
  const [areaFilter, setAreaFilter] = useState<string>('Todas');

  const [newClient, setNewClient] = useState({
    name: '',
    type: 'Pessoa Física',
    document: '',
    phone: '',
    email: '',
    status: 'Ativo'
  });

  const [newDeadline, setNewDeadline] = useState({
    title: '',
    client: '',
    process: '',
    dueDate: todayISO(),
    dueTime: '17:00',
    type: 'FATAL',
    responsible: ''
  });

  const [newTemplate, setNewTemplate] = useState({
    category: 'Cível / JEC',
    title: '',
    description: '',
    content: ''
  });

  // Calculadoras Sub-tab State
  const [calcSubTab, setCalcSubTab] = useState('trabalhista');

  // Main Data States
  const [processes, setProcesses] = useState([
    {
      id: '1',
      number: '5046388-53.2025.8.08.0048',
      client: 'Valeska Monteiro (Patrono)',
      action: 'Ação de Indenização por Danos Morais',
      court: 'TJES - 4º JEC de Serra',
      value: 35000,
      honorarios: 10500,
      descontos: 500,
      status: 'Sentença Proferida'
    },
    {
      id: '2',
      number: '0001083-23.2026.5.17.0008',
      client: 'Isabela Ferreira Santos',
      action: 'Reclamação Trabalhista - Horas Extras e Citações',
      court: 'TRT17 - 5ª Vara de Vitória',
      value: 62400,
      honorarios: 18720,
      descontos: 1200,
      status: 'Aguardando Audiência'
    },
    {
      id: '3',
      number: '1000797-34.2026.8.13.0543',
      client: 'Jucimara Carvalho Barreto',
      action: 'Ação Monitória / Cumprimento de Sentença',
      court: 'TJMG - Eproc',
      value: 48900,
      honorarios: 14670,
      descontos: 800,
      status: 'Fase de Execução'
    },
    {
      id: '4',
      number: '0001478-18.2026.5.17.0007',
      client: 'Estevão dos Santos Pereira',
      action: 'Reclamatória Trabalhista UNA',
      court: 'TRT17 - 7ª Vara de Vitória',
      value: 85000,
      honorarios: 25500,
      descontos: 2000,
      status: 'Em andamento'
    }
  ]);

  const [clients, setClients] = useState([
    {
      id: '1',
      name: 'Mosaniel Martins da Cruz',
      type: 'Pessoa Física',
      document: '123.456.789-00',
      phone: '27998812233',
      email: 'mosaniel.cruz@email.com',
      status: 'Ativo'
    },
    {
      id: '2',
      name: 'Isabela Ferreira Santos',
      type: 'Pessoa Física',
      document: '987.654.321-11',
      phone: '27997724455',
      email: 'isabela.ferreira@email.com',
      status: 'Ativo'
    },
    {
      id: '3',
      name: 'Jucimara Carvalho Barreto',
      type: 'Pessoa Física',
      document: '456.789.123-22',
      phone: '31991128899',
      email: 'jucimara.barreto@email.com',
      status: 'Ativo'
    },
    {
      id: '4',
      name: 'Estevão dos Santos Pereira',
      type: 'Pessoa Física',
      document: '321.654.987-33',
      phone: '27995541122',
      email: 'estevao.pereira@email.com',
      status: 'Ativo'
    }
  ]);

  const [deadlines, setDeadlines] = useState([
    {
      id: '1',
      title: 'Manifestação sobre Sentença / Embargos',
      client: 'Mosaniel Martins da Cruz',
      process: '5046388-53.2025.8.08.0048',
      court: 'TJES - 4º JEC Serra',
      dueDate: '2026-10-28',
      dueTime: '23:59',
      type: 'FATAL',
      status: 'Em Andamento',
      completed: false
    },
    {
      id: '2',
      title: 'Audiência UNA Presencial TRT17',
      client: 'Estevão dos Santos Pereira',
      process: '0001478-18.2026.5.17.0007',
      court: 'TRT17 - 7ª Vara',
      dueDate: '2026-10-30',
      dueTime: '14:00',
      type: 'NORMAL',
      status: 'Em Andamento',
      completed: false
    },
    {
      id: '3',
      title: 'Pedido de Cumprimento de Sentença',
      client: 'Jucimara Carvalho Barreto',
      process: '1000797-34.2026.8.13.0543',
      court: 'TJMG Eproc',
      dueDate: '2026-11-03',
      dueTime: '18:00',
      type: 'FATAL',
      status: 'Pendente',
      completed: false
    }
  ]);

  const [scannedPush, setScannedPush] = useState([
    {
      id: 'p1',
      date: '2026-10-28',
      court: 'TJES - Diário Eletrônico',
      title: 'Intimação para Réplica',
      process: '5046388-53.2025.8.08.0048',
      snippet: 'Fica intimada a Dra. Valeska Monteiro para apresentar Réplica no prazo de 15 dias uteis...'
    },
    {
      id: 'p2',
      date: '2026-10-27',
      court: 'TRT17 - PJe Push',
      title: 'Designação de Audiência de Conciliação',
      process: '0001083-23.2026.5.17.0008',
      snippet: 'Audiência conciliatória designada para o dia 12/11/2026 às 14:00h...'
    }
  ]);

  const [templates, setTemplates] = useState<any[]>(() => mergeDefaultTemplates([
    {
      id: '1',
      category: 'Cível / JEC',
      title: 'Embargos de Declaração contra Sentença',
      description: 'Peça para sanar omissão, contradição ou obscuridade em sentença com pedido de efeito modificativo.',
      content: `EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DE DIREITO DO JUIZADO ESPECIAL CÍVEL DA COMARCA DE SERRA/ES\n\nProcesso nº: [NÚMERO DO PROCESSO]\n\n[NOME DO CLIENTE], já qualificado(a) nos autos da AÇÃO DE INDENIZAÇÃO, por sua advogada infra-assinada, Dra. Valeska Monteiro, vem, respeitosamente, opor:\n\nEMBARGOS DE DECLARAÇÃO\n\ncom fulcro no art. 1.022 do CPC, em face da r. sentença de fls., pelos fatos e fundamentos a seguir expostos:\n\nI. DA TEMPESTIVIDADE\nA intimação ocorreu em [DATA], encontrando-se tempestiva a presente manifestação.\n\nII. DA OMISSÃO / CONTRADIÇÃO\nA r. sentença embargada incorreu em omissão ao não apreciar o pedido referente a [DESCREVER].\n\nANTE O EXPOSTO, requer o acolhimento destes embargos para sanar o vício apontado.\n\nTermos em que pede deferimento.\nSerra/ES, [DATA].\n\nVALESKA MONTEIRO\nOAB/ES`
    },
    {
      id: '2',
      category: 'Cível / Execução',
      title: 'Requerimento de Cumprimento de Sentença',
      description: 'Petição inicial de cumprimento definitivo de sentença com memória discriminada de cálculo.',
      content: `EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DE DIREITO DA VARA CÍVEL DA COMARCA DE SERRA/ES\n\nProcesso nº: [NÚMERO DO PROCESSO]\n\n[NOME DO CLIENTE], por sua advogada Dra. Valeska Monteiro, vem requerer o CUMPRIMENTO DEFINITIVO DE SENTENÇA em face de [EXECUTADO], para satisfação do crédito no valor de R$ [VALOR], conforme memória demonstrativa de cálculo anexa.\n\nRequer a intimação do executado para pagamento no prazo de 15 dias, sob pena de multa do art. 523 do CPC.`
    },
    {
      id: '3',
      category: 'Trabalhista',
      title: 'Manifestação sobre Citação / Redesignação',
      description: 'Petição padrão informando andamento de citação e requerendo prosseguimento em audiência.',
      content: `EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DA VARA DO TRABALHO DE VITÓRIA/ES\n\nProcesso nº: [NÚMERO DO PROCESSO]\n\n[NOME DO CLIENTE], por sua advogada Dra. Valeska Monteiro, vem respeitosamente requerer a juntada do comprovante de notificação e o regular prosseguimento do feito.`
    }
  ]));

  const [selectedTemplate, setSelectedTemplate] = useState(templates[0]);

  // --- PERSISTÊNCIA COMPARTILHADA DO ESCRITÓRIO ---
  // O IndexedDB mantém uma cópia local. A fonte compartilhada das duas administradoras
  // passa a ser public.office_workspace_state, acessada por meio de office_workspace_members.
  // A tabela antiga office_app_state é preservada e não recebe novas gravações por este código.
  const [dataHydrated, setDataHydrated] = useState(false);
  // --- AVISO DE PROCESSO PARADO: 30 dias sem movimentação/diligência ---
  const [inactivityTick, setInactivityTick] = useState(Date.now());
  const [inactivityOpen, setInactivityOpen] = useState(true);
  const [movCheck, setMovCheck] = useState<any>({ running: false, error: '', datajudErro: '', gmailErro: '' });
  const movCheckRunningRef = useRef(false);
  useEffect(() => {
    const t = window.setInterval(() => setInactivityTick(Date.now()), 30 * 60 * 1000);
    return () => window.clearInterval(t);
  }, []);
  // Processo sem data de início da contagem recebe a data de hoje (evita avisos em massa no primeiro dia).
  useEffect(() => {
    if (!dataHydrated) return;
    if (!processes.some((p: any) => !p.monitorSince)) return;
    const d = new Date();
    const hojeISO = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setProcesses((prev: any[]) => prev.map((p) => p.monitorSince ? p : { ...p, monitorSince: hojeISO }));
  }, [dataHydrated, processes]);
  const [sharedOfficeId, setSharedOfficeId] = useState<string | null>(null);
  const [cloudState, setCloudState] = useState<'local' | 'conectando' | 'ok' | 'salvando' | 'erro' | 'conflito' | 'semvinculo'>('local');
  const [persistenceStatus, setPersistenceStatus] = useState('Carregando dados...');
  useEffect(() => {
    if (cloudState === 'conflito') addAviso('Outra advogada salvou primeiro. Confira as alterações antes de continuar.', true);
    else if (cloudState === 'erro') addAviso('Sem conexão com a nuvem. Suas alterações ficaram salvas neste aparelho.', true);
    else if (cloudState === 'semvinculo') addAviso('Esta conta não está vinculada ao escritório.', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudState]);
  const [lastSavedAt, setLastSavedAt] = useState('');
  const localSnapshotRef = useRef<any | null>(null);
  const cloudVersionRef = useRef<string | null>(null);
  const skipNextCloudSaveRef = useRef(false);
  const pendingCloudChangesRef = useRef(false);

  const applyPersistedOfficeData = (saved: any) => {
    if (!saved || typeof saved !== 'object') return;
    if (Array.isArray(saved.processes)) setProcesses(saved.processes);
    if (Array.isArray(saved.clients)) setClients(saved.clients);
    if (Array.isArray(saved.deadlines)) setDeadlines(saved.deadlines);
    if (Array.isArray(saved.scannedPush)) setScannedPush(saved.scannedPush);
    if (Array.isArray(saved.processedScanKeys)) setProcessedScanKeys(saved.processedScanKeys);
    if (Array.isArray(saved.processMovements)) setProcessMovements(saved.processMovements);
    if (Array.isArray(saved.clientMessageDrafts)) setClientMessageDrafts(saved.clientMessageDrafts);
    if (Array.isArray(saved.templates)) {
      const merged = mergeDefaultTemplates(saved.templates);
      setTemplates(merged);
      setSelectedTemplate(merged[0] || null);
    }
    if (Array.isArray(saved.tasks)) setTasks(saved.tasks);
    if (Array.isArray(saved.leads)) setLeads(saved.leads.map(normalizeLead));
    if (Array.isArray(saved.financialEntries)) setFinancialEntries(saved.financialEntries);
    if (Array.isArray(saved.documents)) setDocuments(saved.documents);
    if (saved.officeSettings && typeof saved.officeSettings === 'object') setOfficeSettings(saved.officeSettings);
    if (saved.savedAt) setLastSavedAt(saved.savedAt);
  };

  // Primeiro recupera o estado local. Antes de substituí-lo pelos dados compartilhados,
  // conserva uma cópia de recuperação por usuário, sem apagar o conteúdo anterior.
  useEffect(() => {
    let active = true;
    const hydrateLocal = async () => {
      try {
        const saved = await loadSavedOfficeData();
        if (!active) return;
        if (saved) {
          localSnapshotRef.current = saved;
          applyPersistedOfficeData(saved);
        }
        setPersistenceStatus('Dados locais carregados; conectando ao escritório...');
      } catch (error) {
        console.error('Não foi possível carregar os dados locais:', error);
        if (active) setPersistenceStatus('Falha ao carregar dados locais');
      } finally {
        if (active) setDataHydrated(true);
      }
    };
    void hydrateLocal();
    return () => { active = false; };
  }, []);

  const buildOfficePayload = () => ({
    version: 1,
    savedAt: new Date().toISOString(),
    processes,
    clients,
    deadlines,
    scannedPush,
    processedScanKeys,
    processMovements,
    clientMessageDrafts,
    templates,
    tasks,
    leads,
    financialEntries,
    documents,
    officeSettings
  });

  // Salvamento local automático como cópia de contingência neste navegador.
  useEffect(() => {
    if (!dataHydrated) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      const payload = buildOfficePayload();
      try {
        await saveOfficeDataLocally(payload);
        if (!active) return;
        if (!session?.user?.id || !sharedOfficeId) {
          setPersistenceStatus('Salvo neste dispositivo · aguardando conexão do escritório');
        }
      } catch (error) {
        console.error('Falha no salvamento local:', error);
        if (active) setPersistenceStatus('Erro ao salvar localmente — não feche o aplicativo');
      }
    }, 150);
    return () => { active = false; window.clearTimeout(timer); };
  }, [dataHydrated, processes, clients, deadlines, scannedPush, processedScanKeys, processMovements, clientMessageDrafts, templates, tasks, leads, financialEntries, documents, officeSettings, session?.user?.id, sharedOfficeId]);

  // Depois do login, localiza o escritório ao qual a usuária pertence e carrega a base comum.
  useEffect(() => {
    const userId = session?.user?.id;
    if (!dataHydrated || !userId) return;
    let active = true;
    const hydrateSharedOffice = async () => {
      setPersistenceStatus('Verificando acesso ao escritório...');
      setCloudState('conectando');
      try {
        const { data: membership, error: membershipError } = await supabase
          .from('office_workspace_members')
          .select('office_id, role')
          .eq('user_id', userId)
          .maybeSingle();
        if (membershipError) throw membershipError;
        if (!membership?.office_id) {
          if (active) { setPersistenceStatus('Esta conta ainda não está vinculada ao escritório'); setCloudState('semvinculo'); }
          return;
        }

        const { data: sharedState, error: sharedError } = await supabase
          .from('office_workspace_state')
          .select('payload, saved_at')
          .eq('office_id', membership.office_id)
          .maybeSingle();
        if (sharedError) throw sharedError;
        if (!sharedState?.payload) {
          throw new Error('O espaço compartilhado foi encontrado, mas ainda não contém dados. Os dados locais foram preservados.');
        }
        if (!active) return;

        // Preserva o conteúdo local desta instalação antes de carregar a cópia oficial compartilhada.
        if (localSnapshotRef.current) {
          await saveRecoverySnapshotIfMissing(
            localSnapshotRef.current,
            `vm-pre-shared-backup-${userId}`
          );
        }

        const parsed = typeof sharedState.payload === 'string'
          ? JSON.parse(sharedState.payload)
          : sharedState.payload;
        cloudVersionRef.current = sharedState.saved_at;
        skipNextCloudSaveRef.current = true;
        applyPersistedOfficeData(parsed);
        setSharedOfficeId(membership.office_id);
        if (sharedState.saved_at) setLastSavedAt(sharedState.saved_at);
        setPersistenceStatus('Escritório compartilhado conectado');
        setCloudState('ok');
      } catch (error) {
        console.error('Não foi possível conectar ao escritório compartilhado:', error);
        if (active) { setPersistenceStatus('Falha na conexão compartilhada — dados locais preservados'); setCloudState('erro'); }
      }
    };
    void hydrateSharedOffice();
    return () => { active = false; };
  }, [dataHydrated, session?.user?.id]);

  // Salva o conjunto compartilhado com controle de versão. Se a outra administradora
  // gravar primeiro, não sobrescreve silenciosamente a alteração dela: preserva uma cópia
  // local da alteração pendente e carrega a versão mais recente da nuvem.
  useEffect(() => {
    if (!dataHydrated || !session?.user?.id || !sharedOfficeId) return;
    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }
    let active = true;
    pendingCloudChangesRef.current = true;
    const timer = window.setTimeout(async () => {
      const payload = buildOfficePayload();
      const expectedVersion = cloudVersionRef.current;
      setCloudState('salvando');
      try {
        if (!expectedVersion) throw new Error('Versão da nuvem não identificada; atualização bloqueada para evitar sobrescrever dados.');
        const { data: updated, error } = await supabase
          .from('office_workspace_state')
          .update({ payload, saved_at: payload.savedAt })
          .eq('office_id', sharedOfficeId)
          .eq('saved_at', expectedVersion)
          .select('saved_at')
          .maybeSingle();
        if (error) throw error;
        if (!updated?.saved_at) {
          const { data: latest, error: latestError } = await supabase
            .from('office_workspace_state')
            .select('payload, saved_at')
            .eq('office_id', sharedOfficeId)
            .maybeSingle();
          if (latestError) throw latestError;
          if (latest?.payload) {
            await saveRecoverySnapshotIfMissing(
              payload,
              `vm-conflict-backup-${session.user.id}-${payload.savedAt.replace(/[^0-9]/g, '')}`
            );
            cloudVersionRef.current = latest.saved_at;
            skipNextCloudSaveRef.current = true;
            applyPersistedOfficeData(typeof latest.payload === 'string' ? JSON.parse(latest.payload) : latest.payload);
            setLastSavedAt(latest.saved_at);
            setPersistenceStatus('Outra administradora salvou primeiro. Sua alteração foi preservada nesta instalação; confira antes de reaplicá-la.');
            setCloudState('conflito');
          } else {
            throw new Error('Não foi possível recuperar a versão atual do escritório.');
          }
          return;
        }
        if (!active) return;
        cloudVersionRef.current = updated.saved_at;
        setLastSavedAt(updated.saved_at);
        setPersistenceStatus('Salvo na nuvem');
        setCloudState('ok');
      } catch (error) {
        console.error('Falha ao salvar no escritório compartilhado:', error);
        if (active) { setPersistenceStatus('Falha ao salvar na nuvem compartilhada — alterações locais preservadas'); setCloudState('erro'); }
      } finally {
        pendingCloudChangesRef.current = false;
      }
    }, 700);
    return () => { active = false; window.clearTimeout(timer); };
  }, [dataHydrated, session?.user?.id, sharedOfficeId, processes, clients, deadlines, scannedPush, processedScanKeys, processMovements, clientMessageDrafts, templates, tasks, leads, financialEntries, documents, officeSettings]);

  // Atualiza a tela quando a outra administradora salvar alterações. A consulta é somente leitura;
  // não substitui mudanças locais que ainda estejam aguardando sincronização.
  useEffect(() => {
    if (!sharedOfficeId) return;
    let active = true;
    const refreshSharedData = async () => {
      if (pendingCloudChangesRef.current) return;
      try {
        const { data, error } = await supabase
          .from('office_workspace_state')
          .select('payload, saved_at')
          .eq('office_id', sharedOfficeId)
          .maybeSingle();
        if (error) throw error;
        if (!active || !data?.payload || !data.saved_at) return;
        if (data.saved_at !== cloudVersionRef.current && !pendingCloudChangesRef.current) {
          const parsed = typeof data.payload === 'string' ? JSON.parse(data.payload) : data.payload;
          cloudVersionRef.current = data.saved_at;
          skipNextCloudSaveRef.current = true;
          applyPersistedOfficeData(parsed);
          setLastSavedAt(data.saved_at);
          setPersistenceStatus('Dados atualizados com alterações do escritório'); setCloudState('ok');
        }
      } catch (error) {
        console.warn('Não foi possível verificar atualizações do escritório:', error);
      }
    };
    const interval = window.setInterval(refreshSharedData, 30000);
    window.addEventListener('focus', refreshSharedData);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshSharedData);
    };
  }, [sharedOfficeId]);

  // Financial selected process object

  // Abre exatamente o item da notificação: o processo daquela pessoa, a tarefa ou a conta do cliente.
  const abrirProcessoDe = (numero?: string, cliente?: string) => {
    const proc = processes.find((p: any) => numero && digitosOf(p.number) === digitosOf(numero)) || processes.find((p: any) => cliente && mesmoNome(p.client, cliente));
    if (!proc) return false;
    setAreaFilter('Todas');
    setActiveTab('processes');
    setOpenProcessId(proc.id);
    window.setTimeout(() => document.getElementById(`proc-${proc.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
    return true;
  };
  const abrirDaNotificacao = (alvo: Alvo) => {
    setModuleNoticeRaw('');
    if (alvo.tipo === 'processo' && abrirProcessoDe(alvo.processo, alvo.cliente)) return;
    if (alvo.tipo === 'tarefa') {
      const t = tasks.find((x: any) => x.id === alvo.id);
      if (t) { setActiveTab('tasks'); setSelectedTaskModal({ ...t }); return; }
    }
    if (alvo.tipo === 'cobranca' && alvo.cliente) { setClientFinance({ name: alvo.cliente }); return; }
    if (alvo.tipo === 'processo' && alvo.id) {
      const d = (deadlines as any[]).find((x: any) => x.id === alvo.id);
      if (d) { setActiveTab('agenda'); setAgendaSubTab('prazos'); setSelectedDeadlineModal({ ...d } as any); return; }
    }
    setActiveTab(alvo.tab);
    if (alvo.tab === 'agenda') setAgendaSubTab('prazos');
  };

  // Handlers
  const handleAddProcess = (e) => {
    e.preventDefault();
    if (!newProcess.number || !newProcess.client) return;
    const item = {
      id: Date.now().toString(),
      ...newProcess,
      area: newProcess.area || processArea(newProcess),
      client: fixCase(newProcess.client),
      action: fixCase(newProcess.action),
      value: Number(newProcess.value || 0),
      honorarios: Number(newProcess.honorarios || 0),
      descontos: Number(newProcess.descontos || 0)
    };
    setProcesses(prev => [item, ...prev]);
    if (garantirCliente(item.client)) setPersistenceStatus(`Cliente ${item.client} cadastrado em Clientes. Complete telefone e CPF quando puder.`);
    setNewProcess({ number: '', client: '', action: '', court: '', value: '', honorarios: '', descontos: '', status: 'Em andamento', responsible: me?.id || 'valeska', area: '', uf: '', comarca: '' });
    setIsNewProcessOpen(false);
  };

  const handleAddClient = (e) => {
    e.preventDefault();
    if (!newClient.name) return;
    const item = { id: Date.now().toString(), ...newClient, name: fixCase(newClient.name) };
    setClients(prev => [item, ...prev]);
    setNewClient({ name: '', type: 'Pessoa Física', document: '', phone: '', email: '', status: 'Ativo' });
    setIsNewClientOpen(false);
  };

  const handleAddDeadline = (e) => {
    e.preventDefault();
    if (!newDeadline.title) return;
    const item = { id: Date.now().toString(), ...newDeadline, title: fixCase(newDeadline.title), client: fixCase(newDeadline.client), completed: false, status: 'Em Andamento' };
    setDeadlines(prev => [item, ...prev]);
    setNewDeadline({ title: '', client: '', process: '', dueDate: todayISO(), dueTime: '17:00', type: 'FATAL', responsible: '' });
    setIsNewDeadlineOpen(false);
  };

  const handleMouseEnterItem = (e, item) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHoverPos({
      x: Math.min(Math.max(rect.left - 40, 10), window.innerWidth - 340),
      y: rect.top < 240 ? rect.bottom + 8 : rect.top - 225
    });
    setHoveredDeadline(item);
  };

  const handleMouseLeaveItem = () => {
    setHoveredDeadline(null);
  };

  const handleAddTemplate = (e) => {
    e.preventDefault();
    if (!newTemplate.title) return;
    if (editingItem?.type === 'template') {
      const updated = { ...editingItem.data, ...newTemplate };
      setTemplates(prev => prev.map(t => t.id === updated.id ? updated : t));
      setSelectedTemplate(updated);
      setEditingItem(null);
    } else {
      const item = { id: Date.now().toString(), ...newTemplate };
      setTemplates(prev => [item, ...prev]);
      setSelectedTemplate(item);
    }
    setNewTemplate({ category: 'Cível / JEC', title: '', description: '', content: '' });
    setIsNewTemplateOpen(false);
  };

  // ---- Ligações entre cadastros: os vínculos são feitos pelo NOME do cliente e pelo NÚMERO do processo. ----
  const nomeKey = (v: any) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const mesmoNome = (a: any, b: any) => nomeKey(a) !== '' && nomeKey(a) === nomeKey(b);
  const mesmoNumero = (a: any, b: any) => onlyDigits(a) !== '' && onlyDigits(a) === onlyDigits(b);
  // Troca o nome do cliente em tudo que está ligado a ele.
  const renomearClienteEmTudo = (de: string, para: string) => {
    if (!de || !para || de === para) return;
    const troca = (lista: any[], campo = 'client') => lista.map((x: any) => (mesmoNome(x?.[campo], de) ? { ...x, [campo]: para } : x));
    setProcesses((p: any[]) => troca(p));
    setDeadlines((p: any[]) => troca(p));
    setFinancialEntries((p: any[]) => troca(p));
    setDocuments((p: any[]) => troca(p));
    setProcessMovements((p: any[]) => troca(p));
    setClientMessageDrafts((p: any[]) => (Array.isArray(p) ? troca(p) : p));
  };
  // Troca o número do processo em tudo que está ligado a ele.
  const renumerarProcessoEmTudo = (de: string, para: string) => {
    if (!de || !para || de === para) return;
    const troca = (lista: any[], campo = 'process') => (Array.isArray(lista) ? lista.map((x: any) => (mesmoNumero(x?.[campo], de) ? { ...x, [campo]: para } : x)) : lista);
    setDeadlines((p: any[]) => troca(p));
    setTasks((p: any[]) => troca(p));
    setFinancialEntries((p: any[]) => troca(p));
    setDocuments((p: any[]) => troca(p));
    setProcessMovements((p: any[]) => troca(p));
    setClientMessageDrafts((p: any[]) => troca(p));
    setScannedPush((p: any[]) => troca(p));
  };
  // Garante que o cliente de um processo esteja em Clientes (só o nome; o resto ela completa depois).
  const garantirCliente = (nome: string) => {
    const n = String(nome || '').trim();
    if (!n || /^cliente a vincular$/i.test(n)) return false;
    if (clients.some((c: any) => mesmoNome(c.name, n))) return false;
    setClients((prev: any[]) => (prev.some((c: any) => mesmoNome(c.name, n)) ? prev : [{ id: `cli-${Date.now()}`, name: n, type: 'Pessoa Física', document: '', phone: '', email: '', status: 'Ativo' }, ...prev]));
    return true;
  };
  const resumoVinculosCliente = (nome: string) => {
    const proc = processes.filter((p: any) => mesmoNome(p.client, nome)).length;
    const prz = deadlines.filter((p: any) => mesmoNome(p.client, nome)).length;
    const fin = financialEntries.filter((p: any) => mesmoNome(p.client, nome)).length;
    return { proc, prz, fin, total: proc + prz + fin };
  };
  // Abre o Claude em outra aba. Com texto, a conversa já começa com a pergunta escrita.
  // O nome do cliente NÃO vai no texto: ela decide o que acrescentar antes de enviar.
  const abrirClaude = (texto?: string) => {
    const url = texto ? `https://claude.ai/new?q=${encodeURIComponent(texto)}` : 'https://claude.ai/new';
    window.open(url, '_blank', 'noopener,noreferrer');
  };
  const duvidaSobreProcesso = (proc: any) => {
    const prazos = deadlines.filter((d: any) => mesmoNumero(d.process, proc.number) && !d.completed && d.status !== 'Finalizado' && d.dueDate).sort((a: any, b: any) => String(a.dueDate).localeCompare(String(b.dueDate)));
    const prox = prazos[0];
    const linhas = [
      'Tenho uma dúvida sobre um processo do meu escritório.',
      `Processo: ${proc.number}`,
      proc.action ? `Ação: ${proc.action}` : '',
      proc.court ? `Órgão: ${proc.court}` : '',
      proc.status ? `Situação: ${proc.status}` : '',
      prox ? `Próximo prazo: ${prox.title || 'prazo'} em ${String(prox.dueDate).slice(8, 10)}/${String(prox.dueDate).slice(5, 7)}/${String(prox.dueDate).slice(0, 4)}` : '',
      '',
      'Minha dúvida: '
    ].filter((l, k, arr) => l !== '' || k === arr.length - 2);
    abrirClaude(linhas.join('\n'));
  };

  const resumoVinculosProcesso = (numero: string) => {
    const prz = deadlines.filter((p: any) => mesmoNumero(p.process, numero)).length;
    const tar = tasks.filter((p: any) => mesmoNumero(p.process, numero)).length;
    const fin = financialEntries.filter((p: any) => mesmoNumero(p.process, numero)).length;
    const doc = documents.filter((p: any) => mesmoNumero(p.process, numero)).length;
    return { prz, tar, fin, doc, total: prz + tar + fin + doc };
  };

  const saveEditedItem = () => {
    if (!editingItem) return;
    const { type, data } = editingItem;
    if (type === 'process') {
      const updated = { ...data, client: fixCase(data.client), action: fixCase(data.action), value: Number(data.value || 0), honorarios: Number(data.honorarios || 0), descontos: Number(data.descontos || 0) };
      const antigo = processes.find((p: any) => p.id === updated.id);
      setProcesses(prev => prev.map(item => item.id === updated.id ? updated : item));
      if (antigo && antigo.number !== updated.number) renumerarProcessoEmTudo(antigo.number, updated.number);
      if (garantirCliente(updated.client)) setPersistenceStatus(`Cliente ${updated.client} cadastrado em Clientes. Complete telefone e CPF quando puder.`);
    } else if (type === 'client') {
      const novoNome = fixCase(data.name);
      const antigo = clients.find((c: any) => c.id === data.id);
      setClients(prev => prev.map(item => item.id === data.id ? { ...data, name: novoNome } : item));
      if (antigo && antigo.name !== novoNome) renomearClienteEmTudo(antigo.name, novoNome);
    }
    setEditingItem(null);
  };

  // --- MÉTODOS DE MANIPULAÇÃO DE TAREFAS ---
  const addTask = (e?: any) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const title = String(taskDraft || '').trim();
    if (!title) {
      window.alert('Digite o nome da tarefa antes de criar.');
      return;
    }
    const newTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title,
      description: '',
      status: 'A fazer',
      priority: 'Média',
      dueDate: '',
      createdBy: me?.name || 'Dra. Valeska',
      assignee: me?.name || 'Dra. Valeska',
      process: '',
      estimatedTime: '',
      checklist: [],
      attachments: [],
      comments: []
    };
    setTasks(prev => [newTask, ...prev]);
    setTaskDraft('');
  };

  const moveTask = (taskId: string, status: string) => {
    setTasks(prev => prev.map(task => task.id === taskId ? { ...task, status } : task));
    if (selectedTaskModal && selectedTaskModal.id === taskId) {
      setSelectedTaskModal((prev: any) => ({ ...prev, status }));
    }
  };

  const saveSelectedTaskModal = () => {
    if (!selectedTaskModal) return;
    setTasks(prev => prev.map(t => t.id === selectedTaskModal.id ? selectedTaskModal : t));
    setSelectedTaskModal(null);
  };

  const addCheckitemToTaskModal = () => {
    if (!newCheckitemText.trim() || !selectedTaskModal) return;
    const item = { id: `item-${Date.now()}`, text: newCheckitemText.trim(), completed: false };
    const updatedChecklist = [...(selectedTaskModal.checklist || []), item];
    const updated = { ...selectedTaskModal, checklist: updatedChecklist };
    setSelectedTaskModal(updated);
    setTasks(prev => prev.map(t => t.id === updated.id ? updated : t));
    setNewCheckitemText('');
  };

  const toggleCheckitemTaskModal = (itemId: string) => {
    if (!selectedTaskModal) return;
    const updatedChecklist = (selectedTaskModal.checklist || []).map((c: any) =>
      c.id === itemId ? { ...c, completed: !c.completed } : c
    );
    const updated = { ...selectedTaskModal, checklist: updatedChecklist };
    setSelectedTaskModal(updated);
    setTasks(prev => prev.map(t => t.id === updated.id ? updated : t));
  };

  const removeCheckitemTaskModal = (itemId: string) => {
    if (!selectedTaskModal) return;
    const updatedChecklist = (selectedTaskModal.checklist || []).filter((c: any) => c.id !== itemId);
    const updated = { ...selectedTaskModal, checklist: updatedChecklist };
    setSelectedTaskModal(updated);
    setTasks(prev => prev.map(t => t.id === updated.id ? updated : t));
  };

  const addCommentToTaskModal = () => {
    if (!newCommentText.trim() || !selectedTaskModal) return;
    const now = new Date();
    const comment = {
      id: `cm-${Date.now()}`,
      author: 'Dra. Valeska',
      date: `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
      text: newCommentText.trim()
    };
    const updatedComments = [...(selectedTaskModal.comments || []), comment];
    const updated = { ...selectedTaskModal, comments: updatedComments };
    setSelectedTaskModal(updated);
    setTasks(prev => prev.map(t => t.id === updated.id ? updated : t));
    setNewCommentText('');
  };

  const handleTaskAttachmentFile = (file: File | undefined) => {
    if (!file || !selectedTaskModal) return;
    if (file.size > 1024 * 1024) {
      window.alert('Para manter o armazenamento estável, escolha um arquivo de até 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const attachment = {
        id: `att-${Date.now()}`,
        fileName: file.name,
        size: file.size,
        dataUrl: String(reader.result || '')
      };
      const updatedAttachments = [...(selectedTaskModal.attachments || []), attachment];
      const updated = { ...selectedTaskModal, attachments: updatedAttachments };
      setSelectedTaskModal(updated);
      setTasks(prev => prev.map(t => t.id === updated.id ? updated : t));
    };
    reader.readAsDataURL(file);
  };

  const handleAddLead = (e) => {
    e.preventDefault();
    if (!leadDraft.name.trim()) { window.alert('Informe o nome do potencial cliente.'); return; }
    if (!leadDraft.nextAction.trim() || !leadDraft.nextActionDate) { window.alert('Todo contato precisa ter uma próxima ação e uma data.'); return; }
    const norm = (v: any) => String(v || '').trim().toLowerCase();
    const op = norm(leadDraft.otherParty);
    const known = [...leads.map((l: any) => l.name), ...clients.map((c: any) => c.name)];
    if (op && known.some(n => norm(n) === op) && !window.confirm('Atenção: a outra parte já consta como contato ou cliente do escritório (possível conflito de interesses). Continuar o cadastro?')) return;
    if (leads.some((l: any) => norm(l.otherParty) && norm(l.otherParty) === norm(leadDraft.name)) && !window.confirm('Atenção: este nome já aparece como outra parte em outro contato (possível conflito de interesses). Continuar o cadastro?')) return;
    const nowIso = new Date().toISOString();
    const item = { ...leadDraft, name: fixCase(leadDraft.name), id: `lead-${Date.now()}`, estimatedValue: Number(leadDraft.estimatedValue || 0), createdAt: nowIso, stageSince: nowIso, docs: {}, responseAt: nowIso };
    setLeads(prev => [item, ...prev]);
    setIsLeadFormOpen(false);
    setLeadDraft({ name: '', phone: '', email: '', area: 'Família', source: 'Indicação', stage: 'Novo contato', estimatedValue: '', nextAction: '', notes: '', urgency: 'Verde', caseType: 'Divórcio', otherParty: '', nextActionDate: '', lostReason: '', originalMessage: '', city: '', existingProcess: '', childrenOrAssets: '', riskDetails: '', conflictStatus: 'Pendente de conferência', situation: 'Aguardando atendimento', responseAt: '' });
    setModuleNotice('Lead cadastrado no funil.');
  };

  const changeLeadStage = (id: string, stage: string) => {
    let reason = '';
    if (stage === 'Perdido') {
      const r = window.prompt('Motivo da perda (obrigatório):\n' + LOST_REASONS.join(' | '), 'Sem retorno');
      if (r === null || !r.trim()) return;
      reason = r.trim();
    }
    setLeads(prev => prev.map((x: any) => x.id === id ? { ...x, stage, stageSince: new Date().toISOString(), lostReason: reason || x.lostReason || '' } : x));
  };

  const toggleLeadDoc = (id: string, item: string) => {
    setLeads(prev => prev.map((x: any) => x.id === id ? { ...x, docs: { ...(x.docs || {}), [item]: !x.docs?.[item] } } : x));
  };

  const [clientFinance, setClientFinance] = useState<null | { name: string; phone?: string }>(null);
  const [composer, setComposer] = useState<null | { name: string; phone: string; subtitle?: string; options: MsgOption[] }>(null);
  const openLeadComposer = (lead: any) => {
    setComposer({
      name: lead.name, phone: lead.phone || '', subtitle: `${lead.caseType || lead.area || 'Contato'} · ${lead.stage}`,
      options: Object.entries(LEAD_MESSAGES).map(([key, m]) => ({ key, label: m.label, text: m.fn(lead) }))
    });
  };
  const openClientComposer = (cli: any) => {
    const nome = String(cli.name || '').trim();
    const primeiro = firstName(nome);
    const procs = (processes || []).filter((p: any) => String(p.client || '').trim().toLowerCase() === nome.toLowerCase());
    const fake = { name: nome, caseType: '', docs: {} };
    const keys = ['consulta', 'boasvindas', 'quinzenal', 'parcela', 'encerramento'];
    const options: MsgOption[] = [
      ...procs.map((p: any) => {
        const ult = lastMovementOf(p);
        const assunto = ult ? `A última movimentação foi em ${ult.d.toLocaleDateString('pt-BR')}: ${String(ult.title).slice(0, 140)}.` : 'Seu processo segue em acompanhamento.';
        return { key: `proc-${p.id}`, label: 'Atualização do processo', hint: p.number, text: `Olá, ${primeiro}! Passando para atualizar você sobre o processo nº ${p.number}. ${assunto} Estamos acompanhando o andamento e, se houver alguma providência necessária, entrarei em contato. Qualquer dúvida, é só me chamar.` };
      }),
      ...keys.filter(k => LEAD_MESSAGES[k]).map(k => ({ key: k, label: LEAD_MESSAGES[k].label, text: LEAD_MESSAGES[k].fn(fake) })),
      { key: 'livre', label: 'Mensagem em branco', text: `Olá, ${primeiro}! Tudo bem? ` }
    ];
    setComposer({ name: nome, phone: cli.phone || '', subtitle: 'Cliente', options });
  };

  const generateInstallments = (clientName: string, total: number, entrada: number, parcelas: number, firstDue: string) => {
    const cents = Math.round(total * 100);
    const entCents = Math.min(cents, Math.round(entrada * 100));
    const resto = cents - entCents;
    const n = Math.max(1, parcelas);
    const base = Math.floor(resto / n);
    const stamp = Date.now();
    const novos: any[] = [];
    let idx = 0;
    if (entCents > 0) novos.push({ id: `fin-${stamp}-${idx++}`, title: `Honorários, entrada${clientName ? ' · ' + clientName : ''}`, kind: 'Receita', category: 'Honorários', client: clientName, amount: entCents / 100, dueDate: firstDue, status: 'Pendente', createdAt: new Date().toISOString() });
    for (let i = 0; i < n && resto > 0; i++) {
      const valor = i === n - 1 ? resto - base * (n - 1) : base;
      novos.push({ id: `fin-${stamp}-${idx++}`, title: `Honorários, parcela ${i + 1}/${n}${clientName ? ' · ' + clientName : ''}`, kind: 'Receita', category: 'Honorários', client: clientName, amount: valor / 100, dueDate: addMonthsISO(firstDue, entCents > 0 ? i + 1 : i), status: 'Pendente', createdAt: new Date().toISOString() });
    }
    if (novos.length) setFinancialEntries(prev => [...novos, ...prev]);
    return novos.length;
  };

  const promptInstallments = (presetClient = '') => {
    const cli = window.prompt('Nome do cliente:', presetClient);
    if (cli === null) return;
    const total = Number((window.prompt('Valor total dos honorários (R$):', '') || '').replace(',', '.'));
    if (!(total > 0)) { window.alert('Informe um valor total maior que zero.'); return; }
    const entrada = Number((window.prompt('Valor da entrada (R$). Use 0 se não houver:', '0') || '0').replace(',', '.')) || 0;
    const parcelas = parseInt(window.prompt('Número de parcelas (depois da entrada):', '3') || '1', 10) || 1;
    const first = window.prompt('Data do primeiro vencimento (AAAA-MM-DD):', todayISO()) || todayISO();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(first)) { window.alert('Data inválida. Use o formato AAAA-MM-DD.'); return; }
    const q = generateInstallments(cli.trim(), total, entrada, parcelas, first);
    setModuleNotice(`${q} lançamento(s) de honorários gerado(s).`);
  };

  const convertLeadToCase = (lead: any) => {
    if (!window.confirm(`Converter ${lead.name} em cliente contratado? Serão criados o cliente, as parcelas de honorários e a tarefa de abertura do caso.`)) return;
    if (!clients.some((c: any) => String(c.name).trim().toLowerCase() === String(lead.name).trim().toLowerCase())) {
      setClients(prev => [{ id: `cli-${Date.now()}`, name: lead.name, type: 'Pessoa Física', document: '', phone: lead.phone || '', email: lead.email || '', status: 'Ativo' }, ...prev]);
    }
    setClientFinance({ name: lead.name, phone: lead.phone || '' });
    const stamp = Date.now();
    setTasks(prev => [{
      id: `t-${stamp}`, title: `Abrir caso: ${lead.name} (${lead.caseType || 'Família'})`, description: 'Checklist de abertura do caso. Cadastre o processo na aba Processos depois do protocolo.',
      status: 'A fazer', priority: 'Alta', dueDate: addDaysISO(todayISO(), 5), createdBy: 'Dra. Valeska', assignee: 'Dra. Valeska', process: '', estimatedTime: '',
      checklist: OPENING_CHECKLIST.map((text, i) => ({ id: `c-${stamp}-${i}`, text, completed: false })), attachments: [], comments: []
    }, ...prev]);
    setLeads(prev => prev.map((x: any) => x.id === lead.id ? { ...x, stage: 'Contratado', stageSince: new Date().toISOString() } : x));
    setModuleNotice('Cliente criado e tarefa de abertura gerada. Defina o plano de pagamento e cadastre o processo quando houver número.');
    setActiveTab('crm');
  };

  const handleDocumentFile = (file) => {
    if (!file) return;
    if (file.size > 1024 * 1024) { window.alert('Para manter o armazenamento local do navegador estável, selecione um arquivo de até 1 MB. Para documentos maiores, guarde no Drive do escritório.'); return; }
    const reader = new FileReader();
    reader.onload = () => setDocumentDraft(prev => ({ ...prev, fileName: file.name, dataUrl: String(reader.result || ''), size: file.size }));
    reader.onerror = () => window.alert('Não foi possível ler este arquivo. Tente novamente.');
    reader.readAsDataURL(file);
  };

  const handleAddDocument = (e) => {
    e.preventDefault();
    if (!documentDraft.title.trim() || !documentDraft.fileName || !documentDraft.dataUrl) { window.alert('Informe o título e selecione o arquivo.'); return; }
    const item = { ...documentDraft, id: `doc-${Date.now()}`, createdAt: new Date().toISOString() };
    setDocuments(prev => [item, ...prev]);
    setDocumentDraft({ title: '', client: '', process: '', category: 'Contrato de honorários', fileName: '', dataUrl: '', size: 0 });
    setModuleNotice('Documento salvo neste navegador. Faça backups regulares.');
  };

  const downloadBackup = () => {
    const backup = { version: 1, exportedAt: new Date().toISOString(), processes, clients, deadlines, scannedPush, templates, tasks, leads, financialEntries, documents, officeSettings };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `backup-advocacia-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    setModuleNotice('Backup exportado. Guarde-o em local seguro.');
  };

  const handleImportBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== 'object') throw new Error('Formato inválido');
      if (Array.isArray(data.processes)) setProcesses(data.processes);
      if (Array.isArray(data.clients)) setClients(data.clients);
      if (Array.isArray(data.deadlines)) setDeadlines(data.deadlines);
      if (Array.isArray(data.scannedPush)) setScannedPush(data.scannedPush);
      if (Array.isArray(data.templates)) setTemplates(mergeDefaultTemplates(data.templates));
      if (Array.isArray(data.tasks)) setTasks(data.tasks);
      if (Array.isArray(data.leads)) setLeads(data.leads);
      if (Array.isArray(data.financialEntries)) setFinancialEntries(data.financialEntries);
      if (Array.isArray(data.documents)) setDocuments(data.documents);
      if (data.officeSettings && typeof data.officeSettings === 'object') setOfficeSettings(data.officeSettings);
      setModuleNotice('Backup importado. Confira os dados antes de continuar.');
    } catch { window.alert('Não foi possível importar o backup. Selecione um JSON exportado por este sistema.'); }
    e.target.value = '';
  };

 
// --- VARREDURA AUTOMÁTICA DO GMAIL: lê intimações, calcula o prazo e lança na agenda ---
  const scanStateRef = useRef<any>({});
  scanStateRef.current = { processedScanKeys, deadlines, scannedPush, processes, processMovements };
  const scanRunningRef = useRef(false);

  const parseScanDate = (value: any): Date | null => {
    const text = String(value || '').trim();
    let m = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    m = text.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    return null;
  };
  const toISODate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // Estimativa: pula fins de semana, feriados nacionais, estaduais, os da comarca do processo e o recesso forense.
  // Não representa contagem jurídica definitiva (termo inicial, suspensões do tribunal e regras do procedimento).
  const addDays = (base: Date, n: number, uteis: boolean, ctx: any) => somarDias(base, n, uteis, ctx, feriadosCustom);

  const MESES: Record<string, number> = { janeiro: 0, fevereiro: 1, 'março': 2, marco: 2, abril: 3, maio: 4, junho: 5, julho: 6, agosto: 7, setembro: 8, outubro: 9, novembro: 10, dezembro: 11 };

  // Procura datas no texto ("12/11/2026 às 14:00h" ou "12 de novembro de 2026, às 14h").
  const findDatesInText = (text: string) => {
    const found: { d: Date; index: number; hh: string; mm: string }[] = [];
    const timeAfter = (end: number) => {
      const t = text.slice(end, end + 25).match(/^\s*(?:,|-)?\s*(?:às|as|a partir das|horário:?)?\s*(\d{1,2})\s*(?::|h)\s*(\d{2})?/i);
      return { hh: t ? String(t[1]).padStart(2, '0') : '09', mm: t && t[2] ? t[2] : '00' };
    };
    const num = /(\d{2})\/(\d{2})\/(\d{4})/g;
    let m: RegExpExecArray | null;
    while ((m = num.exec(text))) {
      found.push({ d: new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])), index: m.index, ...timeAfter(m.index + m[0].length) });
    }
    const ext = /(\d{1,2})\s+de\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(\d{4})/gi;
    while ((m = ext.exec(text))) {
      found.push({ d: new Date(Number(m[3]), MESES[m[2].toLowerCase()], Number(m[1])), index: m.index, ...timeAfter(m.index + m[0].length) });
    }
    return found.filter(x => !Number.isNaN(x.d.getTime())).sort((x, y) => x.index - y.index);
  };

  // allowPast = true quando você clica manualmente em "Adicionar à Agenda".
  const extractDeadlineInfo = (item: any, allowPast = false) => {
    const text = `${item.title || ''} ${item.snippet || ''}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(item.dueDate || ''))) {
      return { dueDate: item.dueDate, dueTime: item.dueTime || '23:59', type: item.type || 'FATAL' };
    }
    // Audiência/sessão/perícia: usa a data que a publicação menciona.
    if (/audi[eê]ncia|sess[aã]o|per[ií]cia|designad/i.test(text)) {
      const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
      const candidatas = findDatesInText(text).filter(x => allowPast || x.d >= hoje);
      const kw = text.search(/audi[eê]ncia|sess[aã]o|per[ií]cia|designad/i);
      const escolhida = candidatas.find(x => x.index >= kw && x.index - kw <= 200) || candidatas[0];
      if (escolhida) {
        return { dueDate: toISODate(escolhida.d), dueTime: `${escolhida.hh}:${escolhida.mm}`, type: 'NORMAL' };
      }
    }
    // Prazo em dias: "prazo de 15 dias úteis"
    const prazo = text.match(/prazo\s+(?:de|sucessivo de|comum de)?\s*(\d{1,3})\s*(?:\(\w+\)\s*)?dias?\s*(úteis|uteis|corridos)?/i);
    const base = parseScanDate(item.date);
    if (prazo && base) {
      const uteis = !/corridos/i.test(prazo[2] || '');
      const procDoItem = processes.find((p: any) => digitosOf(p.number) === digitosOf(item.process));
      return { dueDate: toISODate(addDays(base, Number(prazo[1]), uteis, contextoDoProcesso(procDoItem, ufPadrao))), dueTime: '23:59', type: 'FATAL' };
    }
    return null;
  };

  const handleRunScan = async (silent = false) => {
    if (scanRunningRef.current) return;
    scanRunningRef.current = true;
    setIsScanning(true);

    try {
      const { data, error } = await supabase.functions.invoke('gmail-scan');
      if (error) throw error;

      const intimacoes = data?.intimations ?? [];
      if (!Array.isArray(intimacoes)) throw new Error('A resposta da consulta ao Gmail é inválida.');

      const snap = scanStateRef.current;
      const jaConhecidas = new Set<string>([
        ...(snap.processedScanKeys || []),
        ...(snap.scannedPush || []).map((x: any) => `${x.process}|${x.title}`),
        ...(snap.deadlines || []).map((x: any) => `${x.process}|${x.title}`)
      ]);

      const paraRevisar: any[] = [];
      const novasMovimentacoes: any[] = [];
      const novosRascunhos: any[] = [];

      intimacoes.forEach((item: any, index: number) => {
        const chave = `${item.process}|${item.title}`;
        if (!item.process || !item.title || jaConhecidas.has(chave)) return;
        jaConhecidas.add(chave);
        const proc = (snap.processes || []).find((p: any) => onlyDigits(p.number) === onlyDigits(item.process));
        const cliente = (clients || []).find((c: any) => c.name === (proc?.client || item.client));
        const info = extractDeadlineInfo(item);
        const registroId = item.id || `gmail-${Date.now()}-${index}`;
        paraRevisar.push({
          id: registroId,
          ...item,
          candidateDeadline: info ? { ...info, status: 'Aguardando conferência' } : null,
          reviewStatus: 'Pendente de análise'
        });
        novasMovimentacoes.push({
          id: `mov-${registroId}`,
          process: item.process,
          client: proc?.client || item.client || 'Cliente não vinculado',
          title: item.title,
          description: item.snippet || item.title,
          date: item.date || new Date().toISOString(),
          court: item.court || proc?.court || '',
          source: 'Gmail',
          sourceId: registroId
        });
        if (cliente?.phone) {
          novosRascunhos.push({
            id: `draft-${registroId}`,
            process: item.process,
            client: cliente.name,
            phone: cliente.phone,
            movementTitle: item.title,
            message: `Olá, ${cliente.name}! Passando para informar que houve uma nova movimentação no processo nº ${item.process}: ${item.title}. Estamos acompanhando o andamento e, se houver alguma providência ou informação relevante, entraremos em contato.`,
            status: 'Aguardando sua revisão',
            createdAt: new Date().toISOString()
          });
        }
      });

      if (paraRevisar.length) setScannedPush(prev => [...paraRevisar, ...prev]);
      if (novasMovimentacoes.length) setProcessMovements(prev => [...novasMovimentacoes.filter(n => !prev.some((x: any) => x.sourceId === n.sourceId)), ...prev]);
      if (novosRascunhos.length) setClientMessageDrafts(prev => [...novosRascunhos.filter(n => !prev.some((x: any) => x.id === n.id)), ...prev]);

      setPersistenceStatus(
        paraRevisar.length
          ? `Gmail: ${paraRevisar.length} publicação(ões) para análise; movimentações registradas no histórico. Nenhum prazo foi confirmado automaticamente.`
          : 'Gmail verificado: nenhuma nova intimação ou publicação.'
      );
    } catch (error) {
      console.error('Erro na varredura do Gmail:', error);
      setPersistenceStatus('Não foi possível consultar o Gmail. Verifique a conexão.');
      if (!silent) window.alert('Não foi possível consultar o Gmail agora. Tente novamente em instantes.');
    } finally {
      scanRunningRef.current = false;
      setIsScanning(false);
    }
  };

  // Varredura automática: ao conectar ao escritório e depois a cada 30 minutos.
  const runScanRef = useRef(handleRunScan);
  runScanRef.current = handleRunScan;
  useEffect(() => {
    if (!sharedOfficeId || !session?.user?.id) return;
    const first = window.setTimeout(() => { void runScanRef.current(true); }, 4000);
    const interval = window.setInterval(() => { void runScanRef.current(true); }, 30 * 60 * 1000);
    return () => { window.clearTimeout(first); window.clearInterval(interval); };
  }, [sharedOfficeId, session?.user?.id]);

  // --- IMPORTAÇÃO AUTOMÁTICA DE PROCESSOS PELO GMAIL (12 meses) ---
  // Cruza pelo número do processo: os já cadastrados NUNCA são apagados nem sobrescritos;
  // nos existentes, só campos vazios são completados.
  const onlyDigits = (v: any) => String(v || '').replace(/\D/g, '');

  const handleImportProcesses = async () => {
    setIsImportOpen(true);
    setIsImporting(true);
    setImportError('');
    setImportList([]);
    try {
      const { data, error } = await supabase.functions.invoke('gmail-scan', { body: { mode: 'import', months: 12 } });
      if (error) throw error;
      const found = Array.isArray(data?.processes) ? data.processes : [];
      const lista = found.map((f: any) => {
        const dj = f.datajud || null;
        const existente = processes.find((p: any) => onlyDigits(p.number) === onlyDigits(f.number));
        const action = dj ? `${dj.classe || ''}${dj.assunto ? ` - ${dj.assunto}` : ''}`.trim() : '';
        const court = dj && (dj.tribunal || dj.orgao) ? `${dj.tribunal}${dj.orgao ? ` - ${dj.orgao}` : ''}` : (f.court || '');
        if (existente) {
          const patch: any = {};
          if (!String(existente.action || '').trim() && action) patch.action = action;
          if (!String(existente.court || '').trim() && court) patch.court = court;
          const temPatch = Object.keys(patch).length > 0;
          return { key: f.number, number: f.number, kind: temPatch ? 'completar' : 'existente', existingId: existente.id, patch, action, court, lastDate: f.lastDate, emails: f.emails, selected: temPatch };
        }
        return { key: f.number, number: f.number, kind: 'novo', action: action || 'A definir', court, lastDate: f.lastDate, emails: f.emails, selected: true };
      });
      setImportList(lista);
    } catch (err) {
      console.error('Erro ao importar processos:', err);
      setImportError('Não foi possível ler o Gmail agora. Verifique se a função gmail-scan foi atualizada no Supabase e tente de novo.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleConfirmImport = () => {
    const marcados = importList.filter((i) => i.selected);
    const novos = marcados.filter((i) => i.kind === 'novo');
    const completar = marcados.filter((i) => i.kind === 'completar');
    const stamp = Date.now();
    setProcesses((prev: any[]) => {
      const conhecidos = new Set(prev.map((p) => onlyDigits(p.number)));
      const criados = novos
        .filter((n) => !conhecidos.has(onlyDigits(n.number)))
        .map((n, idx) => ({
          id: `imp-${stamp}-${idx}`,
          number: n.number,
          client: 'Cliente a vincular',
          action: n.action,
          court: n.court,
          value: 0,
          honorarios: 0,
          descontos: 0,
          status: 'Em andamento',
          origem: 'gmail'
        }));
      const atualizados = prev.map((p) => {
        const alvo = completar.find((c) => c.existingId === p.id);
        return alvo ? { ...p, ...alvo.patch } : p;
      });
      return [...criados, ...atualizados];
    });
    setPersistenceStatus(`Importação concluída: ${novos.length} processo(s) novo(s) e ${completar.length} completado(s). Nenhum cadastro existente foi apagado.`);
    setIsImportOpen(false);
    setImportList([]);
  };

  // --- VARREDURA: lida / não lida / na agenda. Nada é excluído: as publicações ficam sempre arquivadas. ---
  const scanStatusOf = (item: any) => item?.reviewStatus === 'Na agenda' ? 'agenda' : item?.reviewStatus === 'Lida' ? 'lida' : 'pendente';

  // Registra uma movimentação/diligência feita por você; zera a contagem de 30 dias do processo.
  const handleRegisterMovement = (proc: any) => {
    const texto = window.prompt(`Descreva a movimentação ou diligência realizada no processo ${proc.number} (ex.: petição protocolada, contato com o cliente, andamento conferido):`);
    if (texto === null) return;
    const d = new Date();
    const hojeISO = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const titulo = texto.trim() || 'Movimentação registrada manualmente';
    const id = `mov-manual-${Date.now()}`;
    setProcessMovements((prev: any[]) => [{
      id,
      process: proc.number,
      client: proc.client || '',
      title: titulo,
      description: titulo,
      date: hojeISO,
      court: proc.court || '',
      source: 'Manual',
      sourceId: id
    }, ...prev]);
    setInactivityTick(Date.now());
    setPersistenceStatus(`Movimentação registrada no processo ${proc.number}. A contagem de 30 dias recomeçou hoje.`);
  };

  const handleEnableBrowserAlerts = async () => {
    try {
      if (typeof Notification === 'undefined') { window.alert('Este navegador não permite avisos.'); return; }
      await Notification.requestPermission();
      setInactivityTick(Date.now());
    } catch (_e) { /* ignora */ }
  };

  // Verifica a ÚLTIMA movimentação de todos os processos ativos (Gmail e CNJ) e grava no histórico.
  const isProcessClosed = (p: any) => /arquiv|encerr|baix|extint|transit|conclu/i.test(String(p?.status || ''));
  const runMovementCheck = async (silent = false) => {
    if (movCheckRunningRef.current) return;
    const alvo = processes.filter((p: any) => !isProcessClosed(p) && p.number);
    if (!alvo.length) return;
    movCheckRunningRef.current = true;
    setMovCheck((prev: any) => ({ ...prev, running: true, error: '' }));
    const agora = new Date().toISOString();
    const resultados: any[] = [];
    let erro = '';
    let gmailErro = '';
    let datajudErro = '';
    try {
      for (let i = 0; i < alvo.length; i += 30) {
        const lote = alvo.slice(i, i + 30).map((p: any) => p.number);
        // Até 3 tentativas com espera crescente: o CNJ responde 429 (limite de consultas) em horários de pico.
        let data: any = null; let error: any = null;
        for (let tentativa = 0; tentativa < 3; tentativa++) {
          const resp = await supabase.functions.invoke('process-movements', { body: { numbers: lote } });
          data = resp.data; error = resp.error;
          const limite = /429|too many|limite|rate/i.test(String(error?.message || '') + String(error?.context?.status || '') + String(data?.datajudErro || ''));
          if (!error && !limite) break;
          if (tentativa < 2) await new Promise(r => setTimeout(r, 2000 * (tentativa + 1) ** 2));
        }
        if (error) throw error;
        if (!Array.isArray(data?.results)) throw new Error('Resposta inválida da função process-movements.');
        resultados.push(...data.results);
        if (data.gmailErro) gmailErro = data.gmailErro;
        if (data.datajudErro) datajudErro = data.datajudErro;
      }
    } catch (e) {
      console.error('Erro na verificação de movimentações:', e);
      erro = 'A verificação automática não foi concluída. Confira se a função process-movements está criada no Supabase.';
    }
    if (resultados.length) {
      const novos: any[] = [];
      resultados.forEach((r: any) => {
        const proc = alvo.find((p: any) => onlyDigits(p.number) === onlyDigits(r.number));
        if (!proc) return;
        const dig = onlyDigits(proc.number);
        if (r.gmail?.date) {
          const sid = `chk-gmail-${dig}-${r.gmail.date}`;
          novos.push({ id: `mov-${sid}`, process: proc.number, client: proc.client || '', title: r.gmail.title, description: r.gmail.title, date: r.gmail.date, court: proc.court || '', source: 'Gmail (verificação)', sourceId: sid });
        }
        if (r.cnj?.date) {
          const sid = `chk-cnj-${dig}-${r.cnj.date}`;
          novos.push({ id: `mov-${sid}`, process: proc.number, client: proc.client || '', title: r.cnj.nome, description: r.cnj.nome, date: r.cnj.date, court: proc.court || '', source: 'CNJ (Datajud)', sourceId: sid });
        }
      });
      setProcessMovements((prev: any[]) => [
        ...novos.filter((n) => !prev.some((x: any) => x.sourceId === n.sourceId || (onlyDigits(x.process) === onlyDigits(n.process) && String(x.date || '').slice(0, 10) === n.date))),
        ...prev
      ]);
      setProcesses((prev: any[]) => prev.map((p) => {
        const r = resultados.find((x: any) => onlyDigits(x.number) === onlyDigits(p.number));
        if (!r) return p;
        const achou = !!(r.gmail?.date || r.cnj?.date);
        return { ...p, movCheckedAt: agora, movCheckStatus: achou ? 'ok' : 'sem-dados' };
      }));
    }
    setMovCheck({ running: false, error: erro, datajudErro, gmailErro });
    movCheckRunningRef.current = false;
    setInactivityTick(Date.now());
    if (!silent) {
      window.alert(erro
        ? erro
        : `Verificação concluída: ${resultados.filter((r: any) => r.gmail?.date || r.cnj?.date).length} de ${resultados.length} processo(s) com movimentação localizada.${datajudErro ? `\n\nAtenção: a consulta ao CNJ falhou (${datajudErro}). Foi usado só o Gmail.` : ''}`);
    }
  };

  const handleMarkScanRead = (id: string, read: boolean) => {
    setScannedPush(prev => prev.map((s: any) => {
      if (s.id !== id) return s;
      if (s.reviewStatus === 'Na agenda') return s;
      return read
        ? { ...s, reviewStatus: 'Lida', readAt: new Date().toISOString() }
        : { ...s, reviewStatus: 'Pendente de análise', readAt: undefined };
    }));
  };

  const handleMarkAllScanRead = () => {
    const total = scannedPush.filter((s: any) => scanStatusOf(s) === 'pendente').length;
    if (!total) return;
    if (!window.confirm(`Marcar ${total} publicação(ões) como lida(s)? Elas continuam salvas na aba "Lidas".`)) return;
    const agora = new Date().toISOString();
    setScannedPush(prev => prev.map((s: any) => scanStatusOf(s) === 'pendente' ? { ...s, reviewStatus: 'Lida', readAt: agora } : s));
  };

  const handleOpenScanInAgenda = (item: any) => {
    const base = item?.agendaDate ? item.agendaDate.split('-').map(Number) : null;
    if (base) setCurrentDate(new Date(base[0], base[1] - 1, 1));
    setCalendarView('grid');
    setAgendaSubTab('agenda');
  };

  const handleMoveScanToAgenda = (item) => {
    let info: any = extractDeadlineInfo(item, true);
    if (!info) {
      const resposta = window.prompt('Não encontrei a data na publicação. Informe a data do prazo ou da audiência (dd/mm/aaaa):');
      const d = parseScanDate(resposta || '');
      if (!d) { if (resposta) window.alert('Data inválida. Use o formato dd/mm/aaaa.'); return; }
      info = { dueDate: toISODate(d), dueTime: '23:59', type: 'FATAL' };
    }
    const dataCandidata = info.dueDate.split('-').reverse().join('/');
    const confirmacao = window.confirm(`O sistema identificou ${dataCandidata} como data candidata. A contagem considera fins de semana, feriados nacionais, estaduais e os cadastrados para a comarca do processo, mas NÃO considera suspensões do tribunal, termo inicial ou regras específicas do procedimento.

Você conferiu a publicação e confirma que deseja cadastrar essa data na Agenda?`);
    if (!confirmacao) return;
    const proc = processes.find((p) => onlyDigits(p.number) === onlyDigits(item.process));
    const agendaItem = {
      id: Date.now().toString(),
      title: item.title,
      client: proc?.client || 'Cliente Relacionado ao Processo',
      process: item.process,
      court: item.court || proc?.court || '',
      dueDate: info.dueDate,
      dueTime: info.dueTime,
      type: info.type,
      status: 'Pendente',
      completed: false,
      origem: 'gmail',
      revisadoManualmente: true,
      dataCandidataOriginal: info.dueDate
    };
    setDeadlines(prev => [...prev, agendaItem]);
    setProcessedScanKeys(prev => [...new Set([...prev, `${item.process}|${item.title}`])]);
    setScannedPush(prev => prev.map((s: any) => s.id === item.id ? { ...s, reviewStatus: 'Na agenda', readAt: s.readAt || new Date().toISOString(), agendaDate: info.dueDate, agendaDeadlineId: agendaItem.id } : s));
    // Leva você direto ao mês/dia na Agenda.
    const [y, m] = info.dueDate.split('-').map(Number);
    setCurrentDate(new Date(y, m - 1, 1));
    setCalendarView('grid');
    setAgendaSubTab('agenda');
    setPersistenceStatus(`Lançado na agenda em ${info.dueDate.split('-').reverse().join('/')} às ${info.dueTime}.`);
  };

  // Calendar Helpers
  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

  const currentYear = currentDate.getFullYear();
  const currentMonthIdx = currentDate.getMonth();
  const monthName = currentDate.toLocaleString('pt-BR', { month: 'long', year: 'numeric' });

  const totalDays = getDaysInMonth(currentYear, currentMonthIdx);
  const firstDay = getFirstDayOfMonth(currentYear, currentMonthIdx);

  const categories = ['Todas', ...Array.from(new Set(templates.map((t) => t.category)))];
  const filteredTemplates = selectedCategory === 'Todas' ? templates : templates.filter((t) => t.category === selectedCategory);

  // --- INDICADORES E LISTAS DINÂMICAS DO DASHBOARD ---
  const dashboardToday = new Date();
  dashboardToday.setHours(0, 0, 0, 0);
  const dashboardInSevenDays = new Date(dashboardToday);
  dashboardInSevenDays.setDate(dashboardInSevenDays.getDate() + 7);
  const dashboardSearchTerm = dashboardSearch.trim().toLocaleLowerCase('pt-BR');
  const dashboardActiveDeadlines = deadlines.filter((item) => !item.completed && item.status !== 'Finalizado' && item.dueDate);
  const dashboardNextWeekCount = dashboardActiveDeadlines.filter((item) => {
    const date = new Date(`${item.dueDate}T00:00:00`);
    return date >= dashboardToday && date <= dashboardInSevenDays;
  }).length;
  const dashboardAudiencesThisMonth = deadlines.filter((item) => {
    if (!String(item.title || '').toLocaleLowerCase('pt-BR').includes('audiência') || !item.dueDate) return false;
    const date = new Date(`${item.dueDate}T00:00:00`);
    return date.getMonth() === dashboardToday.getMonth() && date.getFullYear() === dashboardToday.getFullYear();
  }).length;
  const dashboardVisibleDeadlines = [...deadlines]
    .filter((item) => {
      if (!dashboardSearchTerm) return true;
      return [item.title, item.client, item.process, item.court].some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(dashboardSearchTerm));
    })
    .sort((a, b) => new Date(`${a.dueDate || '2999-12-31'}T00:00:00`).getTime() - new Date(`${b.dueDate || '2999-12-31'}T00:00:00`).getTime())
    .slice(0, 5);
  const dashboardUpcomingAgenda = [...dashboardActiveDeadlines]
    .filter((item) => new Date(`${item.dueDate}T00:00:00`) >= dashboardToday || item.type === 'FATAL')
    .sort((a, b) => new Date(`${a.dueDate}T00:00:00`).getTime() - new Date(`${b.dueDate}T00:00:00`).getTime())
    .slice(0, 3);
  const honorariosDoProcesso = (p: any) => {
    const num = digitosOf(p.number);
    const doCliente = processes.filter((q: any) => mesmoNome(q.client, p.client)).length;
    const lanc = (financialEntries || []).filter((e: any) => e.kind === 'Receita' && e.category === 'Honorários' && (
      (e.process && digitosOf(e.process) === num) || (!e.process && doCliente === 1 && mesmoNome(e.client, p.client))
    ));
    return lanc.length ? lanc.reduce((t: number, e: any) => t + Number(e.amount || 0), 0) : Number(p.honorarios || 0);
  };
  const dashboardChartProcesses = processes
    .map((p: any) => ({ ...p, honorarios: honorariosDoProcesso(p) }))
    .sort((a: any, b: any) => b.honorarios - a.honorarios)
    .slice(0, 6);
  const dashboardChartMax = Math.max(1, ...dashboardChartProcesses.map((item: any) => Math.max(Number(item.value || 0), item.honorarios)));
  const PROCESS_AREAS = ['Trabalhista', 'Família', 'Cível', 'Outras áreas'];
  const processArea = (p: any) => {
    if (p && PROCESS_AREAS.includes(p.area)) return p.area;
    const txt = `${p.action || ''} ${p.court || ''}`;
    if (/trabalh|reclama|horas extras|\bTRT\b/i.test(txt)) return 'Trabalhista';
    if (/fam[ií]lia|alimentos|guarda|uni[aã]o est[aá]vel|div[oó]rcio|partilha|invent[aá]rio|sucess|ado[cç][aã]o|reconhecimento de uni/i.test(txt)) return 'Família';
    if (/c[ií]vel|indeniza|monit[oó]ria|jec|resolu[cç][aã]o contratual|cobran[cç]a|execu[cç][aã]o|juizado/i.test(txt)) return 'Cível';
    return 'Outras áreas';
  };
  const dashboardAreaData = PROCESS_AREAS.map((label) => ({ label, count: processes.filter((p: any) => processArea(p) === label).length })).filter((x) => x.count > 0);
  const dashboardAreaMax = Math.max(1, ...dashboardAreaData.map((item) => item.count));
  // Última movimentação = a mais recente entre o início da contagem e qualquer movimentação do processo
  // (publicações do Gmail ou registros manuais). Avisa a partir de 30 dias sem nenhuma.
  const INACTIVITY_LIMIT_DAYS = 30;
  const dayFromValue = (v: any) => {
    const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  };
  const inactivityToday = new Date(inactivityTick);
  inactivityToday.setHours(0, 0, 0, 0);
  const inactivityAlerts = processes
    .filter((p: any) => !/arquiv|encerr|baix|extint|transit|conclu/i.test(String(p.status || '')))
    .map((p: any) => {
      const digits = onlyDigits(p.number);
      const datas = [dayFromValue(p.monitorSince), ...processMovements.filter((m: any) => onlyDigits(m.process) === digits).map((m: any) => dayFromValue(m.date))]
        .filter(Boolean) as Date[];
      if (!datas.length) return null;
      const ultima = new Date(Math.max(...datas.map((d) => d.getTime())));
      const dias = Math.floor((inactivityToday.getTime() - ultima.getTime()) / 86400000);
      return dias >= INACTIVITY_LIMIT_DAYS ? { proc: p, dias, ultima } : null;
    })
    .filter(Boolean)
    .sort((a: any, b: any) => b.dias - a.dias) as { proc: any; dias: number; ultima: Date }[];
  // Última movimentação registrada de um processo (para mostrar no cartão do processo)
  const lastMovementOf = (p: any) => {
    const digits = onlyDigits(p.number);
    let melhor: any = null;
    processMovements.forEach((m: any) => {
      if (onlyDigits(m.process) !== digits) return;
      const d = dayFromValue(m.date);
      if (!d) return;
      if (!melhor || d.getTime() > melhor.d.getTime()) melhor = { d, title: m.title || m.description || 'Movimentação', source: m.source || '' };
    });
    if (!melhor) return null;
    return { ...melhor, dias: Math.floor((inactivityToday.getTime() - melhor.d.getTime()) / 86400000) };
  };
  const renderDraftCard = (draft: any) => (
<div key={draft.id} className="p-3 rounded-lg border space-y-2" style={{ borderColor: PALETTE.linhasBordas, backgroundColor: PALETTE.fundoCartoes }}><div className="flex flex-wrap justify-between gap-2"><strong className="text-xs" style={{ color: PALETTE.textoPrincipal }}>{draft.client} · {draft.process}</strong><span className="text-[10px] font-semibold" style={{ color: PALETTE.dourado }}>{draft.status}</span></div><p className="text-xs whitespace-pre-wrap" style={{ color: PALETTE.textoApoio }}>{draft.message}</p><div className="flex flex-wrap gap-2"><button onClick={() => { const revised = window.prompt('Revise ou edite a mensagem. Nada será enviado automaticamente:', draft.message); if (revised === null) return; setClientMessageDrafts(prev => prev.map(x => x.id === draft.id ? { ...x, message: revised, status: 'Revisada por você' } : x)); }} className="px-3 py-1.5 rounded-lg border text-xs font-bold" style={{ borderColor: PALETTE.bordoPrincipal, color: PALETTE.bordoPrincipal }}>Revisar mensagem</button><button onClick={() => { const revised = window.prompt('Confira o texto final. Para abrir o WhatsApp, confirme o texto abaixo:', draft.message); if (revised === null) return; setClientMessageDrafts(prev => prev.map(x => x.id === draft.id ? { ...x, message: revised, status: 'Aprovada para envio manual' } : x)); const phone = String(draft.phone || '').replace(/\D/g, ''); if (phone) window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(revised)}`, '_blank', 'noopener,noreferrer'); }} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white" style={{ backgroundColor: '#166534' }}>Abrir WhatsApp após revisar</button></div></div>
  );
  const comarcasConhecidas = Array.from(new Set(processes.map((p: any) => contextoDoProcesso(p, ufPadrao).comarca).filter(Boolean)));
  const LocalProcesso = ({ data, onChange }: { data: any; onChange: (patch: any) => void }) => {
    const auto = contextoDoProcesso({ ...data, uf: '', comarca: '' }, ufPadrao);
    return (
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="font-bold block mb-1">Estado</label>
          <select aria-label="Estado do processo" value={data.uf || ''} onChange={(e) => onChange({ uf: e.target.value })} className="w-full p-2.5 border rounded-lg bg-white">
            <option value="">Automático ({auto.uf})</option>
            {UFS.map(u => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div className="col-span-2">
          <label className="font-bold block mb-1">Comarca (cidade)</label>
          <input type="text" list="lista-comarcas-proc" aria-label="Comarca do processo" value={data.comarca || ''} onChange={(e) => onChange({ comarca: e.target.value })} className="w-full p-2.5 border rounded-lg" placeholder={auto.comarca ? `Automático (${auto.comarca})` : 'Ex.: Serra'} />
          <datalist id="lista-comarcas-proc">{comarcasConhecidas.map(c => <option key={c} value={c} />)}</datalist>
        </div>
      </div>
    );
  };
  const AreaButtons = ({ value, onChange }: { value: string; onChange: (a: string) => void }) => (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Área do processo">
      {PROCESS_AREAS.map(a => (
        <button key={a} type="button" onClick={() => onChange(a)} aria-pressed={value === a} className="px-3 py-2 rounded-lg border text-xs font-bold transition" style={{ backgroundColor: value === a ? PALETTE.bordoPrincipal : 'transparent', color: value === a ? '#FFFFFF' : PALETTE.textoPrincipal, borderColor: value === a ? PALETTE.bordoPrincipal : PALETTE.linhasBordas }}>{a}</button>
      ))}
    </div>
  );
  const sortedProcesses = () => {
    const lastTime = (p: any) => { const u = lastMovementOf(p); return u ? u.d.getTime() : (dayFromValue(p.monitorSince)?.getTime() || 0); };
    const byMov = (a: any, b: any) => lastTime(b) - lastTime(a);
    // número CNJ NNNNNNN-DD.AAAA.J.TR.OOOO: ordena por tribunal (J.TR), ano e sequência
    const numKey = (p: any) => { const m = String(p.number || '').match(/(\d{7})-?(\d{2})\.?(\d{4})\.?(\d)\.?(\d{2})\.?(\d{4})/); return m ? `${m[4]}${m[5]}${m[6]}${m[3]}${m[1]}` : String(p.number || '').replace(/\D/g, ''); };
    const list = processes.filter((p: any) => areaFilter === 'Todas' || processArea(p) === areaFilter);
    if (processSort === 'cliente') return list.sort((a: any, b: any) => String(a.client || '').localeCompare(String(b.client || ''), 'pt-BR', { sensitivity: 'base' }));
    if (processSort === 'numero') return list.sort((a: any, b: any) => numKey(a).localeCompare(numKey(b)));
    if (processSort === 'movimentacao') return list.sort(byMov);
    return list.sort((a: any, b: any) => (PROCESS_AREAS.indexOf(processArea(a)) - PROCESS_AREAS.indexOf(processArea(b))) || byMov(a, b));
  };
  const inactivityKey = inactivityAlerts.map((a) => onlyDigits(a.proc.number)).join(',');

  useEffect(() => {
    if (!inactivityAlerts.length) return;
    try {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const hoje = `${inactivityToday.getFullYear()}-${inactivityToday.getMonth() + 1}-${inactivityToday.getDate()}`;
      const chave = `aviso-parado:${hoje}:${inactivityKey}`;
      if (window.localStorage.getItem(chave)) return;
      window.localStorage.setItem(chave, '1');
      const lista = inactivityAlerts.slice(0, 3).map((a) => `${a.proc.number} (${a.dias} dias)`).join('\n');
      new Notification(inactivityAlerts.length === 1 ? 'Processo precisa de movimentação' : `${inactivityAlerts.length} processos precisam de movimentação`, { body: lista });
    } catch (_e) { /* sem permissão ou sem suporte: o aviso na tela continua */ }
  }, [inactivityKey]);

  // Verificação automática: ao abrir o sistema e a cada 30 minutos, refaz para quem estiver há mais de 20h sem verificação.
  useEffect(() => {
    if (!dataHydrated || !session?.user?.id || !sharedOfficeId) return;
    const ativos = processes.filter((p: any) => !isProcessClosed(p) && p.number);
    if (!ativos.length) return;
    const vinteHoras = 20 * 3600 * 1000;
    const todosRecentes = ativos.every((p: any) => p.movCheckedAt && inactivityTick - new Date(p.movCheckedAt).getTime() < vinteHoras);
    if (!todosRecentes) void runMovementCheck(true);
  }, [dataHydrated, session?.user?.id, sharedOfficeId, inactivityTick, processes.length]);

  const movAtivos = processes.filter((p: any) => !isProcessClosed(p) && p.number);
  const movNaoVerificados = movAtivos.filter((p: any) => !p.movCheckedAt || inactivityTick - new Date(p.movCheckedAt).getTime() > 48 * 3600 * 1000);
  const movSemDados = movAtivos.filter((p: any) => p.movCheckStatus === 'sem-dados');

  const dashboardRecentNotifications = scannedPush.filter((item: any) => scanStatusOf(item) === 'pendente').slice(0, 3);
  const scanCounts = {
    pendentes: scannedPush.filter((item: any) => scanStatusOf(item) === 'pendente').length,
    lidas: scannedPush.filter((item: any) => scanStatusOf(item) === 'lida').length,
    agenda: scannedPush.filter((item: any) => scanStatusOf(item) === 'agenda').length,
    todas: scannedPush.length
  };
  const scanSearchTerm = scanSearch.trim().toLowerCase();
  const scanVisible = scannedPush.filter((item: any) => {
    const st = scanStatusOf(item);
    if (scanFilter === 'pendentes' && st !== 'pendente') return false;
    if (scanFilter === 'lidas' && st !== 'lida') return false;
    if (scanFilter === 'agenda' && st !== 'agenda') return false;
    if (!scanSearchTerm) return true;
    const texto = `${item.process || ''} ${onlyDigits(item.process)} ${item.title || ''} ${item.snippet || ''} ${item.court || ''}`.toLowerCase();
    return texto.includes(scanSearchTerm) || (onlyDigits(scanSearchTerm) && texto.includes(onlyDigits(scanSearchTerm)));
  });
  const dashboardDateLabel = (() => { const t = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); })();

  // --- TELA DE LOGIN (BLOQUEIA O ACESSO SE NÃO TIVER LOGADO) ---
  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 font-sans" style={{ backgroundColor: PALETTE.fundoPagina, color: PALETTE.textoPrincipal }}>
        <div className="w-full max-w-md p-8 rounded-2xl shadow-xl border space-y-6" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full border-2 shadow-inner mb-1" style={{ borderColor: MENU_PALETTE.destaque, backgroundColor: MENU_PALETTE.monograma }}>
              {isResetMode ? <KeyRound size={28} style={{ color: '#FFFFFF' }} /> : <Lock size={28} style={{ color: '#FFFFFF' }} />}
            </div>
            <h1 className="font-serif font-bold text-2xl tracking-wide uppercase" style={{ color: PALETTE.bordoPrincipal }}>
              VALESKA MONTEIRO
            </h1>
            <p className="text-[11px] tracking-widest uppercase -mt-1" style={{ color: PALETTE.textoApoio }}>Advocacia e Consultoria Jurídica</p>
            <p className="text-xs tracking-wider" style={{ color: PALETTE.textoApoio }}>
              {isResetMode ? 'Recuperação de Senha de Acesso' : 'Advocacia & Consultoria Jurídica • Acesso Restrito'}
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDarkMode ? 'Ativar modo claro' : 'Ativar modo escuro'}
              className="px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 hover:brightness-95 transition"
              style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}
            >
              {isDarkMode ? <Sun size={14} /> : <Moon size={14} />}
              {isDarkMode ? 'Modo claro' : 'Modo escuro'}
            </button>
          </div>

          <form onSubmit={isResetMode ? handleResetPassword : handleLogin} className="space-y-4">
            {authError && (
              <div className="p-3 text-xs rounded-lg bg-amber-950/80 border border-amber-500 text-amber-200 text-center font-medium">
                {authError}
              </div>
            )}

            {authSuccess && (
              <div className="p-3 text-xs rounded-lg bg-emerald-950/80 border border-emerald-500 text-emerald-200 text-center font-medium">
                {authSuccess}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-1" style={{ color: PALETTE.textoPrincipal }}>
                E-mail Profissional
              </label>
              <input 
                type="email" 
                autoComplete="username"
                value={email} 
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full p-3 rounded-xl border focus:outline-none focus:ring-2 transition placeholder:opacity-60"
                style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas, outlineColor: PALETTE.bordoPrincipal }}
                required 
              />
            </div>

            {!isResetMode && (
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-bold uppercase tracking-wider" style={{ color: PALETTE.textoPrincipal }}>
                    Senha de Acesso
                  </label>
                  <button 
                    type="button" 
                    onClick={() => { setIsResetMode(true); setAuthError(''); setAuthSuccess(''); }}
                    className="text-[11px] underline hover:text-white transition"
                    style={{ color: PALETTE.bordoPrincipal }}
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <div className="relative">
                  <input 
                    type={verSenha ? 'text' : 'password'} 
                    autoComplete="current-password"
                    value={password} 
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full p-3 pr-12 rounded-xl border focus:outline-none focus:ring-2 transition placeholder:opacity-60"
                    style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas, outlineColor: PALETTE.bordoPrincipal }}
                    required 
                  />
                  <button
                    type="button"
                    onClick={() => setVerSenha(v => !v)}
                    aria-label={verSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    title={verSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg hover:opacity-70 transition"
                    style={{ color: PALETTE.textoApoio }}
                  >
                    {verSenha ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            )}

            {!isResetMode && (
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer select-none" style={{ color: PALETTE.textoPrincipal }}>
                <input type="checkbox" checked={lembrarUsuario} onChange={(e) => setLembrarUsuario(e.target.checked)} />
                Lembrar meu usuário
              </label>
            )}

            <button 
              type="submit" 
              disabled={loadingAuth}
              className="w-full py-3.5 rounded-xl font-bold text-sm shadow-md transition hover:brightness-110 active:scale-[0.99] mt-2 flex justify-center items-center gap-2"
              style={{ backgroundColor: PALETTE.bordoPrincipal, color: '#FFFFFF' }}
            >
              {loadingAuth ? 'A processar...' : isResetMode ? 'Enviar link de redefinição' : 'Entrar no Sistema'}
            </button>

            {isResetMode && (
              <button 
                type="button" 
                onClick={() => { setIsResetMode(false); setAuthError(''); setAuthSuccess(''); }}
                className="w-full text-center text-xs underline pt-2 block transition hover:opacity-80"
                style={{ color: PALETTE.bordoPrincipal }}
              >
                Voltar para o login
              </button>
            )}
          </form>

          <p className="text-[10px] text-center pt-2 border-t" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}>
            Serra / ES • Conexão Criptografada via Supabase
          </p>
        </div>
      </div>
    );
  }

  // --- INTERFACE PRINCIPAL (EXATAMENTE A MESMA DO SEU CÓDIGO) ---
  return (
    <div className={`app-shell min-h-screen flex flex-col md:flex-row font-sans ${isDarkMode ? 'app-dark' : ''}`} style={{ backgroundColor: PALETTE.fundoPagina, color: PALETTE.textoPrincipal }}>
      <style>{`
        .app-dark .bg-white { background-color: #1E293B !important; }
        .app-dark input, .app-dark textarea, .app-dark select { background-color: #1E293B !important; color: #F9FAFB !important; border-color: #334155 !important; }
        .app-shell:not(.app-dark) .text-amber-900, .app-shell:not(.app-dark) .text-amber-800, .app-shell:not(.app-dark) .text-amber-700, .app-shell:not(.app-dark) .text-red-800, .app-shell:not(.app-dark) .text-red-700 { color: #8B5E1A !important; }
        .app-dark .text-black, .app-dark .text-slate-900, .app-dark .text-slate-800, .app-dark .text-slate-700, .app-dark .text-gray-900, .app-dark .text-gray-800 { color: #F9FAFB !important; }
        .app-dark .text-slate-600, .app-dark .text-slate-500, .app-dark .text-gray-600, .app-dark .text-gray-500 { color: #9CA3AF !important; }
        .app-dark .text-emerald-900, .app-dark .text-emerald-800, .app-dark .text-emerald-700, .app-dark .text-emerald-600 { color: #34D399 !important; }
        .app-dark .text-amber-900, .app-dark .text-amber-800, .app-dark .text-amber-700, .app-dark .text-red-800, .app-dark .text-red-700 { color: #F59E0B !important; }
        .app-dark .border, .app-dark .border-t, .app-dark .border-b, .app-dark .border-r, .app-dark .border-l { border-color: #334155; }
        .app-dark [class~="hover:bg-black/5"]:hover { background-color: rgba(255,255,255,.07) !important; }
      `}</style>
      {/* FLOATING HOVER CARD FOR CALENDAR (Portal Strategy) */}
      {hoveredDeadline && (
        <div
          className="fixed z-[9999] w-80 p-3.5 rounded-xl shadow-2xl border space-y-2 pointer-events-none transition-all duration-150"
          style={{
            top: `${hoverPos.y}px`,
            left: `${hoverPos.x}px`,
            backgroundColor: isDarkMode ? '#1E293B' : '#FFFFFF',
            borderColor: isDarkMode ? MENU_PALETTE.linha : PALETTE.bordoPrincipal,
            color: isDarkMode ? '#F9FAFB' : '#111827'
          }}
        >
          <div className="flex justify-between items-start border-b pb-1.5 gap-2" style={{ borderColor: PALETTE.linhasBordas }}>
            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded text-white" style={{ backgroundColor: PALETTE.bordoPrincipal }}>
              {hoveredDeadline.dueTime}h • {hoveredDeadline.type}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: PALETTE.valoresReceber }}>
              {hoveredDeadline.status || 'Pendente'}
            </span>
          </div>

          <h5 className="font-bold text-sm leading-snug" style={{ color: isDarkMode ? '#F5EEE9' : PALETTE.bordoPrincipal }}>
            {hoveredDeadline.title}
          </h5>

          <div className="text-xs space-y-0.5">
            <p><strong style={{ color: PALETTE.textoApoio }}>Cliente:</strong> {hoveredDeadline.client || 'Não informado'}</p>
            <p><strong style={{ color: PALETTE.textoApoio }}>Processo:</strong> {hoveredDeadline.process || 'Não informado'}</p>
            <p><strong style={{ color: PALETTE.textoApoio }}>Local:</strong> {hoveredDeadline.court || 'Não informado'}</p>
          </div>

          <p className="text-[10px] italic border-t pt-1" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}>
            Clique para editar dados ou alterar status
          </p>
        </div>
      )}

      {/* SIDEBAR NAVIGATION: recolhível no desktop e ocultável no celular */}
      <aside
        className={`${mobileMenuOpen ? 'fixed inset-0 z-50 flex w-full overflow-y-auto' : 'hidden'} md:flex ${compact ? 'md:w-20' : 'md:w-64'} md:inset-auto md:z-auto md:overflow-visible border-r flex-shrink-0 flex-col justify-between md:sticky md:top-0 md:h-screen md:self-start md:overflow-hidden transition-[width] duration-200 ease-in-out`}
        style={{ backgroundColor: MENU_PALETTE.fundo, borderColor: MENU_PALETTE.linha }}
        aria-label="Menu principal"
      >
        <div className="md:flex-1 md:min-h-0 md:overflow-y-auto">
          <div className={`${compact ? 'px-2 pt-3 justify-center' : 'px-3 pt-3 justify-end'} flex`}>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={compact ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              title={compact ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              className="inline-flex items-center justify-center gap-2 rounded-lg border p-2 text-xs transition hover:bg-white/10"
              style={{ color: MENU_PALETTE.destaque, borderColor: MENU_PALETTE.linha }}
            >
              {isMobile ? <X size={16} /> : compact ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          </div>
          {/* Header Monogram */}
          <div className={`${compact ? 'px-2 py-4' : 'p-6'} text-center border-b transition-all`} style={{ borderColor: MENU_PALETTE.linha }}>
            <div className={`inline-flex items-center justify-center ${compact ? 'w-11 h-11' : 'w-16 h-16'} rounded-full border-2 shadow-md mb-2 transition-all`} style={{ borderColor: MENU_PALETTE.destaque, backgroundColor: MENU_PALETTE.monograma }} title="Valeska Monteiro">
              <span className={`${compact ? 'text-base' : 'text-xl'} font-serif font-bold tracking-wider`} style={{ color: MENU_PALETTE.destaque }}>
                VM
              </span>
            </div>
            {!compact && (
              <div className="mt-1 text-center">
                <h1 className="font-serif font-bold text-sm tracking-widest uppercase" style={{ color: MENU_PALETTE.destaque }}>
                  VALESKA MONTEIRO
                </h1>
                <p className="text-[10px] tracking-wide mt-0.5" style={{ color: MENU_PALETTE.subtitulo }}>Advocacia e Consultoria Jurídica</p>
              </div>
            )}
          </div>

          {/* Nav Items */}
          <nav className={`${compact ? 'p-2' : 'p-3'} space-y-1`} aria-label="Navegação do escritório">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: Briefcase },
              { id: 'processes', label: 'Processos', icon: FileText },
              { id: 'agenda', label: 'Prazos e Agenda', icon: CalendarIcon },
              { id: 'tasks', label: 'Tarefas', icon: ClipboardList },
              { id: 'crm', label: 'Clientes', icon: Users },
              { id: 'finances', label: 'Financeiro', icon: Wallet },
              { id: 'documents', label: 'Documentos', icon: FolderOpen },
              { id: 'workspace', label: 'Calculadoras', icon: Calculator },
              { id: 'tutorial', label: 'Como usar', icon: HelpCircle }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id || (tab.id === 'crm' && activeTab === 'leads');
              return (
                <button
                  key={tab.id}
                  onClick={() => { setMobileMenuOpen(false); setActiveTab(tab.id); setModuleNotice(''); if (tab.id === 'agenda') setAgendaSubTab('prazos'); if (tab.id === 'workspace') setWorkspaceSubTab('calculadoras'); if (tab.id === 'documents') setDocSubTab('modelos'); }}
                  className={`w-full flex items-center rounded-xl text-xs font-semibold transition ${
                    compact ? 'justify-center px-2 py-3' : 'gap-3 px-4 py-3'
                  } ${isActive ? 'shadow-md font-bold' : 'hover:bg-white/10'}`}
                  style={{
                    backgroundColor: isActive ? MENU_PALETTE.ativo : 'transparent',
                    color: MENU_PALETTE.texto
                  }}
                  title={compact ? tab.label : undefined}
                  aria-label={tab.label}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon size={18} style={{ color: MENU_PALETTE.destaque, flexShrink: 0 }} />
                  {!compact && <span>{tab.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer Info & Botão Sair */}
        <div className={`${compact ? 'p-2' : 'p-4'} border-t flex-shrink-0 text-center text-[10px]`} style={{ borderColor: MENU_PALETTE.linha, color: MENU_PALETTE.destaque }}>
          {!compact && <>
            <p className="font-semibold"></p>
            <p className="mt-0.5 mb-3" style={{ color: MENU_PALETTE.subtitulo }}></p>
          </>}
          <button
            type="button"
            onClick={() => { setMobileMenuOpen(false); setActiveTab('settings'); setModuleNotice(''); }}
            className={`w-full flex items-center ${compact ? 'justify-center' : 'justify-center gap-2'} py-2 px-2 rounded-lg text-xs font-bold mb-2 border transition`}
            style={{ color: MENU_PALETTE.texto, backgroundColor: activeTab === 'settings' ? MENU_PALETTE.ativo : 'transparent', borderColor: MENU_PALETTE.linha }}
            title="Configurações"
            aria-label="Configurações"
          >
            <Settings size={16} /> {!compact && <span>Configurações</span>}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className={`w-full flex items-center ${compact ? 'justify-center' : 'justify-center gap-2'} py-2 px-2 rounded-lg text-xs font-bold border transition`}
            style={{ color: MENU_PALETTE.destaque, backgroundColor: 'rgba(245,238,233,0.06)', borderColor: MENU_PALETTE.linha }}
            title="Sair do Sistema"
            aria-label="Sair do Sistema"
          >
            <LogOut size={16} /> {!compact && <span>Sair do Sistema</span>}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 min-w-0 flex flex-col transition-[width] duration-200">
        {/* Top Header Banner */}
        <header className="md:sticky top-0 z-30 px-4 md:px-6 py-4 md:py-5 border-b flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm" style={{ backgroundColor: MENU_PALETTE.fundo, borderColor: MENU_PALETTE.linha }}>
          <div>
            <h2 className="font-serif font-bold text-lg" style={{ color: '#FFFFFF' }}>
              Advocacia & Consultoria Jurídica
            </h2>
            <p className="text-xs" style={{ color: MENU_PALETTE.subtitulo }}>
              {me ? me.name : 'Dra. Valeska Monteiro'} • Serra / ES
            </p>
            {(() => {
              const hora = lastSavedAt ? new Date(lastSavedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
              const info: Record<string, { cor: string; txt: string }> = {
                local: { cor: '#9CA3AF', txt: 'Salvo neste aparelho' },
                conectando: { cor: '#9CA3AF', txt: 'Conectando à nuvem do escritório...' },
                ok: { cor: '#34D399', txt: `Nuvem conectada${hora ? ` · salvo às ${hora}` : ''}` },
                salvando: { cor: '#FBBF24', txt: 'Salvando na nuvem...' },
                erro: { cor: '#F87171', txt: 'Sem conexão com a nuvem · salvo neste aparelho' },
                conflito: { cor: '#FBBF24', txt: 'Outra advogada salvou primeiro · confira as alterações' },
                semvinculo: { cor: '#F87171', txt: 'Esta conta não está vinculada ao escritório' }
              };
              const c = info[cloudState] || info.local;
              const fixas = ['Carregando', 'Dados locais', 'Salvo neste', 'Verificando acesso', 'Escritório compartilhado', 'Salvo na nuvem', 'Falha na conexão', 'Falha ao salvar', 'Esta conta ainda', 'Outra administradora', 'Dados atualizados'];
              const extra = fixas.some(p => persistenceStatus.startsWith(p)) ? '' : persistenceStatus;
              return (
                <>
                  <p role="status" className="text-[10px] mt-1 flex items-center gap-1" style={{ color: isDarkMode ? '#9CA3AF' : '#D1D5DB' }} title={persistenceStatus}>
                    <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ backgroundColor: c.cor }} />
                    {c.txt}
                  </p>
                  {extra && <p className="text-[10px] mt-0.5" style={{ color: isDarkMode ? '#9CA3AF' : '#D1D5DB' }}>{extra}</p>}
                </>
              );
            })()}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={isMobile ? 'Abrir menu' : isSidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              aria-expanded={isMobile ? mobileMenuOpen : !isSidebarCollapsed}
              title={isSidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              className="px-3 py-2.5 rounded-xl border font-bold text-xs flex items-center justify-center transition hover:brightness-105"
              style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}
            >
              {isMobile ? <MenuIcon size={16} /> : isSidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
            <Notificacoes
              PALETTE={PALETTE}
              me={me}
              processes={processes}
              deadlines={deadlines}
              tasks={tasks}
              entries={financialEntries}
              processMovements={processMovements}
              drafts={Array.isArray(clientMessageDrafts) ? clientMessageDrafts : []}
              avisos={avisos}
              lidas={officeSettings?.notifLidas?.[session?.user?.id || me?.id || 'eu'] || {}}
              setLidas={(fn) => setOfficeSettings((prev: any) => {
                const chaveUsuaria = session?.user?.id || me?.id || 'eu';
                const atual = prev?.notifLidas?.[chaveUsuaria] || {};
                const novo = fn(atual);
                if (JSON.stringify(novo) === JSON.stringify(atual)) return prev;
                const recentes = Object.fromEntries(Object.entries(novo).slice(-400));
                return { ...prev, notifLidas: { ...(prev?.notifLidas || {}), [chaveUsuaria]: recentes } };
              })}
              onMarcarLidos={() => setAvisos(prev => prev.some(a => !a.lido) ? prev.map(a => ({ ...a, lido: true })) : prev)}
              onLimparAvisos={() => setAvisos([])}
              onRemoverAviso={(id) => setAvisos(prev => prev.filter(a => a.id !== id))}
              onAbrir={abrirDaNotificacao}
            />
            <button
              type="button"
              onClick={() => abrirClaude()}
              aria-label="Perguntar ao Claude"
              title="Tirar uma dúvida com o Claude (abre em outra aba)"
              className="px-3 py-2.5 rounded-xl border font-bold text-xs flex items-center gap-2 transition hover:brightness-105"
              style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}
            >
              <Sparkles size={15} style={{ color: PALETTE.dourado }} />
              <span className="hidden sm:inline">Claude</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDarkMode ? 'Ativar modo claro' : 'Ativar modo escuro'}
              title={isDarkMode ? 'Ativar modo claro' : 'Ativar modo escuro'}
              className="px-3 py-2.5 rounded-xl border font-bold text-xs flex items-center gap-2 transition hover:brightness-105"
              style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}
            >
              {isDarkMode ? <Sun size={15} /> : <Moon size={15} />}
              {isDarkMode ? 'Modo claro' : 'Modo escuro'}
            </button>
            <button
              onClick={() => setIsNewProcessOpen(true)}
              className="px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-md hover:brightness-110 transition"
              style={{ backgroundColor: PALETTE.bordoPrincipal, color: '#FFFFFF' }}
            >
              + Novo Processo
            </button>
          </div>
        </header>
        {avisoToast && (
          <div role="status" className="fixed top-[76px] right-4 left-4 sm:left-auto sm:w-[340px] z-50 p-3 rounded-xl border shadow-xl text-xs flex gap-2 items-start" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}>
            <span className="flex-1">{avisoToast}</span>
            <button type="button" onClick={() => setAvisoToast('')} aria-label="Fechar aviso" className="font-bold opacity-60 hover:opacity-100">×</button>
          </div>
        )}

        {(movCheck.running || movCheck.error || movNaoVerificados.length > 0 || movSemDados.length > 0 || movCheck.datajudErro) && (
          <div className="mx-6 mt-4 p-4 rounded-xl border text-xs space-y-1.5" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm">Verificação das movimentações dos processos</strong>
              <button onClick={() => runMovementCheck(false)} disabled={movCheck.running} className="px-3 py-1 rounded-lg text-xs font-bold text-white disabled:opacity-50" style={{ backgroundColor: PALETTE.bordoPrincipal }}>
                {movCheck.running ? 'Verificando...' : 'Verificar agora'}
              </button>
            </div>
            {movCheck.error && <p className="text-red-700 font-bold">{movCheck.error}</p>}
            {movNaoVerificados.length > 0 && !movCheck.running && <p><strong>{movNaoVerificados.length} de {movAtivos.length}</strong> processo(s) sem verificação nas últimas 48 horas. Enquanto isso, a contagem de 30 dias usa só os dados já registrados.</p>}
            {movCheck.datajudErro && <p>Consulta ao CNJ indisponível ({movCheck.datajudErro}). Usando apenas o Gmail.</p>}
            {movSemDados.length > 0 && <p><strong>{movSemDados.length}</strong> processo(s) sem nenhuma movimentação localizada no Gmail nem no CNJ; a contagem deles parte da data em que entraram no sistema: {movSemDados.slice(0, 6).map((p: any) => p.number).join(', ')}{movSemDados.length > 6 ? ` e mais ${movSemDados.length - 6}` : ''}.</p>}
          </div>
        )}

        {inactivityAlerts.length > 0 && (
          <div className="mx-6 mt-4 p-4 rounded-xl border" style={{ backgroundColor: '#FFF7ED', borderColor: '#FDBA74', color: '#9A3412' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm">
                {inactivityAlerts.length === 1 ? '1 processo precisa de movimentação' : `${inactivityAlerts.length} processos precisam de movimentação`}: {INACTIVITY_LIMIT_DAYS} dias ou mais sem nenhuma movimentação ou diligência.
              </strong>
              <div className="flex gap-2">
                {typeof Notification !== 'undefined' && Notification.permission === 'default' && (
                  <button onClick={handleEnableBrowserAlerts} className="px-3 py-1 rounded-lg text-xs font-bold border" style={{ borderColor: '#9A3412' }}>Ativar aviso no navegador</button>
                )}
                <button onClick={() => setInactivityOpen((v) => !v)} className="px-3 py-1 rounded-lg text-xs font-bold border" style={{ borderColor: '#9A3412' }}>{inactivityOpen ? 'Ocultar lista' : 'Ver lista'}</button>
              </div>
            </div>
            {inactivityOpen && (
              <div className="mt-3 space-y-2 overflow-y-auto" style={{ maxHeight: 220 }}>
                {inactivityAlerts.map((a) => (
                  <div key={a.proc.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-white border text-xs" style={{ borderColor: '#FED7AA', color: PALETTE.textoPrincipal }}>
                    <div>
                      <span className="font-mono font-bold">{a.proc.number}</span> · {a.proc.client}
                      <div style={{ color: PALETTE.textoApoio }}>{a.dias} dias sem movimentação (última em {a.ultima.toLocaleDateString('pt-BR')})</div>
                    </div>
                    <button onClick={() => handleRegisterMovement(a.proc)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white" style={{ backgroundColor: PALETTE.bordoPrincipal }}>Registrar movimentação</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Dynamic Tab Body */}
        <div className="p-6 flex-1 overflow-y-auto">
          {activeTab === 'agenda' && (
            <div className="flex flex-wrap gap-2 mb-5 p-1 rounded-xl border w-fit" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
              {[{ id: 'prazos', label: 'Prazos' }, { id: 'agenda', label: 'Agenda' }, { id: 'varredura', label: scannedPush.some((s: any) => scanStatusOf(s) === 'pendente') ? `Intimações do Gmail (${scannedPush.filter((s: any) => scanStatusOf(s) === 'pendente').length})` : 'Intimações do Gmail' }].map(item => (
                <button key={item.id} onClick={() => setAgendaSubTab(item.id)} className="px-3 py-2 rounded-lg text-xs font-bold transition" style={{ backgroundColor: agendaSubTab === item.id ? PALETTE.bordoPrincipal : 'transparent', color: agendaSubTab === item.id ? '#FFFFFF' : PALETTE.textoPrincipal }}>
                  {item.label}
                </button>
              ))}
            </div>
          )}
          {(activeTab === 'crm' || activeTab === 'leads') && (
            <div className="flex flex-wrap gap-2 mb-5 p-1 rounded-xl border w-fit" role="tablist" aria-label="Clientes" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
              {[{ id: 'crm', label: `Clientes ativos (${clients.length})` }, { id: 'leads', label: `Em captação (${leads.filter((l: any) => !CONVERTED_STAGES.includes(l.stage) && l.stage !== 'Perdido').length})` }].map(item => (
                <button key={item.id} type="button" role="tab" aria-selected={activeTab === item.id} onClick={() => { setActiveTab(item.id); setModuleNotice(''); }} className="px-3 py-2 rounded-lg text-xs font-bold transition" style={{ backgroundColor: activeTab === item.id ? PALETTE.bordoPrincipal : 'transparent', color: activeTab === item.id ? '#FFFFFF' : PALETTE.textoPrincipal }}>
                  {item.label}
                </button>
              ))}
            </div>
          )}
          {activeTab === 'documents' && (
            <div className="flex flex-wrap gap-2 mb-5 p-1 rounded-xl border w-fit" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
              {[{ id: 'modelos', label: 'Modelos de peças' }, { id: 'arquivos', label: 'Arquivos do escritório' }].map(item => (
                <button key={item.id} onClick={() => setDocSubTab(item.id)} className="px-3 py-2 rounded-lg text-xs font-bold transition" style={{ backgroundColor: docSubTab === item.id ? PALETTE.bordoPrincipal : 'transparent', color: docSubTab === item.id ? '#FFFFFF' : PALETTE.textoPrincipal }}>
                  {item.label}
                </button>
              ))}
            </div>
          )}
          {activeTab === 'dashboard' && (
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4" role="tablist" aria-label="Tipo de painel">
              <div className="flex gap-2">
                {([['meu', me ? `Meu painel · ${me.short}` : 'Meu painel'], ['escritorio', 'Painel do escritório']] as const).map(([k, label]) => (
                  <button key={k} type="button" role="tab" aria-selected={dashView === k} onClick={() => setDashView(k)} className="px-4 py-2 rounded-full text-xs font-bold border transition" style={{ backgroundColor: dashView === k ? PALETTE.bordoPrincipal : 'transparent', color: dashView === k ? '#FFFFFF' : PALETTE.textoPrincipal, borderColor: dashView === k ? PALETTE.bordoPrincipal : PALETTE.linhasBordas }}>{label}</button>
                ))}
              </div>
              {me && <p className="text-[11px]" style={{ color: PALETTE.textoApoio }}>Entrou como <strong>{me.name}</strong>{!memberByEmail(team, session?.user?.email) && <> · <button type="button" onClick={() => chooseMe('')} className="underline">trocar</button></>}</p>}
            </div>
          )}

          {activeTab === 'dashboard' && dashView === 'meu' && !me && (
            <div className="rounded-2xl border p-6 space-y-3 max-w-xl" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
              <h3 className="font-serif font-bold text-lg">Quem está usando o sistema?</h3>
              <p className="text-xs" style={{ color: PALETTE.textoApoio }}>Não reconheci o seu e-mail de login. Escolha seu nome para ver o seu painel. Para o sistema reconhecer sozinho nas próximas vezes, cadastre o seu e-mail em Configurações, na parte Equipe.</p>
              <div className="flex gap-2">{team.map(m => <button key={m.id} type="button" onClick={() => chooseMe(m.id)} className="px-4 py-2 rounded-xl text-xs font-bold text-white" style={{ backgroundColor: PALETTE.bordoPrincipal }}>{m.name}</button>)}</div>
            </div>
          )}

          {activeTab === 'dashboard' && dashView === 'meu' && me && (
            <MeuPainel PALETTE={PALETTE} me={me} team={team} processes={processes} deadlines={deadlines} tasks={tasks} processMovements={processMovements} drafts={Array.isArray(clientMessageDrafts) ? clientMessageDrafts : []} inactivityLimitDays={INACTIVITY_LIMIT_DAYS} dateLabel={dashboardDateLabel} onGo={(tab) => { setActiveTab(tab); setModuleNotice(''); if (tab === 'agenda') setAgendaSubTab('prazos'); }} />
          )}

          {/* TAB 1: DASHBOARD EXECUTIVO — layout inspirado no painel de referência */}
          {activeTab === 'dashboard' && dashView === 'escritorio' && (
            <div className="space-y-4 md:space-y-5" style={{ color: PALETTE.textoPrincipal }}>
              <EquipeResumo PALETTE={PALETTE} team={team} processes={processes} deadlines={deadlines} tasks={tasks} />
              {/* Título e ações rápidas */}
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <h3 className="font-serif text-2xl md:text-[28px] leading-tight" style={{ color: PALETTE.textoPrincipal }}>Painel do escritório</h3>
                  <p className="mt-1 text-xs" style={{ color: PALETTE.textoApoio }}>{dashboardDateLabel}</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
                  <label className="flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs min-w-0 sm:min-w-[260px]" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}>
                    <Search size={14} />
                    <input
                      type="search"
                      value={dashboardSearch}
                      onChange={(e) => setDashboardSearch(e.target.value)}
                      placeholder="Buscar processo, cliente ou prazo"
                      aria-label="Buscar processo, cliente ou prazo no painel"
                      className="w-full min-w-0 bg-transparent outline-none placeholder:opacity-70"
                      style={{ color: PALETTE.textoPrincipal }}
                    />
                    {dashboardSearch && <button type="button" onClick={() => setDashboardSearch('')} aria-label="Limpar busca" className="shrink-0" style={{ color: PALETTE.textoApoio }}><X size={13} /></button>}
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsNewProcessOpen(true)}
                    className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-105"
                    style={{ backgroundColor: PALETTE.bordoPrincipal }}
                  >
                    <Plus size={14} /> Novo processo
                  </button>
                </div>
              </div>

              {/* Indicadores principais */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <div className="rounded-2xl border p-4 min-h-[104px] flex flex-col justify-between" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                  <div className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: PALETTE.textoApoio }}>Processos ativos</div>
                  <div className="text-3xl font-serif leading-none" style={{ color: PALETTE.textoPrincipal }}>{processes.filter((item) => !/arquivado|encerrado|baixado/i.test(String(item.status || ''))).length}</div>
                  <div className="text-[10px] flex items-center gap-1" style={{ color: PALETTE.valoresReceber }}><Briefcase size={11} /> Carteira do escritório</div>
                </div>
                <div className="rounded-2xl border p-4 min-h-[104px] flex flex-col justify-between" style={{ backgroundColor: PALETTE.caixaTotal, borderColor: PALETTE.bordoPrincipal }}>
                  <div className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: PALETTE.textoApoio }}>Prazos nos próximos 7 dias</div>
                  <div className="text-3xl font-serif leading-none" style={{ color: PALETTE.textoPrincipal }}>{dashboardNextWeekCount}</div>
                  <div className="text-[10px] font-semibold" style={{ color: PALETTE.descontos }}>{dashboardNextWeekCount ? 'Acompanhe as próximas entregas' : 'Nenhum prazo nos próximos 7 dias'}</div>
                </div>
                <div className="rounded-2xl border p-4 min-h-[104px] flex flex-col justify-between" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                  <div className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: PALETTE.textoApoio }}>Audiências no mês</div>
                  <div className="text-3xl font-serif leading-none" style={{ color: PALETTE.textoPrincipal }}>{dashboardAudiencesThisMonth}</div>
                  <div className="text-[10px]" style={{ color: PALETTE.textoApoio }}>Compromissos identificados na agenda</div>
                </div>
                <div className="rounded-2xl border p-4 min-h-[104px] flex flex-col justify-between" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                  <div className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: PALETTE.textoApoio }}>Honorários a receber</div>
                  <div className="text-2xl md:text-[27px] font-serif leading-none" style={{ color: PALETTE.textoPrincipal }}>{financeSummary(financialEntries).aReceber.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}</div>
                  <div className="text-[10px] font-semibold" style={{ color: PALETTE.valoresReceber }}>{financeSummary(financialEntries).aReceberVencido > 0 ? `${brlFmt(financeSummary(financialEntries).aReceberVencido)} já vencidos` : 'Nenhum valor vencido'}</div>
                </div>
              </div>

              {/* Painéis principais: prazos, honorários e agenda */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                {/* Prazos e intimações */}
                <section className="lg:col-span-5 rounded-2xl border p-4 md:p-5 min-w-0" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <h4 className="font-serif text-base" style={{ color: PALETTE.textoPrincipal }}>Prazos e intimações</h4>
                      <p className="text-[10px] mt-0.5" style={{ color: PALETTE.textoApoio }}>Contagem em dias úteis quando cadastrada</p>
                    </div>
                    <button type="button" onClick={() => setActiveTab('agenda')} className="text-[10px] font-semibold whitespace-nowrap hover:underline" style={{ color: PALETTE.bordoPrincipal }}>Ver agenda</button>
                  </div>
                  <div className="divide-y" style={{ borderColor: PALETTE.linhasBordas }}>
                    {dashboardVisibleDeadlines.length ? dashboardVisibleDeadlines.map((item) => {
                      const dueDate = item.dueDate ? new Date(`${item.dueDate}T00:00:00`) : null;
                      const dueDay = dueDate ? dueDate.toLocaleDateString('pt-BR', { day: '2-digit' }) : '—';
                      const dueMonth = dueDate ? dueDate.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase() : 'S/D';
                      const daysToDue = dueDate ? Math.round((dueDate.getTime() - dashboardToday.getTime()) / 86400000) : null;
                      const dueLabel = item.completed || item.status === 'Finalizado' ? 'Concluído' : daysToDue === null ? 'Sem data' : daysToDue < 0 ? 'Vencido' : daysToDue === 0 ? 'Hoje' : daysToDue === 1 ? 'Amanhã' : `${daysToDue} dias`;
                      const dueColor = item.completed || item.status === 'Finalizado' ? PALETTE.valoresReceber : daysToDue !== null && daysToDue <= 1 ? PALETTE.descontos : PALETTE.bordoPrincipal;
                      return (
                        <button type="button" key={item.id} onClick={() => setSelectedDeadlineModal({ ...item })} className="w-full py-3 flex items-center gap-3 text-left rounded-lg px-1 transition hover:bg-black/[0.025]" style={{ color: PALETTE.textoPrincipal }}>
                          <span className="w-10 h-11 shrink-0 rounded-lg flex flex-col items-center justify-center" style={{ backgroundColor: PALETTE.fundoPagina, color: PALETTE.textoApoio }}>
                            <span className="text-sm font-serif leading-none">{dueDay}</span>
                            <span className="text-[8px] font-semibold mt-1">{dueMonth}</span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-bold leading-snug truncate">{item.title}</span>
                            <span className="block text-[10px] mt-1 truncate" style={{ color: PALETTE.textoApoio }}>{item.client || 'Cliente não informado'}{item.process ? ` · Proc. ${item.process}` : ''}</span>
                          </span>
                          <span className="shrink-0 rounded-full px-2 py-1 text-[9px] font-semibold" style={{ backgroundColor: `${dueColor}20`, color: dueColor }}>{dueLabel}</span>
                        </button>
                      );
                    }) : (
                      <div className="py-10 text-center text-xs" style={{ color: PALETTE.textoApoio }}>{dashboardSearch ? 'Nenhum prazo corresponde à busca.' : 'Nenhum prazo cadastrado.'}</div>
                    )}
                  </div>
                  <button type="button" onClick={() => setIsNewDeadlineOpen(true)} className="mt-3 w-full rounded-xl border px-3 py-2.5 text-xs font-semibold transition hover:brightness-95" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.bordoPrincipal }}>+ Cadastrar prazo ou compromisso</button>
                </section>

                {/* Honorários e distribuição por área */}
                <div className="lg:col-span-4 flex flex-col gap-3 min-w-0">
                  <section className="rounded-2xl border p-4 md:p-5 min-w-0" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                    <div className="mb-3">
                      <h4 className="font-serif text-base" style={{ color: PALETTE.textoPrincipal }}>Honorários por processo</h4>
                      <p className="text-[10px] mt-0.5" style={{ color: PALETTE.textoApoio }}>Comparativo do valor da causa e honorários lançados no Financeiro</p>
                    </div>
                    {dashboardChartProcesses.length ? (
                      <>
                        <div className="h-[132px] flex items-end justify-around gap-2 px-1 border-b" style={{ borderColor: PALETTE.linhasBordas }}>
                          {dashboardChartProcesses.map((item, index) => {
                            const causeValue = Number(item.value || 0);
                            const feesValue = Number(item.honorarios || 0);
                            const causeHeight = Math.max(5, Math.round((causeValue / dashboardChartMax) * 100));
                            const feesHeight = Math.max(5, Math.round((feesValue / dashboardChartMax) * 100));
                            const label = String(item.client || item.number || `Caso ${index + 1}`).trim().split(/\s+/)[0].slice(0, 8);
                            return (
                              <div key={item.id} className="flex flex-col items-center justify-end h-full min-w-0 flex-1 gap-1">
                                <div className="flex items-end justify-center gap-1 h-[108px] w-full">
                                  <div title={`Valor da causa: ${causeValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`} className="rounded-t-sm w-3 max-w-[35%]" style={{ height: `${causeHeight}%`, backgroundColor: PALETTE.bordoPrincipal, minHeight: 4 }} />
                                  <div title={`Honorários: ${feesValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`} className="rounded-t-sm w-3 max-w-[35%]" style={{ height: `${feesHeight}%`, backgroundColor: PALETTE.valoresReceber, minHeight: 4 }} />
                                </div>
                                <span className="text-[8px] sm:text-[9px] truncate max-w-full" style={{ color: PALETTE.textoApoio }}>{label}</span>
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[9px]" style={{ color: PALETTE.textoApoio }}>
                          <span className="inline-flex items-center gap-1.5"><span className="inline-block w-2 h-2 rounded-sm" style={{ backgroundColor: PALETTE.bordoPrincipal }} />Valor da causa</span>
                          <span className="inline-flex items-center gap-1.5"><span className="inline-block w-2 h-2 rounded-sm" style={{ backgroundColor: PALETTE.valoresReceber }} />Honorários</span>
                        </div>
                      </>
                    ) : <div className="py-8 text-center text-xs" style={{ color: PALETTE.textoApoio }}>Cadastre processos para visualizar o comparativo.</div>}
                  </section>

                  <section className="rounded-2xl border p-4 md:p-5" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                    <h4 className="font-serif text-base" style={{ color: PALETTE.textoPrincipal }}>Processos por área</h4>
                    <p className="text-[10px] mt-0.5 mb-3" style={{ color: PALETTE.textoApoio }}>{processes.length} processos na carteira</p>
                    <div className="space-y-3">
                      {dashboardAreaData.map((area) => (
                        <div key={area.label} className="grid grid-cols-[minmax(78px,1fr)_minmax(70px,1.4fr)_22px] gap-2 items-center">
                          <span className="text-[10px] truncate" style={{ color: PALETTE.textoPrincipal }}>{area.label}</span>
                          <span className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: PALETTE.fundoPagina }}><span className="block h-full rounded-full" style={{ width: `${Math.max(6, (area.count / dashboardAreaMax) * 100)}%`, backgroundColor: PALETTE.bordoPrincipal }} /></span>
                          <span className="text-[10px] font-bold text-right" style={{ color: PALETTE.textoPrincipal }}>{area.count}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                {/* Agenda e atividade recente */}
                <div className="lg:col-span-3 flex flex-col gap-3 min-w-0">
                  <section className="rounded-2xl border p-4 md:p-5" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                    <div className="mb-3">
                      <h4 className="font-serif text-base" style={{ color: PALETTE.textoPrincipal }}>Agenda da semana</h4>
                      <p className="text-[10px] mt-0.5" style={{ color: PALETTE.textoApoio }}>Audiências e atendimentos</p>
                    </div>
                    <div className="space-y-1">
                      {dashboardUpcomingAgenda.length ? dashboardUpcomingAgenda.map((item) => {
                        const date = new Date(`${item.dueDate}T00:00:00`);
                        return (
                          <button type="button" key={item.id} onClick={() => setSelectedDeadlineModal({ ...item })} className="w-full flex items-start gap-2.5 py-2.5 border-b last:border-b-0 text-left rounded-md hover:bg-black/[0.025]" style={{ borderColor: PALETTE.linhasBordas }}>
                            <span className="w-9 h-10 shrink-0 rounded-lg flex flex-col items-center justify-center" style={{ backgroundColor: PALETTE.fundoPagina, color: PALETTE.textoApoio }}><span className="font-serif text-sm leading-none">{date.toLocaleDateString('pt-BR', { day: '2-digit' })}</span><span className="text-[8px] mt-1">{date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase()}</span></span>
                            <span className="min-w-0 flex-1"><span className="block text-[10px] font-bold leading-snug">{item.title}</span><span className="block text-[9px] mt-1 truncate" style={{ color: PALETTE.textoApoio }}>{item.dueTime || 'Horário não informado'} · {item.court || item.client || 'Compromisso'}</span></span>
                          </button>
                        );
                      }) : <div className="py-5 text-center text-xs" style={{ color: PALETTE.textoApoio }}>Agenda livre. Cadastre um compromisso para exibi-lo aqui.</div>}
                    </div>
                    <button type="button" onClick={() => setActiveTab('agenda')} className="mt-2 text-[10px] font-semibold hover:underline" style={{ color: PALETTE.bordoPrincipal }}>Abrir agenda completa</button>
                  </section>

                  <section className="rounded-2xl border p-4 md:p-5 min-w-0" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                    <div className="mb-3">
                      <h4 className="font-serif text-base" style={{ color: PALETTE.textoPrincipal }}>Atividade recente</h4>
                      <p className="text-[10px] mt-0.5" style={{ color: PALETTE.textoApoio }}>Últimas movimentações registradas</p>
                    </div>
                    <div className="space-y-3">
                      {dashboardRecentNotifications.map((item) => (
                        <div key={item.id} className="border-b pb-2.5 last:border-b-0 last:pb-0" style={{ borderColor: PALETTE.linhasBordas }}>
                          <div className="flex items-start justify-between gap-2"><span className="text-[10px] font-bold" style={{ color: PALETTE.textoPrincipal }}>Intimação recebida</span><span className="rounded-full px-2 py-0.5 text-[8px] font-semibold shrink-0" style={{ backgroundColor: `${PALETTE.bordoPrincipal}20`, color: PALETTE.bordoPrincipal }}>Nova</span></div>
                          <p className="text-[9px] mt-1 leading-snug" style={{ color: PALETTE.textoApoio }}>Proc. {item.process} · {item.date}</p>
                        </div>
                      ))}
                      {tasks.slice(0, Math.max(0, 3 - dashboardRecentNotifications.length)).map((task) => (
                        <div key={task.id} className="border-b pb-2.5 last:border-b-0 last:pb-0" style={{ borderColor: PALETTE.linhasBordas }}>
                          <div className="flex items-start justify-between gap-2"><span className="text-[10px] font-bold" style={{ color: PALETTE.textoPrincipal }}>{task.title}</span><span className="rounded-full px-2 py-0.5 text-[8px] font-semibold shrink-0" style={{ backgroundColor: task.status === 'Concluída' ? `${PALETTE.valoresReceber}20` : `${PALETTE.dourado}20`, color: task.status === 'Concluída' ? PALETTE.valoresReceber : PALETTE.dourado }}>{task.status}</span></div>
                          <p className="text-[9px] mt-1" style={{ color: PALETTE.textoApoio }}>{task.dueDate ? `Prazo: ${new Date(`${task.dueDate}T00:00:00`).toLocaleDateString('pt-BR')}` : 'Tarefa sem data definida'}</p>
                        </div>
                      ))}
                      {!dashboardRecentNotifications.length && !tasks.length && <p className="text-xs py-3" style={{ color: PALETTE.textoApoio }}>Ainda não há movimentações registradas.</p>}
                    </div>
                    <button type="button" onClick={() => { setActiveTab('agenda'); setAgendaSubTab('varredura'); }} className="mt-3 text-[10px] font-semibold hover:underline" style={{ color: PALETTE.bordoPrincipal }}>Ver varredura e notificações</button>
                  </section>
                </div>
              </div>
              <div className="space-y-5 pt-2">
              <div><h3 className="font-serif font-bold text-lg" style={{ color: PALETTE.textoPrincipal }}>Números do escritório</h3><p className="text-xs mt-1" style={{ color: PALETTE.textoApoio }}>Contatos, clientes e financeiro em um só lugar.</p></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {[{ label: 'Processos cadastrados', value: processes.length }, { label: 'Clientes cadastrados', value: clients.length }, { label: 'Contratos fechados', value: leads.filter(l => CONVERTED_STAGES.includes(l.stage)).length }, { label: 'Contatos que viraram clientes', value: `${leads.length ? Math.round(leads.filter(l => CONVERTED_STAGES.includes(l.stage)).length / leads.length * 100) : 0}%` }].map(kpi => <div key={kpi.label} className="p-4 rounded-xl border" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}><p className="text-[10px] uppercase font-bold" style={{ color: PALETTE.textoApoio }}>{kpi.label}</p><p className="text-2xl font-serif mt-2" style={{ color: PALETTE.textoPrincipal }}>{kpi.value}</p></div>)}
              </div>
              <div className="grid grid-cols-1 gap-4">
                <section className="p-5 rounded-2xl border space-y-3" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}><h4 className="font-serif font-bold" style={{ color: PALETTE.textoPrincipal }}>Resumo financeiro por status</h4>{['Recebido','Pendente','Atrasado','Pago'].map(status => { const amount = financialEntries.filter(e => e.status === status).reduce((sum,e) => sum + Number(e.amount || 0), 0); return <div key={status} className="flex justify-between py-2 border-b text-xs" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}><span>{status}</span><strong>R$ {amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></div>; })}</section>
              </div>
              <section className="p-5 rounded-2xl border space-y-3" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}><h4 className="font-serif font-bold" style={{ color: PALETTE.textoPrincipal }}>Contatos por origem e motivos de perda</h4><div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div>{['Indicação','WhatsApp','Instagram','Site','Google','Outro'].map(o => <div key={o} className="flex justify-between py-1.5 border-b text-xs" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}><span>{o}</span><strong>{leads.filter((l: any) => l.source === o).length}</strong></div>)}</div><div>{LOST_REASONS.map(r => <div key={r} className="flex justify-between py-1.5 border-b text-xs" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}><span>{r}</span><strong>{leads.filter((l: any) => l.stage === 'Perdido' && l.lostReason === r).length}</strong></div>)}</div></div></section>
              <section className="p-5 rounded-2xl border space-y-3" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}><h4 className="font-serif font-bold" style={{ color: PALETTE.textoPrincipal }}>Funil de captação</h4>{FUNNEL_STAGES.map(stage => <div key={stage} className="flex items-center gap-3"><span className="w-36 text-xs" style={{ color: PALETTE.textoPrincipal }}>{stage}</span><div className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: PALETTE.linhasBordas }}><div className="h-full rounded-full" style={{ width: `${leads.length ? leads.filter(l => l.stage === stage).length / leads.length * 100 : 0}%`, backgroundColor: PALETTE.bordoPrincipal }} /></div><strong className="w-6 text-right text-xs" style={{ color: PALETTE.textoPrincipal }}>{leads.filter(l => l.stage === stage).length}</strong></div>)}</section>
              </div>
              <p className="text-[9px] text-right" style={{ color: PALETTE.textoApoio }}>Indicadores calculados a partir dos dados cadastrados neste sistema.</p>
            </div>
          )}

          {/* SUBABA: PRAZOS E INTIMAÇÕES */}
          {activeTab === 'agenda' && agendaSubTab === 'prazos' && (
            <PrazosView PALETTE={PALETTE} deadlines={deadlines} processes={processes} team={team} me={me} businessDaysUntil={(iso: string, d: any) => diasUteisAte(iso, ctxDoPrazo(d), feriadosCustom)} onOpen={(item: any) => setSelectedDeadlineModal(item)} onNew={() => setIsNewDeadlineOpen(true)} />
          )}

          {/* TAB: VARREDURA, agora dentro de Prazos e Agenda */}
          {activeTab === 'agenda' && agendaSubTab === 'varredura' && (
            <div className="p-6 rounded-2xl border space-y-6" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-4" style={{ borderColor: PALETTE.linhasBordas }}>
                <div>
                  <h3 className="font-serif font-bold text-lg" style={{ color: PALETTE.textoPrincipal }}>
                    Intimações e publicações do Gmail
                  </h3>
                  <p className="text-xs" style={{ color: PALETTE.textoApoio }}>
                    Seu Gmail é verificado automaticamente a cada 30 minutos. Publicações ficam para sua análise; nenhum prazo é confirmado ou lançado automaticamente.
                  </p>
                </div>

                <button
                  onClick={() => handleRunScan(false)}
                  disabled={isScanning}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs text-white flex items-center gap-2 shadow hover:brightness-110 transition shrink-0 disabled:opacity-50"
                  style={{ backgroundColor: PALETTE.bordoPrincipal }}
                >
                  <Search size={15} /> {isScanning ? 'Varrendo Sistemas...' : 'Executar Nova Varredura'}
                </button>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'pendentes', label: `Não lidas (${scanCounts.pendentes})` },
                    { id: 'lidas', label: `Lidas (${scanCounts.lidas})` },
                    { id: 'agenda', label: `Na agenda (${scanCounts.agenda})` },
                    { id: 'todas', label: `Todas (${scanCounts.todas})` }
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setScanFilter(f.id)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold border transition"
                      style={{ backgroundColor: scanFilter === f.id ? PALETTE.bordoPrincipal : 'transparent', color: scanFilter === f.id ? '#FFFFFF' : PALETTE.textoPrincipal, borderColor: scanFilter === f.id ? PALETTE.bordoPrincipal : PALETTE.linhasBordas }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={scanSearch}
                    onChange={(e) => setScanSearch(e.target.value)}
                    placeholder="Buscar por processo, assunto ou texto"
                    aria-label="Buscar nas publicações"
                    className="px-3 py-1.5 rounded-lg border text-xs w-full sm:w-64"
                    style={{ borderColor: PALETTE.linhasBordas, backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal }}
                  />
                  {scanCounts.pendentes > 0 && (
                    <button onClick={handleMarkAllScanRead} className="px-3 py-1.5 rounded-lg text-xs font-bold border" style={{ borderColor: PALETTE.bordoPrincipal, color: PALETTE.bordoPrincipal }}>
                      Marcar todas como lidas
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {scanVisible.map((item: any) => {
                  const st = scanStatusOf(item);
                  return (
                  <div key={item.id} className="p-4 rounded-xl border bg-white shadow-sm space-y-2" style={{ borderColor: PALETTE.linhasBordas, borderLeftWidth: 4, borderLeftColor: st === 'pendente' ? PALETTE.bordoPrincipal : PALETTE.linhasBordas, opacity: st === 'pendente' ? 1 : 0.85 }}>
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded" style={{ backgroundColor: `${PALETTE.dourado}30`, color: PALETTE.bordoEscuro }}>
                            {item.court}
                          </span>
                          {st === 'pendente' && <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded text-white" style={{ backgroundColor: PALETTE.bordoPrincipal }}>Não lida</span>}
                          {st === 'lida' && <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded border" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}>Lida</span>}
                          {st === 'agenda' && <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">Na agenda{item.agendaDate ? ` em ${item.agendaDate.split('-').reverse().join('/')}` : ''}</span>}
                        </div>
                        <h4 className="font-bold text-sm mt-1" style={{ color: PALETTE.textoPrincipal }}>{item.title}</h4>
                        <p className="text-xs font-mono" style={{ color: PALETTE.textoPrincipal }}>Proc: {item.process}</p>
                      </div>
                      <span className="text-xs font-mono font-bold" style={{ color: PALETTE.textoApoio }}>{item.date}</span>
                    </div>

                    <p className="text-xs p-2.5 rounded border italic" style={{ backgroundColor: PALETTE.fundoPagina, borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}>
                      "{item.snippet}"
                    </p>
                    {st !== 'agenda' && item.candidateDeadline && <div className="text-xs p-2.5 rounded-lg border" style={{ backgroundColor: '#FFF7ED', borderColor: '#FED7AA', color: '#9A3412' }}><strong>Possível prazo identificado:</strong> {item.candidateDeadline.dueDate.split('-').reverse().join('/')} · {item.candidateDeadline.type === 'FATAL' ? 'Prazo' : 'Compromisso'}. <strong>Ainda não confirmado.</strong> Confira o teor da publicação, termo inicial, regra de contagem e calendário do tribunal antes de incluir na agenda.</div>}

                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      {st === 'pendente' && (
                        <button
                          onClick={() => handleMarkScanRead(item.id, true)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 hover:bg-black/5 transition"
                          style={{ borderColor: PALETTE.bordoPrincipal, color: PALETTE.bordoPrincipal }}
                        >
                          Marcar como lida
                        </button>
                      )}
                      {st === 'lida' && (
                        <button
                          onClick={() => handleMarkScanRead(item.id, false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold border hover:bg-black/5 transition"
                          style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}
                        >
                          Marcar como não lida
                        </button>
                      )}
                      {st === 'agenda' ? (
                        <button
                          onClick={() => handleOpenScanInAgenda(item)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold text-white flex items-center gap-1.5 shadow hover:brightness-110 transition"
                          style={{ backgroundColor: PALETTE.bordoPrincipal }}
                        >
                          <CalendarIcon size={14} /> Ver na Agenda
                        </button>
                      ) : (
                        <button
                          onClick={() => handleMoveScanToAgenda(item)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold text-white flex items-center gap-1.5 shadow hover:brightness-110 transition"
                          style={{ backgroundColor: PALETTE.bordoPrincipal }}
                        >
                          <CalendarIcon size={14} /> Conferir e adicionar à Agenda
                        </button>
                      )}
                    </div>
                  </div>
                  );
                })}

                {scanVisible.length === 0 && (
                  <div className="text-center py-8 text-xs italic" style={{ color: PALETTE.textoApoio }}>
                    {scannedPush.length === 0
                      ? 'Nenhuma publicação recebida ainda.'
                      : scanSearchTerm
                        ? 'Nenhuma publicação encontrada para essa busca.'
                        : scanFilter === 'pendentes'
                          ? 'Nenhuma publicação não lida. As anteriores estão salvas nas abas Lidas, Na agenda e Todas.'
                          : 'Nenhuma publicação nesta aba.'}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: GESTÃO DE PROCESSOS */}
          {activeTab === 'processes' && (
            <div className="p-6 rounded-2xl border space-y-6" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
              <div className="flex justify-between items-center border-b pb-4" style={{ borderColor: PALETTE.linhasBordas }}>
                <div>
                  <h3 className="font-serif font-bold text-lg" style={{ color: PALETTE.textoPrincipal }}>
                    Gestão de Processos
                  </h3>
                  <p className="text-xs" style={{ color: PALETTE.textoApoio }}>
                    Listagem e acompanhamento das ações ativas do escritório.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 items-center">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: PALETTE.textoApoio }}>
                    Ordenar por
                    <select aria-label="Ordenar processos" value={processSort} onChange={(e) => { const v = e.target.value as any; setProcessSort(v); try { localStorage.setItem('vm-process-sort', v); } catch { /* sem armazenamento */ } }} className="p-2 border rounded-lg text-xs font-normal" style={{ borderColor: PALETTE.linhasBordas, backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal }}>
                      <option value="area">Área</option>
                      <option value="movimentacao">Movimentação mais recente</option>
                      <option value="numero">Número do processo</option>
                      <option value="cliente">Cliente (A-Z)</option>
                    </select>
                  </label>
                  <button
                    onClick={() => runMovementCheck(false)}
                    disabled={movCheck.running}
                    className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border shadow-sm hover:brightness-95 transition disabled:opacity-50"
                    style={{ borderColor: PALETTE.bordoPrincipal, color: PALETTE.bordoPrincipal, backgroundColor: PALETTE.fundoCartoes }}
                  >
                    <Search size={15} /> {movCheck.running ? 'Verificando...' : 'Verificar movimentações'}
                  </button>
                  <button
                    onClick={handleImportProcesses}
                    className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border shadow-sm hover:brightness-95 transition"
                    style={{ borderColor: PALETTE.bordoPrincipal, color: PALETTE.bordoPrincipal, backgroundColor: PALETTE.fundoCartoes }}
                  >
                    <Search size={15} /> Importar do Gmail
                  </button>
                  <button
                    onClick={() => setIsNewProcessOpen(true)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow hover:brightness-110 transition"
                    style={{ backgroundColor: PALETTE.bordoPrincipal }}
                  >
                    <Plus size={15} /> Adicionar Processo
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Filtrar por área">
                {['Todas', ...PROCESS_AREAS].map(a => {
                  const n = a === 'Todas' ? processes.length : processes.filter((p: any) => processArea(p) === a).length;
                  return (
                    <button key={a} type="button" onClick={() => setAreaFilter(a)} aria-pressed={areaFilter === a} className="px-3 py-2 rounded-lg border text-xs font-bold transition" style={{ backgroundColor: areaFilter === a ? PALETTE.bordoPrincipal : 'transparent', color: areaFilter === a ? '#FFFFFF' : PALETTE.textoPrincipal, borderColor: areaFilter === a ? PALETTE.bordoPrincipal : PALETTE.linhasBordas }}>{a} ({n})</button>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 gap-4">
                {sortedProcesses().map((proc, idx, arr) => (
                  <React.Fragment key={proc.id}>
                  {processSort === 'area' && (idx === 0 || processArea(arr[idx - 1]) !== processArea(proc)) && (
                    <h4 className="text-[11px] font-bold uppercase tracking-wider pt-2" style={{ color: PALETTE.bordoPrincipal }}>{processArea(proc)} · {arr.filter((x: any) => processArea(x) === processArea(proc)).length}</h4>
                  )}
                  <div id={`proc-${proc.id}`} className="p-4 rounded-xl border bg-white shadow-sm space-y-3 scroll-mt-24" style={{ borderColor: PALETTE.linhasBordas }}>
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold" style={{ color: PALETTE.textoPrincipal }}>{proc.number}</span>
                        <button type="button" onClick={() => duvidaSobreProcesso(proc)} className="p-1 hover:bg-black/5 rounded" title="Tirar dúvida sobre este processo com o Claude" aria-label="Tirar dúvida sobre este processo com o Claude">
                          <Sparkles size={13} style={{ color: PALETTE.dourado }} />
                        </button>
                        <button onClick={() => setEditingItem({ type: 'process', data: { ...proc } })} className="p-1 hover:bg-black/5 rounded" title="Editar processo">
                          <Pencil size={13} style={{ color: PALETTE.dourado }} />
                        </button>
                        <button onClick={() => { { const v = resumoVinculosProcesso(proc.number); const aviso = v.total ? `\n\nEste processo tem ${[v.prz && `${v.prz} prazo(s)`, v.tar && `${v.tar} tarefa(s)`, v.fin && `${v.fin} lançamento(s) financeiro(s)`, v.doc && `${v.doc} documento(s)`].filter(Boolean).join(', ')} ligados a ele. Eles NÃO serão apagados.` : ''; if (window.confirm(`Excluir este processo?${aviso}`)) setProcesses(prev => prev.filter(p => p.id !== proc.id)); } }} className="p-1 hover:bg-amber-50 rounded" title="Excluir processo">
                          <Trash2 size={13} className="text-amber-700" />
                        </button>
                      </div>
                      <h4 className="font-bold text-sm" style={{ color: PALETTE.textoPrincipal }}>{proc.client}<span className="ml-2 align-middle px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ backgroundColor: `${PALETTE.dourado}30`, color: PALETTE.bordoEscuro }}>{(() => { const r = processResponsible(proc); return r === 'ambas' ? 'Ambas' : (team.find(m => m.id === r)?.short || 'Valeska'); })()}</span></h4>
                      <p className="text-xs" style={{ color: PALETTE.textoApoio }}>{proc.action} • {proc.court}</p>
                    </div>

                    <div className="text-right flex sm:flex-col justify-between w-full sm:w-auto items-center sm:items-end">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full" style={{ backgroundColor: `${PALETTE.dourado}30`, color: PALETTE.bordoEscuro }}>
                        {proc.status}
                      </span>
                      <span className="font-mono text-sm font-bold text-emerald-800 mt-1">
                        R$ {proc.value?.toLocaleString('pt-BR')}
                      </span>
                    </div>
                  </div>
                  {(() => {
                    const aberto = openProcessId === proc.id;
                    const movs = processMovements
                      .filter((m: any) => onlyDigits(m.process) === onlyDigits(proc.number))
                      .slice()
                      .sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || '')));
                    const ult = lastMovementOf(proc);
                    const drafts = clientMessageDrafts.filter((d: any) => onlyDigits(d.process) === onlyDigits(proc.number));
                    const aguardando = drafts.filter((d: any) => d.status === 'Aguardando sua revisão').length;
                    return (
                      <>
                        <button type="button" aria-expanded={aberto} onClick={() => setOpenProcessId(aberto ? null : proc.id)} className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs font-bold hover:bg-black/5 transition" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.bordoPrincipal }}>
                          <span>{aberto ? 'Fechar processo' : 'Abrir processo'}<span className="font-normal ml-2" style={{ color: ult && ult.dias >= INACTIVITY_LIMIT_DAYS ? '#9A3412' : PALETTE.textoApoio }}>{movs.length} movimentaç{movs.length === 1 ? 'ão' : 'ões'}{ult ? ` · última em ${ult.d.toLocaleDateString('pt-BR')}` : ''}</span>{aguardando > 0 && <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: PALETTE.bordoPrincipal }}>{aguardando} mensagem{aguardando === 1 ? '' : 'ns'} para revisar</span>}</span>
                          {aberto ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </button>
                        {aberto && (
                          <div className="space-y-2 pt-1">
                            <div className="flex flex-wrap justify-between items-center gap-2">
                              <h5 className="font-serif font-bold text-sm" style={{ color: PALETTE.textoPrincipal }}>Movimentações do processo</h5>
                              <button onClick={() => handleRegisterMovement(proc)} className="px-3 py-1.5 rounded-lg text-[11px] font-bold border hover:bg-black/5" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}>Registrar movimentação</button>
                            </div>
                            {movs.length === 0 ? (
                              (() => { const desde = dayFromValue(proc.monitorSince); return <p className="text-xs" style={{ color: PALETTE.textoApoio }}>Nenhuma movimentação localizada no Gmail nem no CNJ{desde ? ` (contagem desde ${desde.toLocaleDateString('pt-BR')})` : ''}.</p>; })()
                            ) : movs.map((mov: any) => (
                              <div key={mov.id} className="p-3 rounded-lg border space-y-1" style={{ borderColor: PALETTE.linhasBordas, backgroundColor: PALETTE.fundoPagina }}>
                                <div className="flex flex-wrap justify-between gap-2"><strong className="text-xs" style={{ color: PALETTE.textoPrincipal }}>{mov.title}</strong><span className="text-[10px]" style={{ color: PALETTE.textoApoio }}>{dayFromValue(mov.date)?.toLocaleDateString('pt-BR') || String(mov.date || '').slice(0, 10)}</span></div>
                                {mov.source && <p className="text-[11px]" style={{ color: PALETTE.textoApoio }}>Fonte: {mov.source}</p>}
                                {mov.description && <p className="text-xs" style={{ color: PALETTE.textoPrincipal }}>{mov.description}</p>}
                              </div>
                            ))}
                            <div className="space-y-2 pt-2">
                              <div className="flex flex-wrap justify-between items-center gap-2">
                                <h5 className="font-serif font-bold text-sm" style={{ color: PALETTE.textoPrincipal }}>Mensagem para o cliente</h5>
                                <button type="button" onClick={() => openClientComposer((clients || []).find((c: any) => String(c.name || '').trim().toLowerCase() === String(proc.client || '').trim().toLowerCase()) || { name: proc.client, phone: '' })} className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white" style={{ backgroundColor: PALETTE.bordoPrincipal }}>Mensagem para {String(proc.client || 'o cliente').split(' ')[0]}</button>
                              </div>
                              <p className="text-[11px]" style={{ color: PALETTE.textoApoio }}>O texto é preparado a partir da última movimentação. Nada é enviado: você revisa e decide se abre o WhatsApp.</p>
                              {drafts.map((d: any) => renderDraftCard(d))}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                  </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: CLIENTES (CRM) */}
          {activeTab === 'crm' && (
            <div className="p-6 rounded-2xl border space-y-6" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
              <div className="flex justify-between items-center border-b pb-4" style={{ borderColor: PALETTE.linhasBordas }}>
                <div>
                  <h3 className="font-serif font-bold text-lg" style={{ color: PALETTE.textoPrincipal }}>
                    Clientes
                  </h3>
                  <p className="text-xs" style={{ color: PALETTE.textoApoio }}>
                    Quem você atende, com o financeiro e as mensagens de cada um.
                  </p>
                </div>

                <button
                  onClick={() => setIsNewClientOpen(true)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow hover:brightness-110 transition"
                  style={{ backgroundColor: PALETTE.bordoPrincipal }}
                >
                  <Plus size={15} /> Cadastrar Cliente
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {clients.map((cli) => (
                  <div key={cli.id} className="p-4 rounded-xl border bg-white shadow-sm space-y-3" style={{ borderColor: PALETTE.linhasBordas }}>
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-sm" style={{ color: PALETTE.textoPrincipal }}>{cli.name}</h4>
                        <p className="text-xs" style={{ color: PALETTE.textoApoio }}>{cli.type} • {cli.document ? `CPF/CNPJ: ${cli.document}` : 'CPF/CNPJ não informado'}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => setEditingItem({ type: 'client', data: { ...cli } })} className="p-1 hover:bg-black/5 rounded" title="Editar cliente">
                          <Pencil size={14} style={{ color: PALETTE.dourado }} />
                        </button>
                        <button onClick={() => { { const v = resumoVinculosCliente(cli.name); const aviso = v.total ? `\n\n${cli.name} tem ${[v.proc && `${v.proc} processo(s)`, v.prz && `${v.prz} prazo(s)`, v.fin && `${v.fin} lançamento(s) financeiro(s)`].filter(Boolean).join(', ')} ligados. Eles NÃO serão apagados, mas ficam sem o cadastro do cliente.` : ''; if (window.confirm(`Excluir este cliente?${aviso}`)) setClients(prev => prev.filter(c => c.id !== cli.id)); } }} className="p-1 hover:bg-amber-50 rounded" title="Excluir cliente">
                          <Trash2 size={14} className="text-amber-700" />
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 border-t flex justify-between items-center text-xs" style={{ borderColor: PALETTE.linhasBordas }}>
                      <span style={{ color: PALETTE.textoApoio }}>{cli.email}</span>
                      
                      <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setClientFinance({ name: cli.name, phone: cli.phone })} className="px-3 py-1.5 rounded-lg font-bold border flex items-center gap-1.5 transition hover:bg-black/5" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}><Wallet size={14} /> Financeiro</button>
                      <button
                        type="button"
                        onClick={() => openClientComposer(cli)}
                        className="px-3 py-1.5 rounded-lg font-bold text-white flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 transition shadow-sm"
                      >
                        <MessageCircle size={14} /> Mensagem
                      </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: AGENDA DE PRAZOS */}
          {activeTab === 'agenda' && agendaSubTab === 'agenda' && (
            <div className="p-6 rounded-2xl border space-y-6" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-4" style={{ borderColor: PALETTE.linhasBordas }}>
                <div>
                  <h3 className="font-serif font-bold text-lg" style={{ color: PALETTE.textoPrincipal }}>
                    Agenda Processual
                  </h3>
                  <p className="text-xs" style={{ color: PALETTE.textoApoio }}>
                    Acompanhamento de compromissos e prazos com status de andamento e inspeção flutuante.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex bg-white rounded-xl border p-1" style={{ borderColor: PALETTE.linhasBordas }}>
                    <button
                      onClick={() => setCalendarView('grid')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        calendarView === 'grid' ? 'shadow-sm text-white' : 'hover:bg-black/5'
                      }`}
                      style={{
                        backgroundColor: calendarView === 'grid' ? PALETTE.bordoPrincipal : 'transparent',
                        color: calendarView === 'grid' ? '#FFFFFF' : PALETTE.textoPrincipal
                      }}
                    >
                      Mês (Grade)
                    </button>
                    <button
                      onClick={() => setCalendarView('list')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        calendarView === 'list' ? 'shadow-sm text-white' : 'hover:bg-black/5'
                      }`}
                      style={{
                        backgroundColor: calendarView === 'list' ? PALETTE.bordoPrincipal : 'transparent',
                        color: calendarView === 'list' ? '#FFFFFF' : PALETTE.textoPrincipal
                      }}
                    >
                      Lista
                    </button>
                  </div>

                  <button
                    onClick={() => setIsNewDeadlineOpen(true)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow hover:brightness-110 transition"
                    style={{ backgroundColor: PALETTE.bordoPrincipal }}
                  >
                    <Plus size={15} /> Cadastrar Prazo
                  </button>
                </div>
              </div>

              {/* Grid Calendar View */}
              {calendarView === 'grid' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center bg-white p-3 rounded-xl border" style={{ borderColor: PALETTE.linhasBordas }}>
                    <button onClick={prevMonth} className="p-1.5 hover:bg-black/5 rounded-lg">
                      <ChevronLeft size={18} style={{ color: PALETTE.textoPrincipal }} />
                    </button>
                    <h4 className="font-serif font-bold text-base uppercase tracking-wider" style={{ color: PALETTE.bordoEscuro }}>
                      {monthName}
                    </h4>
                    <button onClick={nextMonth} className="p-1.5 hover:bg-black/5 rounded-lg">
                      <ChevronRight size={18} style={{ color: PALETTE.textoPrincipal }} />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center font-bold text-xs p-2 bg-white rounded-xl border" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}>
                    <div>Dom</div><div>Seg</div><div>Ter</div><div>Qua</div><div>Qui</div><div>Sex</div><div>Sáb</div>
                  </div>

                  <div className="grid grid-cols-7 gap-2">
                    {Array.from({ length: firstDay }).map((_, i) => (
                      <div key={`empty-${i}`} className="h-28 rounded-xl border border-dashed opacity-30" style={{ borderColor: PALETTE.linhasBordas }} />
                    ))}

                    {Array.from({ length: totalDays }).map((_, i) => {
                      const dayNum = i + 1;
                      const dateStr = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                      const dayDeadlines = deadlines.filter((d) => d.dueDate === dateStr);

                      return (
                        <div
                          key={`day-${dayNum}`}
                          onClick={() => { setNewDeadline(prev => ({ ...prev, dueDate: dateStr })); setIsNewDeadlineOpen(true); }}
                          title="Clique para cadastrar um compromisso neste dia"
                          className="h-28 p-2 rounded-xl border bg-white flex flex-col justify-between hover:border-amber-400 transition relative overflow-visible cursor-pointer"
                          style={{ borderColor: PALETTE.linhasBordas }}
                        >
                          <span className="font-bold text-xs font-mono" style={{ color: PALETTE.textoPrincipal }}>
                            {dayNum}
                          </span>

                          <div className="space-y-1 overflow-y-auto flex-1 my-1">
                            {dayDeadlines.map((item) => (
                              <div
                                key={item.id}
                                onMouseEnter={(e) => handleMouseEnterItem(e, item)}
                                onMouseLeave={handleMouseLeaveItem}
                                onClick={(e) => { e.stopPropagation(); setSelectedDeadlineModal({ ...item }); }}
                                className="px-1.5 py-1 rounded text-[10px] font-bold cursor-pointer transition border shadow-sm"
                                style={{
                                  backgroundColor: item.completed ? (isDarkMode ? '#17382F' : '#DDF4E9') : item.type === 'FATAL' ? (isDarkMode ? '#453621' : '#FBEDD4') : (isDarkMode ? '#3A3325' : '#F5F1E7'),
                                  color: item.completed ? (isDarkMode ? '#34D399' : '#24624D') : item.type === 'FATAL' ? (isDarkMode ? '#F59E0B' : '#8B5E1A') : (isDarkMode ? '#F5EEE9' : '#775B28'),
                                  borderColor: item.type === 'FATAL' ? (isDarkMode ? '#8D7042' : '#E5C17B') : PALETTE.dourado
                                }}
                              >
                                <span className={`block font-mono leading-tight ${item.completed ? 'line-through opacity-70' : ''}`}>{item.dueTime}</span>
                                <span className={`block leading-tight break-words ${item.completed ? 'line-through opacity-70' : ''}`} style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{item.title}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* List View */}
              {calendarView === 'list' && (
                <div className="space-y-3">
                  {deadlines.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => setSelectedDeadlineModal({ ...item })}
                      className="p-4 rounded-xl border bg-white shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 cursor-pointer hover:border-amber-400 transition"
                      style={{ borderColor: PALETTE.linhasBordas }}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded text-white" style={{ backgroundColor: item.type === 'FATAL' ? PALETTE.descontos : PALETTE.dourado }}>
                            {item.type}
                          </span>
                          <span className="font-mono text-xs font-bold" style={{ color: PALETTE.textoPrincipal }}>
                            {item.dueDate} às {item.dueTime}h
                          </span>
                        </div>
                        <h4 className={`font-bold text-sm ${item.completed ? 'line-through text-slate-400' : ''}`} style={{ color: PALETTE.textoPrincipal }}>
                          {item.title}
                        </h4>
                        <p className="text-xs" style={{ color: PALETTE.textoApoio }}>
                          Cliente: {item.client} • Proc: {item.process}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border" style={{ borderColor: PALETTE.dourado }}>
                          {item.status || 'Pendente'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: MODELOS DE PEÇAS */}
          {activeTab === 'documents' && docSubTab === 'modelos' && (
            <div className="p-6 rounded-2xl border space-y-6" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
              <div className="flex justify-between items-center border-b pb-4" style={{ borderColor: PALETTE.linhasBordas }}>
                <div>
                  <h3 className="font-serif font-bold text-lg" style={{ color: PALETTE.textoPrincipal }}>
                    Modelos de Peças
                  </h3>
                  <p className="text-xs" style={{ color: PALETTE.textoApoio }}>
                    Repositório de minutas e petições padronizadas do escritório.
                  </p>
                </div>

                <button
                  onClick={() => { setEditingItem(null); setNewTemplate({ category: 'Cível / JEC', title: '', description: '', content: '' }); setIsNewTemplateOpen(true); }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow hover:brightness-110 transition"
                  style={{ backgroundColor: PALETTE.bordoPrincipal }}
                >
                  <Plus size={15} /> Novo Modelo
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-3">
                  <div className="relative">
                    <button type="button" onClick={() => setCatMenuOpen(o => !o)} aria-haspopup="listbox" aria-expanded={catMenuOpen} className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold shadow-sm transition hover:brightness-95" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.bordoPrincipal, color: PALETTE.bordoPrincipal }}>
                      <span>Área: {selectedCategory === 'Todas' ? 'Todas as áreas' : selectedCategory}</span>
                      <span aria-hidden="true">{catMenuOpen ? '▴' : '▾'}</span>
                    </button>
                    {catMenuOpen && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setCatMenuOpen(false)} aria-hidden="true" />
                        <ul role="listbox" aria-label="Escolher a área" className="absolute left-0 right-0 mt-1 z-20 rounded-xl border shadow-lg overflow-hidden" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                          {categories.map((cat) => {
                            const n = cat === 'Todas' ? templates.length : templates.filter((t) => t.category === cat).length;
                            const on = selectedCategory === cat;
                            return (
                              <li key={cat} role="option" aria-selected={on}>
                                <button type="button" onClick={() => { setSelectedCategory(cat); setCatMenuOpen(false); }} className="w-full flex items-center justify-between px-4 py-2.5 text-xs text-left hover:bg-black/5" style={{ fontWeight: on ? 700 : 500, color: on ? PALETTE.bordoPrincipal : PALETTE.textoPrincipal }}>
                                  <span>{cat === 'Todas' ? 'Todas as áreas' : cat}</span>
                                  <span style={{ color: PALETTE.textoApoio }}>{n}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    )}
                  </div>

                  <div className="space-y-2">
                    {filteredTemplates.map((tmpl) => (
                      <div
                        key={tmpl.id}
                        onClick={() => setSelectedTemplate(tmpl)}
                        className={`p-3.5 rounded-xl border cursor-pointer transition ${
                          selectedTemplate?.id === tmpl.id ? 'bg-white shadow-md border-amber-500' : 'bg-white/60 hover:bg-white'
                        }`}
                        style={{ borderColor: PALETTE.linhasBordas }}
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: PALETTE.dourado }}>
                          {tmpl.category}
                        </span>
                        <h4 className="font-bold text-xs mt-0.5" style={{ color: PALETTE.textoPrincipal }}>{tmpl.title}</h4>
                        <div className="flex gap-2 mt-2">
                          <button onClick={(e) => { e.stopPropagation(); setNewTemplate({ category: tmpl.category, title: tmpl.title, description: tmpl.description, content: tmpl.content }); setEditingItem({ type: 'template', data: { ...tmpl } }); setIsNewTemplateOpen(true); }} className="text-[10px] font-bold flex items-center gap-1" style={{ color: PALETTE.textoPrincipal }}><Pencil size={11}/> Editar</button>
                          <button onClick={(e) => { e.stopPropagation(); if (window.confirm('Excluir este modelo de peça?')) { rememberRemovedDefault(String(tmpl.id)); setTemplates(prev => prev.filter(t => t.id !== tmpl.id)); if (selectedTemplate?.id === tmpl.id) setSelectedTemplate(templates.find(t => t.id !== tmpl.id) || null); } }} className="text-[10px] font-bold flex items-center gap-1 text-amber-800"><Trash2 size={11}/> Excluir</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedTemplate && (
                  <div className="md:col-span-2 p-5 rounded-xl border bg-white shadow-sm space-y-4" style={{ borderColor: PALETTE.linhasBordas }}>
                    <div className="flex justify-between items-center border-b pb-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded text-white" style={{ backgroundColor: PALETTE.bordoPrincipal }}>
                          {selectedTemplate.category}
                        </span>
                        <h3 className="font-serif font-bold text-base mt-1" style={{ color: PALETTE.textoPrincipal }}>
                          {selectedTemplate.title}
                        </h3>
                      </div>

                      <div className="flex flex-wrap gap-2 justify-end">
                      <button
                        onClick={() => downloadDocx(selectedTemplate.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'modelo', textToParagraphs(selectedTemplate.content))}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white flex items-center gap-1.5 shadow"
                        style={{ backgroundColor: PALETTE.bordoPrincipal }}
                      >
                        <FileText size={14} /> Baixar Word (.docx)
                      </button>
                      <button
                        onClick={() => {
                          try { navigator.clipboard.writeText(selectedTemplate.content); alert('Modelo copiado para a área de transferência!'); } catch { alert('Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.'); }
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white flex items-center gap-1.5 shadow"
                        style={{ backgroundColor: PALETTE.dourado }}
                      >
                        <Copy size={14} /> Copiar Peça
                      </button>
                      </div>
                    </div>

                    <pre className="p-4 rounded-xl border font-sans text-[13px] whitespace-pre-wrap leading-relaxed overflow-y-auto max-h-[500px]" style={{ backgroundColor: PALETTE.fundoPagina, borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}>
                      {selectedTemplate.content}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MÓDULO: CAPTAÇÃO / FUNIL DE LEADS */}
          {activeTab === 'leads' && (
            <div className="space-y-5">
              <section className="p-5 rounded-2xl border space-y-4" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h3 className="font-serif font-bold text-lg" style={{ color: PALETTE.textoPrincipal }}>Captação de clientes</h3><p className="text-xs mt-1" style={{ color: PALETTE.textoApoio }}>Acompanhe cada contato desde a primeira consulta até a contratação ou perda da oportunidade.</p></div><button type="button" onClick={() => setIsLeadFormOpen(true)} className="px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 w-fit shrink-0" style={{ backgroundColor: PALETTE.bordoPrincipal }}><Plus size={14} /> Novo contato</button></div>
                {isLeadFormOpen && (
                <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto" style={{ backgroundColor: 'rgba(17,24,39,0.55)' }} role="dialog" aria-modal="true" aria-label="Novo contato" onMouseDown={e => { if (e.target === e.currentTarget) setIsLeadFormOpen(false); }}>
                  <div className="w-full max-w-3xl rounded-2xl shadow-2xl p-5 space-y-4 my-auto" style={{ backgroundColor: PALETTE.fundoCartoes }}>
                    <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: PALETTE.linhasBordas }}>
                      <div><h4 className="font-serif font-bold text-lg" style={{ color: PALETTE.textoPrincipal }}>Novo contato</h4><p className="text-xs mt-0.5" style={{ color: PALETTE.textoApoio }}>Preencha o que já souber. Nome, próxima ação e data são obrigatórios.</p></div>
                      <button type="button" onClick={() => setIsLeadFormOpen(false)} aria-label="Fechar" className="p-1.5 rounded-lg hover:bg-black/5" style={{ color: PALETTE.textoPrincipal }}><X size={18} /></button>
                    </div>
                <form onSubmit={handleAddLead} className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input required placeholder="Nome do potencial cliente" aria-label="Nome do potencial cliente" value={leadDraft.name} onChange={e => setLeadDraft(p => ({ ...p, name: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }} />
                  <input placeholder="Telefone" aria-label="Telefone do lead" value={leadDraft.phone} onChange={e => setLeadDraft(p => ({ ...p, phone: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }} />
                  <input type="email" placeholder="E-mail" aria-label="E-mail do lead" value={leadDraft.email} onChange={e => setLeadDraft(p => ({ ...p, email: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }} />
                  <select aria-label="Área jurídica" value={leadDraft.area} onChange={e => setLeadDraft(p => ({ ...p, area: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }}><option>Família</option><option>Trabalhista</option><option>Cível</option><option>Previdenciário</option><option>Consumidor</option><option>Outra área</option></select>
                  <select aria-label="Origem do contato" value={leadDraft.source} onChange={e => setLeadDraft(p => ({ ...p, source: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }}><option>Indicação</option><option>WhatsApp direto</option><option>Instagram</option><option>App de captação</option><option>Google</option><option>Site</option><option>Outro</option></select>
                  <select aria-label="Etapa do funil" value={leadDraft.stage} onChange={e => setLeadDraft(p => ({ ...p, stage: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }}>{FUNNEL_STAGES.map(stage => <option key={stage}>{stage}</option>)}</select>
                  <input type="number" min="0" step="0.01" placeholder="Valor estimado (R$)" aria-label="Valor estimado" value={leadDraft.estimatedValue} onChange={e => setLeadDraft(p => ({ ...p, estimatedValue: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }} />
                  <input placeholder="Próxima ação (ex.: retornar amanhã)" aria-label="Próxima ação" value={leadDraft.nextAction} onChange={e => setLeadDraft(p => ({ ...p, nextAction: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }} />
                  <select aria-label="Tipo de caso" value={leadDraft.caseType} onChange={e => setLeadDraft(p => ({ ...p, caseType: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={fieldStyle}>{CASE_TYPES.map(t => <option key={t}>{t}</option>)}</select>
                  <select aria-label="Urgência" value={leadDraft.urgency} onChange={e => setLeadDraft(p => ({ ...p, urgency: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={fieldStyle}>{URGENCY_LEVELS.map(t => <option key={t} value={t}>Urgência {t.toLowerCase()}</option>)}</select>
                  <input placeholder="Nome da outra parte (conflito de interesses)" aria-label="Outra parte" value={leadDraft.otherParty} onChange={e => setLeadDraft(p => ({ ...p, otherParty: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={fieldStyle} />
                  <input placeholder="Cidade/Comarca" aria-label="Cidade ou comarca" value={leadDraft.city} onChange={e => setLeadDraft(p => ({ ...p, city: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={fieldStyle} />
                  <select aria-label="Conferência de conflito" value={leadDraft.conflictStatus} onChange={e => setLeadDraft(p => ({ ...p, conflictStatus: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={fieldStyle}><option>Pendente de conferência</option><option>Conferido - sem conflito identificado</option><option>Possível conflito - revisar com advogada</option></select>
                  <select aria-label="Situação do contato" value={leadDraft.situation} onChange={e => setLeadDraft(p => ({ ...p, situation: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={fieldStyle}><option>Aguardando atendimento</option><option>Aguardando cliente</option><option>Dúvida jurídica</option><option>Prazo em curso</option><option>Audiência marcada</option><option>Retorno possível</option><option>Relacionamento ativo</option></select>
                  <input placeholder="Já existe processo? Informe número ou não" aria-label="Processo existente" value={leadDraft.existingProcess} onChange={e => setLeadDraft(p => ({ ...p, existingProcess: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={fieldStyle} />
                  <input placeholder="Há filhos menores ou bens envolvidos?" aria-label="Filhos ou bens" value={leadDraft.childrenOrAssets} onChange={e => setLeadDraft(p => ({ ...p, childrenOrAssets: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={fieldStyle} />
                  <input placeholder="Prazo, audiência ou risco relatado (sem análise jurídica)" aria-label="Risco relatado" value={leadDraft.riskDetails} onChange={e => setLeadDraft(p => ({ ...p, riskDetails: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={fieldStyle} />
                  <textarea placeholder="Mensagem original recebida / resumo nas palavras da pessoa" aria-label="Mensagem original" value={leadDraft.originalMessage} onChange={e => setLeadDraft(p => ({ ...p, originalMessage: e.target.value }))} className="p-2.5 border rounded-lg text-xs md:col-span-3" rows={2} style={fieldStyle} />
                  <input type="date" aria-label="Data da próxima ação" value={leadDraft.nextActionDate} onChange={e => setLeadDraft(p => ({ ...p, nextActionDate: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={fieldStyle} />
                  <div className="md:col-span-3 flex justify-end"><button type="submit" className="px-4 py-2.5 rounded-lg text-xs font-bold text-white flex items-center gap-2" style={{ backgroundColor: PALETTE.bordoPrincipal }}><Plus size={14}/> Cadastrar lead</button></div>
                </form>
                  </div>
                </div>
                )}
              </section>
              {(() => { const stuck = leads.filter((l: any) => STAGE_MAX_DAYS[l.stage] && daysSinceISO(l.stageSince || l.createdAt) > STAGE_MAX_DAYS[l.stage]); return stuck.length ? <div className="p-3 rounded-xl border text-xs font-semibold" style={{ borderColor: '#B91C1C', color: '#B91C1C', backgroundColor: PALETTE.fundoCartoes }}>{stuck.length} contato(s) parado(s) além do prazo da etapa: {stuck.slice(0, 5).map((l: any) => l.name).join(', ')}</div> : null; })()}
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                {FUNNEL_STAGES.map(stage => <div key={stage} className="p-3 rounded-xl border" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}><p className="text-[10px] font-bold" style={{ color: PALETTE.textoApoio }}>{stage}</p><p className="text-2xl font-serif mt-1" style={{ color: PALETTE.textoPrincipal }}>{leads.filter(lead => lead.stage === stage).length}</p></div>)}
              </div>
              <section className="space-y-3">
                {sortedLeads.map((lead: any) => { const dias = daysSinceISO(lead.stageSince || lead.createdAt); const max = STAGE_MAX_DAYS[lead.stage]; const atrasado = Boolean(max) && dias > max; const atencao = Boolean(max) && !atrasado && dias >= Math.ceil(max * 0.7); const docsLista = DOCS_BY_CASE[lead.caseType] || []; const feitos = docsLista.filter(x => lead.docs?.[x]).length; const corUrg = lead.urgency === 'Vermelha' ? '#B91C1C' : lead.urgency === 'Amarela' ? '#B45309' : '#047857'; const vencida = lead.nextActionDate && lead.nextActionDate < todayISO(); return (
                <article key={lead.id} className="p-4 rounded-xl border space-y-3" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: atrasado ? '#B91C1C' : PALETTE.linhasBordas }}>
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm" style={{ color: PALETTE.textoPrincipal }}>{lead.name} <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full border" style={{ color: corUrg, borderColor: corUrg }}>Urgência {String(lead.urgency || 'Verde').toLowerCase()}</span></h4>
                      <p className="text-xs mt-1" style={{ color: PALETTE.textoApoio }}>{lead.caseType || lead.area} · {lead.source} {lead.phone ? `· ${lead.phone}` : ''} {lead.email ? `· ${lead.email}` : ''}</p>
                      {lead.otherParty && <p className="text-[11px] mt-1" style={{ color: PALETTE.textoApoio }}>Outra parte: {lead.otherParty}</p>}
                      <p className="text-[11px] mt-1" style={{ color: lead.conflictStatus?.includes('Possível') ? '#B91C1C' : PALETTE.textoApoio }}>Conflito: {lead.conflictStatus || 'Pendente de conferência'} {lead.city ? `· ${lead.city}` : ''}</p>
                      {lead.situation && <p className="text-[11px] mt-1" style={{ color: PALETTE.textoApoio }}>Situação: {lead.situation}</p>}
                      {lead.riskDetails && <p className="text-[11px] mt-1 font-semibold" style={{ color: corUrg }}>Risco relatado: {lead.riskDetails}</p>}
                      {(lead.nextAction || lead.nextActionDate) && <p className="text-[11px] mt-1 font-semibold" style={{ color: vencida ? '#B91C1C' : PALETTE.textoApoio }}>Próxima ação: {lead.nextAction || 'definir'} {lead.nextActionDate ? `· ${new Date(lead.nextActionDate + 'T00:00:00').toLocaleDateString('pt-BR')}` : ''}{vencida ? ' (vencida)' : ''}</p>}
                      {lead.stage === 'Perdido' && lead.lostReason && <p className="text-[11px] mt-1" style={{ color: PALETTE.textoApoio }}>Motivo da perda: {lead.lostReason}</p>}
                      {max ? <p className="text-[11px] mt-1 font-bold" style={{ color: atrasado ? '#B91C1C' : atencao ? '#B45309' : '#047857' }}>{dias} dia(s) em "{lead.stage}" (máximo {max}){atrasado ? ': AGIR HOJE' : ''}</p> : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {Number(lead.estimatedValue) > 0 && <span className="text-xs font-bold" style={{ color: PALETTE.valoresReceber }}>R$ {Number(lead.estimatedValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>}
                      <select aria-label={`Etapa de ${lead.name}`} value={lead.stage} onChange={e => changeLeadStage(lead.id, e.target.value)} className="p-2 border rounded-lg text-[10px]" style={fieldStyle}>{FUNNEL_STAGES.map(stage => <option key={stage}>{stage}</option>)}</select>
                      <button type="button" onClick={() => openLeadComposer(lead)} className="px-3 py-2 rounded-lg text-[10px] font-bold text-white flex items-center gap-1.5" style={{ backgroundColor: '#047857' }}><MessageCircle size={12} /> Mensagem</button>
                      {(lead.stage === 'Proposta enviada' || lead.stage === 'Consulta agendada') && <button type="button" onClick={() => convertLeadToCase(lead)} className="px-3 py-2 rounded-lg text-[10px] font-bold text-white" style={{ backgroundColor: PALETTE.bordoPrincipal }}>Contratou: abrir caso</button>}
                      <button title="Excluir lead" onClick={() => { if (window.confirm('Excluir este lead?')) setLeads(prev => prev.filter((x: any) => x.id !== lead.id)); }} className="p-2 rounded-lg" style={{ color: PALETTE.descontos }}><Trash2 size={14}/></button>
                    </div>
                  </div>
                  {(lead.originalMessage || lead.existingProcess || lead.childrenOrAssets || lead.notes) && <details><summary className="text-[11px] font-bold cursor-pointer" style={{ color: PALETTE.textoPrincipal }}>Ficha de atendimento e triagem</summary><div className="mt-2 rounded-lg p-3 space-y-1 text-[11px]" style={{ backgroundColor: PALETTE.fundoPagina, color: PALETTE.textoApoio }}>{lead.originalMessage && <p><strong>Relato:</strong> {lead.originalMessage}</p>}{lead.existingProcess && <p><strong>Processo existente:</strong> {lead.existingProcess}</p>}{lead.childrenOrAssets && <p><strong>Filhos/bens:</strong> {lead.childrenOrAssets}</p>}{lead.notes && <p><strong>Observações:</strong> {lead.notes}</p>}</div></details>}
                  {docsLista.length > 0 && <details><summary className="text-[11px] font-bold cursor-pointer" style={{ color: PALETTE.textoPrincipal }}>Documentos {feitos}/{docsLista.length}</summary><div className="mt-2 space-y-1">{docsLista.map(item => <label key={item} className="flex items-start gap-2 text-[11px]" style={{ color: PALETTE.textoApoio }}><input type="checkbox" checked={Boolean(lead.docs?.[item])} onChange={() => toggleLeadDoc(lead.id, item)} />{item}</label>)}</div></details>}
                </article>); })}
                {leads.length === 0 && <div className="p-8 rounded-xl border text-center" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}>Nenhum lead cadastrado. Use o formulário acima para registrar a próxima oportunidade.</div>}
              </section>
            </div>
          )}

          {/* MÓDULO: DOCUMENTOS */}
          {activeTab === 'documents' && docSubTab === 'arquivos' && (
            <div className="space-y-5">
              <section className="p-5 rounded-2xl border space-y-4" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                <div><h3 className="font-serif font-bold text-lg" style={{ color: PALETTE.textoPrincipal }}>Documentos do escritório</h3><p className="text-xs mt-1" style={{ color: PALETTE.textoApoio }}>Organize arquivos por cliente, processo e categoria.</p></div>
                <form onSubmit={handleAddDocument} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input required aria-label="Título do documento" placeholder="Título/descrição" value={documentDraft.title} onChange={e => setDocumentDraft(p => ({ ...p, title: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }} />
                  <select aria-label="Categoria do documento" value={documentDraft.category} onChange={e => setDocumentDraft(p => ({ ...p, category: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }}>{['Contrato de honorários','Procuração','Declaração de hipossuficiência','Documento pessoal','Comprovante','Petição','Decisão','Outro'].map(cat => <option key={cat}>{cat}</option>)}</select>
                  <select aria-label="Cliente vinculado" value={documentDraft.client} onChange={e => setDocumentDraft(p => ({ ...p, client: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }}><option value="">Sem cliente vinculado</option>{clients.map(cli => <option key={cli.id} value={cli.name}>{cli.name}</option>)}</select>
                  <select aria-label="Processo vinculado" value={documentDraft.process} onChange={e => setDocumentDraft(p => ({ ...p, process: e.target.value }))} className="p-2.5 border rounded-lg text-xs" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }}><option value="">Sem processo vinculado</option>{processes.map(proc => <option key={proc.id} value={proc.number}>{proc.number} · {proc.client}</option>)}</select>
                  <div className="md:col-span-2"><label className="block text-xs font-bold mb-1" style={{ color: PALETTE.textoPrincipal }}>Arquivo (até 1 MB)</label><input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={e => handleDocumentFile(e.target.files?.[0])} className="w-full p-2.5 border rounded-lg text-xs" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }} />{documentDraft.fileName && <p className="text-[10px] mt-1" style={{ color: PALETTE.valoresReceber }}>Selecionado: {documentDraft.fileName} ({Math.max(1, Math.round(documentDraft.size / 1024))} KB)</p>}</div>
                  <div className="md:col-span-2 flex justify-end"><button type="submit" className="px-4 py-2.5 rounded-lg text-xs font-bold text-white flex items-center gap-2" style={{ backgroundColor: PALETTE.bordoPrincipal }}><FileUp size={14}/> Salvar documento</button></div>
                </form>
              </section>
              <section className="space-y-3">
                {documents.map(doc => <article key={doc.id} className="p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}><div className="min-w-0"><h4 className="font-bold text-sm" style={{ color: PALETTE.textoPrincipal }}>{doc.title}</h4><p className="text-xs mt-1" style={{ color: PALETTE.textoApoio }}>{doc.category} · {doc.fileName} · {doc.client || 'Sem cliente'} {doc.process ? `· Processo ${doc.process}` : ''}</p><p className="text-[10px] mt-1" style={{ color: PALETTE.textoApoio }}>Adicionado em {new Date(doc.createdAt).toLocaleDateString('pt-BR')}</p></div><div className="flex items-center gap-2"><a href={doc.dataUrl} download={doc.fileName} className="px-3 py-2 rounded-lg border text-xs font-bold flex items-center gap-2" style={{ color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }}><Download size={13}/> Baixar</a><button title="Excluir documento" onClick={() => { if (window.confirm('Excluir este documento?')) setDocuments(prev => prev.filter(x => x.id !== doc.id)); }} className="p-2" style={{ color: PALETTE.descontos }}><Trash2 size={14}/></button></div></article>)}
                {documents.length === 0 && <p className="p-8 text-center rounded-xl border text-xs" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}>Nenhum documento cadastrado.</p>}
              </section>
              <p className="text-[10px] p-3 rounded-lg" style={{ backgroundColor: PALETTE.fundoPagina, color: PALETTE.textoApoio }}>Atenção: os arquivos ficam guardados só neste aparelho, e não aparecem em outros computadores ou no celular. Para documentos sigilosos ou que você precise ver em mais de um lugar, guarde também no Drive do escritório.</p>
            </div>
          )}

          {/* MÓDULO: COMO USAR (tutorial) */}
          {activeTab === 'tutorial' && (
            <Tutorial PALETTE={PALETTE} onGo={(tab) => { setActiveTab(tab); setModuleNotice(''); if (tab === 'agenda') setAgendaSubTab('prazos'); if (tab === 'workspace') setWorkspaceSubTab('calculadoras'); if (tab === 'documents') setDocSubTab('modelos'); window.scrollTo({ top: 0 }); }} />
          )}

          {/* MÓDULO: CONFIGURAÇÕES DO ESCRITÓRIO */}
          {activeTab === 'settings' && (
            <div className="max-w-3xl space-y-5">
              <div><h3 className="font-serif font-bold text-xl" style={{ color: PALETTE.textoPrincipal }}>Configurações do escritório</h3><p className="text-xs mt-1" style={{ color: PALETTE.textoApoio }}>Dados institucionais, preferência visual, consentimento e cópia de segurança.</p></div>
              <form onSubmit={e => { e.preventDefault(); setModuleNotice('Configurações salvas neste navegador.'); }} className="p-5 rounded-2xl border space-y-4" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                <h4 className="font-bold text-sm" style={{ color: PALETTE.textoPrincipal }}>Dados do escritório</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[{ key: 'officeName', label: 'Nome do escritório' }, { key: 'oab', label: 'OAB' }, { key: 'email', label: 'E-mail' }, { key: 'phone', label: 'Telefone' }, { key: 'address', label: 'Endereço / comarca' }].map(field => <label key={field.key} className="text-xs font-semibold space-y-1" style={{ color: PALETTE.textoPrincipal }}><span>{field.label}</span><input value={officeSettings[field.key] || ''} onChange={e => setOfficeSettings(prev => ({ ...prev, [field.key]: e.target.value }))} className="w-full p-2.5 border rounded-lg font-normal" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }} /></label>)}
                </div>
                <div className="p-4 rounded-xl border space-y-3" style={{ borderColor: PALETTE.linhasBordas }}>
                  <div><h4 className="font-serif font-bold text-sm" style={{ color: PALETTE.textoPrincipal }}>Equipe</h4><p className="text-[11px]" style={{ color: PALETTE.textoApoio }}>E-mails usados no login de cada advogada. É assim que o sistema mostra o "Meu painel" certo. Separe vários e-mails com vírgula.</p></div>
                  {team.map(m => <label key={m.id} className="text-xs font-semibold space-y-1 block" style={{ color: PALETTE.textoPrincipal }}><span>{m.name}</span><input defaultValue={m.emails.join(', ')} onBlur={e => { const emails = e.target.value.split(',').map(x => x.trim().toLowerCase()).filter(Boolean); setOfficeSettings(prev => ({ ...prev, team: team.map(x => ({ id: x.id, emails: x.id === m.id ? emails : x.emails })) })); }} className="w-full p-2.5 border rounded-lg font-normal" style={{ backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }} placeholder="email@exemplo.com" /></label>)}
                </div>
                <label className="flex items-start gap-3 p-3 rounded-xl border text-xs" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}><input type="checkbox" checked={Boolean(officeSettings.lgpdConsent)} onChange={e => setOfficeSettings(prev => ({ ...prev, lgpdConsent: e.target.checked, lgpdAcceptedAt: e.target.checked ? new Date().toISOString() : '' }))} /><span><strong>Registro de ciência do aviso de privacidade e tratamento de dados.</strong><br/>Este controle interno registra a ciência no navegador; não substitui o aviso de privacidade, base legal, contrato de operador ou demais medidas exigidas pela LGPD.</span></label>
                <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={toggleTheme} className="px-4 py-2 rounded-lg border text-xs font-bold flex items-center gap-2" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}>{isDarkMode ? <Sun size={13}/> : <Moon size={13}/>} Alternar tema</button><button type="submit" className="px-4 py-2 rounded-lg text-xs font-bold text-white" style={{ backgroundColor: PALETTE.bordoPrincipal }}>Salvar configurações</button></div>
              </form>
              <NamesTool PALETTE={PALETTE} clients={clients} setClients={setClients} processes={processes} setProcesses={setProcesses} deadlines={deadlines} setDeadlines={setDeadlines} entries={financialEntries} setEntries={setFinancialEntries} leads={leads} setLeads={setLeads} notify={setModuleNotice} />
              <FeriadosTool PALETTE={PALETTE} feriados={feriadosCustom} setFeriados={(f) => setOfficeSettings((prev: any) => ({ ...prev, feriados: f }))} ufPadrao={ufPadrao} setUfPadrao={(u) => setOfficeSettings((prev: any) => ({ ...prev, ufPadrao: u }))} notify={setModuleNotice} comarcas={comarcasConhecidas} />
              <section className="p-5 rounded-2xl border space-y-3" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}><h4 className="font-bold text-sm" style={{ color: PALETTE.textoPrincipal }}>Backup e restauração</h4><p className="text-xs" style={{ color: PALETTE.textoApoio }}>Exporte os registros para um arquivo JSON ou restaure um backup anterior. Guarde o arquivo de forma segura: ele pode conter dados pessoais e informações confidenciais.</p><div className="flex flex-wrap gap-2"><button type="button" onClick={downloadBackup} className="px-4 py-2 rounded-lg text-xs font-bold text-white flex items-center gap-2" style={{ backgroundColor: PALETTE.bordoPrincipal }}><Download size={14}/> Exportar backup</button><button type="button" onClick={() => document.getElementById('vm-backup-import')?.click()} className="px-4 py-2 rounded-lg border text-xs font-bold flex items-center gap-2" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}><Upload size={14}/> Importar backup</button><input id="vm-backup-import" type="file" accept="application/json,.json" className="hidden" onChange={handleImportBackup}/></div><p className="text-[10px]" style={{ color: PALETTE.textoApoio }}>Os dados já existentes podem continuar apenas no estado da aplicação; faça o backup antes de atualizar o código. O armazenamento permanente e multiusuário precisa ser configurado no backend.</p></section>
            </div>
          )}

          {/* TAB: FINANCEIRO */}
          {activeTab === 'finances' && (
            <FinanceModule PALETTE={PALETTE} entries={financialEntries} setEntries={setFinancialEntries} processes={processes} clients={clients} officeSettings={officeSettings} notify={setModuleNotice} promptInstallments={promptInstallments} openClientFinance={(n: string) => setClientFinance({ name: n })} setOfficeSettings={setOfficeSettings} />
          )}

          {/* TAB: TAREFAS - QUADRO DINÂMICO */}
          {activeTab === 'tasks' && (
            <div className="space-y-5">
              <div className="p-6 rounded-2xl border shadow-sm" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-serif font-bold text-lg flex items-center gap-2" style={{ color: PALETTE.textoPrincipal }}>
                      <ClipboardList size={22} style={{ color: PALETTE.bordoPrincipal }} />
                      Quadro de Tarefas
                    </h3>
                    <p className="text-xs mt-1" style={{ color: PALETTE.textoApoio }}>
                      Gerencie demandas, criadores, responsáveis, checklists, prazos e anexos. Clique no cartão para abrir a edição completa.
                    </p>
                  </div>
                  <form onSubmit={e => { e.preventDefault(); addTask(); }} className="flex gap-2 w-full md:w-auto">
                    <input
                      value={taskDraft}
                      onChange={e => setTaskDraft(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTask(); } }}
                      placeholder="Nome da nova tarefa..."
                      className="flex-1 md:w-64 p-2.5 border rounded-xl text-xs bg-white"
                      style={{ borderColor: PALETTE.linhasBordas }}
                    />
                    <button type="button" onClick={() => addTask()} className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1 shadow hover:brightness-110 transition" style={{ backgroundColor: PALETTE.bordoPrincipal }}>
                      <Plus size={14}/> Criar Tarefa
                    </button>
                  </form>
                </div>

                {/* Filtros no topo */}
                <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t" style={{ borderColor: PALETTE.linhasBordas }}>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => setTaskFilter('Todas')} className="px-3 py-1.5 rounded-lg text-xs font-bold border transition" style={{ backgroundColor: taskFilter === 'Todas' ? PALETTE.bordoPrincipal : PALETTE.fundoCartoes, color: taskFilter === 'Todas' ? '#fff' : PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }}>
                      Todas ({tasks.length})
                    </button>
                    {['Alta', 'Média', 'Baixa'].map(priority => (
                      <button key={priority} onClick={() => setTaskFilter(priority)} className="px-3 py-1.5 rounded-lg text-xs font-bold border transition" style={{ backgroundColor: taskFilter === priority ? PALETTE.bordoPrincipal : PALETTE.fundoCartoes, color: taskFilter === priority ? '#fff' : PALETTE.textoPrincipal, borderColor: PALETTE.linhasBordas }}>
                        {priority} prioridade
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <Search size={14} style={{ color: PALETTE.textoApoio }} />
                    <input
                      type="text"
                      value={taskSearch}
                      onChange={e => setTaskSearch(e.target.value)}
                      placeholder="Buscar por título, responsável ou processo..."
                      className="p-1.5 px-3 border rounded-lg text-xs w-60"
                      style={{ borderColor: PALETTE.linhasBordas }}
                    />
                  </div>
                </div>
              </div>

              {/* Colunas Kanban */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
                {['A fazer', 'Em andamento', 'Em revisão', 'Concluída'].map(status => {
                  const columnTasks = tasks.filter(task => {
                    const matchesStatus = task.status === status;
                    const matchesFilter = taskFilter === 'Todas' || task.priority === taskFilter;
                    const matchesSearch = !taskSearch.trim() ||
                      task.title.toLowerCase().includes(taskSearch.toLowerCase()) ||
                      (task.assignee && task.assignee.toLowerCase().includes(taskSearch.toLowerCase())) ||
                      (task.process && task.process.toLowerCase().includes(taskSearch.toLowerCase()));
                    return matchesStatus && matchesFilter && matchesSearch;
                  });

                  return (
                    <section
                      key={status}
                      onDragOver={e => e.preventDefault()}
                      onDrop={e => {
                        const id = e.dataTransfer.getData('text/plain');
                        if (id) moveTask(id, status);
                      }}
                      className="rounded-2xl border p-3 min-h-[350px]"
                      style={{ backgroundColor: PALETTE.caixaTotal, borderColor: PALETTE.linhasBordas }}
                    >
                      <div className="flex items-center justify-between px-1 pb-3 border-b mb-3" style={{ borderColor: PALETTE.linhasBordas }}>
                        <h4 className="text-xs font-bold uppercase tracking-wide" style={{ color: PALETTE.bordoEscuro }}>{status}</h4>
                        <span className="text-[10px] rounded-full px-2 py-0.5 bg-white font-bold border" style={{ borderColor: PALETTE.linhasBordas }}>
                          {columnTasks.length}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {columnTasks.map(task => {
                          const completedCheck = (task.checklist || []).filter((c: any) => c.completed).length;
                          const totalCheck = (task.checklist || []).length;

                          return (
                            <article
                              key={task.id}
                              draggable
                              onDragStart={e => e.dataTransfer.setData('text/plain', task.id)}
                              onClick={() => setSelectedTaskModal({ ...task })}
                              className="p-3.5 rounded-xl bg-white border shadow-sm cursor-pointer hover:border-amber-400 transition space-y-2.5 relative group"
                              style={{ borderColor: PALETTE.linhasBordas }}
                            >
                              <div className="flex justify-between items-start gap-2">
                                <h5 className="text-xs font-bold leading-relaxed pr-6" style={{ color: PALETTE.textoPrincipal }}>
                                  {task.title}
                                </h5>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (window.confirm('Excluir esta tarefa?')) {
                                      setTasks(prev => prev.filter(t => t.id !== task.id));
                                    }
                                  }}
                                  title="Excluir tarefa"
                                  className="text-amber-700 opacity-60 hover:opacity-100 p-1"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>

                              {task.description && (
                                <p className="text-[10px] line-clamp-2" style={{ color: PALETTE.textoApoio }}>
                                  {task.description}
                                </p>
                              )}

                              {/* Vínculo com processo */}
                              {task.process && (
                                <div className="text-[9px] font-mono font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 truncate">
                                  Proc: {task.process}
                                </div>
                              )}

                              {/* Indicadores */}
                              <div className="flex flex-wrap items-center gap-2 text-[9px]" style={{ color: PALETTE.textoApoio }}>
                                {totalCheck > 0 && (
                                  <span className={`flex items-center gap-1 font-semibold ${completedCheck === totalCheck ? 'text-emerald-700' : ''}`}>
                                    <CheckSquare size={11} /> {completedCheck}/{totalCheck}
                                  </span>
                                )}
                                {(task.comments || []).length > 0 && (
                                  <span className="flex items-center gap-1 font-semibold">
                                    <MessageSquare size={11} /> {(task.comments || []).length}
                                  </span>
                                )}
                                {(task.attachments || []).length > 0 && (
                                  <span className="flex items-center gap-1 font-semibold">
                                    <Paperclip size={11} /> {(task.attachments || []).length}
                                  </span>
                                )}
                              </div>

                              {/* Prioridade e Prazos */}
                              <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t" style={{ borderColor: PALETTE.linhasBordas }}>
                                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: task.priority === 'Alta' ? '#FBEDD4' : task.priority === 'Média' ? '#F5F1E7' : '#DDF4E9', color: task.priority === 'Alta' ? '#8B5E1A' : task.priority === 'Média' ? '#775B28' : '#24624D' }}>
                                  {task.priority}
                                </span>
                                {task.dueDate && (
                                  <span className="text-[9px] font-semibold flex items-center gap-1 text-slate-600">
                                    <Clock size={10} /> {task.dueDate}
                                  </span>
                                )}
                              </div>

                              {/* Usuários envolvidos */}
                              <div className="flex justify-between items-center text-[9px] pt-1 text-slate-500">
                                <span>Resp: <strong>{task.assignee || 'Dra. Valeska'}</strong></span>
                                <span className="text-[8px] opacity-75">Criador: {task.createdBy || 'Dra. Valeska'}</span>
                              </div>

                              {/* Controles rápidos Inline */}
                              <div className="flex gap-1 pt-1" onClick={e => e.stopPropagation()}>
                                <select
                                  aria-label="Prioridade da tarefa"
                                  value={task.priority}
                                  onChange={e => setTasks(prev => prev.map(t => t.id === task.id ? { ...t, priority: e.target.value } : t))}
                                  className="min-w-0 flex-1 text-[9px] border rounded p-1 bg-white"
                                >
                                  <option>Alta</option>
                                  <option>Média</option>
                                  <option>Baixa</option>
                                </select>
                                <select
                                  aria-label="Mover tarefa"
                                  value={task.status}
                                  onChange={e => moveTask(task.id, e.target.value)}
                                  className="min-w-0 flex-1 text-[9px] border rounded p-1 bg-white font-bold"
                                >
                                  {['A fazer', 'Em andamento', 'Em revisão', 'Concluída'].map(s => <option key={s}>{s}</option>)}
                                </select>
                              </div>
                            </article>
                          );
                        })}
                        {columnTasks.length === 0 && <p className="text-[10px] text-center py-8 opacity-60">Nenhuma tarefa aqui</p>}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUBABA: APURAÇÃO DE VERBAS POR PROCESSO */}
          {activeTab === 'workspace' && workspaceSubTab === 'calculadoras' && (
            <div className="p-6 rounded-2xl border space-y-6" style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas }}>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-4" style={{ borderColor: PALETTE.linhasBordas }}>
                <div>
                  <h3 className="font-serif font-bold text-lg" style={{ color: PALETTE.textoPrincipal }}>
                    Calculadoras Jurídicas
                  </h3>
                  <p className="text-xs" style={{ color: PALETTE.textoApoio }}>
                    Simulação completa de verbas trabalhistas e apuração de gasto mensal da criança.
                  </p>
                </div>

                {/* Sub-tab switcher */}
                <div className="flex bg-white rounded-xl border p-1" style={{ borderColor: PALETTE.linhasBordas }}>
                  <button
                    onClick={() => setCalcSubTab('trabalhista')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      calcSubTab === 'trabalhista' ? 'shadow-sm text-white' : 'hover:bg-black/5'
                    }`}
                    style={{
                      backgroundColor: calcSubTab === 'trabalhista' ? PALETTE.bordoPrincipal : 'transparent',
                      color: calcSubTab === 'trabalhista' ? '#FFFFFF' : PALETTE.textoPrincipal
                    }}
                  >
                    Calculadora Trabalhista
                  </button>
                  <button
                    onClick={() => setCalcSubTab('crianca')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      calcSubTab === 'crianca' ? 'shadow-sm text-white' : 'hover:bg-black/5'
                    }`}
                    style={{
                      backgroundColor: calcSubTab === 'crianca' ? PALETTE.bordoPrincipal : 'transparent',
                      color: calcSubTab === 'crianca' ? '#FFFFFF' : PALETTE.textoPrincipal
                    }}
                  >
                    Gasto Mensal da Criança
                  </button>
                </div>
              </div>

              {/* Sub-tab 1: Trabalhista */}
              {calcSubTab === 'trabalhista' && (
                <div className="w-full rounded-2xl overflow-hidden border shadow-sm bg-white" style={{ borderColor: PALETTE.linhasBordas }}>
                  <iframe
                    title="Calculadora Trabalhista"
                    className="w-full h-[900px] border-0"
                    srcDoc={`<!DOCTYPE html>
<html lang="pt-BR" data-theme="${isDarkMode ? 'dark' : 'light'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Calculadora de Verbas Trabalhistas | Valeska Monteiro</title>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
<style>
:root{--bg:#F3F4F6;--card:#FFFFFF;--ink:#111827;--mute:#6B7280;--wine:#7E0A25;--wine2:#5A1A2C;--gold:#7E1B33;--tint:#F9F1F3;--line:#E5E7EB;--ok:#059669;--neg:#D97706;--accent:#7E0A25;
box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#121820;--card:#1E293B;--ink:#F9FAFB;--mute:#9CA3AF;--wine:#7E0A25;--wine2:#5A1A2C;--gold:#F5EEE9;--tint:#2B2229;--line:#334155;--ok:#34D399;--neg:#F59E0B;--accent:#7E0A25;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#121820;--card:#1E293B;--ink:#F9FAFB;--mute:#9CA3AF;--wine:#7E0A25;--wine2:#5A1A2C;--gold:#F5EEE9;--tint:#2B2229;--line:#334155;--ok:#34D399;--neg:#F59E0B;--accent:#7E0A25;color-scheme:dark}
html{scroll-padding-top:env(safe-area-inset-top,0px)}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:'Inter',system-ui,sans-serif;line-height:1.5}
.hero{background:linear-gradient(var(--wine2),var(--wine));color:#F5EEE9;text-align:center;padding:34px 18px 38px}
.kicker{color:#F5EEE9;letter-spacing:.2em;font-size:11px;font-weight:600;margin:0 0 8px}
h1{font-family:'Playfair Display',serif;font-size:31px;line-height:1.1;margin:0 auto 10px;max-width:640px}
.hero p{margin:4px auto;max-width:560px;font-size:14px;opacity:.92}
.wrap{max-width:1040px;margin:0 auto;padding:16px 16px 100px}
.chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-bottom:12px}
.chip{border:1px solid var(--wine);background:transparent;color:var(--accent);border-radius:999px;padding:6px 12px;font:inherit;font-size:12px;cursor:pointer}
.chip.s{cursor:default;color:var(--mute);border-color:var(--line)}
.chip.wine{font-weight:600}
.intro{font-size:14px;color:var(--mute);margin:0 0 16px}
.layout{display:grid;grid-template-columns:1fr 330px;gap:20px;align-items:start}
@media(max-width:860px){.layout{grid-template-columns:1fr}}
details.card{background:var(--card);border:1px solid var(--line);border-radius:10px;margin-bottom:16px}
summary{list-style:none;cursor:pointer;padding:16px 20px;display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-family:'Playfair Display',serif;font-size:20px;font-weight:700;color:var(--accent)}
summary::-webkit-details-marker{display:none}
summary small{font-family:'Inter',sans-serif;font-size:12px;font-weight:600;color:var(--mute)}
summary:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.body{padding:2px 20px 22px;border-top:1px solid var(--gold)}
.fg{display:grid;grid-template-columns:1fr 1fr;gap:18px 20px;margin-top:14px}
@media(max-width:560px){.fg{grid-template-columns:1fr}}
.full{grid-column:1/-1}
.l{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;font-weight:600;color:var(--mute)}
.f input,.f select{width:100%;border:0;border-bottom:1.5px solid var(--line);background:transparent;color:var(--ink);font:inherit;font-size:16px;padding:8px 0;border-radius:0}
.f input:focus,.f select:focus{border-bottom-color:var(--wine);outline:none}
.f input:focus-visible,.f select:focus-visible{outline:none;border-bottom-color:var(--accent)}
.f textarea{width:100%;min-height:120px;border:1.5px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);font:inherit;font-size:15px;padding:10px 12px;resize:vertical;margin-top:6px}.f textarea:focus{outline:none;border-color:var(--wine)}
.help{font-size:12.5px;color:var(--mute);margin:4px 0 0}
.q{font-weight:600;font-size:15px;margin:20px 0 4px}
.opts{display:grid;gap:8px;margin-top:8px}
.opt{position:relative;display:block;cursor:pointer}
.opt input{position:absolute;opacity:0;inset:0;width:100%;height:100%;cursor:pointer;margin:0}
.box{display:block;border:1.5px solid var(--line);border-radius:10px;padding:11px 14px;background:transparent}
.box b{display:block;font-size:15px}.box span{font-size:12.5px;color:var(--mute)}
.opt input:checked+.box{border-color:var(--wine);background:var(--tint)}
.opt input:focus-visible+.box{outline:2px solid var(--gold);outline-offset:2px}
.row{display:grid;grid-template-columns:1fr 120px 28px;gap:10px;align-items:end;margin-top:10px}
.row button{border:0;background:none;color:var(--mute);font-size:18px;cursor:pointer}
.add{border:0;background:none;color:var(--accent);font:inherit;font-weight:600;font-size:13px;cursor:pointer;margin-top:10px;padding:0}
.sum{position:sticky;top:16px;min-width:0;overflow:hidden;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:18px}
.sum h3{margin:0 0 10px;font-size:11px;letter-spacing:.14em;color:var(--mute)}
.tot{border:1.5px solid var(--gold);background:var(--tint);border-radius:8px;padding:14px;text-align:center}
.tot .v{font-family:'Playfair Display',serif;font-size:30px;font-weight:700;color:var(--accent);line-height:1.1}
.tot .k{font-size:10.5px;letter-spacing:.12em;color:var(--mute)}
.mini{display:flex;gap:12px;justify-content:space-between;font-size:13.5px;padding:8px 2px;border-bottom:1px solid var(--line)}
.hint{font-size:13px;color:var(--mute);margin:12px 0 0}
.sum table{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:6px}
.sum td{padding:5px 2px;border-bottom:1px solid var(--line);vertical-align:top}
.sum td:last-child{text-align:right;white-space:nowrap}
.sum tr.p td:last-child{color:var(--ok)}.sum tr.d td:last-child{color:var(--neg)}
.sum td:first-child{overflow-wrap:anywhere}.sum td.nt{white-space:normal;text-align:left;color:var(--mute);font-size:12px;line-height:1.4;padding-top:10px}.mini b{white-space:nowrap}
.sum summary{font:600 13px 'Inter',sans-serif;padding:10px 0;color:var(--accent)}
.b{display:block;width:100%;border-radius:8px;padding:12px;font:inherit;font-weight:600;font-size:14px;cursor:pointer;margin-top:8px;text-align:center}
.b.w{background:var(--wine);color:#fff;border:1.5px solid var(--wine)}
.b.o{background:transparent;color:var(--ink);border:1.5px solid var(--line)}
.b.ow{background:transparent;color:var(--accent);border:1.5px solid var(--wine)}
.b:disabled{opacity:.45;cursor:not-allowed}
.note{font-size:11.5px;color:var(--mute);margin:12px 0 0}
.bar{display:none}
@media(max-width:860px){.bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:5;background:var(--wine);color:#fff;padding:10px 16px calc(10px + env(safe-area-inset-bottom,0px));justify-content:space-between;align-items:center}
.bar button{background:#f6efe2;color:var(--wine);border:0;border-radius:999px;padding:9px 16px;font:inherit;font-weight:600;font-size:13px}.bar b{font-family:'Playfair Display',serif;font-size:22px}.bar small{display:block;font-size:10.5px;opacity:.8}
.sum{position:static}}
#toast{position:fixed;left:50%;bottom:calc(80px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:10px 16px;border-radius:999px;font-size:14px;opacity:0;pointer-events:none;transition:opacity .2s;z-index:9}
#toast.on{opacity:1}
.hide{display:none!important}
</style>
</head>
<body>
<div class="hero">
<p class="kicker">APURAÇÃO DE VERBAS</p>
<h1>Calculadora de Verbas Trabalhistas e Indenizações</h1>
</div>
<div class="wrap">
<div class="chips">
<span class="chip s" id="saved">Salvo automaticamente neste aparelho</span>
<button class="chip" id="bJson">Baixar dados (.json)</button>
<button class="chip" id="bOpen">Abrir dados (.json)</button>
<button class="chip wine" id="bNew">Novo cálculo</button>
<input type="file" id="fOpen" accept=".json,application/json" class="hide">
</div>
<p class="intro">Responda as perguntas abaixo com os dados do seu contrato de trabalho. Valores aproximados já ajudam: o resumo mostra, em tempo real, uma estimativa do que você pode receber, já com os descontos legais. Se não souber alguma informação, deixe em branco e continue.</p>
<div class="layout"><main>

<details class="card" open><summary>1. Quem é você <small id="s1"></small></summary><div class="body"><div class="fg f">
<div><label class="l" for="nome">Nome completo</label><input id="nome" autocomplete="name" placeholder="Como está nos seus documentos"></div>
<div><label class="l" for="idade">Sua idade</label><input id="idade" type="number" min="14" max="99" inputmode="numeric" placeholder="Ex.: 34"></div>
<div class="full"><label class="l" for="ctps">Carteira de trabalho (PDF), opcional</label><input id="ctps" type="file" accept="application/pdf">
<p class="help" id="ctpsH">Fotografe ou escaneie a página do contrato e salve em PDF. O arquivo não sai do seu aparelho; depois é só enviá-lo no WhatsApp junto com o resumo.</p></div>
</div></div></details>

<details class="card" open><summary>2. Seu contrato de trabalho <small id="s2"></small></summary><div class="body"><div class="fg f">
<div><label class="l" for="adm">Quando você começou a trabalhar</label><input id="adm" type="date"><p class="help">Está na carteira, na página do contrato.</p></div>
<div><label class="l" for="des">Quando o contrato terminou</label><input id="des" type="date"><p class="help">Último dia de trabalho, ou data da demissão.</p></div>
<div><label class="l" for="sal">Seu último salário bruto (R$)</label><input id="sal" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0,00"><p class="help">O valor antes dos descontos, como no contracheque.</p></div>
<div><label class="l" for="venc">Férias que você ainda não tirou</label><select id="venc"><option value="0">Nenhuma, estou com as férias em dia</option><option value="1">1 período (12 meses de trabalho sem tirar)</option><option value="2">2 períodos</option><option value="3">3 períodos ou mais</option></select><p class="help">Cada ano de trabalho dá direito a 30 dias de férias.</p></div>
<div class="full"><label class="l" for="fgts">Saldo do FGTS (R$), se souber</label><input id="fgts" type="number" step="0.01" min="0" inputmode="decimal" placeholder="Deixe em branco se não souber"><p class="help">Veja no app FGTS. Sem esse valor, estimamos 8% do salário por mês trabalhado.</p></div>
</div></div></details>

<details class="card" open><summary>3. Como o contrato terminou <small id="s3"></small></summary><div class="body">
<p class="q">O que aconteceu?</p>
<div class="opts" id="mot">
<label class="opt"><input type="radio" name="motivo" value="sjc" checked><span class="box"><b>A empresa me mandou embora</b><span>Dispensa sem justa causa.</span></span></label>
<label class="opt"><input type="radio" name="motivo" value="ri"><span class="box"><b>A empresa descumpriu o contrato</b><span>Rescisão indireta: salário atrasado, FGTS sem depósito, assédio, ofensas.</span></span></label>
<label class="opt"><input type="radio" name="motivo" value="ac"><span class="box"><b>Fizemos um acordo</b><span>Eu e a empresa combinamos juntos de encerrar (art. 484-A da CLT).</span></span></label>
<label class="opt"><input type="radio" name="motivo" value="pd"><span class="box"><b>Eu pedi para sair</b><span>Pedido de demissão.</span></span></label>
<label class="opt"><input type="radio" name="motivo" value="jc"><span class="box"><b>Fui demitido por justa causa</b><span>A empresa alegou falta grave.</span></span></label>
</div>
<div id="avBox"><p class="q" id="avQ">E o aviso prévio?</p>
<div class="opts">
<label class="opt"><input type="radio" name="aviso" value="ind" checked><span class="box"><b id="avI"></b><span id="avIs"></span></span></label>
<label class="opt"><input type="radio" name="aviso" value="trab"><span class="box"><b id="avT"></b><span id="avTs"></span></span></label>
</div></div>
<div class="fg f">
<p class="q full" style="margin:0">Descontos legais</p><p class="help full" style="margin:-10px 0 0">INSS e Imposto de Renda são calculados automaticamente pelas tabelas oficiais. Responda apenas o que se aplica a você.</p><div><label class="l" for="dep">Dependentes no Imposto de Renda</label><input id="dep" type="number" min="0" value="0" inputmode="numeric"><p class="help">Filhos ou cônjuge que você declara. Na dúvida, deixe 0.</p></div>
<div><label class="l" for="pens">Pensão alimentícia que você paga (%)</label><input id="pens" type="number" step="0.01" min="0" max="100" value="0" inputmode="decimal"><p class="help">Percentual descontado por decisão judicial. Deixe 0 se não paga. Também reduz a base do Imposto de Renda.</p></div>
<div><label class="l" for="vt">Recebia vale-transporte?</label><select id="vt"><option value="0">Não</option><option value="1">Sim (desconto de até 6% do salário)</option></select><p class="help">A lei permite descontar 6% do salário, proporcional aos dias trabalhados.</p></div>
<div><label class="l" for="adi13">13º já adiantado (R$)</label><input id="adi13" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0,00"><p class="help">Se já recebeu a 1ª parcela do 13º este ano, informe o valor.</p></div>
<div><label class="l" for="outd">Outros descontos (R$)</label><input id="outd" type="number" step="0.01" min="0" value="0" inputmode="decimal"><p class="help">Faltas, vales, adiantamentos ou parcela de empréstimo consignado.</p></div>
</div></div></details>

<details class="card"><summary>4. Indenizações, se houver <small id="s4"></small></summary><div class="body">
<p class="q">Você sofreu humilhação, assédio ou ofensa no trabalho? (dano moral)</p>
<div class="opts" id="grau">
<label class="opt"><input type="radio" name="grau" value="0" checked><span class="box"><b>Não, ou prefiro avaliar depois</b></span></label>
<label class="opt"><input type="radio" name="grau" value="3"><span class="box"><b>Leve</b><span>Constrangimento pontual.</span></span></label>
<label class="opt"><input type="radio" name="grau" value="5"><span class="box"><b>Média</b><span>Situações repetidas ou ofensas diretas.</span></span></label>
<label class="opt"><input type="radio" name="grau" value="20"><span class="box"><b>Grave</b><span>Humilhação frequente, assédio, abalo sério.</span></span></label>
<label class="opt"><input type="radio" name="grau" value="50"><span class="box"><b>Gravíssima</b><span>Violência, discriminação ou dano permanente.</span></span></label>
</div>
<div class="f" id="relBox" style="margin-top:14px"><label class="l" for="relato">Conte exatamente o que você sofreu</label><textarea id="relato" maxlength="2000" placeholder="Ex.: fui xingado na frente dos colegas, em que dias, quem fez, se havia testemunhas..."></textarea><p class="help">Escreva com suas palavras, com datas, nomes e o que aconteceu. Quanto mais detalhe, melhor a análise da advogada.</p></div>
<div class="f" id="morBox" style="margin-top:14px"><label class="l" for="mor">Valor que você pretende pedir (R$)</label><input id="mor" type="number" step="0.01" min="0" inputmode="decimal" placeholder="Se não souber, deixe em branco"><p class="help">Opcional. É só a sua expectativa: o valor final é definido pelo juiz.</p></div>
<p class="q">Você teve prejuízos em dinheiro por causa disso? (dano material)</p>
<p class="help">Ex.: remédios, tratamento, transporte, salário que deixou de ganhar. Escreva o item e o valor.</p>
<div class="f" id="mats"></div>
<button class="add" id="addM">+ adicionar item</button>
</div></details>

</main>
<aside class="sum" id="sum">
<h3>RESUMO</h3>
<div class="tot"><div class="v" id="total">R$ 0,00</div><div class="k">TOTAL ESTIMADO</div></div>
<div class="mini"><span>Descontos legais (INSS, IR e outros)</span><b id="rD">R$ 0,00</b></div>
<div class="mini"><span>Verbas rescisórias líquidas</span><b id="rL">R$ 0,00</b></div>
<div class="mini"><span>Danos morais</span><b id="rM">R$ 0,00</b></div>
<div class="mini"><span>Danos materiais</span><b id="rT">R$ 0,00</b></div>
<p class="hint" id="hint">Preencha as etapas 1 e 2 para ver o cálculo.</p>
<details id="det" class="hide"><summary>Ver detalhes do cálculo</summary><table id="tb"></table></details>
<button class="b w" id="wa">Enviar no WhatsApp</button>
<div class="hint hide" id="waBox">O PDF foi baixado: anexe-o na conversa. Se o WhatsApp não abriu, copie a mensagem e envie para <b>(27) 99752-5314</b>.<button class="b ow" id="cpy" style="margin-top:8px">Copiar mensagem</button></div>
<button class="b ow" id="pdf">Gerar PDF com os valores</button>
<p class="hint hide" id="dlbox"></p>
<p class="note">Estimativa informativa, sem valor de cálculo judicial. INSS (tabela progressiva) e IRRF (com dedução por dependente, pensão e redutor de 2026) são calculados automaticamente; aviso e férias indenizados e a multa do FGTS são isentos. Confira as tabelas vigentes. Horas extras, comissões e adicionais não estão incluídos. A análise final é da advogada.</p>
</aside></div></div>
<div class="bar"><div><small>TOTAL ESTIMADO</small><b id="barT">R$ 0,00</b></div><button id="goSum">Ver resumo</button></div>
<div id="toast"></div>
<script>
const $=id=>document.getElementById(id);
const brl=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const r2=n=>Math.round(n*100)/100;
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const fd=d=>d.toLocaleDateString('pt-BR');
const dim=(y,m)=>new Date(y,m+1,0).getDate();
const ZAP='5527997525314',IDS=['nome','idade','adm','des','sal','venc','fgts','dep','outd','mor','pens','vt','adi13','relato'];
let R=null,mats=[{d:'',v:''}],arq='',lastTxt='';
const rad=n=>(document.querySelector('input[name="'+n+'"]:checked')||{}).value;

function inss(b){const t=[[1621,.075],[2902.84,.09],[4354.27,.12],[8475.55,.14]];let p=0,v=0;b=Math.min(b,8475.55);for(const[l,a]of t){if(b>p){v+=(Math.min(b,l)-p)*a;p=l}}return r2(v)}
function ir(bruto,ins,dep,ex){const b=bruto-ins-dep*189.59-(ex||0);const t=[[2428.80,0,0],[2826.65,.075,182.16],[3751.05,.15,394.16],[4664.68,.225,675.49],[1e12,.275,908.73]];let i=0;for(const[l,a,d]of t){if(b<=l){i=b*a-d;break}}i=Math.max(0,i);if(bruto<=5000)return 0;if(bruto<=7350)i=Math.max(0,i-(978.62-0.133145*bruto));return r2(i)}
function avos13(a,f){const y=f.getFullYear();let n=0;for(let m=0;m<=f.getMonth();m++){let s=1,e=dim(y,m);if(a.getFullYear()===y){if(m<a.getMonth())continue;if(m===a.getMonth())s=a.getDate()}if(m===f.getMonth())e=f.getDate();if(e-s+1>=15)n++}return n}
function avosFer(a,f){let an=new Date(f.getFullYear(),a.getMonth(),a.getDate());if(an>f)an.setFullYear(an.getFullYear()-1);if(an<a)an=a;let m=(f.getFullYear()-an.getFullYear())*12+f.getMonth()-an.getMonth();if(new Date(an.getFullYear(),an.getMonth()+m,an.getDate())>f)m--;const base=new Date(an.getFullYear(),an.getMonth()+m,an.getDate());const dias=Math.round((f-base)/864e5)+1;if(dias>=15)m++;return Math.min(12,Math.max(0,m))}

function syncAviso(){
 const m=rad('motivo'),pdm=m==='pd';
 $('avBox').classList.toggle('hide',m==='jc');
 if(pdm){$('avQ').textContent='Você vai cumprir o aviso prévio?';
 $('avI').textContent='Não vou cumprir';$('avIs').textContent='A empresa pode descontar 1 salário do que você tem a receber.';
 $('avT').textContent='Vou cumprir (trabalhar até o fim do aviso)';$('avTs').textContent='Nada é descontado.'}
 else{$('avQ').textContent='E o aviso prévio?';
 $('avI').textContent='Fui dispensado na hora e a empresa paga o aviso';$('avIs').textContent='Aviso indenizado: você recebe o valor sem precisar trabalhar.';
 $('avT').textContent='Trabalhei durante o aviso';$('avTs').textContent='O aviso foi cumprido trabalhando; nada a receber por ele.'}
}
function compute(){
 const sal=parseFloat($('sal').value);
 if(!$('adm').value||!$('des').value||!(sal>0))return{miss:'Preencha as datas e o salário (etapa 2) para ver o cálculo.'};
 const adm=pd($('adm').value),des=pd($('des').value);
 if(des<adm)return{miss:'A data em que o contrato terminou precisa ser depois da data de início.'};
 const mot=rad('motivo'),aviso=rad('aviso'),dep=+$('dep').value||0,venc=+$('venc').value||0,outd=+$('outd').value||0;
 const L=[];const add=(t,d,v)=>{if(v)L.push({t,d,v:r2(v)})};
 let anos=des.getFullYear()-adm.getFullYear();if(new Date(des.getFullYear(),adm.getMonth(),adm.getDate())>des)anos--;
 const avDias=Math.min(90,30+3*Math.max(0,anos));
 const empresa=['sjc','ri','ac'].includes(mot),ind=aviso==='ind';
 const proj=(empresa&&ind)?new Date(des.getFullYear(),des.getMonth(),des.getDate()+avDias):des;
 const dias=Math.min(30,des.getDate());const saldo=sal/30*dias;
 add(\`Saldo de salário (\${dias} dias)\`,'p',saldo);
 let avP=0;
 if(empresa&&ind){avP=sal/30*avDias*(mot==='ac'?.5:1);add(\`Aviso prévio indenizado (\${avDias} dias\${mot==='ac'?', 50%':''})\`,'p',avP)}
 let dec=0;
 if(mot!=='jc'){const a13=avos13(adm,proj);dec=sal/12*a13;add(\`13º proporcional (\${a13}/12)\`,'p',dec);
 const af=avosFer(adm,proj);const fp=sal/12*af;add(\`Férias proporcionais (\${af}/12)\`,'p',fp);add('1/3 sobre férias proporcionais','p',fp/3)}
 if(venc>0){add(\`Férias vencidas (\${venc} período\${venc>1?'s':''})\`,'p',sal*venc);add('1/3 sobre férias vencidas','p',sal*venc/3)}
 const meses=Math.max(1,(des.getFullYear()-adm.getFullYear())*12+des.getMonth()-adm.getMonth()+1);
 const saldoF=$('fgts').value!==''?parseFloat($('fgts').value):sal*.08*meses;
 const fgtsRes=.08*(saldo+avP+dec);
 let multa=0;if(mot==='sjc'||mot==='ri')multa=.4*(saldoF+fgtsRes);if(mot==='ac')multa=.2*(saldoF+fgtsRes);
 add(\`Multa do FGTS (\${mot==='ac'?20:40}%)\`,'p',multa);
 const pensP=(+$('pens').value||0)/100;const iN=inss(saldo);const pensS=r2(pensP*(saldo-iN));const bS=Math.max(0,saldo-iN-dep*189.59-pensS);add(\`INSS sobre saldo de salário (base \${brl(saldo)})\`,'d',iN);add(\`IRRF sobre saldo de salário (base \${brl(bS)})\`,'d',ir(saldo,iN,dep,pensS));
 let pensT=pensS;if(dec){const i13=inss(dec),p13=r2(pensP*(dec-i13)),b13=Math.max(0,dec-i13-dep*189.59-p13);add(\`INSS sobre 13º (base \${brl(dec)})\`,'d',i13);add(\`IRRF sobre 13º (base \${brl(b13)})\`,'d',ir(dec,i13,dep,p13));pensT+=p13}
 add(\`Pensão alimentícia (\${(pensP*100).toLocaleString('pt-BR')}%)\`,'d',pensT);
 if($('vt').value==='1')add('Vale-transporte (6% do salário)','d',sal*.06*dias/30);
 add('Adiantamento de 13º já recebido','d',+$('adi13').value||0);
 if(mot==='pd'&&ind)add('Desconto de aviso prévio não cumprido','d',sal);
 add('Outros descontos','d',outd);
 let prov=0,desc=0;L.forEach(l=>l.d==='p'?prov+=l.v:desc+=l.v);
 const liquido=r2(prov-desc),mult=+rad('grau')||0;
 const moral=mult>0&&$('mor').value!==''?parseFloat($('mor').value)||0:0;
 const mat=mats.reduce((s,m)=>s+(parseFloat(m.v)||0),0);
 const mLabel={sjc:'Dispensa sem justa causa',ri:'Rescisão indireta',pd:'Pedido de demissão',ac:'Acordo (art. 484-A CLT)',jc:'Dispensa por justa causa'}[mot];
 return{nome:$('nome').value.trim(),dmDef:mult>0&&!moral,relato:mult>0?$('relato').value.trim():'',idade:$('idade').value,adm,des,sal,mLabel,aviso:mot==='jc'?'Não se aplica':(ind?'Indenizado':'Trabalhado'),avDias,anos,L,fgtsRes:r2(fgtsRes),liquido,desc:r2(desc),moral:r2(moral),mat:r2(mat),matItems:mats.filter(m=>parseFloat(m.v)>0),total:r2(liquido+moral+mat),arq}
}
function renderMats(){
 $('mats').innerHTML=mats.map((m,i)=>\`<div class="row"><div><label class="l">Item</label><input data-i="\${i}" data-k="d" value="\${(m.d||'').replace(/"/g,'&quot;')}" placeholder="Ex.: remédios, transporte"></div><div><label class="l">Valor (R$)</label><input data-i="\${i}" data-k="v" type="number" step="0.01" min="0" inputmode="decimal" value="\${m.v}" placeholder="0,00"></div><button data-x="\${i}" aria-label="Remover item">×</button></div>\`).join('');
}
function update(){
 const sal=parseFloat($('sal').value)||0;
 
$('morBox').classList.toggle('hide',!(+rad('grau')));$('relBox').classList.toggle('hide',!(+rad('grau')));
 R=compute();
 const ok=!R.miss,show=ok?R:{liquido:0,moral:0,mat:0,total:0};
 $('total').textContent=$('barT').textContent=brl(show.total);$('rL').textContent=brl(show.liquido);$('rD').textContent=show.desc?'- '+brl(show.desc):brl(0);$('rM').textContent=show.dmDef?'A definir':brl(show.moral);$('rT').textContent=brl(show.mat);
 
$('det').classList.toggle('hide',!ok);
 $('hint').textContent=ok?'Valores calculados. Use os botões abaixo para copiar, enviar ou gerar o PDF.':R.miss;
 $('s1').textContent=$('nome').value.trim()&&$('idade').value?'✓ completo':'';
 $('s2').textContent=ok?\`✓ \${R.anos} ano(s) de casa\`:'';
 $('s3').textContent=ok?'✓ '+R.mLabel:'';
 $('s4').textContent=ok&&(R.moral||R.mat)?'✓ '+brl(R.moral+R.mat):'';
 if(ok){let h='';R.L.forEach(l=>h+=\`<tr class="\${l.d}"><td>\${l.t}</td><td>\${l.d==='d'?'- ':''}\${brl(l.v)}</td></tr>\`);h+='<tr><td colspan="2" class="nt">Isentos de INSS e IR: aviso prévio indenizado, férias indenizadas com 1/3 e multa do FGTS.</td></tr>';$('tb').innerHTML=h}
 save();
}
function state(){const s={};IDS.forEach(i=>s[i]=$(i).value);s.motivo=rad('motivo');s.aviso=rad('aviso');s.grau=rad('grau');s.mats=mats;return s}
function apply(s){IDS.forEach(i=>{if(s[i]!==undefined)$(i).value=s[i]});['motivo','aviso','grau'].forEach(n=>{const e=document.querySelector(\`input[name="\${n}"][value="\${s[n]}"]\`);if(e)e.checked=true});mats=(s.mats&&s.mats.length)?s.mats:[{d:'',v:''}];renderMats();syncAviso();update()}
function save(){try{localStorage.setItem('calc-trab',JSON.stringify(state()));const t=new Date();$('saved').textContent='Salvo automaticamente às '+t.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}catch(e){}}
function texto(){
 const r=R;let t=\`*Simulação trabalhista*\\nCliente: \${r.nome}\${r.idade?' ('+r.idade+' anos)':''}\\nAdmissão: \${fd(r.adm)} | Desligamento: \${fd(r.des)}\\nMotivo: \${r.mLabel}\\nAviso prévio: \${r.aviso}\\nÚltimo salário: \${brl(r.sal)}\\n\`;
 if(r.arq)t+=\`Carteira de trabalho (PDF): \${r.arq}\\n\`;
 t+=\`\\n*Verbas*\\n\`;r.L.forEach(l=>t+=\`\${l.d==='d'?'(-) ':''}\${l.t}: \${brl(l.v)}\\n\`);
 t+=\`\\nDescontos legais: - \${brl(r.desc)}\\nVerbas líquidas: \${brl(r.liquido)}\\n\`;
 if(r.moral)t+=\`Danos morais: \${brl(r.moral)}\\n\`;else if(r.dmDef)t+='Danos morais: valor a definir (arbitrado pelo juiz)\\n';if(r.relato)t+=\`Relato do que sofreu: \${r.relato}\\n\`;
 if(r.mat){t+=\`Danos materiais: \${brl(r.mat)}\\n\`;r.matItems.forEach(m=>t+=\` - \${m.d||'Item'}: \${brl(parseFloat(m.v))}\\n\`)}
 return t+\`\\n*Total estimado: \${brl(r.total)}*\\n\\nValores estimados, sujeitos à análise da advogada.\`}
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),3800)}
function needName(){if(R.miss){toast(R.miss);return true}if(!R.nome){toast('Informe seu nome na etapa 1');$('nome').focus();return true}}
function resetForm(){IDS.forEach(i=>$(i).value='');$('dep').value=0;$('outd').value=0;$('pens').value=0;$('vt').value='0';$('venc').value='0';$('ctps').value='';arq='';apply({motivo:'sjc',aviso:'ind',grau:'0',mats:[]});$('ctpsH').textContent='Fotografe ou escaneie a página do contrato e salve em PDF. O arquivo não sai do seu aparelho; depois é só enviá-lo no WhatsApp junto com o resumo.'}
function ensurePdf(){if(window.jspdf)return Promise.resolve(true);return new Promise(r=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js';s.onload=()=>r(!!window.jspdf);s.onerror=()=>r(false);document.head.appendChild(s)})}
async function saveFile(data,filename){
 let dl=null;try{dl=window.claude?await window.claude.use('downloads'):null}catch(e){}
 if(!dl){const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));const bx=$('dlbox');bx.classList.remove('hide');bx.innerHTML='Arquivo pronto: <a href="'+u+'" download="'+filename+'" target="_blank" rel="noopener" style="color:var(--accent);font-weight:600">toque aqui para abrir ou baixar</a>';try{const a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove()}catch(e){}return toast('Arquivo gerado. Se o download não iniciar, use o link abaixo do botão.')}
 try{await dl.save({filename,data})}catch(e){if(!e||e.code!=='declined')toast('Não foi possível salvar ('+((e&&e.code)||'erro')+'). Tente novamente.')}}
document.addEventListener('input',e=>{const t=e.target;$('waBox').classList.add('hide');if(t.dataset&&t.dataset.i!==undefined){mats[+t.dataset.i][t.dataset.k]=t.value}update()});
document.addEventListener('change',e=>{if(e.target.name==='motivo')syncAviso();update()});
document.addEventListener('click',e=>{const x=e.target.dataset&&e.target.dataset.x;if(x!==undefined&&x!==''){mats.splice(+x,1);if(!mats.length)mats=[{d:'',v:''}];renderMats();update()}});
$('addM').onclick=()=>{mats.push({d:'',v:''});renderMats();const i=document.querySelectorAll('#mats input');i[i.length-2].focus()};
$('ctps').onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.type!=='application/pdf'||f.size>15e6){e.target.value='';arq='';$('ctpsH').textContent='Escolha um arquivo PDF de até 15 MB.';return}arq=f.name;$('ctpsH').textContent='Anexado: '+f.name+'. Lembre de enviá-lo no WhatsApp.';update()};
$('wa').onclick=()=>{
 if(needName())return;
 // Abra o WhatsApp imediatamente durante o clique do usuário. Aguardar a geração
 // do PDF antes de window.open fazia o navegador bloquear a nova janela.
 lastTxt=texto();
 const url='https://wa.me/'+ZAP+'?text='+encodeURIComponent(lastTxt);
 const waWindow=window.open(url,'_blank');
 $('waBox').classList.remove('hide');
 $('waBox').firstChild.textContent='Mensagem preparada para envio. Se o WhatsApp não abriu, clique no link abaixo.';
 let fallback=$('waFallbackLink');
 if(!fallback){fallback=document.createElement('a');fallback.id='waFallbackLink';fallback.style.cssText='display:block;margin-top:8px;color:var(--accent);font-weight:700';$('waBox').appendChild(fallback)}
 fallback.href=url;fallback.target='_blank';fallback.rel='noopener noreferrer';fallback.textContent='Abrir WhatsApp com a mensagem pronta';
 if(!waWindow)toast('O navegador bloqueou a nova janela. Clique no link “Abrir WhatsApp com a mensagem pronta”.');
};
$('bJson').onclick=()=>saveFile(JSON.stringify(state(),null,1),'calculo-trabalhista.json');
$('bOpen').onclick=()=>$('fOpen').click();
$('fOpen').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{apply(JSON.parse(await f.text()));toast('Dados carregados')}catch(x){toast('Arquivo inválido')}e.target.value=''};
$('bNew').onclick=()=>{const bn=$('bNew');if(!bn.dataset.c){bn.dataset.c='1';bn.textContent='Confirmar: apagar tudo';toast('Toque de novo para apagar os dados e começar do zero');setTimeout(()=>{delete bn.dataset.c;bn.textContent='Novo cálculo'},4000);return}delete bn.dataset.c;bn.textContent='Novo cálculo';IDS.forEach(i=>$(i).value='');$('dep').value=0;$('outd').value=0;$('pens').value=0;$('vt').value='0';$('venc').value='0';$('ctps').value='';arq='';apply({motivo:'sjc',aviso:'ind',grau:'0',mats:[]});$('dlbox').classList.add('hide');$('waBox').classList.add('hide');$('ctpsH').textContent='Fotografe ou escaneie a página do contrato e salve em PDF. O arquivo não sai do seu aparelho; depois é só enviá-lo no WhatsApp junto com o resumo.';toast('Novo cálculo iniciado');window.scrollTo({top:0,behavior:'smooth'})};
$('goSum').onclick=()=>$('sum').scrollIntoView({behavior:'smooth'});
async function gerarPdf(){
 if(!await ensurePdf()){toast('Não foi possível carregar o gerador de PDF. Verifique a internet e tente de novo.');return null}
 const d=new window.jspdf.jsPDF({unit:'mm',format:'a4'});const W=210;let y=0;
 const head=()=>{d.setFillColor(125,31,61);d.rect(0,0,W,30,'F');d.setTextColor(246,239,226);d.setFont('times','bold');d.setFontSize(18);d.text('VALESKA MONTEIRO',15,14);d.setTextColor(217,189,126);d.setFont('helvetica','normal');d.setFontSize(9);d.text('Advocacia e Consultoria Jurídica | OAB/ES 41.715',15,21);y=42};
 head();d.setTextColor(42,26,32);d.setFont('times','bold');d.setFontSize(16);d.text('Simulação de verbas trabalhistas e indenizações',15,y);y+=9;
 d.setFont('helvetica','normal');d.setFontSize(10);
 const info=[\`Cliente: \${R.nome}\${R.idade?' ('+R.idade+' anos)':''}\`,\`Admissão: \${fd(R.adm)} Desligamento: \${fd(R.des)}\`,\`Motivo: \${R.mLabel} Aviso prévio: \${R.aviso}\`,\`Último salário: \${brl(R.sal)}\`];
 if(R.arq)info.push(\`Carteira de trabalho (PDF): \${R.arq}\`);
 info.forEach(s=>{d.text(s,15,y);y+=6});y+=4;
 const row=(a,b,bold,neg)=>{if(y>270){d.addPage();head()}d.setFont('helvetica',bold?'bold':'normal');d.setFontSize(10);d.setTextColor(42,26,32);d.text(a,15,y);if(neg)d.setTextColor(163,58,58);d.text(b,195,y,{align:'right'});d.setDrawColor(227,214,192);d.line(15,y+2,195,y+2);y+=7};
 R.L.forEach(l=>row(l.t,(l.d==='d'?'- ':'')+brl(l.v),false,l.d==='d'));
 y+=2;row('Total de descontos legais (INSS, IR e outros)','- '+brl(R.desc),true,true);row('Verbas rescisórias líquidas',brl(R.liquido),true);
 if(R.moral)row('Indenização por danos morais',brl(R.moral),true);else if(R.dmDef)row('Indenização por danos morais','A definir pelo juiz',true);if(R.relato){d.setFont('helvetica','italic');d.setFontSize(9);d.setTextColor(122,106,110);d.splitTextToSize('Relato do cliente: '+R.relato,175).forEach(s=>{if(y>275){d.addPage();head()}d.text(s,18,y);y+=4.5});y+=2}
 if(R.mat){row('Indenização por danos materiais',brl(R.mat),true);R.matItems.forEach(m=>row(' '+(m.d||'Item'),brl(parseFloat(m.v))))}
 y+=4;if(y>262){d.addPage();head()}d.setFillColor(239,227,200);d.setDrawColor(168,132,63);d.rect(15,y-5,180,14,'FD');d.setFont('times','bold');d.setFontSize(14);d.setTextColor(125,31,61);d.text('TOTAL ESTIMADO',18,y+4);d.text(brl(R.total),192,y+4,{align:'right'});y+=20;
 d.setFont('helvetica','italic');d.setFontSize(8);d.setTextColor(122,106,110);
 d.splitTextToSize('Estimativa informativa, sem valor de cálculo judicial. O depósito de FGTS sobre a rescisão ('+brl(R.fgtsRes)+') vai para a conta vinculada e não integra o total. Horas extras, comissões e adicionais não foram considerados. A análise final é feita pela advogada.',180).forEach(s=>{d.text(s,15,y);y+=4});
 d.setFont('helvetica','normal');d.text('Valeska Monteiro OAB/ES 41.715 | Cel: (27) 99752-5314 | contato@valeskamonteiro.adv.br',105,288,{align:'center'});
 return{blob:d.output('blob'),name:'simulacao-trabalhista-'+R.nome.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g,'')+'.pdf'}
};
$('cpy').onclick=async()=>{const t=lastTxt;if(!t)return toast('Nada para copiar.');try{await navigator.clipboard.writeText(t);toast('Mensagem copiada')}catch(e){const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy');toast('Mensagem copiada')}catch(x){toast('Não foi possível copiar')}a.remove()}};
function printPdfFallback(printWindow){
 if(!printWindow || printWindow.closed){toast('O navegador bloqueou a janela de impressão. Permita pop-ups e tente novamente.');return false}
 const escapeHtml=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const lines=texto().split('\\n');
 const body=lines.map(line=>line.trim()?'<p>'+escapeHtml(line.split('*').join(''))+'</p>':'<div class="space"></div>').join('');
 const printableHtml='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Simulação trabalhista</title><style>body{font:12px Arial,sans-serif;color:#111827;margin:24mm 18mm}header{background:#5A1A2C;color:#F5EEE9;padding:18px;margin:-12mm -6mm 18px}h1{font:bold 20px Georgia;margin:0 0 6px}header p{margin:0;color:#B598A0}p{white-space:pre-wrap;line-height:1.45;margin:4px 0}.space{height:7px}.foot{margin-top:28px;border-top:1px solid #B598A0;padding-top:8px;font-size:10px}@media print{button{display:none}}</style></head><body><header><h1>VALESKA MONTEIRO</h1><p>Advocacia e Consultoria Jurídica | OAB/ES 41.715</p></header><h2>Simulação de verbas trabalhistas</h2>'+body+'<div class="foot">Estimativa informativa, sujeita à conferência profissional.</div></body></html>';
 printWindow.document.open();
 printWindow.document.write(printableHtml);
 printWindow.document.close();
 // O print é disparado pelo contexto pai; assim não precisamos embutir outro <script>
 // no HTML da janela (o que encerrava prematuramente o script da calculadora).
 setTimeout(()=>{try{printWindow.focus();printWindow.print()}catch(e){toast('A janela abriu, mas não foi possível iniciar a impressão. Use Ctrl+P e escolha Salvar como PDF.')}},500);
 toast('Prévia pronta. Na janela aberta, escolha Imprimir e depois Salvar como PDF.');
 return true;
}
$('pdf').onclick=async()=>{
 if(needName())return;
 // Abrir a janela ainda dentro do clique do usuário evita bloqueio de pop-up
 // enquanto o gerador de PDF é carregado de forma assíncrona.
 const printWindow=window.open('about:blank','_blank');
 let f=null;
 try{f=await gerarPdf()}catch(error){toast('O gerador de PDF não respondeu. Abrindo a versão para impressão.')}
 if(f){if(printWindow&&!printWindow.closed)printWindow.close();await saveFile(f.blob,f.name);return}
 printPdfFallback(printWindow);
};
try{const s=localStorage.getItem('calc-trab');if(s)apply(JSON.parse(s));else{renderMats();syncAviso();update()}}catch(e){renderMats();syncAviso();update()}
</script>
</body>
</html>`}
                  />
                </div>
              )}

              {/* Sub-tab 2: Criança */}
              {calcSubTab === 'crianca' && (
                <div className="w-full rounded-2xl overflow-hidden border shadow-sm bg-white" style={{ borderColor: PALETTE.linhasBordas }}>
                  <iframe
                    title="Calculadora Gasto Mensal da Criança"
                    className="w-full h-[900px] border-0"
                    srcDoc={`<!DOCTYPE html>
<html lang="pt-BR" data-theme="${isDarkMode ? 'dark' : 'light'}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Calculadora de Gasto Mensal da Criança</title>
<style>
 @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Inter:wght@400;500;600;700&display=swap');

 :root{
 --ink:#111827;
 --ink-soft:#6B7280;
 --paper:#F3F4F6;
 --paper-alt:#FFFFFF;
 --burgundy-900:#5A1A2C;
 --burgundy-700:#7E0A25;
 --burgundy-500:#7E1B33;
 --gold-600:#7E1B33;
 --gold-300:#B598A0;
 --gold-100:#F9F1F3;
 --line:#E5E7EB;
 --green-700:#059669;
 color-scheme:light;
 }
 :root[data-theme="dark"]{
 --ink:#F9FAFB;
 --ink-soft:#9CA3AF;
 --paper:#121820;
 --paper-alt:#1E293B;
 --burgundy-900:#5A1A2C;
 --burgundy-700:#7E0A25;
 --burgundy-500:#B83250;
 --gold-600:#F5EEE9;
 --gold-300:#B598A0;
 --gold-100:#334155;
 --line:#334155;
 --green-700:#34D399;
 color-scheme:dark;
 }

 *{box-sizing:border-box;}
 html,body{margin:0;padding:0;}
 body{
 background:var(--paper);
 color:var(--ink);
 font-family:'Inter',sans-serif;
 -webkit-font-smoothing:antialiased;
 padding:0 0 64px;
 }

 h1,h2,h3,.serif{font-family:'Playfair Display',serif;}
 a,button,input,textarea,select{font-family:inherit;}
 button{cursor:pointer;}
 :root[data-theme="dark"] input, :root[data-theme="dark"] textarea, :root[data-theme="dark"] select{background-color:var(--paper-alt);color:var(--ink);border-color:var(--line);}
 :root[data-theme="dark"] .card, :root[data-theme="dark"] .panel, :root[data-theme="dark"] .box, :root[data-theme="dark"] .item, :root[data-theme="dark"] .summary{background-color:var(--paper-alt);color:var(--ink);border-color:var(--line);}

 /* header band */
 .band{
 background:linear-gradient(135deg,var(--burgundy-900),var(--burgundy-700));
 color:var(--paper-alt);
 padding:28px 24px 32px;
 text-align:center;
 border-bottom:3px solid var(--gold-600);
 position:relative;
 }
 .band h1{
 font-size:clamp(24px,4vw,34px);
 font-weight:600;
 margin:0 0 8px;
 letter-spacing:0.3px;
 }
 .band p{
 margin:0 auto;
 max-width:560px;
 font-size:14px;
 color:var(--gold-100);
 line-height:1.55;
 }
 .band .eyebrow{
 text-transform:uppercase;
 letter-spacing:2.5px;
 font-size:11px;
 color:var(--gold-300);
 margin-bottom:8px;
 font-weight:600;
 }

 .topbar{
 max-width:1080px;margin:0 auto;padding:16px 20px 0;
 display:flex;justify-content:flex-start;align-items:center;gap:10px;flex-wrap:wrap;
 }
 .savebadge{
 font-size:13px;color:var(--ink-soft);
 background:var(--paper-alt);border:1.5px solid var(--gold-300);
 border-radius:20px;padding:8px 18px;
 }
 .toolbtn{
 font-size:13px;font-weight:600;color:var(--burgundy-700);
 background:var(--paper-alt);border:1.5px solid var(--gold-300);
 border-radius:20px;padding:8px 18px;
 }
 .toolbtn:hover{background:var(--gold-100);}

 .wrap{max-width:1080px;margin:0 auto;padding:0 20px;}

 /* child info card */
 .info-card{
 background:var(--paper-alt);
 border:1px solid var(--line);
 border-radius:10px;
 padding:22px 24px;
 margin-top:14px;
 box-shadow:0 8px 24px -14px rgba(62,15,28,0.35);
 display:grid;
 grid-template-columns:repeat(auto-fit,minmax(170px,1fr));
 gap:16px;
 }
 .field label{
 display:block;
 font-size:11.5px;
 text-transform:uppercase;
 letter-spacing:1px;
 color:var(--ink-soft);
 margin-bottom:6px;
 font-weight:600;
 }
 .field input, .field textarea{
 width:100%;
 border:none;
 border-bottom:1.5px solid var(--gold-300);
 background:transparent;
 padding:6px 2px;
 font-size:15px;
 color:var(--ink);
 outline:none;
 }
 .field input:focus, .field textarea:focus{border-bottom-color:var(--burgundy-700);}

 .instructions{
 max-width:1080px;
 margin:22px auto 6px;
 padding:0 20px;
 font-size:14px;
 color:var(--ink-soft);
 line-height:1.6;
 }

 /* layout */
 .layout{
 max-width:1080px;
 margin:18px auto 0;
 padding:0 20px;
 display:grid;
 grid-template-columns:1fr 330px;
 gap:28px;
 align-items:start;
 }

 /* ledger sections */
 .cat{
 background:var(--paper-alt);
 border:1px solid var(--line);
 border-radius:10px;
 padding:20px 22px 16px;
 margin-bottom:18px;
 }
 .cat-header{
 display:flex;
 justify-content:space-between;
 align-items:center;
 border-bottom:2px solid var(--gold-600);
 padding-bottom:8px;
 margin-bottom:10px;
 cursor:pointer;
 user-select:none;
 }
 .cat-header-left{display:flex;align-items:center;gap:8px;}
 .cat-header h3{
 margin:0;
 font-size:19px;
 font-weight:600;
 color:var(--burgundy-700);
 letter-spacing:0.2px;
 }
 .cat-chevron{
 font-size:12px;color:var(--gold-600);
 transition:transform .18s ease;
 display:inline-block;
 }
 .cat.collapsed .cat-chevron{transform:rotate(-90deg);}
 .cat.collapsed .items,.cat.collapsed .add-item{display:none;}
 .cat-subtotal{
 font-family:'Playfair Display',serif;
 font-size:16px;
 font-weight:600;
 color:var(--ink-soft);
 white-space:nowrap;
 }

 .item-row{
 display:flex;
 align-items:center;
 gap:10px;
 padding:8px 0;
 border-bottom:1px dotted var(--line);
 }
 .item-row:last-of-type{border-bottom:none;}

 .label-input{
 flex:1;
 min-width:0;
 border:none;
 background:transparent;
 font-size:14.5px;
 color:var(--ink);
 padding:4px 2px;
 outline:none;
 border-bottom:1px dotted transparent;
 }
 .label-input:focus{border-bottom:1px dotted var(--gold-600);}
 .label-input::placeholder{color:#B7A9A0;}

 .value-wrap{
 display:flex;
 align-items:center;
 gap:4px;
 flex:0 0 auto;
 }
 .value-wrap .prefix{font-size:13px;color:var(--ink-soft);}
 .value-input{
 width:92px;
 text-align:right;
 border:none;
 border-bottom:1.5px solid var(--gold-300);
 background:transparent;
 font-size:14.5px;
 padding:4px 2px;
 outline:none;
 color:var(--ink);
 font-variant-numeric:tabular-nums;
 }
 .value-input:focus{border-bottom-color:var(--burgundy-700);}
 .value-input.wide{width:130px;}

 .period-select{
 border:none;
 background:transparent;
 font-size:12px;
 color:var(--ink-soft);
 outline:none;
 cursor:pointer;
 flex:0 0 auto;
 padding:4px 0;
 }
 .period-select:focus{color:var(--burgundy-700);}

 .remove-item{
 background:none;
 border:none;
 color:#B79A9C;
 font-size:17px;
 cursor:pointer;
 line-height:1;
 padding:2px 4px;
 border-radius:4px;
 }
 .remove-item:hover{color:var(--burgundy-700);background:var(--gold-100);}

 .add-item{
 margin-top:6px;
 background:none;
 border:none;
 color:var(--burgundy-700);
 font-size:13px;
 font-weight:600;
 cursor:pointer;
 padding:6px 2px;
 }
 .add-item:hover{text-decoration:underline;}

 .note-card{
 background:var(--paper-alt);
 border:1px solid var(--line);
 border-radius:10px;
 padding:18px 22px;
 margin-bottom:18px;
 }
 .note-card label{
 display:block;font-size:11.5px;text-transform:uppercase;letter-spacing:1px;
 color:var(--ink-soft);margin-bottom:8px;font-weight:600;
 }
 .note-card textarea{
 width:100%;min-height:64px;resize:vertical;border:1px solid var(--line);
 border-radius:6px;padding:10px;font-size:14px;color:var(--ink);outline:none;background:var(--paper);
 }
 .note-card textarea:focus{border-color:var(--gold-600);}

 .left-col{min-width:0;}

 /* pension calculation card */
 .pensao-desc{
 font-size:13px;color:var(--ink-soft);margin:2px 0 16px;line-height:1.55;
 }
 .method-toggle{
 display:flex;gap:20px;flex-wrap:wrap;margin-bottom:16px;font-size:13.5px;
 }
 .method-toggle label{display:flex;align-items:center;gap:7px;cursor:pointer;}
 .method-toggle input[type="radio"]{accent-color:var(--burgundy-700);}
 .method-fields{display:flex;flex-direction:column;gap:14px;margin-bottom:16px;}
 .field-inline label{
 display:block;font-size:12.5px;color:var(--ink-soft);margin-bottom:6px;
 }
 .pensao-result{
 background:var(--gold-100);
 border-radius:8px;
 padding:14px 18px;
 margin-top:6px;
 }
 .pensao-line{
 display:flex;justify-between;align-items:baseline;
 padding:6px 0;font-size:14px;border-bottom:1px dotted var(--gold-300);
 }
 .pensao-line:last-child{border-bottom:none;}
 .pensao-line strong{color:var(--ink);font-weight:600;}
 .pensao-line.highlight strong{
 color:var(--burgundy-700);font-family:'Playfair Display',serif;font-size:20px;
 }
 .pensao-line .small{font-size:12px;color:var(--ink-soft);margin-left:4px;}
 .pensao-note{
 font-size:11.5px;color:var(--ink-soft);margin-top:12px;line-height:1.55;font-style:italic;
 }

 /* summary panel */
 .summary{
 position:sticky;
 top:20px;
 background:var(--paper-alt);
 border:1px solid var(--line);
 border-radius:10px;
 padding:22px;
 }
 .summary .eyebrow{
 text-transform:uppercase;letter-spacing:1.5px;font-size:11px;color:var(--ink-soft);
 font-weight:600;margin-bottom:10px;
 }
 .selo{
 border:2px solid var(--gold-600);
 border-radius:8px;
 padding:16px 14px;
 text-align:center;
 background:linear-gradient(180deg,var(--gold-100),transparent);
 margin-bottom:18px;
 }
 .selo .total-value{
 font-family:'Playfair Display',serif;
 font-size:30px;
 font-weight:600;
 color:var(--burgundy-700);
 display:block;
 line-height:1.2;
 }
 .selo .total-label{
 font-size:11px;
 text-transform:uppercase;
 letter-spacing:1px;
 color:var(--ink-soft);
 }
 .selo .total-value.small{font-size:21px;}
 .selo-divider{height:1px;background:var(--gold-300);margin:12px 0;}

 .bars{margin-bottom:18px;}
 .bar-row{margin-bottom:10px;}
 .bar-row .bar-top{
 display:flex;justify-content:space-between;font-size:12.5px;color:var(--ink-soft);margin-bottom:4px;
 }
 .bar-track{height:6px;background:var(--gold-100);border-radius:4px;overflow:hidden;}
 .bar-fill{height:100%;background:linear-gradient(90deg,var(--burgundy-500),var(--gold-600));border-radius:4px;}
 .bars-empty{font-size:13px;color:var(--ink-soft);font-style:italic;}

 .summary-actions{display:flex;flex-direction:column;gap:8px;}
 .btn{
 display:flex;align-items:center;justify-content:center;gap:8px;
 padding:12px;border-radius:8px;border:1.5px solid transparent;
 font-size:14px;font-weight:600;
 }
 .btn-primary{background:var(--burgundy-700);color:#fff;border-color:var(--burgundy-700);}
 .btn-primary:hover{opacity:0.9;}
 .btn-secondary{background:transparent;border-color:var(--burgundy-700);color:var(--burgundy-700);}
 .btn-secondary:hover{background:var(--gold-100);}
 .btn-tertiary{background:transparent;border-color:transparent;color:var(--ink-soft);font-weight:500;}
 .btn-tertiary:hover{background:var(--paper);color:var(--burgundy-700);}
 .btn-row{display:flex;gap:8px;}
 .btn-row .btn{flex:1;font-size:12px;padding:9px 8px;}
 .toast{
 margin-top:10px;font-size:12.5px;color:var(--burgundy-700);text-align:center;
 opacity:0;transition:opacity .25s ease;height:14px;
 }
 .toast.show{opacity:1;}

 footer{
 max-width:1080px;margin:8px auto 0;padding:0 20px;
 font-size:12px;color:var(--ink-soft);text-align:center;line-height:1.6;
 }

 @media (max-width:880px){
 .layout{grid-template-columns:1fr;}
 .summary{position:static;order:-1;}
 .info-card{grid-template-columns:1fr 1fr;margin-top:14px;}
 }

 @media print{
 .band, .instructions, .add-item, .remove-item, .btn, .toast, .cat-chevron, .topbar{display:none !important;}
 body{background:#fff;padding:0;}
 .info-card{box-shadow:none;margin-top:0;border:1px solid #ccc;}
 .cat, .summary, .note-card{border:1px solid #ccc;box-shadow:none;break-inside:avoid;}
 .cat.collapsed .items,.cat.collapsed .add-item{display:block !important;}
 .layout{grid-template-columns:1fr 260px;}
 .summary{position:static;}
 .period-select{-webkit-appearance:none;appearance:none;padding-right:0;}
 }
</style>
</head>
<body>

 <div class="band">
 <div class="eyebrow">Apuração de despesas</div>
 <h1>Calculadora de Gasto Mensal da Criança</h1>
 <p>Preencha os valores aproximados que a criança gasta por mês. Isso ajuda a organizar, com clareza, as informações usadas no cálculo da pensão alimentícia.</p>
 </div>

 <div class="topbar">
 <span class="savebadge" id="saveBadge"><span id="saveBadgeText">Nada preenchido ainda</span></span>
 <button class="toolbtn" id="exportBtn" type="button">Baixar dados (.json)</button>
 <button class="toolbtn" id="importBtn" type="button">Abrir dados (.json)</button>
 <input type="file" id="importFile" accept="application/json" style="display:none;">
 <button class="toolbtn" id="newCalcBtn" type="button">Novo cálculo</button>
 </div>

 <div class="wrap">
 <div class="info-card">
 <div class="field">
 <label for="childName">Nome da criança</label>
 <input id="childName" type="text" placeholder="Opcional">
 </div>
 <div class="field">
 <label for="childAge">Idade</label>
 <input id="childAge" type="text" placeholder="Opcional">
 </div>
 <div class="field">
 <label for="filledBy">Preenchido por</label>
 <input id="filledBy" type="text" placeholder="Ex.: mãe, pai, responsável">
 </div>
 <div class="field">
 <label for="processo">Nº do processo</label>
 <input id="processo" type="text" placeholder="Opcional">
 </div>
 <div class="field">
 <label for="comarca">Comarca / Vara</label>
 <input id="comarca" type="text" placeholder="Opcional">
 </div>
 <div class="field">
 <label for="advogado">Advogado(a) responsável</label>
 <input id="advogado" type="text" placeholder="Nome e OAB">
 </div>
 </div>
 </div>

 <p class="instructions">
 Cada categoria já traz os gastos mais comuns. Você pode editar a descrição, apagar o que não se aplicar ou adicionar novos itens. Para cada gasto, indique ao lado se o valor informado é <strong>mensal</strong> ou <strong>anual</strong> (ex.: material escolar costuma ser um gasto anual) — a calculadora converte automaticamente para o valor mensal equivalente. Clique no título de uma categoria para recolhê-la. Tudo é salvo automaticamente neste navegador enquanto você preenche.
 </p>

 <div class="layout">
 <div class="left-col">
 <div id="formContainer"></div>

 <section class="cat" id="pensaoSection">
 <div class="cat-header" style="cursor:default;">
 <div class="cat-header-left"><h3>Estimativa da pensão alimentícia</h3></div>
 </div>
 <p class="pensao-desc">
 A partir do gasto mensal total calculated acima, estime o percentual e o valor da pensão considerando a renda de quem vai pagar.
 </p>

 <div class="method-toggle">
 <label><input type="radio" name="pensaoMethod" value="proporcional" checked> Dividir proporcionalmente à renda de cada responsável</label>
 <label><input type="radio" name="pensaoMethod" value="manual"> Definir um percentual fixo</label>
 </div>

 <div id="methodProporcional" class="method-fields">
 <div class="field-inline">
 <label for="rendaAlimentante">Renda mensal de quem vai pagar (alimentante)</label>
 <div class="value-wrap"><span class="prefix">R$</span>
 <input id="rendaAlimentante" class="value-input wide" type="text" inputmode="decimal" placeholder="0,00">
 </div>
 </div>
 <div class="field-inline">
 <label for="rendaGuardiao">Renda mensal do responsável guardião (opcional)</label>
 <div class="value-wrap"><span class="prefix">R$</span>
 <input id="rendaGuardiao" class="value-input wide" type="text" inputmode="decimal" placeholder="0,00">
 </div>
 </div>
 </div>

 <div id="methodManual" class="method-fields" style="display:none;">
 <div class="field-inline">
 <label for="percentualManual">Percentual do gasto total sob responsabilidade do alimentante</label>
 <div class="value-wrap">
 <input id="percentualManual" class="value-input" style="width:70px;" type="text" inputmode="decimal" placeholder="30">
 <span class="prefix">%</span>
 </div>
 </div>
 <div class="field-inline">
 <label for="rendaAlimentanteManual">Renda mensal de quem vai pagar (opcional, só para referência)</label>
 <div class="value-wrap"><span class="prefix">R$</span>
 <input id="rendaAlimentanteManual" class="value-input wide" type="text" inputmode="decimal" placeholder="0,00">
 </div>
 </div>
 </div>

 <div class="pensao-result">
 <div class="pensao-line"><span>Percentual aplicado</span><strong id="pensaoPercentual">—</strong></div>
 <div class="pensao-line highlight"><span>Valor estimado da pensão</span><strong id="pensaoValor">R$ 0,00</strong></div>
 <div class="pensao-line" id="pensaoRendaPctLine" style="display:none;">
 <span>Equivale a</span>
 <span><strong id="pensaoRendaPct">—</strong><span class="small">da renda do alimentante</span></span>
 </div>
 </div>

 <p class="pensao-note">
 Estimativa para apoiar a negociação ou a petição. O valor final da pensão considera outros elementos previstos no art. 1.694 do Código Civil (binômio necessidade-possibilidade), a critério do juízo.
 </p>
 </section>
 </div>

 <aside class="summary">
 <div class="eyebrow">Resumo</div>
 <div class="selo">
 <span class="total-value" id="grandTotal">R$ 0,00</span>
 <span class="total-label">Total mensal estimado</span>
 <div class="selo-divider"></div>
 <span class="total-value small" id="pensaoValorSummary">R$ 0,00</span>
 <span class="total-label">Pensão estimada</span>
 </div>

 <div class="bars" id="bars">
 <div class="bars-empty">Preencha os gastos para ver a distribuição por categoria.</div>
 </div>

 <div class="summary-actions">
 <button class="btn btn-primary" id="whatsappBtn" type="button">Enviar no WhatsApp</button>
 <button class="btn btn-secondary" id="printBtn" type="button">Gerar PDF com os valores</button>
 </div>
 <div class="toast" id="toast"></div>
 </aside>
 </div>

 <div class="wrap">
 <div class="note-card">
 <label for="obs">Observações</label>
 <textarea id="obs" placeholder="Alguma informação adicional relevante sobre os gastos da criança..."></textarea>
 </div>
 </div>

 <footer>
 Ferramenta de apoio para organização de dados — os valores devem ser conferidos com comprovantes sempre que possível. Os dados ficam salvos apenas neste navegador, neste computador.
 </footer>

<script>
(function(){
 let uid = 0;
 const newId = () => 'i' + (uid++);
 const STORAGE_KEY = 'calcGastoCriancaV2';

 function defaultCategories(){
 uid = 0;
 return [
 { id:'moradia', name:'Moradia (parte da criança)', items:[
 {id:newId(),label:'Aluguel ou financiamento (proporcional)',value:0,period:'mensal'},
 {id:newId(),label:'Condomínio (proporcional)',value:0,period:'mensal'},
 {id:newId(),label:'IPTU (proporcional)',value:0,period:'anual'},
 {id:newId(),label:'Água, luz, gás e internet (proporcional)',value:0,period:'mensal'},
 ], collapsed:false},
 { id:'alimentacao', name:'Alimentação', items:[
 {id:newId(),label:'Supermercado / feira',value:0,period:'mensal'},
 {id:newId(),label:'Lanches e alimentação escolar',value:0,period:'mensal'},
 ], collapsed:false},
 { id:'educacao', name:'Educação', items:[
 {id:newId(),label:'Mensalidade escolar',value:0,period:'mensal'},
 {id:newId(),label:'Material e uniforme escolar',value:0,period:'anual'},
 {id:newId(),label:'Transporte escolar',value:0,period:'mensal'},
 {id:newId(),label:'Atividades extracurriculares',value:0,period:'mensal'},
 ], collapsed:false},
 { id:'saude', name:'Saúde', items:[
 {id:newId(),label:'Plano de saúde',value:0,period:'mensal'},
 {id:newId(),label:'Medicamentos',value:0,period:'mensal'},
 {id:newId(),label:'Terapias e consultas',value:0,period:'mensal'},
 ], collapsed:false},
 { id:'vestuario', name:'Vestuário', items:[
 {id:newId(),label:'Roupas',value:0,period:'anual'},
 {id:newId(),label:'Calçados',value:0,period:'anual'},
 ], collapsed:false},
 { id:'lazer', name:'Lazer e cuidados', items:[
 {id:newId(),label:'Passeios e lazer',value:0,period:'mensal'},
 {id:newId(),label:'Cursos e esportes',value:0,period:'mensal'},
 {id:newId(),label:'Babá / creche',value:0,period:'mensal'},
 {id:newId(),label:'Produtos de higiene',value:0,period:'mensal'},
 ], collapsed:false},
 { id:'outros', name:'Outros gastos', items:[], collapsed:false },
 ];
 }

 let categories = defaultCategories();

 const formContainer = document.getElementById('formContainer');

 function escapeHtml(str){
 return String(str).replace(/[&<>"']/g, c => ({
 '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
 }[c]));
 }

 function formatNumber(n){
 return n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
 }

 function formatCurrency(n){
 return 'R$ ' + formatNumber(n);
 }

 function parseNumber(str){
 if(!str) return 0;
 let s = str.trim().replace(/[^\\d,.-]/g,'');
 if(s.includes(',') && s.includes('.')){
 s = s.replace(/\\./g,'').replace(',', '.');
 } else if(s.includes(',')){
 s = s.replace(',', '.');
 }
 const n = parseFloat(s);
 return isNaN(n) ? 0 : n;
 }

 function monthlyValue(item){
 const v = parseFloat(item.value) || 0;
 return item.period === 'anual' ? v / 12 : v;
 }

 function rowHtml(catId, item){
 const isAnual = item.period === 'anual';
 return \`
 <div class="item-row" data-item="\${item.id}">
 <input class="label-input" type="text" data-role="label" data-cat="\${catId}" data-item="\${item.id}"
 value="\${escapeHtml(item.label)}" placeholder="Descrição do gasto">
 <div class="value-wrap">
 <span class="prefix">R$</span>
 <input class="value-input" type="text" inputmode="decimal" data-role="value" data-cat="\${catId}" data-item="\${item.id}"
 value="\${item.value ? formatNumber(item.value) : ''}" placeholder="0,00">
 </div>
 <select class="period-select" data-role="period" data-cat="\${catId}" data-item="\${item.id}" title="O valor informado é mensal ou anual?">
 <option value="mensal" \${!isAnual ? 'selected' : ''}>/mês</option>
 <option value="anual" \${isAnual ? 'selected' : ''}>/ano</option>
 </select>
 <button class="remove-item" type="button" data-role="remove" data-cat="\${catId}" data-item="\${item.id}" title="Remover">× border</button>
 </div>\`;
 }

 function catHtml(cat){
 return \`
 <section class="cat \${cat.collapsed ? 'collapsed' : ''}" data-cat="\${cat.id}">
 <div class="cat-header" data-role="toggle-cat" data-cat="\${cat.id}">
 <div class="cat-header-left">
 <span class="cat-chevron">▾</span>
 <h3>\${escapeHtml(cat.name)}</h3>
 </div>
 <span class="cat-subtotal" id="subtotal-\${cat.id}">R$ 0,00</span>
 </div>
 <div class="items">
 \${cat.items.map(item => rowHtml(cat.id, item)).join('')}
 </div>
 <button class="add-item" type="button" data-role="add" data-cat="\${cat.id}">+ adicionar item</button>
 </section>\`;
 }

 function renderForm(){
 formContainer.innerHTML = categories.map(catHtml).join('');
 updateTotals();
 }

 function updateTotals(){
 let grand = 0;
 const catTotals = [];
 categories.forEach(cat => {
 const sub = cat.items.reduce((sum, it) => sum + monthlyValue(it), 0);
 grand += sub;
 catTotals.push({name: cat.name, value: sub});
 const el = document.getElementById('subtotal-' + cat.id);
 if(el) el.textContent = formatCurrency(sub);
 });

 document.getElementById('grandTotal').textContent = formatCurrency(grand);

 const barsEl = document.getElementById('bars');
 const withValue = catTotals.filter(c => c.value > 0).sort((a,b) => b.value - a.value);
 if(withValue.length === 0){
 barsEl.innerHTML = '<div class="bars-empty">Preencha os gastos para ver a distribuição por categoria.</div>';
 } else {
 barsEl.innerHTML = withValue.map(c => {
 const pct = grand > 0 ? Math.round((c.value / grand) * 100) : 0;
 return \`
 <div class="bar-row">
 <div class="bar-top"><span>\${escapeHtml(c.name)}</span><span>\${formatCurrency(c.value)}</span></div>
 <div class="bar-track"><div class="bar-fill" style="width:\${pct}%"></div></div>
 </div>\`;
 }).join('');
 }

 computePensao(grand);
 scheduleSave();
 }

 function computePensao(grandTotalArg){
 const grand = typeof grandTotalArg === 'number'
 ? grandTotalArg
 : categories.reduce((sum, cat) => sum + cat.items.reduce((s, it) => s + monthlyValue(it), 0), 0);

 const methodEl = document.querySelector('input[name="pensaoMethod"]:checked');
 const method = methodEl ? methodEl.value : 'proporcional';

 let percentual = 0;
 let rendaRef = 0;

 if(method === 'proporcional'){
 const rA = parseNumber(document.getElementById('rendaAlimentante').value);
 const rG = parseNumber(document.getElementById('rendaGuardiao').value);
 rendaRef = rA;
 percentual = (rA + rG) > 0 ? (rA / (rA + rG)) * 100 : 0;
 } else {
 percentual = parseNumber(document.getElementById('percentualManual').value);
 rendaRef = parseNumber(document.getElementById('rendaAlimentanteManual').value);
 }

 const valorPensao = grand * (percentual / 100);

 document.getElementById('pensaoPercentual').textContent = percentual > 0
 ? percentual.toFixed(1).replace('.', ',') + '%'
 : '—';
 document.getElementById('pensaoValor').textContent = formatCurrency(valorPensao);
 document.getElementById('pensaoValorSummary').textContent = formatCurrency(valorPensao);

 const pctLine = document.getElementById('pensaoRendaPctLine');
 let pctOfIncome = 0;
 if(rendaRef > 0){
 pctOfIncome = (valorPensao / rendaRef) * 100;
 document.getElementById('pensaoRendaPct').textContent = pctOfIncome.toFixed(1).replace('.', ',') + '% ';
 pctLine.style.display = 'flex';
 } else {
 pctLine.style.display = 'none';
 }

 return { percentual, valorPensao, rendaRef, pctOfIncome, method };
 }

 // ---------- persistence ----------
 let saveTimer = null;
 const saveBadge = document.getElementById('saveBadge');
 const saveBadgeText = document.getElementById('saveBadgeText');

 function currentState(){
 return {
 version: 2,
 child: {
 name: document.getElementById('childName').value,
 age: document.getElementById('childAge').value,
 filledBy: document.getElementById('filledBy').value,
 processo: document.getElementById('processo').value,
 comarca: document.getElementById('comarca').value,
 advogado: document.getElementById('advogado').value,
 },
 categories: categories,
 pensaoMethod: document.querySelector('input[name="pensaoMethod"]:checked').value,
 rendaAlimentante: document.getElementById('rendaAlimentante').value,
 rendaGuardiao: document.getElementById('rendaGuardiao').value,
 percentualManual: document.getElementById('percentualManual').value,
 rendaAlimentanteManual: document.getElementById('rendaAlimentanteManual').value,
 obs: document.getElementById('obs').value,
 savedAt: new Date().toISOString(),
 };
 }

 function scheduleSave(){
 saveBadge.classList.add('saving');
 saveBadgeText.textContent = 'Salvando...';
 clearTimeout(saveTimer);
 saveTimer = setTimeout(doSave, 500);
 }

 function doSave(){
 try{
 localStorage.setItem(STORAGE_KEY, JSON.stringify(currentState()));
 const now = new Date();
 const hh = String(now.getHours()).padStart(2,'0');
 const mm = String(now.getMinutes()).padStart(2,'0');
 saveBadge.classList.remove('saving');
 saveBadgeText.textContent = 'Salvo automaticamente às ' + hh + ':' + mm;
 }catch(e){
 saveBadge.classList.remove('saving');
 saveBadgeText.textContent = 'Não foi possível salvar automaticamente';
 }
 }

 function applyState(state){
 if(!state) return;
 document.getElementById('childName').value = state.child?.name || '';
 document.getElementById('childAge').value = state.child?.age || '';
 document.getElementById('filledBy').value = state.child?.filledBy || '';
 document.getElementById('processo').value = state.child?.processo || '';
 document.getElementById('comarca').value = state.child?.comarca || '';
 document.getElementById('advogado').value = state.child?.advogado || '';
 document.getElementById('obs').value = state.obs || '';

 if(Array.isArray(state.categories) && state.categories.length){
 uid = 0;
 categories = state.categories.map(cat => ({
 id: cat.id,
 name: cat.name,
 collapsed: !!cat.collapsed,
 items: (cat.items || []).map(it => {
 uid++;
 return { id: it.id || newId(), label: it.label || '', value: parseFloat(it.value) || 0, period: it.period === 'anual' ? 'anual' : 'mensal' };
 })
 }));
 }

 const method = state.pensaoMethod === 'manual' ? 'manual' : 'proporcional';
 document.querySelector(\`input[name="pensaoMethod"][value="\${method}"]\`).checked = true;
 document.getElementById('methodProporcional').style.display = method === 'proporcional' ? 'flex' : 'none';
 document.getElementById('methodManual').style.display = method === 'manual' ? 'flex' : 'none';

 document.getElementById('rendaAlimentante').value = state.rendaAlimentante ? formatNumber(parseNumber(state.rendaAlimentante)) : '';
 document.getElementById('rendaGuardiao').value = state.rendaGuardiao ? formatNumber(parseNumber(state.rendaGuardiao)) : '';
 document.getElementById('percentualManual').value = state.percentualManual ? parseNumber(state.percentualManual).toFixed(1).replace('.',',') : '';
 document.getElementById('rendaAlimentanteManual').value = state.rendaAlimentanteManual ? formatNumber(parseNumber(state.rendaAlimentanteManual)) : '';

 renderForm();
 }

 function hasAnyData(state){
 if(!state) return false;
 if(state.child && (state.child.name || state.child.age || state.child.filledBy || state.child.processo || state.child.comarca || state.child.advogado)) return true;
 if(state.obs) return true;
 if(state.rendaAlimentante || state.rendaGuardiao || state.percentualManual) return true;
 if(Array.isArray(state.categories)){
 return state.categories.some(cat => (cat.items||[]).some(it => (parseFloat(it.value)||0) > 0 || (it.label && it.label.trim() && !defaultLabels.has(it.label.trim()))));
 }
 return false;
 }

 const defaultLabels = new Set();
 defaultCategories().forEach(c => c.items.forEach(i => defaultLabels.add(i.label)));

 // ---------- event delegation ----------
 formContainer.addEventListener('input', e => {
 const t = e.target;
 if(t.dataset.role === 'value'){
 const cat = categories.find(c => c.id === t.dataset.cat);
 const item = cat && cat.items.find(i => i.id === t.dataset.item);
 if(item){
 item.value = parseNumber(t.value);
 updateTotals();
 }
 } else if(t.dataset.role === 'label'){
 const cat = categories.find(c => c.id === t.dataset.cat);
 const item = cat && cat.items.find(i => i.id === t.dataset.item);
 if(item){ item.label = t.value; scheduleSave(); }
 }
 });

 formContainer.addEventListener('change', e => {
 const t = e.target;
 if(t.dataset.role === 'period'){
 const cat = categories.find(c => c.id === t.dataset.cat);
 const item = cat && cat.items.find(i => i.id === t.dataset.item);
 if(item){
 item.period = t.value;
 updateTotals();
 }
 }
 });

 formContainer.addEventListener('focusout', e => {
 const t = e.target;
 if(t.dataset && t.dataset.role === 'value'){
 const cat = categories.find(c => c.id === t.dataset.cat);
 const item = cat && cat.items.find(i => i.id === t.dataset.item);
 if(item) t.value = item.value ? formatNumber(item.value) : '';
 }
 });

 formContainer.addEventListener('click', e => {
 const toggleHeader = e.target.closest('[data-role="toggle-cat"]');
 if(toggleHeader){
 const cat = categories.find(c => c.id === toggleHeader.dataset.cat);
 if(cat){
 cat.collapsed = !cat.collapsed;
 toggleHeader.closest('.cat').classList.toggle('collapsed', cat.collapsed);
 scheduleSave();
 }
 return;
 }
 const t = e.target;
 if(t.dataset.role === 'add'){
 const cat = categories.find(c => c.id === t.dataset.cat);
 const item = {id:newId(), label:'', value:0, period:'mensal'};
 cat.items.push(item);
 renderForm();
 const newLabel = formContainer.querySelector(\`.label-input[data-item="\${item.id}"]\`);
 if(newLabel) newLabel.focus();
 } else if(t.dataset.role === 'remove'){
 const cat = categories.find(c => c.id === t.dataset.cat);
 cat.items = cat.items.filter(i => i.id !== t.dataset.item);
 renderForm();
 }
 });

 document.querySelectorAll('input[name="pensaoMethod"]').forEach(radio => {
 radio.addEventListener('change', () => {
 document.getElementById('methodProporcional').style.display =
 document.querySelector('input[name="pensaoMethod"]:checked').value === 'proporcional' ? 'flex' : 'none';
 document.getElementById('methodManual').style.display =
 document.querySelector('input[name="pensaoMethod"]:checked').value === 'manual' ? 'flex' : 'none';
 computePensao();
 scheduleSave();
 });
 });

 ['rendaAlimentante', 'rendaGuardiao', 'percentualManual', 'rendaAlimentanteManual'].forEach(id => {
 const el = document.getElementById(id);
 el.addEventListener('input', () => { computePensao(); scheduleSave(); });
 el.addEventListener('focusout', () => {
 if(id === 'percentualManual'){
 const n = parseNumber(el.value);
 el.value = n ? n.toFixed(1).replace('.', ',') : '';
 } else {
 const n = parseNumber(el.value);
 el.value = n ? formatNumber(n) : '';
 }
 });
 });

 ['childName','childAge','filledBy','processo','comarca','advogado','obs'].forEach(id => {
 document.getElementById(id).addEventListener('input', scheduleSave);
 });

 // ---------- resumo de texto (negociação) ----------
 function buildResumoText(){
 const name = document.getElementById('childName').value.trim();
 const age = document.getElementById('childAge').value.trim();
 const filledBy = document.getElementById('filledBy').value.trim();
 const processo = document.getElementById('processo').value.trim();
 const comarca = document.getElementById('comarca').value.trim();
 const advogado = document.getElementById('advogado').value.trim();
 const obs = document.getElementById('obs').value.trim();
 const today = new Date().toLocaleDateString('pt-BR');

 let lines = [];
 lines.push('RESUMO DE GASTOS MENSAIS DA CRIANÇA');
 if(name) lines.push('Criança: ' + name + (age ? ' (' + age + ')' : ''));
 if(filledBy) lines.push('Preenchido por: ' + filledBy);
 if(processo) lines.push('Processo: ' + processo);
 if(comarca) lines.push('Comarca/Vara: ' + comarca);
 if(advogado) lines.push('Advogado(a) responsável: ' + advogado);
 lines.push('Data: ' + today);
 lines.push('');

 let grand = 0;
 categories.forEach(cat => {
 const filled = cat.items.filter(i => (parseFloat(i.value) || 0) > 0 || i.label.trim());
 if(filled.length === 0) return;
 const sub = cat.items.reduce((s,i) => s + monthlyValue(i), 0);
 grand += sub;
 lines.push(cat.name.toUpperCase());
 filled.forEach(i => {
 const raw = parseFloat(i.value) || 0;
 const label = i.label.trim() || '(sem descrição)';
 if(i.period === 'anual'){
 lines.push('- ' + label + ': ' + formatCurrency(raw) + '/ano (equivale a ' + formatCurrency(raw / 12) + '/mês)');
 } else {
 lines.push('- ' + label + ': ' + formatCurrency(raw) + '/mês');
 }
 });
 lines.push('Subtotal mensal: ' + formatCurrency(sub));
 lines.push('');
 });

 lines.push('TOTAL MENSAL ESTIMADO: ' + formatCurrency(grand));

 const pensao = computePensao(grand);
 lines.push('');
 lines.push('CÁLCULO DA PENSÃO ALIMENTÍCIA');
 lines.push('Método: ' + (pensao.method === 'proporcional' ? 'proporcional à renda de cada responsável' : 'percentual fixo'));
 lines.push('Percentual aplicado: ' + (pensao.percentual > 0 ? pensao.percentual.toFixed(1).replace('.', ',') + '%' : 'não informado'));
 lines.push('Valor estimado da pensão: ' + formatCurrency(pensao.valorPensao));
 if(pensao.rendaRef > 0){
 lines.push('Equivale a ' + pensao.pctOfIncome.toFixed(1).replace('.', ',') + '% da renda do alimentante informada (' + formatCurrency(pensao.rendaRef) + ')');
 }

 if(obs) { lines.push(''); lines.push('Observações: ' + obs); }

 return lines.join('\\n');
 }

 function showToast(msg){
 const toast = document.getElementById('toast');
 toast.textContent = msg;
 toast.classList.add('show');
 setTimeout(() => toast.classList.remove('show'), 2400);
 }

 document.getElementById('whatsappBtn').addEventListener('click', () => {
 // Não gerar/abrir o documento de impressão neste mesmo clique: dois pop-ups
 // concorrentes faziam o WhatsApp ser bloqueado em vários navegadores.
 const text = buildResumoText();
 const url = 'https://wa.me/?text=' + encodeURIComponent(text);
 const waWindow = window.open(url, '_blank');
 if(!waWindow){
   showToast('O navegador bloqueou a janela. Permita pop-ups para abrir o WhatsApp.');
   let link = document.getElementById('whatsappFallbackLink');
   if(!link){
     link = document.createElement('a');
     link.id = 'whatsappFallbackLink';
     link.textContent = 'Abrir WhatsApp com a mensagem pronta';
     link.target = '_blank'; link.rel = 'noopener';
     link.style.cssText = 'display:block;margin-top:8px;color:#7E0A25;font-weight:700';
     document.getElementById('whatsappBtn').insertAdjacentElement('afterend', link);
   }
   link.href = url;
 } else {
   showToast('Mensagem preparada no WhatsApp. Para anexar um PDF, gere-o no botão ao lado e anexe o arquivo na conversa.');
 }
 });

 // ---------- PDF / documento formal ----------
 function buildPrintableHtml(){
 const name = document.getElementById('childName').value.trim();
 const age = document.getElementById('childAge').value.trim();
 const filledBy = document.getElementById('filledBy').value.trim();
 const processo = document.getElementById('processo').value.trim();
 const comarca = document.getElementById('comarca').value.trim();
 const advogado = document.getElementById('advogado').value.trim();
 const obs = document.getElementById('obs').value.trim();
 const today = new Date().toLocaleDateString('pt-BR');

 let grand = 0;
 const catBlocks = categories.map(cat => {
 const filled = cat.items.filter(i => (parseFloat(i.value) || 0) > 0 || i.label.trim());
 if(filled.length === 0) return '';
 const sub = cat.items.reduce((s,i) => s + monthlyValue(i), 0);
 grand += sub;
 const rows = filled.map(i => {
 const raw = parseFloat(i.value) || 0;
 const label = escapeHtml(i.label.trim() || '(sem descrição)');
 const tag = i.period === 'anual' ? '/ano' : '/mês';
 const extra = i.period === 'anual' ? \` <span class="muted">(equivale a \${formatCurrency(raw/12)}/mês)</span>\` : '';
 return \`<div class="prow"><span>\${label}</span><span>\${formatCurrency(raw)}\${tag}\${extra}</span></div>\`;
 }).join('');
 return \`
 <div class="pcat">
 <div class="pcat-head"><h3>\${escapeHtml(cat.name)}</h3><strong>\${formatCurrency(sub)}</strong></div>
 \${rows}
 </div>\`;
 }).join('');

 const pensao = computePensao(grand);

 return \`<!DOCTYPE html>
<html lang="pt-BR" data-theme="${isDarkMode ? 'dark' : 'light'}"><head><meta charset="UTF-8">
<title>Resumo de Gastos - \${escapeHtml(name || 'Criança')}</title>
<style>
 @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Inter:wght@400;500;600;700&display=swap');
 *{box-sizing:border-box;}
 body{font-family:'Inter',sans-serif;color:#111827;max-width:760px;margin:0 auto;padding:36px 28px 60px;}
 h1{font-family:'Playfair Display',serif;color:#7E0A25;font-size:26px;margin:0 0 4px;}
 .sub{color:#6B7280;font-size:13px;margin-bottom:24px;}
 .meta{font-size:13.5px;color:#111827;margin-bottom:4px;}
 .pcat{margin-bottom:16px;border-bottom:1px solid #E5E7EB;padding-bottom:10px;}
 .pcat-head{display:flex;justify-content:space-between;border-bottom:2px solid #D97706;padding-bottom:6px;margin-bottom:8px;}
 .pcat-head h3{font-family:'Playfair Display',serif;font-size:17px;color:#7E0A25;margin:0;}
 .prow{display:flex;justify-content:space-between;font-size:13.5px;padding:3px 0;}
 .muted{color:#6B7280;font-size:12px;}
 .total-box{background:#F3F4F6;border:1.5px solid #E5E7EB;border-radius:8px;padding:16px 18px;margin:22px 0;text-align:center;}
 .total-box .val{font-family:'Playfair Display',serif;font-size:26px;color:#7E0A25;font-weight:600;}
 .pensao-box{border:1px solid #E5E7EB;border-radius:8px;padding:14px 18px;margin-bottom:20px;}
 .pensao-box .line{display:flex;justify-content:space-between;font-size:14px;padding:5px 0;border-bottom:1px dotted #E5E7EB;}
 .pensao-box .line:last-child{border-bottom:none;}
 .obs{font-size:13px;color:#111827;margin-top:10px;}
 .note{font-size:11px;color:#6B7280;font-style:italic;margin-top:18px;line-height:1.5;}
 .sig-block{margin-top:52px;text-align:center;}
 .sig-line{width:320px;margin:0 auto 6px;border-top:1px solid #111827;}
 .sig-name{font-size:13.5px;color:#111827;}
 .sig-role{font-size:12px;color:#6B7280;margin-top:2px;}
 .sig-place{font-size:13px;color:#111827;margin-bottom:46px;text-align:right;}
 .print-actions{margin:0 0 24px;}
 .print-actions button{background:#7E0A25;color:#fff;border:none;padding:10px 16px;border-radius:6px;font-size:13.5px;cursor:pointer;}
 @media print{ .print-actions{display:none;} body{padding:0 8px;} }
</style></head>
<body>
 <div class="print-actions"><button onclick="window.print()">Imprimir / salvar como PDF</button></div>
 <h1>Resumo de Gastos Mensais da Criança</h1>
 <div class="sub">Documento gerado em \${today}</div>
 \${name ? \`<div class="meta"><strong>Criança:</strong> \${escapeHtml(name)}\${age ? ' ('+escapeHtml(age)+')' : ''}</div>\` : ''}
 \${filledBy ? \`<div class="meta"><strong>Preenchido por:</strong> \${escapeHtml(filledBy)}</div>\` : ''}
 \${processo ? \`<div class="meta"><strong>Processo:</strong> \${escapeHtml(processo)}</div>\` : ''}
 \${comarca ? \`<div class="meta"><strong>Comarca/Vara:</strong> \${escapeHtml(comarca)}</div>\` : ''}

 <div style="margin-top:22px;">\${catBlocks}</div>

 <div class="total-box">
 <div class="val">\${formatCurrency(grand)}</div>
 <div class="muted">Total mensal estimado</div>
 </div>

 <div class="pensao-box">
 <div class="line"><span>Método</span><strong>\${pensao.method === 'proporcional' ? 'Proporcional à renda' : 'Percentual fixo'}</strong></div>
 <div class="line"><span>Percentual aplicado</span><strong>\${pensao.percentual > 0 ? pensao.percentual.toFixed(1).replace('.',',')+'%' : '—'}</strong></div>
 <div class="line"><span>Valor estimado da pensão</span><strong>\${formatCurrency(pensao.valorPensao)}</strong></div>
 \${pensao.rendaRef > 0 ? \`<div class="line"><span>Equivale a</span><strong>\${pensao.pctOfIncome.toFixed(1).replace('.',',')}% da renda do alimentante</strong></div>\` : ''}
 </div>

 \${obs ? \`<div class="obs"><strong>Observações:</strong> \${escapeHtml(obs)}</div>\` : ''}

 <div class="note">Estimativa para apoiar a negociação ou a petição. O valor final da pensão considers outros elementos previstos no art. 1.694 do Código Civil (binômio necessidade-possibilidade), a critério do juízo.</div>

 <div class="sig-place">\${comarca ? escapeHtml(comarca) + ', ' : ''}\${today}</div>
 <div class="sig-block">
 <div class="sig-line"></div>
 <div class="sig-name">\${advogado ? escapeHtml(advogado) : '&nbsp;'}</div>
 <div class="sig-role">Advogado(a)\${processo ? ' — Processo nº ' + escapeHtml(processo) : ''}</div>
 </div>
</body></html>\`;
 }

 function gerarPdf(){
 const printWindow = window.open('', '_blank');
 if(!printWindow){
 showToast('Permita pop-ups no navegador para gerar o PDF.');
 return false;
 }
 printWindow.document.open();
 printWindow.document.write(buildPrintableHtml());
 printWindow.document.close();
 setTimeout(() => {
 try{ printWindow.focus(); printWindow.print(); }catch(e){}
 }, 400);
 return true;
 }

 document.getElementById('printBtn').addEventListener('click', () => {
 gerarPdf();
 });

 // ---------- exportar / importar dados ----------
 document.getElementById('exportBtn').addEventListener('click', () => {
 const state = currentState();
 const blob = new Blob([JSON.stringify(state, null, 2)], {type:'application/json'});
 const url = URL.createObjectURL(blob);
 const a = document.createElement('a');
 const name = (document.getElementById('childName').value.trim() || 'calculo').replace(/[^a-zA-Z0-9-_]+/g,'-');
 const dateStr = new Date().toISOString().slice(0,10);
 a.href = url;
 a.download = \`gasto-crianca-\${name}-\${dateStr}.json\`;
 document.body.appendChild(a);
 a.click();
 document.body.removeChild(a);
 URL.revokeObjectURL(url);
 showToast('Arquivo baixado. Envie por e-mail ou WhatsApp.');
 });

 const importFile = document.getElementById('importFile');
 document.getElementById('importBtn').addEventListener('click', () => importFile.click());
 importFile.addEventListener('change', (e) => {
 const file = e.target.files[0];
 if(!file) return;
 const reader = new FileReader();
 reader.onload = () => {
 try{
 const state = JSON.parse(reader.result);
 applyState(state);
 doSave();
 showToast('Dados carregados com sucesso.');
 }catch(err){
 showToast('Arquivo inválido. Verifique se é um .json gerado por esta calculadora.');
 }
 };
 reader.readAsText(file);
 importFile.value = '';
 });

 // ---------- novo cálculo ----------
 document.getElementById('newCalcBtn').addEventListener('click', () => {
 const ok = window.confirm('Isso vai limpar todos os campos e apagar o cálculo salvo neste navegador. Se quiser guardar os dados atuais, baixe o arquivo .json antes. Deseja continuar?');
 if(!ok) return;
 localStorage.removeItem(STORAGE_KEY);
 categories = defaultCategories();
 ['childName','childAge','filledBy','processo','comarca','advogado','obs','rendaAlimentante','rendaGuardiao','percentualManual','rendaAlimentanteManual'].forEach(id => {
 document.getElementById(id).value = '';
 });
 document.querySelector('input[name="pensaoMethod"][value="proporcional"]').checked = true;
 document.getElementById('methodProporcional').style.display = 'flex';
 document.getElementById('methodManual').style.display = 'none';
 renderForm();
 saveBadgeText.textContent = 'Nada preenchido ainda';
 showToast('Novo cálculo iniciado.');
 });

 // ---------- restauração silenciosa ao abrir ----------
 try{
 const raw = localStorage.getItem(STORAGE_KEY);
 const parsed = raw ? JSON.parse(raw) : null;
 if(parsed && hasAnyData(parsed)){
 applyState(parsed);
 doSave();
 } else {
 renderForm();
 }
 }catch(e){
 renderForm();
 }

})();
</script>

</body>
</html>`}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* MODAL: IMPORTAR PROCESSOS DO GMAIL */}
      {isImportOpen && (
        <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col p-6 rounded-2xl bg-white shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-serif font-bold text-base" style={{ color: PALETTE.bordoEscuro }}>Importar processos do Gmail (últimos 12 meses)</h3>
              <button onClick={() => setIsImportOpen(false)}><X size={18} /></button>
            </div>

            {isImporting && (
              <p className="text-sm py-8 text-center" style={{ color: PALETTE.textoApoio }}>
                Lendo seus e-mails e consultando o CNJ. Isso pode levar até 1 ou 2 minutos...
              </p>
            )}

            {!isImporting && importError && (
              <p className="text-sm py-6 text-center text-red-700">{importError}</p>
            )}

            {!isImporting && !importError && importList.length === 0 && (
              <p className="text-sm py-8 text-center" style={{ color: PALETTE.textoApoio }}>Nenhum número de processo encontrado nos e-mails dos últimos 12 meses.</p>
            )}

            {!isImporting && importList.length > 0 && (
              <>
                <p className="text-xs" style={{ color: PALETTE.textoApoio }}>
                  {importList.filter((i) => i.kind === 'novo').length} novo(s), {importList.filter((i) => i.kind === 'completar').length} para completar campos vazios e {importList.filter((i) => i.kind === 'existente').length} já cadastrado(s) sem nada a completar. Os cadastros que você já tem não serão apagados nem alterados, exceto campos vazios marcados abaixo.
                </p>
                <div className="overflow-y-auto space-y-2 pr-1" style={{ maxHeight: '55vh' }}>
                  {importList.map((it) => (
                    <label key={it.key} className="flex items-start gap-3 p-3 rounded-xl border text-xs cursor-pointer" style={{ borderColor: PALETTE.linhasBordas, opacity: it.kind === 'existente' ? 0.6 : 1 }}>
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={!!it.selected}
                        disabled={it.kind === 'existente'}
                        onChange={(e) => setImportList((prev) => prev.map((x) => x.key === it.key ? { ...x, selected: e.target.checked } : x))}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold">{it.number}</span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded" style={{ backgroundColor: `${PALETTE.dourado}30`, color: PALETTE.bordoEscuro }}>
                            {it.kind === 'novo' ? 'Novo' : it.kind === 'completar' ? 'Completar campos vazios' : 'Já cadastrado'}
                          </span>
                        </div>
                        <p className="mt-1">{it.action || 'Classe não localizada'}{it.court ? ` | ${it.court}` : ''}</p>
                        <p style={{ color: PALETTE.textoApoio }}>Último e-mail: {String(it.lastDate || '').split('-').reverse().join('/')} ({it.emails} mensagem(ns))</p>
                      </div>
                    </label>
                  ))}
                </div>
                <div className="flex justify-between items-center border-t pt-3">
                  <button
                    onClick={() => setImportList((prev) => prev.map((x) => x.kind === 'existente' ? x : { ...x, selected: !prev.every((y) => y.kind === 'existente' || y.selected) }))}
                    className="text-xs underline"
                    style={{ color: PALETTE.bordoPrincipal }}
                  >
                    Marcar ou desmarcar todos
                  </button>
                  <button
                    onClick={handleConfirmImport}
                    disabled={!importList.some((i) => i.selected)}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-white disabled:opacity-40"
                    style={{ backgroundColor: PALETTE.bordoPrincipal }}
                  >
                    Importar selecionados ({importList.filter((i) => i.selected).length})
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MODAL: NOVO PROCESSO */}
      {isNewProcessOpen && (
        <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-4">
          <div className="w-full max-w-lg p-6 rounded-2xl bg-white shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-serif font-bold text-base" style={{ color: PALETTE.bordoEscuro }}>Cadastrar Novo Processo</h3>
              <button onClick={() => setIsNewProcessOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleAddProcess} className="space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1">Número do Processo</label>
                <input type="text" required value={newProcess.number} onChange={(e) => setNewProcess({ ...newProcess, number: e.target.value })} className="w-full p-2.5 border rounded-lg" placeholder="0000000-00.2026.8.08.0000" />
              </div>
              <div>
                <label className="font-bold block mb-1">Cliente</label>
                <input type="text" required list="lista-clientes" value={newProcess.client} onChange={(e) => setNewProcess({ ...newProcess, client: e.target.value })} className="w-full p-2.5 border rounded-lg" placeholder="Nome do Cliente" />
              </div>
              <div>
                <label className="font-bold block mb-1">Área</label>
                <AreaButtons value={newProcess.area} onChange={(a) => setNewProcess({ ...newProcess, area: a })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">Ação</label>
                  <input type="text" value={newProcess.action} onChange={(e) => setNewProcess({ ...newProcess, action: e.target.value })} className="w-full p-2.5 border rounded-lg" placeholder="Ação de Cobrança" />
                </div>
                <div>
                  <label className="font-bold block mb-1">Vara / Tribunal</label>
                  <input type="text" value={newProcess.court} onChange={(e) => setNewProcess({ ...newProcess, court: e.target.value })} className="w-full p-2.5 border rounded-lg" placeholder="TJES / TRT17" />
                </div>
              </div>
              <LocalProcesso data={newProcess} onChange={(patch) => setNewProcess({ ...newProcess, ...patch })} />
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-bold block mb-1">Valor Causa (R$)</label>
                  <input type="number" value={newProcess.value} onChange={(e) => setNewProcess({ ...newProcess, value: e.target.value })} className="w-full p-2.5 border rounded-lg" placeholder="50000" />
                </div>
                <div>
                  <label className="font-bold block mb-1">Honorários (R$)</label>
                  <input type="number" value={newProcess.honorarios} onChange={(e) => setNewProcess({ ...newProcess, honorarios: e.target.value })} className="w-full p-2.5 border rounded-lg" placeholder="15000" />
                </div>
                <div>
                  <label className="font-bold block mb-1">Descontos (R$)</label>
                  <input type="number" value={newProcess.descontos} onChange={(e) => setNewProcess({ ...newProcess, descontos: e.target.value })} className="w-full p-2.5 border rounded-lg" placeholder="500" />
                </div>
              </div>
              <div>
                <label className="font-bold block mb-1">Responsável</label>
                <select value={newProcess.responsible} onChange={(e) => setNewProcess({ ...newProcess, responsible: e.target.value })} className="w-full p-2.5 border rounded-lg bg-white">
                  {RESPONSIBLE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button type="button" onClick={() => setIsNewProcessOpen(false)} className="px-4 py-2 rounded-lg border font-bold">Cancelar</button>
                <button type="submit" className="px-4 py-2 rounded-lg text-white font-bold" style={{ backgroundColor: PALETTE.bordoPrincipal }}>Salvar Processo</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVO CLIENTE */}
      {isNewClientOpen && (
        <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-2xl bg-white shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-serif font-bold text-base" style={{ color: PALETTE.bordoEscuro }}>Cadastrar Novo Cliente</h3>
              <button onClick={() => setIsNewClientOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleAddClient} className="space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1">Nome Completo</label>
                <input type="text" required value={newClient.name} onChange={(e) => setNewClient({ ...newClient, name: e.target.value })} className="w-full p-2.5 border rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">CPF / CNPJ</label>
                  <input type="text" value={newClient.document} onChange={(e) => setNewClient({ ...newClient, document: e.target.value })} className="w-full p-2.5 border rounded-lg" />
                </div>
                <div>
                  <label className="font-bold block mb-1">Telefone (WhatsApp)</label>
                  <input type="text" value={newClient.phone} onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })} className="w-full p-2.5 border rounded-lg" placeholder="27999999999" />
                </div>
              </div>
              <div>
                <label className="font-bold block mb-1">E-mail</label>
                <input type="email" value={newClient.email} onChange={(e) => setNewClient({ ...newClient, email: e.target.value })} className="w-full p-2.5 border rounded-lg" />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button type="button" onClick={() => setIsNewClientOpen(false)} className="px-4 py-2 rounded-lg border font-bold">Cancelar</button>
                <button type="submit" className="px-4 py-2 rounded-lg text-white font-bold" style={{ backgroundColor: PALETTE.bordoPrincipal }}>Cadastrar Cliente</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR PROCESSO OU CLIENTE */}
      {editingItem && editingItem.type !== 'template' && (
        <div className="fixed inset-0 bg-black/60 z-[10000] flex items-center justify-center p-4">
          <div className="w-full max-w-lg p-6 rounded-2xl bg-white shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-serif font-bold text-base" style={{ color: PALETTE.bordoEscuro }}>{editingItem.type === 'process' ? 'Editar Processo' : 'Editar Cliente'}</h3>
              <button onClick={() => setEditingItem(null)}><X size={18}/></button>
            </div>
            <div className="space-y-3 text-xs">
              {(editingItem.type === 'process' ? [
                ['number','Número do Processo'],['client','Cliente'],['action','Ação'],['court','Vara / Tribunal'],['value','Valor da Causa (R$)','number'],['honorarios','Honorários (R$)','number'],['descontos','Descontos (R$)','number'],['status','Status']
              ] : [['name','Nome'],['type','Tipo'],['document','CPF / CNPJ'],['phone','Telefone'],['email','E-mail'],['status','Status']]).map(([field,label,inputType]) => (
                <div key={field}>
                  <label className="font-bold block mb-1">{label}</label>
                  <input type={inputType || 'text'} value={editingItem.data[field] ?? ''} onChange={e => setEditingItem(prev => ({ ...prev, data: { ...prev.data, [field]: e.target.value } }))} className="w-full p-2.5 border rounded-lg"/>
                </div>
              ))}
              {editingItem.type === 'process' && (
                <LocalProcesso data={editingItem.data} onChange={(patch) => setEditingItem(prev => ({ ...prev, data: { ...prev.data, ...patch } }))} />
              )}
              {editingItem.type === 'process' && (
                <div>
                  <label className="font-bold block mb-1">Área</label>
                  <AreaButtons value={processArea(editingItem.data)} onChange={(a) => setEditingItem(prev => ({ ...prev, data: { ...prev.data, area: a } }))} />
                </div>
              )}
              {editingItem.type === 'process' && (
                <div>
                  <label className="font-bold block mb-1">Responsável</label>
                  <select value={processResponsible(editingItem.data)} onChange={e => setEditingItem(prev => ({ ...prev, data: { ...prev.data, responsible: e.target.value } }))} className="w-full p-2.5 border rounded-lg bg-white">
                    {RESPONSIBLE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              )}
              <div className="pt-3 flex justify-end gap-2">
                <button onClick={() => setEditingItem(null)} className="px-4 py-2 rounded-lg border font-bold">Cancelar</button>
                <button onClick={saveEditedItem} className="px-4 py-2 rounded-lg text-white font-bold" style={{ backgroundColor: PALETTE.bordoPrincipal }}>Salvar Alterações</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NOVO PRAZO */}
      {isNewDeadlineOpen && (
        <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-2xl bg-white shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-serif font-bold text-base" style={{ color: PALETTE.bordoEscuro }}>Cadastrar Novo Prazo</h3>
              <button onClick={() => setIsNewDeadlineOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleAddDeadline} className="space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1">Descrição / Título do Prazo</label>
                <input type="text" required value={newDeadline.title} onChange={(e) => setNewDeadline({ ...newDeadline, title: e.target.value })} className="w-full p-2.5 border rounded-lg" placeholder="Manifestação de Réplica" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">Cliente</label>
                  <input type="text" list="lista-clientes" value={newDeadline.client} onChange={(e) => { const v = e.target.value; const doCliente = processes.filter((p: any) => mesmoNome(p.client, v)); setNewDeadline({ ...newDeadline, client: v, process: !newDeadline.process && doCliente.length === 1 ? doCliente[0].number : newDeadline.process }); }} className="w-full p-2.5 border rounded-lg" />
                </div>
                <div>
                  <label className="font-bold block mb-1">Processo</label>
                  <input type="text" list="lista-processos" value={newDeadline.process} onChange={(e) => { const v = e.target.value; const proc = processes.find((p: any) => mesmoNumero(p.number, v)); setNewDeadline({ ...newDeadline, process: proc ? proc.number : v, client: proc && !newDeadline.client ? proc.client : newDeadline.client }); }} className="w-full p-2.5 border rounded-lg" placeholder="Escolha da lista para ligar ao processo" />
                  <datalist id="lista-processos">{processes.map((p: any) => <option key={p.id} value={p.number}>{p.client}</option>)}</datalist>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">Data</label>
                  <input type="date" value={newDeadline.dueDate} onChange={(e) => setNewDeadline({ ...newDeadline, dueDate: e.target.value })} className="w-full p-2.5 border rounded-lg" />
                </div>
                <div>
                  <label className="font-bold block mb-1">Horário</label>
                  <input type="time" value={newDeadline.dueTime} onChange={(e) => setNewDeadline({ ...newDeadline, dueTime: e.target.value })} className="w-full p-2.5 border rounded-lg" />
                </div>
              </div>
              <div>
                <label className="font-bold block mb-1">Responsável</label>
                <select value={newDeadline.responsible} onChange={(e) => setNewDeadline({ ...newDeadline, responsible: e.target.value })} className="w-full p-2.5 border rounded-lg bg-white">
                  <option value="">Mesmo do processo (ou Dra. Valeska)</option>
                  {RESPONSIBLE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Urgência</label>
                <select value={newDeadline.type} onChange={(e) => setNewDeadline({ ...newDeadline, type: e.target.value })} className="w-full p-2.5 border rounded-lg bg-white">
                  <option value="FATAL">FATAL</option>
                  <option value="NORMAL">NORMAL</option>
                </select>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button type="button" onClick={() => setIsNewDeadlineOpen(false)} className="px-4 py-2 rounded-lg border font-bold">Cancelar</button>
                <button type="submit" className="px-4 py-2 rounded-lg text-white font-bold" style={{ backgroundColor: PALETTE.bordoPrincipal }}>Salvar Prazo</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVO MODELO */}
      {isNewTemplateOpen && (
        <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-4">
          <div className="w-full max-w-lg p-6 rounded-2xl bg-white shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-serif font-bold text-base" style={{ color: PALETTE.bordoEscuro }}>{editingItem?.type === 'template' ? 'Editar Modelo de Peça' : 'Cadastrar Modelo de Peça'}</h3>
              <button onClick={() => { setIsNewTemplateOpen(false); setEditingItem(null); }}><X size={18} /></button>
            </div>

            <form onSubmit={handleAddTemplate} className="space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1">Categoria</label>
                <select value={newTemplate.category} onChange={(e) => setNewTemplate({ ...newTemplate, category: e.target.value })} className="w-full p-2.5 border rounded-lg bg-white">
                  <option value="Documentos do dia a dia">Documentos do dia a dia</option>
                  <option value="Trabalhista">Trabalhista</option>
                  <option value="Família">Família</option>
                  <option value="Cível / JEC">Cível / JEC</option>
                  <option value="Cível / Execução">Cível / Execução</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Título</label>
                <input type="text" required value={newTemplate.title} onChange={(e) => setNewTemplate({ ...newTemplate, title: e.target.value })} className="w-full p-2.5 border rounded-lg" />
              </div>
              <div>
                <label className="font-bold block mb-1">Descrição Curta</label>
                <input type="text" value={newTemplate.description} onChange={(e) => setNewTemplate({ ...newTemplate, description: e.target.value })} className="w-full p-2.5 border rounded-lg" />
              </div>
              <div>
                <label className="font-bold block mb-1">Conteúdo do Modelo</label>
                <textarea rows={10} value={newTemplate.content} onChange={(e) => setNewTemplate({ ...newTemplate, content: e.target.value })} className="w-full p-2.5 border rounded-lg font-sans text-xs" />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button type="button" onClick={() => { setIsNewTemplateOpen(false); setEditingItem(null); }} className="px-4 py-2 rounded-lg border font-bold">Cancelar</button>
                <button type="submit" className="px-4 py-2 rounded-lg text-white font-bold" style={{ backgroundColor: PALETTE.bordoPrincipal }}>{editingItem?.type === 'template' ? 'Salvar Alterações' : 'Salvar Modelo'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR STATUS DO COMPROMISSO (AO CLICAR) */}
      {selectedDeadlineModal && (
        <div className="fixed inset-0 bg-black/60 z-[10000] flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-2xl bg-white shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-serif font-bold text-base" style={{ color: PALETTE.bordoEscuro }}>
                Editar / Alterar Status do Compromisso
              </h3>
              <button onClick={() => setSelectedDeadlineModal(null)}><X size={18} /></button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="font-bold block mb-1">Título do Prazo</label>
                <input
                  type="text"
                  value={selectedDeadlineModal.title}
                  onChange={(e) => setSelectedDeadlineModal({ ...selectedDeadlineModal, title: e.target.value })}
                  className="w-full p-2.5 border rounded-lg"
                />
              </div>

              <div>
                <label className="font-bold block mb-1">Status Atual</label>
                <select
                  value={selectedDeadlineModal.status || 'Em Andamento'}
                  onChange={(e) => {
                    const newStatus = e.target.value;
                    setSelectedDeadlineModal({
                      ...selectedDeadlineModal,
                      status: newStatus,
                      completed: newStatus === 'Finalizado'
                    });
                  }}
                  className="w-full p-2.5 border rounded-lg font-bold bg-amber-50 cursor-pointer"
                  style={{ borderColor: PALETTE.dourado }}
                >
                  <option value="Pendente">Pendente</option>
                  <option value="Em Andamento">Em Andamento</option>
                  <option value="Finalizado">Finalizado / Cumprido</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">Data</label>
                  <input
                    type="date"
                    value={selectedDeadlineModal.dueDate}
                    onChange={(e) => setSelectedDeadlineModal({ ...selectedDeadlineModal, dueDate: e.target.value })}
                    className="w-full p-2.5 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Horário</label>
                  <input
                    type="time"
                    value={selectedDeadlineModal.dueTime}
                    onChange={(e) => setSelectedDeadlineModal({ ...selectedDeadlineModal, dueTime: e.target.value })}
                    className="w-full p-2.5 border rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1">Responsável</label>
                <select
                  value={selectedDeadlineModal.responsible || ''}
                  onChange={(e) => setSelectedDeadlineModal({ ...selectedDeadlineModal, responsible: e.target.value })}
                  className="w-full p-2.5 border rounded-lg bg-white"
                >
                  <option value="">Mesmo do processo (ou Dra. Valeska)</option>
                  {RESPONSIBLE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              <div>
                <label className="font-bold block mb-1">Tipo / Urgência</label>
                <select
                  value={selectedDeadlineModal.type}
                  onChange={(e) => setSelectedDeadlineModal({ ...selectedDeadlineModal, type: e.target.value })}
                  className="w-full p-2.5 border rounded-lg bg-white"
                >
                  <option value="FATAL">FATAL</option>
                  <option value="NORMAL">NORMAL</option>
                </select>
              </div>

              <div className="pt-3 flex justify-between items-center border-t">
                <button
                  type="button"
                  onClick={() => {
                    setDeadlines(deadlines.filter((d) => d.id !== selectedDeadlineModal.id));
                    setSelectedDeadlineModal(null);
                  }}
                  className="px-3 py-2 rounded-lg text-amber-800 font-bold flex items-center gap-1 hover:bg-amber-50"
                >
                  <Trash2 size={14} /> Excluir
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDeadlineModal(null)}
                    className="px-4 py-2 rounded-lg border font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeadlines(deadlines.map((d) => (d.id === selectedDeadlineModal.id ? selectedDeadlineModal : d)));
                      setSelectedDeadlineModal(null);
                    }}
                    className="px-4 py-2 rounded-lg text-white font-bold"
                    style={{ backgroundColor: PALETTE.bordoPrincipal }}
                  >
                    Salvar Alterações
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <datalist id="lista-clientes">{clients.map((c: any) => <option key={c.id} value={c.name} />)}</datalist>
      {clientFinance && <ClientFinanceModal PALETTE={PALETTE} client={clientFinance} entries={financialEntries} setEntries={setFinancialEntries} notify={setModuleNotice} onClose={() => setClientFinance(null)} />}
      {composer && <MessageComposer PALETTE={PALETTE} name={composer.name} phone={composer.phone} subtitle={composer.subtitle} options={composer.options} onClose={() => setComposer(null)} />}

      {/* MODAL DETALHADO DE EDIÇÃO DA TAREFA  */}
      {selectedTaskModal && (
        <div className="fixed inset-0 bg-black/60 z-[10000] flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[92vh] flex flex-col p-6 rounded-2xl bg-white shadow-2xl space-y-4 overflow-hidden">
            {/* Cabeçalho do Modal */}
            <div className="flex justify-between items-center border-b pb-3">
              <div className="flex items-center gap-2">
                <ClipboardList size={20} style={{ color: PALETTE.bordoPrincipal }} />
                <h3 className="font-serif font-bold text-base" style={{ color: PALETTE.bordoEscuro }}>
                  Detalhes da Tarefa
                </h3>
              </div>
              <button onClick={() => setSelectedTaskModal(null)} className="p-1 hover:bg-black/5 rounded"><X size={18} /></button>
            </div>

            {/* Corpo do Modal com rolagem */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs">
              {/* Título da Tarefa */}
              <div>
                <label className="font-bold block mb-1">Título da Tarefa</label>
                <input
                  type="text"
                  value={selectedTaskModal.title}
                  onChange={e => setSelectedTaskModal({ ...selectedTaskModal, title: e.target.value })}
                  className="w-full p-2.5 border rounded-xl font-bold text-sm"
                />
              </div>

              {/* Responsável, Criador, Status e Prioridade */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-xl border">
                <div>
                  <label className="font-bold block text-[10px] uppercase text-slate-500 mb-1">Pessoa Responsável</label>
                  <select
                    value={selectedTaskModal.assignee || 'Dra. Valeska'}
                    onChange={e => setSelectedTaskModal({ ...selectedTaskModal, assignee: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white"
                  >
                    {[...new Set(['Dra. Valeska', 'Dra. Dayane', 'Ambas', 'Secretaria / Apoio', selectedTaskModal.assignee].filter(Boolean))].map((n: any) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-bold block text-[10px] uppercase text-slate-500 mb-1">Criado Por (Autor)</label>
                  <input
                    type="text"
                    value={selectedTaskModal.createdBy || 'Dra. Valeska'}
                    onChange={e => setSelectedTaskModal({ ...selectedTaskModal, createdBy: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="font-bold block text-[10px] uppercase text-slate-500 mb-1">Status / Coluna</label>
                  <select
                    value={selectedTaskModal.status}
                    onChange={e => setSelectedTaskModal({ ...selectedTaskModal, status: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white font-bold"
                  >
                    {['A fazer', 'Em andamento', 'Em revisão', 'Concluída'].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-bold block text-[10px] uppercase text-slate-500 mb-1">Prioridade</label>
                  <select
                    value={selectedTaskModal.priority}
                    onChange={e => setSelectedTaskModal({ ...selectedTaskModal, priority: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white"
                  >
                    <option>Alta</option>
                    <option>Média</option>
                    <option>Baixa</option>
                  </select>
                </div>
              </div>

              {/* Vínculo com Processo, Data Limite e Tempo Estimado */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="font-bold block mb-1">Vincular a Processo</label>
                  <select
                    value={selectedTaskModal.process || ''}
                    onChange={e => setSelectedTaskModal({ ...selectedTaskModal, process: e.target.value })}
                    className="w-full p-2 rounded-lg border bg-white"
                  >
                    <option value="">Sem vínculo</option>
                    {processes.map(p => (
                      <option key={p.id} value={p.number}>{p.number} - {p.client}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">Data Limite / Prazo</label>
                  <input
                    type="date"
                    value={selectedTaskModal.dueDate || ''}
                    onChange={e => setSelectedTaskModal({ ...selectedTaskModal, dueDate: e.target.value })}
                    className="w-full p-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Tempo Estimado</label>
                  <input
                    type="text"
                    placeholder="Ex: 2h 30m"
                    value={selectedTaskModal.estimatedTime || ''}
                    onChange={e => setSelectedTaskModal({ ...selectedTaskModal, estimatedTime: e.target.value })}
                    className="w-full p-2 border rounded-lg"
                  />
                </div>
              </div>

              {/* Descrição Completa */}
              <div>
                <label className="font-bold block mb-1">Descrição / Instruções da Tarefa</label>
                <textarea
                  rows={3}
                  value={selectedTaskModal.description || ''}
                  onChange={e => setSelectedTaskModal({ ...selectedTaskModal, description: e.target.value })}
                  placeholder="Descreva detalhes, etapas ou orientações para o cumprimento..."
                  className="w-full p-2.5 border rounded-xl"
                />
              </div>

              {/* Checklist / Subtarefas */}
              <div className="p-3.5 border rounded-xl bg-slate-50 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-xs flex items-center gap-1.5" style={{ color: PALETTE.textoPrincipal }}>
                    <CheckSquare size={14} /> Checklist / Subtarefas
                  </span>
                  <span className="text-[10px] font-bold text-slate-500">
                    {(selectedTaskModal.checklist || []).filter((c: any) => c.completed).length} / {(selectedTaskModal.checklist || []).length} concluídas
                  </span>
                </div>

                <div className="space-y-1">
                  {(selectedTaskModal.checklist || []).map((c: any) => (
                    <div key={c.id} className="flex items-center justify-between gap-2 p-1.5 bg-white rounded border">
                      <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={c.completed}
                          onChange={() => toggleCheckitemTaskModal(c.id)}
                        />
                        <span className={`text-xs truncate ${c.completed ? 'line-through text-slate-400' : ''}`}>
                          {c.text}
                        </span>
                      </label>
                      <button type="button" onClick={() => removeCheckitemTaskModal(c.id)} className="text-amber-700 hover:text-red-700 p-0.5">
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Adicionar item ao checklist..."
                    value={newCheckitemText}
                    onChange={e => setNewCheckitemText(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCheckitemToTaskModal(); } }}
                    className="flex-1 p-2 border rounded-lg bg-white"
                  />
                  <button type="button" onClick={addCheckitemToTaskModal} className="px-3 py-1.5 rounded-lg border font-bold bg-white hover:bg-slate-100">
                    + Adicionar
                  </button>
                </div>
              </div>

              {/* Anexos */}
              <div className="p-3.5 border rounded-xl space-y-2">
                <span className="font-bold text-xs flex items-center gap-1.5" style={{ color: PALETTE.textoPrincipal }}>
                  <Paperclip size={14} /> Anexos e Documentos da Tarefa
                </span>
                <div className="space-y-1">
                  {(selectedTaskModal.attachments || []).map((att: any) => (
                    <div key={att.id} className="flex justify-between items-center p-2 bg-slate-50 border rounded-lg">
                      <span className="text-xs font-mono truncate">{att.fileName} ({Math.max(1, Math.round(att.size / 1024))} KB)</span>
                      <a href={att.dataUrl} download={att.fileName} className="text-xs font-bold text-emerald-700 hover:underline">Baixar</a>
                    </div>
                  ))}
                </div>
                <input
                  type="file"
                  onChange={e => handleTaskAttachmentFile(e.target.files?.[0])}
                  className="w-full text-xs"
                />
              </div>

              {/* Comentários & Histórico */}
              <div className="p-3.5 border rounded-xl space-y-2">
                <span className="font-bold text-xs flex items-center gap-1.5" style={{ color: PALETTE.textoPrincipal }}>
                  <MessageSquare size={14} /> Comentários & Histórico de Alterações
                </span>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {(selectedTaskModal.comments || []).map((cm: any) => (
                    <div key={cm.id} className="p-2.5 rounded-lg bg-slate-50 border space-y-1">
                      <div className="flex justify-between text-[10px] font-bold text-slate-600">
                        <span>{cm.author}</span>
                        <span>{cm.date}</span>
                      </div>
                      <p className="text-xs">{cm.text}</p>
                    </div>
                  ))}
                  {(selectedTaskModal.comments || []).length === 0 && (
                    <p className="text-[10px] italic text-slate-400">Nenhum comentário registrado.</p>
                  )}
                </div>

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Escrever um comentário..."
                    value={newCommentText}
                    onChange={e => setNewCommentText(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCommentToTaskModal(); } }}
                    className="flex-1 p-2 border rounded-lg bg-white"
                  />
                  <button type="button" onClick={addCommentToTaskModal} className="px-3 py-1.5 rounded-lg font-bold text-white" style={{ backgroundColor: PALETTE.bordoPrincipal }}>
                    Comentar
                  </button>
                </div>
              </div>
            </div>

            {/* Rodapé do Modal */}
            <div className="flex justify-between items-center border-t pt-3">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Excluir esta tarefa?')) {
                    setTasks(prev => prev.filter(t => t.id !== selectedTaskModal.id));
                    setSelectedTaskModal(null);
                  }
                }}
                className="px-3 py-2 rounded-lg text-amber-800 font-bold flex items-center gap-1 hover:bg-amber-50"
              >
                <Trash2 size={14} /> Excluir
              </button>

              <div className="flex gap-2">
                <button type="button" onClick={() => setSelectedTaskModal(null)} className="px-4 py-2 rounded-lg border font-bold">
                  Cancelar
                </button>
                <button type="button" onClick={saveSelectedTaskModal} className="px-4 py-2 rounded-lg text-white font-bold shadow" style={{ backgroundColor: PALETTE.bordoPrincipal }}>
                  Salvar Alterações
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
