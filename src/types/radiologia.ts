export type RegiaoAnatomica = 
  | 'MMSS' 
  | 'MMII' 
  | 'Cintura & Tórax' 
  | 'Bacia & Pelve';

export type TipoIncidencia = 'Rotina' | 'Especial / Trauma';

export interface IncidenciaRadiografica {
  id: string;
  nome: string;
  regiao: RegiaoAnatomica;
  subregiao: string; // Ex: "Mão", "Polegar", "Punho", "Cotovelo", "Ombro", "Clavícula", "Joelho", "Fêmur", "Pelve", "Quadril"
  tipo: TipoIncidencia;
  
  // Parâmetros Físicos e Geométricos
  espessuraMediaCm: number;
  masBase: number;
  dffCm: number;
  tamanhoChassi: string;
  gradeRecomendada: boolean;
  
  // Parâmetros Operacionais Canônicos (Senac / Radiologia Brasil)
  cmr: number; // Constante Miliamperimétrica Regional: 1.0 (Osso), 0.8 (Tecidos Moles), 0.05 (Ar/Tórax)
  divisorMas: number; // Fator de Divisão do mAs: 1 (Não divide - ex: Tórax, Abdome), 2 (Divide por 2 - Bucky), 12 (Divide por 12 - Mesa direta)
  
  // Posicionamento Técnico
  raioCentral: string;
  posicionamento: string;
  
  // Avaliação e Biossegurança
  criteriosBontrager: string;
  dicaPratica?: string;
  
  // Recursos Visuais (Bontrager / Atlas Técnico)
  imagemPosicionamento?: string; // Foto da parte alvo e incidência do Raio Central (RC)
  imagemRadiografia?: string; // Imagem radiográfica de referência
  
  // Metadados
  postBlogUrl?: string;
}

export interface ParametrosCalculados {
  kv: number;
  mas: number;
  maSugerido: number;
  tempoS: number;
  usaGrade: boolean;
  formulaKv: string;
  formulaMas?: string;
  cmrUtilizado?: number;
  regraMasDescricao?: string;
}
