"use client";

import * as React from "react";
import { Check, Download, FileJson, FileSpreadsheet, Upload } from "lucide-react";
import { getWcaEvent } from "@/domain/events/wca-events";
import {
  parseImportJson,
  serializeChiTimerExport,
  serializeCsTimerExport,
  serializeSessionCsv,
  type ParsedImportResult,
} from "@/domain/transfer/import-export";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";

interface ImportExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ImportExportDialog({
  open,
  onOpenChange,
}: ImportExportDialogProps) {
  const t = useTranslation();
  const precision = useSettingsStore((s) => s.precision);

  const activeSession = useSessionStore((s) => s.activeSession);
  const solves = useSessionStore((s) => s.solves);
  const loadAllDataForExport = useSessionStore((s) => s.loadAllDataForExport);
  const importBundles = useSessionStore((s) => s.importBundles);

  const [tab, setTab] = React.useState<"export" | "import">("export");
  const [parsedPreview, setParsedPreview] =
    React.useState<ParsedImportResult | null>(null);
  const [importMode, setImportMode] = React.useState<"merge" | "replace">(
    "merge"
  );
  const [importError, setImportError] = React.useState<string | null>(null);
  const [importDone, setImportDone] = React.useState(false);
  const [isImporting, setIsImporting] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleExportChiTimer = async () => {
    const data = await loadAllDataForExport();
    const json = serializeChiTimerExport(data.sessions, data.solves);
    downloadBlob(
      json,
      `chitimer-backup-${dateStamp()}.json`,
      "application/json"
    );
  };

  const handleExportCsTimer = async () => {
    const data = await loadAllDataForExport();
    const json = serializeCsTimerExport(data.sessions, data.solves);
    downloadBlob(
      json,
      `chitimer-cstimer-${dateStamp()}.json`,
      "application/json"
    );
  };

  const handleExportCsv = () => {
    const csv = serializeSessionCsv(solves, precision);
    const safeName = (activeSession?.name ?? "session")
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-");
    downloadBlob(csv, `chitimer-${safeName}-${dateStamp()}.csv`, "text/csv");
  };

  const handleFileSelected = async (file: File) => {
    setImportError(null);
    setImportDone(false);
    try {
      const text = await file.text();
      const parsed = parseImportJson(text);
      setParsedPreview(parsed);
    } catch (err) {
      setParsedPreview(null);
      setImportError(
        err instanceof Error ? err.message : t.transfer.importError
      );
    }
  };

  const handleConfirmImport = async () => {
    if (!parsedPreview) return;
    setIsImporting(true);
    try {
      await importBundles(parsedPreview.bundles, importMode);
      setImportDone(true);
      setParsedPreview(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : t.transfer.importError
      );
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.transfer.title}</DialogTitle>
          <DialogDescription>{t.transfer.description}</DialogDescription>
        </DialogHeader>

        {/* Segmented Tab Switcher */}
        <div className="grid grid-cols-2 rounded-md border border-border-subtle bg-canvas p-0.5 mb-4">
          {(["export", "import"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setImportDone(false);
              }}
              className={cn(
                "h-8 rounded-sm text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer",
                tab === key
                  ? "bg-elevated text-fg-primary"
                  : "text-fg-muted hover:text-fg-secondary"
              )}
            >
              {key === "export" ? (
                <>
                  <Download className="h-3.5 w-3.5" />
                  {t.transfer.tabExport}
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  {t.transfer.tabImport}
                </>
              )}
            </button>
          ))}
        </div>

        {tab === "export" ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => void handleExportChiTimer()}
              className="w-full flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-canvas p-3 text-left hover:border-border-strong hover:bg-hover/40 transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <FileJson className="h-4 w-4 text-fg-secondary mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-fg-primary">
                    {t.transfer.exportChiTimer}
                  </p>
                  <p className="text-[11px] text-fg-muted mt-0.5">
                    {t.transfer.exportChiTimerHint}
                  </p>
                </div>
              </div>
              <Download className="h-4 w-4 text-fg-muted shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => void handleExportCsTimer()}
              className="w-full flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-canvas p-3 text-left hover:border-border-strong hover:bg-hover/40 transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <FileJson className="h-4 w-4 text-fg-secondary mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-fg-primary">
                    {t.transfer.exportCsTimer}
                  </p>
                  <p className="text-[11px] text-fg-muted mt-0.5">
                    {t.transfer.exportCsTimerHint}
                  </p>
                </div>
              </div>
              <Download className="h-4 w-4 text-fg-muted shrink-0" />
            </button>

            <button
              type="button"
              disabled={solves.length === 0}
              onClick={handleExportCsv}
              className="w-full flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-canvas p-3 text-left hover:border-border-strong hover:bg-hover/40 transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <FileSpreadsheet className="h-4 w-4 text-fg-secondary mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-fg-primary">
                    {t.transfer.exportCsv}
                  </p>
                  <p className="text-[11px] text-fg-muted mt-0.5">
                    {t.transfer.exportCsvHint}
                  </p>
                </div>
              </div>
              <Download className="h-4 w-4 text-fg-muted shrink-0" />
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (file) void handleFileSelected(file);
              }}
              className="rounded-md border border-dashed border-border-strong bg-canvas p-5 text-center space-y-2.5"
            >
              <p className="text-xs text-fg-secondary">
                {t.transfer.importDropHint}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.txt,application/json,text/plain"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileSelected(file);
                }}
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                {t.transfer.importSelectFile}
              </Button>
            </div>

            {importError && (
              <p className="rounded-md border border-[var(--timer-danger)]/40 bg-[var(--timer-danger)]/10 px-3 py-2 text-xs text-[var(--timer-danger)]">
                {importError}
              </p>
            )}

            {importDone && (
              <div className="flex items-center gap-2 rounded-md border border-[var(--timer-ready)]/40 bg-[var(--timer-ready)]/10 px-3 py-2 text-xs text-[var(--timer-ready)]">
                <Check className="h-4 w-4 shrink-0" />
                <span>{t.transfer.importSuccess}</span>
              </div>
            )}

            {parsedPreview && (
              <div className="space-y-3">
                <div className="rounded-md border border-border-subtle bg-canvas p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-fg-muted">
                      {t.transfer.detectedFormat}
                    </span>
                    <span className="rounded border border-border-strong bg-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium text-fg-primary">
                      {parsedPreview.format === "cstimer"
                        ? "csTimer JSON"
                        : "ChiTimer JSON"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-fg-muted">
                      {t.transfer.sessionsFound} / {t.transfer.solvesFound}
                    </span>
                    <span className="font-mono tabular-nums text-fg-primary">
                      {parsedPreview.bundles.length} ·{" "}
                      {parsedPreview.totalSolves}
                    </span>
                  </div>

                  <ul className="max-h-28 overflow-y-auto divide-y divide-border-subtle/50 pt-1 text-[11px]">
                    {parsedPreview.bundles.map((b) => (
                      <li
                        key={b.session.id}
                        className="flex items-center justify-between py-1"
                      >
                        <span className="text-fg-primary truncate pr-2">
                          {b.session.name}
                        </span>
                        <span className="font-mono tabular-nums text-fg-muted shrink-0">
                          {getWcaEvent(b.session.eventId).shortName} ·{" "}
                          {b.solves.length}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Merge vs Replace choice */}
                <div className="grid grid-cols-2 gap-2">
                  {(["merge", "replace"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setImportMode(mode)}
                      className={cn(
                        "rounded-md border p-2.5 text-left transition-colors cursor-pointer",
                        importMode === mode
                          ? "border-border-strong bg-elevated"
                          : "border-border-subtle bg-canvas hover:bg-hover/40"
                      )}
                    >
                      <p className="text-xs font-medium text-fg-primary">
                        {mode === "merge"
                          ? t.transfer.modeMerge
                          : t.transfer.modeReplace}
                      </p>
                      <p className="text-[10px] text-fg-muted mt-0.5">
                        {mode === "merge"
                          ? t.transfer.modeMergeHint
                          : t.transfer.modeReplaceHint}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="flex justify-end">
                  <Button
                    variant="default"
                    disabled={isImporting}
                    onClick={() => void handleConfirmImport()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {t.transfer.importNow}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
