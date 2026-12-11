import { useRef, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { Alert, Button, Checkbox, Input, Modal, Select, useToast } from '@/components/ui';
import { leadService } from '@/services/leadService';
import { formatNumber } from '@/utils/format';
import { cn } from '@/utils/cn';
import { LEAD_FIELDS, downloadSample, guessMapping, readSpreadsheet, toLeadRows } from './spreadsheet';

/**
 * Import leads from an Excel or CSV file: choose file → match columns → done.
 * Saved in this project's database (not the company database). Mounted only while open.
 */
export function ImportLeadsModal({ onClose, onImported }) {
  const toast = useToast();
  const input = useRef(null);
  const [file, setFile] = useState(null); // { name, headers, rows }
  const [mapping, setMapping] = useState({});
  const [tags, setTags] = useState('');
  const [updateExisting, setUpdateExisting] = useState(false);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const [dragging, setDragging] = useState(false);

  const load = async (f) => {
    if (!f) return;
    setReading(true);
    setReadError(null);
    try {
      const sheet = await readSpreadsheet(f);
      setFile({ name: f.name, ...sheet });
      setMapping(guessMapping(sheet.headers));
    } catch (err) {
      setReadError(err.message || 'The file could not be read.');
    } finally {
      setReading(false);
    }
  };

  const submit = async () => {
    setSaving(true);
    try {
      const res = await leadService.import({ rows: toLeadRows(file.rows, mapping), tags, updateExisting });
      setResult(res);
      onImported(res);
    } catch (err) {
      toast.error('Import failed', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const columnOptions = file ? file.headers.map((h, i) => ({ value: String(i), label: h })) : [];
  const preview = file ? toLeadRows(file.rows.slice(0, 5), mapping) : [];
  const phoneMapped = mapping.phone >= 0;

  let body;
  if (result) {
    body = (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <CheckCircle2 aria-hidden="true" className="size-6 text-accent" strokeWidth={1.75} />
          <p className="text-sm text-ink">
            <strong className="font-medium">{formatNumber(result.created)}</strong> new lead{result.created === 1 ? '' : 's'} saved
            {result.updated > 0 && <>, {formatNumber(result.updated)} updated</>}.
          </p>
        </div>
        <dl className="grid gap-2 text-[13px] sm:grid-cols-2">
          {[
            ['Rows in file', result.total],
            ['New leads', result.created],
            ['Updated', result.updated],
            ['Already saved (left as is)', result.alreadySaved],
            ['Repeated numbers in the file', result.duplicatesInFile],
            ['Rows with problems', result.invalidCount],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between rounded-control bg-raised/60 px-3 py-2">
              <dt className="text-ink-2">{k}</dt>
              <dd className="font-mono text-ink tabular">{formatNumber(v)}</dd>
            </div>
          ))}
        </dl>
        {result.invalid.length > 0 && (
          <div>
            <p className="mb-2 text-[13px] font-medium text-ink">Rows not imported</p>
            <ul className="max-h-48 overflow-auto rounded-control border border-line text-xs">
              {result.invalid.map((r) => (
                <li key={`${r.row}-${r.reason}`} className="flex gap-3 border-b border-line px-3 py-1.5 last:border-0">
                  <span className="w-14 shrink-0 font-mono text-ink-3">Row {r.row}</span>
                  <span className="text-ink-2">{r.reason}</span>
                </li>
              ))}
            </ul>
            {result.invalidCount > result.invalid.length && <p className="mt-1 text-xs text-ink-3">Showing the first {result.invalid.length}.</p>}
          </div>
        )}
      </div>
    );
  } else if (!file) {
    body = (
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            load(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            'flex flex-col items-center gap-2 rounded-card border border-dashed px-6 py-10 text-center transition-colors',
            dragging ? 'border-accent bg-accent-soft/40' : 'border-line-strong hover:bg-raised/50',
          )}
        >
          <FileSpreadsheet aria-hidden="true" className="size-8 text-ink-3" strokeWidth={1.5} />
          <span className="text-sm font-medium text-ink">{reading ? 'Reading file…' : 'Choose an Excel or CSV file'}</span>
          <span className="text-xs text-ink-3">or drop it here · .xlsx or .csv · up to 10,000 rows</span>
        </button>
        <input ref={input} type="file" accept=".xlsx,.csv,text/csv" className="sr-only" onChange={(e) => load(e.target.files?.[0])} />
        {readError && <Alert variant="error">{readError}</Alert>}
        <p className="flex flex-wrap items-center gap-1 text-xs text-ink-3">
          The first row must be column names. A WhatsApp number column is required; numbers without a country code get +91.
          <button type="button" onClick={downloadSample} className="inline-flex items-center gap-1 font-medium text-accent-ink hover:underline">
            <Download aria-hidden="true" className="size-3.5" /> Sample file
          </button>
        </p>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3 rounded-control bg-raised/60 px-3 py-2 text-[13px]">
          <span className="min-w-0 truncate text-ink">
            <FileSpreadsheet aria-hidden="true" className="mr-1.5 inline size-4 align-[-3px] text-ink-3" />
            {file.name} · <span className="font-mono tabular">{formatNumber(file.rows.length)}</span> rows
          </span>
          <button type="button" className="shrink-0 font-medium text-accent-ink hover:underline" onClick={() => setFile(null)}>
            Choose another file
          </button>
        </div>

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-ink">Match the columns</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {LEAD_FIELDS.map((f) => (
              <Select
                key={f.key}
                label={f.label}
                required={f.required}
                placeholder={f.required ? 'Choose a column' : 'Not in this file'}
                options={columnOptions}
                value={mapping[f.key] >= 0 ? String(mapping[f.key]) : ''}
                onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value === '' ? -1 : Number(e.target.value) }))}
                error={f.required && !phoneMapped ? 'Choose the column with phone numbers' : undefined}
              />
            ))}
          </div>
        </fieldset>

        <div>
          <p className="mb-2 text-[13px] font-medium text-ink">Preview</p>
          <div className="overflow-x-auto rounded-control border border-line">
            <table className="w-full text-left text-xs">
              <thead className="bg-raised/50 text-ink-3">
                <tr>
                  {LEAD_FIELDS.filter((f) => mapping[f.key] >= 0).map((f) => (
                    <th key={f.key} scope="col" className="px-3 py-1.5 font-medium whitespace-nowrap">{f.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {preview.map((r) => (
                  <tr key={r.__row}>
                    {LEAD_FIELDS.filter((f) => mapping[f.key] >= 0).map((f) => (
                      <td key={f.key} className={cn('max-w-48 truncate px-3 py-1.5 text-ink-2', f.key === 'phone' && 'font-mono')}>{r[f.key] || '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Input label="Add tags to every imported lead" placeholder="e.g. expo-2026, bike-service" value={tags} onChange={(e) => setTags(e.target.value)} hint="Separate tags with commas. Tags help you pick leads for a broadcast." />
        <Checkbox
          label="Update leads that are already saved (name, email, city, notes from this file; tags are added)"
          checked={updateExisting}
          onChange={(e) => setUpdateExisting(e.target.checked)}
        />
        <p className="text-xs text-ink-3">Only import people who agreed to receive WhatsApp messages from you.</p>
      </div>
    );
  }

  return (
    <Modal open onClose={onClose} size="lg" dismissible={!saving}>
      <Modal.Header title="Import leads" description="Leads are saved in this platform, separate from your app’s registered customers." />
      <Modal.Body>{body}</Modal.Body>
      <Modal.Footer>
        {result ? (
          <Button variant="primary" onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button variant="primary" icon={Upload} onClick={submit} loading={saving} disabled={!file || !phoneMapped}>
              {file ? `Import ${formatNumber(file.rows.length)} rows` : 'Import'}
            </Button>
          </>
        )}
      </Modal.Footer>
    </Modal>
  );
}
