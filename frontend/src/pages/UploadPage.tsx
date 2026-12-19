import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Lock,
  Trash2,
  Unlock,
  UploadCloud,
} from 'lucide-react';
import { ApiClientError, apiClient } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { useYearly } from '../context/YearlyContext';
import type { ApiErrorPayload, UploadedFileMeta } from '../types';

const ALLOWED_EXTENSIONS = ['.csv', '.txt', '.json', '.md'];
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

export function UploadPage() {
  const { workspace, applyWorkspace, deleteFile, toggleFilePrivacy, loadSampleData } = useYearly();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [markPrivate, setMarkPrivate] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadingName, setUploadingName] = useState<string>('');
  const [localError, setLocalError] = useState<ApiErrorPayload | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);

  const files = workspace?.files || [];
  const activePreviewFile: UploadedFileMeta | undefined =
    files.find((f) => f.file_id === selectedFileId) || files[0];

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);
    setSuccessMsg(null);

    for (const file of Array.from(fileList)) {
      const ext = file.name.includes('.') ? `.${file.name.split('.').pop()?.toLowerCase()}` : '';
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        setLocalError({
          code: 'UNSUPPORTED_FORMAT',
          message: `Unsupported file '${file.name}'.`,
          recovery_action: 'Upload a CSV, TXT, JSON, or Markdown (.md) file.',
        });
        continue;
      }
      if (file.size === 0) {
        setLocalError({
          code: 'EMPTY_FILE',
          message: `File '${file.name}' is empty (0 bytes).`,
          recovery_action: 'Select a file containing records or text.',
        });
        continue;
      }
      if (file.size > MAX_SIZE_BYTES) {
        setLocalError({
          code: 'FILE_TOO_LARGE',
          message: `File '${file.name}' exceeds the 10 MB limit.`,
          recovery_action: 'Split large exports by year or reduce file size below 10 MB.',
        });
        continue;
      }

      try {
        setUploadingName(file.name);
        setUploadProgress(5);
        const res = await apiClient.uploadFileWithProgress(file, markPrivate, (pct) => {
          setUploadProgress(pct);
        });
        applyWorkspace(res.workspace);
        setSelectedFileId(res.uploaded_file.file_id);
        setSuccessMsg(
          `Uploaded '${res.uploaded_file.file_name}' (${res.uploaded_file.total_records} records parsed).`
        );
      } catch (err) {
        if (err instanceof ApiClientError) {
          setLocalError(err.payload);
        } else {
          setLocalError({
            code: 'UPLOAD_FAILED',
            message: err instanceof Error ? err.message : 'Upload failed.',
          });
        }
      } finally {
        setUploadProgress(null);
        setUploadingName('');
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">Data Upload & Parsing</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Upload CSV, TXT, JSON, or Markdown logs (max 10 MB per file). Parsing limitations are
            reported transparently.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadSampleData()}
          className="px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white text-sm font-medium text-[#111827] hover:bg-slate-50"
        >
          Load Fictional Sample Dataset
        </button>
      </div>

      {localError && <ErrorBanner error={localError} onDismiss={() => setLocalError(null)} />}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-2.5 text-sm text-[#15803D]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="font-medium text-[#111827]">{successMsg}</span>
        </div>
      )}

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`card-surface p-8 text-center border-2 border-dashed transition-colors ${
          dragActive ? 'border-[#2563EB] bg-blue-50/40' : 'border-[#CBD5E1]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".csv,.txt,.json,.md"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto mb-3">
          <UploadCloud className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-[#111827]">
          Drag and drop your files here, or{' '}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-[#2563EB] hover:underline"
          >
            browse computer
          </button>
        </p>
        <p className="text-xs text-[#64748B] mt-1">
          Supported: CSV, TXT, JSON, Markdown (.md) · Max 10 MB per file
        </p>

        <label className="mt-4 inline-flex items-center gap-2 text-xs text-[#475569] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={markPrivate}
            onChange={(e) => setMarkPrivate(e.target.checked)}
            className="rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
          />
          <span>Mark newly uploaded file(s) as private (excluded from AI & reports)</span>
        </label>

        {uploadProgress !== null && (
          <div className="mt-5 max-w-md mx-auto space-y-1.5 text-left">
            <div className="flex justify-between text-xs text-[#64748B]">
              <span>Uploading {uploadingName}...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#2563EB] transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Uploaded Files List & Preview */}
      {files.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* File list */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-[#111827]">
              Loaded Files ({files.length})
            </h2>
            {files.map((f) => {
              const isSelected = activePreviewFile?.file_id === f.file_id;
              return (
                <div
                  key={f.file_id}
                  className={`card-surface p-4 transition-colors space-y-2 ${
                    isSelected ? 'border-[#2563EB] ring-1 ring-[#2563EB]' : 'hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedFileId(f.file_id)}
                    className="w-full text-left space-y-2 focus:outline-none focus:ring-2 focus:ring-[#2563EB] rounded-lg"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                        <span className="text-sm font-semibold text-[#111827] truncate">
                          {f.file_name}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium uppercase px-2 py-0.5 rounded bg-slate-100 text-[#475569]">
                        {f.file_type}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                      <span>{f.total_records} records</span>
                      <span>·</span>
                      <span>{(f.size_bytes / 1024).toFixed(1)} KB</span>
                      {f.is_sample && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#1D4ED8] font-medium">
                          Sample
                        </span>
                      )}
                      {f.is_private && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 text-[#92400E] font-medium">
                          Private
                        </span>
                      )}
                      {f.parsing_limitations.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 text-[#92400E] font-medium">
                          {f.parsing_limitations.length} limitation
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                    <button
                      type="button"
                      onClick={() => toggleFilePrivacy(f.file_id, !f.is_private)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2563EB] rounded px-1"
                    >
                      {f.is_private ? (
                        <>
                          <Unlock className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                          Make Public
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          Mark Private
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteFile(f.file_id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB] rounded px-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* File Inspector & Preview */}
          {activePreviewFile && (
            <div className="lg:col-span-2 card-surface p-6 space-y-5 overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#111827]">
                    {activePreviewFile.file_name}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {activePreviewFile.parsed_records} fully parsed ·{' '}
                    {activePreviewFile.partial_records} partial ·{' '}
                    {activePreviewFile.unparsed_records} unparsed
                  </p>
                </div>
                <div className="text-xs text-[#64748B]">
                  Months detected:{' '}
                  <span className="font-medium text-[#111827]">
                    {activePreviewFile.months_covered.length
                      ? activePreviewFile.months_covered.join(', ')
                      : 'None'}
                  </span>
                </div>
              </div>

              {/* Column Detection */}
              <div>
                <p className="text-xs font-semibold text-[#111827] mb-2">Detected Columns</p>
                <div className="flex flex-wrap gap-1.5">
                  {activePreviewFile.detected_columns.map((col) => (
                    <span
                      key={col}
                      className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-mono text-[#475569]"
                    >
                      {col}
                    </span>
                  ))}
                </div>
              </div>

              {/* Parsing Limitations */}
              {activePreviewFile.parsing_limitations.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#92400E]">
                    <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
                    <span>
                      Parsing Limitations ({activePreviewFile.parsing_limitations.length}) — Preserved
                      without silent deletion
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#78350F]">
                    {activePreviewFile.parsing_limitations.map((lim, i) => (
                      <li key={i}>
                        <span className="font-semibold">{lim.location}:</span> {lim.issue}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Data Preview Table */}
              <div>
                <p className="text-xs font-semibold text-[#111827] mb-2">
                  Data Preview (first {activePreviewFile.preview_rows.length} rows)
                </p>
                <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
                  <table className="min-w-full text-xs text-left">
                    <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                      <tr>
                        {activePreviewFile.detected_columns.slice(0, 6).map((col) => (
                          <th key={col} className="px-3 py-2 font-semibold whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {activePreviewFile.preview_rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/70">
                          {activePreviewFile.detected_columns.slice(0, 6).map((col) => (
                            <td
                              key={col}
                              className="px-3 py-2 text-[#334155] max-w-[220px] truncate"
                              title={String(row[col] ?? '')}
                            >
                              {row[col] !== null && row[col] !== undefined ? String(row[col]) : '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
