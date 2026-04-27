import {
  DisplayStatus,
  QualityTier,
  VaccineRecord,
  qualityLabel,
  recommendationBody,
  statusLabel,
} from "../../lib/tokyo-data";

function statusClass(s: DisplayStatus): string {
  return `badge badge-status badge-${s}`;
}

function qualityClass(t: QualityTier): string {
  return `badge badge-quality badge-q-${t}`;
}

function MetaRow({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="meta-row">
      <span className="meta-label">{label}</span>
      <span className="meta-value">{value}</span>
    </div>
  );
}

export function VaccineCard({ record }: { record: VaccineRecord }) {
  const body = recommendationBody(record.recommendation);
  return (
    <li className="vaccine-card">
      <header className="vaccine-card-header">
        <div className="vaccine-title">
          <h3>{record.vaccine}</h3>
          <span className="regime">{record.regime}</span>
        </div>
        <div className="badges">
          <span className={statusClass(record.displayStatus)}>
            {statusLabel(record.displayStatus)}
          </span>
          <span className={qualityClass(record.qualityTier)}>
            {qualityLabel(record.qualityTier)}
          </span>
        </div>
      </header>

      {body && <p className="recommendation-body">{body}</p>}

      <div className="meta-grid">
        <MetaRow label="対象" value={record.eligibility} />
        <MetaRow label="費用 / 助成額" value={record.cost} />
        <MetaRow label="接種期間" value={record.period} />
        <MetaRow label="接種可能施設" value={record.facilities} />
        <MetaRow label="利用方法" value={record.howTo} />
        <MetaRow label="事前申請 / 予診票" value={record.preApplication} />
        <MetaRow label="償還払い / 区外接種" value={record.outsideWard} />
      </div>

      {record.siteMemo && <p className="site-memo">💡 {record.siteMemo}</p>}

      <footer className="vaccine-card-footer">
        <div className="links">
          {record.officialUrl && (
            <a href={record.officialUrl} target="_blank" rel="noreferrer">
              公式ページ
            </a>
          )}
          {record.facilityUrl && record.facilityUrl !== record.officialUrl && (
            <a href={record.facilityUrl} target="_blank" rel="noreferrer">
              施設一覧
            </a>
          )}
        </div>
        {record.lastChecked && (
          <small className="last-checked">最終確認: {record.lastChecked}</small>
        )}
      </footer>
    </li>
  );
}
