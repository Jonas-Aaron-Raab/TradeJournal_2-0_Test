// Paket "db": stellt den Prisma-Client für die API bereit.
import { PrismaClient, Prisma } from "@prisma/client";

// Ein einziger Client für die ganze Function-App.
// Prisma baut die Verbindung erst bei der ersten Abfrage auf.
export const prisma = new PrismaClient();

export { Prisma };
export type { Benutzer, Wertpapier, Strategie, Schlagwort, Trade } from "@prisma/client";

// Diese fünf Strategien bekommt jeder Benutzer beim ersten Login
export const STANDARD_STRATEGIEN = ["Breakout", "Swing", "Dividende", "Momentum", "Langfristig"];
