import React, { useState, useEffect } from 'react';
import { IncidenciaRadiografica, ParametrosCalculados } from '../types/radiologia';
import { X, Copy, Check, Shield, Feather, Sparkles, Info } from 'lucide-react';

interface ModalCalculadoraProps {
  incidencia: IncidenciaRadiografica | null;
  isOpen: boolean;
  onClose: () => void;
  onAplicarParametros?: (incidenciaId: string, params: ParametrosCalculados, espessura: number) => void;
}

export const ModalCalculadora: React.FC<ModalCalculadoraProps> = ({
  incidencia,
  isOpen,
  onClose,
  onAplicarParametros,
}) => {
  // Constante C recuperada do localStorage (ou padrão 25)
  const [constanteC, setConstanteC] = useState<number>(() => {
    const salva = localStorage.getItem('rx_constante_c');
    return salva ? parseInt(salva, 10) : 25;
  });

  const [espessura, setEspessura] = useState<number>(10);
  const [copiado, setCopiado] = useState<boolean>(false);

  // Inicializa a espessura com base na incidência selecionada
  useEffect(() => {
    if (incidencia) {
      setEspessura(incidencia.espessuraMediaCm);
      setCopiado(false);
    }
  }, [incidencia]);

  // Salva a constante no localStorage quando alterada
  const handleMudarConstante = (novaC: number) => {
    setConstanteC(novaC);
    localStorage.setItem('rx_constante_c', novaC.toString());
  };

  if (!isOpen || !incidencia) return null;

  // A técnica de Bucky (gaveta com grade vs mesa direta) é intrínseca ao protocolo da incidência
  const usarBucky = incidencia.gradeRecomendada;

  // ==========================================
  // FÓRMULAS DE FÍSICA RADIOLÓGICA (SENAC / BRASIL)
  // ==========================================
  // 1. Tensão (kV): Fórmula de Charbonnier: kV = 2e + C
  // Compensação de Distância: +4 kV a cada 10 cm acima de 1,00 m (100 cm)
  const compensacaoDistanciaKv =
    incidencia.dffCm > 100 ? Math.floor((incidencia.dffCm - 100) / 10) * 4 : 0;
  const kvCalculado = 2 * espessura + constanteC + compensacaoDistanciaKv;

  // 2. Cálculo da Carga (mAs) via Atributos Canônicos da Incidência (CMR e Divisor de mAs)
  const cmr = incidencia.cmr;
  const divisorMas = incidencia.divisorMas;

  let masCalculado = 0;
  let formulaMas = '';
  let regraMasDescricao = '';
  let maSugerido = 100;
  let focoSugerido = 'Foco Fino (0.6)';

  if (divisorMas === 1) {
    // Exceções sem divisão de gaveta (ex: Tórax com cmr 0.05, Abdômen com cmr 0.8)
    if (cmr === 0.05) {
      masCalculado = Math.round(kvCalculado * cmr * 100) / 100;
      formulaMas = `${kvCalculado} × 0,05 (não divide)`;
      regraMasDescricao = 'Tórax / Pulmões: CMR 0,05 sem divisão (Fator 1)';
      maSugerido = 300;
      focoSugerido = 'Foco Grosso (1.2) - Anti-movimento';
    } else {
      masCalculado = Math.round(kvCalculado * cmr * 10) / 10;
      formulaMas = `${kvCalculado} × ${cmr} (não divide)`;
      regraMasDescricao = `Tecidos Moles: CMR ${cmr} sem divisão (Fator 1)`;
      maSugerido = 200;
      focoSugerido = 'Foco Grosso (1.2)';
    }
  } else if (divisorMas === 2) {
    // Divisão por 2 (Ossos dentro da Gaveta Bucky)
    masCalculado = Math.round(((kvCalculado * cmr) / 2) * 10) / 10;
    formulaMas = `(${kvCalculado} × ${cmr}) ÷ 2`;
    regraMasDescricao = 'Osso no Bucky (Gaveta): Dividir por 2 (÷ 2)';
    maSugerido = 150;
    focoSugerido = 'Foco Grosso (1.2)';
  } else if (divisorMas === 12) {
    // Divisão por 12 (Extremidades fora do Bucky / Mesa direta)
    masCalculado = Math.round(((kvCalculado * cmr) / 12) * 100) / 100;
    formulaMas = `(${kvCalculado} × ${cmr}) ÷ 12`;
    regraMasDescricao = 'Extremidade fora do Bucky: Dividir por 12 (÷ 12)';
    maSugerido = 100;
    focoSugerido = 'Foco Fino (0.6) - Máxima Resolução';
  } else {
    // Divisor genérico customizado
    masCalculado = Math.round(((kvCalculado * cmr) / divisorMas) * 100) / 100;
    formulaMas = `(${kvCalculado} × ${cmr}) ÷ ${divisorMas}`;
    regraMasDescricao = `Divisão por ${divisorMas} (÷ ${divisorMas})`;
    maSugerido = 100;
    focoSugerido = 'Foco Fino (0.6)';
  }

  const tempoS = Math.round((masCalculado / maSugerido) * 1000) / 1000;
  const tempoMs = Math.round(tempoS * 1000);

  const params: ParametrosCalculados = {
    kv: kvCalculado,
    mas: masCalculado,
    maSugerido,
    tempoS,
    usaGrade: usarBucky,
    formulaKv: `(2 × ${espessura}) + ${constanteC}${compensacaoDistanciaKv > 0 ? ` + ${compensacaoDistanciaKv} (DFF ${incidencia.dffCm} cm)` : ''} = ${kvCalculado} kV`,
    formulaMas: `${formulaMas} = ${masCalculado} mAs`,
    cmrUtilizado: cmr,
    regraMasDescricao,
  };

  const handleCopiar = () => {
    const texto = `${incidencia.nome}\n• Tensão: ${kvCalculado} kV [${params.formulaKv}]\n• Carga: ${masCalculado} mAs [${params.formulaMas}]\n• Técnica: ${usarBucky ? 'Gaveta Bucky (Com Grade)' : 'Mesa Direta (Sem Grade)'}\n• mA Sugerido: ${maSugerido} mA (${focoSugerido})\n• Tempo de Disparo: ${tempoS} s (${tempoMs} ms)\n• DFF: ${incidencia.dffCm} cm\n• Chassi: ${incidencia.tamanhoChassi}`;
    navigator.clipboard.writeText(texto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  const handleAplicar = () => {
    if (onAplicarParametros) {
      onAplicarParametros(incidencia.id, params, espessura);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg bg-radiology-dark border border-radiology-border rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="flex items-start justify-between p-5 border-b border-radiology-border bg-radiology-surface/50">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                {incidencia.regiao}
              </span>
              <span className="text-xs text-slate-400 font-medium">
                {incidencia.subregiao}
              </span>
            </div>
            <h3 className="text-lg font-bold text-white leading-tight">
              {incidencia.nome}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
            title="Fechar (ESC)"
          >
            <X size={20} />
          </button>
        </div>

        {/* Corpo do Modal */}
        <div className="p-5 overflow-y-auto space-y-4 text-slate-200 text-sm">
          {/* Grid de Inputs: Espessura e Constante C */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Espessura (e) com Stepper */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <span>📐 Espessura Medida (e):</span>
              </label>
              <div className="flex items-center border border-radiology-border rounded-xl bg-radiology-darkest overflow-hidden">
                <button
                  type="button"
                  onClick={() => setEspessura((prev) => Math.max(1, prev - 1))}
                  className="w-12 h-11 flex items-center justify-center bg-slate-800/80 hover:bg-cyan-600/30 text-slate-200 text-lg font-bold transition-colors"
                >
                  -
                </button>
                <input
                  type="number"
                  min="1"
                  max="60"
                  step="0.5"
                  value={espessura}
                  onChange={(e) => setEspessura(parseFloat(e.target.value) || 1)}
                  className="w-full text-center bg-transparent font-bold text-lg text-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setEspessura((prev) => prev + 1)}
                  className="w-12 h-11 flex items-center justify-center bg-slate-800/80 hover:bg-cyan-600/30 text-slate-200 text-lg font-bold transition-colors"
                >
                  +
                </button>
              </div>
              <span className="text-[11px] text-slate-400">
                Média anatômica: ~{incidencia.espessuraMediaCm} cm
              </span>
            </div>

            {/* Constante do Aparelho (C) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <span>⚙️ Constante do Aparelho (C):</span>
              </label>
              <input
                type="number"
                min="10"
                max="50"
                step="1"
                value={constanteC}
                onChange={(e) => handleMudarConstante(parseInt(e.target.value, 10) || 20)}
                className="w-full h-11 text-center border border-radiology-border rounded-xl bg-radiology-darkest font-bold text-lg text-cyan-400 focus:outline-none focus:border-cyan-500"
              />
              <span className="text-[11px] text-slate-400">
                Salva no navegador (Padrão: 25-35)
              </span>
            </div>
          </div>

          {/* Posição do Receptor (Definida pelo Protocolo Canônico da Incidência) */}
          <div className="p-3 rounded-xl bg-radiology-darkest/90 border border-radiology-border flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {usarBucky ? (
                <>
                  <Shield size={18} className="text-amber-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-amber-300">
                      Receptor na Gaveta Bucky (Com Grade)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Protocolo com grade antidifusora (mAs dividido por 2 para ossos).
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <Feather size={18} className="text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-emerald-300">
                      Receptor em Mesa Direta (Fora do Bucky / Sem Grade)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Chassi em contato direto (mAs dividido diretamente por 12 para extremidades).
                    </div>
                  </div>
                </>
              )}
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-slate-800 text-slate-300 border border-slate-700 shrink-0">
              Protocolo Canônico
            </span>
          </div>

          {/* Painel de Resultados Operacionais */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-cyan-950/40 via-slate-900 to-slate-900 border border-cyan-500/30 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              {/* Tensão (kV) */}
              <div className="p-2.5 rounded-lg bg-radiology-darkest/70 border border-radiology-border/60 flex flex-col justify-between">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Tensão (kV)
                </span>
                <div className="text-xl font-black text-cyan-400 my-0.5">
                  {kvCalculado} <span className="text-xs font-semibold">kV</span>
                </div>
                <div className="text-[10px] text-cyan-300/80 font-mono truncate" title={params.formulaKv}>
                  2e + C {compensacaoDistanciaKv > 0 ? `+${compensacaoDistanciaKv}` : ''}
                </div>
              </div>

              {/* Carga (mAs) */}
              <div className="p-2.5 rounded-lg bg-radiology-darkest/70 border border-radiology-border/60 flex flex-col justify-between">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Carga (mAs)
                </span>
                <div className="text-xl font-black text-amber-400 my-0.5">
                  {masCalculado} <span className="text-xs font-semibold">mAs</span>
                </div>
                <div className="text-[10px] text-amber-300/80 font-mono truncate" title={params.formulaMas}>
                  {formulaMas}
                </div>
              </div>

              {/* Corrente Sugerida (mA) */}
              <div className="p-2.5 rounded-lg bg-radiology-darkest/70 border border-radiology-border/60 flex flex-col justify-between">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Corrente (mA)
                </span>
                <div className="text-xl font-black text-emerald-400 my-0.5">
                  {maSugerido} <span className="text-xs font-semibold">mA</span>
                </div>
                <div className="text-[10px] text-emerald-300/80 truncate">
                  {focoSugerido.split(' ')[0]} {focoSugerido.split(' ')[1]}
                </div>
              </div>

              {/* Tempo de Disparo (t) */}
              <div className="p-2.5 rounded-lg bg-radiology-darkest/70 border border-radiology-border/60 flex flex-col justify-between">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Tempo (t)
                </span>
                <div className="text-xl font-black text-purple-400 my-0.5">
                  {tempoS} <span className="text-xs font-semibold">s</span>
                </div>
                <div className="text-[10px] text-purple-300/80 font-mono">
                  {tempoMs} ms (mAs/mA)
                </div>
              </div>
            </div>

            {/* Badges Explicativos da Lousa do Senac */}
            <div className="space-y-1.5 text-xs pt-1 border-t border-slate-800/80">
              {/* Regra de mAs da Lousa */}
              <div className="flex items-start gap-2 p-2 rounded-lg bg-amber-950/30 border border-amber-800/40 text-amber-300">
                <span className="font-bold text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 uppercase tracking-wide shrink-0 mt-0.5">
                  Regra mAs Senac
                </span>
                <span className="text-[11px] leading-tight">
                  <strong>{regraMasDescricao}</strong> • Cálculo: <code>{params.formulaMas}</code>
                </span>
              </div>

              {/* Compensação de Distância de kV */}
              {compensacaoDistanciaKv > 0 && (
                <div className="flex items-center gap-2 p-2 rounded-lg bg-cyan-950/40 border border-cyan-800/40 text-cyan-300">
                  <span className="font-bold text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 uppercase tracking-wide">
                    +4 kV / 10 cm DFF
                  </span>
                  <span className="text-[11px]">
                    DFF {incidencia.dffCm} cm: acréscimo de <strong>+{compensacaoDistanciaKv} kV</strong> pela distância estendida (&gt; 1 m).
                  </span>
                </div>
              )}
            </div>

            {/* Geometria e Receptor */}
            <div className="text-xs text-slate-300 flex justify-between pt-1 border-t border-slate-800/80">
              <span><strong>Receptor:</strong> {incidencia.tamanhoChassi}</span>
              <span><strong>DFF:</strong> {incidencia.dffCm} cm</span>
            </div>
          </div>

          {/* Aviso Didático & RDC 611 */}
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-400 leading-relaxed">
            <Info size={14} className="text-cyan-400 shrink-0 mt-0.5" />
            <p>
              <strong>Cálculos Operacionais (Padrão Senac Radiologia Brasil):</strong> Tensão calculada por Charbonnier com compensação de distância (+4 kV/10 cm acima de 1 m). Carga ($mAs$) modulada por CMR (1,0 osso, 0,8 tecidos moles, 0,05 ar/tórax) com regra de atenuação da gaveta Bucky (÷2 para ossos no Bucky; ÷12 para extremidades fora do Bucky). Em Radiologia Digital (CR/DR), monitore o Índice de Exposição (EI) conforme a <strong>RDC 611/2022 da ANVISA</strong> e o Princípio <strong>ALARA</strong>.
            </p>
          </div>
        </div>

        {/* Rodapé do Modal */}
        <div className="p-4 border-t border-radiology-border bg-radiology-surface/40 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleCopiar}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all ${
              copiado
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400'
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
          >
            {copiado ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiado ? 'Copiado!' : 'Copiar Parâmetros'}</span>
          </button>

          <button
            type="button"
            onClick={handleAplicar}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-lg shadow-cyan-500/20 transition-all flex items-center gap-1.5"
          >
            <Sparkles size={14} />
            <span>Aplicar ao Card</span>
          </button>
        </div>
      </div>
    </div>
  );
};

