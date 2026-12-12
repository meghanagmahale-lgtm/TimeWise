import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { downloadTextFile, parseCsvText, type ParsedCsvRow } from '../../utils/csvParser.ts';

export type CsvImportEntityType = 'departments' | 'batches' | 'faculty' | 'rooms' | 'subjects';

interface CsvImporterModalProps {
  open: boolean;
  entityType: CsvImportEntityType;
  existingKeys: Set<string>;
  onClose: () => void;
  onImport: (validRows: Record<string, string>[]) => Promise<{ imported: number; failed: number }>;
}

const TEMPLATES: Record<
  CsvImportEntityType,
  {
    title: string;
    filename: string;
    requiredFields: string[];
    optionalFields: string[];
    uniqueKeyField: string;
    sampleCsv: string;
  }
> = {
  departments: {
    title: 'Import Departments CSV',
    filename: 'timewise-departments-template.csv',
    requiredFields: ['name', 'code'],
    optionalFields: ['description'],
    uniqueKeyField: 'code',
    sampleCsv:
      'name,code,description\nElectronics and Communication Engineering,ECE,Signal processing and embedded systems\nMechanical Engineering,MECH,Thermodynamics and manufacturing design',
  },
  batches: {
    title: 'Import Student Batches CSV',
    filename: 'timewise-batches-template.csv',
    requiredFields: ['name', 'departmentCode', 'semester', 'strength'],
    optionalFields: ['academicYear'],
    uniqueKeyField: 'name',
    sampleCsv:
      'name,departmentCode,semester,strength,academicYear\nCSE-C,CSE,5,58,2026–2027\nCSE-D,CSE,3,62,2026–2027',
  },
  faculty: {
    title: 'Import Faculty CSV',
    filename: 'timewise-faculty-template.csv',
    requiredFields: ['name', 'facultyCode', 'departmentCode', 'designation'],
    optionalFields: ['email'],
    uniqueKeyField: 'facultyCode',
    sampleCsv:
      'name,facultyCode,departmentCode,designation,email\nDr. Vikram Nair,CSE-F05,CSE,Professor,vikram@university.edu\nProf. Meera Iyer,CSE-F06,CSE,Assistant Professor,meera@university.edu',
  },
  rooms: {
    title: 'Import Classrooms & Labs CSV',
    filename: 'timewise-rooms-template.csv',
    requiredFields: ['name', 'type', 'capacity', 'building'],
    optionalFields: ['facilities'],
    uniqueKeyField: 'name',
    sampleCsv:
      'name,type,capacity,building,facilities\nRoom 103,Classroom,65,Academic Block A,Projector; Smart Board\nLab 204,Lab,60,Computing Wing B,60 Workstations; Linux',
  },
  subjects: {
    title: 'Import Subjects CSV',
    filename: 'timewise-subjects-template.csv',
    requiredFields: ['name', 'code', 'departmentCode', 'semester', 'batchName'],
    optionalFields: ['weeklyLectureHours', 'weeklyLabHours', 'labDuration', 'priority'],
    uniqueKeyField: 'code',
    sampleCsv:
      'name,code,departmentCode,semester,batchName,weeklyLectureHours,weeklyLabHours,labDuration,priority\nArtificial Intelligence,CS507,CSE,5,CSE-A,3,2,2,High\nCompiler Design,CS508,CSE,5,CSE-B,3,0,0,Medium',
  },
};

export function CsvImporterModal({
  open,
  entityType,
  existingKeys,
  onClose,
  onImport,
}: CsvImporterModalProps) {
  const config = TEMPLATES[entityType];
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const [resultMsg, setResultMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const parsed = useMemo(() => {
    if (!csvText.trim()) return { headers: [], validatedRows: [] as ParsedCsvRow[] };
    const { headers, rows } = parseCsvText(csvText);
    const seenInFile = new Set<string>();

    const validatedRows: ParsedCsvRow[] = rows.map((raw, idx) => {
      const errors: string[] = [];
      const warnings: string[] = [];

      for (const req of config.requiredFields) {
        if (!raw[req]?.trim()) {
          errors.push(`Missing required field "${req}"`);
        }
      }

      for (const opt of config.optionalFields) {
        if (headers.includes(opt) && !raw[opt]?.trim()) {
          warnings.push(`Empty optional field "${opt}"`);
        }
      }

      if (entityType === 'rooms' && raw.type) {
        const normalized = raw.type.trim().toLowerCase();
        if (normalized !== 'classroom' && normalized !== 'lab') {
          errors.push(`Room type must be "Classroom" or "Lab"`);
        }
      }

      const keyVal = (raw[config.uniqueKeyField] ?? '').trim().toLowerCase();
      const isDuplicate =
        Boolean(keyVal) && (existingKeys.has(keyVal) || seenInFile.has(keyVal));
      if (isDuplicate) {
        warnings.push(`Duplicate ${config.uniqueKeyField} "${raw[config.uniqueKeyField]}"`);
      }
      if (keyVal) seenInFile.add(keyVal);

      return { rowIndex: idx + 1, raw, errors, warnings, isDuplicate };
    });

    return { headers, validatedRows };
  }, [csvText, config, existingKeys, entityType]);

  if (!open) return null;

  const validRows = parsed.validatedRows.filter((r) => r.errors.length === 0 && !r.isDuplicate);
  const errorCount = parsed.validatedRows.filter((r) => r.errors.length > 0).length;
  const dupCount = parsed.validatedRows.filter((r) => r.isDuplicate).length;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResultMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result ?? ''));
    };
    reader.readAsText(file);
  };

  const handleCommit = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    setResultMsg(null);
    try {
      const res = await onImport(validRows.map((r) => r.raw));
      setResultMsg({
        type: 'success',
        text: `Imported ${res.imported} record(s) successfully${res.failed > 0 ? ` (${res.failed} skipped)` : ''}.`,
      });
      setCsvText('');
      setFileName('');
    } catch (err) {
      setResultMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to import CSV rows.',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-sky-400">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {config.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Required columns: {config.requiredFields.join(', ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            aria-label="Close importer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4">
            <div className="text-sm text-slate-700 dark:text-slate-300">
              Need the exact column headers? Download the template CSV first.
            </div>
            <button
              type="button"
              onClick={() => downloadTextFile(config.filename, config.sampleCsv)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1D4ED8] dark:text-sky-300 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              Download CSV Template
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-sky-500 bg-slate-50/40 dark:bg-slate-900/40 p-6 cursor-pointer transition-colors">
              <Upload className="h-6 w-6 text-[#1D4ED8] dark:text-sky-400 mb-2" />
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {fileName ? fileName : 'Choose CSV file'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                UTF-8 .csv files supported
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Or paste CSV content directly
              </label>
              <textarea
                value={csvText}
                onChange={(e) => {
                  setCsvText(e.target.value);
                  setResultMsg(null);
                }}
                rows={4}
                placeholder={config.sampleCsv}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>

          {resultMsg && (
            <div
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm ${
                resultMsg.type === 'success'
                  ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
              }`}
            >
              {resultMsg.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{resultMsg.text}</span>
            </div>
          )}

          {parsed.validatedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Import Preview ({parsed.validatedRows.length} rows detected)
                </span>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                    {validRows.length} Ready
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 dark:text-amber-400 font-medium">
                    {dupCount} Duplicate(s)
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-700 dark:text-red-400 font-medium">
                    {errorCount} Error(s)
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2 font-medium">#</th>
                      {parsed.headers.slice(0, 5).map((h) => (
                        <th key={h} className="px-3 py-2 font-medium">
                          {h}
                        </th>
                      ))}
                      <th className="px-3 py-2 font-medium">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parsed.validatedRows.map((row) => (
                      <tr key={row.rowIndex} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {row.rowIndex}
                        </td>
                        {parsed.headers.slice(0, 5).map((h) => (
                          <td key={h} className="px-3 py-2 text-slate-800 dark:text-slate-200 max-w-[140px] truncate">
                            {row.raw[h] || '—'}
                          </td>
                        ))}
                        <td className="px-3 py-2">
                          {row.errors.length > 0 ? (
                            <span className="text-red-600 dark:text-red-400 font-medium">
                              {row.errors.join('; ')}
                            </span>
                          ) : row.isDuplicate ? (
                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                              Duplicate skipped
                            </span>
                          ) : row.warnings.length > 0 ? (
                            <span className="text-amber-700 dark:text-amber-400">
                              Valid ({row.warnings[0]})
                            </span>
                          ) : (
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                              Valid
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            disabled={validRows.length === 0 || importing}
            onClick={handleCommit}
            className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-all"
          >
            {importing ? 'Importing...' : `Import ${validRows.length} Valid Row(s)`}
          </button>
        </div>
      </div>
    </div>
  );
}
