import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, X, Check, CheckCheck, AlertTriangle, Clock, CheckSquare, Wallet, MessageSquare, Activity, StickyNote } from 'lucide-react';
import { Member, deadlineResponsible, taskResponsible, isMine } from './equipe';

// ---------------------------------------------------------------------------
// Sino de notificações do cabeçalho.
// Dois blocos: "Pede atenção" (calculado ao vivo) e "Avisos do sistema" (as notas ao salvar algo).
// Cada item some ao ser marcado como lido (ou ao clicar nele para ir à tela).
// ---------------------------------------------------------------------------

export type Aviso = { id: string; texto: string; em: string; lido: boolean };

const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayFrom = (v: any) => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; };
const fmt = (iso: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const digits = (s: any) => String(s || '').replace(/\D/g, '');
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const hora = (iso: string) => { try { const d = new Date(iso); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; } catch { return ''; } };

export type Alvo = { tipo: 'processo' | 'tarefa' | 'cobranca' | 'prazo'; tab: string; id?: string; processo?: string; cliente?: string };
type Item = { id: string; nivel: 'urgente' | 'hoje' | 'breve' | 'info'; icone: any; titulo: string; detalhe: string; alvo: Alvo };

type Props = {
  PALETTE: any;
  me: Member | null;
  processes: any[];
  deadlines: any[];
  tasks: any[];
  entries: any[];
  processMovements: any[];
  drafts: any[];
  avisos: Aviso[];
  lidas: Record<string, boolean>;
  setLidas: (fn: (prev: Record<string, boolean>) => Record<string, boolean>) => void;
  onMarcarLidos: () => void;
  onLimparAvisos: () => void;
  onRemoverAviso: (id: string) => void;
  onAbrir: (alvo: Alvo) => void;
};

export default function Notificacoes({ PALETTE, me, processes, deadlines, tasks, entries, processMovements, drafts, avisos, lidas, setLidas, onMarcarLidos, onLimparAvisos, onRemoverAviso, onAbrir }: Props) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  // As leituras ficam salvas junto com os dados do escritório (nuvem), por usuária:
  // valem em qualquer navegador ou aparelho e sobrevivem a sair e entrar no sistema.
  // Migra uma única vez o que estava salvo só neste navegador.
  useEffect(() => {
    try {
      const antigo = JSON.parse(localStorage.getItem('vm-notif-lidas') || '{}');
      if (antigo && typeof antigo === 'object' && Object.keys(antigo).length) setLidas(prev => ({ ...antigo, ...prev }));
      localStorage.removeItem('vm-notif-lidas');
    } catch { /* sem armazenamento */ }
  }, []);
  // A chave inclui o nível: se um prazo "em breve" virar "hoje" ou "atrasado", ele volta a avisar.
  const chave = (i: { id: string; nivel: string }) => `${i.id}|${i.nivel}`;

  const itens = useMemo<Item[]>(() => {
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const hojeIso = isoOf(hoje);
    const dias = (iso: string) => { const d = dayFrom(iso); return d ? Math.round((d.getTime() - hoje.getTime()) / 86400000) : 9999; };
    const meu = (resp: any) => !me || isMine(resp, me.id);
    const out: Item[] = [];

    deadlines
      .filter(d => d.status !== 'Finalizado' && !d.completed && d.dueDate && meu(deadlineResponsible(d, processes)))
      .forEach(d => {
        const n = dias(d.dueDate);
        if (n > 3) return;
        const quando = n < 0 ? `venceu há ${plural(-n, 'dia', 'dias')}` : n === 0 ? `hoje${d.dueTime ? ` às ${d.dueTime}` : ''}` : n === 1 ? 'amanhã' : `em ${n} dias (${fmt(d.dueDate)})`;
        out.push({ id: `p-${d.id}`, nivel: n < 0 ? 'urgente' : n === 0 ? 'hoje' : 'breve', icone: Clock, titulo: `Prazo: ${d.title || 'sem título'}`, detalhe: `${d.client || 'Sem cliente'} · ${quando}`, alvo: { tipo: 'processo', tab: 'agenda', id: d.id, processo: d.process, cliente: d.client } });
      });

    tasks
      .filter(t => t.status !== 'Concluída' && t.dueDate && meu(taskResponsible(t)))
      .forEach(t => {
        const n = dias(t.dueDate);
        if (n > 1) return;
        const quando = n < 0 ? `atrasada há ${plural(-n, 'dia', 'dias')}` : n === 0 ? 'vence hoje' : 'vence amanhã';
        out.push({ id: `t-${t.id}`, nivel: n < 0 ? 'urgente' : n === 0 ? 'hoje' : 'breve', icone: CheckSquare, titulo: `Tarefa: ${t.title || 'sem título'}`, detalhe: quando, alvo: { tipo: 'tarefa', tab: 'tasks', id: t.id } });
      });

    (entries || [])
      .filter(e => e.kind === 'Receita' && e.status !== 'Recebido' && e.dueDate)
      .forEach(e => {
        const n = dias(e.dueDate);
        if (n > 2) return;
        const quando = n < 0 ? `atrasada há ${plural(-n, 'dia', 'dias')}` : n === 0 ? 'vence hoje' : `vence em ${plural(n, 'dia', 'dias')}`;
        out.push({ id: `f-${e.id}`, nivel: n < 0 ? 'urgente' : n === 0 ? 'hoje' : 'breve', icone: Wallet, titulo: `Cobrança: ${e.title || 'lançamento'}`, detalhe: `${Number(e.amount || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} · ${quando}`, alvo: { tipo: 'cobranca', tab: 'finances', cliente: e.client } });
      });

    const nums = new Set(processes.map(p => digits(p.number)));
    const aRevisar = (drafts || []).filter(d => d.status === 'Aguardando sua revisão' && nums.has(digits(d.process)));
    if (aRevisar.length) out.push({ id: `msg-${aRevisar.length}`, nivel: 'hoje', icone: MessageSquare, titulo: `${plural(aRevisar.length, 'mensagem', 'mensagens')} para cliente`, detalhe: `${aRevisar[0].client || 'Cliente'} · aguardando sua revisão`, alvo: { tipo: 'processo', tab: 'processes', processo: aRevisar[0].process, cliente: aRevisar[0].client } });

    (processMovements || [])
      .filter(m => m.date && dias(String(m.date).slice(0, 10)) >= -3 && dias(String(m.date).slice(0, 10)) <= 0 && nums.has(digits(m.process)))
      .slice(0, 5)
      .forEach((m, i) => out.push({ id: `m-${digits(m.process)}-${String(m.date).slice(0, 10)}-${String(m.title || '').slice(0, 24)}`, nivel: 'info', icone: Activity, titulo: `Movimentação: ${String(m.title || 'nova movimentação').slice(0, 70)}`, detalhe: `${processes.find(p => digits(p.number) === digits(m.process))?.client || 'Processo'} · ${fmt(String(m.date).slice(0, 10))}`, alvo: { tipo: 'processo', tab: 'processes', processo: m.process } }));

    const ordem = { urgente: 0, hoje: 1, breve: 2, info: 3 } as const;
    return out.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
  }, [me, processes, deadlines, tasks, entries, processMovements, drafts]);

  const pendentes = itens.filter(i => !lidas[chave(i)]);
  const naoLidos = avisos.filter(a => !a.lido).length;
  const urgentes = pendentes.filter(i => i.nivel === 'urgente' || i.nivel === 'hoje').length;
  const total = pendentes.length + naoLidos;
  const marcarLida = (i: Item) => setLidas(prev => ({ ...prev, [chave(i)]: true }));
  const marcarTodas = () => { setLidas(prev => { const n = { ...prev }; itens.forEach(i => { n[chave(i)] = true; }); return n; }); onMarcarLidos(); };

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc); };
  }, [aberto]);


  // Ao abrir, os avisos do sistema passam a contar como lidos (ficam apagados até serem dispensados).
  useEffect(() => { if (aberto && naoLidos) onMarcarLidos(); }, [aberto, naoLidos, onMarcarLidos]);

  const cor = (n: Item['nivel']) => n === 'urgente' ? PALETTE.descontos : n === 'hoje' ? '#B7791F' : n === 'breve' ? PALETTE.bordoPrincipal : PALETTE.textoApoio;
  const rotulo = (n: Item['nivel']) => n === 'urgente' ? 'Atrasado' : n === 'hoje' ? 'Hoje' : n === 'breve' ? 'Em breve' : 'Novidade';

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        onClick={() => setAberto(v => !v)}
        aria-label={total ? `Notificações: ${total} item${total === 1 ? '' : 's'}` : 'Notificações'}
        aria-expanded={aberto}
        title="Notificações"
        className="relative px-3 py-2.5 rounded-xl border font-bold text-xs flex items-center justify-center transition hover:brightness-105"
        style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}
      >
        <Bell size={16} />
        {total > 0 && (
          <span
            className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center text-white"
            style={{ backgroundColor: urgentes || naoLidos ? '#DC2626' : PALETTE.bordoPrincipal }}
          >
            {total > 99 ? '99+' : total}
          </span>
        )}
      </button>

      {aberto && (
        <div
          role="dialog"
          aria-label="Notificações"
          className="fixed left-3 right-3 top-[72px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[380px] z-50 rounded-2xl border shadow-2xl overflow-hidden"
          style={{ backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}
        >
          <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: PALETTE.linhasBordas }}>
            <strong className="font-serif text-sm">Notificações</strong>
            {total > 0 && <button type="button" onClick={marcarTodas} className="ml-auto mr-3 text-[11px] font-bold flex items-center gap-1 underline" style={{ color: PALETTE.bordoPrincipal }}><CheckCheck size={13} /> Marcar todas como lidas</button>}
            <button type="button" onClick={() => setAberto(false)} aria-label="Fechar notificações" className="p-1 rounded-lg hover:opacity-70"><X size={14} /></button>
          </div>

          <div className="max-h-[70vh] sm:max-h-[460px] overflow-y-auto">
            <p className="px-4 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: PALETTE.textoApoio }}>Pede atenção</p>
            {pendentes.length === 0 ? (
              <p className="px-4 pb-3 text-xs" style={{ color: PALETTE.textoApoio }}>Tudo em dia. Nada novo pedindo atenção.</p>
            ) : (
              <ul>
                {pendentes.map(i => {
                  const Icone = i.icone;
                  return (
                    <li key={i.id} className="flex items-start">
                      <button type="button" onClick={() => { marcarLida(i); setAberto(false); onAbrir(i.alvo); }} className="flex-1 min-w-0 text-left pl-4 pr-2 py-2.5 flex gap-3 items-start hover:brightness-95 transition" style={{ backgroundColor: 'transparent' }}>
                        <span className="mt-0.5 shrink-0" style={{ color: cor(i.nivel) }}>{i.nivel === 'urgente' ? <AlertTriangle size={15} /> : <Icone size={15} />}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-bold truncate">{i.titulo}</span>
                          <span className="block text-[11px]" style={{ color: PALETTE.textoApoio }}>{i.detalhe}</span>
                        </span>
                        <span className="text-[9px] font-bold uppercase shrink-0 mt-0.5" style={{ color: cor(i.nivel) }}>{rotulo(i.nivel)}</span>
                      </button>
                      <button type="button" onClick={() => marcarLida(i)} aria-label={`Marcar como lida: ${i.titulo}`} title="Marcar como lida" className="mr-3 mt-2 p-1.5 rounded-lg border shrink-0 hover:opacity-70" style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}><Check size={13} /></button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="px-4 pt-3 pb-1 mt-1 border-t flex items-center justify-between" style={{ borderColor: PALETTE.linhasBordas }}>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: PALETTE.textoApoio }}>Avisos do sistema</p>
              {avisos.length > 0 && <button type="button" onClick={onLimparAvisos} className="text-[10px] font-bold underline" style={{ color: PALETTE.textoApoio }}>Limpar</button>}
            </div>
            {avisos.length === 0 ? (
              <p className="px-4 pb-4 text-xs" style={{ color: PALETTE.textoApoio }}>Quando você salvar algo, o aviso aparece aqui.</p>
            ) : (
              <ul className="pb-2">
                {avisos.map(a => (
                  <li key={a.id} className="px-4 py-2 flex gap-3 items-start" style={{ opacity: a.lido ? 0.6 : 1 }}>
                    <span className="mt-0.5 shrink-0" style={{ color: PALETTE.valoresReceber }}><StickyNote size={14} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs">{a.texto}</span>
                      <span className="block text-[10px]" style={{ color: PALETTE.textoApoio }}>{hora(a.em)}{a.lido ? ' · lida' : ''}</span>
                    </span>
                    <button type="button" onClick={() => onRemoverAviso(a.id)} aria-label="Dispensar aviso" title="Dispensar" className="p-1 rounded-lg shrink-0 hover:opacity-70" style={{ color: PALETTE.textoApoio }}><X size={13} /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
