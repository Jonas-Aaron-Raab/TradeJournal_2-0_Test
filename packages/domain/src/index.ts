// Einstiegspunkt des Pakets "domain".
// Hier liegt die Fachlogik, die Frontend UND Backend benutzen.
// Wichtig: Dieses Paket darf NICHTS aus apps/* importieren und kennt kein Azure.

export * from "./isin";
export * from "./datum";
export * from "./zahlen";
export * from "./schlagwoerter";
export * from "./status";
export * from "./tradeSchema";
