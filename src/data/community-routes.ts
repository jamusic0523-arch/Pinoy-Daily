export type CommunityRoute = {
  id: string;
  from: string;
  to: string;
  vehicle: string[];
  signboards: string[];
  boardingPoint: string;
  alightingPoint: string;
  instructions: string[];
  alternatives: string[];
  fare: null;
  travelTime: null;
  source: string;
  sourceType: "FIRSTHAND";
  status: "COMMUNITY_REPORTED";
  reportedOn: string;
};

export const COMMUNITY_ROUTES: CommunityRoute[] = [
  {
    id: "MONUMENTO_DIVISORIA_001",
    from: "Monumento",
    to: "Divisoria",
    vehicle: ["Jeepney"],
    signboards: ["Divisoria"],
    boardingPoint: "Monumento",
    alightingPoint: "Dulo ng ruta sa Divisoria",
    instructions: [
      "Sumakay ng jeep na may karatulang Divisoria.",
      "Bumaba sa dulo ng ruta."
    ],
    alternatives: [],
    fare: null,
    travelTime: null,
    source: "Community Contributor 001",
    sourceType: "FIRSTHAND",
    status: "COMMUNITY_REPORTED",
    reportedOn: "2026-12-03"
  },
  {
    id: "DIVISORIA_MONUMENTO_001",
    from: "Divisoria",
    to: "Monumento",
    vehicle: ["Jeepney"],
    signboards: ["Monumento", "MCU"],
    boardingPoint: "Divisoria",
    alightingPoint: "Dulo ng ruta sa Monumento",
    instructions: [
      "Sumakay ng jeep na may karatulang Monumento o MCU.",
      "Bumaba sa dulo ng ruta."
    ],
    alternatives: [],
    fare: null,
    travelTime: null,
    source: "Community Contributor 001",
    sourceType: "FIRSTHAND",
    status: "COMMUNITY_REPORTED",
    reportedOn: "2026-12-03"
  },
  {
    id: "MONUMENTO_QUIAPO_001",
    from: "Monumento",
    to: "Quiapo",
    vehicle: ["LRT-1"],
    signboards: [],
    boardingPoint: "Yamaha-Monumento LRT-1 Station",
    alightingPoint: "Carriedo LRT-1 Station",
    instructions: [
      "Pumunta sa Yamaha-Monumento LRT-1 Station.",
      "Bumili ng ticket papuntang Carriedo Station.",
      "Pagkababa sa Carriedo, maglakad papuntang Quiapo Church."
    ],
    alternatives: [],
    fare: null,
    travelTime: null,
    source: "Community Contributor 001",
    sourceType: "FIRSTHAND",
    status: "COMMUNITY_REPORTED",
    reportedOn: "2026-12-03"
  },
  {
    id: "QUIAPO_MONUMENTO_001",
    from: "Quiapo",
    to: "Monumento",
    vehicle: ["LRT-1"],
    signboards: [],
    boardingPoint: "Carriedo LRT-1 Station",
    alightingPoint: "Yamaha-Monumento LRT-1 Station",
    instructions: [
      "Maglakad papuntang Carriedo LRT-1 Station.",
      "Bumili ng ticket papuntang Yamaha-Monumento Station."
    ],
    alternatives: [],
    fare: null,
    travelTime: null,
    source: "Community Contributor 001",
    sourceType: "FIRSTHAND",
    status: "COMMUNITY_REPORTED",
    reportedOn: "2026-12-03"
  },
  {
    id: "UST_DIVISORIA_001",
    from: "UST",
    to: "Divisoria",
    vehicle: ["Jeepney", "E-trike"],
    signboards: ["Divisoria"],
    boardingPoint: "Tapat ng FEU",
    alightingPoint: "Divisoria",
    instructions: [
      "Maglakad papuntang tapat ng FEU.",
      "Sumakay ng jeep o e-trike na may karatulang Divisoria."
    ],
    alternatives: [],
    fare: null,
    travelTime: null,
    source: "Community Contributor 001",
    sourceType: "FIRSTHAND",
    status: "COMMUNITY_REPORTED",
    reportedOn: "2026-12-03"
  },
  {
    id: "DIVISORIA_UST_001",
    from: "Divisoria",
    to: "UST",
    vehicle: ["Jeepney"],
    signboards: ["Morayta", "Gastambide"],
    boardingPoint: "Divisoria",
    alightingPoint: "Tapat ng FEU",
    instructions: [
      "Sumakay ng jeep papuntang Morayta o Gastambide.",
      "Bumaba sa tapat ng FEU.",
      "Maglakad papuntang UST o sumakay ng jeep na dumadaan sa España."
    ],
    alternatives: [
      "Maglakad mula FEU papuntang UST.",
      "Sumakay ng jeep na dumadaan sa España."
    ],
    fare: null,
    travelTime: null,
    source: "Community Contributor 001",
    sourceType: "FIRSTHAND",
    status: "COMMUNITY_REPORTED",
    reportedOn: "2026-12-03"
  }
];
