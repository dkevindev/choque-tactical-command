// RSS "Animais para inclusão em carga (comprados)" – 26 equinos.
// Os dados da compra vão para a coluna "Documentos produzidos" do recap patrimonial.

export const COMPRA_EQUINOS_2024 = {
  empresa: 'CENTRO OESTE COMERCIO E SERVICOS EIRELI',
  danfe: '0001',
  notaEmpenho: '2024NE001697',
  processoNup: '10061.000039/2022-80',
  pregaoEletronico: '20230029PMCE',
  comprasnet: '15912023',
  contrato: '1321503/2024',
} as const;

export const documentosDaCompra = () => {
  const c = COMPRA_EQUINOS_2024;
  return `NE ${c.notaEmpenho} · DANFE ${c.danfe} · CONTRATO Nº ${c.contrato} · PROCESSO NUP ${c.processoNup} · `
    + `PG ELET. Nº ${c.pregaoEletronico} · COMPRASNET Nº ${c.comprasnet}`;
};

export interface EquinoComprado {
  registro: string;
  nome: string;
  raca: string;
  anoNascimento: number;
  sexo: 'MACHO' | 'FEMEA';
  pelagem: string;
}

export const EQUINOS_COMPRADOS_2024: EquinoComprado[] = [
  { registro: 'EG 512', nome: 'PÉROLA RS', raca: 'SRD', anoNascimento: 2014, sexo: 'FEMEA', pelagem: 'ALAZÃ' },
  { registro: 'EG 513', nome: 'DUQUEZA RS', raca: 'SRD', anoNascimento: 2018, sexo: 'FEMEA', pelagem: 'ZAINA' },
  { registro: 'EG 514', nome: 'PRIMAVERA RS', raca: 'SRD', anoNascimento: 2014, sexo: 'FEMEA', pelagem: 'ALAZÃ' },
  { registro: 'EG 515', nome: 'PETRA RS', raca: 'SRD', anoNascimento: 2022, sexo: 'FEMEA', pelagem: 'CASTANHA' },
  { registro: 'EG 516', nome: 'PRINCESA RS', raca: 'SRD', anoNascimento: 2021, sexo: 'FEMEA', pelagem: 'ALAZÃ' },
  { registro: 'EG 517', nome: 'ELECTRA RS', raca: 'SRD', anoNascimento: 2021, sexo: 'FEMEA', pelagem: 'CASTANHA' },
  { registro: 'EG 518', nome: 'URUGUAIA RS', raca: 'SRD', anoNascimento: 2018, sexo: 'FEMEA', pelagem: 'CASTANHA' },
  { registro: 'EG 519', nome: 'SAFIRA RS', raca: 'SRD', anoNascimento: 2018, sexo: 'FEMEA', pelagem: 'ALAZÃ' },
  { registro: 'EG 520', nome: 'ARIZONA RS', raca: 'SRD', anoNascimento: 2015, sexo: 'FEMEA', pelagem: 'CASTANHA' },
  { registro: 'EG 521', nome: 'AMETISTA RS', raca: 'SRD', anoNascimento: 2016, sexo: 'FEMEA', pelagem: 'ALAZÃ' },
  { registro: 'EG 522', nome: 'PROMESSA RS', raca: 'QM', anoNascimento: 2022, sexo: 'FEMEA', pelagem: 'ALAZÃ' },
  { registro: 'EG 523', nome: 'CANELA RS', raca: 'PSI', anoNascimento: 2020, sexo: 'FEMEA', pelagem: 'ALAZÃ' },
  { registro: 'EG 524', nome: 'ALFA RS', raca: 'SRD', anoNascimento: 2014, sexo: 'FEMEA', pelagem: 'ALAZÃ' },
  { registro: 'CV 334', nome: 'AVEC RS', raca: 'SRD', anoNascimento: 2020, sexo: 'MACHO', pelagem: 'CASTANHA' },
  { registro: 'CV 335', nome: 'ARGO RS', raca: 'SRD', anoNascimento: 2020, sexo: 'MACHO', pelagem: 'CASTANHA' },
  { registro: 'CV 336', nome: 'BOLT RS', raca: 'SRD', anoNascimento: 2016, sexo: 'MACHO', pelagem: 'CASTANHA' },
  { registro: 'CV 337', nome: 'COPAS RS', raca: 'SRD', anoNascimento: 2016, sexo: 'MACHO', pelagem: 'CASTANHA' },
  { registro: 'CV 338', nome: 'BOSS RS', raca: 'SRD', anoNascimento: 2018, sexo: 'MACHO', pelagem: 'CASTANHA' },
  { registro: 'CV 339', nome: 'GOLIAS RS', raca: 'SRD', anoNascimento: 2014, sexo: 'MACHO', pelagem: 'ALAZÃ' },
  { registro: 'CV 340', nome: 'PIRATA RS', raca: 'SRD', anoNascimento: 2018, sexo: 'MACHO', pelagem: 'CASTANHA' },
  { registro: 'CV 341', nome: 'QUARTZO RS', raca: 'SRD', anoNascimento: 2020, sexo: 'MACHO', pelagem: 'CASTANHA' },
  { registro: 'CV 342', nome: 'BARUC RS', raca: 'SRD', anoNascimento: 2016, sexo: 'MACHO', pelagem: 'CASTANHA' },
  { registro: 'CV 343', nome: 'ATLAS RS', raca: 'SRD', anoNascimento: 2016, sexo: 'MACHO', pelagem: 'CASTANHA' },
  { registro: 'CV 344', nome: 'LOGAN RS', raca: 'SRD', anoNascimento: 2015, sexo: 'MACHO', pelagem: 'ALAZÃ' },
  { registro: 'CV 345', nome: 'PEGASUS RS', raca: 'SRD', anoNascimento: 2016, sexo: 'MACHO', pelagem: 'ALAZÃ' },
  { registro: 'CV 346', nome: 'MAXIMUS RS', raca: 'SRD', anoNascimento: 2020, sexo: 'MACHO', pelagem: 'ALAZÃ' },
];
