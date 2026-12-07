BEGIN TRY

BEGIN TRAN;

-- CreateTable
CREATE TABLE [dbo].[Benutzer] (
    [id] UNIQUEIDENTIFIER NOT NULL,
    [provider] NVARCHAR(20) NOT NULL,
    [providerUserId] NVARCHAR(200) NOT NULL,
    [anzeigename] NVARCHAR(200) NOT NULL,
    [erstelltAm] DATETIME2 NOT NULL CONSTRAINT [Benutzer_erstelltAm_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [Benutzer_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Benutzer_provider_providerUserId_key] UNIQUE NONCLUSTERED ([provider],[providerUserId])
);

-- CreateTable
CREATE TABLE [dbo].[Wertpapier] (
    [id] UNIQUEIDENTIFIER NOT NULL,
    [isin] NVARCHAR(12) NOT NULL,
    [symbol] NVARCHAR(20),
    [name] NVARCHAR(200) NOT NULL,
    [art] NVARCHAR(10) NOT NULL CONSTRAINT [Wertpapier_art_df] DEFAULT 'AKTIE',
    CONSTRAINT [Wertpapier_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Wertpapier_isin_key] UNIQUE NONCLUSTERED ([isin])
);

-- CreateTable
CREATE TABLE [dbo].[Strategie] (
    [id] UNIQUEIDENTIFIER NOT NULL,
    [benutzerId] UNIQUEIDENTIFIER NOT NULL,
    [name] NVARCHAR(100) NOT NULL,
    [einstiegsregel] NVARCHAR(1000),
    [ausstiegsregel] NVARCHAR(1000),
    CONSTRAINT [Strategie_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Strategie_benutzerId_name_key] UNIQUE NONCLUSTERED ([benutzerId],[name])
);

-- CreateTable
CREATE TABLE [dbo].[Schlagwort] (
    [id] UNIQUEIDENTIFIER NOT NULL,
    [benutzerId] UNIQUEIDENTIFIER NOT NULL,
    [name] NVARCHAR(30) NOT NULL,
    [nameKlein] NVARCHAR(30) NOT NULL,
    CONSTRAINT [Schlagwort_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Schlagwort_benutzerId_nameKlein_key] UNIQUE NONCLUSTERED ([benutzerId],[nameKlein])
);

-- CreateTable
CREATE TABLE [dbo].[TradeSchlagwort] (
    [tradeId] UNIQUEIDENTIFIER NOT NULL,
    [schlagwortId] UNIQUEIDENTIFIER NOT NULL,
    CONSTRAINT [TradeSchlagwort_pkey] PRIMARY KEY CLUSTERED ([tradeId],[schlagwortId])
);

-- CreateTable
CREATE TABLE [dbo].[Trade] (
    [id] UNIQUEIDENTIFIER NOT NULL,
    [benutzerId] UNIQUEIDENTIFIER NOT NULL,
    [wertpapierId] UNIQUEIDENTIFIER NOT NULL,
    [strategieId] UNIQUEIDENTIFIER,
    [stueckzahl] DECIMAL(18,6) NOT NULL,
    [kaufdatum] DATE NOT NULL,
    [kaufkurs] DECIMAL(18,4) NOT NULL,
    [verkaufsdatum] DATE,
    [verkaufskurs] DECIMAL(18,4),
    [gebuehren] DECIMAL(18,2) NOT NULL CONSTRAINT [Trade_gebuehren_df] DEFAULT 0,
    [status] VARCHAR(13) NOT NULL CONSTRAINT [Trade_status_df] DEFAULT 'OFFEN',
    [ergebnisAbs] DECIMAL(18,2),
    [ergebnisPct] DECIMAL(9,4),
    [bezugsdatum] DATE NOT NULL,
    [handelsgrund] NVARCHAR(500),
    [bemerkung] NVARCHAR(2000),
    [quelle] VARCHAR(10) NOT NULL CONSTRAINT [Trade_quelle_df] DEFAULT 'MANUELL',
    [version] INT NOT NULL CONSTRAINT [Trade_version_df] DEFAULT 1,
    [erstelltAm] DATETIME2 NOT NULL CONSTRAINT [Trade_erstelltAm_df] DEFAULT CURRENT_TIMESTAMP,
    [geaendertAm] DATETIME2 NOT NULL,
    CONSTRAINT [Trade_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Trade_benutzerId_bezugsdatum_idx] ON [dbo].[Trade]([benutzerId], [bezugsdatum] DESC);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Trade_benutzerId_wertpapierId_idx] ON [dbo].[Trade]([benutzerId], [wertpapierId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Trade_benutzerId_status_idx] ON [dbo].[Trade]([benutzerId], [status]);

-- AddForeignKey
ALTER TABLE [dbo].[Strategie] ADD CONSTRAINT [Strategie_benutzerId_fkey] FOREIGN KEY ([benutzerId]) REFERENCES [dbo].[Benutzer]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Schlagwort] ADD CONSTRAINT [Schlagwort_benutzerId_fkey] FOREIGN KEY ([benutzerId]) REFERENCES [dbo].[Benutzer]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[TradeSchlagwort] ADD CONSTRAINT [TradeSchlagwort_tradeId_fkey] FOREIGN KEY ([tradeId]) REFERENCES [dbo].[Trade]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[TradeSchlagwort] ADD CONSTRAINT [TradeSchlagwort_schlagwortId_fkey] FOREIGN KEY ([schlagwortId]) REFERENCES [dbo].[Schlagwort]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Trade] ADD CONSTRAINT [Trade_benutzerId_fkey] FOREIGN KEY ([benutzerId]) REFERENCES [dbo].[Benutzer]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Trade] ADD CONSTRAINT [Trade_wertpapierId_fkey] FOREIGN KEY ([wertpapierId]) REFERENCES [dbo].[Wertpapier]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Trade] ADD CONSTRAINT [Trade_strategieId_fkey] FOREIGN KEY ([strategieId]) REFERENCES [dbo].[Strategie]([id]) ON DELETE SET NULL ON UPDATE NO ACTION;

-- Eigene Ergänzung: CHECK-Constraints sichern die Wertebereiche zusätzlich
-- zur Prüfung im Backend ab (Pflichtenheft Kap. 4.2)
ALTER TABLE [dbo].[Trade] ADD CONSTRAINT [Trade_stueckzahl_ck] CHECK ([stueckzahl] > 0 AND [stueckzahl] <= 1000000);
ALTER TABLE [dbo].[Trade] ADD CONSTRAINT [Trade_kaufkurs_ck] CHECK ([kaufkurs] > 0 AND [kaufkurs] <= 1000000);
ALTER TABLE [dbo].[Trade] ADD CONSTRAINT [Trade_verkaufskurs_ck] CHECK ([verkaufskurs] IS NULL OR [verkaufskurs] > 0);
ALTER TABLE [dbo].[Trade] ADD CONSTRAINT [Trade_gebuehren_ck] CHECK ([gebuehren] >= 0);
ALTER TABLE [dbo].[Trade] ADD CONSTRAINT [Trade_verkauf_zusammen_ck] CHECK (([verkaufsdatum] IS NULL AND [verkaufskurs] IS NULL) OR ([verkaufsdatum] IS NOT NULL AND [verkaufskurs] IS NOT NULL));
ALTER TABLE [dbo].[Trade] ADD CONSTRAINT [Trade_verkauf_nach_kauf_ck] CHECK ([verkaufsdatum] IS NULL OR [verkaufsdatum] >= [kaufdatum]);
ALTER TABLE [dbo].[Trade] ADD CONSTRAINT [Trade_status_ck] CHECK ([status] IN ('OFFEN', 'ABGESCHLOSSEN'));
ALTER TABLE [dbo].[Trade] ADD CONSTRAINT [Trade_quelle_ck] CHECK ([quelle] IN ('MANUELL', 'CSV', 'BROKER'));
ALTER TABLE [dbo].[Wertpapier] ADD CONSTRAINT [Wertpapier_art_ck] CHECK ([art] IN ('AKTIE', 'ETF', 'FONDS', 'ANLEIHE', 'SONSTIGES'));

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
