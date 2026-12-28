import React, { useMemo, useState } from 'react';

// Notas fiscais de serviço (NFS-e). A Serra/ES exige o Emissor Nacional desde 01/01/2026,
// então a nota é emitida lá (gov.br). Aqui o escritório separa o que falta emitir,
// copia os dados prontos para o emissor e guarda o número de cada nota emitida.

const EMISSOR_URL = 'https://www.nfse.gov.br/EmissorNacional';
const brl = (n: number) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtDate = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—');
const norm = (s: any) => String(s || '').trim().toLowerCase();
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dateOf = (e: any) => e.paidAt || e.dueDate || String(e.createdAt || '').slice(0, 10) || '';
const MEMO = ['Alvará', 'Depósito judicial', 'Repasse ao cliente'];

export const NF_PADRAO = {
  cnpj: '70.611.310/0001-28',
  razaoSocial: 'VALESKA MONTEIRO DA CRUZ 70611310',
  inicio: '2027-01-01',
  descricao: 'Serviços advocatícios prestados conforme contrato de honorários.',
  codigoLista: '17.14 (Advocacia)'
};

export const nfConfig = (officeSettings: any) => ({ ...NF_PADRAO, ...(officeSettings?.notaFiscal || {}) });

// Receitas de honorários já recebidas, a partir da data de início das notas.
export function notasPendentes(entries: any[], officeSettings: any) {
  const cfg = nfConfig(officeSettings);
  return entries.filter(e => elegivel(e, cfg.inicio) && !e.nfse).length;
}

function elegivel(e: any, inicio: string) {
  if (e.kind !== 'Receita' || e.category !== 'Honorários' || e.memo === true || MEMO.includes(e.category)) return false;
  if (e.status !== 'Recebido' && e.status !== 'Pago') return false;
  const d = dateOf(e);
  return !!d && d >= inicio;
}

async function copiar(text: string) {
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; } } catch { /* plano B */ }
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}

type Props = {
  PALETTE: any;
  entries: any[];
  setEntries: (updater: any) => void;
  clients: any[];
  officeSettings: any;
  setOfficeSettings?: (updater: any) => void;
  notify: (msg: string) => void;
};

export default function NotasFiscais({ PALETTE, entries, setEntries, clients, officeSettings, setOfficeSettings, notify }: Props) {
  const cfg = nfConfig(officeSettings);
  const [filtro, setFiltro] = useState<'falta' | 'emitidas' | 'dispensadas'>('falta');
  const [config, setConfig] = useState(false);
  const [emitindo, setEmitindo] = useState<any>(null);
  const [numero, setNumero] = useState('');
  const [dataEmissao, setDataEmissao] = useState(hoje());
  const [link, setLink] = useState('');

  const input = 'p-2.5 border rounded-lg text-xs w-full';
  const inputStyle = { borderColor: PALETTE.linhasBordas, backgroundColor: PALETTE.fundoCartoes, color: PALETTE.textoPrincipal } as React.CSSProperties;
  const cardStyle = { backgroundColor: PALETTE.fundoCartoes, borderColor: PALETTE.linhasBordas } as React.CSSProperties;
  const btn = 'px-3 py-2 rounded-lg text-xs font-bold border';

  const todas = useMemo(() => entries.filter(e => elegivel(e, cfg.inicio)).sort((a, b) => dateOf(b).localeCompare(dateOf(a))), [entries, cfg.inicio]);
  const falta = todas.filter(e => !e.nfse);
  const emitidas = todas.filter(e => e.nfse?.status === 'Emitida');
  const dispensadas = todas.filter(e => e.nfse?.status === 'Dispensada');
  const lista = filtro === 'falta' ? falta : filtro === 'emitidas' ? emitidas : dispensadas;
  const totalFalta = falta.reduce((s, e) => s + Number(e.amount || 0), 0);
  const antesDoInicio = hoje() < cfg.inicio;

  const documentoDe = (nome: string) => {
    const c = clients.find((x: any) => norm(x.name) === norm(nome));
    return c?.document || '';
  };

  const dadosDaNota = (e: any) => [
    `Prestador: ${cfg.razaoSocial} · CNPJ ${cfg.cnpj}`,
    `Tomador (cliente): ${e.client || '—'}`,
    `CPF/CNPJ do tomador: ${documentoDe(e.client) || '[preencher]'}`,
    `Item da lista de serviços: ${cfg.codigoLista}`,
    `Descrição do serviço: ${cfg.descricao}${e.title ? ` Referente a: ${e.title}.` : ''}`,
    `Valor do serviço: ${brl(Number(e.amount || 0))}`,
    `Data do serviço: ${fmtDate(dateOf(e))}`,
    `Local da prestação: Serra/ES`
  ].join('\n');

  const marcar = (id: string, nfse: any) => setEntries((prev: any[]) => prev.map(e => {
    if (e.id !== id) return e;
    if (nfse === null) { const { nfse: _drop, ...resto } = e; return resto; }
    return { ...e, nfse };
  }));

  const salvarEmissao = () => {
    if (!emitindo) return;
    if (!numero.trim()) { notify('Informe o número da nota.'); return; }
    marcar(emitindo.id, { status: 'Emitida', numero: numero.trim(), data: dataEmissao, link: link.trim() });
    notify(`Nota ${numero.trim()} registrada para ${emitindo.client || 'o cliente'}.`);
    setEmitindo(null); setNumero(''); setLink('');
  };

  const salvarConfig = (patch: any) => setOfficeSettings?.((prev: any) => ({ ...prev, notaFiscal: { ...nfConfig(prev), ...patch } }));

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl border space-y-2" style={cardStyle}>
        <p className="text-sm font-bold" style={{ color: PALETTE.textoPrincipal }}>Como emitir, em 3 passos</p>
        <ol className="text-xs space-y-1 list-decimal pl-5" style={{ color: PALETTE.textoPrincipal }}>
          <li>Na lista abaixo, clique em <b>Copiar dados da nota</b> no recebimento que precisa de nota.</li>
          <li>Clique em <b>Abrir o Emissor Nacional</b>, entre com o gov.br do CNPJ e cole os dados.</li>
          <li>Depois de emitir, volte e clique em <b>Registrei a nota</b> para guardar o número.</li>
        </ol>
        <p className="text-[11px]" style={{ color: PALETTE.textoApoio }}>A Serra exige o Emissor Nacional (gov.br) desde 01/01/2026. O sistema deixa tudo pronto e controla o que falta, mas a emissão em si acontece lá.</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <a href={EMISSOR_URL} target="_blank" rel="noopener noreferrer" className={`${btn} text-white`} style={{ backgroundColor: PALETTE.bordoPrincipal, borderColor: PALETTE.bordoPrincipal }}>Abrir o Emissor Nacional</a>
          <button type="button" onClick={() => setConfig(v => !v)} className={btn} style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}>{config ? 'Fechar dados do CNPJ' : 'Dados do meu CNPJ'}</button>
        </div>
      </div>

      {config && (
        <div className="p-4 rounded-xl border space-y-3" style={cardStyle}>
          <p className="text-sm font-bold" style={{ color: PALETTE.textoPrincipal }}>Dados para as notas</p>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="text-xs font-bold space-y-1 block" style={{ color: PALETTE.textoPrincipal }}>CNPJ do escritório
              <input value={cfg.cnpj} onChange={e => salvarConfig({ cnpj: e.target.value })} placeholder="00.000.000/0000-00" className={input} style={inputStyle} />
            </label>
            <label className="text-xs font-bold space-y-1 block" style={{ color: PALETTE.textoPrincipal }}>Nome no CNPJ
              <input value={cfg.razaoSocial} onChange={e => salvarConfig({ razaoSocial: e.target.value })} className={input} style={inputStyle} />
            </label>
            <label className="text-xs font-bold space-y-1 block" style={{ color: PALETTE.textoPrincipal }}>Emitir notas dos recebimentos a partir de
              <input type="date" value={cfg.inicio} onChange={e => salvarConfig({ inicio: e.target.value || NF_PADRAO.inicio })} className={input} style={inputStyle} />
            </label>
            <label className="text-xs font-bold space-y-1 block" style={{ color: PALETTE.textoPrincipal }}>Item da lista de serviços
              <input value={cfg.codigoLista} onChange={e => salvarConfig({ codigoLista: e.target.value })} className={input} style={inputStyle} />
            </label>
            <label className="text-xs font-bold space-y-1 block sm:col-span-2" style={{ color: PALETTE.textoPrincipal }}>Texto padrão da descrição do serviço
              <textarea rows={2} value={cfg.descricao} onChange={e => salvarConfig({ descricao: e.target.value })} className={input} style={inputStyle} />
            </label>
          </div>
          <p className="text-[11px]" style={{ color: PALETTE.textoApoio }}>Alíquota do ISS e regime de tributação são definidos no próprio Emissor Nacional, conforme o cadastro do seu CNPJ. Confirme com a sua contabilidade.</p>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {([['falta', 'Falta emitir', falta.length], ['emitidas', 'Emitidas', emitidas.length], ['dispensadas', 'Sem nota', dispensadas.length]] as const).map(([k, nome, n]) => (
          <button key={k} type="button" onClick={() => setFiltro(k)} aria-pressed={filtro === k} className="p-3 rounded-xl border text-left" style={{ ...cardStyle, borderColor: filtro === k ? PALETTE.bordoPrincipal : PALETTE.linhasBordas, borderWidth: filtro === k ? 2 : 1 }}>
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: PALETTE.textoApoio }}>{nome}</p>
            <p className="text-xl font-bold font-mono" style={{ color: k === 'falta' && n > 0 ? PALETTE.descontos : PALETTE.textoPrincipal }}>{n}</p>
            {k === 'falta' && n > 0 && <p className="text-[10px]" style={{ color: PALETTE.textoApoio }}>{brl(totalFalta)} em honorários</p>}
          </button>
        ))}
      </div>

      {antesDoInicio && (
        <p className="text-xs p-3 rounded-lg border" style={{ ...cardStyle, color: PALETTE.textoApoio }}>As notas começam a ser controladas em {fmtDate(cfg.inicio)}. Os honorários recebidos a partir dessa data aparecem aqui sozinhos.</p>
      )}

      <div className="space-y-2">
        {lista.length === 0 && !antesDoInicio && (
          <p className="text-xs" style={{ color: PALETTE.textoApoio }}>{filtro === 'falta' ? 'Nenhum recebimento esperando nota. Tudo em dia.' : 'Nada por aqui ainda.'}</p>
        )}
        {lista.map(e => (
          <div key={e.id} className="p-4 rounded-xl border space-y-2" style={cardStyle}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-bold" style={{ color: PALETTE.textoPrincipal }}>{e.client || 'Sem cliente'}</p>
                <p className="text-[11px]" style={{ color: PALETTE.textoApoio }}>{e.title || 'Honorários'} · recebido em {fmtDate(dateOf(e))}</p>
                {e.nfse?.status === 'Emitida' && <p className="text-[11px] font-bold" style={{ color: PALETTE.textoPrincipal }}>Nota nº {e.nfse.numero} · emitida em {fmtDate(e.nfse.data)}{e.nfse.link && <> · <a href={e.nfse.link} target="_blank" rel="noopener noreferrer" className="underline">abrir</a></>}</p>}
              </div>
              <p className="text-base font-bold font-mono shrink-0" style={{ color: PALETTE.textoPrincipal }}>{brl(Number(e.amount || 0))}</p>
            </div>
            {!e.nfse ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={async () => notify((await copiar(dadosDaNota(e))) ? 'Dados da nota copiados. Cole no Emissor Nacional.' : 'Não consegui copiar. Tente de novo.')} className={`${btn} text-white`} style={{ backgroundColor: PALETTE.bordoPrincipal, borderColor: PALETTE.bordoPrincipal }}>Copiar dados da nota</button>
                <button type="button" onClick={() => { setEmitindo(e); setNumero(''); setLink(''); setDataEmissao(hoje()); }} className={btn} style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}>Registrei a nota</button>
                <button type="button" onClick={() => marcar(e.id, { status: 'Dispensada' })} className={btn} style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}>Não precisa de nota</button>
              </div>
            ) : (
              <button type="button" onClick={() => marcar(e.id, null)} className={btn} style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoApoio }}>Voltar para "Falta emitir"</button>
            )}
          </div>
        ))}
      </div>

      {emitindo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(17,24,39,0.55)' }} role="dialog" aria-modal="true" aria-label="Registrar nota emitida">
          <form onSubmit={ev => { ev.preventDefault(); salvarEmissao(); }} className="w-full max-w-md rounded-2xl shadow-2xl p-5 space-y-3" style={{ backgroundColor: PALETTE.fundoCartoes }}>
            <h4 className="font-serif font-bold text-lg" style={{ color: PALETTE.textoPrincipal }}>Registrar nota emitida</h4>
            <p className="text-xs" style={{ color: PALETTE.textoApoio }}>{emitindo.client} · {brl(Number(emitindo.amount || 0))}</p>
            <label className="text-xs font-bold space-y-1 block" style={{ color: PALETTE.textoPrincipal }}>Número da nota
              <input autoFocus value={numero} onChange={e => setNumero(e.target.value)} className={input} style={inputStyle} />
            </label>
            <label className="text-xs font-bold space-y-1 block" style={{ color: PALETTE.textoPrincipal }}>Data da emissão
              <input type="date" value={dataEmissao} onChange={e => setDataEmissao(e.target.value)} className={input} style={inputStyle} />
            </label>
            <label className="text-xs font-bold space-y-1 block" style={{ color: PALETTE.textoPrincipal }}>Link da nota (opcional)
              <input value={link} onChange={e => setLink(e.target.value)} placeholder="Cole o endereço do PDF ou da consulta" className={input} style={inputStyle} />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEmitindo(null)} className={btn} style={{ borderColor: PALETTE.linhasBordas, color: PALETTE.textoPrincipal }}>Cancelar</button>
              <button type="submit" className={`${btn} text-white`} style={{ backgroundColor: PALETTE.bordoPrincipal, borderColor: PALETTE.bordoPrincipal }}>Salvar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
